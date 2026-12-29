begin;
select plan(6);

insert into joueur (id, forum_user_id, pseudo, groupe) values
  ('19700000-0000-0000-0000-000000000001', 19701, 'Carnet ouvert', null),
  ('19700000-0000-0000-0000-000000000002', 19702, 'Validée', 'doux');

select is((select valide_le from joueur where forum_user_id = 19701), null::timestamptz, 'OUVRIR SON CARNET NE VALIDE PAS');
select isnt((select valide_le from joueur where forum_user_id = 19702), null::timestamptz, 'une maison à la création, c''est une validation');
select is((select count(*)::int from jsonb_array_elements(vie_de_rhode('{}')->'lignes') l where l->>'pseudo' = 'Carnet ouvert'), 0, 'PAS DE BIENVENUE AVANT LA VALIDATION');

update joueur set groupe = 'brave' where forum_user_id = 19701;
select isnt((select valide_le from joueur where forum_user_id = 19701), null::timestamptz, 'la maison donnée note la validation');
select is((select count(*)::int from jsonb_array_elements(vie_de_rhode('{}')->'lignes') l where l->>'quoi' = 'bienvenue' and l->>'pseudo' = 'Carnet ouvert'), 1, 'LA BIENVENUE TOMBE À LA VALIDATION');

update joueur set valide_le = '2026-01-01' where forum_user_id = 19701;
update joueur set groupe = 'doux' where forum_user_id = 19701;
select is((select valide_le from joueur where forum_user_id = 19701), '2026-01-01'::timestamptz, 'CHANGER DE MAISON NE REVALIDE PAS');

select * from finish();
rollback;
