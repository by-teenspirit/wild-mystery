-- ════════════════════════════════════════════════════════════════════
--  garanties-seuls-les-rp.sql — la 0144
--
--  « le plus c'est vraiment d'avoir ce qu'il y a dans les zones
--  sauvages, explorer le monde et les villes » — 23 décembre 2026.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(14);

insert into joueur (id, forum_user_id, pseudo) values
  ('dddd0144-0000-0000-0000-000000000001', 914401, 'Scribe');

insert into pension_gerance (gerant_id, sujet_id, tarif)
values (null, 914450, 0)
    on conflict (sujet_id) where fermee_le is null do nothing;

--  Rangées avant la 0144 : une pension mise « en pause », un pré-lien.
insert into rp (joueur_id, sujet_id, titre, forum_id, etat) values
  ('dddd0144-0000-0000-0000-000000000001', 914450, 'Une pension', 14, 'en-pause'),
  ('dddd0144-0000-0000-0000-000000000001', 914451, 'Un pré-lien', 6, 'en-cours'),
  ('dddd0144-0000-0000-0000-000000000001', 914452, 'Un RP en forêt', 9, 'en-cours');

create function pg_temp.sujet(id int, forum int, titre text) returns jsonb as $$
  select jsonb_build_object('sujetId', id, 'forumId', forum, 'titre', titre,
    'participants', jsonb_build_array(jsonb_build_object('id', 914402, 'pseudo', 'Voisin')));
$$ language sql;

select ok(est_un_rp(1, 9), 'UNE ZONE SAUVAGE EST UN LIEU DE RP');
select ok(est_un_rp(1, 14), 'UNE VILLE AUSSI');
select ok(est_un_rp(1, 71), 'ET LE TOUR DU MONDE');
select ok(not est_un_rp(914450, 14), 'MAIS PAS UNE PENSION, même rangée dans une ville');
select ok(not est_un_rp(92, 3), 'NI LE MARCHÉ DE RHODE, sous la Station Service');
select ok(not est_un_rp(1, 6), 'NI LES PRÉ-LIENS');
select ok(not est_un_rp(1, 45), 'NI LES CARTES DRESSEUR');
select ok(est_un_rp(1, 0), 'UN FORUM QUE LA PAGE N''A PAS DONNÉ GARDE SON SUJET');

select is(
  (relever_les_rp(jsonb_build_object(
    'joueurId', 'dddd0144-0000-0000-0000-000000000001',
    'sujets', jsonb_build_array(
      pg_temp.sujet(914450, 14, 'Une pension'),
      pg_temp.sujet(914453, 3, 'Transactions entre dresseurs'),
      pg_temp.sujet(914454, 45, 'Carte dresseur'),
      pg_temp.sujet(914452, 9, 'Un RP en forêt'),
      pg_temp.sujet(914455, 71, 'Un RP au loin')))) ->> 'ecrits')::integer,
  2,
  'LA RELÈVE N''ÉCRIT QUE LES RP');

select is(
  (select count(*)::int from rp_participant where sujet_id in (914450, 914453, 914454)),
  0,
  'ET NE NOTE PERSONNE AILLEURS');

--  Ce que fait la migration elle-même pour les lignes d'avant.
delete from rp where not est_un_rp(sujet_id, forum_id);

select is(
  (select string_agg(titre, ', ' order by titre) from rp
    where joueur_id = 'dddd0144-0000-0000-0000-000000000001'),
  'Un RP au loin, Un RP en forêt',
  'CE QUI ÉTAIT RANGÉ ET N''EST PAS UN RP S''EN VA, même « en pause »');

select ok(not has_table_privilege('authenticated', 'forum_de_rp', 'select'),
  'la liste des forums de RP reste dans la base');
select ok(not has_function_privilege('authenticated', 'est_un_rp(integer, integer)', 'execute'),
  'et la fonction ne s''appelle pas depuis le navigateur');
select hasnt_table('forum_hors_rp', 'LA LISTE DES EXCLUSIONS DE LA 0142 EST PARTIE');

select * from finish();
rollback;
