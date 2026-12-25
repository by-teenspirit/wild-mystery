-- ════════════════════════════════════════════════════════════════════
--  0166 · L'usage du carnet, en compteurs
-- ════════════════════════════════════════════════════════════════════
--
--  « il va me falloir des stats sur l'utilisation du carnet de bord […]
--  pour que je puisse corriger tout ce qui va pas à l'usage »
--  — Callista, 25 décembre 2026.
--
--  ── DES COMPTEURS, PAS DES VISITES ───────────────────────────────────
--
--  Le forum a une poignée de joueurs : une ligne par visite, même sans
--  nom, se lirait comme un journal de chacun. On ne garde donc QUE des
--  totaux par jour — « le 25, sur téléphone, ce bouton a servi 7 fois ».
--  Ni joueur, ni session, ni heure, ni adresse, ni texte tapé. Ce qui
--  n'est pas écrit ne peut pas fuiter, ni être demandé un jour.
--
--  ── L'ÉQUIPE EST À PART ──────────────────────────────────────────────
--
--  Celle qui construit le carnet l'ouvre dix fois plus que les autres.
--  Mélangées, ses visites diraient que tout va bien. `equipe` vient du
--  jeton, jamais de la page.
--
--  ── OUVERTE SANS JETON, ET BORNÉE ────────────────────────────────────
--
--  L'écran de liaison est justement celui où l'on se perd, et on n'y a
--  pas encore de jeton. La fonction accepte donc tout le monde, et se
--  défend par ses bornes : une liste fermée de mesures, des clefs sans
--  espace ni accent, des nombres plafonnés, un nombre de lignes par jour
--  plafonné. Quelqu'un de décidé peut gonfler un compteur ; il ne peut
--  rien lire, ni remplir la base.

create table if not exists usage_carnet (
  jour     date    not null,
  equipe   boolean not null default false,
  appareil text    not null check (appareil in ('telephone', 'tablette', 'ordinateur')),
  onglet   text    not null check (onglet ~ '^[a-z-]{1,20}$'),
  quoi     text    not null check (quoi in (
    'visite', 'ouvert', 'bref', 'temps', 'geste', 'sans-effet', 'grise',
    'refus', 'lent', 'erreur')),
  cle      text    not null check (cle ~ '^[A-Za-z0-9_.:@-]{1,80}$'),
  n        integer not null check (n > 0),
  --  Des secondes pour `temps`, des millisecondes pour `visite` et
  --  `lent`, zéro ailleurs.
  somme    bigint  not null default 0 check (somme >= 0),
  primary key (jour, equipe, appareil, onglet, quoi, cle)
);

alter table usage_carnet enable row level security;
revoke all on usage_carnet from anon, authenticated;

comment on table usage_carnet is
  'Des totaux par jour, sans personne derrière (0166). Fermée : on y '
  'entre par carnet_usage, on la lit par carnet_usage_lire.';

-- ─────────────────────────────────────────────────────────────────────
--  ÉCRIRE — p = { "appareil": "telephone", "entrees": [
--    { "onglet": "mon-sac", "quoi": "geste", "cle": "wm-…", "n": 2, "somme": 0 } ] }
-- ─────────────────────────────────────────────────────────────────────
create or replace function carnet_usage(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_jour     date    := (now() at time zone 'Europe/Paris')::date;
  v_equipe   boolean := coalesce(est_staff(), false);
  v_appareil text    := p->>'appareil';
  v_plein    boolean;
  v_garde    integer;
begin
  if v_appareil is null or v_appareil not in ('telephone', 'tablette', 'ordinateur')
     or jsonb_typeof(p->'entrees') is distinct from 'array' then
    raise exception 'USAGE_ILLISIBLE';
  end if;

  --  SIX MOIS, ET ÇA S'EFFACE : assez pour comparer deux versions.
  delete from usage_carnet where jour < v_jour - 183;

  --  AU-DELÀ DE 3000 LIGNES DANS LA JOURNÉE, on n'en crée plus ; celles
  --  qui existent continuent de compter.
  select count(*) >= 3000 into v_plein from usage_carnet where jour = v_jour;

  with recues as (
    select e->>'onglet' as onglet, e->>'quoi' as quoi, e->>'cle' as cle,
           least(greatest(case when jsonb_typeof(e->'n') = 'number'
             then (e->>'n')::numeric else 0 end, 0), 500)::integer as n,
           least(greatest(case when jsonb_typeof(e->'somme') = 'number'
             then (e->>'somme')::numeric else 0 end, 0), 3600000)::bigint as somme
      from jsonb_array_elements(p->'entrees') with ordinality t(e, rang)
     where rang <= 100 and jsonb_typeof(e) = 'object'
  ), propres as (
    select onglet, quoi, cle, sum(n)::integer as n, sum(somme)::bigint as somme
      from recues
     where n > 0
       and onglet ~ '^[a-z-]{1,20}$'
       and quoi in ('visite', 'ouvert', 'bref', 'temps', 'geste', 'sans-effet',
                    'grise', 'refus', 'lent', 'erreur')
       and cle ~ '^[A-Za-z0-9_.:@-]{1,80}$'
     group by onglet, quoi, cle
  ), ecrites as (
    insert into usage_carnet as u (jour, equipe, appareil, onglet, quoi, cle, n, somme)
    select v_jour, v_equipe, v_appareil, x.onglet, x.quoi, x.cle, x.n, x.somme
      from propres x
     where not v_plein or exists (
       select 1 from usage_carnet d
        where d.jour = v_jour and d.equipe = v_equipe and d.appareil = v_appareil
          and d.onglet = x.onglet and d.quoi = x.quoi and d.cle = x.cle)
     order by x.onglet, x.quoi, x.cle
    on conflict (jour, equipe, appareil, onglet, quoi, cle)
    do update set n = least(u.n::bigint + excluded.n, 2000000000)::integer,
                  somme = u.somme + excluded.somme
    returning 1
  )
  select count(*) into v_garde from ecrites;

  return jsonb_build_object('gardees', v_garde);
end $$ language plpgsql volatile security definer set search_path = public, pg_temp;

revoke all on function carnet_usage(jsonb) from public;
grant execute on function carnet_usage(jsonb) to anon, authenticated, service_role;

comment on function carnet_usage(jsonb) is
  'Ajoute aux compteurs du jour ce qu''une page du carnet a compté. '
  'Ne rend et ne garde rien sur qui que ce soit (0166).';

-- ─────────────────────────────────────────────────────────────────────
--  LIRE — réservé au staff. p = { "jours": 30, "equipe": false }
-- ─────────────────────────────────────────────────────────────────────
create or replace function carnet_usage_lire(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_jours  integer := case when p->>'jours' ~ '^[0-9]{1,3}$'
                        then least(greatest((p->>'jours')::integer, 1), 183) else 30 end;
  v_equipe boolean := coalesce(p->>'equipe' = 'true', false);
  v_fin    date    := (now() at time zone 'Europe/Paris')::date;
begin
  if not coalesce(est_staff(), false) then
    raise exception 'PAS_STAFF';
  end if;

  return jsonb_build_object(
    'jours', v_jours,
    'premier', (select min(jour) from usage_carnet where equipe = v_equipe),
    'parJour', coalesce((
      select jsonb_agg(jsonb_build_object('jour', x.jour, 'visites', x.n) order by x.jour)
        from (select jour, sum(n)::integer as n from usage_carnet
               where equipe = v_equipe and quoi = 'visite' and jour > v_fin - v_jours
               group by jour) x), '[]'::jsonb),
    'lignes', coalesce((
      select jsonb_agg(jsonb_build_object(
               'onglet', x.onglet, 'quoi', x.quoi, 'cle', x.cle,
               'appareil', x.appareil, 'n', x.n, 'somme', x.somme)
             order by x.quoi, x.n desc, x.onglet, x.cle, x.appareil)
        from (select onglet, quoi, cle, appareil, sum(n)::bigint as n, sum(somme)::bigint as somme
                from usage_carnet
               where equipe = v_equipe and jour > v_fin - v_jours
               group by onglet, quoi, cle, appareil) x), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function carnet_usage_lire(jsonb) from public, anon;
grant execute on function carnet_usage_lire(jsonb) to authenticated, service_role;

comment on function carnet_usage_lire(jsonb) is
  'Les compteurs d''usage du carnet sur les derniers jours, pour le staff (0166).';
