-- ════════════════════════════════════════════════════════════════════
--  garanties-boites-marche.sql — la 0153, le marché dans les boîtes
--
--  « je vois pas quand mes pokémons sont annoncés au marché dans mes
--  boîtes » — 23 décembre 2026.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(7);

insert into joueur (id, forum_user_id, pseudo) values
  ('a1510000-0000-0000-0000-000000000001', 915101, 'Anna');
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, boite_no) values
  ('b1510000-0000-0000-0000-0000000000a1', 'a1510000-0000-0000-0000-000000000001', 37, 14, 'equipe', 1, 1),
  ('b1510000-0000-0000-0000-0000000000a2', 'a1510000-0000-0000-0000-000000000001', 133, 5, 'boite', 4, 2);

create function pg_temp.au_marche(pk text) returns jsonb as $$
  select x->'auMarche'
    from jsonb_array_elements(carnet_interieur('a1510000-0000-0000-0000-000000000001')->'pokemon') x
   where x->>'id' = 'b1510000-0000-0000-0000-0000000000' || pk;
$$ language sql;

select is(pg_temp.au_marche('a2'), 'null'::jsonb, 'SANS ANNONCE, RIEN');

select is(marche_traiter('{"messageId":9151,"sujetId":92,"forumUserId":915101,"quoi":"annonce","sorte":"vente","prix":1200,"pokemonId":"b1510000-0000-0000-0000-0000000000a2"}')->>'etat',
  'annoncee', '(Anna met son Évoli en vente)');
select is(pg_temp.au_marche('a2')->>'sorte', 'vente', 'ANNONCÉ, LE CARNET LE DIT');
select is(pg_temp.au_marche('a2')->>'prix', '1200', 'avec son prix');
select is((pg_temp.au_marche('a2')->>'sujetId') || ' ' || (pg_temp.au_marche('a2')->>'messageId'), '92 9151',
  'et où trouver l''annonce');

select is(marche_traiter(jsonb_build_object('messageId', 9152, 'sujetId', 92, 'forumUserId', 915101,
  'quoi', 'retire', 'annonceId', (select id from marche_annonce where message_id = 9151)))->>'etat',
  'retiree', '(elle la retire)')
  from (select 1) x where (pg_temp.au_marche('a2') is not null);

select is(pg_temp.au_marche('a2'), 'null'::jsonb, 'RETIRÉE, LA PASTILLE S''EN VA');

select * from finish();
rollback;
