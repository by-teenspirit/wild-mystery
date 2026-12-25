-- ════════════════════════════════════════════════════════════════════
--  garanties-duel-en-face.sql — la 0156
--
--  Dans un duel, l'espèce et le niveau d'en face sont ceux du Pokémon
--  qui est sur le terrain, à l'ouverture comme après un changement.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(9);

insert into joueur (id, forum_user_id, pseudo, palier, pokedollars) values
  ('a1560000-0000-0000-0000-000000000001', 915601, 'Jake', 1, 0),
  ('a1560000-0000-0000-0000-000000000002', 915602, 'Erin', 1, 0);
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, boite_no, origine, sexe, chromatique) values
  ('a1560000-0000-0000-0000-0000000000a1', 'a1560000-0000-0000-0000-000000000001', 4, 12, 'equipe', 1, 1, 'starter', 'm', false),
  --  UN SECOND POKÉMON POUR JAKE (0159) : un duel se joue à autant de
  --  chaque côté, et avec un seul, Roucool ne serait pas engagé.
  ('a1560000-0000-0000-0000-0000000000a2', 'a1560000-0000-0000-0000-000000000001', 25, 9, 'equipe', 2, 1, 'capture', 'f', false),
  ('a1560000-0000-0000-0000-0000000000b1', 'a1560000-0000-0000-0000-000000000002', 7, 11, 'equipe', 1, 1, 'starter', 'f', false),
  ('a1560000-0000-0000-0000-0000000000b2', 'a1560000-0000-0000-0000-000000000002', 16, 8, 'equipe', 2, 1, 'capture', 'm', true);
select poser_les_capacites(id) from pokemon where joueur_id::text like 'a1560000%';

select is((ouvrir_un_defi('{"sujetId":915600,"messageId":1,"joueurId":"a1560000-0000-0000-0000-000000000001"}'::jsonb)->>'ouvert')::boolean,
          true, 'Jake défie');
select is((accepter_un_defi('{"sujetId":915600,"messageId":2,"joueurId":"a1560000-0000-0000-0000-000000000002"}'::jsonb)->>'ouvert')::boolean,
          true, 'Erin accepte');

select is((select espece_id from combat where sujet_id = 915600), 7,
          'à l''ouverture, en face est Carapuce');
select is((select sexe_sauvage from combat where sujet_id = 915600), 'f',
          'l''ouverture pose aussi le sexe du Pokémon d''en face');

--  Erin change pour Roucool, par la vraie fonction de tour. Jake a
--  d'abord frappé : c'est à elle.
select is((jouer_un_tour(jsonb_build_object(
  'combatId', (select id from combat where sujet_id = 915600), 'messageId', 3, 'numero', 1,
  'demande', 'attaquer', 'detail', '{}'::jsonb, 'recit', '{"frappes":[]}'::jsonb,
  'pvJoueur', 31, 'pvSauvage', 20, 'joueurId', 'a1560000-0000-0000-0000-000000000001'))->>'joue')::boolean,
  true, 'Jake frappe');
select is((jouer_un_tour(jsonb_build_object(
  'combatId', (select id from combat where sujet_id = 915600), 'messageId', 4, 'numero', 2,
  'demande', 'changer', 'detail', '{}'::jsonb, 'recit', '{"frappes":[]}'::jsonb,
  'pvJoueur', 31, 'pvSauvage', 24, 'pokemonAdverse', 'a1560000-0000-0000-0000-0000000000b2',
  'pvAdverseMax', 24, 'joueurId', 'a1560000-0000-0000-0000-000000000002'))->>'joue')::boolean,
  true, 'Erin envoie Roucool');

select is((select espece_id from combat where sujet_id = 915600), 16,
          'après le changement, en face est Roucool — plus Carapuce');
select is((select niveau_sauvage from combat where sujet_id = 915600), 8::smallint,
          'et à son niveau à lui');
select is((select chromatique from combat where sujet_id = 915600), true,
          'et avec son éclat');

select * from finish();
rollback;
