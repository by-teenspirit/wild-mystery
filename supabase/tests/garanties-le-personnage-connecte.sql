--  0208 : plusieurs personnages, une seule connexion, et c'est celui du
--  forum qui répond.
begin;
select plan(11);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('c0000000-0000-0000-0000-000000000005', 900005, 'Erin Essai', 'doux',
   'c0000000-0000-0000-0000-00000000000a'),
  ('c0000000-0000-0000-0000-000000000008', 900008, 'Ozias Essai', 'malin',
   'c0000000-0000-0000-0000-00000000000a'),
  ('c0000000-0000-0000-0000-000000000009', 900009, 'Une Autre', 'malin',
   'c0000000-0000-0000-0000-00000000000b');

set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-00000000000a"}';

select is(joueur_courant(), 'c0000000-0000-0000-0000-000000000005'::uuid,
  'sans en-tête : toujours le plus ancien');
set local request.headers = '{"x-wm-membre":"900008"}';
select is(joueur_courant(), 'c0000000-0000-0000-0000-000000000008'::uuid,
  'LE PERSONNAGE CONNECTÉ AU FORUM');
set local request.headers = '{"x-wm-membre":"900009"}';
select is(joueur_courant(), null, 'le personnage d''une autre ne s''ouvre pas');
set local request.headers = '{"x-wm-membre":"8 or 1=1"}';
select is(joueur_courant(), 'c0000000-0000-0000-0000-000000000005'::uuid,
  'un en-tête illisible ne compte pas');
set local request.headers = '';
select lives_ok($$ select joueur_courant() $$, 'un en-tête vide ne lève pas');
set local request.headers = '{"x-wm-membre":"900008"}';
set local request.jwt.claims = '';
select is(joueur_courant(), null, 'sans jeton, l''en-tête n''ouvre rien');

--  LES TABLES : la fiche de Zed ne montre pas les champs d'Oz.
insert into fiche_champ (joueur_id, champ, valeur) values
  ('c0000000-0000-0000-0000-000000000005', 'surnom', 'Erin'),
  ('c0000000-0000-0000-0000-000000000008', 'surnom', 'Oz');
set local request.jwt.claims = '{"sub":"c0000000-0000-0000-0000-00000000000a"}';
set local role authenticated;
select results_eq($$ select valeur from fiche_champ $$, $$ values ('Oz') $$,
  'connectée en Ozias, on ne lit que les champs d''Ozias');
delete from fiche_champ where champ = 'surnom';
set local request.headers = '{"x-wm-membre":"900005"}';
select results_eq($$ select valeur from fiche_champ $$, $$ values ('Erin') $$,
  'EFFACER CHEZ L''UNE NE TOUCHE PAS L''AUTRE');
set local request.headers = '';
select is((select count(*)::int from joueur), 2, 'sans en-tête : tous ses personnages');
set local request.headers = '{"x-wm-membre":"900009"}';
select is((select count(*)::int from joueur), 0, 'le numéro d''une autre ne montre rien');
reset role;
select is((select count(*)::int from pg_policies where schemaname = 'public'
            and coalesce(qual, '') || coalesce(with_check, '') like '%mes_joueurs()%'), 0,
  'aucune règle n''ouvre tous les personnages à la fois');

select * from finish();
rollback;
