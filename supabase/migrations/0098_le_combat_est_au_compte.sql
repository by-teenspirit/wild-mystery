-- ════════════════════════════════════════════════════════════════════
--  0098 · Le combat appartient au compte, pas au sujet
--
--  « Je me suis trompée de compte, j'ai répondu avec Arceus. Ça veut
--  dire que quand un combat est ouvert, tu ne fais pas en fonction du
--  compte avec lequel on est connecté : il faut corriger ça.
--
--  Sur des rps en zone sauvage à 2, le personnage 1 va faire
--  apparaître un pokémon, puis le personnage 2 va répondre et faire
--  apparaître un pokémon. Ensuite, le personnage 1 va agir sur le
--  pokémon que lui, il a rencontré. De même pour le personnage 2. Ils
--  ne doivent pas pouvoir se lancer un défi l'un à l'autre avant ça.
--  Mais ils peuvent ensuite se défier s'ils veulent. » — 3 décembre.
--
--  ── CE QUI L'INTERDISAIT TENAIT EN UN INDEX ─────────────────────────
--
--  La 0046 a posé :
--
--      create unique index combat_un_seul_ouvert_par_sujet
--        on combat (sujet_id) where etat = 'ouvert';
--
--  UN SEUL COMBAT OUVERT PAR SUJET. C'était juste tant qu'un sujet de
--  zone sauvage était une chasse solitaire ; ça ne l'est plus. Et
--  l'index n'était que la moitié du problème : une demi-douzaine de
--  fonctions demandent « le combat ouvert de ce sujet » sans dire pour
--  qui, parce qu'il ne pouvait y en avoir qu'un.
--
--  ── LA RÈGLE DEVIENT : UN COMBAT OUVERT PAR JOUEUR ET PAR SUJET ─────
--
--  Et « joueur » veut dire LES DEUX CÔTÉS. Un duel occupe ses deux
--  joueurs : celui qui a accepté est `adverse_joueur_id`, et il ne
--  doit pas pouvoir ouvrir une rencontre sauvage à côté de son duel.
--
--  L'INDEX PARTIEL NE SAIT PAS DIRE ÇA — il porte sur des colonnes,
--  pas sur un « ou ». Il tient donc la moitié qui s'écrit en index —
--  un combat par `joueur_id` — et un déclencheur tient l'autre. Les
--  deux ensemble, et pas le déclencheur seul : un index est tenu par
--  le moteur même sous deux transactions concurrentes, un déclencheur
--  qui lit puis écrit ne l'est pas.
--
--  ── POURQUOI LA BARRE SE TROMPAIT DE COMPTE ─────────────────────────
--
--  `combat_du_sujet` est la lecture PUBLIQUE qui dit à la barre
--  d'actions s'il y a un combat ici. Publique veut dire sans
--  laissez-passer, donc sans identité : elle rendait « le » combat du
--  sujet, et la barre basculait en combat pour n'importe qui.
--
--  Elle rend maintenant le numéro de compte Forumactif des deux côtés,
--  et accepte qu'on lui dise lequel on est. Ce numéro n'est pas un
--  secret : il est dans chaque lien de profil du sujet, et la carte du
--  Maître du Jeu nomme déjà le dresseur.
--
--  ── LES CINQ FONCTIONS SONT RECOPIÉES EN ENTIER ─────────────────────
--
--  `create or replace` remplace un corps, il ne le rapièce pas : une
--  fonction qu'on touche se réémet en entier. C'est la règle de la
--  0086, et ce qui change ici est marqué à chaque fois.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · L'INDEX, ET LE DÉCLENCHEUR QUI TIENT L'AUTRE MOITIÉ ──────────

drop index if exists combat_un_seul_ouvert_par_sujet;

create unique index if not exists combat_un_ouvert_par_joueur
  on combat (sujet_id, joueur_id) where etat = 'ouvert';

comment on index combat_un_ouvert_par_joueur is
  'Un combat ouvert par joueur et par sujet (0098). Le côté adverse '
  'd''un duel est tenu par le déclencheur, qu''un index ne sait pas '
  'écrire.';

--  LE DÉCLENCHEUR DIT LE RESTE : ni le joueur de ce combat-ci, ni son
--  adversaire, ne doivent déjà être engagés dans un combat ouvert de
--  ce sujet.
--
--  `AVANT` INSERTION, ET SEULEMENT L'INSERTION. Les mises à jour de
--  `combat` ne changent jamais ses deux joueurs — elles posent des PV,
--  un tour, un état — et relire la table à chaque PV coûterait une
--  requête par frappe pour une règle que rien ne peut violer là.
create or replace function combat_place_libre()
returns trigger as $$
declare
  v_autre uuid;
begin
  select id into v_autre from combat
   where sujet_id = new.sujet_id
     and etat = 'ouvert'
     and id <> new.id
     and (
       joueur_id = new.joueur_id
       or (new.adverse_joueur_id is not null and joueur_id = new.adverse_joueur_id)
       or (adverse_joueur_id is not null and adverse_joueur_id = new.joueur_id)
       or (adverse_joueur_id is not null and new.adverse_joueur_id is not null
           and adverse_joueur_id = new.adverse_joueur_id)
     );
  if v_autre is not null then
    raise exception 'COMBAT_DEJA_OUVERT';
  end if;
  return new;
end $$ language plpgsql security definer set search_path = public, extensions;

drop trigger if exists combat_une_place_par_joueur on combat;
create trigger combat_une_place_par_joueur
  before insert on combat
  for each row when (new.etat = 'ouvert')
  execute function combat_place_libre();

--  PERSONNE NE L'APPELLE À LA MAIN : un déclencheur se déclenche avec
--  les droits du propriétaire de la table. C'est la règle de
--  `expirer_les_defis` (0060), et l'assertion n° 118 de la suite la
--  vérifie.
revoke all on function combat_place_libre() from public, anon, authenticated;

comment on function combat_place_libre() is
  'Refuse un second combat ouvert pour l''un des deux joueurs d''un '
  'sujet. La moitié de la règle que l''index ne sait pas écrire '
  '(0098).';

-- ── 2 · OUVRIR UN COMBAT : LA PLACE EST LA SIENNE ───────────────────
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

  --  ── UN COMBAT À LUI COURT DÉJÀ ICI ────────────────────────────
  --
  --  « Sur des rps en zone sauvage à 2, le personnage 1 va faire
  --  apparaître un pokémon, puis le personnage 2 va répondre et faire
  --  apparaître un pokémon. » — 3 décembre. La question n'est donc
  --  plus « un combat court-il dans ce sujet » mais « un combat
  --  court-il POUR LUI dans ce sujet ».
  --
  --  LES DEUX CÔTÉS, parce qu'un duel occupe ses deux joueurs : celui
  --  qui a accepté un défi est `adverse_joueur_id`, et il ne doit pas
  --  pouvoir ouvrir une rencontre sauvage à côté.
  --
  --  On ne lève toujours pas : le joueur n'a rien fait de mal, il a
  --  cliqué pendant que son combat tournait.
  select id into v_ouvert from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (joueur_id = v_joueur or adverse_joueur_id = v_joueur);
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

-- ── 3 · CE QUE LA RELÈVE LIT POUR JOUER : LE COMBAT DE CELUI QUI AGIT ─

create or replace function combat_pour_jouer(p jsonb)
returns jsonb as $$
declare
  v_sujet integer := (p->>'sujetId')::integer;
  --  ── DE QUI ────────────────────────────────────────────────────
  --
  --  Un sujet peut porter plusieurs combats ouverts depuis le
  --  3 décembre, un par joueur. Sans ce paramètre la fonction rendait
  --  « le » combat du sujet — et dans un rp à deux, elle rendait
  --  celui de l'autre.
  --
  --  FACULTATIF, et c'est le défaut qu'on garde : la relève et la
  --  base ne se déploient pas à la même seconde. Sans lui, on rend le
  --  plus récemment ouvert, ce qui est exactement l'ancien
  --  comportement quand il n'y en a qu'un.
  v_joueur uuid   := nullif(p->>'joueurId', '')::uuid;
  v_c     combat%rowtype;
  v_pok   record;
  v_esp   record;
  v_siens jsonb;
  v_leurs jsonb;
  v_equipe jsonb;
begin
  select * into v_c from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (v_joueur is null
          or joueur_id = v_joueur or adverse_joueur_id = v_joueur)
   order by ouvert_le desc
   limit 1;
  if v_c.id is null then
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

comment on function combat_pour_jouer(jsonb) is
  'Le combat ouvert d''un joueur dans un sujet, avec les deux '
  'combattants, l''équipe et le sac. Prend `joueurId` depuis la 0098 : '
  'un sujet peut en porter plusieurs.';

-- ── 4 · LA LECTURE PUBLIQUE SAIT DE QUEL COMPTE ON PARLE ────────────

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
    'tour',         c.tour,
    --  ── LE COMPTE FORUMACTIF DES DEUX CÔTÉS ────────────────────
    --
    --  « Je me suis trompée de compte, j'ai répondu avec Arceus. Ça
    --  veut dire que quand un combat est ouvert, tu ne fais pas en
    --  fonction du compte avec lequel on est connecté. » —
    --  3 décembre.
    --
    --  La barre basculait en combat sur la seule présence d'un
    --  combat dans le sujet. Elle n'avait pas de quoi faire
    --  autrement : cette lecture-ci est PUBLIQUE, elle n'a pas de
    --  laissez-passer, donc elle ne savait pas qui demandait.
    --
    --  LE NUMÉRO DE COMPTE N'EST PAS UN SECRET : il est dans chaque
    --  lien de profil du sujet, et la carte du Maître du Jeu nomme
    --  déjà le dresseur. Le rendre ici permet au navigateur de
    --  comparer avec `_userdata.user_id` SANS laissez-passer — et
    --  c'est tout ce qu'il faut pour que la barre ne propose pas à
    --  un compte les boutons du combat d'un autre.
    'forumUserId',        j.forum_user_id,
    'adverseForumUserId', ja.forum_user_id
  )
  from combat c
  join espece e on e.id = c.espece_id
  left join joueur j  on j.id = c.joueur_id
  left join joueur ja on ja.id = c.adverse_joueur_id
  where c.sujet_id = (p->>'sujetId')::integer
    and c.etat = 'ouvert'
    --  FILTRÉ QUAND ON DIT QUI ON EST, le plus récent sinon : une
    --  base déployée avant le navigateur doit continuer à répondre à
    --  l'ancien appel, qui ne passe pas de compte.
    and (
      nullif(p->>'forumUserId', '') is null
      or j.forum_user_id  = (p->>'forumUserId')::integer
      or ja.forum_user_id = (p->>'forumUserId')::integer
    )
  order by c.ouvert_le desc
  limit 1;
$$ language sql stable security definer set search_path = public, extensions;

comment on function combat_du_sujet(jsonb) is
  'Le combat ouvert d''un sujet, ou celui d''un compte Forumactif '
  'donné. Sert à la barre d''actions pour choisir ses boutons ; ne '
  'rend que ce qui est déjà affiché dans le sujet. Depuis la 0098, '
  'rend le compte des deux côtés : la barre ne doit pas proposer à un '
  'compte les boutons du combat d''un autre.';

revoke all on function combat_du_sujet(jsonb) from public;
grant execute on function combat_du_sujet(jsonb) to anon, authenticated, service_role;

-- ── 5 · LE DÉFI ATTEND QUE SA PLACE SOIT LIBRE ──────────────────────

create or replace function ouvrir_un_defi(p jsonb)
returns jsonb as $$
declare
  v_sujet   integer := (p->>'sujetId')::integer;
  v_message integer := (p->>'messageId')::integer;
  v_joueur  uuid    := (p->>'joueurId')::uuid;
  v_deja    defi%rowtype;
  v_autre   uuid;
  v_id      uuid;
  v_pok     uuid;
begin
  if v_sujet is null or v_message is null or v_joueur is null then
    raise exception 'DEFI_PARAMETRES_MANQUANTS';
  end if;

  --  DÉJÀ LU : on rend celui-là. Pas une erreur — une relecture.
  select * into v_deja from defi where message_id = v_message;
  if found then
    return jsonb_build_object(
      'defiId', v_deja.id, 'ouvert', false, 'etat', v_deja.etat, 'raison', 'DEJA_LU'
    );
  end if;

  --  ── UN COMBAT À LUI COURT DÉJÀ ICI ────────────────────────────
  --
  --  « Ils ne doivent pas pouvoir se lancer un défi l'un à l'autre
  --  avant ça. Mais ils peuvent ensuite se défier s'ils veulent. » —
  --  3 décembre, et c'est exactement cette ligne-ci : tant que SA
  --  rencontre sauvage tourne, il ne défie personne ; une fois
  --  qu'elle est close, il peut.
  --
  --  La rencontre de l'AUTRE ne l'en empêche plus, elle : deux
  --  joueurs peuvent chasser chacun de leur côté dans le même fil.
  select id into v_autre from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (joueur_id = v_joueur or adverse_joueur_id = v_joueur);
  if v_autre is not null then
    return jsonb_build_object('ouvert', false, 'raison', 'COMBAT_EN_COURS');
  end if;

  select id into v_autre from defi where sujet_id = v_sujet and etat = 'ouvert';
  if v_autre is not null then
    return jsonb_build_object(
      'defiId', v_autre, 'ouvert', false, 'raison', 'DEFI_EN_COURS'
    );
  end if;

  --  ON NE DÉFIE PAS SANS POKÉMON, et ce refus est ici plutôt qu'à
  --  l'acceptation : un défi qu'on ne peut pas honorer ne doit pas
  --  attendre dans le sujet qu'un autre joueur s'y engage pour rien.
  select pk.id into v_pok
    from pokemon pk
   where pk.joueur_id = v_joueur and pk.emplacement = 'equipe'
   order by pk.position asc nulls last, pk.capture_le asc
   limit 1;
  if v_pok is null then
    return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_VIDE');
  end if;

  insert into defi (sujet_id, message_id, joueur_id)
  values (v_sujet, v_message, v_joueur)
  returning id into v_id;

  return jsonb_build_object('defiId', v_id, 'ouvert', true);
end $$ language plpgsql security definer set search_path = public, extensions;

comment on function ouvrir_un_defi(jsonb) is
  'Ouvre un défi sur un sujet, ou rend celui qui est déjà là. '
  'Idempotente par le numéro du message (0060). Depuis la 0098, seul '
  'SON propre combat l''empêche : deux joueurs chassent chacun de '
  'leur côté dans le même fil.';

-- ── 6 · ET L'ACCEPTER DEMANDE DEUX PLACES ───────────────────────────

create or replace function accepter_un_defi(p jsonb)
returns jsonb as $$
declare
  v_sujet   integer := (p->>'sujetId')::integer;
  v_message integer := (p->>'messageId')::integer;
  v_joueur  uuid    := (p->>'joueurId')::uuid;
  v_defi    defi%rowtype;
  v_deja    combat%rowtype;
  v_autre   uuid;
  v_mien    record;
  v_sien    record;
  v_id      uuid;
begin
  if v_sujet is null or v_message is null or v_joueur is null then
    raise exception 'DEFI_PARAMETRES_MANQUANTS';
  end if;

  --  DÉJÀ LU : le combat de ce message existe. Une relecture.
  select * into v_deja from combat where message_id = v_message;
  if found then
    return jsonb_build_object(
      'combatId', v_deja.id, 'ouvert', false, 'etat', v_deja.etat, 'raison', 'DEJA_LU'
    );
  end if;

  select * into v_defi
    from defi where sujet_id = v_sujet and etat = 'ouvert'
   for update;
  if not found then
    return jsonb_build_object('ouvert', false, 'raison', 'AUCUN_DEFI');
  end if;

  --  ON N'ACCEPTE PAS LE SIEN. Le refus est ici et PAS seulement dans
  --  la contrainte de table : une contrainte lève, et une levée dans
  --  la relève arrête le passage sur tout le sujet. Ici on rend une
  --  raison, la relève la note, et elle continue.
  if v_defi.joueur_id = v_joueur then
    return jsonb_build_object('ouvert', false, 'raison', 'C_EST_LE_TIEN');
  end if;

  --  ── LES DEUX CÔTÉS DOIVENT ÊTRE LIBRES ─────────────────────────
  --
  --  Un duel occupe deux joueurs, donc il demande deux places. Le
  --  défieur peut avoir ouvert une rencontre sauvage depuis qu'il a
  --  lancé son défi, et celui qui accepte peut en avoir une en
  --  cours : l'un comme l'autre suffit à refuser.
  select id into v_autre from combat
   where sujet_id = v_sujet and etat = 'ouvert'
     and (joueur_id in (v_joueur, v_defi.joueur_id)
          or adverse_joueur_id in (v_joueur, v_defi.joueur_id));
  if v_autre is not null then
    return jsonb_build_object(
      'combatId', v_autre, 'ouvert', false, 'raison', 'COMBAT_EN_COURS'
    );
  end if;

  --  LES DEUX PREMIERS DE CHAQUE ÉQUIPE. Même règle que le combat
  --  sauvage — « le premier pokémon de mon équipe » — et même tri, pour
  --  que les deux côtés soient choisis de la même façon.
  select pk.id, pk.espece_id, pk.niveau, pv_au_niveau(e.pv_base, pk.niveau) as pv
    into v_sien
    from pokemon pk join espece e on e.id = pk.espece_id
   where pk.joueur_id = v_defi.joueur_id and pk.emplacement = 'equipe'
   order by pk.position asc nulls last, pk.capture_le asc
   limit 1;
  if not found then
    return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_VIDE_CHEZ_LUI');
  end if;

  select pk.id, pk.espece_id, pk.niveau, pv_au_niveau(e.pv_base, pk.niveau) as pv
    into v_mien
    from pokemon pk join espece e on e.id = pk.espece_id
   where pk.joueur_id = v_joueur and pk.emplacement = 'equipe'
   order by pk.position asc nulls last, pk.capture_le asc
   limit 1;
  if not found then
    return jsonb_build_object('ouvert', false, 'raison', 'EQUIPE_VIDE');
  end if;

  --  QUI EST « joueur_id » ET QUI EST « adverse_joueur_id » ?
  --
  --  LE DÉFIEUR EST `joueur_id`, celui qui accepte est l'adversaire.
  --  Ce n'est pas arbitraire : tout ce qui existe déjà — `mon_combat`,
  --  les PV dans le sujet, le registre — lit `joueur_id` comme « le
  --  côté de ce joueur-ci » et `espece_id` comme « en face ». En
  --  mettant le défieur du côté qui existait, les deux genres se
  --  lisent pareil, et c'est le lot suivant qui enseigne aux lectures
  --  à regarder les deux.
  --
  --  ET C'EST LE DÉFIEUR QUI FRAPPE EN PREMIER. Le combat sauvage dit
  --  déjà « le joueur poste, donc le joueur agit » ; ici les deux
  --  postent, alors il faut un premier. Celui qui a lancé le défi a
  --  attendu — l'autre vient d'écrire son acceptation.
  insert into combat (
    sujet_id, message_id, genre,
    joueur_id, pokemon_id, pv_pokemon, pv_pokemon_max,
    adverse_joueur_id, adverse_pokemon_id,
    espece_id, niveau_sauvage, pv_sauvage, pv_sauvage_max,
    a_qui
  ) values (
    v_sujet, v_message, 'duel',
    v_defi.joueur_id, v_sien.id, v_sien.pv, v_sien.pv,
    v_joueur, v_mien.id,
    v_mien.espece_id, v_mien.niveau, v_mien.pv, v_mien.pv,
    v_defi.joueur_id
  ) returning id into v_id;

  update defi set etat = 'accepte', clos_le = now() where id = v_defi.id;

  return jsonb_build_object(
    'combatId',  v_id,
    'ouvert',    true,
    'defiId',    v_defi.id,
    'defieur',   v_defi.joueur_id,
    'adverse',   v_joueur,
    'aQui',      v_defi.joueur_id,
    'pvDefieur', v_sien.pv,
    'pvAdverse', v_mien.pv
  );
end $$ language plpgsql security definer set search_path = public, extensions;

comment on function accepter_un_defi(jsonb) is
  'Accepte le défi ouvert d''un sujet et ouvre le duel. C''est elle '
  'qui désigne l''adversaire : le défi ne nommait personne (0060). '
  'Depuis la 0098, les deux joueurs doivent avoir leur place libre.';
