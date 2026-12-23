-- ════════════════════════════════════════════════════════════════════
--  garanties-hors-rp.sql — la 0145
--
--  « Ramener un fossile à la vie ne doit pas non plus apparaître dans
--  "Mes RP" » — 23 décembre 2026.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(6);

insert into joueur (id, forum_user_id, pseudo) values
  ('dddd0145-0000-0000-0000-000000000001', 914501, 'Paléontologue');

--  Rangé avant la 0145 : le laboratoire, et un vrai RP dans le même forum.
insert into rp (joueur_id, sujet_id, titre, forum_id, etat) values
  ('dddd0145-0000-0000-0000-000000000001', 99, 'Ramener un fossile à la vie', 25, 'en-cours'),
  ('dddd0145-0000-0000-0000-000000000001', 914551, 'Un RP au laboratoire', 25, 'en-cours')
    on conflict do nothing;

select ok(not est_un_rp(99, 25),
  'RAMENER UN FOSSILE À LA VIE N''EST PAS UN RP, bien que rangé dans le Laboratoire');
select ok(est_un_rp(914551, 25),
  'MAIS LE FORUM DU LABORATOIRE GARDE SES VRAIS RP');

select relever_les_rp(jsonb_build_object(
  'joueurId', 'dddd0145-0000-0000-0000-000000000001',
  'sujets', jsonb_build_array(
    jsonb_build_object('sujetId', 99, 'forumId', 25, 'titre', 'Ramener un fossile à la vie'),
    jsonb_build_object('sujetId', 914551, 'forumId', 25, 'titre', 'Un RP au laboratoire'))));

select is(
  (select string_agg(titre, ', ' order by titre) from rp
    where joueur_id = 'dddd0145-0000-0000-0000-000000000001'),
  'Un RP au laboratoire',
  'LA RELÈVE NE LE RANGE PAS, même quand le joueur y a écrit');

select is(
  (select count(*)::int from rp where sujet_id = 99 and etat <> 'en-cours'), 0,
  'et il ne reste nulle part, en pause ou terminé');

select ok(not has_table_privilege('authenticated', 'sujet_hors_rp', 'select'),
  'la liste reste dans la base');
select ok(not has_table_privilege('anon', 'sujet_hors_rp', 'select'),
  'pour les invités aussi');

select * from finish();
rollback;
