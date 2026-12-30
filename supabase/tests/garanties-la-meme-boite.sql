begin;
select plan(6);

--  0207 · la même boîte reprend ses personnages.

insert into joueur (id, forum_user_id, pseudo, groupe, courriel, auth_id) values
  ('20700000-0000-0000-0000-000000000001', 20701, 'Erin', 'doux', 'lys+erin@exemple.fr',
   '20700000-0000-0000-0000-0000000000e1'),
  ('20700000-0000-0000-0000-000000000002', 20702, 'Zed', 'brave', 'lys+zed@exemple.fr', null),
  ('20700000-0000-0000-0000-000000000003', 20703, 'Pas à elle', 'malin', 'autre@exemple.fr',
   '20700000-0000-0000-0000-0000000000f9');

--  LA CONNEXION DE ZED, alors qu'Erin est tenue par celle d'Erin.
set local request.jwt.claims =
  '{"sub":"20700000-0000-0000-0000-0000000000a1","email":"lys+zed@exemple.fr"}';

select is((lier_mon_personnage()->>'lies')::int, 2,
  'UNE CONNEXION DE LA MÊME BOÎTE REPREND AUSSI CE QU''UNE AUTRE TENAIT');
select is((select count(*)::int from mes_joueurs()), 2, 'et la session porte Erin et Zed');
select is((select auth_id::text from joueur where forum_user_id = 20703),
  '20700000-0000-0000-0000-0000000000f9', 'UNE AUTRE BOÎTE NE PERD RIEN');

--  LA CONNEXION D'ERIN REVIENT : elle la reprend, sans erreur.
set local request.jwt.claims =
  '{"sub":"20700000-0000-0000-0000-0000000000e1","email":"lys+erin@exemple.fr"}';
select is((lier_mon_personnage()->>'lies')::int, 2, 'LA PRÉCÉDENTE LA REPREND QUAND ELLE REVIENT');
select is(
  carnet_de_la_session('{"forumUserId":20701}'::jsonb) -> 'dresseur' ->> 'pseudo', 'Erin',
  'et son carnet s''ouvre');

--  UNE AUTRE BOÎTE NE PREND RIEN, même liée à rien.
set local request.jwt.claims =
  '{"sub":"20700000-0000-0000-0000-0000000000b1","email":"lys@ailleurs.fr"}';
select is((lier_mon_personnage()->>'lies')::int, 0, 'LA MÊME PARTIE LOCALE AILLEURS NE PREND RIEN');

select * from finish();
rollback;
