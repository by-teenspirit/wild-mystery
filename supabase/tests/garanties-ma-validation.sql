begin;
select plan(7);

--  0206 · où en est ma validation.

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('20500000-0000-0000-0000-000000000001', 20501, 'Validée', 'doux', '20500000-0000-0000-0000-0000000000f1');
insert into presentation_suivie (sujet_id, forum_user_id, personnage, validee) values
  (205001, 20502, 'Nozomi Stark', false),
  (205002, 20503, 'Ancienne', true);

select set_config('request.jwt.claims', '{"sub":"20500000-0000-0000-0000-0000000000f1"}', true);
set local role authenticated;
select is(ma_validation('{"forumUserId":20501}'), 'validee', 'UN JOUEUR AVEC UN GROUPE EST VALIDÉ');
select is(ma_validation('{"forumUserId":20502}'), 'en-attente', 'UNE PRÉSENTATION NON VALIDÉE EST EN ATTENTE');
select is(ma_validation('{"forumUserId":20503}'), 'validee', 'UNE PRÉSENTATION RANGÉE CHEZ LES VALIDÉES COMPTE AUSSI');
select is(ma_validation('{"forumUserId":20599}'), 'sans-presentation', 'SANS PRÉSENTATION, ON LE DIT');
select is(ma_validation('{}'), 'sans-presentation', 'SANS NUMÉRO, RIEN NE CASSE');
reset role;

set local role anon;
select throws_ok($$ select ma_validation('{"forumUserId":20502}') $$, '42501', NULL,
  'SANS SESSION, LA FONCTION N''EST PAS À PORTÉE');
reset role;

select is((select count(*)::int from presentation_suivie where forum_user_id = 20502), 1,
  'LA LECTURE NE TOUCHE À RIEN');

select * from finish();
rollback;
