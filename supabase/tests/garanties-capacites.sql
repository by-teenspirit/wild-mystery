-- ════════════════════════════════════════════════════════════════════
--  La gestion des capacités (migration 0122)
--
--  « Puis la gestion des capacités » — Callista, 14 décembre.
--
--  ── CE QUI SE MESURE ICI, ET DANS QUEL ORDRE ────────────────────────
--
--  Trois fonctions, et deux d'entre elles ÉCRIVENT dans la table que le
--  combat lit. Un pokémon qui sort d'ici avec zéro capacité, ou avec
--  deux capacités sur la même case, casse `commencer_un_combat` (0061)
--  sans que rien ne crie avant le premier tour d'un vrai duel.
--
--  Le fichier mesure donc, pour chaque fonction, LES DEUX CÔTÉS : ce
--  qui doit passer, et ce qui doit être refusé. Un contrôle qui ne
--  dirait que « l'oubli marche » laisserait passer une fonction qui
--  vide les quatre cases.
--
--  ── LE DÉPLACEMENT EST LE PLUS FRAGILE DES TROIS ────────────────────
--
--  La clé primaire porte la position, et il n'y a pas de case de
--  parking : la fonction supprime puis réinsère. Une erreur d'ordre
--  laisserait un pokémon amputé. On vérifie donc après chaque
--  déplacement que LES QUATRE LIGNES SONT TOUJOURS LÀ, et pas seulement
--  que celle qu'on a bougée est arrivée.
--
--  PLAGE 9420-9439. Les voisines sont prises : 9360-9379 les boîtes,
--  9380-9399 la pension, 9400-9419 le surnom.
--
--  PAS DE `begin;`/`rollback;` AUTOUR : pgTAP perd son `__tcache__` et
--  `finish()` ne sait plus quoi compter — éprouvé le 13 décembre.
-- ════════════════════════════════════════════════════════════════════

select plan(24);

-- ── le décor ────────────────────────────────────────────────────────
insert into espece (id, nom_fr, types, stade, pv_base)
values (9420, 'Capacibulle', array['normal'], 1, 45)
  on conflict (id) do nothing;

--  QUATRE CAPACITÉS À NOUS, plus une cinquième que l'espèce apprend
--  plus tard : c'est elle qui fait la différence entre « a_venir » et
--  « apprenable » dans la troisième fonction.
insert into capacite (id, nom, type, puissance, pp, precision, categorie) values
  (9421, 'Coup de Bulle',  'normal', 40, 35, 100, 'physique'),
  (9422, 'Bulle Tournante','normal', 50, 20, 100, 'physique'),
  (9423, 'Bulle Glacée',   'glace',  60, 15, 100, 'speciale'),
  (9424, 'Bulle Ultime',   'normal', 90, 10,  90, 'physique'),
  (9425, 'Bulle Lointaine','normal', 70, 10, 100, 'speciale'),
  (9426, 'Bulle Ratee',    'normal', 20, 30, 100, 'physique')
  on conflict (id) do nothing;

--  LE PLAN D'APPRENTISSAGE DE L'ESPÈCE. 9426 est au niveau 3 : le
--  pokémon du décor est niveau 20, donc elle est DÉPASSÉE sans être
--  connue — c'est le cas « apprenable » qu'on ne doit pas masquer.
--  9425 est au niveau 40 : « a_venir ».
insert into espece_capacite (espece_id, capacite_id, niveau) values
  (9420, 9421, 1), (9420, 9422, 5), (9420, 9423, 10),
  (9420, 9424, 15), (9420, 9426, 3), (9420, 9425, 40)
  on conflict (espece_id, capacite_id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le)
values ('dddd0122-0000-0000-0000-000000000001', 9427, 'Bulleur', 'hardi',
        'dddd0122-0000-0000-0000-0000000000f1', 'bulleur@exemple.fr', now())
  on conflict (id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le)
values ('dddd0122-0000-0000-0000-000000000002', 9428, 'Voisine', 'doux',
        'dddd0122-0000-0000-0000-0000000000f2', 'voisine@exemple.fr', now())
  on conflict (id) do nothing;

insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, boite_no)
values (
  'dddd0122-0000-0000-0000-00000000000a',
  'dddd0122-0000-0000-0000-000000000001', 9420, 20, 'boite', 1, 1
) on conflict (id) do nothing;

--  UN SECOND POKÉMON, AVEC UNE SEULE CAPACITÉ : c'est lui qui mesure le
--  refus de la dernière.
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, boite_no)
values (
  'dddd0122-0000-0000-0000-00000000000b',
  'dddd0122-0000-0000-0000-000000000001', 9420, 20, 'boite', 2, 1
) on conflict (id) do nothing;

--  ET CELUI DE LA VOISINE.
insert into pokemon (id, joueur_id, espece_id, niveau, emplacement, position, boite_no)
values (
  'dddd0122-0000-0000-0000-00000000000c',
  'dddd0122-0000-0000-0000-000000000002', 9420, 20, 'boite', 1, 1
) on conflict (id) do nothing;

insert into pokemon_capacite (pokemon_id, position, capacite_id) values
  ('dddd0122-0000-0000-0000-00000000000a', 1, 9421),
  ('dddd0122-0000-0000-0000-00000000000a', 2, 9422),
  ('dddd0122-0000-0000-0000-00000000000a', 3, 9423),
  ('dddd0122-0000-0000-0000-00000000000a', 4, 9424),
  ('dddd0122-0000-0000-0000-00000000000b', 1, 9421),
  ('dddd0122-0000-0000-0000-00000000000c', 1, 9421)
  on conflict do nothing;

--  UNE CAPACITÉ EN ATTENTE, pour le troisième état de `capacites_a_venir`.
insert into capacite_a_apprendre (pokemon_id, capacite_id, niveau) values
  ('dddd0122-0000-0000-0000-00000000000a', 9425, 40)
  on conflict do nothing;

create temporary table capa_vu (quoi text primary key, valeur text);
grant insert on capa_vu to authenticated;

do $$
declare v text;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims',
    '{"sub":"dddd0122-0000-0000-0000-0000000000f1","email":"bulleur@exemple.fr"}', true);

  -- ── oublier ─────────────────────────────────────────────────────
  insert into capa_vu values ('oubli_case_3',
    oublier_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000a","position":3}'::jsonb)::text);

  --  LA MÊME CASE, UNE SECONDE FOIS : deux clics ne doivent pas crier.
  insert into capa_vu values ('oubli_deux_fois',
    oublier_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000a","position":3}'::jsonb)::text);

  --  LA DERNIÈRE CAPACITÉ DU SECOND POKÉMON.
  v := 'passé';
  begin
    perform oublier_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000b","position":1}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into capa_vu values ('derniere', v);

  --  LE POKÉMON DE LA VOISINE.
  v := 'passé';
  begin
    perform oublier_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000c","position":1}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into capa_vu values ('pas_a_moi', v);

  --  UNE CASE HORS BORNES.
  v := 'passé';
  begin
    perform oublier_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000a","position":5}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into capa_vu values ('hors_bornes', v);

  -- ── déplacer ────────────────────────────────────────────────────
  --
  --  LA CASE 3 EST VIDE depuis l'oubli ci-dessus : on y déplace la 1,
  --  donc SANS échange.
  insert into capa_vu values ('vers_case_vide',
    deplacer_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000a","de":1,"vers":3}'::jsonb)::text);

  --  PUIS 3 VERS 2, QUI EST PRISE : échange.
  insert into capa_vu values ('echange',
    deplacer_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000a","de":3,"vers":2}'::jsonb)::text);

  --  LE DÉPLACEMENT NUL.
  insert into capa_vu values ('nul',
    deplacer_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000a","de":2,"vers":2}'::jsonb)::text);

  --  DEPUIS UNE CASE VIDE — la 1, qu'on vient de quitter.
  v := 'passé';
  begin
    perform deplacer_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000a","de":1,"vers":4}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into capa_vu values ('depart_vide', v);

  --  CELUI DE LA VOISINE.
  v := 'passé';
  begin
    perform deplacer_une_capacite(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000c","de":1,"vers":2}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into capa_vu values ('deplacer_pas_a_moi', v);

  -- ── ce qui arrive ───────────────────────────────────────────────
  insert into capa_vu values ('a_venir',
    capacites_a_venir(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000a"}'::jsonb)::text);

  v := 'passé';
  begin
    perform capacites_a_venir(
      '{"pokemonId":"dddd0122-0000-0000-0000-00000000000c"}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into capa_vu values ('venir_pas_a_moi', v);
end $$;

-- ── 1 · oublier ─────────────────────────────────────────────────────

select is(
  (select valeur::jsonb ->> 'oublie' from capa_vu where quoi = 'oubli_case_3'),
  'true',
  'ON LIBÈRE UNE DES QUATRE CASES'
);

--  ELLE NOMME CE QU'ELLE A OUBLIÉ : l'écran dit « Bulle Glacée a été
--  oubliée » plutôt que « c'est fait ».
select is(
  (select valeur::jsonb ->> 'nom' from capa_vu where quoi = 'oubli_case_3'),
  'Bulle Glacée',
  'ET ELLE NOMME LA CAPACITÉ OUBLIÉE'
);

select is(
  (select count(*)::int from pokemon_capacite
    where pokemon_id = 'dddd0122-0000-0000-0000-00000000000a'),
  3,
  'LA CASE EST VRAIMENT VIDE EN BASE'
);

select is(
  (select valeur::jsonb ->> 'raison' from capa_vu where quoi = 'oubli_deux_fois'),
  'CASE_DEJA_VIDE',
  'DEUX CLICS SUR LA MÊME CASE NE FONT PAS CRIER'
);

--  LE CONTRÔLE QUI PROTÈGE LE COMBAT.
select is(
  (select valeur from capa_vu where quoi = 'derniere'),
  'DERNIERE_CAPACITE',
  'LA DERNIÈRE CAPACITÉ NE S''OUBLIE PAS — UN POKÉMON MUET NE COMBAT PAS'
);

select is(
  (select count(*)::int from pokemon_capacite
    where pokemon_id = 'dddd0122-0000-0000-0000-00000000000b'),
  1,
  'ET ELLE EST TOUJOURS LÀ APRÈS LE REFUS'
);

select is(
  (select valeur from capa_vu where quoi = 'pas_a_moi'),
  'POKEMON_PAS_A_MOI',
  'ON N''OUBLIE PAS UNE CAPACITÉ CHEZ QUELQU''UN D''AUTRE'
);

select is(
  (select count(*)::int from pokemon_capacite
    where pokemon_id = 'dddd0122-0000-0000-0000-00000000000c'),
  1,
  'ET LA SIENNE EST INTACTE'
);

select is(
  (select valeur from capa_vu where quoi = 'hors_bornes'),
  'CASE_HORS_BORNES',
  'IL N''Y A QUE QUATRE CASES'
);

-- ── 2 · déplacer ────────────────────────────────────────────────────

select is(
  (select valeur::jsonb ->> 'deplace' from capa_vu where quoi = 'vers_case_vide'),
  'true',
  'ON DÉPLACE UNE CAPACITÉ VERS UNE CASE VIDE'
);

select is(
  (select valeur::jsonb ->> 'echange' from capa_vu where quoi = 'vers_case_vide'),
  'false',
  'ET CE N''EST PAS UN ÉCHANGE'
);

select is(
  (select valeur::jsonb ->> 'echange' from capa_vu where quoi = 'echange'),
  'true',
  'UNE CASE PRISE ÉCHANGE, COMME `ranger` POUR LES POKÉMONS'
);

--  LE CONTRÔLE QUI COMPTE LE PLUS DU DÉPLACEMENT. La fonction supprime
--  puis réinsère : une erreur d'ordre laisserait le pokémon amputé, et
--  on ne le verrait qu'au premier tour d'un vrai combat.
select is(
  (select count(*)::int from pokemon_capacite
    where pokemon_id = 'dddd0122-0000-0000-0000-00000000000a'),
  3,
  'ET AUCUNE CAPACITÉ NE S''EST PERDUE EN ROUTE'
);

--  OÙ ELLES SONT VRAIMENT. Après : oubli de la 3, 1→3, puis 3↔2.
--  Coup de Bulle (9421) part de 1, passe en 3, puis échange en 2.
--  Bulle Tournante (9422) part de 2 et se retrouve en 3.
select is(
  (select capacite_id from pokemon_capacite
    where pokemon_id = 'dddd0122-0000-0000-0000-00000000000a' and position = 2),
  9421,
  'LA PREMIÈRE A SUIVI LES DEUX DÉPLACEMENTS'
);

select is(
  (select capacite_id from pokemon_capacite
    where pokemon_id = 'dddd0122-0000-0000-0000-00000000000a' and position = 3),
  9422,
  'ET CELLE QU''ELLE A BOUSCULÉE A PRIS SA PLACE'
);

select is(
  (select valeur::jsonb ->> 'deplace' from capa_vu where quoi = 'nul'),
  'false',
  'UN DÉPLACEMENT NUL N''ÉCRIT RIEN'
);

select is(
  (select valeur from capa_vu where quoi = 'depart_vide'),
  'CASE_DE_DEPART_VIDE',
  'ON NE DÉPLACE PAS UNE CASE VIDE'
);

select is(
  (select valeur from capa_vu where quoi = 'deplacer_pas_a_moi'),
  'POKEMON_PAS_A_MOI',
  'NI CELLE DE QUELQU''UN D''AUTRE'
);

-- ── 3 · ce que l'espèce apprendra ───────────────────────────────────

--  LES SIX LIGNES DU PLAN, pas seulement celles à venir : une capacité
--  dépassée reste apprenable, et la masquer ferait croire qu'elle est
--  perdue.
select is(
  (select jsonb_array_length(valeur::jsonb) from capa_vu where quoi = 'a_venir'),
  6,
  'LE PLAN ENTIER DE L''ESPÈCE REMONTE, PASSÉ COMPRIS'
);

/*  L'ORDRE EST CELUI DES NIVEAUX : c'est une progression, pas une liste.

    ── CE CONTRÔLE NE REGARDAIT QUE LA PREMIÈRE LIGNE ────────────────

    Il disait « le premier est au niveau 1 », et il passait au vert sur
    une fonction qui triait les niveaux comme du TEXTE : 1, 10, 15, 3,
    40, 5. « 1 » arrive en tête dans les deux ordres.

    C'est exactement le genre de contrôle qui rassure sans rien
    garantir. On lit donc LA SUITE ENTIÈRE, et le décor porte des
    niveaux qui distinguent les deux tris — 3 avant 10, 5 avant 40. */
select is(
  (select array_agg((e ->> 'niveau')::int order by o)
     from capa_vu, jsonb_array_elements(valeur::jsonb) with ordinality t(e, o)
    where quoi = 'a_venir'),
  array[1, 3, 5, 10, 15, 40],
  'ET IL EST TRIÉ PAR NIVEAU, EN NOMBRES ET PAS EN TEXTE'
);

select is(
  (select e ->> 'etat' from capa_vu, jsonb_array_elements(valeur::jsonb) e
    where quoi = 'a_venir' and (e ->> 'capaciteId') = '9422'),
  'connue',
  'CE QUE LE POKÉMON CONNAÎT EST MARQUÉ CONNU'
);

select is(
  (select e ->> 'etat' from capa_vu, jsonb_array_elements(valeur::jsonb) e
    where quoi = 'a_venir' and (e ->> 'capaciteId') = '9425'),
  'en_attente',
  'CE QUI ATTEND UNE CASE EST MARQUÉ EN ATTENTE'
);

--  LE CAS QUI JUSTIFIE LA FONCTION : niveau 3, pokémon niveau 20,
--  jamais rangée. Elle est apprenable, pas « à venir » et pas perdue.
select is(
  (select e ->> 'etat' from capa_vu, jsonb_array_elements(valeur::jsonb) e
    where quoi = 'a_venir' and (e ->> 'capaciteId') = '9426'),
  'apprenable',
  'UNE CAPACITÉ DÉPASSÉE ET JAMAIS APPRISE RESTE APPRENABLE'
);

select is(
  (select valeur from capa_vu where quoi = 'venir_pas_a_moi'),
  'POKEMON_PAS_A_MOI',
  'ON NE LIT PAS LE PLAN DU POKÉMON D''UN AUTRE'
);

-- ── le décor s'en va ────────────────────────────────────────────────
drop table if exists capa_vu;
delete from capacite_a_apprendre where pokemon_id in (
  'dddd0122-0000-0000-0000-00000000000a',
  'dddd0122-0000-0000-0000-00000000000b',
  'dddd0122-0000-0000-0000-00000000000c'
);
delete from pokemon_capacite where pokemon_id in (
  'dddd0122-0000-0000-0000-00000000000a',
  'dddd0122-0000-0000-0000-00000000000b',
  'dddd0122-0000-0000-0000-00000000000c'
);
delete from pokemon where id in (
  'dddd0122-0000-0000-0000-00000000000a',
  'dddd0122-0000-0000-0000-00000000000b',
  'dddd0122-0000-0000-0000-00000000000c'
);
delete from joueur where id in (
  'dddd0122-0000-0000-0000-000000000001',
  'dddd0122-0000-0000-0000-000000000002'
);
delete from espece_capacite where espece_id = 9420;
delete from espece where id = 9420;
delete from capacite where id between 9421 and 9426;

select * from finish();
