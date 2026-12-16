-- ════════════════════════════════════════════════════════════════════
--  La première case libre (migration 0124)
--
--  « Si mon équipe était pleine, alors il est allé dans quelle boîte ? »
--  — Callista, 16 décembre.
--
--  LA RÉPONSE ÉTAIT : DANS AUCUNE. `rendre_fossile` posait le pokémon
--  en `emplacement = 'boite'` avec une position NULL et le `boite_no`
--  par défaut. Le schéma le tolère — `position` est nullable et l'index
--  des cases est partiel — mais la grille du carnet cherche, pour
--  chacune de ses trente cases, le pokémon dont la place vaut ce
--  numéro. Une place NULL ne vaut aucun numéro : le pokémon était
--  compté par le remplissage et invisible dans la grille.
--
--  ── CE QU'ON MESURE ICI ─────────────────────────────────────────────
--
--  `premiere_case_libre` seule, et pas `rendre_fossile` en entier : le
--  choix de la case est la partie neuve, et c'est elle qui peut se
--  tromper. Monter une analyse complète coûterait trente lignes de
--  décor pour mesurer la même chose de plus loin.
--
--  PLAGE 9440-9459. Les voisines : 9400-9419 le surnom, 9420-9439 les
--  capacités.
-- ════════════════════════════════════════════════════════════════════

select plan(6);

insert into espece (id, nom_fr, types, stade, pv_base)
values (9440, 'Casibulle', array['normal'], 1, 45)
  on conflict (id) do nothing;

--  DEUX BOÎTES SEULEMENT, pour que « tout est plein » reste atteignable
--  en soixante lignes au lieu de quatre cent cinquante.
insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le, boites)
values ('dddd0124-0000-0000-0000-000000000001', 9441, 'Caseuse', 'hardi',
        'dddd0124-0000-0000-0000-0000000000f1', 'caseuse@exemple.fr', now(), 2)
  on conflict (id) do nothing;

select is(
  (select boite_no || ':' || case_no from premiere_case_libre('dddd0124-0000-0000-0000-000000000001')),
  '1:1',
  'DES BOÎTES VIDES DONNENT LA PREMIÈRE CASE DE LA PREMIÈRE'
);

--  LA CASE 1 DE LA BOÎTE 1 EST PRISE.
insert into pokemon (id, joueur_id, espece_id, emplacement, boite_no, position)
values ('dddd0124-0000-0000-0000-00000000000a',
        'dddd0124-0000-0000-0000-000000000001', 9440, 'boite', 1, 1);

select is(
  (select boite_no || ':' || case_no from premiere_case_libre('dddd0124-0000-0000-0000-000000000001')),
  '1:2',
  'ON REMPLIT LA BOÎTE DANS L''ORDRE DES CASES'
);

--  UN TROU AU MILIEU : la case 1 reste prise, on libère rien, on
--  remplit 3 à 30 et on laisse la 2 vide.
insert into pokemon (joueur_id, espece_id, emplacement, boite_no, position)
select 'dddd0124-0000-0000-0000-000000000001', 9440, 'boite', 1, n
  from generate_series(3, 30) as n;

select is(
  (select boite_no || ':' || case_no from premiere_case_libre('dddd0124-0000-0000-0000-000000000001')),
  '1:2',
  'UN TROU AU MILIEU SE REMPLIT AVANT LA BOÎTE SUIVANTE'
);

--  LA BOÎTE 1 EST PLEINE POUR DE BON.
insert into pokemon (joueur_id, espece_id, emplacement, boite_no, position)
values ('dddd0124-0000-0000-0000-000000000001', 9440, 'boite', 1, 2);

select is(
  (select boite_no || ':' || case_no from premiere_case_libre('dddd0124-0000-0000-0000-000000000001')),
  '2:1',
  'PUIS ON PASSE À LA BOÎTE SUIVANTE'
);

--  ET LA SECONDE AUSSI.
insert into pokemon (joueur_id, espece_id, emplacement, boite_no, position)
select 'dddd0124-0000-0000-0000-000000000001', 9440, 'boite', 2, n
  from generate_series(1, 30) as n;

--  `null` QUAND TOUT EST PLEIN : c'est à l'appelant de décider quoi
--  dire, pas à cette fonction d'inventer une troisième boîte.
select is(
  (select count(*)::int from premiere_case_libre('dddd0124-0000-0000-0000-000000000001')),
  0,
  'TOUT PLEIN NE REND AUCUNE CASE, ET N''INVENTE PAS DE BOÎTE'
);

--  ELLE S'ARRÊTE À `joueur.boites`, PAS À 32. La contrainte de colonne
--  borne à 32 pour que la 0119 n'ait pas à réécrire les anciennes
--  lignes ; le nombre de boîtes d'un joueur est dans sa fiche, et c'est
--  lui qui compte. Une fonction qui irait jusqu'à 32 rangerait un
--  pokémon dans une boîte que le carnet n'affiche pas.
update joueur set boites = 3 where id = 'dddd0124-0000-0000-0000-000000000001';

select is(
  (select boite_no || ':' || case_no from premiere_case_libre('dddd0124-0000-0000-0000-000000000001')),
  '3:1',
  'UNE BOÎTE DE PLUS DANS LA FICHE OUVRE UNE BOÎTE DE PLUS'
);

delete from pokemon where joueur_id = 'dddd0124-0000-0000-0000-000000000001';
delete from joueur where id = 'dddd0124-0000-0000-0000-000000000001';
delete from espece where id = 9440;

select * from finish();
