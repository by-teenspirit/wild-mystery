--  CE QUE DIT L'ANNEXE DU COMBAT (0178) : le Super Bonbon, le défi qui
--  vise quelqu'un et se refuse, la fin d'un commun accord, le 2v2.
begin;
select plan(35);

insert into joueur (id, forum_user_id, pseudo, palier, pokedollars, auth_id, groupe) values
  ('a1770000-0000-0000-0000-000000000001', 917701, 'Jake', 1, 0, null, 'brave'),
  ('a1770000-0000-0000-0000-000000000002', 917702, 'Erin', 1, 0, null, 'brave'),
  ('a1770000-0000-0000-0000-000000000003', 917703, 'Nael', 1, 0, null, 'brave');
insert into pokemon (id, joueur_id, espece_id, niveau, xp, emplacement, position, boite_no, origine) values
  ('a1770000-0000-0000-0000-0000000000a1', 'a1770000-0000-0000-0000-000000000001', 4, 12, 8000, 'equipe', 1, 1, 'starter'),
  ('a1770000-0000-0000-0000-0000000000a2', 'a1770000-0000-0000-0000-000000000001', 25, 9, 4600, 'equipe', 2, 1, 'capture'),
  ('a1770000-0000-0000-0000-0000000000a3', 'a1770000-0000-0000-0000-000000000001', 1, 7, 2900, 'equipe', 3, 1, 'capture'),
  ('a1770000-0000-0000-0000-0000000000b1', 'a1770000-0000-0000-0000-000000000002', 7, 11, 6700, 'equipe', 1, 1, 'starter'),
  ('a1770000-0000-0000-0000-0000000000b2', 'a1770000-0000-0000-0000-000000000002', 16, 8, 3700, 'equipe', 2, 1, 'capture'),
  ('a1770000-0000-0000-0000-0000000000c1', 'a1770000-0000-0000-0000-000000000003', 16, 8, 3700, 'equipe', 1, 1, 'starter');

create function pg_temp.j(q text) returns text as $$ select 'a1770000-0000-0000-0000-00000000000' || q $$ language sql;
create function pg_temp.geste(f text, sujet int, m int, q text, x jsonb default '{}') returns jsonb as $$
declare r jsonb; begin
  execute format('select %I($1)', f) into r
    using jsonb_build_object('sujetId', sujet, 'messageId', m, 'joueurId', pg_temp.j(q)) || x;
  return r; end $$ language plpgsql;

-- ── le défi vise quelqu'un ──────────────────────────────────────────
select is(pg_temp.geste('ouvrir_un_defi', 917700, 1, '1', '{"contre":999999}')->>'raison', 'DRESSEUR_INCONNU', 'un inconnu');
select is(pg_temp.geste('ouvrir_un_defi', 917700, 1, '1', '{"contre":917701}')->>'raison', 'C_EST_TOI', 'soi-même');
select is(pg_temp.geste('ouvrir_un_defi', 917700, 1, '1', '{"contre":917703,"format":2}')->>'raison', 'EQUIPE_TROP_PETITE_CHEZ_LUI', 'le 2v2 demande deux Pokémon en face');
select is(pg_temp.geste('ouvrir_un_defi', 917700, 1, '3', '{"format":2}')->>'raison', 'EQUIPE_TROP_PETITE', 'et deux chez soi');
select is(pg_temp.geste('ouvrir_un_defi', 917700, 1, '1', '{"contre":917702,"format":2}')->>'ouvert', 'true', 'le défi part');
select is(defi_du_sujet('{"sujetId":917700}')->>'contre', 'Erin', 'et dit contre qui');
select is(pg_temp.geste('accepter_un_defi', 917700, 2, '3')->>'raison', 'PAS_POUR_TOI', 'un tiers ne l''accepte pas');
select is(pg_temp.geste('refuser_un_defi', 917700, 2, '3')->>'raison', 'PAS_POUR_TOI', 'ni ne le refuse');
select is(pg_temp.geste('refuser_un_defi', 917700, 3, '2')->>'quoi', 'refuse', 'Erin refuse');
select is((select etat from defi where message_id = 1), 'refuse', 'le défi est clos');
select pg_temp.geste('ouvrir_un_defi', 917700, 4, '1', '{"contre":917702}');
select is(pg_temp.geste('refuser_un_defi', 917700, 5, '1')->>'quoi', 'retire', 'le défieur retire le sien');

-- ── la fin d'un commun accord ───────────────────────────────────────
select pg_temp.geste('ouvrir_un_defi', 917701, 10, '1');
select is(pg_temp.geste('accepter_un_defi', 917701, 11, '2')->>'ouvert', 'true', 'un défi ouvert à tous s''accepte encore');
select is((select format from combat where message_id = 11), 1::smallint, 'en 1v1 par défaut');
select is(pg_temp.geste('arreter_un_duel', 917701, 12, '3')->>'raison', 'AUCUN_DUEL', 'un tiers n''arrête rien');
select is(pg_temp.geste('arreter_un_duel', 917701, 12, '1')->>'quoi', 'propose', 'Jake propose');
select is(pg_temp.geste('arreter_un_duel', 917701, 12, '1')->>'raison', 'DEJA_LU', 'relire ne propose pas deux fois');
select is(pg_temp.geste('arreter_un_duel', 917701, 13, '1')->>'raison', 'DEJA_PROPOSE', 'il n''accepte pas sa propre demande');
update combat set tour = 1 where message_id = 11;
select is((select arret_demande_par from combat where message_id = 11), null, 'jouer un tour vaut refus');
select pg_temp.geste('arreter_un_duel', 917701, 14, '1');
select is(pg_temp.geste('arreter_un_duel', 917701, 15, '2')->>'quoi', 'arrete', 'Erin accepte');
select is((select etat from combat where message_id = 11), 'nul', 'le duel est fini, sans vainqueur');

-- ── le 2v2 ──────────────────────────────────────────────────────────
select pg_temp.geste('ouvrir_un_defi', 917702, 20, '1', '{"contre":917702,"format":2}');
select pg_temp.geste('accepter_un_defi', 917702, 21, '2');
create function pg_temp.c() returns uuid as $$ select id from combat where message_id = 21 $$ language sql;
create function pg_temp.vu() returns jsonb as $$ select double_pour_jouer(jsonb_build_object('combatId', pg_temp.c(), 'joueurId', pg_temp.j('1'))) $$ language sql;
select is(pg_temp.vu()->'places', '{"joueur":["a1770000-0000-0000-0000-0000000000a1","a1770000-0000-0000-0000-0000000000a2"],"adverse":["a1770000-0000-0000-0000-0000000000b1","a1770000-0000-0000-0000-0000000000b2"]}'::jsonb, 'les deux premiers de chaque équipe');
select is(jsonb_array_length(pg_temp.vu()->'camps'->'joueur'), 2, 'autant d''engagés que l''équipe la plus petite');
select is(jsonb_array_length(pg_temp.vu()->'equipe'), 3, 'mais toute l''équipe est dite, pour l''expérience');
create function pg_temp.tour(m int, n int, q text, adverse text, pv jsonb, fin text) returns jsonb as $$
  select jouer_un_tour_double(jsonb_build_object('combatId', pg_temp.c(), 'messageId', m, 'numero', n,
    'joueurId', pg_temp.j(q), 'recit', '{"frappes":[]}'::jsonb, 'fin', fin, 'pv', pv,
    'places', jsonb_build_object('joueur', '["a1770000-0000-0000-0000-0000000000a1","a1770000-0000-0000-0000-0000000000a2"]'::jsonb, 'adverse', adverse::jsonb))) $$ language sql;
select is(pg_temp.tour(22, 1, '2', '[null,null]', '[]', null)->>'raison', 'PAS_TON_TOUR', 'Jake commence');
select is(pg_temp.tour(22, 1, '1', '["a1770000-0000-0000-0000-0000000000a3",null]', '[]', null)->>'raison', 'HORS_DU_DUEL', 'personne n''entre qui ne soit engagé');
select is(pg_temp.tour(22, 1, '1', '[null,"a1770000-0000-0000-0000-0000000000b2"]', '[{"pokemonId":"a1770000-0000-0000-0000-0000000000b1","pv":0}]', null)->>'joue', 'true', 'Carapuce tombe');
select is((select pv_sauvage from combat where id = pg_temp.c()), 0::smallint, 'la première place garde le tombé, à zéro');
select is((select a_qui::text from combat where id = pg_temp.c()), pg_temp.j('2'), 'la main passe');
select is(pg_temp.tour(22, 2, '2', '[null,null]', '[]', null)->>'raison', 'DEJA_JOUE', 'un message ne joue qu''un tour');
select is(pg_temp.tour(23, 2, '2', '[null,"a1770000-0000-0000-0000-0000000000b2"]', '[]', 'victoire')->>'fin', 'victoire', 'et le combat finit');
select is((select count(*)::int from jsonb_array_elements(tours_a_poster('{}')) t where t->>'demande' = 'double'), 2, 'les deux tours attendent leur message');

-- ── le Super Bonbon ─────────────────────────────────────────────────
create or replace function mes_joueurs() returns setof uuid as $$ select 'a1770000-0000-0000-0000-000000000001'::uuid $$ language sql;
create function pg_temp.bonbon(k text) returns jsonb as $$ select donner_un_super_bonbon(jsonb_build_object('pokemonId', 'a1770000-0000-0000-0000-0000000000' || k)) $$ language sql;
select is(pg_temp.bonbon('a1')->>'raison', 'PAS_DE_BONBON', 'sans bonbon, rien');
insert into sac (joueur_id, objet_id, quantite) select 'a1770000-0000-0000-0000-000000000001', id, 1 from objet where slug = 'rare-candy';
select is(pg_temp.bonbon('a1')->>'niveau', '13', 'un bonbon, un niveau');
select is((select count(*)::int from sac where joueur_id = 'a1770000-0000-0000-0000-000000000001'), 0, 'et il quitte le sac');
select throws_ok($$ select pg_temp.bonbon('b1') $$, 'POKEMON_PAS_A_MOI', 'pas celui d''un autre');

select * from finish();
rollback;
