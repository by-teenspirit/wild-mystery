-- 0204 · Réserver un prénom ou un nom de famille depuis le coin du staff
--
--  « Permets-moi aussi, dans le coin du staff, de réserver un prénom ou
--  un nom de famille » — Callista, 30 décembre 2026.
--
--  Le frère de `visage_reserve` (0201) : pour un membre ou un pseudo,
--  sept jours par défaut, refaire remplace. Le bottin des noms et celui
--  des prénoms l'affichent, la fiche de présentation et la validation
--  préviennent. RIEN N'EST BLOQUÉ : deux personnages peuvent porter le
--  même nom si le staff le veut bien.

create table if not exists nom_reserve (
  id       bigint generated always as identity primary key,
  sorte    text not null check (sorte in ('prenom', 'famille')),
  nom      text not null check (length(btrim(nom)) between 1 and 60),
  pour     text not null check (length(btrim(pour)) between 1 and 80),
  compte   integer check (compte is null or compte > 0),
  motif    text not null default '' check (length(motif) <= 200),
  jusqu_au timestamptz not null,
  par      uuid references joueur(id) on delete set null,
  le       timestamptz not null default now()
);
create index if not exists nom_reserve_jusqu on nom_reserve (jusqu_au);

alter table nom_reserve enable row level security;
revoke all on nom_reserve from public, anon, authenticated;

/** Réserve un prénom, un nom de famille, ou les deux d'un coup.
 *  p = { prenom?, famille?, pour, compte?, jours?, motif? }
 *
 *  UN PRÉNOM DÉJÀ PORTÉ ne se réserve pas. UN NOM DE FAMILLE, SI : une
 *  famille s'agrandit, et c'est même là qu'on veut garder la place. */
create or replace function nom_reserver(p jsonb) returns jsonb as $$
declare
  v_prenom  text := regexp_replace(btrim(coalesce(p->>'prenom', '')), '\s+', ' ', 'g');
  v_famille text := regexp_replace(btrim(coalesce(p->>'famille', '')), '\s+', ' ', 'g');
  v_pour    text := btrim(coalesce(p->>'pour', ''));
  v_compte  integer := nullif(p->>'compte', '')::integer;
  v_jours   integer := coalesce(nullif(p->>'jours', '')::integer, 7);
  v_combien integer;
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  --  `cle_de_visage` (0139) range un nom écrit de deux façons sous la
  --  même clé : sans accents, sans majuscules, sans ponctuation.
  if cle_de_visage(v_prenom) = '' and cle_de_visage(v_famille) = '' then
    raise exception 'NOM_VIDE';
  end if;
  if length(v_prenom) > 60 or length(v_famille) > 60 then raise exception 'NOM_LONG'; end if;
  if v_pour = '' and v_compte is not null then
    select coalesce(j.pseudo, '') into v_pour from joueur j where j.forum_user_id = v_compte limit 1;
  end if;
  if coalesce(v_pour, '') = '' then raise exception 'POUR_QUI'; end if;
  if v_jours not between 1 and 365 then raise exception 'DUREE'; end if;
  if cle_de_visage(v_prenom) <> '' and exists (
       select 1 from joueur j where j.groupe is not null
          and j.forum_user_id is distinct from v_compte
          and cle_de_visage(split_part(btrim(j.pseudo), ' ', 1)) = cle_de_visage(v_prenom)) then
    raise exception 'PRENOM_PORTE';
  end if;

  with voulus (sorte, nom) as (
    values ('prenom', v_prenom), ('famille', v_famille)
  ), a_poser as (
    select v.sorte, v.nom from voulus v where cle_de_visage(v.nom) <> ''
  ), remplaces as (
    --  UNE RÉSERVATION PAR NOM : la refaire la remplace.
    delete from nom_reserve r using a_poser v
     where r.sorte = v.sorte and cle_de_visage(r.nom) = cle_de_visage(v.nom)
  )
  insert into nom_reserve (sorte, nom, pour, compte, motif, jusqu_au, par)
  select v.sorte, v.nom, v_pour, v_compte, left(btrim(coalesce(p->>'motif', '')), 200),
         now() + make_interval(days => v_jours), staff_moi()
    from a_poser v;
  get diagnostics v_combien = row_count;
  return jsonb_build_object('reserves', v_combien);
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Lève une réservation. p = { id } */
create or replace function nom_lever(p jsonb) returns boolean as $$
begin
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  delete from nom_reserve where id = (p->>'id')::bigint;
  return found;
end $$ language plpgsql security definer set search_path = public, pg_temp;

/** Les réservations en cours, pour les bottins et la fiche.
 *  OUVERTE À TOUS : ni compte, ni motif, ni qui l'a posée. */
create or replace function noms_reserves(p jsonb default '{}'::jsonb) returns jsonb as $$
begin
  perform p;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'sorte', r.sorte, 'nom', r.nom, 'pour', r.pour, 'jusquAu', r.jusqu_au)
      order by r.nom, r.sorte)
      from nom_reserve r where r.jusqu_au > now()), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

/** Ce que le staff voit : tout, motif compris. */
create or replace function noms_reserves_du_staff(p jsonb default '{}'::jsonb) returns jsonb as $$
begin
  perform p;
  if not est_staff() then raise exception 'PAS_STAFF'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id, 'sorte', r.sorte, 'nom', r.nom, 'pour', r.pour, 'compte', r.compte,
      'motif', r.motif, 'jusquAu', r.jusqu_au)
      order by r.jusqu_au, r.id)
      from nom_reserve r where r.jusqu_au > now()), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function nom_reserver(jsonb), nom_lever(jsonb), noms_reserves(jsonb),
  noms_reserves_du_staff(jsonb) from public;
grant execute on function noms_reserves(jsonb) to anon, authenticated, service_role;
grant execute on function nom_reserver(jsonb), nom_lever(jsonb), noms_reserves_du_staff(jsonb)
  to authenticated, service_role;
