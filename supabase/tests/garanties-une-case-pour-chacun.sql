-- ════════════════════════════════════════════════════════════════════
--  Une case pour chaque Pokémon en boîte (0138)
--
--  « je vois pas mes pokémons dans la boîte quand ils sont en pension
--  mais je vois leur nombre » — 22 décembre 2026.
--
--  L'onglet comptait les Pokémon en boîte, la grille ne dessinait que
--  ceux qui avaient une case. La capture, l'éclosion et la reprise de
--  pension en posaient sans case. Et un Pokémon en pension ne se
--  montrait plus du tout.
--
--  PLAGE 9600-9619.
-- ════════════════════════════════════════════════════════════════════

begin;

select plan(10);

insert into espece (id, nom_fr, types, stade, pv_base)
values (9600, 'Casier', array['normal'], 1, 40)
  on conflict (id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le, boites)
values ('dddd9600-0000-0000-0000-000000000001', 9601, 'Rangée', 'hardi',
        'dddd9600-0000-0000-0000-0000000000f1', 'rangee@exemple.fr', now(), 4);

-- ── 1 · une capture de trois, d'un seul coup ────────────────────────

insert into pokemon (id, joueur_id, espece_id, emplacement, capture_le)
values ('dddd9600-0000-0000-0000-00000000000a', 'dddd9600-0000-0000-0000-000000000001', 9600, 'boite', now() - interval '3 minutes'),
       ('dddd9600-0000-0000-0000-00000000000b', 'dddd9600-0000-0000-0000-000000000001', 9600, 'boite', now() - interval '2 minutes'),
       ('dddd9600-0000-0000-0000-00000000000c', 'dddd9600-0000-0000-0000-000000000001', 9600, 'boite', now() - interval '1 minute');

select results_eq(
  $$ select boite_no, position from pokemon
      where joueur_id = 'dddd9600-0000-0000-0000-000000000001' order by capture_le $$,
  $$ values (1::smallint, 1::smallint), (1::smallint, 2::smallint), (1::smallint, 3::smallint) $$,
  'TROIS CAPTURES D''UN COUP, TROIS CASES DIFFÉRENTES, dans l''ordre où elles sont arrivées'
);

-- ── 2 · un Pokémon qui arrive avec sa boîte la garde ─────────────────

insert into pokemon (id, joueur_id, espece_id, emplacement, boite_no)
values ('dddd9600-0000-0000-0000-00000000000d', 'dddd9600-0000-0000-0000-000000000001', 9600, 'boite', 3);

select results_eq(
  $$ select boite_no, position from pokemon where id = 'dddd9600-0000-0000-0000-00000000000d' $$,
  $$ values (3::smallint, 1::smallint) $$,
  'UN ŒUF QUI ÉCLÔT POUR LA BOÎTE 3 Y A SA CASE'
);

-- ── 3 · la pension garde la case de son pensionnaire ────────────────

update pokemon set emplacement = 'pension', position = null
 where id = 'dddd9600-0000-0000-0000-00000000000a';
insert into pension (joueur_id, pokemon_id, niveau_au_depot, tarif,
                     venait_de, venait_boite, venait_position)
values ('dddd9600-0000-0000-0000-000000000001', 'dddd9600-0000-0000-0000-00000000000a',
        5, 100, 'boite', 1, 1);

insert into pokemon (id, joueur_id, espece_id, emplacement, boite_no)
values ('dddd9600-0000-0000-0000-00000000000e', 'dddd9600-0000-0000-0000-000000000001', 9600, 'boite', 1);

select results_eq(
  $$ select position from pokemon where id = 'dddd9600-0000-0000-0000-00000000000e' $$,
  $$ values (4::smallint) $$,
  'UNE CASE GARDÉE PAR LA PENSION N''EST PAS DONNÉE À UN AUTRE'
);

-- ── 4 · le carnet le montre à sa case, grisé ─────────────────────────

create temporary table vu as
select e
  from jsonb_array_elements(
         carnet_interieur('dddd9600-0000-0000-0000-000000000001') -> 'pokemon') e
 where e ->> 'id' = 'dddd9600-0000-0000-0000-00000000000a';

select is((select e ->> 'emplacement' from vu), 'boite',
  'EN PENSION, IL SE MONTRE DANS SA BOÎTE');
select is((select (e ->> 'boite')::int * 100 + (e ->> 'place')::int from vu), 101,
  'à sa case : boîte 1, case 1');
select is((select (e ->> 'enPension')::boolean from vu), true,
  'et le carnet sait qu''il est en pension, pour le griser');

-- ── 5 · si quelqu'un a pris sa case, il ne s'y superpose pas ─────────

insert into pokemon (id, joueur_id, espece_id, emplacement, boite_no, position)
values ('dddd9600-0000-0000-0000-00000000000f', 'dddd9600-0000-0000-0000-000000000001', 9600, 'boite', 1, 1);

select is(
  (select e ->> 'emplacement'
     from jsonb_array_elements(
            carnet_interieur('dddd9600-0000-0000-0000-000000000001') -> 'pokemon') e
    where e ->> 'id' = 'dddd9600-0000-0000-0000-00000000000a'),
  'pension',
  'SA CASE PRISE, IL RESTE « EN PENSION » : deux Pokémon ne partagent pas une case'
);

-- ── 6 · revenir en boîte sans case en donne une ──────────────────────

update pension set recupere_le = now()
 where pokemon_id = 'dddd9600-0000-0000-0000-00000000000a';
update pokemon set emplacement = 'boite', boite_no = 1, position = null
 where id = 'dddd9600-0000-0000-0000-00000000000a';

select isnt(
  (select position from pokemon where id = 'dddd9600-0000-0000-0000-00000000000a'),
  null,
  'UN RETOUR DE PENSION SANS SA CASE EN REÇOIT UNE AUTRE'
);

-- ── 7 · le tri n'est pas devancé ─────────────────────────────────────

update pokemon set position = null
 where joueur_id = 'dddd9600-0000-0000-0000-000000000001' and boite_no = 3;

select is(
  (select position from pokemon where id = 'dddd9600-0000-0000-0000-00000000000d'),
  null,
  'UNE CASE VIDÉE PAR LE TRI RESTE VIDE : seul celui qui ENTRE en boîte en reçoit une'
);

-- ── 8 · une boîte pleine envoie dans la suivante ─────────────────────

insert into pokemon (joueur_id, espece_id, emplacement, boite_no, position)
select 'dddd9600-0000-0000-0000-000000000001', 9600, 'boite', 2, c
  from generate_series(1, cases_par_boite()) c;
insert into pokemon (id, joueur_id, espece_id, emplacement, boite_no)
values ('dddd9600-0000-0000-0000-000000000010', 'dddd9600-0000-0000-0000-000000000001', 9600, 'boite', 2);

select isnt(
  (select boite_no from pokemon where id = 'dddd9600-0000-0000-0000-000000000010'),
  2::smallint,
  'LA BOÎTE 2 PLEINE, IL VA AILLEURS PLUTÔT QUE SANS CASE'
);

select * from finish();
rollback;
