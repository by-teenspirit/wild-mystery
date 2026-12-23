-- ════════════════════════════════════════════════════════════════════
--  0148 · Les comptes sur la carte dresseur
--
--  « Sur les missions de paliers etc. des fois il faut comptabiliser
--  des choses, est-ce que tu pourrais afficher les stats importantes
--  dans la trainer card ? » — 23 décembre 2026.
--
--  ── QUOI ────────────────────────────────────────────────────────────
--
--  Quinze nombres : ceux que `data/arbre.json` demande et que la base
--  sait compter. TROIS N'Y SONT PAS, et c'est exprès :
--
--    · les pokémon rares croisés : la rareté vit dans `data/faune/`,
--      aucune table ne la porte ;
--    · les zones complètes : les espèces d'une zone vivent dans
--      `data/`. La carte les compte depuis le Pokédex, qu'elle a déjà ;
--    · le duel gagné SANS K.O. : le duel est compté, pas sa manière.
--
--  Un nombre absent se demande. Un nombre faux valide une mission.
--
--  ── RIEN DE PRIVÉ ───────────────────────────────────────────────────
--
--  La carte est publique. Ce sont des comptes : ni le contenu des
--  boîtes, ni le sac, ni un numéro de sujet.
--
--  ── ON COMPTE CE QUI EST ACQUIS ─────────────────────────────────────
--
--  Une capture n'est acquise qu'à la clôture de son sujet (0012) : elle
--  n'est donc comptée qu'à ce moment-là, comme au Pokédex.
-- ════════════════════════════════════════════════════════════════════

create or replace function stats_du_joueur(p_joueur uuid)
returns jsonb as $$
  with moi as (
    select id, forum_user_id from joueur where id = p_joueur
  ),
  clos as (
    select r.sujet_id,
           exists (select 1 from rp_participant a, moi
                    where a.sujet_id = r.sujet_id
                      and a.forum_user_id <> moi.forum_user_id) as a_plusieurs
      from rp r
     where r.joueur_id = p_joueur
       and exists (select 1 from cloture c where c.sujet_id = r.sujet_id)
  ),
  --  L'IDENTIFIANT D'UNE ZONE EST CELUI DE SON FORUM. Un sujet rangé aux
  --  archives a changé de forum : le registre et la fouille gardent la
  --  zone où il s'est joué.
  passages as (
    select r.forum_id as zone_id, r.sujet_id::bigint as sujet_id
      from rp r where r.joueur_id = p_joueur and r.etat <> 'prevu'
    union
    select g.zone_id, g.sujet_id
      from registre g where g.joueur_id = p_joueur
    union
    select f.zone_id, f.sujet_id::bigint
      from fouille f where f.joueur_id = p_joueur
  ),
  par_zone as (
    select p.zone_id, count(distinct p.sujet_id) as sujets
      from passages p join zone z on z.id = p.zone_id
     group by p.zone_id
  ),
  --  UN DUEL A DEUX CÔTÉS : `victoire` et `defaite` sont dites du point
  --  de vue de `joueur_id`. Vues d'en face, elles s'inversent.
  combats as (
    select genre, etat from combat where joueur_id = p_joueur
    union all
    select genre, case etat when 'victoire' then 'defaite'
                            when 'defaite'  then 'victoire' else etat end
      from combat where adverse_joueur_id = p_joueur
  )
  select jsonb_build_object(
    'rpClotures',    (select count(*) from clos),
    'rpAPlusieurs',  (select count(*) from clos where a_plusieurs),
    'partenaires',   (select count(distinct a.forum_user_id)
                        from rp r
                        join rp_participant a on a.sujet_id = r.sujet_id
                       where r.joueur_id = p_joueur
                         and a.forum_user_id <> (select forum_user_id from moi)),
    'zones',         (select count(*) from par_zone),
    'zonesEnTout',   (select count(*) from zone),
    'memeZone',      (select coalesce(max(sujets), 0) from par_zone),

    'fouilles',      (select count(*) from fouille where joueur_id = p_joueur),
    'morceaux',      (select count(*) from fouille
                       where joueur_id = p_joueur and issue = 'morceau'),
    'captures',      (select count(*) from registre g
                       where g.joueur_id = p_joueur and g.type = 'capture'
                         and exists (select 1 from cloture c
                                      where c.sujet_id = g.sujet_id)),
    'chromatiques',  (select count(*) from pokemon
                       where joueur_id = p_joueur and chromatique),
    'typesEnEquipe', (select count(distinct t)
                        from pokemon k
                        join espece e on e.id = k.espece_id
                       cross join lateral unnest(e.types) as t
                       where k.joueur_id = p_joueur and k.emplacement = 'equipe'),

    'combatsGagnes', (select count(*) from combats where etat = 'victoire'),
    'duelsGagnes',   (select count(*) from combats
                       where etat = 'victoire' and genre = 'duel'),
    'koEncaisses',   (select count(*) from combats where etat = 'defaite'),
    'pensions',      (select count(*) from pension where joueur_id = p_joueur),
    'depenses',      (select coalesce(sum(total), 0) from commande
                       where joueur_id = p_joueur and etat = 'servie')
  );
$$ language sql stable security definer set search_path = public, pg_temp;

comment on function stats_du_joueur(uuid) is
  'Les comptes que les missions et objectifs de palier demandent (0148). '
  'Interne : seule `carte_dresseur` les rend.';

revoke all on function stats_du_joueur(uuid) from public, anon, authenticated;
grant execute on function stats_du_joueur(uuid) to service_role;

-- ────────────────────────────────────────────────────────────────────
--  repart de la 0097
--  LA CARTE, avec une clé de plus.
-- ────────────────────────────────────────────────────────────────────
create or replace function carte_dresseur(p jsonb)
returns jsonb as $$
declare
  v_forum  integer := (p->>'forumUserId')::integer;
  v_joueur uuid;
begin
  if v_forum is null then
    raise exception 'FORUM_USER_ID_MANQUANT';
  end if;

  select id into v_joueur from joueur where forum_user_id = v_forum;

  --  PAS D'ERREUR POUR UN INCONNU : voir l'en-tête de la 0020,
  --  précaution 4. Un marqueur collé par quelqu'un qui n'a pas encore
  --  de compte de jeu doit s'effacer proprement, pas peindre une
  --  erreur au milieu d'un message de RP.
  if v_joueur is null then
    return null;
  end if;

  return jsonb_build_object(
    'forumUserId', v_forum,
    'pseudo',      (select pseudo      from joueur where id = v_joueur),
    'groupe',      (select groupe      from joueur where id = v_joueur),
    'avatar',      (select avatar      from joueur where id = v_joueur),
    'palier',      (select palier      from joueur where id = v_joueur),
    'pokedollars', (select pokedollars from joueur where id = v_joueur),

    'badges', coalesce((
      select jsonb_agg(jsonb_build_object('arene', b.arene, 'obtenuLe', b.obtenu_le)
             order by b.obtenu_le)
      from badge b where b.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  L'ÉQUIPE SEULE. `emplacement = 'equipe'` : les boîtes restent
    --  privées (précaution 3, intacte). `enPension` se lit dans
    --  `pension`, comme dans `carnet()` — un pokémon déposé garde sa
    --  place et la carte doit pouvoir le dire plutôt que de laisser un
    --  trou.
    'equipe', coalesce((
      select jsonb_agg(jsonb_build_object(
        'especeId',  k.espece_id,
        'surnom',    k.surnom,
        'niveau',    k.niveau,
        'sexe',      k.sexe,
        'obscur',    k.obscur,
        'place',     k.position,

        --  ── LES TROIS STATS DU JEU (0097) ────────────────────────
        --
        --  Les mêmes fonctions que le combat : une seconde formule
        --  écrite ici dirait un jour autre chose que la carte de
        --  rencontre, et c'est le joueur qui trancherait.
        'attaque',   stat_au_niveau(e.att_base, k.niveau),
        'defense',   stat_au_niveau(e.def_base, k.niveau),

        --  ── LES PV : CEUX DU COMBAT OUVERT, SINON LE PLEIN ───────
        --
        --  `cb` est joint sur le Pokémon lui-même, pas sur le joueur :
        --  un seul des six peut être au front.
        'pv',        coalesce(cb.pv_pokemon, pv_au_niveau(e.pv_base, k.niveau)),
        'pvMax',     coalesce(
                       nullif(cb.pv_pokemon_max, 0),
                       pv_au_niveau(e.pv_base, k.niveau)
                     ),
        'auCombat',  cb.id is not null,

        --  ── LE RANG DE PURIFICATION (0063, enfin rendu) ──────────
        'etoiles',   k.etoiles,
        --  L'IDENTIFIANT, PAS LE NOM : les talents vivent dans
        --  `data/talents.json`, pas dans une table.
        'talentId',  k.talent_id,

        --  ── LES QUATRE ATTAQUES, FORME DU CARNET (0091) ──────────
        'capacites', coalesce((
          select jsonb_agg(jsonb_build_object(
            'position',  pc.position,
            'id',        c.id,
            'nom',       c.nom,
            'type',      c.type,
            'puissance', c.puissance,
            'pp',        c.pp,
            'precision', c."precision",
            'categorie', c.categorie
          ) order by pc.position)
          from pokemon_capacite pc
          join capacite c on c.id = pc.capacite_id
         where pc.pokemon_id = k.id
        ), '[]'::jsonb),

        'enPension', exists (
          select 1 from pension s
           where s.pokemon_id = k.id and s.recupere_le is null
        )
      ) order by k.position nulls last)
      from pokemon k
      join espece e on e.id = k.espece_id
      left join combat cb
        on cb.pokemon_id = k.id and cb.etat = 'ouvert'
       where k.joueur_id = v_joueur and k.emplacement = 'equipe'
    ), '[]'::jsonb),

    --  ── ET LE POKÉDEX, 0081 ────────────────────────────────────────
    --
    --  LA MÊME FORME QUE `carnet()` rend au propriétaire, au champ
    --  près : un seul lecteur pour les deux écrans.
    'pokedex', coalesce((
      select jsonb_agg(jsonb_build_object(
        'especeId',  d.espece_id,
        'croiseLe',  d.croise_le,
        'attrapeLe', d.attrape_le,
        'fois',      d.fois
      ) order by d.espece_id)
      from pokedex d where d.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  ── ET LES COMPTES, 0148 ───────────────────────────────────────
    'stats', stats_du_joueur(v_joueur)
  );
end $$ language plpgsql security definer set search_path = public;

comment on function carte_dresseur(jsonb) is
  'La carte dresseur publique. Depuis la 0148 elle porte aussi `stats` : '
  'les comptes que les missions et objectifs de palier demandent.';

grant execute on function carte_dresseur(jsonb) to anon, authenticated, service_role;
