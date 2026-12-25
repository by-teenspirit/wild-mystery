--  0166 : des compteurs sans personne derrière, et bornés.
begin;
select plan(20);

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel)
values ('dddd0166-0000-0000-0000-000000000001', 9641, 'Staff 0166', 'doux',
        'dddd0166-0000-0000-0000-0000000000f1', 's164@exemple.fr'),
       ('dddd0166-0000-0000-0000-000000000002', 9642, 'Membre 0166', 'doux',
        'dddd0166-0000-0000-0000-0000000000f2', 'm164@exemple.fr');
insert into staff (forum_user_id, pseudo) values (9641, 'Staff 0166');

create temporary table recu (nom text primary key, r jsonb);
grant all on recu to anon, authenticated;

set local role anon;
insert into recu select 'un', carnet_usage('{"appareil":"telephone","entrees":[
  {"onglet":"mon-sac","quoi":"geste","cle":"wm-sac__objet","n":2},
  {"onglet":"mon-sac","quoi":"geste","cle":"wm-sac__objet","n":1},
  {"onglet":"mon-sac","quoi":"temps","cle":"actif","n":1,"somme":42},
  {"onglet":"mon-sac","quoi":"espion","cle":"x","n":1},
  {"onglet":"mon-sac","quoi":"geste","cle":"Répondre à Xaden","n":1},
  {"onglet":"mon-sac","quoi":"geste","cle":"zero","n":0},
  {"onglet":"mon-sac","quoi":"geste","cle":"texte","n":"9"},
  {"onglet":"mon-sac","quoi":"geste","cle":"enorme","n":99999999999,"somme":99999999999999}, 7]}');
insert into recu select 'deux', carnet_usage('{"appareil":"telephone","entrees":[
  {"onglet":"mon-sac","quoi":"geste","cle":"wm-sac__objet","n":4}]}');
reset role;

select is((select r->>'gardees' from recu where nom = 'un'), '3', 'trois mesures lisibles sur neuf');
select is((select n from usage_carnet where cle = 'wm-sac__objet'), 7, 'ÇA S''ADDITIONNE, en une ligne');
select is((select somme from usage_carnet where quoi = 'temps' and onglet = 'mon-sac'), 42::bigint, 'et les secondes aussi');
select ok(not exists (select 1 from usage_carnet where cle ~ '[^A-Za-z0-9_.:@-]' or quoi = 'espion'),
  'UN TEXTE LIBRE N''ENTRE PAS, UNE MESURE INCONNUE NON PLUS');
select is((select n::text || '/' || somme from usage_carnet where cle = 'enorme'), '500/3600000', 'les nombres sont plafonnés');
select is((select bool_or(equipe) from usage_carnet), false, 'sans jeton, ce n''est pas l''équipe');
select throws_ok($q$select carnet_usage('{"appareil":"grille-pain","entrees":[]}')$q$, 'P0001', 'USAGE_ILLISIBLE');
select throws_ok($q$select carnet_usage('{"appareil":"telephone","entrees":"non"}')$q$, 'P0001', 'USAGE_ILLISIBLE');
select columns_are('usage_carnet', array['jour','equipe','appareil','onglet','quoi','cle','n','somme'],
  'NI JOUEUR, NI SESSION, NI HEURE : la table n''a pas la place');

--  ── l'équipe est à part, et c'est le jeton qui le dit ──────────────
select set_config('request.jwt.claims', '{"sub":"dddd0166-0000-0000-0000-0000000000f1","role":"authenticated"}', true);
set local role authenticated;
insert into recu select 'staff', carnet_usage('{"appareil":"ordinateur","equipe":false,"entrees":[
  {"onglet":"mon-jeu","quoi":"visite","cle":"ouvert","n":1,"somme":800}]}');
insert into recu select 'lu', carnet_usage_lire('{"jours":7}');
insert into recu select 'lu-equipe', carnet_usage_lire('{"jours":7,"equipe":true}');
reset role;
select is((select equipe from usage_carnet where quoi = 'visite'), true, 'UNE VISITE DU STAFF EST RANGÉE À PART');
select ok(not exists (select 1 from recu, jsonb_array_elements(r->'lignes') l where nom = 'lu' and l->>'quoi' = 'visite'),
  'et ne se mélange pas à celles des joueurs');
select is((select r->'parJour'->0->>'visites' from recu where nom = 'lu-equipe'), '1', 'on peut la demander');
select is((select l->>'n' from recu, jsonb_array_elements(r->'lignes') l where nom = 'lu' and l->>'cle' = 'wm-sac__objet'),
  '7', 'le staff lit les totaux');

--  ── un membre écrit, et ne lit pas ─────────────────────────────────
select set_config('request.jwt.claims', '{"sub":"dddd0166-0000-0000-0000-0000000000f2","role":"authenticated"}', true);
select throws_ok('select carnet_usage_lire()', 'P0001', 'PAS_STAFF', 'UN MEMBRE NE LIT PAS LES STATISTIQUES');
select ok(not has_function_privilege('anon', 'carnet_usage_lire(jsonb)', 'execute'), 'un invité non plus');
select ok(not has_table_privilege('anon', 'usage_carnet', 'select'), 'la table est fermée aux invités');
select ok(not has_table_privilege('authenticated', 'usage_carnet', 'select, insert, update, delete'), 'et aux membres');

--  ── ce qui est vieux s'efface, et une journée a un plafond ─────────
insert into usage_carnet values (current_date - 200, false, 'telephone', 'mon-sac', 'geste', 'vieux', 1, 0);
insert into usage_carnet select (now() at time zone 'Europe/Paris')::date, false, 'telephone', 'mon-sac', 'geste', 'p' || i, 1, 0
  from generate_series(1, 3000) i;
do $$ begin perform carnet_usage('{"appareil":"telephone","entrees":[
  {"onglet":"mon-sac","quoi":"geste","cle":"de-trop","n":1},
  {"onglet":"mon-sac","quoi":"geste","cle":"p1","n":1}]}'); end $$;
select ok(not exists (select 1 from usage_carnet where cle = 'vieux'), 'SIX MOIS, PUIS ÇA S''EFFACE');
select ok(not exists (select 1 from usage_carnet where cle = 'de-trop'), 'UNE JOURNÉE PLEINE NE CRÉE PLUS DE LIGNE');
select is((select n from usage_carnet where cle = 'p1'), 2, 'mais continue de compter');

select * from finish();
rollback;
