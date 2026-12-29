-- ════════════════════════════════════════════════════════════════════
--  0201 · Le bottin des rôles, et les visages réservés par le staff
--
--  « Est-ce que dans le répertoire des personnages, on peut avoir un
--  bottin des rôles pris qui marquent les champions, les personnages
--  jouables, les pré-liens du contexte & les rôles de la team ombre (avec
--  l'organigramme, ce serait plus propre). […] est-ce que à partir du
--  coin du staff on peut faire une réservation d'avatar ? » — Callista,
--  29 décembre. Puis : la réservation peut être pour un membre ou pour un
--  pseudo (« ça peut être les 2 »), elle dure 7 jours par défaut, la Team
--  Ombre n'est pas secrète, et « t'occupe pas du nombre de places par
--  rôle ».
--
--  1 · LES PLACES (`role_du_jeu`), écrites par `outils/roles.py` depuis
--      les données des annexes, et QUI LES TIENT (`role_tenu`), écrit par
--      le staff. Une place sans personne est libre ; une place `pnj` est
--      tenue par le staff et ne se joue pas.
--  2 · `les_roles()`, ouverte à tous comme `repertoire()`.
--  3 · `role_tenir` et `role_lacher`, pour le staff.
--  4 · LES VISAGES RÉSERVÉS PAR LE STAFF (`visage_reserve`), lus par tous
--      (`visages_reserves`), écrits par le staff (`visage_reserver`,
--      `visage_lever`), et respectés par la relève : une présentation qui
--      demande un visage réservé pour quelqu'un d'autre ne le retient pas.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les places, et qui les tient ────────────────────────────────

create table if not exists role_du_jeu (
  cle        text primary key check (cle ~ '^[a-z-]+:[a-z0-9:-]+$'),
  --  LA RUBRIQUE DU BOTTIN, que `les_roles()` rend sous le nom `famille`.
  rubrique   text not null check (rubrique in ('champion', 'jouable', 'pre-lien', 'ombre')),
  --  LE RANG D'UN ORGANIGRAMME, l'intrigue d'un pré-lien, le palier d'une
  --  arène : ce qui range les places entre elles.
  groupe     text not null default '',
  titre      text not null check (length(btrim(titre)) between 1 and 120),
  sous_titre text not null default '',
  ordre      integer not null default 0,
  pnj        boolean not null default false,
  --  UN RÔLE DE PRÉ-LIEN, LES SBIRES : autant de personnages qu'il en vient.
  plusieurs  boolean not null default false
);

create table if not exists role_tenu (
  id        bigint generated always as identity primary key,
  role_cle  text not null references role_du_jeu(cle) on delete cascade,
  etat      text not null check (etat in ('reserve', 'joue')),
  --  LE NOM DU PERSONNAGE, ou le pseudo de qui a réservé.
  qui       text not null default '' check (length(qui) <= 80),
  --  LE COMPTE, quand c'est un membre du forum : il fait le lien.
  compte    integer check (compte is null or compte > 0),
  par       uuid references joueur(id) on delete set null,
  depuis    timestamptz not null default now()
);
create index if not exists role_tenu_role on role_tenu (role_cle);

alter table role_du_jeu enable row level security;
alter table role_tenu enable row level security;
revoke all on role_du_jeu, role_tenu from public, anon, authenticated;

-- ▼ LES PLACES, ÉCRITES PAR outils/roles.py ▼
insert into role_du_jeu (cle, rubrique, groupe, titre, sous_titre, ordre, pnj, plusieurs)
values
  ('champion:eau', 'champion', 'Palier 1', 'Arène Eau', 'Port-Amarée', 0, false, false),
  ('champion:feu', 'champion', 'Palier 1', 'Arène Feu', 'Station Service', 1, false, false),
  ('champion:electrik', 'champion', 'Palier 1', 'Colosseum de Targare', 'Suerebe', 2, false, false),
  ('champion:plante', 'champion', 'Palier 1', 'Arène Plante', 'Samaragd', 3, false, false),
  ('champion:roche', 'champion', 'Palier 2', 'Arène Roche', 'Pyrite', 4, false, false),
  ('champion:acier', 'champion', 'Palier 2', 'Arène Acier', 'Suerebe', 5, false, false),
  ('champion:spectre', 'champion', 'Palier 2', 'Colosseum de Phenacit', 'Phenacit', 6, false, false),
  ('champion:fee', 'champion', 'Palier 2', 'Colosseum de Rhode', 'Port-Amarée', 7, false, false),
  ('champion:vol', 'champion', 'Palier 3', 'Arène Vol', 'Tour Titanite', 8, false, false),
  ('champion:tenebres', 'champion', 'Palier 3', 'Arène Ténèbres', 'Île Ténèbra', 9, false, false),
  ('champion:dragon', 'champion', 'Palier 3', 'Colosseum de Titanite', 'Tour Titanite', 10, false, false),
  ('jouable:michael', 'jouable', '', 'Michael', '', 0, true, false),
  ('jouable:emilie', 'jouable', '', 'Émilie', '', 1, true, false),
  ('jouable:florent', 'jouable', '', 'Florent', '', 2, true, false),
  ('jouable:prof-syrus', 'jouable', '', 'Prof. Syrus', '', 3, true, false),
  ('jouable:helgonza', 'jouable', '', 'Helgonza', 'Ex-Boss de la Team Snatch', 4, false, false),
  ('jouable:bouledisco-dakim-venus-teck', 'jouable', '', 'Bouledisco, Dakim, Venus & Teck', '', 5, true, false),
  ('jouable:jakylla-nosfrat', 'jouable', '', 'Jakylla & Nosfrat', '', 6, true, false),
  ('jouable:angeline', 'jouable', '', 'Angéline', 'Ex-Admin de la Team Ombre', 7, false, false),
  ('jouable:vamper', 'jouable', '', 'Vamper', 'Ex-Admin de la Team Ombre', 8, false, false),
  ('jouable:silas-donozor', 'jouable', '', 'Silas Donozor', 'Ex-Admin de la Team Ombre', 9, false, false),
  ('jouable:eudes', 'jouable', '', 'Eudes', 'Ex-Admin de la Team Ombre', 10, false, false),
  ('jouable:artus', 'jouable', '', 'Artus', 'Ex-Admin de la Team Ombre', 11, false, false),
  ('jouable:malafid', 'jouable', '', 'Malafid', '', 12, true, false),
  ('pre-lien:les-meurtres-du-canyon:journalistes', 'pre-lien', 'Les Meurtres du Canyon', 'Journalistes', 'F/M - ENTRE 25 ET 60 ANS', 0, false, true),
  ('pre-lien:les-meurtres-du-canyon:enqueteurs', 'pre-lien', 'Les Meurtres du Canyon', 'Enquêteurs', 'F/M - ENTRE 30 ET 60 ANS', 1, false, true),
  ('pre-lien:les-meurtres-du-canyon:proches-des-victimes', 'pre-lien', 'Les Meurtres du Canyon', 'Proches des victimes', 'F/M - ÂGE LIBRE', 2, false, true),
  ('pre-lien:les-meurtres-du-canyon:temoins-et-habitues-du-canyon', 'pre-lien', 'Les Meurtres du Canyon', 'Témoins et habitués du Canyon', 'F/M - ÂGE LIBRE', 3, false, true),
  ('pre-lien:les-meurtres-du-canyon:clan-de-la-nuit', 'pre-lien', 'Les Meurtres du Canyon', 'Clan de la nuit', 'F/M - ENTRE 21 ET 50 ANS', 4, false, true),
  ('pre-lien:la-decouverte-du-laboratoire-secret:couple-de-rangers', 'pre-lien', 'La découverte du Laboratoire Secret', 'Couple de Rangers', 'ÂGE ET GENRE LIBRE', 5, false, true),
  ('pre-lien:la-decouverte-du-laboratoire-secret:victimes-de-pokemon', 'pre-lien', 'La découverte du Laboratoire Secret', 'Victimes de Pokémon', 'ÂGE ET GENRE LIBRE', 6, false, true),
  ('pre-lien:la-decouverte-du-laboratoire-secret:curieux-et-scientifiques', 'pre-lien', 'La découverte du Laboratoire Secret', 'Curieux et scientifiques', 'ÂGE ET GENRE LIBRE', 7, false, true),
  ('pre-lien:la-decouverte-du-laboratoire-secret:opposants-aux-restrictions', 'pre-lien', 'La découverte du Laboratoire Secret', 'Opposants aux restrictions', 'ÂGE ET GENRE LIBRE', 8, false, true),
  ('pre-lien:la-decouverte-du-laboratoire-secret:defenseur-des-pokemon', 'pre-lien', 'La découverte du Laboratoire Secret', 'Défenseur des Pokémon', 'ÂGE ET GENRE LIBRE', 9, false, true),
  ('ombre:boss', 'ombre', 'Boss', 'Boss', 'Identité inconnue', 0, true, false),
  ('ombre:admin-premier', 'ombre', 'Admins', 'Admin Premier', '', 1, false, false),
  ('ombre:admin-second', 'ombre', 'Admins', 'Admin Second', '', 2, false, false),
  ('ombre:lieutenant-premier', 'ombre', 'Lieutenants', 'Lieutenant Premier', '', 3, false, false),
  ('ombre:lieutenant-second', 'ombre', 'Lieutenants', 'Lieutenant Second', '', 4, false, false),
  ('ombre:scientifique-objets', 'ombre', 'Scientifiques', 'Scientifique · Objets', '', 5, false, false),
  ('ombre:scientifique-pokemon', 'ombre', 'Scientifiques', 'Scientifique · Pokémon', '', 6, false, false),
  ('ombre:sbires', 'ombre', 'Sbires', 'Sbires', '', 7, false, true)
on conflict (cle) do update set rubrique = excluded.rubrique, groupe = excluded.groupe,
  titre = excluded.titre, sous_titre = excluded.sous_titre, ordre = excluded.ordre,
  pnj = excluded.pnj, plusieurs = excluded.plusieurs;

--  LES RÉSERVATIONS DÉJÀ CONNUES, posées une fois : le staff les tient ensuite.
insert into role_tenu (role_cle, etat, qui)
select 'champion:eau', 'reserve', ''
 where not exists (select 1 from role_tenu where role_cle = 'champion:eau');
insert into role_tenu (role_cle, etat, qui)
select 'champion:feu', 'reserve', ''
 where not exists (select 1 from role_tenu where role_cle = 'champion:feu');
insert into role_tenu (role_cle, etat, qui)
select 'champion:tenebres', 'reserve', ''
 where not exists (select 1 from role_tenu where role_cle = 'champion:tenebres');
insert into role_tenu (role_cle, etat, qui)
select 'champion:dragon', 'reserve', ''
 where not exists (select 1 from role_tenu where role_cle = 'champion:dragon');
insert into role_tenu (role_cle, etat, qui)
select 'ombre:admin-premier', 'reserve', 'Plumtys'
 where not exists (select 1 from role_tenu where role_cle = 'ombre:admin-premier');
insert into role_tenu (role_cle, etat, qui)
select 'ombre:admin-second', 'reserve', 'Ekko'
 where not exists (select 1 from role_tenu where role_cle = 'ombre:admin-second');
-- ▲ FIN DES PLACES ▲

-- ── 2 · tout le monde lit les rôles ─────────────────────────────────
--
--  OUVERTE À TOUS, comme `repertoire()` : on choisit un rôle avant
--  d'avoir un compte. Elle ne rend que ce que le bottin affiche.

create or replace function les_roles(p jsonb default '{}'::jsonb) returns jsonb as $$
begin
  perform p;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'cle', r.cle, 'famille', r.rubrique, 'groupe', r.groupe, 'titre', r.titre,
      'sousTitre', r.sous_titre, 'pnj', r.pnj, 'plusieurs', r.plusieurs,
      'tenus', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', t.id, 'etat', t.etat, 'qui', t.qui, 'compte', t.compte)
          order by (t.etat = 'reserve'), t.depuis)
          from role_tenu t where t.role_cle = r.cle), '[]'::jsonb))
      order by r.rubrique, r.ordre, r.cle)
      from role_du_jeu r), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 3 · le staff tient les rôles ────────────────────────────────────

/** Pose quelqu'un sur une place. p = { cle, etat, qui, compte? }
 *  UNE PLACE SEULE GARDE UNE PERSONNE : la poser remplace celle d'avant.
 *  Un rôle à plusieurs l'ajoute, ou change l'état de qui y était déjà. */
create or replace function role_tenir(p jsonb) returns jsonb as $$
declare
  v_role   role_du_jeu%rowtype;
  v_etat   text := coalesce(nullif(p->>'etat', ''), 'joue');
  v_qui    text := btrim(coalesce(p->>'qui', ''));
  v_compte integer := nullif(p->>'compte', '')::integer;
  v_id     bigint;
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  select * into v_role from role_du_jeu where cle = p->>'cle';
  if not found then raise exception 'ROLE_INCONNU'; end if;
  if v_role.pnj then raise exception 'ROLE_PNJ'; end if;
  if v_etat not in ('reserve', 'joue') then raise exception 'ETAT_INCONNU'; end if;
  if v_qui = '' and v_compte is null then raise exception 'QUI'; end if;
  if v_qui = '' then
    select coalesce(j.pseudo, '') into v_qui from joueur j where j.forum_user_id = v_compte limit 1;
  end if;
  if not v_role.plusieurs then
    delete from role_tenu where role_cle = v_role.cle;
  else
    delete from role_tenu
     where role_cle = v_role.cle
       and (cle_de_visage(qui) = cle_de_visage(v_qui) or (v_compte is not null and compte = v_compte));
  end if;
  insert into role_tenu (role_cle, etat, qui, compte, par)
  values (v_role.cle, v_etat, v_qui, v_compte, staff_moi())
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Rend une place libre, ou retire une personne d'un rôle à plusieurs.
 *  p = { id } */
create or replace function role_lacher(p jsonb) returns boolean as $$
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  delete from role_tenu where id = (p->>'id')::bigint;
  return found;
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 4 · les visages réservés par le staff ───────────────────────────

create table if not exists visage_reserve (
  id        bigint generated always as identity primary key,
  faceclaim text not null check (length(btrim(faceclaim)) between 1 and 80),
  --  POUR UN MEMBRE (son compte) OU POUR UN PSEUDO, venu de Discord par
  --  exemple : « ça peut être les 2 ».
  pour      text not null check (length(btrim(pour)) between 1 and 80),
  compte    integer check (compte is null or compte > 0),
  motif     text not null default '' check (length(motif) <= 200),
  jusqu_au  timestamptz not null,
  par       uuid references joueur(id) on delete set null,
  le        timestamptz not null default now()
);
create index if not exists visage_reserve_jusqu on visage_reserve (jusqu_au);

alter table visage_reserve enable row level security;
revoke all on visage_reserve from public, anon, authenticated;

/** Réserve un visage. p = { faceclaim, pour, compte?, jours?, motif? }
 *  SEPT JOURS PAR DÉFAUT, comme une présentation (`delai_de_reservation`).
 *  UN VISAGE DÉJÀ JOUÉ ne se réserve pas : il n'est plus à prendre. */
create or replace function visage_reserver(p jsonb) returns jsonb as $$
declare
  v_visage text := btrim(coalesce(p->>'faceclaim', ''));
  v_pour   text := btrim(coalesce(p->>'pour', ''));
  v_compte integer := nullif(p->>'compte', '')::integer;
  v_jours  integer := coalesce(nullif(p->>'jours', '')::integer, 7);
  v_id     bigint;
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  if cle_de_visage(v_visage) = '' then raise exception 'VISAGE'; end if;
  if v_pour = '' and v_compte is not null then
    select coalesce(j.pseudo, '') into v_pour from joueur j where j.forum_user_id = v_compte limit 1;
  end if;
  if v_pour = '' then raise exception 'POUR_QUI'; end if;
  if v_jours not between 1 and 365 then raise exception 'DUREE'; end if;
  if exists (select 1 from joueur j where j.groupe is not null
              and cle_de_visage(j.faceclaim) = cle_de_visage(v_visage)) then
    raise exception 'VISAGE_JOUE';
  end if;
  --  UNE RÉSERVATION PAR VISAGE : la refaire la remplace.
  delete from visage_reserve where cle_de_visage(faceclaim) = cle_de_visage(v_visage);
  insert into visage_reserve (faceclaim, pour, compte, motif, jusqu_au, par)
  values (v_visage, v_pour, v_compte, btrim(coalesce(p->>'motif', '')),
          now() + make_interval(days => v_jours), staff_moi())
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Lève une réservation. p = { id } */
create or replace function visage_lever(p jsonb) returns boolean as $$
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  delete from visage_reserve where id = (p->>'id')::bigint;
  return found;
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Les réservations en cours, pour le bottin et la fiche de présentation.
 *  OUVERTE À TOUS : ni compte, ni motif, ni qui l'a posée. */
create or replace function visages_reserves(p jsonb default '{}'::jsonb) returns jsonb as $$
begin
  perform p;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'faceclaim', r.faceclaim, 'pour', r.pour, 'jusquAu', r.jusqu_au)
      order by r.faceclaim)
      from visage_reserve r where r.jusqu_au > now()), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** Ce que le staff voit : tout, motif compris. */
create or replace function visages_reserves_du_staff(p jsonb default '{}'::jsonb) returns jsonb as $$
begin
  perform p;
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'faceclaim', r.faceclaim, 'pour', r.pour, 'compte', r.compte,
      'motif', r.motif, 'jusquAu', r.jusqu_au)
      order by r.jusqu_au)
      from visage_reserve r where r.jusqu_au > now()), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 5 · la relève respecte les visages réservés ─────────────────────

-- repart de la 0171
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

  --  LES VALIDÉES QU'ON NE CONNAISSAIT PAS (0171). Une présentation déjà
  --  validée quand le suivi a commencé n'avait jamais de ligne : on ne
  --  savait pas qui l'avait postée. La liste de la section le dit
  --  (« par … »), et la relève l'envoie maintenant. Sans cette ligne,
  --  « Reprendre ma présentation » répondait « je ne la trouve pas ».
  --  Une liste absente (relève d'avant la 0171) ne change rien.
  insert into presentation_suivie (sujet_id, forum_user_id, validee)
  select (e->>'sujetId')::integer, (e->>'forumUserId')::integer, true
    from jsonb_array_elements(coalesce(p->'auteursDesValidees', '[]'::jsonb)) e
   where (e->>'sujetId')::integer in
         (select v::integer from jsonb_array_elements_text(p->'validees') v)
     and (e->>'forumUserId')::integer > 0
  on conflict (sujet_id) do nothing;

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
        --  RÉSERVÉ PAR LE STAFF POUR QUELQU'UN D'AUTRE (0201). La personne
        --  pour qui il est réservé passe : son compte, ou le nom écrit dans
        --  la réservation, qui peut être celui du personnage ou un pseudo.
        or exists (
             select 1 from visage_reserve r
              where cle_de_visage(r.faceclaim) = v_cle and r.jusqu_au > now()
                and r.compte is distinct from f.compte
                and cle_de_visage(r.pour) <> cle_de_visage(f.personnage))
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

-- ── les droits ──────────────────────────────────────────────────────

revoke all on function les_roles(jsonb), role_tenir(jsonb), role_lacher(jsonb),
  visage_reserver(jsonb), visage_lever(jsonb), visages_reserves(jsonb),
  visages_reserves_du_staff(jsonb) from public;
grant execute on function les_roles(jsonb), visages_reserves(jsonb)
  to anon, authenticated, service_role;
grant execute on function role_tenir(jsonb), role_lacher(jsonb), visage_reserver(jsonb),
  visage_lever(jsonb), visages_reserves_du_staff(jsonb) to authenticated, service_role;
