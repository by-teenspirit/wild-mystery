-- ════════════════════════════════════════════════════════════════════
--  0187 · Les stats d'écriture
--
--  « On aime bien quand ça donne le nombre de mots qu'on a écrit. On
--  aime bien se donner des objectifs d'écriture aussi. Et avoir des
--  stats. » — 27 décembre.
--
--  LE JOURNAL EXISTE DEPUIS LA 0092 (`ecriture` : une ligne par envoi
--  depuis le carnet). Il manquait trois choses :
--
--  · un objectif de RÉPONSES par semaine, à côté des objectifs de mots :
--    la portée `reponses_semaine` dans `objectif_de_mots`, dont la
--    colonne `mots` compte alors des réponses ;
--
--  · les sprints finis (`sprint_fait`) : la durée, les mots écrits
--    pendant. C'est le carnet qui l'écrit quand un sprint se termine ;
--    un sprint arrêté avant la fin ne compte pas ;
--
--  · une lecture d'un coup (`mes_stats_d_ecriture`) : les trente
--    derniers jours, les douze derniers mois, la série, et ce qui s'est
--    écrit depuis l'arrivée. Les jours sont ceux de Paris.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · l'objectif de réponses ───────────────────────────────────────

alter table objectif_de_mots drop constraint if exists objectif_de_mots_portee_check;
alter table objectif_de_mots
  add constraint objectif_de_mots_portee_check
  check (portee in ('rp', 'jour', 'semaine', 'mois', 'reponses_semaine'));

comment on column objectif_de_mots.mots is
  'Le nombre visé : des mots, ou des réponses pour la portée '
  '`reponses_semaine` (0187).';

-- ── 2 · les sprints finis ───────────────────────────────────────────

create table if not exists sprint_fait (
  id        bigint generated always as identity primary key,
  joueur_id uuid        not null references joueur(id) on delete cascade,
  fini_le   timestamptz not null default now(),
  minutes   integer     not null check (minutes between 1 and 240),
  mots      integer     not null check (mots between 0 and 100000)
);

create index if not exists sprint_fait_par_joueur on sprint_fait (joueur_id, fini_le desc);

alter table sprint_fait enable row level security;

drop policy if exists sprint_fait_lecture on sprint_fait;
create policy sprint_fait_lecture on sprint_fait for select to authenticated
  using (joueur_id in (select mes_joueurs()));
drop policy if exists sprint_fait_ecriture on sprint_fait;
create policy sprint_fait_ecriture on sprint_fait for insert to authenticated
  with check (joueur_id in (select mes_joueurs()));

revoke all on sprint_fait from anon;
revoke all on sprint_fait from authenticated;
grant select on sprint_fait to authenticated;
--  LA DATE N'EST PAS ENVOYÉE, comme pour `ecriture` (0092) : la colonne
--  a son défaut, et un sprint ne se date pas à la main.
grant insert (joueur_id, minutes, mots) on sprint_fait to authenticated;

comment on table sprint_fait is
  'Les sprints d''écriture menés jusqu''au bout depuis le carnet : leur '
  'durée et les mots écrits pendant (0187). Un sprint arrêté avant la fin '
  'n''est pas écrit.';

-- ── 3 · la lecture d'un coup ────────────────────────────────────────

create or replace function mes_stats_d_ecriture(p jsonb default '{}'::jsonb)
returns jsonb as $$
declare
  v_moi uuid[] := array(select mes_joueurs());
  v_zone text := 'Europe/Paris';
  v_aujourdhui date := (now() at time zone v_zone)::date;
  v_serie integer := 0;
  v_jour date;
begin
  if array_length(v_moi, 1) is null then
    return jsonb_build_object('jours', '[]'::jsonb, 'mois', '[]'::jsonb, 'serie', 0,
      'total', jsonb_build_object('mots', 0, 'envois', 0, 'sprints', 0));
  end if;

  --  LA SÉRIE : les jours d'affilée où quelque chose est parti, jusqu'à
  --  aujourd'hui — ou jusqu'à hier, si l'on n'a pas encore écrit
  --  aujourd'hui : la journée n'est pas finie, la série non plus.
  v_jour := v_aujourdhui;
  if not exists (select 1 from ecriture e where e.joueur_id = any(v_moi)
                   and (e.le at time zone v_zone)::date = v_jour) then
    v_jour := v_jour - 1;
  end if;
  while exists (select 1 from ecriture e where e.joueur_id = any(v_moi)
                  and (e.le at time zone v_zone)::date = v_jour) loop
    v_serie := v_serie + 1;
    v_jour := v_jour - 1;
    exit when v_serie >= 3660;
  end loop;

  return jsonb_build_object(
    'aujourdhui', v_aujourdhui,
    'jours', (
      select coalesce(jsonb_agg(jsonb_build_object('jour', j.jour, 'mots', coalesce(s.mots, 0),
                                                   'envois', coalesce(s.envois, 0))
                                order by j.jour), '[]'::jsonb)
        from generate_series(v_aujourdhui - 29, v_aujourdhui, interval '1 day') as g(d)
        cross join lateral (select g.d::date as jour) j
        left join (
          select (e.le at time zone v_zone)::date as jour, sum(e.mots)::int as mots,
                 count(*)::int as envois
            from ecriture e
           where e.joueur_id = any(v_moi)
             and e.le >= (v_aujourdhui - 30)::timestamp at time zone v_zone
           group by 1
        ) s on s.jour = j.jour
    ),
    'mois', (
      select coalesce(jsonb_agg(jsonb_build_object('mois', to_char(m.debut, 'YYYY-MM'),
                                                   'mots', coalesce(s.mots, 0))
                                order by m.debut), '[]'::jsonb)
        from generate_series(date_trunc('month', v_aujourdhui) - interval '11 months',
                             date_trunc('month', v_aujourdhui), interval '1 month') as m(debut)
        left join (
          select date_trunc('month', e.le at time zone v_zone) as debut, sum(e.mots)::int as mots
            from ecriture e
           where e.joueur_id = any(v_moi)
           group by 1
        ) s on s.debut = m.debut
    ),
    'serie', v_serie,
    'semaine', (
      select coalesce(jsonb_agg(((now() at time zone v_zone)::date - x.n) order by x.n desc)
               filter (where exists (select 1 from ecriture e where e.joueur_id = any(v_moi)
                                       and (e.le at time zone v_zone)::date
                                         = (now() at time zone v_zone)::date - x.n)), '[]'::jsonb)
        from generate_series(0, 6) as x(n)
    ),
    'total', (
      select jsonb_build_object(
        'mots', coalesce(sum(e.mots), 0)::int,
        'envois', count(*)::int,
        'depuis', min(e.le),
        'sprints', (select count(*)::int from sprint_fait s where s.joueur_id = any(v_moi)),
        'meilleur', (select jsonb_build_object('mots', s.mots, 'minutes', s.minutes)
                       from sprint_fait s where s.joueur_id = any(v_moi)
                      order by s.mots desc, s.fini_le desc limit 1)
      )
        from ecriture e where e.joueur_id = any(v_moi)
    )
  );
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

revoke all on function mes_stats_d_ecriture(jsonb) from public;
revoke all on function mes_stats_d_ecriture(jsonb) from anon;
grant execute on function mes_stats_d_ecriture(jsonb) to authenticated;

comment on function mes_stats_d_ecriture(jsonb) is
  'Les stats d''écriture du joueur connecté (0187) : trente jours, douze '
  'mois, la série, les sept derniers jours écrits, et le total depuis '
  'l''arrivée (mots, envois, sprints, meilleur sprint).';
