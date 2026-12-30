begin;
select plan(17);

--  0204 · réserver un prénom ou un nom de famille.

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('20400000-0000-0000-0000-000000000001', 20401, 'Staffeuse Une', 'hardi', '20400000-0000-0000-0000-0000000000f1'),
  ('20400000-0000-0000-0000-000000000002', 20402, 'Zéphyrine Quartzval', 'doux', '20400000-0000-0000-0000-0000000000f2');
insert into staff (forum_user_id, pseudo) values (20401, 'Staffeuse Une') on conflict do nothing;

set local role anon;
select is(noms_reserves(), '[]'::jsonb, 'aucun nom réservé pour commencer, et tout le monde peut le lire');
select throws_ok($$ select * from nom_reserve $$, '42501', NULL, 'LA TABLE NE SE LIT PAS EN DIRECT');
reset role;

select set_config('request.jwt.claims', '{"sub":"20400000-0000-0000-0000-0000000000f2"}', true);
set local role authenticated;
select throws_ok($$ select nom_reserver('{"prenom":"Lune","pour":"x"}') $$, 'P0001', 'PAS_STAFF', 'SEUL LE STAFF RÉSERVE UN NOM');
select throws_ok($$ select nom_lever('{"id":1}') $$, 'P0001', 'PAS_STAFF', 'NI NE LE LÈVE');
select throws_ok($$ select noms_reserves_du_staff() $$, 'P0001', 'PAS_STAFF', 'LE MOTIF RESTE AU STAFF');

select set_config('request.jwt.claims', '{"sub":"20400000-0000-0000-0000-0000000000f1"}', true);
select throws_ok($$ select nom_reserver('{"prenom":" . ","famille":"","pour":"x"}') $$, 'P0001', 'NOM_VIDE', 'il faut un prénom ou un nom');
select throws_ok($$ select nom_reserver('{"prenom":"Lune"}') $$, 'P0001', 'POUR_QUI', 'il faut dire pour qui');
select throws_ok($$ select nom_reserver('{"prenom":"zephyrine","pour":"x"}') $$, 'P0001', 'PRENOM_PORTE', 'UN PRÉNOM PORTÉ NE SE RÉSERVE PAS, accents ou non');
select throws_ok($$ select nom_reserver('{"prenom":"zephyrine","famille":"Neuf","pour":"x"}') $$, 'P0001', 'PRENOM_PORTE', 'refusé, rien n''est posé à moitié');
select is(noms_reserves(), '[]'::jsonb, 'NI LE PRÉNOM NI LE NOM');

select is(nom_reserver('{"prenom":"Lune","famille":"Quartzval","pour":"ekko","motif":"Discord"}')->>'reserves', '2', 'LES DEUX D''UN COUP, et une famille déjà là s''agrandit');
select is((select count(*)::int from jsonb_array_elements(noms_reserves()) r where (r->>'jusquAu')::timestamptz > now() + interval '6 days'), 2, 'SEPT JOURS PAR DÉFAUT');
select is(nom_reserver('{"prenom":"LUNE","pour":"ana","jours":30}')->>'reserves', '1', 'un seul des deux');
select is((select string_agg(r->>'pour', ',') from jsonb_array_elements(noms_reserves()) r where r->>'sorte' = 'prenom'), 'ana', 'REFAIRE REMPLACE, sans doublon');
select ok(not (noms_reserves()->0 ? 'motif') and not (noms_reserves()->0 ? 'compte'), 'NI MOTIF NI COMPTE EN PUBLIC');
select ok(nom_lever(jsonb_build_object('id', noms_reserves_du_staff()->0->>'id')), 'la réservation se lève');
reset role;

update nom_reserve set jusqu_au = now() - interval '1 minute';
select is(noms_reserves(), '[]'::jsonb, 'PASSÉE, ELLE NE SE LIT PLUS');

select * from finish();
rollback;
