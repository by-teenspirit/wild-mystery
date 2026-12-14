-- ════════════════════════════════════════════════════════════════════
--  Les quinze boîtes (migration 0119)
--
--  « Fait une quinzaine de boîtes aussi, on risque d'avoir beaucoup de
--  pokémons + le taux de remplissage de chaque boîte » — 14 décembre.
--
--  ── POURQUOI UN FICHIER À PART ──────────────────────────────────────
--
--  `garanties.sql` porte un `plan(447)` et son `finish()` est la
--  dernière ligne. Le 13 décembre, sept garanties écrites APRÈS ce
--  `finish()` ont été comptées dans le plan sans jamais être
--  exécutées — `pg_prove` le disait, et le CI restait vert. On ne
--  rouvre plus ce fichier pour y ajouter des lignes.
--
--  `pg_prove --ext .sql supabase/tests/` ramasse tout le dossier : ce
--  fichier entre dans le CI sans qu'on y touche.
--
--  ── CE QUI SE MESURE ICI ────────────────────────────────────────────
--
--  La borne des boîtes est passée d'une constante (1 à 3) à une
--  lecture de `joueur.boites`. C'est le genre de changement qui se
--  vérifie DES DEUX CÔTÉS : ce qui était refusé et qui passe
--  maintenant, et ce qui doit continuer d'être refusé. Un contrôle qui
--  ne dirait que « la boîte 9 passe » laisserait passer une fonction
--  qui accepte tout.
--
--  PAS DE `begin;`/`rollback;` AUTOUR : pgTAP perd son `__tcache__` et
--  `finish()` ne sait plus quoi compter — éprouvé le 13 décembre. Le
--  décor se nettoie donc à la main, en bas de fichier, comme dans
--  `garanties-curseur.sql`.
-- ════════════════════════════════════════════════════════════════════

select plan(10);

-- ── le décor ────────────────────────────────────────────────────────
--
--  PLAGE 9360-9379, et c'est une plage à nous. L'en-tête de
--  `revente.supabase.test.ts` raconte ce que coûte un décor qui squatte
--  les numéros du voisin : quatorze essais rouges dans un fichier qu'on
--  n'avait pas touché. On lit la plage des autres avant d'en prendre
--  une.
--  LES COLONNES OBLIGATOIRES SONT CELLES DU VOISIN, relues dans la
--  table plutôt que devinées : `nom_fr` et `types` ne sont pas
--  nullables, et un décor qui écrit `nom` échoue avant le premier
--  contrôle. C'est la troisième fois cette semaine qu'un nom de
--  colonne inventé coûte un aller-retour.
insert into espece (id, nom_fr, types, stade, pv_base)
values (9360, 'Boitabulle', array['normal'], 1, 45)
  on conflict (id) do nothing;

--  `auth_id` ET `courriel`, comme le décor de `ranger()` dans
--  `garanties.sql` : `mes_joueurs()` reconnaît le joueur par
--  `auth_id = auth_courant()`, pas par un `joueur_id` posé dans le
--  jeton. Un décor qui pose la mauvaise clef fait rendre PAS_TON_POKEMON
--  à tous les contrôles, et on croit avoir cassé `ranger()`.
insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le)
values ('dddd0119-0000-0000-0000-000000000001', 9361, 'Boitier', 'hardi',
        'dddd0119-0000-0000-0000-0000000000f1', 'boitier@exemple.fr', now())
  on conflict (id) do nothing;

insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no)
values (
  'dddd0119-0000-0000-0000-00000000000a',
  'dddd0119-0000-0000-0000-000000000001',
  9360, 'boite', 1, 1
) on conflict (id) do nothing;

-- ── 1 · quinze boîtes, par défaut et pour les anciens ───────────────

select is(
  (select boites from joueur where id = 'dddd0119-0000-0000-0000-000000000001'),
  15::smallint,
  'UN JOUEUR A QUINZE BOÎTES — c''était une depuis la 0005, en attendant la décision'
);

--  LE DÉFAUT DE LA COLONNE, et pas seulement la valeur d'une ligne : un
--  `update` ponctuel aurait fait passer le contrôle ci-dessus en
--  laissant le prochain joueur lié à une seule boîte.
select is(
  (select column_default from information_schema.columns
    where table_name = 'joueur' and column_name = 'boites'),
  '15',
  'ET LE PROCHAIN JOUEUR LIÉ EN AURA QUINZE AUSSI'
);

-- ── 2 · la colonne accepte au-delà de trois ─────────────────────────

select is(
  (select pg_get_constraintdef(oid) from pg_constraint
    where conname = 'pokemon_boite_no_check'),
  'CHECK (((boite_no >= 1) AND (boite_no <= 32)))',
  'la contrainte de `boite_no` ne dit plus trois'
);

-- ── 3 · `ranger()` borne à ce que LE JOUEUR a ───────────────────────

create temporary table boites_vu (quoi text primary key, valeur text);
--  LE DROIT D'Y ÉCRIRE, comme `range_vu` dans `garanties.sql` : le bloc
--  ci-dessous tourne en `authenticated`, et une table temporaire
--  n'accorde rien à personne par défaut.
grant insert on boites_vu to authenticated;

do $$
declare v text;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims',
    '{"sub":"dddd0119-0000-0000-0000-0000000000f1","email":"boitier@exemple.fr"}', true);

  --  LA NEUVIÈME, QUI ÉTAIT REFUSÉE AVANT LA 0119.
  v := 'passé';
  begin
    perform ranger('{"pokemonId":"dddd0119-0000-0000-0000-00000000000a",
                     "emplacement":"boite","boiteNo":9,"position":3}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into boites_vu values ('neuvieme', v);

  --  LA QUINZIÈME, la dernière qu'il a.
  v := 'passé';
  begin
    perform ranger('{"pokemonId":"dddd0119-0000-0000-0000-00000000000a",
                     "emplacement":"boite","boiteNo":15,"position":3}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into boites_vu values ('quinzieme', v);

  --  LA SEIZIÈME, qu'il n'a pas.
  v := 'passé';
  begin
    perform ranger('{"pokemonId":"dddd0119-0000-0000-0000-00000000000a",
                     "emplacement":"boite","boiteNo":16,"position":3}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into boites_vu values ('seizieme', v);

  --  ZÉRO ET LES NÉGATIFS, qui n'ont jamais existé.
  v := 'passé';
  begin
    perform ranger('{"pokemonId":"dddd0119-0000-0000-0000-00000000000a",
                     "emplacement":"boite","boiteNo":0,"position":3}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into boites_vu values ('zero', v);

  --  LA TRENTE-ET-UNIÈME CASE D'UNE BOÎTE : la taille n'a pas bougé.
  v := 'passé';
  begin
    perform ranger('{"pokemonId":"dddd0119-0000-0000-0000-00000000000a",
                     "emplacement":"boite","boiteNo":9,"position":31}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into boites_vu values ('case_31', v);

  reset role;
end $$;

select is((select valeur from boites_vu where quoi = 'neuvieme'), 'passé',
  'LA NEUVIÈME BOÎTE EXISTE MAINTENANT — elle était refusée avant la 0119');

select is((select valeur from boites_vu where quoi = 'quinzieme'), 'passé',
  'ET LA QUINZIÈME AUSSI : c''est la dernière qu''il a');

select matches((select valeur from boites_vu where quoi = 'seizieme'), 'BOITE_INCONNUE',
  'MAIS PAS LA SEIZIÈME — la borne est ce que le joueur a, pas une constante');

select matches((select valeur from boites_vu where quoi = 'zero'), 'BOITE_INCONNUE',
  'ni la boîte zéro');

select matches((select valeur from boites_vu where quoi = 'case_31'), 'PLACE_HORS_BOITE',
  'et une boîte fait toujours trente cases');

--  LE POKÉMON A SUIVI. Un contrôle qui ne regarde que les refus
--  laisserait passer une fonction qui accepte sans rien écrire.
select is(
  (select boite_no from pokemon where id = 'dddd0119-0000-0000-0000-00000000000a'),
  15::smallint,
  'LE POKÉMON EST BIEN DANS LA DERNIÈRE BOÎTE OÙ ON L''A MIS'
);

-- ── 4 · le carnet dit combien de boîtes ─────────────────────────────
--
--  SANS CE CHIFFRE, le navigateur ne peut pas dessiner les onglets : il
--  les avait écrits en dur dans le gabarit, et ils disaient trois.
select is(
  (carnet_interieur('dddd0119-0000-0000-0000-000000000001') -> 'dresseur' ->> 'boites'),
  '15',
  'LE CARNET REND LE NOMBRE DE BOÎTES'
);

-- ── le décor s'en va ────────────────────────────────────────────────
delete from pokemon where id = 'dddd0119-0000-0000-0000-00000000000a';
delete from joueur where id = 'dddd0119-0000-0000-0000-000000000001';
delete from espece where id = 9360;

select * from finish();
