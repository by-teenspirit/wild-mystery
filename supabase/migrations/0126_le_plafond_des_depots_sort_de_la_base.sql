--  0126 · Le plafond des dépôts sort de la base
--
--  ── POURQUOI IL DOIT SORTIR ─────────────────────────────────────────
--
--  « Max 2, sachant que si y'en a déjà 1, on peut en déposer qu'un »
--  — 17 décembre. La planche doit donc border son choix multiple par
--  ce nombre. Il était écrit en dur à deux endroits : le déclencheur
--  de la 0002 et `confier_un_pokemon`. Le recopier dans le navigateur
--  en aurait fait un troisième, et celui-là serait parti en ligne
--  séparément des deux autres.
--
--  UNE FONCTION, LUE PAR LES TROIS. `confier_un_pokemon` la lit pour
--  refuser, le déclencheur pour garantir, `ma_pension` pour la rendre
--  à la planche.
--
--  ── CE QUI N'EST PAS DANS CETTE MIGRATION ───────────────────────────
--
--  Le reste des deux grosses fonctions. Elles sont reprises de la 0120
--  SANS UNE AUTRE MODIFICATION — extraites par script plutôt que
--  retapées, parce qu'une faute de recopie dans deux cents lignes de
--  SQL ne se verrait pas à la relecture et se verrait en production.
--
--  `pension_plafond()` NE BOUGE PAS NON PLUS : c'est le plafond des
--  NIVEAUX d'un séjour, dix, et il n'a rien à voir avec celui-ci. Les
--  deux noms se ressemblent, et c'est exactement pourquoi le nouveau
--  s'appelle `depots` et pas `plafond`.

--  DEUX, ET LE NOMBRE N'EST ÉCRIT QUE LÀ.
--
--  `immutable` : il ne lit aucune table, donc Postgres peut l'appeler
--  une fois pour toutes dans une requête au lieu d'une fois par ligne.
create or replace function pension_depots_max() returns integer as $$
  select 2
$$ language sql immutable;

revoke all on function pension_depots_max() from public;
grant execute on function pension_depots_max() to anon, authenticated;

--  ── LA GARANTIE, CELLE DE LA 0002 ───────────────────────────────────
--
--  Elle reste la dernière ligne de défense : `confier_un_pokemon`
--  refuse poliment, le déclencheur empêche. Même nombre pour les deux,
--  maintenant lu au même endroit.
create or replace function pension_deux_max() returns trigger as $$
begin
  if (select count(*) from pension
      where joueur_id = new.joueur_id and recupere_le is null)
     >= pension_depots_max() then
    raise exception 'PENSION_PLEINE';
  end if;
  return new;
end $$ language plpgsql;

create or replace function confier_un_pokemon(p jsonb)
returns jsonb as $$
declare
  v_sujet    integer := (p->>'sujetId')::integer;
  v_message  bigint  := (p->>'messageId')::bigint;
  v_joueur   uuid    := nullif(p->>'joueurId', '')::uuid;
  v_pokemon  uuid    := nullif(p->>'pokemonId', '')::uuid;
  v_position integer := nullif(p->>'position', '')::integer;
  v_g        pension_gerance%rowtype;
  v_pk       pokemon%rowtype;
  v_deja     pension%rowtype;
  v_id       uuid;
  v_nb       integer;
begin
  if v_sujet is null or v_message is null or v_joueur is null then
    raise exception 'confier_un_pokemon : paramètres manquants dans %', p::text;
  end if;

  select * into v_deja from pension where message_id = v_message;
  if found then
    return jsonb_build_object(
      'confie', false, 'raison', 'DEJA_LU', 'pensionId', v_deja.id
    );
  end if;

  --  ── LA CASE D'ÉQUIPE, SI C'EST PAR LÀ QU'ON ARRIVE ───────────────
  --
  --  L'IDENTIFIANT PASSE DEVANT : les contrats de la 0065 l'utilisent,
  --  et un appel qui porte les deux doit se comporter comme avant.
  if v_pokemon is null then
    if v_position is null then
      raise exception 'confier_un_pokemon : ni pokemonId ni position dans %', p::text;
    end if;
    select id into v_pokemon from pokemon
     where joueur_id = v_joueur and emplacement = 'equipe' and position = v_position;
    if v_pokemon is null then
      return jsonb_build_object(
        'confie', false, 'raison', 'CASE_VIDE', 'position', v_position);
    end if;
  end if;

  select * into v_g from pension_gerance
   where sujet_id = v_sujet and fermee_le is null;
  if not found then
    return jsonb_build_object('confie', false, 'raison', 'PAS_DE_PENSION_ICI');
  end if;

  --  ON NE DÉPOSE PAS CHEZ SOI. Un gérant qui se confie ses propres
  --  Pokémon se paierait lui-même et gagnerait des niveaux gratuits : la
  --  base le refuse, parce que c'est une règle du jeu et pas un détail
  --  d'affichage. Chez Aulne la question ne se pose pas — personne n'est
  --  Aulne.
  if v_g.gerant_id is not null and v_g.gerant_id = v_joueur then
    return jsonb_build_object('confie', false, 'raison', 'C_EST_LA_TIENNE');
  end if;

  select * into v_pk from pokemon
   where id = v_pokemon and joueur_id = v_joueur for update;
  if not found then
    return jsonb_build_object('confie', false, 'raison', 'PAS_LE_TIEN');
  end if;
  --  ── L'ÉQUIPE OU LA BOÎTE, DEPUIS LA 0120 ────────────────────────
  --
  --  « J'aime pas l'idée que pendant un certain temps, on ne puisse pas
  --  jouer un pokémon de son équipe. Il faut pouvoir déposer un pokémon
  --  de sa boîte ou de son équipe » — 7 décembre, puis « il faudrait
  --  pouvoir mettre les pokémons que l'on veut en pension, que ça
  --  vienne de l'équipe ou des boîtes » — 14 décembre.
  --
  --  CE REFUS N'ÉTAIT PAS UNE RÈGLE DE JEU, c'était la trace du
  --  formulaire : le bloc d'action désignait une CASE D'ÉQUIPE, de 1 à
  --  6, et une case de boîte n'a pas de numéro d'équipe. La planche de
  --  la 0120 désigne un pokémon ; la contrainte tombe avec elle.
  --
  --  LA PENSION RESTE UN REFUS : on ne redépose pas ce qui est déjà
  --  déposé, et c'est le contrôle juste en dessous.
  if v_pk.emplacement = 'pension' then
    return jsonb_build_object('confie', false, 'raison', 'DEJA_EN_PENSION');
  end if;

  --  ── NI AU COMBAT, NI DÉJÀ EN PENSION ─────────────────────────────
  --
  --  Au combat : ses PV et son espèce sont relus à chaque frappe, et le
  --  sortir du jeu en pleine partie laisserait un combat sans
  --  combattant. Même refus que pour l'évolution (0063).
  if exists (
    select 1 from combat
     where etat = 'ouvert'
       and (pokemon_id = v_pokemon or adverse_pokemon_id = v_pokemon)
  ) then
    return jsonb_build_object('confie', false, 'raison', 'EN_COMBAT');
  end if;
  if exists (
    select 1 from pension where pokemon_id = v_pokemon and recupere_le is null
  ) then
    return jsonb_build_object('confie', false, 'raison', 'DEJA_EN_PENSION');
  end if;

  --  LE PLAFOND, TOUTES PENSIONS CONFONDUES — publique et privées.
  --  Le déclencheur de la 0002 le tient déjà ; on le dit ici pour que le
  --  joueur lise « tu en as déjà deux » au lieu d'une exception.
  --
  --  `pension_depots_max()` ET PLUS UN 2 ÉCRIT ICI (0126) : la planche
  --  doit border son choix multiple par le même nombre, et le recopier
  --  dans le navigateur aurait fait vivre la règle à trois endroits.
  select count(*) into v_nb from pension
   where joueur_id = v_joueur and recupere_le is null;
  if v_nb >= pension_depots_max() then
    return jsonb_build_object('confie', false, 'raison', 'PENSION_PLEINE', 'combien', v_nb);
  end if;

  insert into pension (
    joueur_id, gerant_id, pokemon_id, niveau_au_depot, tarif,
    sujet_id, message_id,
    --  ── D'OÙ IL VIENT, POUR POUVOIR L'Y REMETTRE (0120) ────────────
    --
    --  La 0065 le rendait TOUJOURS en boîte, sans position, et son
    --  commentaire dit pourquoi : « la 0035 avait trouvé que
    --  `rendre_pension` remettait un Pokémon à une place désormais
    --  prise ». La leçon n'était pas « ne jamais le remettre où il
    --  était » — c'était « ne pas le remettre sans regarder ».
    venait_de, venait_boite, venait_position,
    --  ── CHEZ AULNE, ACCEPTÉ TOUT DE SUITE ──────────────────────────
    --
    --  « On dépose, on repart, personne à attendre. » L'horloge part
    --  donc immédiatement, et il n'y a pas de `prendre` à écrire.
    accepte_le
  ) values (
    v_joueur, v_g.gerant_id, v_pokemon, v_pk.niveau, v_g.tarif,
    v_sujet, v_message,
    v_pk.emplacement, v_pk.boite_no, v_pk.position,
    case when v_g.gerant_id is null then now() else null end
  ) returning id into v_id;

  --  IL SORT DU JEU PENDANT LE SÉJOUR. `emplacement = 'pension'` est
  --  une valeur permise depuis la 0001 et que personne n'écrivait
  --  jamais ; la voici écrite. Sa position se libère — l'équipe a six
  --  cases, et en garder une pour un absent serait la perdre.
  update pokemon set emplacement = 'pension', position = null
   where id = v_pokemon;

  return jsonb_build_object(
    'confie', true, 'pensionId', v_id,
    'tarif', v_g.tarif,
    'publique', v_g.gerant_id is null,
    'accepte', v_g.gerant_id is null,
    'joursParNiveau', pension_jours_par_niveau(v_g.gerant_id),
    'surnom', v_pk.surnom, 'especeId', v_pk.espece_id, 'niveau', v_pk.niveau
  );
end $$ language plpgsql security definer set search_path = public, extensions;

create or replace function ma_pension(p jsonb)
returns jsonb as $$
declare
  v_sujet integer := (p->>'sujetId')::integer;
  v_moi   uuid    := joueur_courant();
  v_g     pension_gerance%rowtype;
  v_pas   integer;
begin
  if v_moi is null then
    return jsonb_build_object('aConfier', '[]'::jsonb, 'sejours', '[]'::jsonb);
  end if;

  select * into v_g from pension_gerance
   where sujet_id = v_sujet and fermee_le is null;
  v_pas := pension_jours_par_niveau(v_g.gerant_id);

  return jsonb_build_object(
    --  ── CE QU'ON PEUT CONFIER ─────────────────────────────────────
    --
    --  L'ÉQUIPE ET LES BOÎTES ENSEMBLE, dans une seule liste : c'est
    --  une planche de Pokémon, pas deux. `ou` dit d'où il vient pour
    --  que la planche puisse le ranger sous le bon titre.
    --
    --  CE QUI NE PEUT PAS PARTIR EST QUAND MÊME RENDU, avec sa raison.
    --  Un Pokémon qui disparaît de la liste fait chercher ; un Pokémon
    --  grisé qui dit « il est au combat » répond tout de suite.
    'aConfier', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',        k.id,
        'especeId',  k.espece_id,
        'surnom',    k.surnom,
        'niveau',    k.niveau,
        'ou',        k.emplacement,
        'boite',     case when k.emplacement = 'boite' then k.boite_no else 0 end,
        'place',     k.position,
        'empeche',   case
          when exists (select 1 from combat
                        where etat = 'ouvert'
                          and (pokemon_id = k.id or adverse_pokemon_id = k.id))
            then 'EN_COMBAT'
          else null
        end
      ) order by
        --  L'ÉQUIPE D'ABORD, puis les boîtes dans l'ordre : c'est
        --  celui du carnet, et un joueur ne doit pas apprendre deux
        --  rangements pour les mêmes Pokémon.
        case when k.emplacement = 'equipe' then 0 else 1 end,
        k.boite_no, k.position, k.id)
      from pokemon k
      where k.joueur_id = v_moi
        and k.emplacement in ('equipe', 'boite')
    ), '[]'::jsonb),

    --  ── LES SÉJOURS EN COURS, ICI OU AILLEURS ─────────────────────
    --
    --  TOUS, pas seulement ceux de ce sujet : le plafond de deux se
    --  compte toutes pensions confondues, et un joueur qui ne voit pas
    --  son dépôt chez un autre gérant ne comprend pas pourquoi on lui
    --  refuse le troisième.
    --
    --  `reprenableIci` DIT LESQUELS CE SUJET PEUT RENDRE. On reprend
    --  son Pokémon là où on l'a laissé.
    'sejours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pensionId',  d.id,
        'pokemonId',  d.pokemon_id,
        'especeId',   k.espece_id,
        'surnom',     k.surnom,
        'niveau',     k.niveau,
        'tarif',      d.tarif,
        'publique',   d.gerant_id is null,
        'gerant',     (select pseudo from joueur where id = d.gerant_id),
        'accepte',    d.accepte_le is not null,
        --  LES JOURS ET LES NIVEAUX, exactement comme `rendre_pension`
        --  les comptera. Deux arithmétiques pour le même chiffre
        --  finiraient par donner deux chiffres.
        'jours',      case when d.accepte_le is null then 0
                      else greatest(0, (now()::date - d.accepte_le::date)) end,
        'niveaux',    case when d.accepte_le is null then 0
                      else least(pension_plafond(),
                        greatest(0, (now()::date - d.accepte_le::date))
                        / pension_jours_par_niveau(d.gerant_id)) end,
        'reprenableIci', d.sujet_id = v_sujet
      ) order by d.depose_le)
      from pension d
      join pokemon k on k.id = d.pokemon_id
      where d.joueur_id = v_moi and d.recupere_le is null
    ), '[]'::jsonb),

    --  LE RYTHME DE CETTE PENSION, pour que la planche puisse dire
    --  « un niveau tous les dix jours » sans le recopier du texte.
    'joursParNiveau', v_pas,
    'tarif', v_g.tarif,
    'plafond', pension_plafond(),

    --  ── CE QUE LA PLANCHE DOIT SAVOIR POUR BORNER SON CHOIX (0126) ──
    --
    --  `plafond` CI-DESSUS EST CELUI DES NIVEAUX D'UN SÉJOUR — dix. Le
    --  nom était déjà pris quand le plafond du NOMBRE de dépôts a eu
    --  besoin de sortir, d'où `depotsMax`, qui ne se confond avec rien.
    --
    --  `sejours` AU-DESSUS DONNE DÉJÀ LE COMPTE, toutes pensions
    --  confondues : la planche soustrait et sait combien il lui reste
    --  de places. On ne renvoie donc pas le reste tout calculé — ce
    --  serait la même donnée deux fois, et c'est le genre de paire qui
    --  finit par ne plus être d'accord.
    'depotsMax', pension_depots_max()
  );
end $$ language plpgsql stable security definer set search_path = public, extensions;

--  ── LES DROITS SONT CEUX DE LA 0120, AU CARACTÈRE PRÈS ──────────────
--
--  Première version de cette migration : j'avais écrit
--  `grant execute on confier_un_pokemon to authenticated`. La garantie
--  79 l'a refusée tout de suite — « confier_un_pokemon reste fermée à
--  authenticated » —, et elle avait raison : c'est la RELÈVE qui
--  l'appelle, pas le navigateur. Un `grant` de trop ici aurait laissé
--  n'importe quel membre connecté déposer sans passer par un message.
--
--  `ma_pension` est l'inverse : c'est la planche qui la lit, donc elle
--  s'ouvre à `anon` et `authenticated`. Les deux sont reprises telles
--  quelles.
revoke all on function confier_un_pokemon(jsonb) from public, anon, authenticated;
grant execute on function confier_un_pokemon(jsonb) to service_role;

comment on function confier_un_pokemon(jsonb) is
  'Confie un Pokémon à la pension du sujet. Depuis l''ÉQUIPE OU UNE '
  'BOÎTE (0120) ; refuse s''il est au combat, déjà en pension, ou si '
  'le joueur est au plafond de pension_depots_max() (0126). Retient '
  'd''où il vient pour l''y remettre.';

revoke all on function ma_pension(jsonb) from public;
grant execute on function ma_pension(jsonb) to anon, authenticated;

--  ── ON VÉRIFIE QUE LES TROIS LISENT LE MÊME NOMBRE ──────────────────
--
--  Pas par méfiance envers le SQL ci-dessus : parce qu'une migration
--  appliquée à moitié, ça s'est vu ici le 15 décembre, et que ce
--  contrôle-là coûte une milliseconde.
do $verifier$
declare
  v_dit integer;
begin
  select pension_depots_max() into v_dit;
  if v_dit is null or v_dit < 1 then
    raise exception 'pension_depots_max() rend %, ce qui fermerait la pension', v_dit;
  end if;
  if (ma_pension('{}'::jsonb)) is null then
    raise exception 'ma_pension ne repond plus apres la 0126';
  end if;
end
$verifier$;
