begin;
select plan(31);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('18000000-0000-0000-0000-000000000001', 18001, 'Eliott', 'hardi', '18000000-0000-0000-0000-0000000000f1'),
  ('18000000-0000-0000-0000-000000000002', 18002, 'Noor', 'hardi', null),
  ('18000000-0000-0000-0000-000000000003', 18003, 'Staffeuse', 'hardi', '18000000-0000-0000-0000-0000000000f3');
insert into staff (forum_user_id, pseudo) values (18003, 'Staffeuse');

create function pg_temp.entrer(m bigint, j int default 1, z int default 33, s int default 500)
returns jsonb as $$
  select entrer_dans_la_breche(jsonb_build_object('messageId', m, 'sujetId', s,
    'joueurId', '18000000-0000-0000-0000-00000000000' || j, 'zoneId', z, 'entrees', 3));
$$ language sql;

-- ── rien n'est ouvert tant que rien n'a ouvert ──────────────────────
select is((select count(*)::int from breche), 0, 'LA MIGRATION N''OUVRE RIEN');
select is(breche_ouverte(), null, 'le forum n''a rien à montrer');
select is(pg_temp.entrer(1)->>'raison', 'PAS_DE_BRECHE', 'et on n''entre nulle part');

-- ── l'ouverture par la relève ───────────────────────────────────────
select is(
  (tenir_les_breches('{"zones":[33],"jours":7,"intervalle":14}')->>'ouverte')::boolean,
  extract(isodow from now() at time zone 'Europe/Paris') = 7,
  'ELLE N''OUVRE QU''UN DIMANCHE');
delete from breche;
insert into breche (region, zone_id, ouverte_le, ferme_le)
  values ('galar', 33, now() - interval '9 days', now() - interval '2 days');
select is(tenir_les_breches('{"zones":[33],"jours":7,"intervalle":14}')->>'raison',
  'PAS_AUJOURDHUI', 'pas avant deux semaines');
select is(region_apres('alola') || region_apres('galar') || region_apres('hisui') || region_apres(null),
  'galarhisuialolaalola', 'les régions tournent, et Alola commence');
select throws_ok($$ select tenir_les_breches('{"zones":[33]}') $$, 'P0001', 'DUREE_INVALIDE',
  'sans durée, elle lève');

-- ── entrer ──────────────────────────────────────────────────────────
delete from breche;
insert into breche (region, zone_id, ferme_le) values ('alola', 33, now() + interval '5 days');
select is(pg_temp.entrer(1, z => 34)->>'raison', 'PAS_DE_BRECHE', 'elle n''est ouverte que dans SA zone');
select is(pg_temp.entrer(1)->>'region', 'alola', 'on entre, et on sait vers où');
select is((pg_temp.entrer(1)->>'deja')::boolean, true, 'RELIRE UN MESSAGE NE CONSOMME RIEN');
select is((select count(*)::int from breche_entree), 1, 'une seule entrée');
insert into espece (id, nom_fr, types) values (10103, 'Goupix d''Alola', array['glace']),
  (10162, 'Ponyta de Galar', array['psy']) on conflict do nothing;
insert into combat (sujet_id, message_id, joueur_id, espece_id, niveau_sauvage, pv_sauvage, pv_sauvage_max)
  values (500, 1, '18000000-0000-0000-0000-000000000001', 10103, 12, 30, 30);
select is(pg_temp.entrer(2)->>'raison', 'COMBAT_EN_COURS', 'un combat en cours refuse l''entrée');
select is((select count(*)::int from breche_entree), 1, 'SANS LA CONSOMMER');
select is((pg_temp.entrer(3, s => 501)->>'entre')::boolean and (pg_temp.entrer(4, s => 502)->>'entre')::boolean,
  true, 'trois entrées');
select is(pg_temp.entrer(5, s => 503)->>'raison', 'PLUS_D_ENTREE', 'PAS QUATRE');
select is((pg_temp.entrer(6, 2, s => 503)->>'entre')::boolean, true, 'chacun a les siennes');

-- ── ce que le forum montre ──────────────────────────────────────────
insert into pokedex (joueur_id, espece_id, croise_le, attrape_le) values
  ('18000000-0000-0000-0000-000000000001', 10103, now(), now()),
  ('18000000-0000-0000-0000-000000000001', 10162, now(), now());
select is(breche_ouverte() ? 'prises', false, 'un invité ne voit que la brèche');
select set_config('request.jwt.claims', '{"sub":"18000000-0000-0000-0000-0000000000f1"}', true);
select is((breche_ouverte('{"forumUserId":18001}')->>'prises')::int, 3, 'le joueur voit ses entrées');
select is(breche_ouverte('{"forumUserId":18001}')->'attrapees', '[10103]'::jsonb,
  'et ses formes de CETTE région');
select throws_ok($$ select ouvrir_une_breche('{"region":"alola","zoneId":33,"jours":7}') $$,
  'P0001', 'PAS_STAFF', 'UN JOUEUR N''OUVRE RIEN');

-- ── le staff, et la fermeture ───────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"18000000-0000-0000-0000-0000000000f3"}', true);
select throws_ok($$ select ouvrir_une_breche('{"region":"alola","zoneId":33,"jours":7}') $$,
  'P0001', 'BRECHE_DEJA_OUVERTE', 'une seule à la fois');
select is((breches_du_staff()->'ouverte'->>'entrees')::int, 4, 'le staff voit les entrées');
select is(fermer_la_breche()->'ouverte', 'null'::jsonb, 'elle se ferme');
update breche set ferme_le = now() - interval '10 minutes', ouverte_le = now() - interval '7 days';
select is((pg_temp.entrer(7, 2, s => 504)->>'entre')::boolean, true,
  'UN MESSAGE POSTÉ JUSTE AVANT LA FERMETURE COMPTE');
select is((select etat from combat where message_id = 1), 'ouvert',
  'ET LE COMBAT COMMENCÉ CONTINUE, BRÈCHE FERMÉE');

-- ── l'œuf trouvé en fouillant la brèche (0193) ──────────────────────
select fouille_inscrire('{"messageId":3,"sujetId":501,"joueurId":"18000000-0000-0000-0000-000000000001","zoneId":33,"issue":"oeuf"}');
select fouille_inscrire('{"messageId":900,"sujetId":501,"joueurId":"18000000-0000-0000-0000-000000000001","zoneId":33,"issue":"oeuf"}');
select is((select jsonb_object_agg(f->>'messageId', f->'region') from jsonb_array_elements(fouilles_a_poster()) f
            where f->>'messageId' in ('3', '900')),
  '{"3":"alola","900":null}'::jsonb, 'LE MESSAGE SAIT SI C''EST LA BRÈCHE');
insert into oeuf (id, joueur_id, origine, zone_id, trouve_dans) values
  ('18000000-0000-0000-0000-0000000000a1', '18000000-0000-0000-0000-000000000001', 'sauvage', 33, 3),
  ('18000000-0000-0000-0000-0000000000a2', '18000000-0000-0000-0000-000000000001', 'sauvage', 33, 900);
select is((select region from oeuf where trouve_dans = 3), 'alola', 'L''ŒUF PREND LA RÉGION DE SON ENTRÉE');
select is((select region from oeuf where trouve_dans = 900), null, 'un œuf de zone n''en a pas');
select set_config('request.jwt.claims', '{"sub":"18000000-0000-0000-0000-0000000000f1"}', true);
select is((select count(*)::int from jsonb_array_elements(mes_oeufs()->'oeufs') o where o->>'region' = 'alola'),
  1, 'le carnet la lit');
delete from breche;
select is(oeuf_du_joueur('{"oeufId":"18000000-0000-0000-0000-0000000000a1","joueurId":"18000000-0000-0000-0000-000000000001"}')->>'region',
  'alola', 'LA RELÈVE AUSSI, brèche effacée');
select throws_ok($$ update oeuf set region = 'kanto' where trouve_dans = 3 $$, '23514', null, 'trois régions, pas une de plus');

select * from finish();
rollback;
