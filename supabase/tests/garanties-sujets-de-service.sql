-- ════════════════════════════════════════════════════════════════════
--  garanties-sujets-de-service.sql — la 0142
--
--  « les sujets comme la pension ou ceux du marché de rhode, on va pas
--  les mettre » — 23 décembre 2026.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(9);

insert into joueur (id, forum_user_id, pseudo) values
  ('dddd0142-0000-0000-0000-000000000001', 914201, 'Scribe de service');

insert into pension_gerance (gerant_id, sujet_id, tarif)
values (null, 914250, 0)
    on conflict (sujet_id) where fermee_le is null do nothing;

--  Une ligne rangée avant la 0142, et mise « en pause » par la personne.
insert into rp (joueur_id, sujet_id, titre, forum_id, etat)
values ('dddd0142-0000-0000-0000-000000000001', 914250, 'Une pension', 14, 'en-pause');

create function pg_temp.sujet(id int, forum int, titre text) returns jsonb as $$
  select jsonb_build_object('sujetId', id, 'forumId', forum, 'titre', titre,
    'participants', jsonb_build_array(jsonb_build_object('id', 914202, 'pseudo', 'Voisin')));
$$ language sql;

select ok(est_un_sujet_de_service(914250, 14), 'UNE PENSION EST UN SUJET DE SERVICE, même rangée dans une ville');
select ok(est_un_sujet_de_service(92, 3), 'UN SUJET DU MARCHÉ DE RHODE AUSSI');
select ok(not est_un_sujet_de_service(914260, 14), 'un sujet d''une ville, sans pension, n''en est pas un');

select is(
  (relever_les_rp(jsonb_build_object(
    'joueurId', 'dddd0142-0000-0000-0000-000000000001',
    'sujets', jsonb_build_array(
      pg_temp.sujet(914250, 14, 'Une pension'),
      pg_temp.sujet(914251, 3, 'Transactions entre dresseurs'),
      pg_temp.sujet(914260, 14, 'Un vrai RP')))) ->> 'ecrits')::integer,
  1,
  'LA RELÈVE N''ÉCRIT QUE LE RP');

select is(
  (select string_agg(titre, ', ' order by titre) from rp
    where joueur_id = 'dddd0142-0000-0000-0000-000000000001'),
  'Un vrai RP, Une pension',
  'elle ne touche pas à une ligne déjà là qu''elle n''a pas écrite');

select is(
  (select count(*)::int from rp_participant where sujet_id in (914250, 914251)),
  0,
  'ET NE NOTE PERSONNE SUR UN SUJET DE SERVICE');

--  Ce que fait la migration elle-même pour les lignes d'avant.
delete from rp where est_un_sujet_de_service(sujet_id, forum_id);

select is(
  (select string_agg(titre, ', ' order by titre) from rp
    where joueur_id = 'dddd0142-0000-0000-0000-000000000001'),
  'Un vrai RP',
  'LA PENSION RANGÉE AVANT S''EN VA, même « en pause »');

select ok(not has_table_privilege('authenticated', 'forum_hors_rp', 'select'),
  'la liste des forums de service reste dans la base');
select ok(not has_function_privilege('authenticated', 'est_un_sujet_de_service(integer, integer)', 'execute'),
  'et la fonction ne s''appelle pas depuis le navigateur');

select * from finish();
rollback;
