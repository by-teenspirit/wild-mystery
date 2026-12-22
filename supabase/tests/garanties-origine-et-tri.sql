-- ════════════════════════════════════════════════════════════════════
--  D'où vient un Pokémon, et des boîtes qui se trient (migration 0134)
--
--  « Et si on a obtenu le pokémon autrement que attrapé, comment ça
--  s'affiche ? » puis « vraiment range r » — 22 décembre.
--
--  ── CE QUI SE MESURE ─────────────────────────────────────────────────
--
--  L'origine : la colonne refuse une valeur inconnue, et le carnet la
--  rend. Chaque fonction qui crée un Pokémon l'écrit : c'est mesuré sur
--  leur définition, parce que les appeler demande chacune un décor
--  entier (un RP clos, une analyse de fossile, une fiche, un œuf).
--
--  Le tri : l'ordre demandé, le pensionnaire qui ne bouge pas, une seule
--  boîte qui n'emmène pas les autres, et les refus — un joueur qui
--  n'est pas soi, un ordre inconnu, une boîte qu'il n'a pas.
--
--  PLAGE 9560-9579. Les voisines : 9500-9519 pour la pension.
--
--  PAS DE `begin;`/`rollback;` : pgTAP perd son `__tcache__`. Le décor
--  se nettoie à la main, en bas.
-- ════════════════════════════════════════════════════════════════════

select plan(17);

-- ── le décor ────────────────────────────────────────────────────────

insert into espece (id, nom_fr, types, stade, pv_base) values
  (9561, 'Zédune', array['sol'], 1, 45),
  (9562, 'Abricotin', array['plante'], 1, 45),
  (9563, 'Mérisier', array['eau'], 1, 45)
  on conflict (id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le, boites)
values ('eeee0134-0000-0000-0000-000000000001', 9564, 'Trieuse', 'doux',
        'eeee0134-0000-0000-0000-0000000000f1', 'trieuse@exemple.fr', now(), 15)
  on conflict (id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le, boites)
values ('eeee0134-0000-0000-0000-000000000002', 9565, 'Voisine', 'doux',
        'eeee0134-0000-0000-0000-0000000000f2', 'voisine@exemple.fr', now(), 15)
  on conflict (id) do nothing;

--  BOÎTE 2, DANS LE DÉSORDRE : Mérisier (case 3), Zédune (case 9),
--  Abricotin (case 20). Par n° de Pokédex : Zédune, Abricotin, Mérisier.
insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no, niveau, surnom, capture_le)
values
  ('eeee0134-0000-0000-0000-00000000000a', 'eeee0134-0000-0000-0000-000000000001',
   9563, 'boite', 3, 2, 30, null, '2026-12-01'),
  ('eeee0134-0000-0000-0000-00000000000b', 'eeee0134-0000-0000-0000-000000000001',
   9561, 'boite', 9, 2, 10, 'Zorro', '2026-12-03'),
  ('eeee0134-0000-0000-0000-00000000000c', 'eeee0134-0000-0000-0000-000000000001',
   9562, 'boite', 20, 2, 20, null, '2026-12-02'),
--  BOÎTE 5 : un seul, qui ne doit pas bouger quand on trie la 2.
  ('eeee0134-0000-0000-0000-00000000000d', 'eeee0134-0000-0000-0000-000000000001',
   9561, 'boite', 17, 5, 40, null, '2026-11-01'),
--  EN PENSION : il a quitté sa boîte (0120), le tri ne le touche pas.
  ('eeee0134-0000-0000-0000-00000000000e', 'eeee0134-0000-0000-0000-000000000001',
   9563, 'pension', null, 1, 50, null, '2026-10-01')
  on conflict (id) do nothing;

insert into pension (pokemon_id, joueur_id, niveau_au_depot, tarif,
                     venait_de, venait_boite, venait_position)
values ('eeee0134-0000-0000-0000-00000000000e', 'eeee0134-0000-0000-0000-000000000001',
        50, 300, 'boite', 1, 1);

-- ── 1 · l'origine ───────────────────────────────────────────────────

select is(
  (select origine from pokemon where id = 'eeee0134-0000-0000-0000-00000000000a'),
  'autre',
  'UN POKÉMON POSÉ À LA MAIN EST « autre »'
);

select throws_ok(
  $$ update pokemon set origine = 'vole' where id = 'eeee0134-0000-0000-0000-00000000000a' $$,
  '23514',
  NULL,
  'UNE ORIGINE INCONNUE EST REFUSÉE'
);

select is(
  (select e ->> 'origine'
     from jsonb_array_elements(
       carnet_interieur('eeee0134-0000-0000-0000-000000000001') -> 'pokemon') e
    where e ->> 'id' = 'eeee0134-0000-0000-0000-00000000000a'),
  'autre',
  'LE CARNET REND L''ORIGINE'
);

select ok(
  (select prosrc ~ '''capture''' from pg_proc where oid = 'appliquer_cloture(jsonb)'::regprocedure),
  'UNE CAPTURE EN RP ÉCRIT « capture »'
);
select ok(
  (select prosrc ~ '''fossile''\s*\)' from pg_proc where oid = 'rendre_fossile(jsonb)'::regprocedure),
  'UN FOSSILE RENDU ÉCRIT « fossile »'
);
select ok(
  (select prosrc ~ '''starter''' from pg_proc where oid = 'valider_le_personnage(jsonb)'::regprocedure),
  'LE STARTER ÉCRIT « starter »'
);
select ok(
  (select prosrc ~ '''oeuf''\s*\)' from pg_proc where oid = 'faire_eclore(jsonb)'::regprocedure),
  'UN ŒUF ÉCLOS ÉCRIT « oeuf »'
);

-- ── 2 · trier une boîte ─────────────────────────────────────────────

create temporary table tri_vu (quoi text primary key, valeur text);
grant insert on tri_vu to authenticated;

select set_config('request.jwt.claims',
  '{"sub":"eeee0134-0000-0000-0000-0000000000f1"}', false);

select is(
  (trier_les_boites(jsonb_build_object(
     'joueurId', 'eeee0134-0000-0000-0000-000000000001', 'ordre', 'pokedex', 'boite', 2
   )) ->> 'tries'),
  '3',
  'TRIER LA BOÎTE 2 TOUCHE SES TROIS POKÉMON'
);

select results_eq(
  $$ select espece_id, position from pokemon
      where joueur_id = 'eeee0134-0000-0000-0000-000000000001' and boite_no = 2
      order by position $$,
  $$ values (9561, 1::smallint), (9562, 2::smallint), (9563, 3::smallint) $$,
  'PAR N° DE POKÉDEX, ET TASSÉS DEPUIS LA PREMIÈRE CASE'
);

select is(
  (trier_les_boites(jsonb_build_object(
     'joueurId', 'eeee0134-0000-0000-0000-000000000001', 'ordre', 'pokedex', 'boite', 2
   )) -> 'places' -> 0 ->> 'place'),
  '1',
  'LA RÉPONSE REND LES NOUVELLES PLACES'
);

select results_eq(
  $$ select boite_no, position from pokemon where id = 'eeee0134-0000-0000-0000-00000000000d' $$,
  $$ values (5::smallint, 17::smallint) $$,
  'LA BOÎTE 5 N''A PAS BOUGÉ'
);

select is(
  (trier_les_boites(jsonb_build_object(
     'joueurId', 'eeee0134-0000-0000-0000-000000000001', 'ordre', 'nom', 'boite', 2
   )) ->> 'tries'),
  '3',
  'TRIER PAR NOM'
);

select results_eq(
  $$ select coalesce(surnom, (select nom_fr from espece e where e.id = espece_id))
       from pokemon
      where joueur_id = 'eeee0134-0000-0000-0000-000000000001' and boite_no = 2
      order by position $$,
  $$ values ('Abricotin'::text), ('Mérisier'::text), ('Zorro'::text) $$,
  'PAR NOM, LE SURNOM COMPTE : Zorro passe après Mérisier'
);

-- ── 3 · trier toutes les boîtes ─────────────────────────────────────

select trier_les_boites(jsonb_build_object(
  'joueurId', 'eeee0134-0000-0000-0000-000000000001', 'ordre', 'niveau'
));

select results_eq(
  $$ select niveau, emplacement, boite_no, position from pokemon
      where joueur_id = 'eeee0134-0000-0000-0000-000000000001'
      order by emplacement, boite_no, position $$,
  $$ values (40::smallint, 'boite'::text, 1::smallint, 1::smallint),
            (30::smallint, 'boite'::text, 1::smallint, 2::smallint),
            (20::smallint, 'boite'::text, 1::smallint, 3::smallint),
            (10::smallint, 'boite'::text, 1::smallint, 4::smallint),
            (50::smallint, 'pension'::text, 1::smallint, null::smallint) $$,
  'TOUTES LES BOÎTES SE REMPLISSENT DANS L''ORDRE, ET LE PENSIONNAIRE NE BOUGE PAS'
);

-- ── 4 · les refus ───────────────────────────────────────────────────

select throws_ok(
  $$ select trier_les_boites(jsonb_build_object(
       'joueurId', 'eeee0134-0000-0000-0000-000000000002', 'ordre', 'nom')) $$,
  'P0001', 'PAS_TON_JOUEUR',
  'ON NE TRIE PAS LES BOÎTES D''UNE AUTRE'
);

select throws_ok(
  $$ select trier_les_boites(jsonb_build_object(
       'joueurId', 'eeee0134-0000-0000-0000-000000000001', 'ordre', 'couleur')) $$,
  'P0001', 'ORDRE_INCONNU',
  'UN ORDRE INCONNU EST REFUSÉ'
);

select throws_ok(
  $$ select trier_les_boites(jsonb_build_object(
       'joueurId', 'eeee0134-0000-0000-0000-000000000001', 'ordre', 'nom', 'boite', 16)) $$,
  'P0001', 'BOITE_INCONNUE',
  'UNE BOÎTE QU''IL N''A PAS EST REFUSÉE'
);

select set_config('request.jwt.claims', null, false);

-- ── le décor s'en va ────────────────────────────────────────────────
delete from pension where joueur_id = 'eeee0134-0000-0000-0000-000000000001';
delete from pokemon where joueur_id in ('eeee0134-0000-0000-0000-000000000001',
                                        'eeee0134-0000-0000-0000-000000000002');
delete from joueur where id in ('eeee0134-0000-0000-0000-000000000001',
                                'eeee0134-0000-0000-0000-000000000002');
delete from espece where id in (9561, 9562, 9563);

select * from finish();
