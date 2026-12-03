-- ════════════════════════════════════════════════════════════════════
--  0097 · L'équipe dit tout : stats, PV, étoiles, attaques
--
--  « Infobulle du pokémon : afficher toutes ses stats + ses attaques
--  (au moins dans la Trainer Card). […] Ajoute le rang de
--  purification/obscurisation des pokémons dans l'infobulle. Et la
--  jauge de PV. » — 3 décembre.
--
--  ── CE QUI MANQUAIT, ET CE QUI LE DISAIT DÉJÀ ───────────────────────
--
--  Le module de la carte le disait noir sur blanc depuis le 1er
--  décembre, dans son propre en-tête :
--
--      « La maquette montre une jauge de PV et un rang de
--      purification. Les PV n'existent pas hors d'un combat […] et les
--      étoiles de purification comme le talent sont dans la table sans
--      être rendus par `carte_dresseur`. Les inventer serait pire que
--      ne pas les montrer ; les ajouter demande une migration, et elle
--      n'est pas dans la liste du jour. »
--
--  Elle est dans la liste d'aujourd'hui. C'est cette migration.
--
--  ── « TOUTES SES STATS », C'EST TROIS ───────────────────────────────
--
--  Ce jeu n'en a pas six. La 0045 a posé `pv_base`, `att_base` et
--  `def_base` sur l'espèce, et deux fonctions qui les montent au
--  niveau. Il n'existe ni vitesse, ni attaque spéciale, ni esquive —
--  ni dans le combat, ni dans aucune table. Rendre six lignes dont
--  trois inventées serait montrer un jeu qui n'est pas celui-là.
--
--  Les trois rendues sont donc TOUTES les stats, et c'est le même
--  calcul que le combat applique : `stat_au_niveau` et `pv_au_niveau`,
--  les fonctions de la 0045, pas une seconde formule écrite ici.
--
--  ── LES PV : CEUX DU COMBAT EN COURS, SINON LE PLEIN ────────────────
--
--  Hors combat, rien ne garde les PV d'un Pokémon : la table `pokemon`
--  n'a pas de colonne pour ça, et un Pokémon sorti blessé d'un sujet
--  repart entier au suivant. C'est le modèle du jeu, pas un oubli.
--
--  Donc la jauge dit le plein — SAUF quand ce Pokémon est engagé dans
--  un combat ouvert, et là elle dit où il en est. C'est précisément le
--  moment où un joueur la regarde.
--
--  `etat = 'ouvert'` ET PAS `clos_le is null` : les deux disent la même
--  chose, la 0046 ayant posé une contrainte qui les lie, mais c'est
--  `etat` qui porte l'index partiel.
--
--  ── LES ÉTOILES ET LE TALENT ────────────────────────────────────────
--
--  `etoiles` est le rang de purification, 0 à 5, posé par la 0063 à
--  côté de `obscur`. Un Pokémon obscur à 3 étoiles est à mi-chemin ;
--  la carte ne pouvait dire que « Obscur », donc rien du chemin.
--
--  `talent_id` et PAS le nom du talent : les talents sont une donnée
--  du dépôt (`data/talents.json`), pas une table. La 0063 le dit déjà
--  dans son commentaire de colonne, et la fiche de présentation
--  résout le nom côté navigateur. On fait pareil.
--
--  ── LES ATTAQUES : LA MÊME FORME QUE LE CARNET ──────────────────────
--
--  Mot pour mot celle que `carnet()` rend depuis la 0091. Deux formes
--  pour la même chose finiraient par diverger, et le navigateur a déjà
--  un lecteur pour celle-là.
--
--  ── CE QUE ÇA N'OUVRE PAS ───────────────────────────────────────────
--
--  L'ÉQUIPE EST DÉJÀ PUBLIQUE. La carte dresseur est collée dans un
--  message que tout le monde lit, et elle montre déjà espèce, surnom,
--  niveau et sexe de chaque Pokémon. Ce qu'on ajoute — trois stats
--  dérivées du niveau, quatre noms d'attaque, un rang d'étoiles — se
--  déduit déjà du niveau et de l'espèce pour qui ouvre `data/`.
--
--  LES BOÎTES RESTENT PRIVÉES : `emplacement = 'equipe'` ne bouge pas.
--  C'est la précaution 3, et elle est intacte.
--
--  Le corps vient de la 0088, inchangé sauf le bloc `equipe`.
-- ════════════════════════════════════════════════════════════════════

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
    ), '[]'::jsonb)
  );
end $$ language plpgsql security definer set search_path = public;

comment on function carte_dresseur(jsonb) is
  'La carte dresseur publique. Depuis la 0097, chaque Pokémon de '
  'l''équipe porte ses trois stats, ses PV (ceux du combat ouvert s''il '
  'y en a un), son rang d''étoiles, son talentId et ses quatre '
  'attaques — de quoi remplir l''infobulle sans rien inventer.';

grant execute on function carte_dresseur(jsonb) to anon, authenticated, service_role;
