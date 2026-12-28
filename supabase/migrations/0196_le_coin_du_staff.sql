-- ════════════════════════════════════════════════════════════════════
--  0196 · Le coin du staff
--
--  « Est-ce que le panneau on peut en faire une annexe ? Avec toutes les
--  infos utiles dédiée au staff. » — 28 décembre. Maquettes « Le salon —
--  maquettes », planches 5 à 8, validées le même jour (« code tout »).
--
--  Quatre choses, toutes réservées au staff (`est_staff`), sauf le
--  calendrier, que tout le monde lit :
--
--  1 · LES LOGEMENTS. « Est-ce qu'il y aurait moyen de refuser un numéro
--      s'il est déjà pris dans la ville ? » et « un numéro pour le
--      building (genre 1007), et ensuite appartement #7 ». Une colonne,
--      la porte ; une fonction qui dit qui habite déjà là.
--
--  2 · VALIDER ET LIER, SANS SQL. « trouver un truc simple qui nécessite
--      pas de passer par supabase directement ». `valider_le_personnage`
--      reste à `service_role` ; `valider_depuis_le_staff` la porte pour le
--      staff, et reprend l'adresse e-mail des autres comptes de la joueuse.
--
--  3 · LES MISSIONS. Préparées ici, postées à la main avec le mot
--      [Mission] dans le titre, suivies jusqu'à « finie ».
--
--  4 · LE CALENDRIER DES ÉVENTS, éditable par le staff, lu par tous. Le
--      jour venu, l'évent s'annonce tout seul dans le fil du salon : son
--      annonce est écrite d'avance, datée de ce jour-là, et le fil ne
--      montre plus une annonce avant sa date.
--
--  PAS D'ÉCRITURE DIRECTE : RLS active sans politique, droits retirés.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · les logements ───────────────────────────────────────────────

alter table joueur add column if not exists appartement_de_logement integer;

comment on column joueur.appartement_de_logement is
  'La porte, dans un immeuble ou un hôtel : `numero_de_logement` est '
  'alors celui de l''immeuble. Nulle dans une maison, une villa, un chalet.';

do $$ begin
  alter table joueur add constraint joueur_appartement_de_logement_positif
    check (appartement_de_logement is null or appartement_de_logement between 1 and 9999);
exception when duplicate_object then null;
end $$;

/** Qui habite déjà à cette adresse, sauf `p_sauf`.
 *
 *  DANS UN IMMEUBLE, LE TYPE NE COMPTE PAS : le loft 7 et l'appartement
 *  7 de l'immeuble 1007 sont la même porte. Ailleurs, le numéro est
 *  celui de la rue. Jumelle de `memeAdresse` (src/navigateur/bottins.ts). */
create or replace function logement_occupants(
  p_ville text, p_numero integer, p_appartement integer, p_sauf integer
) returns text[] as $$
  select coalesce(array_agg(j.pseudo order by j.pseudo), '{}')
    from joueur j
   where j.groupe is not null
     and lower(btrim(j.lieu_de_vie)) = lower(btrim(p_ville))
     and j.numero_de_logement = p_numero
     and j.appartement_de_logement is not distinct from p_appartement
     and j.forum_user_id is distinct from p_sauf
$$ language sql stable security definer set search_path = public, pg_temp;

/** Le répertoire, avec la porte. Le reste est celui de la 0139. */
--  repart de la 0139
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
      'numeroDeLogement',  j.numero_de_logement,
      'appartementDeLogement', j.appartement_de_logement
    ) order by j.pseudo)
    from joueur j
     where j.groupe is not null
       and j.pseudo is not null
       and btrim(j.pseudo) <> ''
  ), '[]'::jsonb);
end $$ language plpgsql security definer set search_path = public;

-- ── 2 · valider et lier ─────────────────────────────────────────────

/** Le personnage du staff qui agit : l'un de ceux de la session qui est
 *  dans la table `staff`. */
create or replace function staff_moi() returns uuid as $$
  select j.id
    from joueur j join staff s on s.forum_user_id = j.forum_user_id
   where j.auth_id = auth_courant()
   order by j.forum_user_id
   limit 1
$$ language sql stable security definer set search_path = public, extensions, pg_temp;

/** Ce qu'il faut savoir avant de valider.
 *  p = { forumUserId?, comptes?: text[] (des pseudos), ville?, numero?, appartement? }
 *
 *  · `deja` : ce que la base sait déjà de ce compte (une revalidation) ;
 *  · `comptes` : les autres comptes trouvés, et s'ils ont une adresse ;
 *  · `adresses` : combien d'adresses différentes ils portent (0, 1, plus) ;
 *  · `occupants` : qui habite déjà à l'adresse demandée.
 *
 *  L'ADRESSE ELLE-MÊME NE SORT JAMAIS : on dit qu'elle existe, pas
 *  laquelle. Le staff n'en a pas besoin pour valider. */
create or replace function staff_avant_validation(p jsonb) returns jsonb as $$
declare
  v_forum integer := nullif(p->>'forumUserId', '')::integer;
  v_noms  text[] := coalesce(
    (select array_agg(lower(btrim(x))) from jsonb_array_elements_text(coalesce(p->'comptes', '[]'::jsonb)) x
      where btrim(x) <> ''), '{}');
  v_ville text := nullif(btrim(coalesce(p->>'ville', '')), '');
  v_num   integer := nullif(p->>'numero', '')::integer;
  v_app   integer := nullif(p->>'appartement', '')::integer;
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  return jsonb_build_object(
    'deja', (select jsonb_build_object(
        'pseudo', j.pseudo, 'groupe', j.groupe, 'valide', j.groupe is not null,
        'aUneAdresse', coalesce(j.courriel, '') <> '', 'dote', j.dote_le is not null)
       from joueur j where j.forum_user_id = v_forum),
    'comptes', coalesce((select jsonb_agg(jsonb_build_object(
        'forumUserId', j.forum_user_id, 'pseudo', j.pseudo, 'avatar', j.avatar,
        'aUneAdresse', coalesce(j.courriel, '') <> '') order by j.pseudo)
       from joueur j
      where j.forum_user_id is distinct from v_forum
        and (lower(btrim(j.pseudo)) = any(v_noms)
             or j.forum_user_id::text = any(v_noms))), '[]'::jsonb),
    'adresses', (select count(distinct lower(btrim(j.courriel)))
       from joueur j
      where j.forum_user_id is distinct from v_forum
        and coalesce(j.courriel, '') <> ''
        and (lower(btrim(j.pseudo)) = any(v_noms) or j.forum_user_id::text = any(v_noms))),
    'occupants', case when v_ville is null or v_num is null then '[]'::jsonb
       else to_jsonb(logement_occupants(v_ville, v_num, v_app, v_forum)) end
  );
end $$ language plpgsql stable security definer set search_path = public, extensions, pg_temp;

/** Les membres validés, pour chercher un autre compte. p = { cherche } */
create or replace function staff_membres_valides(p jsonb) returns jsonb as $$
declare
  v_q text := lower(btrim(coalesce(p->>'cherche', '')));
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  if length(v_q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(x) from (
    select jsonb_build_object('forumUserId', j.forum_user_id, 'pseudo', j.pseudo,
                              'avatar', j.avatar,
                              'aUneAdresse', coalesce(j.courriel, '') <> '') as x
      from joueur j
     where j.groupe is not null and j.forum_user_id is not null
       and position(v_q in lower(j.pseudo)) > 0
     order by j.pseudo limit 8) t), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, extensions, pg_temp;

/** Valide un personnage depuis le coin du staff.
 *
 *  p = les champs de `valider_le_personnage`, plus :
 *  · `autresComptes` : les numéros de compte des autres personnages de la
 *    joueuse. Leur adresse e-mail est reprise quand `courriel` est vide :
 *    le nouveau compte rejoint le même carnet.
 *  · `appartement` : la porte, dans un immeuble ;
 *  · `viventEnsemble` : vrai pour garder un numéro déjà pris.
 *  · `direLaJoueuse` : faux pour ne pas publier `pseudoDeLaJoueuse`.
 *
 *  Refus : PAS_STAFF, COMPTES_INCONNUS, ADRESSES_DIFFERENTES,
 *  LOGEMENT_PRIS, et ceux de `valider_le_personnage`. */
create or replace function valider_depuis_le_staff(p jsonb) returns jsonb as $$
declare
  v_forum    integer := nullif(p->>'forumUserId', '')::integer;
  v_autres   integer[] := coalesce(
    (select array_agg(x::integer) from jsonb_array_elements_text(coalesce(p->'autresComptes', '[]'::jsonb)) x
      where x ~ '^\d+$'), '{}');
  v_courriel text := lower(btrim(coalesce(p->>'courriel', '')));
  v_ville    text := nullif(btrim(coalesce(p->>'lieuDeVie', '')), '');
  v_num      integer := nullif(p->>'numeroDeLogement', '')::integer;
  v_app      integer := nullif(p->>'appartement', '')::integer;
  v_qui      text[];
  v_n        integer;
  v_repris   boolean := false;
  v_p        jsonb := p - 'autresComptes' - 'appartement' - 'viventEnsemble' - 'direLaJoueuse';
  v_r        jsonb;
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  if v_forum is null or v_forum <= 0 then raise exception 'FORUM_USER_ID_MANQUANT'; end if;
  if v_app is not null and (v_app < 1 or v_app > 9999) then raise exception 'NUMERO_HORS_BORNES'; end if;

  if cardinality(v_autres) > 0 then
    if (select count(*) from joueur where forum_user_id = any(v_autres)) <> cardinality(v_autres) then
      raise exception 'COMPTES_INCONNUS';
    end if;
    select count(distinct lower(btrim(courriel))) into v_n
      from joueur where forum_user_id = any(v_autres) and coalesce(courriel, '') <> '';
    --  DEUX ADRESSES, DEUX CARNETS : relier les deux serait choisir à la
    --  place de la joueuse lequel garder. On le dit, on ne valide pas.
    if v_n > 1 then raise exception 'ADRESSES_DIFFERENTES'; end if;
    if v_courriel = '' and v_n = 1 then
      select lower(btrim(courriel)) into v_courriel
        from joueur where forum_user_id = any(v_autres) and coalesce(courriel, '') <> ''
       limit 1;
      v_p := jsonb_set(v_p, '{courriel}', to_jsonb(v_courriel));
      v_repris := true;
    end if;
  end if;

  --  « refuser un numéro s'il est déjà pris dans la ville » — 28 décembre.
  if v_ville is not null and v_num is not null
     and not coalesce((p->>'viventEnsemble')::boolean, false) then
    v_qui := logement_occupants(v_ville, v_num, v_app, v_forum);
    if cardinality(v_qui) > 0 then
      raise exception 'LOGEMENT_PRIS: %', array_to_string(v_qui, ', ');
    end if;
  end if;

  if not coalesce((p->>'direLaJoueuse')::boolean, true) then
    v_p := v_p - 'pseudoDeLaJoueuse';
  end if;

  v_r := valider_le_personnage(v_p);

  update joueur set appartement_de_logement = v_app
   where forum_user_id = v_forum
     and appartement_de_logement is distinct from v_app;

  return v_r || jsonb_build_object('courrielRepris', v_repris);
end $$ language plpgsql security definer set search_path = public, extensions, pg_temp;

-- ── 3 · les missions ────────────────────────────────────────────────

create table if not exists mission (
  id         bigint generated always as identity primary key,
  pour       integer not null check (pour > 0),
  pnj        text not null default '' check (length(pnj) <= 80),
  titre      text not null check (length(btrim(titre)) between 1 and 120),
  texte      text not null default '' check (length(texte) <= 6000),
  zone       text not null default '' check (length(zone) <= 120),
  objectif   text not null default '' check (length(objectif) <= 300),
  recompense text not null default '' check (length(recompense) <= 300),
  sujet      text check (sujet ~ '^/t\d+'),
  etat       text not null default 'brouillon' check (etat in ('brouillon', 'postee', 'finie')),
  cree_par   uuid references joueur(id) on delete set null,
  cree_le    timestamptz not null default now(),
  finie_le   timestamptz
);
create index if not exists mission_pour on mission (pour);

alter table mission enable row level security;
revoke all on mission from public, anon, authenticated;

/** Toutes les missions, et qui en a fini combien. */
create or replace function missions_du_staff(p jsonb default '{}'::jsonb) returns jsonb as $$
begin
  perform p;
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  return jsonb_build_object(
    'missions', coalesce((select jsonb_agg(jsonb_build_object(
        'id', m.id, 'pour', m.pour, 'pseudo', j.pseudo, 'pnj', m.pnj, 'titre', m.titre,
        'texte', m.texte, 'zone', m.zone, 'objectif', m.objectif, 'recompense', m.recompense,
        'sujet', m.sujet, 'etat', m.etat, 'le', m.cree_le, 'finieLe', m.finie_le)
        order by (m.etat = 'finie'), m.cree_le desc)
       from mission m left join joueur j on j.forum_user_id = m.pour), '[]'::jsonb),
    'comptes', coalesce((select jsonb_agg(jsonb_build_object(
        'forumUserId', j.forum_user_id, 'pseudo', j.pseudo,
        'finies', (select count(*) from mission m where m.pour = j.forum_user_id and m.etat = 'finie'),
        'enCours', (select count(*) from mission m where m.pour = j.forum_user_id and m.etat = 'postee'))
        order by j.pseudo)
       from joueur j where j.groupe is not null and j.forum_user_id is not null), '[]'::jsonb)
  );
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** Crée ou modifie une mission. Une adresse de sujet la rend « postée ».
 *  p = { id?, pour, pnj, titre, texte, zone, objectif, recompense, sujet? } */
create or replace function mission_enregistrer(p jsonb) returns jsonb as $$
declare
  v_id    bigint := nullif(p->>'id', '')::bigint;
  v_sujet text := nullif(substring(coalesce(p->>'sujet', '') from '/t\d+[^?#\s]*'), '');
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  if nullif(p->>'pour', '') is null then raise exception 'POUR_QUI'; end if;
  if v_id is null then
    insert into mission (pour, pnj, titre, texte, zone, objectif, recompense, sujet, etat, cree_par)
    values ((p->>'pour')::integer, btrim(coalesce(p->>'pnj', '')), btrim(coalesce(p->>'titre', '')),
            coalesce(p->>'texte', ''), btrim(coalesce(p->>'zone', '')),
            btrim(coalesce(p->>'objectif', '')), btrim(coalesce(p->>'recompense', '')),
            v_sujet, case when v_sujet is null then 'brouillon' else 'postee' end, staff_moi())
    returning id into v_id;
  else
    update mission set
      pour = (p->>'pour')::integer, pnj = btrim(coalesce(p->>'pnj', '')),
      titre = btrim(coalesce(p->>'titre', '')), texte = coalesce(p->>'texte', ''),
      zone = btrim(coalesce(p->>'zone', '')), objectif = btrim(coalesce(p->>'objectif', '')),
      recompense = btrim(coalesce(p->>'recompense', '')),
      sujet = coalesce(v_sujet, sujet),
      etat = case when etat = 'brouillon' and coalesce(v_sujet, sujet) is not null then 'postee' else etat end
     where id = v_id;
    if not found then raise exception 'MISSION_INCONNUE'; end if;
  end if;
  return jsonb_build_object('id', v_id);
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** « Confirmer finie », ou la rouvrir. p = { id, finie } */
create or replace function mission_finie(p jsonb) returns boolean as $$
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  update mission
     set etat = case when coalesce((p->>'finie')::boolean, true) then 'finie'
                     when sujet is null then 'brouillon' else 'postee' end,
         finie_le = case when coalesce((p->>'finie')::boolean, true) then now() end
   where id = (p->>'id')::bigint;
  return found;
end $$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function mission_supprimer(p jsonb) returns boolean as $$
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  delete from mission where id = (p->>'id')::bigint;
  return found;
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 4 · le calendrier des évents ────────────────────────────────────

create table if not exists evenement_du_calendrier (
  id          bigint generated always as identity primary key,
  titre       text not null check (length(btrim(titre)) between 1 and 80),
  du          date not null,
  au          date not null,
  sorte       text not null default 'event' check (sorte in ('event', 'concours', 'maj')),
  description text not null default '' check (length(description) <= 600),
  sujet       text check (sujet ~ '^/t\d+'),
  visible     boolean not null default false,
  annonce_id  bigint references salon_annonce(id) on delete set null,
  le          timestamptz not null default now(),
  check (au >= du)
);
create index if not exists evenement_du on evenement_du_calendrier (du);

alter table evenement_du_calendrier enable row level security;
revoke all on evenement_du_calendrier from public, anon, authenticated;

/** Les évents qui touchent ces dates. p = { de, a } (YYYY-MM-DD)
 *  Les membres ne voient que les visibles ; le staff voit ses brouillons. */
create or replace function les_evenements(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_de date := coalesce(nullif(p->>'de', '')::date, date_trunc('month', now())::date);
  v_a  date := coalesce(nullif(p->>'a', '')::date, (date_trunc('month', now()) + interval '2 months')::date);
  v_staff boolean := est_staff();
begin
  if v_a - v_de > 400 then raise exception 'PERIODE_TROP_LONGUE'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', e.id, 'titre', e.titre, 'du', e.du, 'au', e.au, 'sorte', e.sorte,
      'description', e.description, 'sujet', e.sujet, 'visible', e.visible)
      order by e.du, e.id)
    from evenement_du_calendrier e
   where e.au >= v_de and e.du <= v_a and (e.visible or v_staff)), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** L'annonce de l'évent dans le fil, datée de son premier jour à 9 h
 *  (heure de Paris). Écrite d'avance : le fil la cache jusque-là. */
create or replace function evenement_annoncer(p_id bigint) returns void as $$
declare
  e   evenement_du_calendrier;
  v_moi uuid := staff_moi();
  v_texte text;
  v_le timestamptz;
begin
  select * into e from evenement_du_calendrier where id = p_id;
  if not found then return; end if;
  if e.annonce_id is not null then
    delete from salon_reaction where cible = 'annonce:' || e.annonce_id;
    delete from salon_annonce where id = e.annonce_id;
  end if;
  if not e.visible or v_moi is null then
    update evenement_du_calendrier set annonce_id = null where id = p_id;
    return;
  end if;
  v_le := (e.du::timestamp + interval '9 hours') at time zone 'Europe/Paris';
  v_texte := left(
    case e.sorte when 'concours' then 'Concours : ' when 'maj' then 'Mise à jour : ' else 'Évent : ' end
    || e.titre
    || case when e.au > e.du then ', jusqu''au ' || to_char(e.au, 'DD/MM') else '' end
    || case when e.sujet is not null then ' — ' || e.sujet else '' end, 1000);
  insert into salon_annonce (auteur, texte, le) values (v_moi, v_texte, v_le)
  returning id into e.annonce_id;
  update evenement_du_calendrier set annonce_id = e.annonce_id where id = p_id;
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Crée ou modifie un évent. p = { id?, titre, du, au, sorte, description, sujet, visible } */
create or replace function evenement_enregistrer(p jsonb) returns jsonb as $$
declare
  v_id    bigint := nullif(p->>'id', '')::bigint;
  v_du    date := (p->>'du')::date;
  v_au    date := coalesce(nullif(p->>'au', '')::date, (p->>'du')::date);
  v_sujet text := nullif(substring(coalesce(p->>'sujet', '') from '/t\d+[^?#\s]*'), '');
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  if v_du is null then raise exception 'DATE_MANQUANTE'; end if;
  if v_au < v_du then raise exception 'DATES_A_L_ENVERS'; end if;
  if v_id is null then
    insert into evenement_du_calendrier (titre, du, au, sorte, description, sujet, visible)
    values (btrim(coalesce(p->>'titre', '')), v_du, v_au, coalesce(nullif(p->>'sorte', ''), 'event'),
            btrim(coalesce(p->>'description', '')), v_sujet, coalesce((p->>'visible')::boolean, false))
    returning id into v_id;
  else
    update evenement_du_calendrier set titre = btrim(coalesce(p->>'titre', '')), du = v_du, au = v_au,
      sorte = coalesce(nullif(p->>'sorte', ''), sorte),
      description = btrim(coalesce(p->>'description', '')), sujet = v_sujet,
      visible = coalesce((p->>'visible')::boolean, visible), le = now()
     where id = v_id;
    if not found then raise exception 'EVENEMENT_INCONNU'; end if;
  end if;
  perform evenement_annoncer(v_id);
  return jsonb_build_object('id', v_id);
end $$ language plpgsql security definer set search_path = public, pg_temp;

create or replace function evenement_supprimer(p jsonb) returns boolean as $$
declare
  v_annonce bigint;
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  delete from evenement_du_calendrier where id = (p->>'id')::bigint returning annonce_id into v_annonce;
  if not found then return false; end if;
  if v_annonce is not null then
    delete from salon_reaction where cible = 'annonce:' || v_annonce;
    delete from salon_annonce where id = v_annonce;
  end if;
  return true;
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── le fil ne montre pas une annonce avant sa date ──────────────────
--  Les deux fonctions de la 0195, à une condition près : `a.le <= now()`.

--  repart de la 0195
create or replace function le_salon(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi     uuid := salon_moi(p);
  v_ou      text := coalesce(p->>'ou', 'fil');
  v_apres   bigint := coalesce(nullif(p->>'apres', '')::bigint, 0);
  v_cherche text := lower(btrim(coalesce(p->>'cherche', '')));
  v_salon   integer;
  v_deux    text;
  v_avec    uuid;
  v_messages jsonb := '[]'::jsonb;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;

  if v_ou like 'salon:%' then
    begin v_salon := split_part(v_ou, ':', 2)::integer; exception when others then v_salon := null; end;
    if not exists (select 1 from salon where id = v_salon and not archive) then
      v_ou := 'fil'; v_salon := null;
    end if;
  elsif v_ou like 'deux:%' then
    begin v_avec := split_part(v_ou, ':', 2)::uuid; exception when others then v_avec := null; end;
    if v_avec is null or v_avec = v_moi or not exists (select 1 from joueur where id = v_avec) then
      v_ou := 'fil';
    else
      v_deux := salon_cle_a_deux(v_moi, v_avec);
    end if;
  else
    v_ou := 'fil';
  end if;

  if v_salon is not null or v_deux is not null then
    select coalesce(jsonb_agg(salon_message_json(m) order by m.id), '[]'::jsonb) into v_messages
      from (select * from salon_message
             where (salon_id = v_salon or a_deux = v_deux)
               and id > v_apres and le > now() - interval '30 days'
             order by id desc limit 150) m;
  end if;

  return jsonb_build_object(
    'ou', v_ou,
    'moi', (select jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'staff', est_staff())
              from joueur j where j.id = v_moi),
    'salons', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', s.id, 'nom', s.nom, 'description', s.description,
               'staffSeul', s.staff_seul,
               'nonLus', (select count(*) from salon_message m
                           where m.salon_id = s.id and m.auteur <> v_moi
                             and m.le > coalesce((select jusqu from salon_lu
                                                   where joueur_id = v_moi and ou = 'salon:' || s.id),
                                                 now() - interval '30 days')))
             order by s.ordre, s.id)
        from salon s where not s.archive), '[]'::jsonb),
    'deux', coalesce((
      select jsonb_agg(jsonb_build_object('avec', c.avec, 'pseudo', j.pseudo, 'avatar', j.avatar,
                                          'nonLus', c.non_lus) order by c.dernier desc)
        from (select case when split_part(m.a_deux, ':', 1) = v_moi::text
                          then split_part(m.a_deux, ':', 2) else split_part(m.a_deux, ':', 1) end::uuid as avec,
                     max(m.id) as dernier,
                     count(*) filter (where m.auteur <> v_moi and m.le > coalesce(
                       (select jusqu from salon_lu where joueur_id = v_moi and ou = 'deux:' || m.a_deux),
                       now() - interval '30 days')) as non_lus
                from salon_message m
               where m.a_deux like '%' || v_moi::text || '%'
               group by 1) c
        join joueur j on j.id = c.avec), '[]'::jsonb),
    'annonces', coalesce((
      select jsonb_agg(jsonb_build_object('id', a.id, 'texte', a.texte, 'pseudo', j.pseudo, 'le', a.le)
                       order by a.id desc)
        from salon_annonce a join joueur j on j.id = a.auteur
       where a.le > now() - interval '30 days' and a.le <= now()), '[]'::jsonb),
    'reactions', coalesce((
      select jsonb_object_agg(r.cible, r.mots)
        from (select cible, jsonb_object_agg(mot, jsonb_build_object('n', n, 'moi', moi)) as mots
                from (select cible, mot, count(*) as n, bool_or(joueur_id = v_moi) as moi
                        from salon_reaction where le > now() - interval '30 days'
                       group by cible, mot) x
               group by cible) r), '{}'::jsonb),
    'reglages', coalesce((
      select jsonb_build_object('vie', g.vie, 'annonces', g.annonces, 'salonsCoupes', to_jsonb(g.salons_coupes))
        from salon_reglage g where g.joueur_id = v_moi),
      jsonb_build_object('vie', true, 'annonces', true, 'salonsCoupes', '[]'::jsonb)),
    'messages', v_messages,
    'trouves', case when length(v_cherche) < 1 then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('id', j.id, 'pseudo', j.pseudo, 'avatar', j.avatar)
                       order by j.pseudo)
        from (select * from joueur
               where id <> v_moi and lower(pseudo) like v_cherche || '%'
               order by pseudo limit 8) j), '[]'::jsonb) end);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

--  repart de la 0195
create or replace function salon_nouvelles(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi    uuid := salon_moi(p);
  v_depuis timestamptz;
  v_reg    salon_reglage%rowtype;
  v_vie    jsonb;
begin
  if v_moi is null then return jsonb_build_object('erreur', 'pas-de-personnage'); end if;
  begin
    v_depuis := greatest(coalesce((p->>'depuis')::timestamptz, now() - interval '1 day'),
                         now() - interval '30 days');
  exception when others then
    v_depuis := now() - interval '1 day';
  end;
  select * into v_reg from salon_reglage where joueur_id = v_moi;
  v_reg.vie := coalesce(v_reg.vie, true);
  v_reg.annonces := coalesce(v_reg.annonces, true);
  v_reg.salons_coupes := coalesce(v_reg.salons_coupes, '{}');

  v_vie := case when v_reg.vie then vie_de_rhode(jsonb_build_object('heures', 48)) else null end;

  return jsonb_build_object(
    'maintenant', now(),
    'nouvelles', coalesce((
      select jsonb_agg(t.n order by t.le) from (
        select * from (
          select jsonb_build_object(
                   'genre', case when v_moi = any(m.mentions) then 'mention' else 'message' end,
                   'ou', case when m.salon_id is not null then 'salon:' || m.salon_id
                              else 'deux:' || m.auteur end,
                   'nom', coalesce(s.nom, j.pseudo), 'pseudo', j.pseudo,
                   'texte', left(m.texte, 120), 'le', m.le) as n, m.le as le
            from salon_message m
            join joueur j on j.id = m.auteur
            left join salon s on s.id = m.salon_id
           where m.le > v_depuis and m.auteur <> v_moi
             and (v_moi = any(m.mentions)
                  or (m.salon_id is not null and not (m.salon_id = any(v_reg.salons_coupes))
                      and not s.archive)
                  or (m.a_deux is not null and m.a_deux like '%' || v_moi::text || '%'))
          union all
          select jsonb_build_object('genre', 'annonce', 'ou', 'fil', 'nom', 'Annonce du staff',
                                    'pseudo', j.pseudo, 'texte', left(a.texte, 120), 'le', a.le), a.le
            from salon_annonce a join joueur j on j.id = a.auteur
           where v_reg.annonces and a.le > v_depuis and a.le <= now() and a.auteur <> v_moi
          union all
          select jsonb_build_object('genre', 'vie', 'ou', 'fil', 'nom', 'La vie de Rhode',
                                    'ligne', l, 'le', l->>'quand'), (l->>'quand')::timestamptz
            from jsonb_array_elements(coalesce(v_vie->'lignes', '[]'::jsonb)) l
           where (l->>'quand')::timestamptz > v_depuis
        ) u order by u.le desc limit 30
      ) t), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── les droits ──────────────────────────────────────────────────────

revoke all on function logement_occupants(text, integer, integer, integer), staff_moi(),
  staff_avant_validation(jsonb), staff_membres_valides(jsonb), valider_depuis_le_staff(jsonb),
  missions_du_staff(jsonb), mission_enregistrer(jsonb), mission_finie(jsonb),
  mission_supprimer(jsonb), les_evenements(jsonb), evenement_annoncer(bigint),
  evenement_enregistrer(jsonb), evenement_supprimer(jsonb)
  from public, anon, authenticated;

grant execute on function staff_avant_validation(jsonb), staff_membres_valides(jsonb),
  valider_depuis_le_staff(jsonb), missions_du_staff(jsonb), mission_enregistrer(jsonb),
  mission_finie(jsonb), mission_supprimer(jsonb), evenement_enregistrer(jsonb),
  evenement_supprimer(jsonb)
  to authenticated, service_role;

--  LE CALENDRIER SE LIT SANS COMPTE : la page des évents est publique.
grant execute on function les_evenements(jsonb) to anon, authenticated, service_role;

revoke all on function repertoire(jsonb) from public;
grant execute on function repertoire(jsonb) to anon, authenticated, service_role;
