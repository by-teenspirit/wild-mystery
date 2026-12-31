begin;
select plan(5);

--  0210 · les portes du profil.

insert into joueur (id, forum_user_id, pseudo, groupe, carte_sujet_id) values
  ('21000000-0000-0000-0000-000000000001', 21001, 'Ozias', 'doux', 1201);
insert into fiche (joueur_id, sujet_id) values ('21000000-0000-0000-0000-000000000001', 1301);
insert into presentation_suivie (sujet_id, forum_user_id, personnage, validee) values
  (1101, 21001, 'Ozias', true),
  (1102, 21002, 'Nozomi', false);

set local role anon;
select is(portes_du_profil('{"forumUserId":21001}'),
  '{"presentation":{"sujet":1101,"validee":true},"fiche":1301,"carte":1201}'::jsonb,
  'UN INVITÉ TROUVE LA PRÉSENTATION, LA FICHE ET LA CARTE D''UN MEMBRE');
select is(portes_du_profil('{"forumUserId":21002}'),
  '{"presentation":{"sujet":1102,"validee":false},"fiche":null,"carte":null}'::jsonb,
  'UNE PRÉSENTATION EN ATTENTE SE TROUVE AUSSI, sans compte de jeu');
select is(portes_du_profil('{"forumUserId":21099}'), null, 'UN MEMBRE SANS RIEN : RIEN');
select is(portes_du_profil('{}'), null, 'SANS NUMÉRO, RIEN NE CASSE');
reset role;
select is((select count(*)::int from presentation_suivie where forum_user_id = 21001), 1,
  'LA LECTURE NE TOUCHE À RIEN');

select * from finish();
rollback;
