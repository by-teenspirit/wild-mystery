-- ════════════════════════════════════════════════════════════════════
--  Le surnom s'écrit (migration 0121)
--
--  « Permet aussi l'édition du surnom » — Callista, 14 décembre.
--
--  ── POURQUOI CE FICHIER MESURE PLUS QUE D'HABITUDE ──────────────────
--
--  Un surnom est LE PREMIER TEXTE ENTIÈREMENT LIBRE qu'un joueur écrit
--  dans cette base. Tout le reste est un choix dans une liste, un
--  identifiant, ou passe par un message du forum qui a sa propre
--  modération. Ici, c'est ce que le joueur tape qui atterrit en base et
--  qui s'affichera dans une grille de boîte, dans une fiche de combat
--  et dans un message du Maître du Jeu.
--
--  Le ménage est donc essayé SÉPARÉMENT du geste — vingt chaînes
--  tordues passées à `surnom_propre` coûtent une ligne chacune, là où
--  les faire passer par `renommer_un_pokemon` demanderait de monter un
--  joueur, un pokémon et un laissez-passer à chaque fois.
--
--  PLAGE 9400-9419. Les voisines sont prises : 9360-9379 par les
--  boîtes, 9380-9399 par la pension. On lit la plage des autres avant
--  d'en prendre une — l'en-tête de `revente.supabase.test.ts` raconte
--  ce que coûte un décor qui squatte les numéros du voisin.
--
--  PAS DE `begin;`/`rollback;` AUTOUR : pgTAP perd son `__tcache__` et
--  `finish()` ne sait plus quoi compter — éprouvé le 13 décembre.
-- ════════════════════════════════════════════════════════════════════

select plan(19);

-- ── le décor ────────────────────────────────────────────────────────
--
--  `nom_fr` ET `types` NE SONT PAS NULLABLES, relus dans la table
--  plutôt que devinés. `groupe` doit être une des six natures.
--  `auth_id` et `courriel` parce que `mes_joueurs()` reconnaît le
--  joueur par `auth_id = auth_courant()`.
insert into espece (id, nom_fr, types, stade, pv_base)
values (9400, 'Nommabulle', array['normal'], 1, 45)
  on conflict (id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le)
values ('dddd0121-0000-0000-0000-000000000001', 9401, 'Parrain', 'hardi',
        'dddd0121-0000-0000-0000-0000000000f1', 'parrain@exemple.fr', now())
  on conflict (id) do nothing;

--  UN SECOND JOUEUR, pour l'essai qui compte le plus : celui du pokémon
--  qui n'est pas à soi.
insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le)
values ('dddd0121-0000-0000-0000-000000000002', 9402, 'Voisin', 'doux',
        'dddd0121-0000-0000-0000-0000000000f2', 'voisin@exemple.fr', now())
  on conflict (id) do nothing;

insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no)
values (
  'dddd0121-0000-0000-0000-00000000000a',
  'dddd0121-0000-0000-0000-000000000001',
  9400, 'boite', 1, 1
) on conflict (id) do nothing;

insert into pokemon (id, joueur_id, espece_id, emplacement, position, boite_no)
values (
  'dddd0121-0000-0000-0000-00000000000b',
  'dddd0121-0000-0000-0000-000000000002',
  9400, 'boite', 1, 1
) on conflict (id) do nothing;

-- ── 1 · le ménage, essayé seul ──────────────────────────────────────

select is(surnom_propre('  Lilia  '), 'Lilia', 'LES BORDS SAUTENT');

select is(
  surnom_propre('Lilia   la   grande'),
  'Lilia la grande',
  'UNE SUITE D''ESPACES VAUT UN ESPACE'
);

--  UN SAUT DE LIGNE DEVIENT UNE ESPACE, il ne disparaît pas : sinon
--  « Li<saut>lia » donnerait « Lilia », un mot que le joueur n'a pas
--  écrit.
select is(
  surnom_propre(E'Li\nlia'),
  'Li lia',
  'UN SAUT DE LIGNE DEVIENT UNE ESPACE, ET NE S''EFFACE PAS'
);

select is(
  surnom_propre(E'Li\tlia'),
  'Li lia',
  'UNE TABULATION AUSSI'
);

--  L'ESPACE DE LARGEUR NULLE EST LE PIÈGE DU LOT : un surnom qui n'en
--  contiendrait que, s'afficherait comme vide tout en comptant comme un
--  vrai surnom — et le nom d'espèce ne reviendrait jamais.
select is(
  surnom_propre(E'​​'),
  null,
  'UN SURNOM FAIT D''ESPACES INVISIBLES VAUT PAS DE SURNOM'
);

select is(
  surnom_propre(E'Lilia la　grande'),
  'Lilia la grande',
  'L''INSÉCABLE ET L''IDÉOGRAPHIQUE SONT DES ESPACES COMME LES AUTRES'
);

select is(surnom_propre(''), null, 'LE VIDE VAUT PAS DE SURNOM');
select is(surnom_propre('     '), null, 'LES ESPACES SEULES AUSSI');
select is(surnom_propre(null), null, 'ET NULL RESTE NULL');

--  LES ACCENTS, LES TIRETS ET LES APOSTROPHES PASSENT. Ce n'est pas une
--  évidence : une expression de nettoyage trop large les emporterait,
--  et la moitié des surnoms français avec.
select is(
  surnom_propre('Œil-de-Lynx d''Aulne'),
  'Œil-de-Lynx d''Aulne',
  'LES ACCENTS, TIRETS ET APOSTROPHES TRAVERSENT INTACTS'
);

--  LE MÉNAGE NE TRONQUE PAS. La longueur est un REFUS, pas une
--  correction silencieuse : un surnom coupé à trente sans le dire
--  laisserait le joueur croire qu'il a été enregistré en entier.
select is(
  char_length(surnom_propre(repeat('a', 80))),
  80,
  'LE MÉNAGE NE TRONQUE PAS — LA LONGUEUR EST L''AFFAIRE DU GESTE'
);

-- ── 2 · le geste ────────────────────────────────────────────────────

create temporary table surnom_vu (quoi text primary key, valeur text);
--  LE DROIT D'Y ÉCRIRE : le bloc ci-dessous tourne en `authenticated`,
--  et une table temporaire n'accorde rien à personne par défaut.
grant insert on surnom_vu to authenticated;

do $$
declare v text;
begin
  set local role authenticated;
  perform set_config('request.jwt.claims',
    '{"sub":"dddd0121-0000-0000-0000-0000000000f1","email":"parrain@exemple.fr"}', true);

  --  UN SURNOM ORDINAIRE.
  v := 'passé';
  begin
    perform renommer_un_pokemon(
      '{"pokemonId":"dddd0121-0000-0000-0000-00000000000a","surnom":"  Lili  "}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into surnom_vu values ('ordinaire', v);

  --  TRENTE CARACTÈRES PILE : la borne est inclusive.
  v := 'passé';
  begin
    perform renommer_un_pokemon(
      ('{"pokemonId":"dddd0121-0000-0000-0000-00000000000a","surnom":"'
       || repeat('a', 30) || '"}')::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into surnom_vu values ('trente', v);

  --  TRENTE ET UN : refus.
  v := 'passé';
  begin
    perform renommer_un_pokemon(
      ('{"pokemonId":"dddd0121-0000-0000-0000-00000000000a","surnom":"'
       || repeat('a', 31) || '"}')::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into surnom_vu values ('trente_et_un', v);

  --  TRENTE SUIVIS D'ESPACES : la longueur se compte APRÈS le ménage,
  --  donc ça passe. Un contrôle qui compterait avant refuserait un
  --  surnom parfaitement valable.
  v := 'passé';
  begin
    perform renommer_un_pokemon(
      ('{"pokemonId":"dddd0121-0000-0000-0000-00000000000a","surnom":"'
       || repeat('b', 30) || '     "}')::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into surnom_vu values ('trente_et_des_espaces', v);

  --  LE POKÉMON DU VOISIN.
  v := 'passé';
  begin
    perform renommer_un_pokemon(
      '{"pokemonId":"dddd0121-0000-0000-0000-00000000000b","surnom":"Chipé"}'::jsonb);
  exception when others then v := SQLERRM;
  end;
  insert into surnom_vu values ('pas_a_moi', v);

  --  CE QUE LA FONCTION REND quand on efface le surnom.
  insert into surnom_vu values ('efface',
    renommer_un_pokemon(
      '{"pokemonId":"dddd0121-0000-0000-0000-00000000000a","surnom":"   "}'::jsonb)::text);

  --  ET QUAND RIEN NE CHANGE : deuxième fois de suite, même valeur.
  insert into surnom_vu values ('inchange',
    renommer_un_pokemon(
      '{"pokemonId":"dddd0121-0000-0000-0000-00000000000a","surnom":""}'::jsonb)::text);
end $$;

select is(
  (select valeur from surnom_vu where quoi = 'ordinaire'),
  'passé',
  'ON RENOMME SON PROPRE POKÉMON'
);

select is(
  (select valeur from surnom_vu where quoi = 'trente'),
  'passé',
  'TRENTE CARACTÈRES PASSENT — LA BORNE EST INCLUSIVE'
);

select is(
  (select valeur from surnom_vu where quoi = 'trente_et_un'),
  'SURNOM_TROP_LONG',
  'TRENTE ET UN SONT REFUSÉS, ET LE REFUS SE NOMME'
);

select is(
  (select valeur from surnom_vu where quoi = 'trente_et_des_espaces'),
  'passé',
  'LA LONGUEUR SE COMPTE APRÈS LE MÉNAGE, PAS AVANT'
);

--  LE CONTRÔLE QUI COMPTE LE PLUS DU FICHIER.
select is(
  (select valeur from surnom_vu where quoi = 'pas_a_moi'),
  'PAS_TON_POKEMON',
  'ON NE RENOMME PAS LE POKÉMON DE QUELQU''UN D''AUTRE'
);

select is(
  (select valeur from surnom_vu where quoi = 'efface'),
  '{"surnom": null, "renomme": true}',
  'UN SURNOM VIDE EFFACE, ET LA FONCTION LE DIT'
);

select is(
  (select valeur from surnom_vu where quoi = 'inchange'),
  '{"surnom": null, "renomme": false}',
  'ET DEUX FOIS DE SUITE NE RÉÉCRIT PAS'
);

--  LE SURNOM A SUIVI EN BASE. Un fichier qui ne regarde que les refus
--  laisserait passer une fonction qui accepte sans rien écrire — c'est
--  la leçon de `garanties-boites.sql`.
select is(
  (select surnom from pokemon where id = 'dddd0121-0000-0000-0000-00000000000a'),
  null,
  'ET LA COLONNE EST BIEN REVENUE À NULL'
);

-- ── le décor s'en va ────────────────────────────────────────────────
drop table if exists surnom_vu;
delete from pokemon where id in (
  'dddd0121-0000-0000-0000-00000000000a',
  'dddd0121-0000-0000-0000-00000000000b'
);
delete from joueur where id in (
  'dddd0121-0000-0000-0000-000000000001',
  'dddd0121-0000-0000-0000-000000000002'
);
delete from espece where id = 9400;

select * from finish();
