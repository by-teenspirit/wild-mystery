-- ════════════════════════════════════════════════════════════════════
--  garanties-avantages.sql — la 0183
-- ════════════════════════════════════════════════════════════════════
begin;
select plan(13);

insert into joueur (id, forum_user_id, pseudo, groupe) values
  ('dddd0183-0000-0000-0000-000000000001', 918201, 'Ana', 'hardi'),
  ('dddd0183-0000-0000-0000-000000000002', 918202, 'Bo', 'doux'),
  ('dddd0183-0000-0000-0000-000000000003', 918203, 'Pas validé', null),
  ('dddd0183-0000-0000-0000-000000000004', 918204, 'Maître du Jeu', 'doux');

create function pg_temp.q(m bigint, n text, s integer default 7001) returns jsonb as $$
  select jsonb_build_object('sujetId', s, 'messageId', m, 'nature', n,
    'joueurId', 'dddd0183-0000-0000-0000-000000000001');
$$ language sql;

select is(nature_du_joueur('{"joueurId":"dddd0183-0000-0000-0000-000000000001"}') ->> 'nature',
  'hardi', 'le groupe se lit');
select is(nature_du_joueur('{"joueurId":"dddd0183-0000-0000-0000-000000000003"}') -> 'nature',
  'null'::jsonb, 'pas validé : pas de groupe');

select is(avantage_disponible(pg_temp.q(1, 'hardi')) ->> 'disponible', 'true', 'neuf');
select is(noter_un_avantage(pg_temp.q(1, 'hardi') || '{"detail":{"trouve":true}}') ->> 'note',
  'true', 'la relance est notée');
select is(avantage_disponible(pg_temp.q(1, 'hardi')) ->> 'disponible', 'true',
  'le même message relu la retrouve');
select is(avantage_disponible(pg_temp.q(2, 'hardi')) ->> 'disponible', 'false',
  'une seule fois par sujet');
select is(noter_un_avantage(pg_temp.q(2, 'hardi')) ->> 'note', 'false',
  'et la base le tient elle-même');
select is(avantage_disponible(pg_temp.q(3, 'hardi', 7002)) ->> 'disponible', 'true',
  'un autre sujet a la sienne');
select is(avantages_du_message('{"messageId":1}'),
  '[{"nature":"hardi","detail":{"trouve":true}}]'::jsonb, 'le badge se relit');
select is(noter_un_avantage(pg_temp.q(4, 'serieux')) ->> 'note', 'true', 'Sérieux : à chaque fois');
select is(noter_un_avantage(pg_temp.q(5, 'serieux')) ->> 'note', 'true', 'et encore');

--  CEUX QUI N'ONT FAIT QU'ÉCRIRE COMPTENT.
insert into rp_participant (sujet_id, forum_user_id, pseudo) values
  (7001, 918201, 'Ana'), (7001, 918202, 'Bo'), (7001, 918204, 'Maître du Jeu');
select is((select jsonb_agg(x ->> 'nature' order by x ->> 'nature')
             from jsonb_array_elements(natures_du_sujet('{"sujetId":7001}')) x),
  '["doux", "hardi"]'::jsonb, 'les présents et leur groupe');

select ok(not has_function_privilege('authenticated', 'noter_un_avantage(jsonb)', 'execute')
      and not has_table_privilege('authenticated', 'avantage_joue', 'select'),
  'un joueur ne se donne pas d''avantage');

select * from finish();
rollback;
