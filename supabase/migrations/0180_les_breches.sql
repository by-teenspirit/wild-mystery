-- ════════════════════════════════════════════════════════════════════
--  0180_les_breches.sql — LES BRÈCHES INTERDIMENSIONNELLES (pour la V2)
--
--  « on mettra en place les brèches pour la V2 : tu peux donc les coder
--  mais sans les rendre visibles/accessibles » — 27 décembre 2026.
--
--  ── L'INTERRUPTEUR N'EST PAS ICI ────────────────────────────────────
--
--  Il est dans `data/breches.json`, sous `actives`. Tant qu'il vaut
--  `false`, la relève n'appelle rien d'ici, et le forum ne demande rien :
--  ces tables restent vides. UN SEUL ENDROIT à changer le jour venu.
--
--  ── LA RÈGLE ────────────────────────────────────────────────────────
--
--  · un dimanche sur deux, dans une zone facile tirée au sort ;
--  · une région à tour de rôle : Alola, Galar, Hisui ;
--  · sept jours, trois entrées par personnage ;
--  · ON COMPTE LE MOMENT OÙ L'ON ENTRE, pas celui où l'on attrape. Une
--    fois le Pokémon apparu, le combat est un combat comme les autres :
--    la brèche peut se refermer, la capture reste valable.
-- ════════════════════════════════════════════════════════════════════

create table if not exists breche (
  id         bigint generated always as identity primary key,
  region     text        not null check (region in ('alola', 'galar', 'hisui')),
  zone_id    integer     not null check (zone_id > 0),
  ouverte_le timestamptz not null default now(),
  ferme_le   timestamptz not null,
  --  Le pseudo du staff qui l'a ouverte, nul quand c'est la relève.
  par        text,
  check (ferme_le >= ouverte_le)
);

--  UNE ENTRÉE PAR MESSAGE : relire un message n'en consomme pas deux.
create table if not exists breche_entree (
  message_id bigint  primary key check (message_id > 0),
  breche_id  bigint  not null references breche(id) on delete cascade,
  joueur_id  uuid    not null references joueur(id) on delete cascade,
  sujet_id   integer not null check (sujet_id > 0),
  entre_le   timestamptz not null default now()
);
create index if not exists breche_entree_du_joueur on breche_entree (breche_id, joueur_id);

alter table breche enable row level security;
alter table breche_entree enable row level security;
revoke all on breche, breche_entree from public, anon, authenticated;

create or replace function region_apres(p_region text) returns text as $$
  select case p_region when 'alola' then 'galar' when 'galar' then 'hisui' else 'alola' end;
$$ language sql immutable set search_path = public, extensions;
revoke all on function region_apres(text) from public, anon, authenticated;

-- ── la relève : ouvrir quand c'est l'heure ──────────────────────────
--
--  p = { "zones": [9, 34, …], "jours": 7, "intervalle": 14 }
--
--  LES ZONES VIENNENT DE LA RELÈVE : la base ne sait pas lesquelles sont
--  faciles, c'est `data/zones.json` qui le dit.
create or replace function tenir_les_breches(p jsonb) returns jsonb as $$
declare
  v_ici      timestamp := now() at time zone 'Europe/Paris';
  v_jours    integer   := (p->>'jours')::integer;
  v_derniere breche%rowtype;
  v_zones    integer[];
  v_zone     integer;
  v_neuve    breche%rowtype;
begin
  if coalesce(v_jours, 0) < 1 then raise exception 'DUREE_INVALIDE'; end if;
  --  DEUX RELÈVES EN MÊME TEMPS N'EN OUVRENT PAS DEUX.
  perform pg_advisory_xact_lock(hashtext('tenir_les_breches'));

  select * into v_derniere from breche order by ouverte_le desc, id desc limit 1;
  if v_derniere.id is not null and v_derniere.ferme_le > now() then
    return jsonb_build_object('ouverte', false, 'raison', 'DEJA_OUVERTE');
  end if;
  if extract(isodow from v_ici) <> 7 or (
       v_derniere.id is not null
       and v_ici::date - (v_derniere.ouverte_le at time zone 'Europe/Paris')::date
           < (p->>'intervalle')::integer) then
    return jsonb_build_object('ouverte', false, 'raison', 'PAS_AUJOURDHUI');
  end if;

  select array_agg(z::integer) into v_zones
    from jsonb_array_elements_text(coalesce(p->'zones', '[]'::jsonb)) z;
  --  PAS DEUX FOIS DE SUITE AU MÊME ENDROIT, s'il y a le choix.
  select z into v_zone from unnest(v_zones) z
   order by (z is not distinct from v_derniere.zone_id), random() limit 1;
  if v_zone is null then raise exception 'AUCUNE_ZONE'; end if;

  insert into breche (region, zone_id, ferme_le)
    values (region_apres(v_derniere.region), v_zone, now() + make_interval(days => v_jours))
    returning * into v_neuve;
  return jsonb_build_object('ouverte', true, 'region', v_neuve.region, 'zoneId', v_neuve.zone_id);
end $$ language plpgsql security definer set search_path = public, extensions;
revoke all on function tenir_les_breches(jsonb) from public, anon, authenticated;
grant execute on function tenir_les_breches(jsonb) to service_role;

-- ── entrer ──────────────────────────────────────────────────────────
--
--  p = { "messageId", "sujetId", "joueurId", "zoneId", "entrees": 3 }
--
--  LA DEMI-HEURE DE GRÂCE : la relève passe toutes les cinq minutes, et
--  un message posté à 23 h 58 se lit après minuit. « C'est l'heure de ton
--  message qui fait foi » — la base ne connaît que l'heure de lecture.
create or replace function entrer_dans_la_breche(p jsonb) returns jsonb as $$
declare
  v_message bigint  := (p->>'messageId')::bigint;
  v_joueur  uuid    := (p->>'joueurId')::uuid;
  v_sujet   integer := (p->>'sujetId')::integer;
  v_b       breche%rowtype;
  v_deja    integer;
begin
  select b.* into v_b from breche_entree e join breche b on b.id = e.breche_id
   where e.message_id = v_message;
  if v_b.id is not null then
    return jsonb_build_object('entre', true, 'region', v_b.region, 'deja', true);
  end if;

  perform 1 from joueur where id = v_joueur for update;
  select * into v_b from breche
   where zone_id = (p->>'zoneId')::integer and ouverte_le <= now()
     and ferme_le > now() - interval '30 minutes'
   order by ouverte_le desc, id desc limit 1;
  if v_b.id is null then
    return jsonb_build_object('entre', false, 'raison', 'PAS_DE_BRECHE');
  end if;
  --  AVANT DE COMPTER : un combat en cours ne coûte pas une entrée.
  if exists (select 1 from combat c
              where c.sujet_id = v_sujet and c.etat = 'ouvert'
                and v_joueur in (c.joueur_id, c.adverse_joueur_id)) then
    return jsonb_build_object('entre', false, 'raison', 'COMBAT_EN_COURS');
  end if;
  select count(*) into v_deja from breche_entree
   where breche_id = v_b.id and joueur_id = v_joueur;
  if v_deja >= (p->>'entrees')::integer then
    return jsonb_build_object('entre', false, 'raison', 'PLUS_D_ENTREE');
  end if;
  insert into breche_entree (message_id, breche_id, joueur_id, sujet_id)
    values (v_message, v_b.id, v_joueur, v_sujet);
  return jsonb_build_object('entre', true, 'region', v_b.region, 'deja', false);
end $$ language plpgsql security definer set search_path = public, extensions;
revoke all on function entrer_dans_la_breche(jsonb) from public, anon, authenticated;
grant execute on function entrer_dans_la_breche(jsonb) to service_role;

-- ── ce que le forum montre ──────────────────────────────────────────
--
--  p = { "forumUserId": 7 } ou {}. `null` quand rien n'est ouvert.
--  `prises` et `attrapees` ne viennent qu'à celui qui a sa session.
create or replace function breche_ouverte(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_b   breche%rowtype;
  v_moi uuid;
begin
  select * into v_b from breche where ferme_le > now() and ouverte_le <= now()
   order by ouverte_le desc, id desc limit 1;
  if v_b.id is null then return null; end if;
  if auth_courant() is not null then v_moi := coin_de_qui(p); end if;
  return jsonb_build_object(
    'region', v_b.region, 'zoneId', v_b.zone_id,
    'ouverteLe', v_b.ouverte_le, 'fermeLe', v_b.ferme_le)
    || case when v_moi is null then '{}'::jsonb else jsonb_build_object(
      'prises', (select count(*) from breche_entree e
                  where e.breche_id = v_b.id and e.joueur_id = v_moi),
      'attrapees', coalesce((
        select jsonb_agg(d.espece_id order by d.espece_id) from pokedex d
         where d.joueur_id = v_moi and d.attrape_le is not null
           and region_de_la_forme(d.espece_id) = v_b.region), '[]'::jsonb)) end;
end $$ language plpgsql stable security definer set search_path = public, extensions;
revoke all on function breche_ouverte(jsonb) from public;
grant execute on function breche_ouverte(jsonb) to anon, authenticated, service_role;

-- ── le staff ────────────────────────────────────────────────────────

create or replace function breches_du_staff(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_b        breche%rowtype;
  v_ici      date := (now() at time zone 'Europe/Paris')::date;
  v_pas_tot  date;
begin
  if staff_de_la_session() is null then raise exception 'PAS_STAFF'; end if;
  select * into v_b from breche order by ouverte_le desc, id desc limit 1;
  v_pas_tot := greatest(v_ici, coalesce(
    (v_b.ouverte_le at time zone 'Europe/Paris')::date
      + coalesce((p->>'intervalle')::integer, 14), v_ici));
  return jsonb_build_object(
    'ouverte', case when v_b.id is null or v_b.ferme_le <= now() then null
      else jsonb_build_object(
        'region', v_b.region, 'zoneId', v_b.zone_id, 'fermeLe', v_b.ferme_le,
        'entrees', (select count(*) from breche_entree where breche_id = v_b.id),
        'joueurs', (select count(distinct joueur_id) from breche_entree where breche_id = v_b.id),
        'captures', (select count(*) from breche_entree e
                       join combat c on c.message_id = e.message_id
                      where e.breche_id = v_b.id and c.etat = 'capture')) end,
    'prochaine', jsonb_build_object(
      'region', region_apres(v_b.region),
      --  Le premier dimanche à partir du jour où c'est permis.
      'le', v_pas_tot + (7 - extract(isodow from v_pas_tot)::integer)));
end $$ language plpgsql stable security definer set search_path = public, extensions;

--  p = { "region": "alola", "zoneId": 33, "jours": 7 }
create or replace function ouvrir_une_breche(p jsonb) returns jsonb as $$
declare
  v_par   text    := staff_de_la_session();
  v_jours integer := (p->>'jours')::integer;
begin
  if v_par is null then raise exception 'PAS_STAFF'; end if;
  if coalesce(v_jours, 0) not between 1 and 30 then raise exception 'DUREE_INVALIDE'; end if;
  if coalesce(p->>'region', '') not in ('alola', 'galar', 'hisui') then
    raise exception 'REGION_INCONNUE';
  end if;
  if coalesce((p->>'zoneId')::integer, 0) < 1 then raise exception 'ZONE_INCONNUE'; end if;
  perform pg_advisory_xact_lock(hashtext('tenir_les_breches'));
  if exists (select 1 from breche where ferme_le > now()) then
    raise exception 'BRECHE_DEJA_OUVERTE';
  end if;
  insert into breche (region, zone_id, ferme_le, par)
    values (p->>'region', (p->>'zoneId')::integer,
            now() + make_interval(days => v_jours), v_par);
  return breches_du_staff(p);
end $$ language plpgsql security definer set search_path = public, extensions;

--  ELLE SE FERME, ELLE NE S'EFFACE PAS : les entrées faites restent, et
--  les combats commencés se finissent.
create or replace function fermer_la_breche(p jsonb default '{}'::jsonb) returns jsonb as $$
begin
  if staff_de_la_session() is null then raise exception 'PAS_STAFF'; end if;
  update breche set ferme_le = greatest(ouverte_le, now()) where ferme_le > now();
  return breches_du_staff(p);
end $$ language plpgsql security definer set search_path = public, extensions;

revoke all on function breches_du_staff(jsonb), ouvrir_une_breche(jsonb), fermer_la_breche(jsonb)
  from public, anon;
grant execute on function breches_du_staff(jsonb), ouvrir_une_breche(jsonb), fermer_la_breche(jsonb)
  to authenticated, service_role;
