-- ════════════════════════════════════════════════════════════════════
--  garanties-duel-toute-l-equipe.sql — la 0158
--
--  « Toute l'équipe » et « pas de match nul » — 24 décembre.
--  Jake a trois Pokémon, Erin deux : chacun se bat avec deux.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(26);

insert into joueur (id, forum_user_id, pseudo, palier, pokedollars) values
  ('a1580000-0000-0000-0000-000000000001', 915801, 'Jake', 1, 0),
  ('a1580000-0000-0000-0000-000000000002', 915802, 'Erin', 1, 0);
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, boite_no, origine) values
  ('a1580000-0000-0000-0000-0000000000a1', 'a1580000-0000-0000-0000-000000000001', 4, 12, 'equipe', 1, 1, 'starter'),
  ('a1580000-0000-0000-0000-0000000000a2', 'a1580000-0000-0000-0000-000000000001', 25, 9, 'equipe', 2, 1, 'capture'),
  ('a1580000-0000-0000-0000-0000000000a3', 'a1580000-0000-0000-0000-000000000001', 1, 7, 'equipe', 3, 1, 'capture'),
  ('a1580000-0000-0000-0000-0000000000b1', 'a1580000-0000-0000-0000-000000000002', 7, 11, 'equipe', 1, 1, 'starter'),
  ('a1580000-0000-0000-0000-0000000000b2', 'a1580000-0000-0000-0000-000000000002', 16, 8, 'equipe', 2, 1, 'capture');

select ouvrir_un_defi('{"sujetId":915800,"messageId":1,"joueurId":"a1580000-0000-0000-0000-000000000001"}'::jsonb);
select accepter_un_defi('{"sujetId":915800,"messageId":2,"joueurId":"a1580000-0000-0000-0000-000000000002"}'::jsonb);

create function pg_temp.c() returns uuid as $$
  select id from combat where sujet_id = 915800 $$ language sql;
--  Un tour, avec ce que la relève enverrait. `extra` porte les champs
--  d'un changement.
create function pg_temp.tour(m int, n int, qui text, pvj int, pvs int, fin text,
                             demande text default 'attaquer', extra jsonb default '{}')
  returns jsonb as $$
  select jouer_un_tour(jsonb_build_object(
    'combatId', pg_temp.c(), 'messageId', m, 'numero', n, 'demande', demande,
    'detail', '{}'::jsonb, 'recit', jsonb_build_object('frappes', '[]'::jsonb, 'fin', fin),
    'pvJoueur', pvj, 'pvSauvage', pvs, 'fin', fin,
    'joueurId', case qui when 'jake' then 'a1580000-0000-0000-0000-000000000001'
                         else 'a1580000-0000-0000-0000-000000000002' end
  ) || extra) $$ language sql;

-- ── 1 · combien de chaque côté ──────────────────────────────────────
select is((select par_camp from combat where sujet_id = 915800), 2::smallint,
          'deux de chaque côté : l''équipe la plus petite');
select results_eq(
  $$ select id from duel_engages('a1580000-0000-0000-0000-000000000001', 2) order by rang $$,
  $$ values ('a1580000-0000-0000-0000-0000000000a1'::uuid), ('a1580000-0000-0000-0000-0000000000a2'::uuid) $$,
  'les engagés de Jake sont ses deux premiers, dans l''ordre de l''équipe');

-- ── 2 · un remplaçant hors du duel ──────────────────────────────────
select is(pg_temp.tour(3, 1, 'jake', 31, 33, null, 'changer',
            '{"pokemonId":"a1580000-0000-0000-0000-0000000000a3","pvPokemonMax":20}'::jsonb)->>'raison',
          'HORS_DU_DUEL', 'Jake ne fait pas entrer son troisième');
select is((select tour from combat where sujet_id = 915800), 0::smallint,
          'et le tour n''est pas joué');

-- ── 3 · plus de nul ─────────────────────────────────────────────────
select throws_ok($$ select pg_temp.tour(4, 1, 'jake', 31, 33, 'nul') $$,
                 'PAS_DE_MATCH_NUL', 'un nul est refusé');

-- ── 4 · un K.O. avec un suivant : il entre, le duel continue ───────
--  (Un forfait n'en est pas un : vérifié tout à la fin.)
select is(pg_temp.tour(5, 1, 'jake', 31, 0, 'victoire')->>'fin', null,
          'Carapuce tombe, mais Erin a encore Roucool : pas de fin');
select is((select etat from combat where sujet_id = 915800), 'ouvert', 'le duel reste ouvert');
select is((select adverse_pokemon_id from combat where sujet_id = 915800),
          'a1580000-0000-0000-0000-0000000000b2'::uuid, 'Roucool est sur le terrain');
select is((select espece_id from combat where sujet_id = 915800), 16, 'et le combat le dit Roucool (0156)');
select is((select a_qui from combat where sujet_id = 915800),
          'a1580000-0000-0000-0000-000000000002'::uuid, 'c''est à Erin de frapper');
select is((select recit->'entree'->>'nom' from combat_tour where message_id = 5), 'Roucool',
          'le récit du tour annonce l''entrée');
select is((select fin from combat_tour where message_id = 5), null, 'et ce tour n''a pas de fin');
select is((select adverse_pokemon_id from combat_tour where message_id = 5),
          'a1580000-0000-0000-0000-0000000000b1'::uuid, 'le tour garde celui qui est tombé');
select is((select pv from pv_du_sujet where sujet_id = 915800
            and pokemon_id = 'a1580000-0000-0000-0000-0000000000b1')::int, 0, 'Carapuce est à zéro dans le sujet');

-- ── 5 · un changement volontaire ne ramène pas un Pokémon à terre ───
select is((select count(*)::int from duel_suivant(pg_temp.c(), 'adverse')), 0,
          'plus personne derrière Roucool : Carapuce est à terre');

-- ── 6 · au-delà du cinquième tour ───────────────────────────────────
select is(pg_temp.tour(6, 2, 'erin', 20, 24, null)->>'joue', 'true', 'tour 2');
select is(pg_temp.tour(7, 3, 'jake', 20, 18, null)->>'joue', 'true', 'tour 3');
select is(pg_temp.tour(8, 4, 'erin', 10, 18, null)->>'joue', 'true', 'tour 4');
select is(pg_temp.tour(9, 5, 'jake', 10, 9, null)->>'joue', 'true', 'tour 5');
select is(pg_temp.tour(10, 6, 'erin', 3, 9, null)->>'joue', 'true',
          'LE SIXIÈME TOUR PASSE : la borne du sauvage ne tient plus le duel');

-- ── 7 · le K.O. du côté de Jake, puis la vraie fin ──────────────────
select is(pg_temp.tour(11, 7, 'jake', 3, 4, null)->>'joue', 'true', 'tour 7');
select is(pg_temp.tour(12, 8, 'erin', 0, 4, 'defaite')->>'fin', null,
          'Salamèche tombe, Pikachu entre : pas de fin');
select is((select pokemon_id from combat where sujet_id = 915800),
          'a1580000-0000-0000-0000-0000000000a2'::uuid, 'Pikachu est sur le terrain');
select is(pg_temp.tour(13, 9, 'jake', 22, 0, 'victoire')->>'fin', 'victoire',
          'Roucool tombe et Erin n''a plus personne : Jake gagne');

-- ── 8 · un forfait est une fin, même avec des Pokémon debout ────────
--  Un second duel, dans un autre sujet : Erin renonce au premier tour.
select ouvrir_un_defi('{"sujetId":915810,"messageId":101,"joueurId":"a1580000-0000-0000-0000-000000000001"}'::jsonb);
select accepter_un_defi('{"sujetId":915810,"messageId":102,"joueurId":"a1580000-0000-0000-0000-000000000002"}'::jsonb);
select is(jouer_un_tour(jsonb_build_object(
  'combatId', (select id from combat where sujet_id = 915810), 'messageId', 103, 'numero', 1,
  'demande', 'renoncer', 'detail', null, 'recit', '{"renonce":"adverse"}'::jsonb,
  'pvJoueur', 31, 'pvSauvage', 33, 'fin', 'victoire',
  'joueurId', 'a1580000-0000-0000-0000-000000000001'))->>'fin', 'victoire',
  'UN FORFAIT EST UNE FIN, même s''il reste des Pokémon debout');
select is((select etat from combat where sujet_id = 915810), 'victoire', 'et le duel est clos');

select * from finish();
rollback;
