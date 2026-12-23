-- ════════════════════════════════════════════════════════════════════
--  garanties-marche.sql — la 0140, le marché des dresseurs
--
--  « toujours accepter », « le premier qui demande », « on peut céder
--  son starter, pas son dernier pokémon », « 30j + le bouton pour la
--  retirer avant ». — 23 décembre 2026.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(66);

insert into joueur (id, forum_user_id, pseudo, pokedollars) values
  ('a1400000-0000-0000-0000-000000000001', 914001, 'Anna',  1000),
  ('a1400000-0000-0000-0000-000000000002', 914002, 'Boris',  305),
  ('a1400000-0000-0000-0000-000000000003', 914003, 'Chloé', 5000);

--  Anna : son starter en équipe, un deuxième en équipe, un Obscur.
--  Boris : deux en équipe, un en boîte. Chloé : un seul.
insert into pokemon (id, joueur_id, espece_id, niveau, surnom, emplacement, position, boite_no, origine, obscur) values
  ('b1400000-0000-0000-0000-0000000000a1', 'a1400000-0000-0000-0000-000000000001',  37, 14, 'Braise', 'equipe', 1, 1, 'starter', false),
  ('b1400000-0000-0000-0000-0000000000a2', 'a1400000-0000-0000-0000-000000000001', 133,  5, null,     'equipe', 2, 1, 'capture', false),
  ('b1400000-0000-0000-0000-0000000000a3', 'a1400000-0000-0000-0000-000000000001', 129,  8, null,     'boite',  1, 1, 'capture', true),
  ('b1400000-0000-0000-0000-0000000000b1', 'a1400000-0000-0000-0000-000000000002', 140,  5, null,     'equipe', 1, 1, 'fossile', false),
  ('b1400000-0000-0000-0000-0000000000b2', 'a1400000-0000-0000-0000-000000000002', 359, 20, null,     'equipe', 2, 1, 'starter', false),
  ('b1400000-0000-0000-0000-0000000000b3', 'a1400000-0000-0000-0000-000000000002', 142,  5, null,     'boite',  7, 3, 'fossile', false),
  ('b1400000-0000-0000-0000-0000000000c1', 'a1400000-0000-0000-0000-000000000003',  77, 18, null,     'equipe', 1, 1, 'starter', false);

create function pg_temp.geste(message int, compte int, plus jsonb) returns jsonb as $$
  select marche_traiter(jsonb_build_object(
    'messageId', message, 'sujetId', 92, 'forumUserId', compte) || plus);
$$ language sql;
create function pg_temp.annonce(message int, compte int, pk text, plus jsonb) returns jsonb as $$
  select pg_temp.geste(message, compte, jsonb_build_object('quoi', 'annonce',
    'pokemonId', 'b1400000-0000-0000-0000-0000000000' || pk) || plus);
$$ language sql;
create function pg_temp.id(message int) returns text as $$
  select id::text from marche_annonce where message_id = message;
$$ language sql;
create function pg_temp.a_qui(pk text) returns text as $$
  select j.pseudo || ' ' || k.emplacement || ' ' || k.boite_no || ' ' || coalesce(k.position::text, '-')
    from pokemon k join joueur j on j.id = k.joueur_id
   where k.id = ('b1400000-0000-0000-0000-0000000000' || pk)::uuid;
$$ language sql;
create function pg_temp.sous(compte int) returns int as $$
  select pokedollars from joueur where forum_user_id = compte;
$$ language sql;
create function pg_temp.etats() returns text as $$
  select coalesce(string_agg((m->>'messageId') || ':' || (m->>'etat'), ' ' order by (m->>'messageId')::int), '')
    from jsonb_array_elements(marche_du_sujet(jsonb_build_object('sujetId', 92, 'messages',
      (select jsonb_agg(n) from generate_series(9001, 9099) n)))->'messages') m;
$$ language sql;

-- ── on annonce ─────────────────────────────────────────────────────
select is(pg_temp.annonce(9001, 914001, 'a1', '{"sorte":"echange","voeuEspeceId":140,"voeuNiveau":5,"mot":"Il est doux."}')->>'etat',
  'annoncee', 'ON PEUT PROPOSER SON STARTER');
select is(jsonb_array_length(marche_du_sujet('{"sujetId":92}')->'annonces'), 1, 'et il est au tableau');
select is(marche_du_sujet('{"sujetId":92}')->'annonces'->0->>'voeuEspece', 'Kabuto', 'avec ce qu''elle cherche');
select is(marche_du_sujet('{"sujetId":92}')->'annonces'->0->'carte'->>'surnom', 'Braise', 'et son surnom');
select is(marche_du_sujet('{"sujetId":93}')->'annonces', '[]'::jsonb, 'un autre sujet n''en montre rien');
select ok((select expire_le = cree_le + interval '30 days' from marche_annonce where message_id = 9001),
  'L''ANNONCE TIENT TRENTE JOURS');
select is(pg_temp.annonce(9002, 914001, 'a1', '{"sorte":"don"}')->>'motif', 'AU_MARCHE',
  'UN POKÉMON, UNE ANNONCE');
select is(pg_temp.annonce(9003, 914001, 'a3', '{"sorte":"don"}')->>'motif', 'OBSCUR',
  'UN OBSCUR NE CHANGE PAS DE MAINS');
select is(pg_temp.annonce(9004, 914001, 'b1', '{"sorte":"don"}')->>'motif', 'PAS_LE_TIEN',
  'ON N''ANNONCE PAS LE POKÉMON D''UN AUTRE');
select is(pg_temp.annonce(9005, 914003, 'c1', '{"sorte":"don"}')->>'motif', 'DERNIER',
  'ON NE CÈDE PAS SON DERNIER POKÉMON, starter ou pas');
select is(pg_temp.annonce(9006, 914001, 'a2', '{"sorte":"vente","prix":0}')->>'motif', 'PRIX',
  'UNE VENTE A UN PRIX');
select throws_like($$select pg_temp.annonce(9007, 999999, 'a2', '{"sorte":"don"}')$$, 'COMPTE_NON_LIE%',
  'UN COMPTE SANS FICHE LÈVE, la relève sait quoi en dire');

-- ── la pension ne le prend pas ─────────────────────────────────────
insert into pension_gerance (sujet_id, tarif) values (914028, 100);
select is(confier_un_pokemon('{"sujetId":914028,"messageId":9008,"joueurId":"a1400000-0000-0000-0000-000000000001","pokemonId":"b1400000-0000-0000-0000-0000000000a1"}')->>'raison',
  'AU_MARCHE', 'UN POKÉMON ANNONCÉ NE PART PAS EN PENSION');

-- ── on propose ─────────────────────────────────────────────────────
select is(pg_temp.geste(9010, 914001, jsonb_build_object('quoi','propose','annonceId',pg_temp.id(9001),'pokemonId','b1400000-0000-0000-0000-0000000000a2'))->>'motif',
  'C_EST_LA_TIENNE', 'ON N''ÉCHANGE PAS AVEC SOI-MÊME');
select is(pg_temp.geste(9011, 914003, jsonb_build_object('quoi','propose','annonceId',pg_temp.id(9001),'pokemonId','b1400000-0000-0000-0000-0000000000c1'))->>'motif',
  'DERNIER', 'NI AVEC SON DERNIER POKÉMON');
select is(pg_temp.geste(9012, 914002, jsonb_build_object('quoi','propose','annonceId',pg_temp.id(9001),'pokemonId','b1400000-0000-0000-0000-0000000000b1'))->>'etat',
  'proposee', 'Boris propose le Kabuto demandé');
select is(pg_temp.a_qui('b1'), 'Boris equipe 1 1', 'ET RIEN NE BOUGE : IL FAUT TOUJOURS ACCEPTER');
select is(pg_temp.geste(9013, 914002, jsonb_build_object('quoi','propose','annonceId',pg_temp.id(9001),'pokemonId','b1400000-0000-0000-0000-0000000000b3'))->>'etat',
  'proposee', 'IL PEUT AUSSI PROPOSER AUTRE CHOSE que ce qui est demandé');
select is(marche_du_sujet('{"sujetId":92}')->'annonces'->0->>'propositions', '2', 'le tableau en compte deux');
select is((select m->>'reponseDe' from jsonb_array_elements(marche_du_sujet('{"sujetId":92,"messages":[9012]}')->'messages') m),
  '914001', 'et la page sait à qui de répondre');
select is(pg_temp.geste(9014, 914002, jsonb_build_object('quoi','prend','annonceId',pg_temp.id(9001)))->>'motif',
  'C_EST_UN_ECHANGE', 'UN ÉCHANGE NE SE PREND PAS SANS RIEN DONNER');

-- ── elle répond ────────────────────────────────────────────────────
select is(pg_temp.geste(9020, 914002, '{"quoi":"repond","propositionId":9012,"reponse":"accepte"}')->>'motif',
  'PAS_TON_ANNONCE', 'SEULE LA PROPRIÉTAIRE RÉPOND');
select is(pg_temp.geste(9021, 914001, '{"quoi":"repond","propositionId":9012,"reponse":"refuse"}')->>'etat',
  'refusee', 'elle peut refuser');
select is(pg_temp.geste(9022, 914001, '{"quoi":"repond","propositionId":9012,"reponse":"accepte"}')->>'motif',
  'DEJA_REPONDU', 'et ne revient pas dessus');

update pokemon set obscur = true where id = 'b1400000-0000-0000-0000-0000000000b3';
savepoint avant;
select is(pg_temp.geste(9023, 914001, '{"quoi":"repond","propositionId":9013,"reponse":"accepte"}')->>'motif',
  'PLUS_PROPOSABLE', 'TOUT EST REVÉRIFIÉ AU MOMENT D''ACCEPTER');
rollback to avant;
update pokemon set obscur = false where id = 'b1400000-0000-0000-0000-0000000000b3';

create temp table recu as
  select pg_temp.geste(9024, 914001, '{"quoi":"repond","propositionId":9013,"reponse":"accepte"}') as v;
select is((select v->>'etat' from recu), 'echange', 'elle accepte la seconde');
select is(pg_temp.a_qui('a1'), 'Boris boite 3 7', 'GOUPIX PREND LA CASE DE PTÉRA');
select is(pg_temp.a_qui('b3'), 'Anna equipe 1 1', 'ET PTÉRA CELLE DE GOUPIX');
select is((select v->'ouRecue'->>'equipe' from recu), 'true', 'le reçu sait où');
select is((select surnom || ' ' || niveau || ' ' || origine from pokemon where id = 'b1400000-0000-0000-0000-0000000000a1'),
  'Braise 14 echange', 'SON SURNOM ET SON NIVEAU LE SUIVENT, et le carnet dira « Reçu le »');
select ok((select attrape_le is not null from pokedex where joueur_id = 'a1400000-0000-0000-0000-000000000002' and espece_id = 37),
  'LE POKÉDEX DE BORIS LE CONNAÎT');
select is(pg_temp.geste(9024, 914001, '{"quoi":"repond","propositionId":9013,"reponse":"accepte"}') - 'deja',
  (select v - 'deja' from recu), 'RELU, LE MESSAGE REND LE MÊME VERDICT');
select is(pg_temp.a_qui('a1'), 'Boris boite 3 7', 'et n''échange pas deux fois');
select is(marche_du_sujet('{"sujetId":92}')->'annonces', '[]'::jsonb, 'l''annonce a quitté le tableau');

-- ── on vend ────────────────────────────────────────────────────────
select is(pg_temp.annonce(9030, 914001, 'a2', '{"sorte":"vente","prix":300,"voeuEspeceId":140}')->>'etat', 'annoncee', 'Évoli à 300');
select ok((select voeu_espece is null from marche_annonce where message_id = 9030), 'une vente n''a pas de souhait');
update joueur set pokedollars = 299 where forum_user_id = 914002;
select is(pg_temp.geste(9031, 914002, jsonb_build_object('quoi','prend','annonceId',pg_temp.id(9030))) - 'deja',
  '{"etat":"refus","motif":"ARGENT_INSUFFISANT","prix":300,"solde":299}'::jsonb, 'SANS L''ARGENT, RIEN NE PART');
update joueur set pokedollars = 305 where forum_user_id = 914002;
select is(pg_temp.geste(9032, 914002, jsonb_build_object('quoi','prend','annonceId',pg_temp.id(9030)))->>'etat',
  'vendu', 'LE PREMIER QUI DEMANDE');
select is(pg_temp.geste(9033, 914003, jsonb_build_object('quoi','prend','annonceId',pg_temp.id(9030)))->>'motif',
  'ANNONCE_CLOSE', 'LE SECOND ARRIVE TROP TARD');
select is(pg_temp.sous(914002) || ' ' || pg_temp.sous(914001), '5 1300', 'L''ARGENT CHANGE DE MAINS, sans se perdre');
select is(pg_temp.a_qui('a2'), 'Boris boite 1 1', 'et Évoli l''attend dans sa première case libre');
select is(pg_temp.geste(9032, 914002, jsonb_build_object('quoi','prend','annonceId',pg_temp.id(9030)))->>'deja', 'true', 'relu');
select is(pg_temp.sous(914002), 5, 'ON NE PAIE PAS DEUX FOIS');

-- ── on donne ───────────────────────────────────────────────────────
select is(pg_temp.annonce(9040, 914002, 'b1', '{"sorte":"don","prix":50}')->>'etat', 'annoncee', 'un don');
select ok((select prix is null from marche_annonce where message_id = 9040), 'UN DON N''A PAS DE PRIX');
select is(pg_temp.geste(9041, 914003, jsonb_build_object('quoi','prend','annonceId',pg_temp.id(9040)))->>'etat', 'donne', 'Chloé le demande');
select is(pg_temp.sous(914003), 5000, 'et ne paie rien');

-- ── deux ventes ne laissent pas les mains vides ────────────────────
select is(pg_temp.annonce(9050, 914003, 'c1', '{"sorte":"vente","prix":10}')->>'etat', 'annoncee', 'Chloé en a deux, elle en vend un');
select is(pg_temp.annonce(9051, 914003, 'b1', '{"sorte":"vente","prix":10}')->>'motif', 'DERNIER',
  'LE SECOND EST DEVENU SON DERNIER');

-- ── on retire, et le temps passe ───────────────────────────────────
select is(pg_temp.geste(9060, 914002, jsonb_build_object('quoi','retire','annonceId',pg_temp.id(9050)))->>'motif',
  'PAS_TON_ANNONCE', 'ON NE RETIRE QUE LA SIENNE');
select is(pg_temp.geste(9061, 914003, jsonb_build_object('quoi','retire','annonceId',pg_temp.id(9050)))->>'etat', 'retiree', 'elle la retire');
select is(pg_temp.annonce(9062, 914003, 'c1', '{"sorte":"don"}')->>'etat', 'annoncee', 'et peut le reproposer');
update marche_annonce set expire_le = now() - interval '1 minute' where message_id = 9062;
select is(marche_du_sujet('{"sujetId":92}')->'annonces', '[]'::jsonb, 'TRENTE JOURS PASSÉS, ELLE N''EST PLUS AU TABLEAU');
select is(pg_temp.geste(9063, 914002, jsonb_build_object('quoi','prend','annonceId',pg_temp.id(9062)))->>'motif', 'ANNONCE_CLOSE', 'ni à prendre');
select is(pg_temp.etats(),
  '9001:conclue 9002:refus 9003:refus 9004:refus 9005:refus 9006:refus 9010:refus 9011:refus 9012:refusee 9013:acceptee 9014:refus 9020:refus 9021:refusee 9022:refus 9024:echange 9030:conclue 9031:refus 9032:vendu 9033:refus 9040:conclue 9041:donne 9050:retiree 9051:refus 9060:refus 9061:retiree 9062:perimee 9063:refus',
  'CHAQUE MESSAGE DE LA PAGE SAIT OÙ IL EN EST');

-- ── plusieurs gestes dans un message (0141) ────────────────────────
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, boite_no) values
  ('b1400000-0000-0000-0000-0000000000d1', 'a1400000-0000-0000-0000-000000000002', 191, 3, 'boite', 20, 5),
  ('b1400000-0000-0000-0000-0000000000d2', 'a1400000-0000-0000-0000-000000000002', 179, 4, 'boite', 21, 5);
select is(pg_temp.annonce(9070, 914002, 'd1', '{"rang":1,"sorte":"vente","prix":40}')->>'etat', 'annoncee', 'un à la vente');
select is(pg_temp.annonce(9070, 914002, 'd2', '{"rang":2,"sorte":"echange"}')->>'etat', 'annoncee', 'ET UN À L''ÉCHANGE, DANS LE MÊME MESSAGE');
select is(pg_temp.annonce(9070, 914002, 'd2', '{"rang":2,"sorte":"echange"}')->>'deja', 'true', 'relu, le second est reconnu');
select is((select string_agg(a->>'sorte', ' ') from jsonb_array_elements(marche_du_sujet('{"sujetId":92}')->'annonces') a),
  'vente echange', 'les deux sont au tableau, dans l''ordre du message');
create temp table deux as select rang, id from marche_annonce where message_id = 9070;
select is(pg_temp.geste(9071, 914001, jsonb_build_object('rang',1,'quoi','prend','annonceId',(select id from deux where rang = 1)))->>'etat', 'vendu', 'Anna en achète un');
select is(pg_temp.geste(9071, 914001, jsonb_build_object('rang',2,'quoi','propose','annonceId',(select id from deux where rang = 2),'pokemonId','b1400000-0000-0000-0000-0000000000b3'))->>'etat', 'proposee', 'ET PROPOSE UN ÉCHANGE POUR L''AUTRE');
select is(pg_temp.geste(9072, 914002, '{"quoi":"repond","propositionId":9071,"reponse":"accepte"}')->>'motif', 'PROPOSITION_INCONNUE',
  'LE PREMIER RANG DE CE MESSAGE N''EST PAS UNE PROPOSITION');
select is(pg_temp.geste(9073, 914002, '{"quoi":"repond","propositionId":9071,"propositionRang":2,"reponse":"accepte"}')->>'etat', 'echange', 'le second, si');
select is((select string_agg((m->>'rang') || ':' || (m->>'etat'), ' ' order by m->>'rang')
  from jsonb_array_elements(marche_du_sujet('{"sujetId":92,"messages":[9071]}')->'messages') m),
  '1:vendu 2:acceptee', 'CHAQUE GESTE A SON ÉTAT');
select is(pg_temp.a_qui('d2'), 'Anna equipe 1 1', 'et le Pokémon a bien suivi');

select is(mon_marche('{}'), null, 'SANS CONNEXION, PAS DE POKÉMON À CÉDER');
select * from finish();
rollback;
