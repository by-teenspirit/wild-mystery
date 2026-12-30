begin;
select plan(20);

--  0209 · l'arbre généalogique.

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id) values
  ('20800000-0000-0000-0000-000000000001', 20801, 'Jake Dalziel', 'doux', '20800000-0000-0000-0000-0000000000a1'),
  ('20800000-0000-0000-0000-000000000002', 20802, 'Erin Kavanagh', 'brave', '20800000-0000-0000-0000-0000000000a2'),
  ('20800000-0000-0000-0000-000000000003', 20803, 'Moira Kavanagh', 'malin', '20800000-0000-0000-0000-0000000000a3'),
  ('20800000-0000-0000-0000-000000000004', 20804, 'Loin', 'malin', '20800000-0000-0000-0000-0000000000a4');

-- ── Jake écrit le sien ──────────────────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"20800000-0000-0000-0000-0000000000a1"}', true);
set local role authenticated;

select throws_ok($$ select ecrire_mon_arbre('{"forumUserId":20802,"personnes":[]}') $$,
  'P0001', 'PAS_A_TOI', 'ON N''ÉCRIT PAS L''ARBRE D''UN AUTRE');
select is(jsonb_array_length(ecrire_mon_arbre('{"forumUserId":20801,"personnes":[
  {"nom":"Albert Dalziel","generation":-2,"etiquette":"grand-père","cote":"Côté père","parti":true},
  {"nom":"Henri Dalziel","generation":-1,"etiquette":"père"},
  {"nom":"Erin Kavanagh","generation":0,"etiquette":"demi-sœur","cible":20802}
]}')->'personnes'), 3, 'JAKE ÉCRIT SON ARBRE, et le relit');
select is((mon_arbre('{"forumUserId":20801}')->'personnes'->0->>'nom'), 'Albert Dalziel',
  'LES PERSONNES VIENNENT PAR GÉNÉRATION, les plus anciennes d''abord');
select is((mon_arbre('{"forumUserId":20801}')->'personnes'->0->>'parti'), 'true', 'UN DÉCÈS SE GARDE');
select throws_ok($$ select ecrire_mon_arbre('{"forumUserId":20801,"personnes":[{"nom":"X","generation":5,"etiquette":"x"}]}') $$,
  'P0001', 'GENERATION', 'UNE GÉNÉRATION HORS DE L''ARBRE EST REFUSÉE');
select throws_ok($$ select ecrire_mon_arbre('{"forumUserId":20801,"personnes":[{"nom":"","generation":0,"etiquette":"x"}]}') $$,
  'P0001', 'NOM', 'UNE PERSONNE SANS NOM EST REFUSÉE');
select throws_ok($$ select ecrire_mon_arbre('{"forumUserId":20801,"personnes":[{"nom":"X","generation":0,"etiquette":""}]}') $$,
  'P0001', 'ETIQUETTE', 'UNE PERSONNE SANS PLACE EST REFUSÉE');
select throws_ok($$ select ecrire_mon_arbre('{"forumUserId":20801,"personnes":[{"nom":"X","generation":0,"etiquette":"x","image":"http://a"}]}') $$,
  'P0001', 'IMAGE', 'UNE IMAGE QUI N''EST PAS EN HTTPS EST REFUSÉE');
select is(jsonb_array_length(mon_arbre('{"forumUserId":20801}')->'personnes'), 3,
  'UN REFUS N''EFFACE PAS L''ARBRE D''AVANT');
select throws_ok(format($$ select ecrire_mon_arbre(%L) $$, jsonb_build_object('forumUserId', 20801,
  'personnes', (select jsonb_agg(jsonb_build_object('nom', 'P' || i, 'generation', 0, 'etiquette', 'cousin'))
                  from generate_series(1, 41) i)))::text,
  'P0001', 'TROP_DE_LIGNES', 'QUARANTE PERSONNES AU PLUS');
reset role;

-- ── Erin écrit le sien : sa mère, et pas Jake ───────────────────────
select set_config('request.jwt.claims', '{"sub":"20800000-0000-0000-0000-0000000000a2"}', true);
set local role authenticated;
select lives_ok($$ select ecrire_mon_arbre('{"forumUserId":20802,"personnes":[
  {"nom":"Moira Kavanagh","generation":-1,"etiquette":"mère","cible":20803}]}') $$, 'ERIN ÉCRIT LE SIEN');
select is(arbre_propositions('{"forumUserId":20802}')->0->>'pseudo', 'Jake Dalziel',
  'JAKE L''A MISE DANS SON ARBRE : LE CARNET D''ERIN LE PROPOSE');
select is(arbre_propositions('{"forumUserId":20802}')->0->>'etiquette', 'demi-sœur',
  'avec le mot de Jake');
reset role;
select is((select count(*)::int from arbre_personne a join joueur j on j.id = a.joueur_id
            where j.forum_user_id = 20802), 1, 'RIEN NE S''EST ÉCRIT DANS SON ARBRE SANS ELLE');

-- ── la fiche publiée, lue par un invité ─────────────────────────────
set local role anon;
select is(arbre_de('{"forumUserId":20801}')->>'pseudo', 'Jake Dalziel', 'UN INVITÉ LIT L''ARBRE D''UNE FICHE');
select is(arbre_de('{"forumUserId":20801}')->'personnes'->2->>'aUnArbre', 'true',
  'ET SAIT QU''ERIN A LE SIEN, pour y sauter');
select is(arbre_de('{"forumUserId":20804}'), null, 'SANS ARBRE, RIEN');
select is(jsonb_array_length(famille_sur_le_forum('{"forumUserId":20801}')->'noeuds'), 3,
  'LA FAMILLE JOUÉE DE JAKE : lui, Erin, et Moira qu''Erin a mise dans le sien');
select is(jsonb_array_length(famille_sur_le_forum('{"forumUserId":20801}')->'traits'), 2,
  'chaque trait dit qui l''a écrit');
reset role;

-- ── un arbre caché ne se lit plus ───────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"20800000-0000-0000-0000-0000000000a1"}', true);
set local role authenticated;
select ecrire_mon_arbre('{"forumUserId":20801,"montre":false,"personnes":[{"nom":"Henri","generation":-1,"etiquette":"père"}]}');
reset role;
set local role anon;
select is(arbre_de('{"forumUserId":20801}'), null, 'UN ARBRE CACHÉ NE S''AFFICHE PAS SUR LA FICHE');
reset role;

select * from finish();
rollback;
