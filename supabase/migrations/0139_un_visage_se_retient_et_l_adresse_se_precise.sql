-- ════════════════════════════════════════════════════════════════════
--  0139 — un visage se retient tout seul, et l'adresse se précise
--
--  « Désormais, quand quelqu'un poste sa présentation, j'aimerai mettre
--  en place la réservation automatique de son faceclaim dans le bottin
--  des faceclaims. […] Ce serait cool d'être un peu précis sur les
--  lieux d'habitation (la ville, le type d'habitation, le numéro). »
--  — 23 décembre 2026.
--
--  ── LES CINQ RÈGLES, TELLES QU'ELLE LES A TRANCHÉES ─────────────────
--
--   1. une présentation postée retient son visage ;
--   2. « si la personne change de faceclaim en cours de route » : le
--      nouveau est retenu, l'ancien se libère ;
--   3. si le nouveau est déjà pris, L'ANCIEN RESTE. Elle ne doit pas
--      perdre les deux ;
--   4. « si la fiche est supprimée, tu retires le faceclaim » ;
--   5. « 7 jours, il se libère » : passé ce délai sans validation, le
--      visage est rendu. Le compte part du jour où CE visage a été
--      retenu.
--
--  ── POURQUOI UNE TABLE, ET PAS `joueur` ─────────────────────────────
--
--  Une présentation postée n'est pas un personnage : elle n'a ni
--  groupe, ni clé, ni carnet, et peut disparaître demain. La mettre
--  dans `joueur` ferait entrer dans le jeu quelqu'un que personne n'a
--  validé.
--
--  ── ET L'ADRESSE PASSE TOUTE SEULE ──────────────────────────────────
--
--  La fiche la demande maintenant. On la garde ici le temps de la
--  validation, puis elle va dans `joueur` dès que le personnage est
--  validé — sans jamais écraser ce que le staff y a écrit.
--
--  `lieu_de_vie` RESTE LA VILLE. Le renommer aurait demandé de reprendre
--  toutes les fonctions qui le lisent, pour rien de visible.
-- ════════════════════════════════════════════════════════════════════

alter table joueur add column if not exists type_de_logement text;
alter table joueur add column if not exists numero_de_logement integer;

comment on column joueur.type_de_logement is
  'Maison, Appartement, Caravane… : un des types de data/logements.json. '
  'Pas de contrainte sur la liste : elle s''allonge à la demande des '
  'joueurs, et une contrainte ferait échouer une validation ce jour-là.';
comment on column joueur.numero_de_logement is
  'Le numéro dans la ville, pour ce type de logement. Deux personnages au '
  'même numéro vivent ensemble : ce n''est pas un doublon.';

do $$ begin
  alter table joueur add constraint joueur_numero_de_logement_positif
    check (numero_de_logement is null or numero_de_logement between 1 and 9999);
exception when duplicate_object then null;
end $$;

-- ── 1 · deux façons d'écrire le même visage ────────────────────────
--
--  « Timothée Chalamet », « timothee  chalamet » : une seule personne.
--  Pas d'`unaccent` : l'extension n'est pas dans la base de CI, et la
--  décomposition Unicode est native depuis PostgreSQL 13.

create or replace function cle_de_visage(t text) returns text as $$
  select btrim(regexp_replace(
    regexp_replace(normalize(lower(coalesce(t, '')), NFD), '[\u0300-\u036f]', '', 'g'),
    '[^a-z0-9]+', ' ', 'g'));
$$ language sql immutable set search_path = public;

revoke all on function cle_de_visage(text) from public, anon, authenticated;
grant execute on function cle_de_visage(text) to service_role;

-- ── 2 · les présentations que la relève a vues ─────────────────────

create table if not exists presentation_suivie (
  sujet_id      integer primary key check (sujet_id > 0),
  forum_user_id integer not null check (forum_user_id > 0),
  personnage    text not null default '',
  --  LE VISAGE RETENU, et depuis quand. Vide : rien n'est retenu.
  faceclaim     text,
  retenu_le     timestamptz,
  --  CELUI QU'ELLE VOUDRAIT, quand il est pris. Retenté à chaque
  --  passage : le jour où il se libère, elle l'a.
  refuse        text,
  --  Déplacée dans les présentations validées. Le délai ne court plus.
  validee       boolean not null default false,
  ville         text,
  type_de_logement   text,
  numero_de_logement integer
    check (numero_de_logement is null or numero_de_logement between 1 and 9999),
  check ((faceclaim is null) = (retenu_le is null))
);

comment on table presentation_suivie is
  'Une ligne par présentation lue sur le forum. Elle retient un visage '
  'pendant sept jours, et porte l''adresse jusqu''à la validation.';

alter table presentation_suivie enable row level security;
revoke all on presentation_suivie from anon, authenticated;

--  LE DÉLAI EST UNE FONCTION, pour n'être écrit qu'une fois : deux
--  endroits le lisent, et deux « 7 » finissent par ne plus être égaux.
create or replace function delai_de_reservation() returns interval as $$
  select interval '7 days';
$$ language sql immutable set search_path = public;

revoke all on function delai_de_reservation() from public, anon, authenticated;
grant execute on function delai_de_reservation() to service_role;

-- ── 3 · la relève dit ce qu'elle a lu ──────────────────────────────
--
--  ELLE ENVOIE LA LISTE ENTIÈRE, et c'est ce qui fait marcher la règle
--  4 : une présentation supprimée ne se signale pas, elle manque.
--
--  D'où `illisibles` : un sujet qu'on sait là sans avoir pu le lire
--  N'EST PAS supprimé. Sans cette liste, une page qui tombe libérerait
--  le visage de quelqu'un.

create or replace function suivre_les_presentations(p jsonb)
returns jsonb as $$
declare
  v_vus      integer[];
  v_retenus  text[] := '{}';
  v_liberes  text[] := '{}';
  v_refuses  text[] := '{}';
  f          record;
  v_avant    presentation_suivie%rowtype;
  v_voulu    text;
  v_cle      text;
  v_pris     boolean;
begin
  if jsonb_typeof(p->'enCours') is distinct from 'array'
     or jsonb_typeof(p->'validees') is distinct from 'array'
     or jsonb_typeof(p->'illisibles') is distinct from 'array' then
    raise exception 'LISTE_ABSENTE';
  end if;

  select coalesce(array_agg(n), '{}') into v_vus from (
    select (e->>'sujetId')::integer as n from jsonb_array_elements(p->'enCours') e
    union select v::integer from jsonb_array_elements_text(p->'validees') v
    union select v::integer from jsonb_array_elements_text(p->'illisibles') v
  ) t;

  --  LES DISPARUES D'ABORD : leur visage est libre pour celles qui
  --  suivent, dans le même passage.
  with parties as (
    delete from presentation_suivie where not (sujet_id = any (v_vus))
    returning faceclaim
  )
  select coalesce(array_agg(faceclaim) filter (where faceclaim is not null), '{}')
    into v_liberes from parties;

  update presentation_suivie set validee = true
   where not validee
     and sujet_id in (select v::integer from jsonb_array_elements_text(p->'validees') v);

  --  PAR NUMÉRO DE SUJET : la première présentation postée passe avant.
  for f in
    select (e->>'sujetId')::integer                         as sujet,
           (e->>'forumUserId')::integer                     as compte,
           coalesce(btrim(e->>'personnage'), '')            as personnage,
           nullif(btrim(e->>'faceclaim'), '')               as faceclaim,
           nullif(btrim(e->>'ville'), '')                   as ville,
           nullif(btrim(e->>'typeDeLogement'), '')          as logement,
           (e->>'numeroDeLogement')::integer                as numero
      from jsonb_array_elements(p->'enCours') e
     order by 1
  loop
    insert into presentation_suivie (sujet_id, forum_user_id)
    values (f.sujet, f.compte) on conflict (sujet_id) do nothing;

    update presentation_suivie
       set forum_user_id = f.compte, personnage = f.personnage,
           ville = f.ville, type_de_logement = f.logement,
           numero_de_logement = f.numero, validee = false
     where sujet_id = f.sujet;

    select * into v_avant from presentation_suivie where sujet_id = f.sujet;
    v_voulu := f.faceclaim;
    v_cle   := cle_de_visage(v_voulu);

    if v_cle = '' then
      --  LE CHAMP A ÉTÉ VIDÉ : on ne retient plus rien.
      if v_avant.faceclaim is not null then
        v_liberes := v_liberes || v_avant.faceclaim;
      end if;
      update presentation_suivie
         set faceclaim = null, retenu_le = null, refuse = null
       where sujet_id = f.sujet;
      continue;
    end if;

    if v_avant.faceclaim is not null and cle_de_visage(v_avant.faceclaim) = v_cle then
      --  LE MÊME : on ne touche pas à `retenu_le`. Rallonger le délai
      --  à chaque passage le rendrait éternel.
      update presentation_suivie set refuse = null
       where sujet_id = f.sujet and refuse is not null;
      continue;
    end if;

    select exists (
             select 1 from joueur j
              where j.groupe is not null and j.forum_user_id <> f.compte
                and cle_de_visage(j.faceclaim) = v_cle)
        or exists (
             select 1 from presentation_suivie s
              where s.sujet_id <> f.sujet and cle_de_visage(s.faceclaim) = v_cle
                and (s.validee or s.retenu_le > now() - delai_de_reservation()))
      into v_pris;

    if v_pris then
      --  DIT UNE FOIS, pas toutes les cinq minutes.
      if v_avant.refuse is distinct from v_voulu then
        v_refuses := v_refuses || v_voulu;
      end if;
      update presentation_suivie set refuse = v_voulu where sujet_id = f.sujet;
    else
      if v_avant.faceclaim is not null then
        v_liberes := v_liberes || v_avant.faceclaim;
      end if;
      v_retenus := v_retenus || v_voulu;
      update presentation_suivie
         set faceclaim = v_voulu, retenu_le = now(), refuse = null
       where sujet_id = f.sujet;
    end if;
  end loop;

  --  ── CE QUI PASSE AU PERSONNAGE VALIDÉ ───────────────────────────
  --
  --  UN CHAMP DÉJÀ REMPLI GAGNE. Et l'adresse passe EN BLOC : prendre
  --  le numéro d'ici et la ville de là fabriquerait une adresse où
  --  personne n'habite.
  update joueur j
     set faceclaim = coalesce(j.faceclaim, s.faceclaim)
    from presentation_suivie s
   where s.validee and j.forum_user_id = s.forum_user_id
     and j.groupe is not null and j.faceclaim is null and s.faceclaim is not null;

  update joueur j
     set lieu_de_vie = s.ville, type_de_logement = s.type_de_logement,
         numero_de_logement = s.numero_de_logement
    from presentation_suivie s
   where s.validee and j.forum_user_id = s.forum_user_id
     and j.groupe is not null and s.ville is not null
     and j.type_de_logement is null and j.numero_de_logement is null
     and (j.lieu_de_vie is null or cle_de_visage(j.lieu_de_vie) = cle_de_visage(s.ville));

  return jsonb_build_object(
    'retenus', to_jsonb(v_retenus),
    'liberes', to_jsonb(v_liberes),
    'refuses', to_jsonb(v_refuses));
end $$ language plpgsql security definer set search_path = public;

revoke all on function suivre_les_presentations(jsonb) from public, anon, authenticated;
grant execute on function suivre_les_presentations(jsonb) to service_role;

-- ── 4 · la page lit les visages retenus ────────────────────────────
--
--  OUVERTE À TOUS, comme `repertoire()` : la question se pose avant
--  d'avoir un compte. Elle ne rend que le visage, le nom du personnage
--  et la date de fin. Ni compte, ni adresse, ni visage refusé.

create or replace function visages_retenus(p jsonb default '{}'::jsonb)
returns jsonb as $$
begin
  perform p;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'faceclaim',  s.faceclaim,
      'personnage', s.personnage,
      'jusquAu',    case when s.validee then null
                         else s.retenu_le + delai_de_reservation() end
    ) order by s.faceclaim)
    from presentation_suivie s
   where s.faceclaim is not null
     and (s.validee or s.retenu_le > now() - delai_de_reservation())
     --  VALIDÉ, IL EST DANS LE RÉPERTOIRE : le dire deux fois
     --  afficherait un visage « joué » et « en cours ».
     and not exists (
       select 1 from joueur j
        where j.groupe is not null
          and cle_de_visage(j.faceclaim) = cle_de_visage(s.faceclaim))
  ), '[]'::jsonb);
end $$ language plpgsql security definer set search_path = public;

revoke all on function visages_retenus(jsonb) from public;
grant execute on function visages_retenus(jsonb) to anon, authenticated, service_role;

-- ── 5 · la validation écrit l'adresse ──────────────────────────────
--
--  Repartie de la 0134, qui en est la dernière version : elle y a
--  ajouté l'origine du premier Pokémon.
--
--  repart de la 0134

create or replace function valider_le_personnage(p jsonb)
returns jsonb as $$
declare
  v_forum    integer := (p->>'forumUserId')::integer;
  v_pseudo   text    := btrim(p->>'pseudo');
  v_groupe   text    := p->>'groupe';
  --  `lower(trim(…))` : `lier_mon_personnage` cherche l'adresse en
  --  minuscules. Perdu une fois en réécrivant cette fonction, rattrapé
  --  par la suite pgTAP.
  v_courriel text    := lower(trim(p->>'courriel'));
  v_starter  integer := nullif(p->>'starter', '')::integer;
  --  ── LES NEUF DE LA 0079 ───────────────────────────────────────
  v_surnom   text    := nullif(btrim(p->>'surnom'), '');
  v_talent   integer := nullif(p->>'talentId', '')::integer;
  v_avatar   text    := nullif(btrim(p->>'avatar'), '');
  v_origine  text    := nullif(btrim(p->>'origine'), '');
  v_metier   text    := nullif(btrim(p->>'metier'), '');
  v_statut   text    := nullif(btrim(p->>'statut'), '');
  v_lieu     text    := nullif(btrim(p->>'lieuDeVie'), '');
  v_naiss    text    := nullif(btrim(p->>'naissance'), '');
  --  ── LE NIVEAU, 0080 ──────────────────────────────────────────
  v_niveau   smallint := nullif(p->>'niveau', '')::smallint;
  --  ── ET LE FACECLAIM, 0082 ────────────────────────────────────
  v_face     text    := nullif(btrim(p->>'faceclaim'), '');
  --  ── LES DEUX DE LA 0101 ──────────────────────────────────────
  --  `lieuDuMetier` n'est PAS `lieuDeVie` : on peut habiter Samaragd et
  --  tenir un bar à Port-Amarée. `pseudoDeLaJoueuse` est DÉCLARÉ par le
  --  staff, jamais déduit d'`auth_id` — un compte secondaire ne se
  --  publie que si on a choisi de le dire.
  v_ou       text    := nullif(btrim(p->>'lieuDuMetier'), '');
  v_ville    text    := nullif(btrim(p->>'villeDuMetier'), '');
  v_joueuse  text    := nullif(btrim(p->>'pseudoDeLaJoueuse'), '');
  --  ── ET L'ADRESSE, 0139. `lieuDeVie` est la ville. ────────────
  v_logement text    := nullif(btrim(p->>'typeDeLogement'), '');
  v_numero   integer := nullif(p->>'numeroDeLogement', '')::integer;
  v_id       uuid;
  v_neuf     boolean := false;
  v_cle      text;
  v_a_adresse boolean;
  v_dote     timestamptz;
  v_stade    smallint;
  v_dotee    boolean := false;
  v_pokemon  uuid;
  v_combien  integer := 0;
  v_pose     boolean := false;
  v_groupe_vu text;
  v_niveau_vu smallint;
  v_manque   text[]  := '{}';
begin
  if v_forum is null or v_forum <= 0 then
    raise exception 'FORUM_USER_ID_MANQUANT';
  end if;
  --  LES SIX MAISONS, DANS LEURS NOMS D'AUJOURD'HUI — et pas ceux de
  --  la table `0001`, qui sont les légendaires d'origine.
  if v_groupe is not null and v_groupe not in
     ('hardi', 'serieux', 'malin', 'doux', 'brave', 'jovial') then
    raise exception 'GROUPE_INCONNU';
  end if;
  --  LA BORNE DE LA TABLE, DITE ICI AUSSI. `pokemon.niveau` refuse
  --  déjà hors de 1..100, mais son message parle d'une contrainte ;
  --  celui-ci dit ce qui s'est passé.
  if v_niveau is not null and (v_niveau < 1 or v_niveau > 100) then
    raise exception 'NIVEAU_HORS_BORNES';
  end if;

  if v_numero is not null and (v_numero < 1 or v_numero > 9999) then
    raise exception 'NUMERO_HORS_BORNES';
  end if;

  --  UN CHAMP ABSENT NE VIDE PAS CELUI QUI EST LÀ. La règle de la
  --  0041, étendue aux colonnes du répertoire : on revalide pour
  --  corriger un métier sans avoir à retaper l'origine.
  --
  --  `groupe` Y EST ENTRÉ À LA 0080 : il était écrit sec et un appel
  --  sans groupe l'effaçait.
  update joueur
     set groupe      = coalesce(v_groupe, groupe),
         pseudo      = coalesce(nullif(v_pseudo, ''), pseudo),
         courriel    = coalesce(nullif(v_courriel, ''), courriel),
         avatar      = coalesce(v_avatar, avatar),
         faceclaim   = coalesce(v_face, faceclaim),
         origine     = coalesce(v_origine, origine),
         metier      = coalesce(v_metier, metier),
         statut      = coalesce(v_statut, statut),
         lieu_de_vie = coalesce(v_lieu, lieu_de_vie),
         naissance   = coalesce(v_naiss, naissance),
         lieu_du_metier       = coalesce(v_ou, lieu_du_metier),
         ville_du_metier      = coalesce(v_ville, ville_du_metier),
         pseudo_de_la_joueuse = coalesce(v_joueuse, pseudo_de_la_joueuse),
         type_de_logement     = coalesce(v_logement, type_de_logement),
         numero_de_logement   = coalesce(v_numero, numero_de_logement)
   where forum_user_id = v_forum
   returning id into v_id;

  if v_id is null then
    if v_pseudo is null or v_pseudo = '' then
      raise exception 'PSEUDO_MANQUANT';
    end if;
    insert into joueur (
      forum_user_id, pseudo, groupe, courriel,
      avatar, faceclaim, origine, metier, statut, lieu_de_vie, naissance,
      lieu_du_metier, ville_du_metier, pseudo_de_la_joueuse,
      type_de_logement, numero_de_logement
    )
    values (
      v_forum, v_pseudo, v_groupe, nullif(v_courriel, ''),
      v_avatar, v_face, v_origine, v_metier, v_statut, v_lieu, v_naiss,
      v_ou, v_ville, v_joueuse, v_logement, v_numero
    )
    returning id into v_id;
    v_neuf := true;
  end if;

  select cle_de_carnet, courriel is not null and courriel <> '', dote_le
    into v_cle, v_a_adresse, v_dote
    from joueur where id = v_id;
  if v_cle is null then
    v_cle := encode(gen_random_bytes(16), 'hex');
    update joueur set cle_de_carnet = v_cle where id = v_id;
  end if;

  if v_dote is null and v_starter is not null then
    select stade into v_stade from espece where id = v_starter;
    if v_stade is null then
      raise exception 'STARTER_INCONNU';
    end if;
    if v_stade <> 1 then
      raise exception 'STARTER_PAS_UNE_FORME_DE_BASE';
    end if;

    --  LE SURNOM ET LE TALENT ARRIVENT AVEC LUI, 0079. Ils étaient
    --  dans la fiche depuis toujours et se retapaient à la main.
    --  LE NIVEAU AUSSI, 0080 — et sans lui, c'est 5 comme avant.
    insert into pokemon (
      joueur_id, espece_id, emplacement, position, surnom, talent_id, niveau, origine
    )
    values (
      v_id, v_starter, 'equipe', 1, v_surnom, v_talent, coalesce(v_niveau, 5), 'starter'
    )
    returning id into v_pokemon;
    v_pose := v_niveau is not null;

    --  SES QUATRE CAPACITÉS, tout de suite : sans elles, il ne peut
    --  pas attaquer, et c'est lui qui combat.
    v_combien := poser_les_capacites(v_pokemon);

    insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
    values (v_id, v_starter, now(), now())
    on conflict (joueur_id, espece_id)
      do update set attrape_le = coalesce(pokedex.attrape_le, now());

    insert into sac (joueur_id, objet_id, quantite)
    values (v_id, 990001, 5), (v_id, 990020, 5)
    on conflict (joueur_id, objet_id)
      do update set quantite = sac.quantite + excluded.quantite;

    update joueur
       set pokedollars = pokedollars + 1000,
           dote_le     = now()
     where id = v_id;
    v_dotee := true;
  elsif v_niveau is not null then
    --  ── LE NIVEAU D'UN STARTER DÉJÀ DONNÉ, 0080 ────────────────────
    --
    --  On corrige le PREMIER de l'équipe, qui est le starter par
    --  construction — `position = 1` est posé plus haut et nulle part
    --  ailleurs dans cette fonction.
    --
    --  `limit 1` ET PAS UN `update … where position = 1` SEC : un
    --  joueur peut avoir réorganisé son équipe depuis, et le starter
    --  n'est alors plus en première place. On ne touche alors à rien
    --  plutôt que de monter le niveau de quelqu'un d'autre, et la
    --  réponse dit `niveauPose: false`.
    update pokemon set niveau = v_niveau
     where id = (
       select id from pokemon
        where joueur_id = v_id and emplacement = 'equipe' and position = 1
        limit 1
     );
    v_pose := found;
  end if;

  --  CE QUE LE PREMIER POKÉMON PÈSE, DIT DANS LA RÉPONSE. Un niveau
  --  resté à 5 quand le staff en voulait 30 ne se voit nulle part
  --  ailleurs : ni sur la fiche, qui ne le demande pas, ni dans
  --  `manque`, puisque la colonne a un défaut et n'est jamais nulle.
  select niveau into v_niveau_vu from pokemon
   where joueur_id = v_id and emplacement = 'equipe' and position = 1
   limit 1;

  --  ET LE GROUPE QU'IL A, pas celui qu'on vient de passer. La réponse
  --  disait `null` sur un appel qui n'en portait pas, ce qui se lisait
  --  « il n'en a pas » alors qu'il en avait un.
  select groupe into v_groupe_vu from joueur where id = v_id;

  --  ── CE QUI MANQUE ENCORE, DIT DANS LA RÉPONSE ───────────────────
  --
  --  Le répertoire tient avec des trous, mais autant les voir tout de
  --  suite : une colonne vide découverte trois semaines plus tard se
  --  répare en rouvrant la fiche de quelqu'un qu'on ne se rappelle
  --  plus. `peutSeLier` avait rendu ce service-là, et c'est ce qui a
  --  débloqué la panne de trois jours du 16 novembre.
  --
  --  `faceclaim` Y ENTRE À LA 0082, et c'est tout l'objet du jour : un
  --  champ qu'on vient d'inventer est vide pour tout le monde, et une
  --  carte tient sans lui — donc personne ne le verrait manquer.
  select array_agg(c order by c) into v_manque from (
    select c from unnest(array['avatar', 'faceclaim', 'origine', 'metier',
                               'statut', 'lieuDeVie', 'naissance']) as c
  ) t
  where (c = 'avatar'    and (select avatar      from joueur where id = v_id) is null)
     or (c = 'faceclaim' and (select faceclaim   from joueur where id = v_id) is null)
     or (c = 'origine'   and (select origine     from joueur where id = v_id) is null)
     or (c = 'metier'    and (select metier      from joueur where id = v_id) is null)
     or (c = 'statut'    and (select statut      from joueur where id = v_id) is null)
     or (c = 'lieuDeVie' and (select lieu_de_vie from joueur where id = v_id) is null)
     or (c = 'naissance' and (select naissance   from joueur where id = v_id) is null);

  return jsonb_build_object(
    'joueurId', v_id,
    'creee',    v_neuf,
    'groupe',   v_groupe_vu,
    'cle',      v_cle,
    'peutSeLier', v_a_adresse,
    'dote',      v_dotee,
    'dejaDote',  v_dote is not null,
    --  COMBIEN DE CAPACITÉS LE STARTER CONNAÎT. Zéro voudrait dire
    --  qu'il ne peut pas se battre : autant que ça se voie dans la
    --  réponse plutôt qu'au premier combat.
    'capacites', v_combien,
    --  LE NIVEAU DU PREMIER POKÉMON, ET SI CET APPEL L'A POSÉ.
    'niveau',     v_niveau_vu,
    'niveauPose', v_pose,
    --  ET CE QUI RESTE À RENSEIGNER POUR LE RÉPERTOIRE.
    'manque', coalesce(to_jsonb(v_manque), '[]'::jsonb)
  );
end $$ language plpgsql security definer set search_path = public, extensions;

-- ── 6 · et le répertoire la rend ───────────────────────────────────

--  repart de la 0101
create or replace function repertoire(p jsonb default '{}'::jsonb)
returns jsonb as $$
begin
  perform p;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'forumUserId', j.forum_user_id,
      'nom',         j.pseudo,
      'groupe',      j.groupe,
      'avatar',      j.avatar,
      'faceclaim',   j.faceclaim,
      'metier',      j.metier,
      'statut',      j.statut,
      'lieuDeVie',   j.lieu_de_vie,
      'origine',     j.origine,
      'naissance',   j.naissance,
      'lieuDuMetier',      j.lieu_du_metier,
      'villeDuMetier',     j.ville_du_metier,
      'pseudoDeLaJoueuse', j.pseudo_de_la_joueuse,
      'typeDeLogement',    j.type_de_logement,
      'numeroDeLogement',  j.numero_de_logement
    ) order by j.pseudo)
    from joueur j
     where j.groupe is not null
       and j.pseudo is not null
       and btrim(j.pseudo) <> ''
  ), '[]'::jsonb);
end $$ language plpgsql security definer set search_path = public;

revoke all on function repertoire(jsonb) from public;
grant execute on function repertoire(jsonb) to anon, authenticated, service_role;
