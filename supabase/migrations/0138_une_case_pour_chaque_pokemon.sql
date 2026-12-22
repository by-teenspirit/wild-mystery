-- ════════════════════════════════════════════════════════════════════
--  0138 — une case pour chaque Pokémon en boîte, et la pension qui la
--         garde
--
--  « je vois pas mes pokémons dans la boîte quand ils sont en pension
--  mais je vois leur nombre » — 22 décembre 2026.
--
--  · Un Pokémon qui entre en boîte reçoit toujours une case : la
--    capture, l'éclosion et la reprise de pension en posaient sans.
--  · Ceux qui attendent déjà sans case en reçoivent une.
--  · Un Pokémon en pension se montre dans le carnet à la case qu'il a
--    quittée, tant que personne ne l'a prise.
-- ════════════════════════════════════════════════════════════════════

-- ── une case pour tout Pokémon qui entre en boîte ──────────────────
--
--  La capture, l'éclosion et la reprise de pension posaient un Pokémon
--  en boîte sans case. L'onglet le comptait, la grille ne le dessinait
--  pas. Une case est libre si personne n'y est et si aucune pension ne
--  la garde pour son pensionnaire.

create or replace function case_libre_pour(p_joueur uuid, p_boite smallint, p_sauf uuid)
returns table (boite_no smallint, case_no smallint) as $$
  select b.n::smallint, c.n::smallint
    from generate_series(1, (select j.boites from joueur j where j.id = p_joueur)) as b(n)
   cross join generate_series(1, cases_par_boite()::int) as c(n)
   where not exists (
           select 1 from pokemon k
            where k.joueur_id = p_joueur and k.id <> p_sauf
              and k.emplacement = 'boite' and k.boite_no = b.n and k.position = c.n)
     and not exists (
           select 1 from pension s
             join pokemon k on k.id = s.pokemon_id
            where k.joueur_id = p_joueur and s.pokemon_id <> p_sauf
              and s.recupere_le is null and s.venait_de = 'boite'
              and s.venait_boite = b.n and s.venait_position = c.n)
   order by (b.n <> coalesce(p_boite, 0)), b.n, c.n
   limit 1;
$$ language sql volatile set search_path = public;

--  APRÈS LA REQUÊTE, PAS PENDANT : une capture en pose plusieurs d'un
--  coup, et pendant la requête aucune ligne ne voit la case donnée à la
--  précédente. Ici, chaque case donnée est vue par la suivante.
create or replace function poser_dans_une_case()
returns trigger as $$
declare
  v_ids   uuid[];
  v       record;
  v_boite smallint;
  v_case  smallint;
begin
  if pg_trigger_depth() > 1 then
    return null;
  end if;
  --  À LA MISE À JOUR, SEULEMENT CEUX QUI ENTRENT EN BOÎTE : le tri
  --  vide les cases d'une boîte avant de les redonner, et n'a pas à
  --  être devancé.
  if tg_op = 'INSERT' then
    select array_agg(n.id) into v_ids from nouveaux n
     where n.emplacement = 'boite' and n.position is null;
  else
    select array_agg(n.id) into v_ids from nouveaux n
      join anciens a on a.id = n.id
     where n.emplacement = 'boite' and n.position is null
       and a.emplacement <> 'boite';
  end if;
  for v in
    select k.id, k.joueur_id, k.boite_no from pokemon k
     where k.id = any(coalesce(v_ids, '{}'))
     order by k.capture_le, k.id
  loop
    select l.boite_no, l.case_no into v_boite, v_case
      from case_libre_pour(v.joueur_id, v.boite_no, v.id) l;
    if found then
      update pokemon set boite_no = v_boite, position = v_case
       where id = v.id and emplacement = 'boite' and position is null;
    end if;
  end loop;
  return null;
end $$ language plpgsql security definer set search_path = public, pg_temp;

drop trigger if exists pokemon_case on pokemon;
drop trigger if exists pokemon_case_a_l_entree on pokemon;
drop trigger if exists pokemon_case_au_retour on pokemon;
create trigger pokemon_case_a_l_entree
  after insert on pokemon
  referencing new table as nouveaux
  for each statement execute function poser_dans_une_case();
create trigger pokemon_case_au_retour
  after update on pokemon
  referencing old table as anciens new table as nouveaux
  for each statement execute function poser_dans_une_case();

revoke execute on function poser_dans_une_case() from public;
revoke execute on function case_libre_pour(uuid, smallint, uuid) from public;

--  CEUX QUI ATTENDENT DÉJÀ SANS CASE, du plus ancien au plus récent.
do $$
declare
  v record;
  v_boite smallint;
  v_case  smallint;
begin
  for v in
    select id, joueur_id, boite_no from pokemon
     where emplacement = 'boite' and position is null
     order by capture_le, id
  loop
    select l.boite_no, l.case_no into v_boite, v_case
      from case_libre_pour(v.joueur_id, v.boite_no, v.id) l;
    if found then
      update pokemon set boite_no = v_boite, position = v_case where id = v.id;
    end if;
  end loop;
end $$;

--  repart de la 0134
create or replace function carnet_interieur(p_joueur uuid)
returns jsonb as $$
declare
  v_joueur uuid := p_joueur;
begin
  return jsonb_build_object(
    --  LE DRESSEUR. Ni `cle_de_carnet` ni `jeton` : voir la 0026.
    'dresseur', (
      select jsonb_build_object(
        'joueurId',    j.id,
        'forumUserId', j.forum_user_id,
        'pseudo',      j.pseudo,
        'groupe',      j.groupe,
        'avatar',      j.avatar,
        --  COMBIEN DE BOÎTES IL A (0119), gardé tel quel.
        'boites',      j.boites,
        'palier',      j.palier,
        'pokedollars', j.pokedollars,
        'lieLe',       j.lie_le
      ) from joueur j where j.id = v_joueur
    ),

    --  L'ÉQUIPE ET LES BOÎTES, dans la même liste. Les séparer en deux
    --  requêtes obligerait le navigateur à les recoller, et il les
    --  affiche déjà dans la même grille.
    --
    --  `enPension` se lit dans `pension`, PAS dans `emplacement` : le
    --  pokémon garde sa place pendant le dépôt (voir la 0026).
    'pokemon', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',          k.id,
        'especeId',    k.espece_id,
        'surnom',      k.surnom,
        'niveau',      k.niveau,
        'xp',          k.xp,
        'sexe',        k.sexe,
        'obscur',      k.obscur,
        'etoiles',     k.etoiles,
        --  EN PENSION, IL SE MONTRE À SA CASE (0138), grisé par
        --  `enPension`, tant que personne ne l'a prise.
        'emplacement', coalesce(r.venait_de, k.emplacement),
        'boite',       case when coalesce(r.venait_de, k.emplacement) = 'equipe' then 0
                            else coalesce(r.venait_boite, k.boite_no) end,
        'place',       coalesce(r.venait_position, k.position),
        'captureLe',   k.capture_le,
        'captureDans', k.capture_dans,
        --  COMMENT IL EST ARRIVÉ (0134) : capture, starter, œuf, fossile,
        --  ancienne équipe ou autre. La fiche dit « Attrapé le », « Éclos
        --  le »… selon lui.
        'origine',     k.origine,
        'enPension',   exists (
          select 1 from pension s
           where s.pokemon_id = k.id and s.recupere_le is null
        ),

        --  ── LES QUATRE CASES (0091) ────────────────────────────────
        --
        --  Le nom, le type et les chiffres voyagent avec, et pas
        --  seulement l'identifiant : le carnet se lit sans aller
        --  chercher `data/capacites.json`, qui ne porte d'ailleurs que
        --  les offensives. Une capacité de statut apprise par CT n'y
        --  serait pas, et la case resterait vide pour une raison
        --  invisible.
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

        --  ── CE QUI ATTEND UNE PLACE (0091) ─────────────────────────
        --
        --  `niveau` est celui auquel la capacité s'est présentée. Il
        --  vaut 1 quand elle vient d'une CT : une machine n'a jamais
        --  demandé de niveau, et mentir ici ferait écrire « apprise au
        --  niveau 30 » à côté d'une CT achetée hier.
        'enAttente', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id',        c.id,
            'nom',       c.nom,
            'type',      c.type,
            'puissance', c.puissance,
            'pp',        c.pp,
            'precision', c."precision",
            'categorie', c.categorie,
            'niveau',    a.niveau,
            'proposeLe', a.propose_le
          ) order by a.propose_le, c.id)
          from capacite_a_apprendre a
          join capacite c on c.id = a.capacite_id
         where a.pokemon_id = k.id
        ), '[]'::jsonb),

        --  ── CE QU'ON PEUT LUI DONNER MAINTENANT (0091) ─────────────
        --
        --  Les CT du SAC que CETTE espèce sait apprendre, moins ce
        --  qu'elle connaît déjà. Voir l'en-tête : chaque entrée est un
        --  geste qui marche, pas une promesse que `utiliser_une_ct`
        --  refusera.
        'ctPossibles', coalesce((
          select jsonb_agg(jsonb_build_object(
            'numero',     e.numero,
            'capaciteId', m.capacite_id,
            'nom',        c.nom,
            'type',       c.type,
            'puissance',  c.puissance
          ) order by e.numero)
          from ct_espece e
          join ct m on m.numero = e.numero
          join capacite c on c.id = m.capacite_id
          join sac s on s.objet_id = m.objet_id
                    and s.joueur_id = v_joueur
                    and s.quantite > 0
         where e.espece_id = k.espece_id
           and not exists (
             select 1 from pokemon_capacite pc
              where pc.pokemon_id = k.id and pc.capacite_id = m.capacite_id
           )
        ), '[]'::jsonb)
      ) order by
        case coalesce(r.venait_de, k.emplacement) when 'equipe' then 0 else 1 end,
        coalesce(r.venait_boite, k.boite_no),
        coalesce(r.venait_position, k.position) nulls last)
      from pokemon k
      left join lateral (
        select s.venait_de, s.venait_boite, s.venait_position
          from pension s
         where k.emplacement = 'pension'
           and s.pokemon_id = k.id and s.recupere_le is null
           and s.venait_de in ('equipe', 'boite') and s.venait_position is not null
           and not exists (
             select 1 from pokemon o
              where o.joueur_id = k.joueur_id and o.id <> k.id
                and o.emplacement = s.venait_de and o.position = s.venait_position
                and (s.venait_de <> 'boite' or o.boite_no = s.venait_boite))
         order by s.depose_le desc
         limit 1
      ) r on true
     where k.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  LA PENSION. Ce que le dépôt doit dire, et rien de plus : quel
    --  pokémon, chez qui, depuis quand, pour combien.
    'pension', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',            s.id,
        'pokemonId',     s.pokemon_id,
        'gerantId',      s.gerant_id,
        'deposeLe',      s.depose_le,
        'niveauAuDepot', s.niveau_au_depot,
        'tarif',         s.tarif
      ) order by s.depose_le)
      from pension s
       where s.joueur_id = v_joueur and s.recupere_le is null
    ), '[]'::jsonb),

    'badges', coalesce((
      select jsonb_agg(jsonb_build_object('arene', b.arene, 'obtenuLe', b.obtenu_le)
             order by b.obtenu_le)
      from badge b where b.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  LE SAC. La note l'appelle `inventaire` ; c'est la table `sac`,
    --  sous un autre nom.
    --
    --  Les lignes à zéro ne sortent pas : un objet entièrement dépensé
    --  n'est plus dans le sac, et le laisser à 0 afficherait une case
    --  vide que personne ne sait lire.
    'sac', coalesce((
      select jsonb_agg(jsonb_build_object('objetId', a.objet_id, 'quantite', a.quantite)
             order by a.objet_id)
      from sac a where a.joueur_id = v_joueur and a.quantite > 0
    ), '[]'::jsonb),

    'pokedex', coalesce((
      select jsonb_agg(jsonb_build_object(
        'especeId',  d.espece_id,
        'croiseLe',  d.croise_le,
        'attrapeLe', d.attrape_le,
        'fois',      d.fois
      ) order by d.espece_id)
      from pokedex d where d.joueur_id = v_joueur
    ), '[]'::jsonb),

    --  ── CE QUI A REÇU UNE RÉPONSE (0109) ─────────────────────────
    --
    --  « un bloc de notif si quelqu'un a répondu a ma fiche de liens,
    --  à mon rp » — 3 décembre.
    --
    --  POURQUOI ICI, ET PAS PAR UNE LECTURE DE `rp`. Le navigateur lit
    --  déjà cette table pour l'onglet « Mes RP », mais SEULEMENT quand
    --  on clique dessus : la note de la maquette dit « un seul appel
    --  au chargement », et c'est ce qui rend le carnet instantané. Le
    --  Dashboard est la page d'arrivée ; y annoncer les réponses
    --  demandait cinq requêtes de plus avant le premier pixel, ou
    --  celle-ci, qui n'en demande aucune.
    --
    --  CE QU'ON FILTRE ICI, ET CE QU'ON LAISSE AU NAVIGATEUR. Ici, ce
    --  qui ne dépend que de la base : un sujet où personne n'a écrit
    --  n'est pas une réponse, et un RP rangé en prévu, en pause ou
    --  clôturé ne se rappelle pas à nous — c'est la règle de
    --  `etatVu`, et c'est ce que le joueur a voulu en le rangeant là.
    --
    --  LA FICHE DE LIENS ÉCHAPPE À CES ÉTATS. Personne n'écrit dans sa
    --  propre fiche : elle serait vue « solo » et une réponse y
    --  passerait sous silence.
    --
    --  « EST-CE MOI QUI AI ÉCRIT ? » RESTE AU NAVIGATEUR, et il le
    --  faut : `joueur.pseudo` est le nom du jour de la liaison, jamais
    --  relu (13 novembre), et comparer avec lui annoncerait à une
    --  personne qui a changé de pseudo toutes ses propres réponses.
    --  La page, elle, connaît le nom d'aujourd'hui.
    --
    --  TRENTE AU PLUS : un bloc d'annonces n'est pas un tableau, et
    --  celui qui en montre cinquante ne se lit plus.
    'reponses', coalesce((
      select jsonb_agg(jsonb_build_object(
        'sujetId',        p.sujet_id,
        'titre',          p.titre,
        'forumId',        p.forum_id,
        'dernierLe',      p.dernier_le,
        'dernierAuteur',  p.dernier_auteur,
        'dernierMessage', p.dernier_message,
        'etat',           p.etat
      ) order by p.dernier_le desc nulls last)
      from (
        select r.sujet_id, r.titre, r.forum_id, r.dernier_le,
               r.dernier_auteur, r.dernier_message, r.etat
          from rp r
         where r.joueur_id = v_joueur
           and coalesce(r.dernier_auteur, '') <> ''
           and (r.forum_id = 78
                or coalesce(r.etat, 'en-cours')
                   not in ('prevu', 'en-pause', 'cloture', 'solo'))
         order by r.dernier_le desc nulls last
         limit 30
      ) p
    ), '[]'::jsonb),

    --  LE DERNIER JET RESTE RENDU, MÊME SI LE CARNET NE L'AFFICHE PLUS.
    --  « Retire ceci : Le dernier jet » — 1er décembre — a retiré le
    --  BLOC de la page, pas la preuve : « vérifier un jet » rejoue
    --  toujours n'importe quel code, et le contrat de `carnet()` le
    --  vérifie. Enlever la clé ici casserait ce test pour un gain nul.
    'dernierJet', (
      select jsonb_build_object(
        'messageId', r.message_id,
        'sujetId',   r.sujet_id,
        'type',      r.type,
        'charge',    r.charge,
        'code',      r.code,
        'creeLe',    r.cree_le
      )
      from registre r
       where r.joueur_id = v_joueur
       order by r.cree_le desc, r.message_id desc
       limit 1
    )
  );
end $$ language plpgsql security definer set search_path = public;
