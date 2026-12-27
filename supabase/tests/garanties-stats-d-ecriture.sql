begin;
select plan(6);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('18700000-0000-0000-0000-000000000001', 18701, 'Eliott', 'hardi', '18700000-0000-0000-0000-0000000000f1'),
  ('18700000-0000-0000-0000-000000000002', 18702, 'Noor', 'hardi', '18700000-0000-0000-0000-0000000000f2');
insert into ecriture (joueur_id, le, mots, sujet_id) values
  ('18700000-0000-0000-0000-000000000001', now(), 300, 1),
  ('18700000-0000-0000-0000-000000000001', now() - interval '1 day', 200, 1),
  ('18700000-0000-0000-0000-000000000001', now() - interval '3 day', 100, 2),
  ('18700000-0000-0000-0000-000000000002', now(), 999, 9);
insert into sprint_fait (joueur_id, minutes, mots) values
  ('18700000-0000-0000-0000-000000000001', 30, 420),
  ('18700000-0000-0000-0000-000000000001', 15, 200);

select set_config('request.jwt.claims', '{"sub":"18700000-0000-0000-0000-0000000000f1"}', true);
set local role authenticated;

select is((mes_stats_d_ecriture()->>'serie')::int, 2, 'LA SÉRIE S''ARRÊTE AU JOUR SANS ENVOI');
select is((mes_stats_d_ecriture()->'total'->>'mots')::int, 600, 'ON NE COMPTE QUE SES PROPRES MOTS');
select is(mes_stats_d_ecriture()->'total'->'meilleur'->>'mots', '420', 'le meilleur sprint');
select is(jsonb_array_length(mes_stats_d_ecriture()->'jours'), 30, 'trente jours, écrits ou non');
select throws_ok($$ insert into sprint_fait (joueur_id, minutes, mots, fini_le)
  values ('18700000-0000-0000-0000-000000000001', 10, 1, now() - interval '1 year') $$, '42501', null,
  'UN SPRINT NE SE DATE PAS À LA MAIN');
select lives_ok($$ insert into objectif_de_mots (joueur_id, portee, mots)
  values ('18700000-0000-0000-0000-000000000001', 'reponses_semaine', 3) $$,
  'l''objectif de réponses par semaine existe');

reset role;
select * from finish();
rollback;
