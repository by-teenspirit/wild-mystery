-- ════════════════════════════════════════════════════════════════════
--  garanties-miracle.sql — la 0149, l'échange miracle (t93)
--
--  « pouvoir échanger 1 de ses pokémons tous les 15j, le MJ passe après
--  notre demande » — 23 décembre 2026.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(33);

insert into joueur (id, forum_user_id, pseudo, palier) values
  ('a1490000-0000-0000-0000-000000000001', 914901, 'Anna',  1),
  ('a1490000-0000-0000-0000-000000000002', 914902, 'Boris', 2),
  ('a1490000-0000-0000-0000-000000000003', 914903, 'Chloé', 1);

--  Anna : son starter en équipe, un deuxième en équipe, un Obscur en
--  boîte, un en boîte 2 case 5. Boris : deux. Chloé : un seul.
insert into pokemon (id, joueur_id, espece_id, niveau, surnom, emplacement, position, boite_no, origine, obscur) values
  ('b1490000-0000-0000-0000-0000000000a1', 'a1490000-0000-0000-0000-000000000001',  37, 14, 'Braise', 'equipe', 1, 1, 'starter', false),
  ('b1490000-0000-0000-0000-0000000000a2', 'a1490000-0000-0000-0000-000000000001', 133,  5, null,     'equipe', 2, 1, 'capture', false),
  ('b1490000-0000-0000-0000-0000000000a3', 'a1490000-0000-0000-0000-000000000001', 129,  8, null,     'boite',  1, 1, 'capture', true),
  ('b1490000-0000-0000-0000-0000000000a4', 'a1490000-0000-0000-0000-000000000001',  41,  9, null,     'boite',  5, 2, 'capture', false),
  ('b1490000-0000-0000-0000-0000000000b1', 'a1490000-0000-0000-0000-000000000002', 140,  5, null,     'equipe', 1, 1, 'fossile', false),
  ('b1490000-0000-0000-0000-0000000000b2', 'a1490000-0000-0000-0000-000000000002', 359, 20, null,     'equipe', 2, 1, 'starter', false),
  ('b1490000-0000-0000-0000-0000000000c1', 'a1490000-0000-0000-0000-000000000003',  77, 18, null,     'equipe', 1, 1, 'starter', false);

--  UN TIRAGE PAR PALIER, comme la relève les passe.
create function pg_temp.tirages() returns jsonb as $$
  select '{"1":{"especeId":16,"niveau":4,"sexe":"f","chromatique":false,"nature":"Jovial","talentId":0},
           "2":{"especeId":25,"niveau":27,"sexe":"m","chromatique":true,"nature":"Calme","talentId":0},
           "3":{"especeId":248,"niveau":55,"sexe":"m","chromatique":false,"nature":"Brave","talentId":0}}'::jsonb;
$$ language sql;
create function pg_temp.demande(message int, compte int, pk text) returns jsonb as $$
  select miracle_echanger(jsonb_build_object(
    'messageId', message, 'sujetId', 93, 'forumUserId', compte,
    'pokemonId', 'b1490000-0000-0000-0000-0000000000' || pk, 'tirages', pg_temp.tirages()));
$$ language sql;
create function pg_temp.vieillir(compte int, jours int) returns void as $$
  update miracle set fait_le = fait_le - make_interval(days => jours)
   where joueur_id = (select id from joueur where forum_user_id = compte);
$$ language sql;
create function pg_temp.place(pk uuid) returns text as $$
  select emplacement || ' ' || boite_no || ' ' || coalesce(position::text, '-') from pokemon where id = pk;
$$ language sql;

-- ── ce qu'on ne peut pas envoyer ───────────────────────────────────
select is(pg_temp.demande(9301, 914901, 'a3')->>'motif', 'OBSCUR', 'UN OBSCUR NE PART PAS');
select is(pg_temp.demande(9302, 914901, 'b1')->>'motif', 'PAS_LE_TIEN', 'NI LE POKÉMON D''UN AUTRE');
select is(pg_temp.demande(9303, 914903, 'c1')->>'motif', 'DERNIER', 'NI SON DERNIER, starter ou pas');
select is(miracle_echanger('{"messageId":9304,"sujetId":93,"forumUserId":914901,"pokemonId":"pas-un-uuid","tirages":{}}')->>'motif',
  'PAS_LE_TIEN', 'un identifiant abîmé ne lève pas');
select throws_like($$select pg_temp.demande(9305, 999999, 'a1')$$, 'COMPTE_NON_LIE%',
  'UN COMPTE SANS FICHE LÈVE, la relève sait quoi en dire');
select is(pg_temp.demande(9301, 914901, 'a1')->>'motif', 'OBSCUR',
  'UN MESSAGE NE COMPTE QU''UNE FOIS : relu, il redit son verdict');
select is((select count(*)::int from pokemon where joueur_id = 'a1490000-0000-0000-0000-000000000001'), 4,
  'un refus ne touche à rien');

--  En pension, en combat, au marché.
insert into pension_gerance (sujet_id, tarif) values (914928, 100);
select ok((confier_un_pokemon('{"sujetId":914928,"messageId":9306,"joueurId":"a1490000-0000-0000-0000-000000000002","pokemonId":"b1490000-0000-0000-0000-0000000000b1"}')->>'confie')::boolean,
  '(Boris met son Kabuto en pension)');
select is(pg_temp.demande(9307, 914902, 'b1')->>'motif', 'EN_PENSION', 'NI UN POKÉMON EN PENSION');
select is(marche_traiter('{"messageId":9308,"sujetId":92,"forumUserId":914901,"quoi":"annonce","sorte":"don","pokemonId":"b1490000-0000-0000-0000-0000000000a2"}')->>'etat',
  'annoncee', '(Anna annonce son Évoli au marché)');
select is(pg_temp.demande(9309, 914901, 'a2')->>'motif', 'AU_MARCHE', 'NI UN POKÉMON ANNONCÉ AU MARCHÉ');

-- ── l'échange ──────────────────────────────────────────────────────
select is(pg_temp.demande(9310, 914901, 'a1')->>'etat', 'echange', 'LE STARTER PEUT PARTIR');
select ok(not exists (select 1 from pokemon where id = 'b1490000-0000-0000-0000-0000000000a1'),
  'CELUI QU''ON ENVOIE PART VRAIMENT');
select is((select verdict->'donne'->>'surnom' from miracle where message_id = 9310), 'Braise',
  'et ce qu''il était reste écrit');
select is((select espece_id || ' ' || niveau || ' ' || sexe || ' ' || nature from pokemon
            where capture_dans = 9310), '16 4 f Jovial',
  'LE TIRAGE DU PALIER DU JOUEUR, à son niveau de zone');
select is((select origine from pokemon where capture_dans = 9310), 'miracle', 'il le dit dans le carnet');
select is((select pg_temp.place(id) from pokemon where capture_dans = 9310), 'equipe 1 1',
  'IL PREND SA PLACE : même équipe, même rang');
select ok((select count(*) > 0 from pokemon_capacite c join pokemon k on k.id = c.pokemon_id
            where k.capture_dans = 9310), 'il arrive avec ses attaques');
select ok(exists (select 1 from pokedex where joueur_id = 'a1490000-0000-0000-0000-000000000001'
                  and espece_id = 16 and attrape_le is not null), 'il entre au pokédex');
select is(pg_temp.demande(9310, 914901, 'a1')->'recu'->>'especeId', '16',
  'RELU, LE MESSAGE NE DONNE PAS UN SECOND POKÉMON');
select is((select count(*)::int from pokemon where capture_dans = 9310), 1, 'un seul');

-- ── les quinze jours ───────────────────────────────────────────────
select is(pg_temp.demande(9311, 914901, 'a4')->>'motif', 'TROP_TOT', 'PAS DEUX EN QUINZE JOURS');
select ok((pg_temp.demande(9311, 914901, 'a4')->>'prochain')::timestamptz > now() + interval '14 days',
  'et le refus dit quand revenir');
select ok(miracle_prochain('a1490000-0000-0000-0000-000000000001') is not null, 'la page le sait aussi');
select ok(true, '(on recule le dernier échange d''Anna de quinze jours)') from (select pg_temp.vieillir(914901, 15)) x;
select is(pg_temp.demande(9312, 914901, 'a4')->>'etat', 'echange', 'QUINZE JOURS APRÈS, ÇA REPASSE');
select is((select pg_temp.place(id) from pokemon where capture_dans = 9312), 'boite 2 5',
  'en boîte : même boîte, même case');

--  UN REFUS NE COÛTE RIEN : Boris a été refusé (pension), il échange.
select is(pg_temp.demande(9313, 914902, 'b2')->>'etat', 'echange',
  'UNE DEMANDE REFUSÉE NE COMPTE PAS DANS LES QUINZE JOURS');
select is((select espece_id || ' ' || niveau || ' ' || chromatique from pokemon where capture_dans = 9313),
  '25 27 true', 'BORIS EST AU PALIER 2 : il reçoit le tirage du palier 2');

-- ── la page ────────────────────────────────────────────────────────
select is(mon_miracle('{"forumUserId":914901}'), null, 'SANS SESSION, la page ne lit rien de personne');

update joueur set auth_id = 'e1490000-0000-0000-0000-000000000001'
 where id = 'a1490000-0000-0000-0000-000000000001';
select set_config('request.jwt.claims', '{"sub":"e1490000-0000-0000-0000-000000000001"}', true);
select ok((mon_miracle('{"forumUserId":914901}')->>'prochain')::timestamptz > now(),
  'CONNECTÉE, ELLE LIT LE JOUR DU PROCHAIN ÉCHANGE');
select is((select string_agg(x->>'espece' || ':' || coalesce(x->>'empeche', '-'), ' ' order by x->>'espece' collate "C")
             from jsonb_array_elements(mon_miracle('{"forumUserId":914901}')->'pokemon') x),
  'Magicarpe:OBSCUR Roucool:- Roucool:- Évoli:AU_MARCHE',
  'et ses Pokémon, avec ce qui empêche chacun de partir');
select is(mon_miracle('{"forumUserId":914902}')->>'forumUserId', '914901',
  'LE PERSONNAGE D''UN AUTRE COMPTE NE SE LIT PAS : on retombe sur le sien');

select * from finish();
rollback;
