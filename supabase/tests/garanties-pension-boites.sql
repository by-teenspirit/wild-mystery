-- ════════════════════════════════════════════════════════════════════
--  La pension accepte les boîtes, et rend sa place (migration 0120)
--
--  « Il faudrait pouvoir mettre les pokémons que l'on veut en pension,
--  que ça vienne de l'équipe ou des boîtes » — 14 décembre.
--
--  ── CE QUI SE MESURE ICI, ET POURQUOI DES DEUX CÔTÉS ────────────────
--
--  Un contrôle qui dirait seulement « un pokémon de boîte se dépose »
--  passerait au vert sur une fonction qui accepte TOUT — y compris ce
--  qu'elle doit refuser. Les refus comptent autant que les
--  acceptations : au combat, déjà en pension, deux au maximum.
--
--  ET LE RETOUR EST LE VRAI SUJET. La 0065 rendait le pokémon toujours
--  en boîte parce que la 0035 avait trouvé qu'il revenait « à une place
--  désormais prise ». La 0120 le remet à sa place SI elle est libre :
--  il faut donc éprouver les deux cas, sinon on ne sait pas si on a
--  réparé la règle ou simplement retiré le garde-fou.
--
--  PLAGE 9380-9399. L'en-tête de `revente.supabase.test.ts` raconte ce
--  que coûte un décor qui squatte les numéros du voisin : quatorze
--  essais rouges dans un fichier qu'on n'avait pas touché.
--
--  PAS DE `begin;`/`rollback;` : pgTAP perd son `__tcache__`. Le décor
--  se nettoie à la main, en bas.
-- ════════════════════════════════════════════════════════════════════

select plan(18);

-- ── le décor ────────────────────────────────────────────────────────

insert into espece (id, nom_fr, types, stade, pv_base)
values (9380, 'Pensionnaire', array['normal'], 1, 45)
  on conflict (id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le, pokedollars)
values ('eeee0120-0000-0000-0000-000000000001', 9381, 'Confieuse', 'doux',
        'eeee0120-0000-0000-0000-0000000000f1', 'confieuse@exemple.fr', now(), 5000)
  on conflict (id) do nothing;

--  LA PENSION D'AULNE : `gerant_id` nul, donc acceptée tout de suite.
insert into pension_gerance (id, gerant_id, sujet_id, message_id, tarif)
values ('eeee0120-0000-0000-0000-00000000000e', null, 91028, 910280, 300)
  on conflict (id) do nothing;

--  UN EN BOÎTE 4, CASE 7 — c'est lui qui n'aurait pas pu partir avant.
insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no, niveau)
values ('eeee0120-0000-0000-0000-00000000000a',
        'eeee0120-0000-0000-0000-000000000001', 9380, 'boite', 7, 4, 20)
  on conflict (id) do nothing;

--  UN EN ÉQUIPE, PLACE 2.
insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no, niveau)
values ('eeee0120-0000-0000-0000-00000000000b',
        'eeee0120-0000-0000-0000-000000000001', 9380, 'equipe', 2, 1, 15)
  on conflict (id) do nothing;

-- ── 1 · un pokémon de BOÎTE part en pension ─────────────────────────

create temporary table pension_vu (quoi text primary key, valeur jsonb);

insert into pension_vu
select 'boite_part', confier_un_pokemon(jsonb_build_object(
  'sujetId', 91028, 'messageId', 910001,
  'joueurId', 'eeee0120-0000-0000-0000-000000000001',
  'pokemonId', 'eeee0120-0000-0000-0000-00000000000a'
));

select is(
  (select valeur ->> 'confie' from pension_vu where quoi = 'boite_part'),
  'true',
  'UN POKÉMON DE BOÎTE PART EN PENSION — il était refusé avant la 0120'
);

--  IL QUITTE LA BOÎTE : `emplacement` passe à `pension`, et sa case se
--  libère. Un contrôle qui ne regarderait que la valeur de retour
--  laisserait passer une fonction qui répond oui sans rien écrire.
select is(
  (select emplacement from pokemon where id = 'eeee0120-0000-0000-0000-00000000000a'),
  'pension',
  'et il quitte vraiment sa boîte'
);

--  ── CE QUI EST RETENU, ET C'EST TOUT L'ENJEU DU RETOUR ────────────
select results_eq(
  $$ select venait_de, venait_boite, venait_position from pension
      where pokemon_id = 'eeee0120-0000-0000-0000-00000000000a' $$,
  $$ values ('boite'::text, 4::smallint, 7::smallint) $$,
  'LA PENSION RETIENT D''OÙ IL VIENT : boîte 4, case 7'
);

-- ── 2 · et un de l'ÉQUIPE le peut toujours ──────────────────────────

insert into pension_vu
select 'equipe_part', confier_un_pokemon(jsonb_build_object(
  'sujetId', 91028, 'messageId', 910002,
  'joueurId', 'eeee0120-0000-0000-0000-000000000001',
  'pokemonId', 'eeee0120-0000-0000-0000-00000000000b'
));

select is(
  (select valeur ->> 'confie' from pension_vu where quoi = 'equipe_part'),
  'true',
  'ET UN POKÉMON D''ÉQUIPE LE PEUT TOUJOURS — on n''a rien cassé en ouvrant'
);

select results_eq(
  $$ select venait_de, venait_position from pension
      where pokemon_id = 'eeee0120-0000-0000-0000-00000000000b' $$,
  $$ values ('equipe'::text, 2::smallint) $$,
  'et sa place d''équipe est retenue aussi'
);

-- ── 3 · les refus tiennent toujours ─────────────────────────────────
--
--  SANS CES TROIS-LÀ, les deux contrôles du haut passeraient au vert
--  sur une fonction qui accepte tout.

insert into pension_vu
select 'deja', confier_un_pokemon(jsonb_build_object(
  'sujetId', 91028, 'messageId', 910003,
  'joueurId', 'eeee0120-0000-0000-0000-000000000001',
  'pokemonId', 'eeee0120-0000-0000-0000-00000000000a'
));

select is(
  (select valeur ->> 'raison' from pension_vu where quoi = 'deja'),
  'DEJA_EN_PENSION',
  'ON NE REDÉPOSE PAS CE QUI EST DÉJÀ DÉPOSÉ'
);

--  TROIS, C'EST UN DE TROP. Le troisième se heurte au plafond.
insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no, niveau)
values ('eeee0120-0000-0000-0000-00000000000c',
        'eeee0120-0000-0000-0000-000000000001', 9380, 'boite', 9, 4, 12)
  on conflict (id) do nothing;

insert into pension_vu
select 'troisieme', confier_un_pokemon(jsonb_build_object(
  'sujetId', 91028, 'messageId', 910004,
  'joueurId', 'eeee0120-0000-0000-0000-000000000001',
  'pokemonId', 'eeee0120-0000-0000-0000-00000000000c'
));

select is(
  (select valeur ->> 'raison' from pension_vu where quoi = 'troisieme'),
  'PENSION_PLEINE',
  'ET DEUX AU MAXIMUM, boîtes comprises'
);

-- ── 4 · il revient à sa place, si elle est libre ────────────────────

insert into pension_vu
select 'retour_boite', rendre_pension(jsonb_build_object(
  'pensionId', (select id from pension
                 where pokemon_id = 'eeee0120-0000-0000-0000-00000000000a'),
  'joueurId', 'eeee0120-0000-0000-0000-000000000001',
  'messageId', 910005
));

select is(
  (select valeur ->> 'rendu' from pension_vu where quoi = 'retour_boite'),
  'true',
  'il revient'
);

select results_eq(
  $$ select emplacement, boite_no, position from pokemon
      where id = 'eeee0120-0000-0000-0000-00000000000a' $$,
  $$ values ('boite'::text, 4::smallint, 7::smallint) $$,
  'ET IL RETROUVE SA CASE : boîte 4, case 7'
);

--  ET L'ANNONCE DU MAÎTRE DU JEU PORTE LA BOÎTE ET LA CASE (0137).
select pension_dire(jsonb_build_object(
  'sujetId', 91028, 'messageId', 910005,
  'joueurId', 'eeee0120-0000-0000-0000-000000000001',
  'quoi', 'rendu',
  'pensionId', (select id from pension
                 where pokemon_id = 'eeee0120-0000-0000-0000-00000000000a')
));

select is(
  (select charge - 'pokemon' - 'espece' - 'especeId' - 'niveau' - 'tarif'
                 - 'joursParNiveau' - 'plafond' - 'publique' - 'gerant'
                 - 'niveaux' - 'paye' - 'jours'
     from pension_annonce where message_id = 910005),
  '{"ou": "boite", "boite": 4, "place": 7}'::jsonb,
  'l''annonce de reprise dit où il est revenu : boîte 4, case 7'
);

--  LE MESSAGE DOIT POUVOIR LE DIRE : « il a retrouvé sa place » n'est
--  pas « il t'attend dans ta boîte ».
select is(
  (select valeur ->> 'ou' from pension_vu where quoi = 'retour_boite'),
  'boite',
  'et la réponse dit où il a atterri'
);

-- ── 5 · mais pas si quelqu'un s'est installé ────────────────────────
--
--  C'EST LE CONTRÔLE QUI COMPTE. La 0035 avait trouvé un pokémon remis
--  « à une place désormais prise » ; si on l'a vraiment réparé, cette
--  case-ci doit l'envoyer en boîte sans position, pas bousculer
--  l'occupant.

insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no, niveau)
values ('eeee0120-0000-0000-0000-00000000000d',
        'eeee0120-0000-0000-0000-000000000001', 9380, 'equipe', 2, 1, 30)
  on conflict (id) do nothing;

insert into pension_vu
select 'retour_pris', rendre_pension(jsonb_build_object(
  'pensionId', (select id from pension
                 where pokemon_id = 'eeee0120-0000-0000-0000-00000000000b'),
  'joueurId', 'eeee0120-0000-0000-0000-000000000001',
  'messageId', 910006
));

select is(
  (select valeur ->> 'rendu' from pension_vu where quoi = 'retour_pris'),
  'true',
  'un retour sur une case prise se fait quand même'
);

select is(
  (select emplacement from pokemon where id = 'eeee0120-0000-0000-0000-00000000000b'),
  'boite',
  'MAIS EN BOÎTE : on ne bouscule pas l''occupant, personne n''a rien demandé'
);

--  ET L'OCCUPANT N'A PAS BOUGÉ. Sans ce contrôle, une fonction qui
--  écraserait la place passerait les deux d'au-dessus.
select results_eq(
  $$ select emplacement, position from pokemon
      where id = 'eeee0120-0000-0000-0000-00000000000d' $$,
  $$ values ('equipe'::text, 2::smallint) $$,
  'et celui qui occupait la case y est toujours'
);

-- ── 4 · LE PLAFOND DES DÉPÔTS, LU AU MÊME ENDROIT PAR TOUT LE MONDE ─
--
--  « Max 2, sachant que si y'en a déjà 1, on peut en déposer qu'un »
--  — 17 décembre. La planche borne son choix multiple avec ce nombre,
--  donc il doit SORTIR de la base : il était écrit en dur dans le
--  déclencheur de la 0002 et dans `confier_un_pokemon`, et le recopier
--  dans le navigateur en aurait fait un troisième exemplaire.
--
--  UNE JOUEUSE À PART POUR CE BLOC. La première a déjà des séjours
--  ouverts par les contrôles d'au-dessus : compter sur son état ferait
--  dépendre ce plafond de l'ordre des tests, et une ligne de pension
--  posée à la main pour arriver à deux casserait les contrôles d'avant
--  le jour où ils changent.
insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le, pokedollars)
values ('eeee0126-0000-0000-0000-000000000001', 9386, 'Plafonneuse', 'doux',
        'eeee0126-0000-0000-0000-0000000000f1', 'plafonneuse@exemple.fr', now(), 5000)
  on conflict (id) do nothing;

insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no, niveau)
values ('eeee0126-0000-0000-0000-00000000000a',
        'eeee0126-0000-0000-0000-000000000001', 9380, 'equipe', 1, 1, 11),
       ('eeee0126-0000-0000-0000-00000000000b',
        'eeee0126-0000-0000-0000-000000000001', 9380, 'equipe', 2, 1, 12),
       ('eeee0126-0000-0000-0000-00000000000c',
        'eeee0126-0000-0000-0000-000000000001', 9380, 'equipe', 3, 1, 13)
  on conflict (id) do nothing;

select is(
  pension_depots_max(),
  2,
  'le plafond des dépôts vaut deux, et le nombre n''est écrit qu''à cet endroit'
);

--  LES DEUX PREMIERS PASSENT, LE TROISIÈME EST NOMMÉ. On les confie
--  par la fonction elle-même, et pas en insérant dans `pension` : ce
--  qu'on mesure est justement ce qu'elle refuse.
insert into pension_vu
select 'plafond_1', confier_un_pokemon(jsonb_build_object(
  'sujetId', 91028, 'messageId', 910021,
  'joueurId', 'eeee0126-0000-0000-0000-000000000001',
  'pokemonId', 'eeee0126-0000-0000-0000-00000000000a'));
insert into pension_vu
select 'plafond_2', confier_un_pokemon(jsonb_build_object(
  'sujetId', 91028, 'messageId', 910022,
  'joueurId', 'eeee0126-0000-0000-0000-000000000001',
  'pokemonId', 'eeee0126-0000-0000-0000-00000000000b'));
insert into pension_vu
select 'plafond_3', confier_un_pokemon(jsonb_build_object(
  'sujetId', 91028, 'messageId', 910023,
  'joueurId', 'eeee0126-0000-0000-0000-000000000001',
  'pokemonId', 'eeee0126-0000-0000-0000-00000000000c'));

select results_eq(
  $$ select valeur ->> 'confie' from pension_vu
      where quoi in ('plafond_1', 'plafond_2') order by quoi $$,
  $$ values ('true'::text), ('true'::text) $$,
  'les deux premiers dépôts passent'
);

select is(
  (select valeur ->> 'raison' from pension_vu where quoi = 'plafond_3'),
  'PENSION_PLEINE',
  'au-delà du plafond, le refus est NOMMÉ — pas une exception du déclencheur'
);

--  ET LA PLANCHE PEUT LE LIRE. Sans cette clef, le navigateur n'a pas
--  d'autre choix que de réécrire le 2 chez lui.
--
--  LE PLAFOND DES NIVEAUX N'EST PAS CELUI-CI : l'un vaut dix et
--  l'autre deux. Les confondre ouvrirait la pension à dix Pokémon ou
--  plafonnerait les séjours à deux niveaux, et les deux passeraient
--  inaperçus un moment — d'où les deux lus dans le même contrôle.
--  `false` ET PAS `true` : `true` veut dire « jusqu'à la fin de la
--  transaction », et ce fichier n'en ouvre aucune — le réglage ne
--  survivrait donc pas à sa propre instruction. C'est la forme exacte
--  du `begin;` manquant du 16 décembre, où `set local role` n'avait
--  aucun effet et laissait les mesures se faire en `postgres`.
select set_config('request.jwt.claims',
  '{"sub":"eeee0126-0000-0000-0000-0000000000f1"}', false);

select results_eq(
  $$ select (ma_pension(jsonb_build_object('sujetId', 91028))) ->> 'depotsMax',
            (ma_pension(jsonb_build_object('sujetId', 91028))) ->> 'plafond' $$,
  $$ values ('2'::text, '10'::text) $$,
  'ma_pension rend depotsMax (2), distinct du plafond des niveaux (10)'
);

select set_config('request.jwt.claims', null, false);

-- ── le décor s'en va ────────────────────────────────────────────────
select set_config('request.jwt.claims', null, false);
delete from pension where joueur_id in ('eeee0120-0000-0000-0000-000000000001',
                                        'eeee0126-0000-0000-0000-000000000001');
delete from pokemon where joueur_id in ('eeee0120-0000-0000-0000-000000000001',
                                        'eeee0126-0000-0000-0000-000000000001');
delete from pension_gerance where id = 'eeee0120-0000-0000-0000-00000000000e';
delete from joueur where id in ('eeee0120-0000-0000-0000-000000000001',
                               'eeee0126-0000-0000-0000-000000000001');
delete from espece where id = 9380;

select * from finish();
