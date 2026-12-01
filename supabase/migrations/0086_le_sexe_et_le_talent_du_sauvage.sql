-- ════════════════════════════════════════════════════════════════════
--  0086 · Le sexe et le talent du sauvage
--
--  « Dans l'infobulle générale des pokémons, notamment quand tu
--  affiches une rencontre : il faut afficher aussi le talent du
--  pokémon, son sexe » — 1er décembre, puis « tire le talent et le
--  sexe à la rencontre pour les afficher ».
--
--  ── LA COLONNE ATTENDAIT DEPUIS LA 0001 ─────────────────────────────
--
--  `pokemon.sexe` existe depuis le socle, avec sa contrainte
--  `('m','f','inconnu')`. ET RIEN NE L'A JAMAIS ÉCRITE. La clôture
--  insérait `(joueur_id, espece_id, niveau, emplacement, capture_dans)`
--  et plus tard `chromatique` ; `sexe` n'y était pas, et aucune
--  fonction ne posait la clé. Tous les Pokémon capturés depuis le
--  premier jour ont donc un sexe nul.
--
--  `pokemon.talent_id` a le même sort depuis la 0063, à une exception
--  près : `valider_le_personnage` le pose pour le STARTER, parce que la
--  fiche de présentation fait choisir son talent. Un Pokémon capturé
--  n'en avait aucun.
--
--  ── POURQUOI LE TIRAGE N'EST PAS EN SQL ─────────────────────────────
--
--  Parce qu'il tient à deux fichiers dérivés de PokéAPI —
--  `data/genres.json` pour le taux de genre, `data/talents.json` pour
--  les talents possibles — et que la base ne lit pas de fichiers. La
--  relève tire, comme elle tire l'espèce, le niveau et l'éclat : la
--  base CONSTATE. C'est la phrase de la 0070, et elle vaut mot pour
--  mot ici.
--
--  Le tirage est en queue de la suite aléatoire, derrière le
--  chromatique, pour que les rencontres déjà jouées se rejouent à
--  l'identique. Voir `src/domaine/rencontre.ts`.
--
--  ── CE QUE CETTE MIGRATION FAIT ─────────────────────────────────────
--
--  1. deux colonnes sur `combat` : le sauvage n'est pas une ligne
--     `pokemon`, il n'existe que là ;
--  2. `ouvrir_un_combat` les écrit, avec le même défaut que
--     `chromatique` — la relève et la base ne se déploient pas à la
--     même seconde ;
--  3. `combat_pour_jouer`, `combat_du_sujet`, `mon_combat` et
--     `cartes_a_poster` les rendent, pour que la ligne `capture` du
--     registre puisse les porter et que l'infobulle puisse les
--     montrer ;
--  4. `appliquer_cloture` les recopie dans `pokemon` : un individu ne
--     se retire pas au sort en arrivant dans sa boîte.
--
--  LES SIX FONCTIONS SONT RECOPIÉES EN ENTIER, parce que `create or
--  replace function` remplace le corps entier. C'est la discipline de
--  la 0084, et elle se paie en longueur, pas en risque : les corps
--  viennent de la 0070, de la 0062 et de la 0060, inchangés sauf aux
--  endroits signalés.
--
--  ── LE TALENT SORT PAR SON IDENTIFIANT, JAMAIS PAR SON NOM ──────────
--
--  Il n'y a pas de table `talent` en base, et il n'y en aura pas : 260
--  noms qui ne changent jamais, déjà dans `data/talents.json`, que la
--  relève lit pour écrire ses messages. Une table demanderait une
--  migration et un seed pour une donnée que personne ne modifie.
-- ════════════════════════════════════════════════════════════════════

--  ── 1 · LES DEUX COLONNES ──────────────────────────────────────────
--
--  `sexe_sauvage` PORTE LA MÊME CONTRAINTE QUE `pokemon.sexe`, et le
--  même défaut : un combat ouvert avant cette migration, ou par une
--  relève pas encore déployée, dit « inconnu » — ce qui est vrai.
--
--  `talent_sauvage` EST NULLABLE SANS CONTRAINTE DE CLÉ ÉTRANGÈRE :
--  c'est un identifiant PokéAPI, et la table qu'il désignerait n'existe
--  pas (voir l'en-tête). Le garde-fou n° 39 vérifie les données.
alter table combat add column if not exists sexe_sauvage text not null default 'inconnu';
alter table combat drop constraint if exists combat_sexe_sauvage_connu;
alter table combat add constraint combat_sexe_sauvage_connu
  check (sexe_sauvage in ('m', 'f', 'inconnu'));

alter table combat add column if not exists talent_sauvage integer;
alter table combat drop constraint if exists combat_talent_sauvage_positif;
alter table combat add constraint combat_talent_sauvage_positif
  check (talent_sauvage is null or talent_sauvage > 0);

comment on column combat.sexe_sauvage is
  'Le sexe du Pokémon sauvage, tiré À LA RENCONTRE par la relève et '
  'constaté ici. « inconnu » pour les espèces qui n''en ont pas, et '
  'pour les combats ouverts avant la 0086.';
comment on column combat.talent_sauvage is
  'Son talent, par son identifiant PokéAPI (data/talents.json). Nul '
  'quand on ne le sait pas. Pas de clé étrangère : il n''y a pas de '
  'table des talents, et il n''y en aura pas.';

--  ── 2 · OUVRIR LE COMBAT ──────────────────────────────────────────────

create or replace function ouvrir_un_combat(p jsonb)
returns jsonb as $$
declare
  v_sujet    integer  := (p->>'sujetId')::integer;
  v_message  integer  := (p->>'messageId')::integer;
  v_joueur   uuid     := (p->>'joueurId')::uuid;
  v_espece   integer  := (p->>'especeId')::integer;
  v_niveau   smallint := (p->>'niveau')::smallint;
  --  ── UN DÉFAUT, ET CE N'EST PAS DE LA COMPLAISANCE ───────────────
  --
  --  La relève et la base ne se déploient pas à la même seconde.
  --  Entre le `supabase db push` et le déploiement de la fonction,
  --  l'une des deux appelle l'autre avec l'ancienne forme — et sans
  --  ce `coalesce`, TOUTE rencontre lèverait pendant ce laps de
  --  temps. Un `false` de trop est une rencontre ordinaire ; une
  --  exception, c'est la chasse arrêtée pour tout le monde.
  v_chroma   boolean  := coalesce((p->>'chromatique')::boolean, false);
  --  ── LE SEXE ET LE TALENT, MÊME DÉFAUT ET MÊME RAISON ────────────
  --
  --  Le commentaire du dessus vaut mot pour mot : « la relève et la
  --  base ne se déploient pas à la même seconde », et sans défaut TOUTE
  --  rencontre lèverait entre les deux. Un sexe « inconnu » de trop est
  --  une rencontre ordinaire ; une exception, c'est la chasse arrêtée
  --  pour tout le monde.
  --
  --  ET CE QU'ON NE RECONNAÎT PAS DEVIENT « inconnu », pas une erreur :
  --  la colonne a une contrainte, et une valeur inattendue venue d'un
  --  appel mal formé ne doit pas faire perdre la rencontre.
  v_sexe     text     := case when p->>'sexe' in ('m', 'f') then p->>'sexe'
                              else 'inconnu' end;
  v_talent   integer  := nullif(p->>'talentId', '')::integer;
  v_deja     combat%rowtype;
  v_ouvert   uuid;
  v_pok      record;
  v_pvs      integer;
  v_pvp      integer := 0;
  v_pvpmax   integer := 0;
  v_pokemon  uuid;
  v_id       uuid;
begin
  if v_sujet is null or v_message is null or v_joueur is null then
    raise exception 'COMBAT_PARAMETRES_MANQUANTS';
  end if;
  if v_niveau is null or v_niveau < 1 or v_niveau > 100 then
    raise exception 'NIVEAU_HORS_BORNES';
  end if;

  --  Déjà ouvert sur ce message : on rend celui-là. Pas une erreur,
  --  pas une remise à zéro — une relecture.
  select * into v_deja from combat where message_id = v_message;
  if found then
    return jsonb_build_object(
      'combatId', v_deja.id, 'ouvert', false, 'etat', v_deja.etat,
      'tour', v_deja.tour, 'raison', 'DEJA_LU'
    );
  end if;

  --  Un autre combat court dans ce sujet. On ne lève pas : le joueur
  --  n'a rien fait de mal, il a cliqué pendant qu'un combat tournait.
  select id into v_ouvert from combat where sujet_id = v_sujet and etat = 'ouvert';
  if v_ouvert is not null then
    return jsonb_build_object(
      'combatId', v_ouvert, 'ouvert', false, 'raison', 'COMBAT_EN_COURS'
    );
  end if;

  --  Les PV du sauvage, par la formule du forum (0045). Un sauvage
  --  arrive toujours entier : c'est une rencontre, pas une reprise.
  select pv_au_niveau(e.pv_base, v_niveau) into v_pvs
    from espece e where e.id = v_espece;
  if v_pvs is null then
    raise exception 'ESPECE_INCONNUE';
  end if;

  --  Le combattant : le PREMIER de l'équipe, position la plus basse.
  --  `position` est un mot réservé de PostgreSQL, d'où le préfixe.
  select pk.id, pk.niveau, e.pv_base
    into v_pok
    from pokemon pk
    join espece e on e.id = pk.espece_id
   where pk.joueur_id = v_joueur and pk.emplacement = 'equipe'
   order by pk.position asc nulls last, pk.capture_le asc
   limit 1;

  if found then
    v_pokemon := v_pok.id;
    v_pvpmax  := pv_au_niveau(v_pok.pv_base, v_pok.niveau);
    --  ── LA LIGNE DE LA 0049 ─────────────────────────────────────────
    --
    --  Il arrive COMME IL EST. Deux rencontres dans le même sujet, et
    --  la seconde se joue avec le Pokémon qu'on a — pas avec un
    --  Pokémon neuf. C'est ce que « ils se soignent à la clôture » veut
    --  dire, et c'est ce qui rend les Potions utiles.
    v_pvp := pv_dans_le_sujet(v_sujet, v_pokemon, v_pvpmax);
  end if;

  insert into combat (
    sujet_id, message_id, joueur_id, espece_id, niveau_sauvage,
    pv_sauvage, pv_sauvage_max, pokemon_id, pv_pokemon, pv_pokemon_max,
    chromatique, sexe_sauvage, talent_sauvage
  ) values (
    v_sujet, v_message, v_joueur, v_espece, v_niveau,
    v_pvs, v_pvs, v_pokemon, v_pvp, v_pvpmax,
    v_chroma, v_sexe, nullif(v_talent, 0)
  ) returning id into v_id;

  return jsonb_build_object(
    'combatId',   v_id,
    'ouvert',     true,
    'combattant', v_pokemon,
    'pvSauvage',  v_pvs,
    'pvPokemon',  v_pvp,
    'pvPokemonMax', v_pvpmax,
    --  LE RENDRE PLUTÔT QUE DE LE FAIRE RELIRE : l'appelant vient de
    --  le décider, mais c'est la base qui dit ce qu'elle a écrit.
    'chromatique', v_chroma
  );
end $$ language plpgsql security definer set search_path = public, extensions;

--  ── 3 · CE QUE LA RELÈVE LIT POUR JOUER ───────────────────────────────

create or replace function combat_pour_jouer(p jsonb)
returns jsonb as $$
declare
  v_sujet integer := (p->>'sujetId')::integer;
  v_c     combat%rowtype;
  v_pok   record;
  v_esp   record;
  v_siens jsonb;
  v_leurs jsonb;
  v_equipe jsonb;
begin
  select * into v_c from combat where sujet_id = v_sujet and etat = 'ouvert';
  if not found then
    return null;
  end if;

  select e.nom_fr, e.types, e.pv_base, e.att_base, e.def_base, e.capture_base
    into v_esp from espece e where e.id = v_c.espece_id;

  --  ── LES CAPACITÉS D'EN FACE (0061) ─────────────────────────────
  --
  --  DANS UN DUEL, CE SONT CELLES QU'IL A CHOISIES — on lit la table
  --  de liaison, pas la fonction de dotation. C'est toute la
  --  différence avec un sauvage : un sauvage n'a jamais choisi.
  if v_c.genre = 'duel' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', c.id, 'nom', c.nom, 'type', c.type,
             'puissance', c.puissance, 'precision', c."precision"
           ) order by pc.position), '[]'::jsonb)
      into v_leurs
      from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
     where pc.pokemon_id = v_c.adverse_pokemon_id;
  else
    --  Les capacités du sauvage, tirées à son niveau : il joue avec les
    --  mêmes règles que les autres.
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', c.id, 'nom', c.nom, 'type', c.type,
             'puissance', c.puissance, 'precision', c."precision"
           ) order by c.id), '[]'::jsonb)
      into v_leurs
      from capacite c
     where c.id = any (capacites_de_depart(v_c.espece_id, v_c.niveau_sauvage));
  end if;

  --  Et celles du combattant, RANGÉES et non tirées : il les a
  --  choisies, ou la dotation les lui a posées.
  if v_c.pokemon_id is not null then
    select pk.id, pk.surnom, pk.niveau, ep.nom_fr, ep.types,
           ep.pv_base, ep.att_base, ep.def_base
      into v_pok
      from pokemon pk join espece ep on ep.id = pk.espece_id
     where pk.id = v_c.pokemon_id;

    select coalesce(jsonb_agg(jsonb_build_object(
             'id', c.id, 'nom', c.nom, 'type', c.type,
             'puissance', c.puissance, 'precision', c."precision"
           ) order by pc.position), '[]'::jsonb)
      into v_siens
      from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
     where pc.pokemon_id = v_c.pokemon_id;
  end if;

  --  ── L'ÉQUIPE, BANC COMPRIS ─────────────────────────────────────
  --
  --  Tout le monde, y compris celui qui se bat : « changer » doit
  --  pouvoir refuser « celui-là se bat déjà » en le NOMMANT, et pour le
  --  nommer il faut l'avoir.
  --
  --  LES PV SONT CEUX DU SUJET (0049), pas le maximum. Un Pokémon
  --  blessé plus tôt dans le sujet revient blessé, et c'est toute la
  --  décision du 18 novembre.
  select coalesce(jsonb_agg(jsonb_build_object(
           'position',  m.position,
           'pokemonId', m.id,
           'nom',       m.nom_fr,
           'surnom',    m.surnom,
           'niveau',    m.niveau,
           'types',     to_jsonb(m.types),
           'pv',        pv_dans_le_sujet(v_sujet, m.id, m.pvmax),
           'pvMax',     m.pvmax,
           'attaque',   stat_au_niveau(m.att_base, m.niveau),
           'defense',   stat_au_niveau(m.def_base, m.niveau),
           'capacites', m.capacites
         ) order by m.position asc nulls last, m.capture_le asc), '[]'::jsonb)
    into v_equipe
    from (
      select pk.id, pk.position, pk.surnom, pk.niveau, pk.capture_le,
             e.nom_fr, e.types, e.att_base, e.def_base,
             pv_au_niveau(e.pv_base, pk.niveau) as pvmax,
             coalesce((
               select jsonb_agg(jsonb_build_object(
                        'id', c.id, 'nom', c.nom, 'type', c.type,
                        'puissance', c.puissance, 'precision', c."precision"
                      ) order by pc.position)
                 from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
                where pc.pokemon_id = pk.id
             ), '[]'::jsonb) as capacites
        from pokemon pk join espece e on e.id = pk.espece_id
       --  L'ÉQUIPE DE CELUI DONT C'EST LE TOUR (0061). Hors duel,
       --  `a_qui` est nul et c'est celle du joueur du combat — ce qui
       --  était le seul cas. Dans un duel, servir toujours celle du
       --  défieur donnerait à l'autre une liste de Pokémon qui ne sont
       --  pas les siens au moment de changer.
       where pk.joueur_id = coalesce(v_c.a_qui, v_c.joueur_id)
         and pk.emplacement = 'equipe'
    ) m;

  return jsonb_build_object(
    'combatId', v_c.id,
    'sujetId',  v_c.sujet_id,
    'joueurId', v_c.joueur_id,
    'tour',     v_c.tour,
    --  ── CE QUE LE DUEL AJOUTE (0061) ─────────────────────────────
    --
    --  `genre` d'abord, parce que tout le reste en dépend. Puis les
    --  deux identifiants d'en face — pour écrire l'expérience et les
    --  PV du bon Pokémon — et `aQui`, qui dit de qui on attend le
    --  prochain message.
    'genre',    v_c.genre,
    'adverseJoueurId',  v_c.adverse_joueur_id,
    'adversePokemonId', v_c.adverse_pokemon_id,
    'aQui',     v_c.a_qui,
    'sauvage', jsonb_build_object(
      'especeId',  v_c.espece_id,
      --  ── L'ÉCLAT, POUR QUE LA CAPTURE PUISSE LE RECOPIER ─────────
      --
      --  Il est décidé au tirage de la rencontre et écrit sur la
      --  ligne du combat (0070). Il remonte ici parce que c'est
      --  `jouer_un_tour` qui écrit la ligne `capture` du registre, et
      --  qu'un chromatique capturé doit rester chromatique dans la
      --  boîte. Sans ce chemin, l'éclat mourait avec le combat.
      'chromatique', v_c.chromatique,
      --  ── LE SEXE ET LE TALENT REMONTENT PAR LE MÊME CHEMIN (0086) ─
      --
      --  Et pour la raison écrite juste au-dessus : c'est
      --  `jouer_un_tour` qui écrit la ligne `capture` du registre, et
      --  un Pokémon capturé doit garder le sexe et le talent qu'il
      --  avait en face. Sans ce chemin, ils mouraient avec le combat —
      --  comme l'éclat avant la 0070.
      --
      --  LE TALENT SORT PAR SON IDENTIFIANT, pas par son nom : la base
      --  n'a pas de table des talents, et c'est la relève qui retrouve
      --  le nom dans `data/talents.json`.
      'sexe',        v_c.sexe_sauvage,
      'talentId',    v_c.talent_sauvage,
      --  LE SURNOM D'EN FACE, quand c'est le Pokémon d'un joueur : il
      --  l'a nommé, et le message doit l'appeler par son nom.
      'surnom',    case when v_c.genre = 'duel'
                        then (select pk.surnom from pokemon pk
                               where pk.id = v_c.adverse_pokemon_id)
                        else null end,
      'nom',       v_esp.nom_fr,
      'niveau',    v_c.niveau_sauvage,
      'types',     to_jsonb(v_esp.types),
      'pv',        v_c.pv_sauvage,
      'pvMax',     v_c.pv_sauvage_max,
      'attaque',   stat_au_niveau(v_esp.att_base, v_c.niveau_sauvage),
      'defense',   stat_au_niveau(v_esp.def_base, v_c.niveau_sauvage),
      --  POUR LA POKÉ BALL. Il est ici et pas ailleurs parce que c'est
      --  la même lecture : un appel de plus pour un chiffre qu'on avait
      --  déjà sous la main serait un aller-retour pour rien.
      'capture',   v_esp.capture_base,
      'capacites', v_leurs
    ),
    'combattant', case when v_pok.id is null then null else jsonb_build_object(
      'pokemonId', v_pok.id,
      'nom',       v_pok.nom_fr,
      'surnom',    v_pok.surnom,
      'niveau',    v_pok.niveau,
      'types',     to_jsonb(v_pok.types),
      'pv',        v_c.pv_pokemon,
      'pvMax',     v_c.pv_pokemon_max,
      'attaque',   stat_au_niveau(v_pok.att_base, v_pok.niveau),
      'defense',   stat_au_niveau(v_pok.def_base, v_pok.niveau),
      'capacites', coalesce(v_siens, '[]'::jsonb)
    ) end,
    'equipe', v_equipe,
    --  LE SAC, parce que la Poké Ball et les objets en ont besoin et
    --  que c'est encore la même lecture.
    --
    --  AVEC LE SLUG ET LA FAMILLE, pas seulement la quantité : le
    --  domaine choisit le multiplicateur d'une ball et le soin d'une
    --  potion PAR SON SLUG — « quick-ball », « super-potion » — et
    --  aller les chercher par un second appel serait un aller-retour
    --  pour une ligne qu'on avait déjà jointe.
    --
    --  Les quantités sont celles de la BASE : ce que le registre du
    --  sujet a déjà consommé n'est pas déduit ici, il l'est à la
    --  clôture comme tout le reste.
    'sac', coalesce((
      select jsonb_agg(jsonb_build_object(
               'objetId',  s.objet_id,
               'quantite', s.quantite,
               'slug',     o.slug,
               'nom',      o.nom,
               'famille',  o.famille
             ) order by o.famille, o.id)
        from sac s join objet o on o.id = s.objet_id
       --  LE SAC DE CELUI DONT C'EST LE TOUR, même raison que
       --  l'équipe. Un duel n'autorise pas encore les objets, mais
       --  servir le sac du défieur à l'autre serait un piège posé pour
       --  le jour où il les autorisera.
       where s.joueur_id = coalesce(v_c.a_qui, v_c.joueur_id) and s.quantite > 0
    ), '[]'::jsonb)
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

--  ── 4 · CE QUE LE SUJET MONTRE ────────────────────────────────────────

create or replace function combat_du_sujet(p jsonb)
returns jsonb as $$
  select jsonb_build_object(
    'combatId',     c.id,
    'joueurId',     c.joueur_id,
    'genre',        c.genre,
    'especeId',     c.espece_id,
    'nom',          e.nom_fr,
    'niveau',       c.niveau_sauvage,
    'types',        to_jsonb(e.types),
    --  LE SEXE ET LE TALENT DU SAUVAGE (0086), pour l'infobulle de la
    --  carte : « il faut afficher aussi le talent du pokémon, son
    --  sexe ». Ils sont déjà affichés dans le sujet, donc ils ont leur
    --  place ici — c'est la règle de cette fonction, qui « ne rend que
    --  ce qui est déjà affiché dans le sujet ».
    'sexe',         c.sexe_sauvage,
    'talentId',     c.talent_sauvage,
    'pvSauvage',    c.pv_sauvage,
    'pvSauvageMax', c.pv_sauvage_max,
    'pokemonId',    c.pokemon_id,
    'pvPokemon',    c.pv_pokemon,
    'pvPokemonMax', c.pv_pokemon_max,
    'tour',         c.tour
  )
  from combat c join espece e on e.id = c.espece_id
  where c.sujet_id = (p->>'sujetId')::integer and c.etat = 'ouvert';
$$ language sql stable security definer set search_path = public, extensions;

comment on function combat_du_sujet(jsonb) is
  'Le combat ouvert d''un sujet, ou rien. Sert à la barre d''actions '
  'pour choisir ses boutons ; ne rend que ce qui est déjà affiché '
  'dans le sujet. Depuis la 0062, rend aussi le genre : un duel entre '
  'deux autres joueurs ne doit pas servir de boutons à qui passe.';

revoke all on function combat_du_sujet(jsonb) from public;
grant execute on function combat_du_sujet(jsonb) to anon, authenticated, service_role;

-- ── 2 · MON COMBAT, DES DEUX CÔTÉS ──────────────────────────────────
--
--  Réémise depuis la version en force (`0051`), la seule qui ait jamais
--  existé. Ce qui change y est marqué ; le reste est mot pour mot.

create or replace function mon_combat(p jsonb)
returns jsonb as $$
declare
  v_sujet   integer := (p->>'sujetId')::integer;
  v_moi     uuid    := joueur_courant();
  v_c       combat%rowtype;
  v_esp     record;
  v_siens   jsonb;
  v_equipe  jsonb;
  v_sac     jsonb;
  --  ── CE QUI EST NEUF ───────────────────────────────────────────────
  --  `v_mien` : le combat est-il vu depuis le côté de `joueur_id` ?
  --  Tout le reste en découle, et c'est la seule bascule du fichier.
  v_mien    boolean;
  v_a_moi   uuid;      -- mon Pokémon, de mon point de vue
  v_en_face uuid;      -- le sien, quand c'est un duel
  v_pv      integer;   -- mes PV
  v_pv_max  integer;
  v_f_pv    integer;   -- ceux d'en face
  v_f_pvmax integer;
  v_f_niv   smallint;
  v_f_nom   text;
  v_f_types text[];
  v_f_surnom text;
  v_adverse text;
begin
  --  SANS LAISSEZ-PASSER, RIEN. Un visiteur déconnecté voit la carte
  --  dans le sujet (`combat_du_sujet`) et c'est tout.
  if v_moi is null then
    return null;
  end if;

  --  ── LES DEUX CÔTÉS, DANS LA REQUÊTE ────────────────────────────────
  --
  --  LE `OR` EST LA CORRECTION DE CETTE MIGRATION. Il reste DANS la
  --  requête, comme le `joueur_id = v_moi` de la 0051 : une lecture qui
  --  trouve puis vérifie laisse passer le jour où quelqu'un oublie le
  --  `if`.
  --
  --  ET IL NE LÂCHE RIEN DE PLUS QU'AVANT pour un sauvage :
  --  `adverse_joueur_id` est `null` dans un combat sauvage, et
  --  `null = v_moi` n'est jamais vrai.
  select * into v_c
    from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (joueur_id = v_moi or adverse_joueur_id = v_moi);
  if not found then
    return null;
  end if;

  v_mien := (v_c.joueur_id = v_moi);

  if v_mien then
    v_a_moi   := v_c.pokemon_id;
    v_en_face := v_c.adverse_pokemon_id;
    v_pv      := v_c.pv_pokemon;
    v_pv_max  := v_c.pv_pokemon_max;
    v_f_pv    := v_c.pv_sauvage;
    v_f_pvmax := v_c.pv_sauvage_max;
  else
    --  L'ADVERSAIRE D'UN DUEL : tout est retourné. Ses PV sont ceux que
    --  la table appelle « sauvage », et le « sauvage » qu'il voit est
    --  le Pokémon du défieur.
    v_a_moi   := v_c.adverse_pokemon_id;
    v_en_face := v_c.pokemon_id;
    v_pv      := v_c.pv_sauvage;
    v_pv_max  := v_c.pv_sauvage_max;
    v_f_pv    := v_c.pv_pokemon;
    v_f_pvmax := v_c.pv_pokemon_max;
  end if;

  --  ── QUI EST EN FACE, ET SOUS QUEL NOM ─────────────────────────────
  --
  --  Vu du défieur, c'est la colonne `espece_id` — vraie pour un
  --  sauvage comme pour un duel, c'est le sens qu'elle a depuis la
  --  0060. Vu de l'adversaire, il faut aller lire le Pokémon d'en face.
  if v_mien then
    select e.nom_fr, e.types into v_esp from espece e where e.id = v_c.espece_id;
    v_f_nom   := v_esp.nom_fr;
    v_f_types := v_esp.types;
    v_f_niv   := v_c.niveau_sauvage;
  else
    select e.nom_fr, e.types, pk.niveau, pk.surnom
      into v_f_nom, v_f_types, v_f_niv, v_f_surnom
      from pokemon pk join espece e on e.id = pk.espece_id
     where pk.id = v_en_face;
  end if;

  --  LE SURNOM DE CELUI D'EN FACE, QUAND C'EN EST UN DE JOUEUR. Un
  --  dresseur a nommé son Pokémon ; l'appeler par son espèce dans la
  --  barre de celui qui l'affronte serait lui retirer ce nom. Un
  --  sauvage n'en a pas, et `null` dit exactement ça.
  if v_mien and v_c.genre = 'duel' and v_en_face is not null then
    select pk.surnom into v_f_surnom from pokemon pk where pk.id = v_en_face;
  end if;

  --  LE PSEUDO DE L'AUTRE DRESSEUR, pour que la barre puisse écrire
  --  « à Erin de frapper » plutôt que « ce n'est pas ton tour ».
  if v_c.genre = 'duel' then
    select j.pseudo into v_adverse from joueur j
     where j.id = case when v_mien then v_c.adverse_joueur_id else v_c.joueur_id end;
  end if;

  --  LES QUATRE CAPACITÉS, DANS L'ORDRE DE LEURS CASES. C'est l'ordre
  --  que la barre affichera, et c'est celui de la table de liaison —
  --  donc le même que sur la carte de dresseur.
  --
  --  CELLES DE MON POKÉMON, PAS DE CELUI DE `joueur_id` : servir les
  --  capacités du défieur à son adversaire lui ferait choisir une
  --  attaque que son Pokémon ne connaît pas, et la relève la refuserait
  --  après coup (0061 valide la capacité contre la liste de
  --  l'ATTAQUANT).
  if v_a_moi is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', c.id, 'nom', c.nom, 'type', c.type,
             'puissance', c.puissance
           ) order by pc.position), '[]'::jsonb)
      into v_siens
      from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
     where pc.pokemon_id = v_a_moi;
  end if;

  --  L'ÉQUIPE POUR « CHANGER ». Avec les PV du sujet (0049), parce que
  --  la barre doit pouvoir griser — non, DIRE — qu'un Pokémon est à
  --  terre avant que le joueur ne clique.
  --
  --  `combat` SE LIT SUR MON POKÉMON À MOI. Vu de l'adversaire, c'est
  --  `adverse_pokemon_id` qui porte la mention « se bat » ; la 0051
  --  comparait à `v_c.pokemon_id`, et l'adversaire aurait vu son propre
  --  combattant libre.
  select coalesce(jsonb_agg(jsonb_build_object(
           'position', m.position,
           'nom',      m.nom_fr,
           'surnom',   m.surnom,
           'niveau',   m.niveau,
           'pv',       pv_dans_le_sujet(v_sujet, m.id, m.pvmax),
           'pvMax',    m.pvmax,
           'combat',   m.id = v_a_moi
         ) order by m.position asc nulls last, m.capture_le asc), '[]'::jsonb)
    into v_equipe
    from (
      select pk.id, pk.position, pk.surnom, pk.niveau, pk.capture_le,
             e.nom_fr, pv_au_niveau(e.pv_base, pk.niveau) as pvmax
        from pokemon pk join espece e on e.id = pk.espece_id
       where pk.joueur_id = v_moi and pk.emplacement = 'equipe'
    ) m;

  --  LE SAC, RÉDUIT À CE QUI SERT EN COMBAT. Les pierres d'évolution
  --  et les objets tenus n'ont rien à faire dans une liste où chaque
  --  ligne est un tour dépensé.
  --
  --  IL EST SERVI MÊME EN DUEL, où la 0061 refuse les objets. Deux
  --  raisons : la règle n'est pas tranchée (« cela compte comme un
  --  tour », et rien d'autre), et c'est la BARRE qui décide de ne pas
  --  l'offrir. Le jour où la règle existe, rien à rouvrir ici.
  select coalesce(jsonb_agg(jsonb_build_object(
           'objetId',  s.objet_id,
           'nom',      o.nom,
           'famille',  o.famille,
           'quantite', s.quantite
         ) order by o.famille, o.id), '[]'::jsonb)
    into v_sac
    from sac s join objet o on o.id = s.objet_id
   where s.joueur_id = v_moi and s.quantite > 0
     and o.famille in ('ball', 'soin');

  return jsonb_build_object(
    'combatId',     v_c.id,
    'genre',        v_c.genre,
    --  `a_qui` EST NULL DANS UN COMBAT SAUVAGE, et `null = v_moi` est
    --  faux : d'où le `coalesce`. Sans lui, un combat sauvage rendrait
    --  `aMoi: false` et la barre croirait que le joueur attend son
    --  tour — contre un sauvage qui ne postera jamais.
    'aMoi',         coalesce(v_c.a_qui = v_moi, true),
    'adverse',      v_adverse,
    'tour',         v_c.tour,
    'sauvage',      jsonb_build_object(
      'nom',    v_f_nom,
      'surnom', v_f_surnom,
      'niveau', v_f_niv,
      'types',  to_jsonb(v_f_types),
      'pv',     v_f_pv,
      'pvMax',  v_f_pvmax
    ),
    'pvPokemon',    v_pv,
    'pvPokemonMax', v_pv_max,
    'capacites',    coalesce(v_siens, '[]'::jsonb),
    'equipe',       v_equipe,
    'sac',          v_sac
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

--  ── 5 · CE QUE LA BARRE LIT ───────────────────────────────────────────

create or replace function mon_combat(p jsonb)
returns jsonb as $$
declare
  v_sujet   integer := (p->>'sujetId')::integer;
  v_moi     uuid    := joueur_courant();
  v_c       combat%rowtype;
  v_esp     record;
  v_siens   jsonb;
  v_equipe  jsonb;
  v_sac     jsonb;
  --  ── CE QUI EST NEUF ───────────────────────────────────────────────
  --  `v_mien` : le combat est-il vu depuis le côté de `joueur_id` ?
  --  Tout le reste en découle, et c'est la seule bascule du fichier.
  v_mien    boolean;
  v_a_moi   uuid;      -- mon Pokémon, de mon point de vue
  v_en_face uuid;      -- le sien, quand c'est un duel
  v_pv      integer;   -- mes PV
  v_pv_max  integer;
  v_f_pv    integer;   -- ceux d'en face
  v_f_pvmax integer;
  v_f_sexe  text;      -- le sexe d'en face (0086)
  v_f_talent integer;  -- son talent, par son identifiant
  v_f_niv   smallint;
  v_f_nom   text;
  v_f_types text[];
  v_f_surnom text;
  v_adverse text;
begin
  --  SANS LAISSEZ-PASSER, RIEN. Un visiteur déconnecté voit la carte
  --  dans le sujet (`combat_du_sujet`) et c'est tout.
  if v_moi is null then
    return null;
  end if;

  --  ── LES DEUX CÔTÉS, DANS LA REQUÊTE ────────────────────────────────
  --
  --  LE `OR` EST LA CORRECTION DE CETTE MIGRATION. Il reste DANS la
  --  requête, comme le `joueur_id = v_moi` de la 0051 : une lecture qui
  --  trouve puis vérifie laisse passer le jour où quelqu'un oublie le
  --  `if`.
  --
  --  ET IL NE LÂCHE RIEN DE PLUS QU'AVANT pour un sauvage :
  --  `adverse_joueur_id` est `null` dans un combat sauvage, et
  --  `null = v_moi` n'est jamais vrai.
  select * into v_c
    from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (joueur_id = v_moi or adverse_joueur_id = v_moi);
  if not found then
    return null;
  end if;

  v_mien := (v_c.joueur_id = v_moi);

  if v_mien then
    v_a_moi   := v_c.pokemon_id;
    v_en_face := v_c.adverse_pokemon_id;
    v_pv      := v_c.pv_pokemon;
    v_pv_max  := v_c.pv_pokemon_max;
    v_f_pv    := v_c.pv_sauvage;
    v_f_pvmax := v_c.pv_sauvage_max;
  else
    --  L'ADVERSAIRE D'UN DUEL : tout est retourné. Ses PV sont ceux que
    --  la table appelle « sauvage », et le « sauvage » qu'il voit est
    --  le Pokémon du défieur.
    v_a_moi   := v_c.adverse_pokemon_id;
    v_en_face := v_c.pokemon_id;
    v_pv      := v_c.pv_sauvage;
    v_pv_max  := v_c.pv_sauvage_max;
    v_f_pv    := v_c.pv_pokemon;
    v_f_pvmax := v_c.pv_pokemon_max;
  end if;

  --  ── QUI EST EN FACE, ET SOUS QUEL NOM ─────────────────────────────
  --
  --  Vu du défieur, c'est la colonne `espece_id` — vraie pour un
  --  sauvage comme pour un duel, c'est le sens qu'elle a depuis la
  --  0060. Vu de l'adversaire, il faut aller lire le Pokémon d'en face.
  if v_mien then
    select e.nom_fr, e.types into v_esp from espece e where e.id = v_c.espece_id;
    v_f_nom   := v_esp.nom_fr;
    v_f_types := v_esp.types;
    v_f_niv   := v_c.niveau_sauvage;
    --  ── LE SEXE ET LE TALENT D'EN FACE (0086) ────────────────────
    --
    --  DANS UN COMBAT SAUVAGE, ILS SONT SUR LA LIGNE DU COMBAT : le
    --  sauvage n'est pas une ligne `pokemon`, il n'existe que là.
    --  DANS UN DUEL VU DU DÉFIEUR, `espece_id` désigne le Pokémon de
    --  l'adversaire (« c'est le sens qu'elle a depuis la 0060 ») mais
    --  `sexe_sauvage` ne le concerne pas — elle vaut « inconnu ». On
    --  va donc chercher les colonnes du vrai Pokémon.
    if v_c.genre = 'duel' and v_en_face is not null then
      select pk.sexe, pk.talent_id into v_f_sexe, v_f_talent
        from pokemon pk where pk.id = v_en_face;
    else
      v_f_sexe   := v_c.sexe_sauvage;
      v_f_talent := v_c.talent_sauvage;
    end if;
  else
    select e.nom_fr, e.types, pk.niveau, pk.surnom, pk.sexe, pk.talent_id
      into v_f_nom, v_f_types, v_f_niv, v_f_surnom, v_f_sexe, v_f_talent
      from pokemon pk join espece e on e.id = pk.espece_id
     where pk.id = v_en_face;
  end if;

  --  LE SURNOM DE CELUI D'EN FACE, QUAND C'EN EST UN DE JOUEUR. Un
  --  dresseur a nommé son Pokémon ; l'appeler par son espèce dans la
  --  barre de celui qui l'affronte serait lui retirer ce nom. Un
  --  sauvage n'en a pas, et `null` dit exactement ça.
  if v_mien and v_c.genre = 'duel' and v_en_face is not null then
    select pk.surnom into v_f_surnom from pokemon pk where pk.id = v_en_face;
  end if;

  --  LE PSEUDO DE L'AUTRE DRESSEUR, pour que la barre puisse écrire
  --  « à Erin de frapper » plutôt que « ce n'est pas ton tour ».
  if v_c.genre = 'duel' then
    select j.pseudo into v_adverse from joueur j
     where j.id = case when v_mien then v_c.adverse_joueur_id else v_c.joueur_id end;
  end if;

  --  LES QUATRE CAPACITÉS, DANS L'ORDRE DE LEURS CASES. C'est l'ordre
  --  que la barre affichera, et c'est celui de la table de liaison —
  --  donc le même que sur la carte de dresseur.
  --
  --  CELLES DE MON POKÉMON, PAS DE CELUI DE `joueur_id` : servir les
  --  capacités du défieur à son adversaire lui ferait choisir une
  --  attaque que son Pokémon ne connaît pas, et la relève la refuserait
  --  après coup (0061 valide la capacité contre la liste de
  --  l'ATTAQUANT).
  if v_a_moi is not null then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', c.id, 'nom', c.nom, 'type', c.type,
             'puissance', c.puissance
           ) order by pc.position), '[]'::jsonb)
      into v_siens
      from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
     where pc.pokemon_id = v_a_moi;
  end if;

  --  L'ÉQUIPE POUR « CHANGER ». Avec les PV du sujet (0049), parce que
  --  la barre doit pouvoir griser — non, DIRE — qu'un Pokémon est à
  --  terre avant que le joueur ne clique.
  --
  --  `combat` SE LIT SUR MON POKÉMON À MOI. Vu de l'adversaire, c'est
  --  `adverse_pokemon_id` qui porte la mention « se bat » ; la 0051
  --  comparait à `v_c.pokemon_id`, et l'adversaire aurait vu son propre
  --  combattant libre.
  select coalesce(jsonb_agg(jsonb_build_object(
           'position', m.position,
           'nom',      m.nom_fr,
           'surnom',   m.surnom,
           'niveau',   m.niveau,
           'pv',       pv_dans_le_sujet(v_sujet, m.id, m.pvmax),
           'pvMax',    m.pvmax,
           'combat',   m.id = v_a_moi
         ) order by m.position asc nulls last, m.capture_le asc), '[]'::jsonb)
    into v_equipe
    from (
      select pk.id, pk.position, pk.surnom, pk.niveau, pk.capture_le,
             e.nom_fr, pv_au_niveau(e.pv_base, pk.niveau) as pvmax
        from pokemon pk join espece e on e.id = pk.espece_id
       where pk.joueur_id = v_moi and pk.emplacement = 'equipe'
    ) m;

  --  LE SAC, RÉDUIT À CE QUI SERT EN COMBAT. Les pierres d'évolution
  --  et les objets tenus n'ont rien à faire dans une liste où chaque
  --  ligne est un tour dépensé.
  --
  --  IL EST SERVI MÊME EN DUEL, où la 0061 refuse les objets. Deux
  --  raisons : la règle n'est pas tranchée (« cela compte comme un
  --  tour », et rien d'autre), et c'est la BARRE qui décide de ne pas
  --  l'offrir. Le jour où la règle existe, rien à rouvrir ici.
  select coalesce(jsonb_agg(jsonb_build_object(
           'objetId',  s.objet_id,
           'nom',      o.nom,
           'famille',  o.famille,
           'quantite', s.quantite
         ) order by o.famille, o.id), '[]'::jsonb)
    into v_sac
    from sac s join objet o on o.id = s.objet_id
   where s.joueur_id = v_moi and s.quantite > 0
     and o.famille in ('ball', 'soin');

  return jsonb_build_object(
    'combatId',     v_c.id,
    'genre',        v_c.genre,
    --  `a_qui` EST NULL DANS UN COMBAT SAUVAGE, et `null = v_moi` est
    --  faux : d'où le `coalesce`. Sans lui, un combat sauvage rendrait
    --  `aMoi: false` et la barre croirait que le joueur attend son
    --  tour — contre un sauvage qui ne postera jamais.
    'aMoi',         coalesce(v_c.a_qui = v_moi, true),
    'adverse',      v_adverse,
    'tour',         v_c.tour,
    --  ── CE QU'IL Y A EN FACE, SEXE ET TALENT COMPRIS (0086) ──────
    --
    --  `v_f_sexe` ET `v_f_talent` SONT CALCULÉS PLUS HAUT, avec les
    --  autres `v_f_` : dans un combat sauvage ils viennent de la ligne
    --  du combat, dans un duel du Pokémon d'en face. Les écrire
    --  directement ici aurait montré le sauvage d'une ligne qui n'en a
    --  pas — c'est exactement ce que `v_f_nom` évite depuis la 0061.
    'sauvage',      jsonb_build_object(
      'nom',    v_f_nom,
      'surnom', v_f_surnom,
      'niveau', v_f_niv,
      'types',  to_jsonb(v_f_types),
      'sexe',   v_f_sexe,
      'talentId', v_f_talent,
      'pv',     v_f_pv,
      'pvMax',  v_f_pvmax
    ),
    'pvPokemon',    v_pv,
    'pvPokemonMax', v_pv_max,
    'capacites',    coalesce(v_siens, '[]'::jsonb),
    'equipe',       v_equipe,
    'sac',          v_sac
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

--  ── 6 · CE QUE LA CLÔTURE RECOPIE ─────────────────────────────────────

create or replace function appliquer_cloture(p jsonb) returns jsonb as $$
declare
  v_sujet    bigint := (p->>'sujetId')::bigint;
  v_code     text   := p->>'code';
  versement  jsonb;
  effets     jsonb;
  v_joueur   uuid;
  v_premier  uuid := null;
  v_pokemon  uuid;
  n_joueurs  integer := 0;
begin
  if v_sujet is null then
    raise exception 'appliquer_cloture : sujetId manquant dans %', p::text;
  end if;
  if v_code is null or v_code = '' then
    raise exception 'appliquer_cloture : code manquant pour le sujet %', v_sujet;
  end if;
  if exists (select 1 from cloture c where c.sujet_id = v_sujet) then
    raise exception 'Le sujet % est déjà clôturé.', v_sujet;
  end if;
  if p->'versements' is null or jsonb_typeof(p->'versements') <> 'array' then
    raise exception 'appliquer_cloture : « versements » doit être un tableau';
  end if;

  for versement in select * from jsonb_array_elements(p->'versements') loop
    v_joueur := (versement->>'joueurId')::uuid;
    effets   := versement->'effets';
    if v_joueur is null then
      raise exception 'appliquer_cloture : un versement sans joueurId';
    end if;
    if effets is null or jsonb_typeof(effets) <> 'object' then
      raise exception 'appliquer_cloture : effets manquants pour le joueur %', v_joueur;
    end if;
    v_premier := coalesce(v_premier, v_joueur);
    n_joueurs := n_joueurs + 1;

    update sac s
       set quantite = s.quantite - d.quantite
      from (
        select (e->>'objetId')::int as objet_id, (e->>'quantite')::int as quantite
          from jsonb_array_elements(coalesce(effets->'objetsConsommes', '[]'::jsonb)) e
      ) d
     where s.joueur_id = v_joueur and s.objet_id = d.objet_id;

    insert into sac (joueur_id, objet_id, quantite)
    select v_joueur, (e->>'objetId')::int, (e->>'quantite')::int
      from jsonb_array_elements(coalesce(effets->'objetsAjoutes', '[]'::jsonb)) e
        on conflict (joueur_id, objet_id)
        do update set quantite = sac.quantite + excluded.quantite;

    --  ── L'ÉCLAT ENTRE DANS LA BOÎTE AVEC LE POKÉMON ──────────────
    --
    --  `coalesce(…, false)` : la clé n'est écrite que quand elle est
    --  vraie — une capture ordinaire ne la porte pas, et c'est
    --  l'immense majorité d'entre elles. Sans le `coalesce`, chacune
    --  insérerait un `null` dans une colonne `not null`.
    --  ── CE QU'UN POKÉMON CAPTURÉ GARDE DE SA RENCONTRE ───────────
    --
    --  L'éclat depuis la 0070, le sexe et le talent depuis la 0086. Les
    --  trois sont décidés UNE FOIS, au tirage, et recopiés ici : un
    --  individu ne se retire pas au sort en arrivant dans sa boîte.
    --
    --  `sexe` RETOMBE SUR « inconnu » ET PAS SUR UN TIRAGE : une espèce
    --  sans sexe n'en reçoit pas, et une ligne écrite avant aujourd'hui
    --  n'en porte pas. Les deux doivent donner la même chose.
    insert into pokemon (
      joueur_id, espece_id, niveau, emplacement, capture_dans, chromatique,
      sexe, talent_id
    )
    select v_joueur, (e->>'especeId')::int, (e->>'niveau')::smallint, 'boite', v_sujet,
           coalesce((e->>'chromatique')::boolean, false),
           case when e->>'sexe' in ('m', 'f') then e->>'sexe' else 'inconnu' end,
           nullif((e->>'talentId')::int, 0)
      from jsonb_array_elements(coalesce(effets->'captures', '[]'::jsonb)) e;

    for v_pokemon in
      select (e->>'pokemonId')::uuid
        from jsonb_array_elements(coalesce(effets->'xpParPokemon', '[]'::jsonb)) e
    loop
      update pokemon q
         set xp = q.xp + d.gain
        from (
          select (e->>'gain')::int as gain
            from jsonb_array_elements(coalesce(effets->'xpParPokemon', '[]'::jsonb)) e
           where (e->>'pokemonId')::uuid = v_pokemon
        ) d
       where q.id = v_pokemon and q.joueur_id = v_joueur;
      perform monter_niveaux(v_pokemon);
    end loop;

    update joueur j
       set pokedollars = j.pokedollars + coalesce((effets->>'pokedollars')::int, 0)
     where j.id = v_joueur;

    insert into pokedex (joueur_id, espece_id, croise_le)
    select v_joueur, e::text::int,
           --  LA DATE DU REGISTRE, pas celle de la clôture : voir l'en-tête
           --  de cette section. `ranger_pokedex` lit la même source, et les
           --  deux fonctions disent donc la même date.
           coalesce(
             pokedex_date_du_registre(v_sujet, v_joueur, e::text::int),
             now())
      from jsonb_array_elements(coalesce(effets->'especesCroisees', '[]'::jsonb)) e
        on conflict (joueur_id, espece_id)
        do update set croise_le = least(pokedex.croise_le, excluded.croise_le);

    insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
    select v_joueur, (e->>'especeId')::int,
           coalesce(
             pokedex_date_du_registre(v_sujet, v_joueur, (e->>'especeId')::int),
             now()),
           coalesce(
             pokedex_date_du_registre(
               v_sujet, v_joueur, (e->>'especeId')::int, 'capture'),
             now())
      from jsonb_array_elements(coalesce(effets->'captures', '[]'::jsonb)) e
        on conflict (joueur_id, espece_id)
        do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                      attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);
  end loop;

  if n_joueurs = 0 then
    raise exception 'appliquer_cloture : aucun versement pour le sujet %', v_sujet;
  end if;

  --  Le bilan entre en base AVEC la clôture, dans la même transaction.
  --  C'est ce qui garantit qu'un bilan existe toujours pour toute clôture
  --  appliquée, même si le forum est injoignable à cet instant.
  insert into cloture (sujet_id, clos_par, resultat, code, bilan, mentionne)
  values (v_sujet, v_premier, p->'versements', v_code, p->>'bilan', p->>'mentionne');

  return jsonb_build_object('sujetId', v_sujet, 'joueurs', n_joueurs, 'code', v_code);
end $$ language plpgsql security definer;

--  ── 7 · LA CARTE QUE LE JOUEUR LIT EN PREMIER ─────────────────────

create or replace function cartes_a_poster(p jsonb)
returns jsonb as $$
  select coalesce(jsonb_agg(c order by c.ouvert_le), '[]'::jsonb)
    from (
      select jsonb_build_object(
        'combatId',  cb.id,
        'sujetId',   cb.sujet_id,
        'messageId', cb.message_id,
        'essais',    cb.carte_essais,
        --  UNE CARTE DÉJÀ POSTÉE UNE FOIS EST UN RAPPEL, et elle ne
        --  s'écrit pas pareil : « un Debugant sauvage apparaît » est
        --  faux la seconde fois. `carte_message_id` porte le message
        --  du premier envoi et ne s'efface jamais — c'est lui qui
        --  distingue les deux, sans colonne de plus.
        'rappel',    cb.carte_message_id is not null,
        'mentionne', j.pseudo,
        --  ── LE GENRE, ET QUI EST EN FACE (0060) ───────────────────
        --
        --  `sauvage` garde son nom de clé : c'est « le combattant d'en
        --  face », et toute la chaîne TypeScript le lit ainsi depuis
        --  la 0047. Ce qui change, c'est qu'on dit maintenant S'IL
        --  EST SAUVAGE — sans quoi la carte d'un duel s'écrirait « un
        --  Ponyta sauvage apparaît » à propos du Pokémon d'un joueur.
        'genre',     cb.genre,
        --  LE PSEUDO DE L'ADVERSAIRE, nul pour un sauvage. C'est la
        --  seule chose de plus qu'une carte de duel doit dire, et elle
        --  vient d'ici plutôt que d'une seconde requête : la carte se
        --  poste à partir de cette ligne et de rien d'autre.
        'adverse',   ja.pseudo,
        'sauvage', jsonb_build_object(
          'especeId', es.id,
          'nom',     es.nom_fr,
          'niveau',  cb.niveau_sauvage,
          'types',   to_jsonb(es.types),
          --  LES PV RESTANTS, pas le maximum : si la carte repart
          --  après un tour déjà joué — ce qui n'arrive qu'en cas
          --  d'incident —, elle doit dire l'état réel, pas celui de
          --  l'ouverture.
          --  LE SEXE ET LE TALENT (0086), pour l'infobulle de la
          --  carte : « notamment quand tu affiches une rencontre ».
          --  C'est la carte que le joueur lit en premier, donc c'est
          --  là que l'information compte le plus.
          'sexe',    cb.sexe_sauvage,
          'talentId', cb.talent_sauvage,
          'pv',      cb.pv_sauvage,
          --  LE MAXIMUM NE PART QUE POUR UN RAPPEL. À l'apparition, le
          --  sauvage est entier et « 30/30 PV » ferait croire qu'il a
          --  déjà pris des coups ; au rappel, il peut être entamé et
          --  « 18 PV » tout court ne dit plus rien.
          'pvMax',   case when cb.carte_message_id is null
                          then null else cb.pv_sauvage_max end,
          'attaque', stat_au_niveau(es.att_base, cb.niveau_sauvage),
          'defense', stat_au_niveau(es.def_base, cb.niveau_sauvage)
        ),
        'combattant', case when pk.id is null then null else jsonb_build_object(
          'especeId', ep.id,
          'nom',     ep.nom_fr,
          'surnom',  pk.surnom,
          'niveau',  pk.niveau,
          'types',   to_jsonb(ep.types),
          'pv',      cb.pv_pokemon,
          'pvMax',   cb.pv_pokemon_max,
          'attaque', stat_au_niveau(ep.att_base, pk.niveau),
          'defense', stat_au_niveau(ep.def_base, pk.niveau)
        ) end
      ) as c, cb.ouvert_le
      from combat cb
      join joueur j  on j.id = cb.joueur_id
      left join joueur ja on ja.id = cb.adverse_joueur_id
      join espece es on es.id = cb.espece_id
      left join pokemon pk on pk.id = cb.pokemon_id
      left join espece  ep on ep.id = pk.espece_id
      --  ON NE POSTE QUE LES COMBATS OUVERTS. Un combat clos avant que
      --  sa carte ne parte — le sujet clôturé entre-temps — n'a plus
      --  de carte à poster : annoncer « à toi de jouer » dans un sujet
      --  fermé serait pire que le silence.
      where cb.carte_poste_le is null and cb.etat = 'ouvert'
      order by cb.ouvert_le
      limit greatest(1, least(coalesce((p->>'combien')::integer, 10), 50))
    ) c;
$$ language sql stable security definer set search_path = public, extensions;
