-- ════════════════════════════════════════════════════════════════════
--  garanties-paliers.sql — la 0185
-- ════════════════════════════════════════════════════════════════════
begin;
select plan(27);

insert into joueur (id, forum_user_id, pseudo, groupe, dote_le, auth_id) values
  ('dddd0185-0000-0000-0000-000000000001', 918501, 'Ana', 'hardi', now() - interval '4 months', null),
  ('dddd0185-0000-0000-0000-000000000002', 918502, 'Bo', 'brave', now() - interval '4 months', null),
  ('dddd0185-0000-0000-0000-000000000003', 918503, 'Sans groupe', null, now() - interval '9 years', null),
  ('dddd0185-0000-0000-0000-000000000004', 918504, 'La cheffe', 'doux', now(), 'dddd0185-0000-0000-0000-0000000000aa');
insert into staff (forum_user_id, pseudo) values (918504, 'La cheffe');

create function pg_temp.ana() returns uuid as
  $$ select 'dddd0185-0000-0000-0000-000000000001'::uuid $$ language sql;
create function pg_temp.bo() returns uuid as
  $$ select 'dddd0185-0000-0000-0000-000000000002'::uuid $$ language sql;
create function pg_temp.faire(j uuid, combien int) returns void as $$
  insert into jalon (joueur_id, clef)
  select j, x->>'clef' from (
    select x from jsonb_array_elements(palier_du_joueur(j)->'objectifs') with ordinality as t(x, n)
     order by n limit combien) s
  on conflict do nothing;
$$ language sql;

-- ── les réponses ────────────────────────────────────────────────────
insert into rp (joueur_id, sujet_id, titre, forum_id, ordre, dernier_message) values
  (pg_temp.ana(), 918001, 'Un', (select min(id) from zone), 1, 50),
  (pg_temp.ana(), 918002, 'Deux', (select min(id) from zone), 2, null);
select is((select x from jsonb_array_elements(rp_a_compter('{"auPlus":50}')) x where x->>'sujetId' = '918001'),
  '{"sujetId":918001,"depuis":0,"dernier":50}'::jsonb, 'un RP jamais lu est à compter');
select is(noter_les_reponses('{"sujetId":918001,"messages":[
  {"id":41,"auteurId":918501,"mots":300},{"id":42,"auteurId":918501,"mots":299},
  {"id":43,"auteurId":1,"mots":900}]}'), 1, 'trois cents mots, et quelqu''un de connu');
select is(noter_les_reponses('{"sujetId":918001,"messages":[{"id":41,"auteurId":918501,"mots":500}]}'),
  0, 'relire ne recompte pas');
insert into releve_sujet (sujet_id, dernier_message) values (3918001, 50);
select ok(not exists (select 1 from jsonb_array_elements(rp_a_compter()) x where x->>'sujetId' = '918001'),
  'un sujet lu jusqu''au bout ne revient pas');

-- ── les mesures ─────────────────────────────────────────────────────
insert into registre (sujet_id, zone_id, joueur_id, message_id, type, charge, code)
select 918001, z.id, pg_temp.ana(), 918100 + e.n, 'croise',
       jsonb_build_object('especeId', e.id) || case when e.n = 1 then '{"rarete":"rare"}'::jsonb else '{}' end,
       'p' || e.n
  from (select min(id) as id from zone) z,
       (select id, row_number() over (order by id) as n from espece limit 3) e;
insert into fouille (message_id, sujet_id, joueur_id, zone_id, issue, objet_id)
select 918200 + n, 918001, pg_temp.ana(), (select min(id) from zone), i, o
  from (values (1, 'bredouille', null), (2, 'morceau', 990001), (3, 'fossile', 990001)) v(n, i, o);
create temp table m as select mesures_de_palier(pg_temp.ana()) as v;
select is((select v->>'reponses' from m), '1', 'les réponses');
select is((select v->>'especes_croisees' from m), '3', 'les espèces, dès la rencontre');
select is((select v->>'especes_meme_zone' from m), '3', 'dans une même zone');
select is((select v->>'peu_communs' from m), '1', 'ce qui n''est pas commun');
select is((select v->>'morceaux_de_fossile' from m), '4', 'un fossile entier vaut trois morceaux');
select is((select v->>'zones_fouillees' from m), '1', 'les zones fouillées');
select is((select v->>'retours_zone' from m), '1', 'deux sujets dans la même zone : un retour');

--  UN DUEL PERDU PAR ANA, gagné par Bo sans K.O. de son côté.
insert into combat (id, sujet_id, message_id, joueur_id, espece_id, niveau_sauvage, pv_sauvage, pv_sauvage_max,
                    pv_pokemon, pv_pokemon_max, tour, etat, clos_le, genre, adverse_joueur_id, a_qui)
values ('dddd0185-0000-0000-0000-0000000000c1', 918001, 918300, pg_temp.ana(), (select min(id) from espece), 5,
        9, 20, 0, 20, 3, 'defaite', now(), 'duel', pg_temp.bo(), pg_temp.bo());
insert into combat_tour (combat_id, message_id, numero, demande, recit, pv_joueur, pv_sauvage, fin) values
  ('dddd0185-0000-0000-0000-0000000000c1', 918301, 1, 'attaquer', '{}', 20, 9, null),
  ('dddd0185-0000-0000-0000-0000000000c1', 918302, 2, 'attaquer', '{}', 5, 9, null),
  ('dddd0185-0000-0000-0000-0000000000c1', 918303, 3, 'attaquer', '{}', 0, 9, 'defaite');
select is((select jsonb_build_array(x->'sans_ko', x->'duels_finis', x->'tours_de_combat', x->'combats_gagnes')
             from mesures_de_palier(pg_temp.bo()) x), '[1, 1, 2, 1]'::jsonb, 'le duel, vu du gagnant');
select is((select jsonb_build_array(x->'sans_ko', x->'duels_finis', x->'combats_gagnes')
             from mesures_de_palier(pg_temp.ana()) x), '[0, 1, 0]'::jsonb, 'et de celle qui a perdu');
update combat_tour set demande = 'renoncer' where message_id = 918303;
select is(mesures_de_palier(pg_temp.ana())->>'duels_finis', '0', 'abandonner n''est pas aller au bout');
select is(mesures_de_palier(pg_temp.bo())->>'duels_finis', '1', 'mais l''autre n''y perd rien');

-- ── monter ──────────────────────────────────────────────────────────
select is(jsonb_array_length(palier_du_joueur(pg_temp.ana())->'objectifs'), 10, 'dix objectifs');
select is(palier_du_joueur('dddd0185-0000-0000-0000-000000000003')->'vers', 'null'::jsonb,
  'sans groupe, on ne monte pas');
select pg_temp.faire(pg_temp.ana(), 9);
select is(paliers_appliquer()->>'nombre', '0', 'neuf sur dix ne suffisent pas');
select pg_temp.faire(pg_temp.ana(), 10);
update joueur set dote_le = now() - interval '2 months' where id = pg_temp.ana();
select is(paliers_appliquer()->>'nombre', '0', 'dix sur dix, mais avant trois mois');
update joueur set dote_le = now() - interval '4 months' where id = pg_temp.ana();
select is(paliers_appliquer()->'changements'->0->>'apres', '2', 'dix sur dix après trois mois : palier 2');
select is(paliers_appliquer()->>'nombre', '0', 'une seule fois');
select pg_temp.faire(pg_temp.ana(), 10);
select is(paliers_appliquer()->>'nombre', '0', 'le palier 3 attend douze mois');

--  LE COUP DE POUCE.
select pg_temp.faire(pg_temp.bo(), 8);
select is(paliers_appliquer()->>'nombre', '0', 'huit sur dix trop tôt');
update joueur set dote_le = now() - interval '10 months' where id = pg_temp.bo();
select is(paliers_appliquer()->>'nombre', '1', 'huit suffisent après neuf mois');

-- ── les missions ────────────────────────────────────────────────────
select throws_ok($$select noter_une_mission('{"forumUserId":918502,"clef":"mission-3-1"}')$$,
  'PAS_STAFF', 'un joueur ne note pas sa mission');
select set_config('request.jwt.claims', '{"sub":"dddd0185-0000-0000-0000-0000000000aa"}', true);
select is((select x->>'fait' from jsonb_array_elements(
    noter_une_mission('{"forumUserId":918502,"clef":"mission-3-1"}')->'objectifs') x
   where x->>'clef' = 'mission-3-1'), 'true', 'le staff la note');
select throws_ok($$select noter_une_mission('{"forumUserId":918502,"clef":"c3-reponses"}')$$,
  'MISSION_INCONNUE', 'et rien d''autre qu''une mission');

select * from finish();
rollback;
