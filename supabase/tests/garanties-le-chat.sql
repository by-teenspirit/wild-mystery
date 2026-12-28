begin;
select plan(8);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('19100000-0000-0000-0000-000000000001', 19101, 'Eliott', 'hardi', '19100000-0000-0000-0000-0000000000f1'),
  ('19100000-0000-0000-0000-000000000002', 19102, 'Noor', 'hardi', '19100000-0000-0000-0000-0000000000f2'),
  ('19100000-0000-0000-0000-000000000003', 19103, 'Erin', 'hardi', '19100000-0000-0000-0000-0000000000f3');

select set_config('request.jwt.claims', '{"sub":"19100000-0000-0000-0000-0000000000f1"}', true);
set local role authenticated;

select ok(dire_a_l_atelier('{"joueurId":"19100000-0000-0000-0000-000000000001","salon":"general","texte":"Bonjour"}') ? 'id',
  'un message part au salon');
select is(dire_a_l_atelier('{"joueurId":"19100000-0000-0000-0000-000000000002","salon":"general","texte":"Usurpé"}')->>'erreur',
  'pas-de-personnage', 'ON NE PARLE PAS AU NOM D''UN AUTRE');
select throws_ok($$ select * from atelier_mot $$, '42501', null, 'LES MESSAGES NE SE LISENT QUE PAR l_atelier');
select ok(lancer_un_sprint('{"joueurId":"19100000-0000-0000-0000-000000000001","minutes":15}') ? 'id', 'un sprint se lance');
select is(lancer_un_sprint('{"joueurId":"19100000-0000-0000-0000-000000000001","minutes":15}')->>'erreur',
  'deja', 'UN SEUL SPRINT COMMUN À LA FOIS');
select is(finir_mon_sprint(jsonb_build_object('joueurId', '19100000-0000-0000-0000-000000000001',
  'sprintId', (select max(id) from (select (l_atelier('{"joueurId":"19100000-0000-0000-0000-000000000001"}')->'sprints'->0->>'id')::bigint id) x),
  'mots', 999))->>'erreur', 'pas-fini', 'ON NE DIT PAS SES MOTS AVANT LA FIN');

select set_config('request.jwt.claims', '{"sub":"19100000-0000-0000-0000-0000000000f3"}', true);
select is(jsonb_array_length(l_atelier('{"joueurId":"19100000-0000-0000-0000-000000000003"}')->'mots'), 2,
  'le salon est à tous les joueurs validés : le message et l''annonce du sprint');
select is(l_atelier(jsonb_build_object('joueurId', '19100000-0000-0000-0000-000000000003',
  'salon', 'a:19100000-0000-0000-0000-000000000001:19100000-0000-0000-0000-000000000002'))->>'salon',
  'general', 'UNE CONVERSATION À DEUX NE S''OUVRE PAS À UN TROISIÈME');

reset role;
select * from finish();
rollback;
