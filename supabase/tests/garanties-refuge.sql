-- ════════════════════════════════════════════════════════════════════
--  garanties-refuge.sql — la 0155, le refuge de Rhode (t215)
--
--  « quand on vient demander un pokémon, on le paye et forcément, le MJ
--  doit passer pour valider. On va faire un achat par personnage par
--  mois » — 23 décembre 2026.
-- ════════════════════════════════════════════════════════════════════

begin;
select plan(36);

--  Anna palier 1, riche. Boris palier 2. Chloé palier 1, 50 ₽. Dora
--  palier 3, équipe pleine et aucune boîte.
insert into joueur (id, forum_user_id, pseudo, palier, pokedollars) values
  ('a1550000-0000-0000-0000-000000000001', 915501, 'Anna',  1, 1000),
  ('a1550000-0000-0000-0000-000000000002', 915502, 'Boris', 2, 1000),
  ('a1550000-0000-0000-0000-000000000003', 915503, 'Chloé', 1,   50),
  ('a1550000-0000-0000-0000-000000000004', 915504, 'Dora',  3, 1000);
update joueur set boites = 1 where forum_user_id = 915504;
insert into pokemon (joueur_id, espece_id, niveau, emplacement, position, boite_no, origine)
select 'a1550000-0000-0000-0000-000000000001', 16, 5, 'equipe', 1, 1, 'starter';
insert into pokemon (joueur_id, espece_id, niveau, emplacement, position, boite_no, origine)
select 'a1550000-0000-0000-0000-000000000004', 16, 5, 'equipe', n, 1, 'capture'
  from generate_series(1, 6) n;
insert into pokemon (joueur_id, espece_id, niveau, emplacement, position, boite_no, origine)
select 'a1550000-0000-0000-0000-000000000004', 16, 5, 'boite', n, 1, 'capture'
  from generate_series(1, 30) n;

create function pg_temp.mois() returns text as $$
  select to_char(refuge_mois_courant(), 'YYYY-MM-DD');
$$ language sql;
create function pg_temp.offre(palier int, rang int) returns uuid as $$
  select id from refuge_offre where mois = refuge_mois_courant() and palier = $1 and rang = $2;
$$ language sql;
create function pg_temp.adopter(message int, compte int, offre uuid, espece int) returns jsonb as $$
  select refuge_adopter(jsonb_build_object(
    'messageId', message, 'sujetId', 215, 'forumUserId', compte,
    'offreId', offre, 'especeId', espece,
    'tirage', '{"sexe":"f","chromatique":true,"nature":"Calme","talentId":0}'::jsonb));
$$ language sql;

--  ── le mois ─────────────────────────────────────────────────────────
delete from refuge_mois where mois = refuge_mois_courant();
select is(extract(day from refuge_mois_courant())::int, 1, 'LE MOIS COMMENCE LE 1ER');
select is(refuge_etat()->>'garni', 'false', 'un mois neuf n''est pas garni');

select throws_like($$select refuge_garnir('{"mois":"2020-01-01","offres":[]}')$$,
  '%n''est pas le mois courant%', 'ON NE GARNIT QUE LE MOIS COURANT');

select is(refuge_garnir(jsonb_build_object('mois', pg_temp.mois(), 'offres', jsonb_build_array(
  jsonb_build_object('palier', 1, 'rang', 1, 'especeId', 4,  'niveau', 7,  'prix', 150),
  jsonb_build_object('palier', 1, 'rang', 2, 'especeId', 7,  'niveau', 6,  'prix', 150),
  jsonb_build_object('palier', 2, 'rang', 1, 'especeId', 1,  'niveau', 22, 'prix', 250),
  jsonb_build_object('palier', 3, 'rang', 1, 'especeId', 25, 'niveau', 40, 'prix', 350))))->>'garni',
  'true', 'LE MOIS SE GARNIT');
select is(refuge_garnir(jsonb_build_object('mois', pg_temp.mois(), 'offres', jsonb_build_array(
  jsonb_build_object('palier', 1, 'rang', 1, 'especeId', 10, 'niveau', 3, 'prix', 1))))->>'garni',
  'false', 'UNE FOIS PAR MOIS : la relève qui repasse ne remplace rien');
select is((select espece_id from refuge_offre where id = pg_temp.offre(1, 1)), 4, '(et Salamèche est toujours là)');
select is(jsonb_array_length(refuge_etat()->'offres'), 4, 'l''état rend les offres du mois');
select is(refuge_etat()->>'annonce', 'false', 'pas encore annoncé');
select ok((refuge_annonce(jsonb_build_object('mois', pg_temp.mois()))->>'ok')::boolean, '(annonce)');
select is(refuge_etat()->>'annonce', 'true', 'LE MAÎTRE DU JEU A ANNONCÉ LE MOIS');

--  ── les refus ───────────────────────────────────────────────────────
select throws_like($$select pg_temp.adopter(900, 999999, pg_temp.offre(1, 1), 4)$$,
  'COMPTE_NON_LIE%', 'un compte sans personnage lève');
select is(pg_temp.adopter(901, 915501, null, 4)->>'motif', 'OFFRE_INCONNUE', 'une offre absente est refusée');
select is(pg_temp.adopter(902, 915501, pg_temp.offre(1, 1), 7)->>'motif', 'OFFRE_INCONNUE',
  'UNE ESPÈCE QUI NE CORRESPOND PAS EST REFUSÉE : la page l''a écrite');
select is(pg_temp.adopter(903, 915501, pg_temp.offre(2, 1), 1)->>'motif', 'TROP_HAUT',
  'UN PALIER AU-DESSUS DU SIEN EST REFUSÉ');
select is(pg_temp.adopter(904, 915503, pg_temp.offre(1, 2), 7)->>'motif', 'PAS_ASSEZ',
  'SANS L''ARGENT, PAS D''ADOPTION');
select is((pg_temp.adopter(904, 915503, pg_temp.offre(1, 2), 7))->>'solde', '50', '(et on lui dit son solde)');
select is(pg_temp.adopter(905, 915504, pg_temp.offre(3, 1), 25)->>'motif', 'PLUS_UNE_PLACE',
  'ÉQUIPE ET BOÎTES PLEINES : refusé avant de payer');
select is((select pokedollars from joueur where forum_user_id = 915504), 1000, '(Dora n''a rien payé)');

--  ── l'adoption ──────────────────────────────────────────────────────
select is(pg_temp.adopter(910, 915501, pg_temp.offre(1, 1), 4)->>'etat', 'adoption', 'ANNA ADOPTE SALAMÈCHE');
select is((select pokedollars from joueur where forum_user_id = 915501), 850, 'ELLE PAIE SON PRIX');
select results_eq($$
  select espece_id, niveau, sexe, chromatique, nature, origine, emplacement, position::int
    from pokemon where capture_dans = 910$$,
  $$values (4, 7::smallint, 'f'::text, true, 'Calme'::text, 'refuge'::text, 'equipe'::text, 2)$$,
  'IL ARRIVE AU NIVEAU DE L''OFFRE, AVEC SON TIRAGE, DANS LA PREMIÈRE PLACE DE L''ÉQUIPE');
select ok(exists (select 1 from pokemon_capacite c join pokemon k on k.id = c.pokemon_id
                   where k.capture_dans = 910), 'il arrive avec ses attaques');
select ok(exists (select 1 from pokedex d join joueur j on j.id = d.joueur_id
                   where j.forum_user_id = 915501 and d.espece_id = 4 and d.attrape_le is not null),
  'le Pokédex le note attrapé');
select is((select adoptee_par from refuge_offre where id = pg_temp.offre(1, 1)),
  'a1550000-0000-0000-0000-000000000001'::uuid, 'l''offre est à elle');
select is(pg_temp.adopter(910, 915501, pg_temp.offre(1, 1), 4)->>'etat', 'adoption',
  'UNE RELECTURE REDIT LE MÊME VERDICT');
select is((select count(*)::int from pokemon where capture_dans = 910), 1, '…sans second Pokémon');
select is((select pokedollars from joueur where forum_user_id = 915501), 850, '…ni second paiement');

select is(pg_temp.adopter(911, 915502, pg_temp.offre(1, 1), 4)->>'motif', 'DEJA_ADOPTE',
  'LE PREMIER QUI DEMANDE L''A');
select is(pg_temp.adopter(911, 915502, pg_temp.offre(1, 1), 4)->>'par', 'Anna', '(et on dit par qui)');
select is(pg_temp.adopter(912, 915501, pg_temp.offre(1, 2), 7)->>'motif', 'DEJA_CE_MOIS',
  'UNE ADOPTION PAR PERSONNAGE ET PAR MOIS');
select is(pg_temp.adopter(913, 915502, pg_temp.offre(1, 2), 7)->>'etat', 'adoption',
  'ON ADOPTE AUSSI DANS LES PALIERS EN DESSOUS');
select is(pg_temp.adopter(913, 915502, pg_temp.offre(1, 2), 7)->'ou', '{"boite": 0, "equipe": true}'::jsonb,
  'le verdict dit où il est');

--  UNE OFFRE DU MOIS DERNIER NE SE PREND PLUS.
insert into refuge_mois (mois) values ((refuge_mois_courant() - interval '1 month')::date)
  on conflict do nothing;
insert into refuge_offre (mois, palier, rang, espece_id, niveau, prix)
values ((refuge_mois_courant() - interval '1 month')::date, 1, 1, 10, 3, 100);
select is(pg_temp.adopter(914, 915503,
  (select id from refuge_offre where mois < refuge_mois_courant() and espece_id = 10 limit 1), 10)->>'motif',
  'MOIS_PASSE', 'UNE OFFRE DU MOIS PASSÉ NE SE PREND PLUS');

--  ── ce que la page lit ──────────────────────────────────────────────
select is((select o->>'adopteePar' from jsonb_array_elements(refuge_du_mois()->'offres') o
            where o->>'id' = pg_temp.offre(1, 1)::text), 'Anna', 'LE GUICHET DIT QUI A ADOPTÉ');
select is((select count(*)::int from jsonb_array_elements(refuge_du_mois()->'offres')), 4,
  'il ne montre que le mois courant');
select ok(mon_refuge('{"forumUserId":915501}') is null, 'sans session, mon_refuge ne rend rien');

select * from finish();
rollback;
