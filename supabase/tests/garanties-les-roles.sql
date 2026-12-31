begin;
select plan(27);

--  0201 · le bottin des rôles et les visages réservés par le staff.

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, faceclaim) values
  ('20100000-0000-0000-0000-000000000001', 20101, 'Staffeuse', 'hardi', '20100000-0000-0000-0000-0000000000f1', null),
  ('20100000-0000-0000-0000-000000000002', 20102, 'Ozias', 'doux', '20100000-0000-0000-0000-0000000000f2', 'Dev Patel');
insert into staff (forum_user_id, pseudo) values (20101, 'Staffeuse') on conflict do nothing;

-- ── tout le monde lit ───────────────────────────────────────────────
set local role anon;
select ok(jsonb_array_length(les_roles()) >= 40, 'LES PLACES SONT LÀ, lisibles sans compte');
select is((select r->>'pnj' from jsonb_array_elements(les_roles()) r where r->>'cle' = 'ombre:boss'), 'true', 'LE BOSS NE SE JOUE PAS');
select is((select r->>'plusieurs' from jsonb_array_elements(les_roles()) r where r->>'cle' = 'ombre:sbires'), 'true', 'LES SBIRES PRENNENT AUTANT DE MONDE QU''IL EN VIENT');
select is((select r->'tenus'->0->>'qui' from jsonb_array_elements(les_roles()) r where r->>'cle' = 'ombre:admin-premier'), 'Plumtys', 'LES RÉSERVATIONS DÉJÀ CONNUES SONT POSÉES');
select is((select count(*)::int from jsonb_array_elements(les_roles()) r where r->>'famille' = 'protection'), 58, 'LA POLICE, LES CASERNES ET LES RANGERS SONT AU BOTTIN (0212)');
select throws_ok($$ select * from role_tenu $$, '42501', NULL, 'LA TABLE NE SE LIT PAS EN DIRECT');
select is(visages_reserves(), '[]'::jsonb, 'aucun visage réservé pour commencer');
reset role;

-- ── un membre ne tient pas les rôles ────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"20100000-0000-0000-0000-0000000000f2"}', true);
set local role authenticated;
select throws_ok($$ select role_tenir('{"cle":"ombre:lieutenant-premier","qui":"Ozias"}') $$, 'P0001', 'PAS_STAFF', 'SEUL LE STAFF TIENT UN RÔLE');
select throws_ok($$ select visage_reserver('{"faceclaim":"Florence Pugh","pour":"lune"}') $$, 'P0001', 'PAS_STAFF', 'SEUL LE STAFF RÉSERVE UN VISAGE');

-- ── le staff ────────────────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"20100000-0000-0000-0000-0000000000f1"}', true);
select ok(role_tenir('{"cle":"ombre:lieutenant-premier","etat":"joue","compte":20102}') ? 'id', 'le staff pose un membre sur une place');
select is((select r->'tenus'->0->>'qui' from jsonb_array_elements(les_roles()) r where r->>'cle' = 'ombre:lieutenant-premier'), 'Ozias', 'SANS NOM, C''EST LE PSEUDO DU COMPTE');
select ok(role_tenir('{"cle":"ombre:lieutenant-premier","etat":"reserve","qui":"lune"}') ? 'id', 'une autre personne sur la même place');
select is((select jsonb_array_length(r->'tenus') from jsonb_array_elements(les_roles()) r where r->>'cle' = 'ombre:lieutenant-premier'), 1, 'UNE PLACE SEULE GARDE UNE PERSONNE');
select ok(role_tenir('{"cle":"ombre:sbires","qui":"Zed"}') ? 'id', 'un premier sbire');
select ok(role_tenir('{"cle":"ombre:sbires","qui":"Ana"}') ? 'id', 'un deuxième sbire');
select ok(role_tenir('{"cle":"ombre:sbires","etat":"reserve","qui":"zed"}') ? 'id', 'le même sbire, réservé');
select is((select jsonb_array_length(r->'tenus') from jsonb_array_elements(les_roles()) r where r->>'cle' = 'ombre:sbires'), 2, 'UN RÔLE À PLUSIEURS N''A PAS DE DOUBLON');
select throws_ok($$ select role_tenir('{"cle":"ombre:boss","qui":"X"}') $$, 'P0001', 'ROLE_PNJ', 'UNE PLACE DE PNJ NE SE DONNE PAS');
select ok(role_tenir('{"cle":"protection:pyrite:police:sherif","etat":"joue","compte":20102}') ? 'id', 'LE STAFF NOMME UN SHÉRIF');
select is((select r->'tenus'->0->>'qui' from jsonb_array_elements(les_roles()) r where r->>'cle' = 'protection:pyrite:police:sherif'), 'Ozias', 'et tout le monde lit qui il est');
select ok(role_lacher(jsonb_build_object('id', (select r->'tenus'->0->>'id' from jsonb_array_elements(les_roles()) r where r->>'cle' = 'ombre:lieutenant-premier'))), 'la place se libère');

select throws_ok($$ select visage_reserver('{"faceclaim":"Dev Patel","pour":"lune"}') $$, 'P0001', 'VISAGE_JOUE', 'UN VISAGE JOUÉ NE SE RÉSERVE PAS');
select ok(visage_reserver('{"faceclaim":"Florence Pugh","pour":"lune"}') ? 'id', 'un visage réservé pour un pseudo');
select is((select (r->>'jusquAu')::timestamptz::date - current_date from jsonb_array_elements(visages_reserves()) r), 7, 'SEPT JOURS PAR DÉFAUT');
reset role;

-- ── la relève le respecte ───────────────────────────────────────────
select suivre_les_presentations('{"enCours":[{"sujetId":20190,"forumUserId":20199,"personnage":"Une autre","faceclaim":"florence pugh."}],"validees":[],"illisibles":[]}');
select is((select faceclaim from presentation_suivie where sujet_id = 20190), null::text, 'UN AUTRE NE RETIENT PAS UN VISAGE RÉSERVÉ');
select suivre_les_presentations('{"enCours":[{"sujetId":20190,"forumUserId":20199,"personnage":"Une autre","faceclaim":"florence pugh."},{"sujetId":20191,"forumUserId":20198,"personnage":"Lune","faceclaim":"Florence Pugh"}],"validees":[],"illisibles":[]}');
select is((select faceclaim from presentation_suivie where sujet_id = 20191), 'Florence Pugh', 'CELLE POUR QUI IL EST RÉSERVÉ LE RETIENT');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"20100000-0000-0000-0000-0000000000f1"}', true);
select ok(visage_lever(jsonb_build_object('id', visages_reserves_du_staff()->0->>'id')), 'la réservation se lève');
reset role;

select * from finish();
rollback;
