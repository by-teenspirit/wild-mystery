begin;
select plan(11);

--  0202 · le staff change un membre de groupe.

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('20200000-0000-0000-0000-000000000001', 20201, 'Staffeuse', 'hardi', '20200000-0000-0000-0000-0000000000f1'),
  ('20200000-0000-0000-0000-000000000002', 20202, 'Ozias', 'doux', '20200000-0000-0000-0000-0000000000f2'),
  ('20200000-0000-0000-0000-000000000003', 20203, 'Pas encore', null, '20200000-0000-0000-0000-0000000000f3');
insert into staff (forum_user_id, pseudo) values (20201, 'Staffeuse') on conflict do nothing;

-- ── un membre ne change personne ────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"20200000-0000-0000-0000-0000000000f2"}', true);
set local role authenticated;
select throws_ok($$ select staff_changer_de_groupe('{"forumUserId":20202,"groupe":"brave"}') $$,
  'P0001', 'PAS_STAFF', 'SEUL LE STAFF CHANGE UN GROUPE, même le sien');
select throws_ok($$ select * from changement_de_groupe $$, '42501', NULL, 'L''HISTORIQUE NE SE LIT PAS EN DIRECT');
reset role;
set local role anon;
select throws_ok($$ select staff_changer_de_groupe('{"forumUserId":20202,"groupe":"brave"}') $$,
  '42501', NULL, 'SANS COMPTE, LA FONCTION N''EST PAS À PORTÉE');
reset role;

-- ── le staff ────────────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"20200000-0000-0000-0000-0000000000f1"}', true);
set local role authenticated;
select is(staff_changer_de_groupe('{"forumUserId":20202,"groupe":"brave"}'),
  '{"pseudo":"Ozias","avant":"doux","apres":"brave","change":true}'::jsonb,
  'LE STAFF CHANGE UN MEMBRE DE GROUPE, et dit d''où il vient');
select is(staff_changer_de_groupe('{"forumUserId":20202,"groupe":"brave"}')->>'change', 'false',
  'LE MÊME GROUPE NE CHANGE RIEN');
select throws_ok($$ select staff_changer_de_groupe('{"forumUserId":20202,"groupe":"timide"}') $$,
  'P0001', 'GROUPE_INCONNU', 'UN GROUPE QUI N''EXISTE PAS EST REFUSÉ');
select throws_ok($$ select staff_changer_de_groupe('{"forumUserId":20203,"groupe":"brave"}') $$,
  'P0001', 'PAS_VALIDE', 'UN COMPTE NON VALIDÉ N''A PAS DE GROUPE À CHANGER');
select throws_ok($$ select staff_changer_de_groupe('{"forumUserId":99999,"groupe":"brave"}') $$,
  'P0001', 'PAS_VALIDE', 'UN COMPTE INCONNU NON PLUS');
reset role;

select is((select groupe from joueur where forum_user_id = 20202), 'brave', 'LE GROUPE EST CHANGÉ DANS LA BASE');
select is((select count(*)::int from changement_de_groupe c
             join joueur j on j.id = c.joueur_id where j.forum_user_id = 20202), 1,
  'UN SEUL CHANGEMENT EST GARDÉ : le second ne changeait rien');
select is((select p.pseudo from changement_de_groupe c join joueur p on p.id = c.par
            join joueur j on j.id = c.joueur_id where j.forum_user_id = 20202), 'Staffeuse',
  'L''HISTORIQUE DIT QUI L''A FAIT');

select * from finish();
rollback;
