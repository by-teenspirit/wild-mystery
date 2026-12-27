begin;
select plan(8);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('18500000-0000-0000-0000-000000000001', 18501, 'Eliott', 'hardi', '18500000-0000-0000-0000-0000000000f1'),
  ('18500000-0000-0000-0000-000000000002', 18502, 'Noor', 'hardi', '18500000-0000-0000-0000-0000000000f2');

select set_config('request.jwt.claims', '{"sub":"18500000-0000-0000-0000-0000000000f1"}', true);
set local role authenticated;

-- ── le brouillon garde sa mise en page ──────────────────────────────
insert into brouillon (joueur_id, place, corps, mise_en_page)
  values ('18500000-0000-0000-0000-000000000001', 1, 'x', '{"v":1,"forme":"nuit"}');
select is((select mise_en_page->>'forme' from brouillon where place = 1), 'nuit',
  'LE BROUILLON GARDE SA MISE EN PAGE');
select throws_ok($$ update brouillon set mise_en_page = '[1,2]' where place = 1 $$, '23514', null,
  'une mise en page est un objet');

-- ── les siennes, et pas celles des autres ───────────────────────────
insert into rp_mise_en_page (joueur_id, nom, reglages, par_defaut)
  values ('18500000-0000-0000-0000-000000000001', 'La nuit de Jake', '{"v":1}', true);
select is((select count(*)::int from rp_mise_en_page), 1, 'on lit les siennes');
select throws_ok($$ insert into rp_mise_en_page (joueur_id, nom, reglages)
  values ('18500000-0000-0000-0000-000000000002', 'Pour Noor', '{}') $$, '42501', null,
  'ON NE GARDE PAS UNE MISE EN PAGE POUR QUELQU''UN D''AUTRE');
select throws_ok($$ insert into rp_mise_en_page (joueur_id, nom, reglages, par_defaut)
  values ('18500000-0000-0000-0000-000000000001', 'Une autre', '{}', true) $$, '23505', null,
  'UNE SEULE PAR DÉFAUT');
select throws_ok($$ insert into rp_mise_en_page (joueur_id, nom, reglages)
  values ('18500000-0000-0000-0000-000000000001', 'La nuit de Jake', '{}') $$, '23505', null,
  'deux fois le même nom, non');
select throws_ok($$ insert into rp_mise_en_page (joueur_id, nom, reglages)
  values ('18500000-0000-0000-0000-000000000001', 'Liste', '[]') $$, '23514', null,
  'des réglages sont un objet');

reset role;
select set_config('request.jwt.claims', '{"sub":"18500000-0000-0000-0000-0000000000f2"}', true);
set local role authenticated;
select is((select count(*)::int from rp_mise_en_page), 0, 'NOOR NE VOIT PAS CELLES D''ELIOTT');

reset role;
select * from finish();
rollback;
