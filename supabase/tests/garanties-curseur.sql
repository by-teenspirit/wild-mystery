--  ════════════════════════════════════════════════════════════════
--  supabase/tests/garanties-curseur.sql
--
--  LE CURSEUR D'UN SUJET (migration 0117), dans son propre fichier.
--
--  ── POURQUOI PAS DANS `garanties.sql` ────────────────────────────
--
--  Ces sept garanties y ont été écrites le 11 décembre, et par
--  malchance APRÈS son `select * from finish();`. Elles comptaient
--  donc dans son plan — passé de 447 à 454 — et ne s'exécutaient
--  jamais. La seule trace était « Looks like you planned 454 tests
--  but ran 447 », une ligne de sortie que personne ne lit, et le CI
--  restait vert.
--
--  Les remonter avant `finish()` les faisait bien tourner, mais
--  cassait `outils/migrations-rejouables.sh` — qui relance toute la
--  suite sur la même base après un second montage des migrations. La
--  cause exacte est dans les entrailles de pgTAP (`__tcache__`
--  introuvable au `finish()` du second tour) et n'a pas été élucidée.
--
--  UN FICHIER À PART RÉPOND AUX DEUX : `pg_prove --ext .sql
--  supabase/tests/` ramasse tout le dossier, donc rien à ajouter au
--  CI ni au script de rejeu, et un plan de sept se lit mieux qu'un
--  plan de 454 pour tout le jeu.
--
--  ── IL NE LAISSE RIEN DERRIÈRE LUI ───────────────────────────────
--
--  Deux lignes nettoyées à l'entrée et à la sortie. La première
--  garantie dit « un sujet jamais lu se lit depuis le début » : elle
--  n'a de sens que si le sujet n'a jamais été lu.
--  ════════════════════════════════════════════════════════════════

--  ── PAS DE `begin` / `rollback` AUTOUR ───────────────────────────
--
--  Essayé d'abord, et `finish()` tombait sur « relation __tcache__
--  does not exist » — la table temporaire de pgTAP ne survit pas à
--  cette enveloppe ici. `garanties.sql` n'en a pas non plus, et c'est
--  pour ça qu'il passe. On nettoie donc à la main, aux deux bouts.
select plan(7);

delete from releve_sujet where sujet_id in (990099, 991036);

--  ── LE CURSEUR D'UN SUJET (0117) ──────────────────────────────────

--
--  Deux fonctions, et trois propriétés qui comptent plus que leur
--  existence : un sujet jamais lu se lit « depuis le début », le
--  curseur ne recule jamais, et deux sujets ne se mélangent pas.
--
--  LA TROISIÈME EST LA RAISON D'ÊTRE DE LA TABLE. `releve` suit les
--  forums et `releve_sujet` suit les sujets ; 99 est un numéro valide
--  des deux côtés, et les confondre ferait lire t99 depuis le curseur
--  du forum 99.

--  DES NUMÉROS QUE RIEN D'AUTRE NE TOUCHE. Écrits avec 99 et 1036,
--  ces essais passaient ou tombaient selon qu'on avait exercé le
--  curseur à la main avant eux — ce qui est arrivé. Un essai qui
--  dépend de ce qui s'est passé avant ne garantit rien.
select is(
  (releve_sujet_suivi('{"sujetId": 990099}'::jsonb)->>'dernierMessage')::bigint,
  0::bigint,
  'un sujet jamais lu se lit depuis le début, et non en erreur'
);

select is(
  releve_sujet_avancer('{"sujetId": 990099, "dernierMessage": 500}'::jsonb),
  500::bigint,
  'le curseur d un sujet s avance'
);

select is(
  (releve_sujet_suivi('{"sujetId": 990099}'::jsonb)->>'dernierMessage')::bigint,
  500::bigint,
  'et se relit où on l a laissé'
);

select is(
  releve_sujet_avancer('{"sujetId": 990099, "dernierMessage": 200}'::jsonb),
  500::bigint,
  'UN PASSAGE EN RETARD NE LE FAIT PAS RECULER : relire ne coûte rien, mais le journal finirait par s en plaindre'
);

select is(
  (releve_sujet_suivi('{"sujetId": 991036}'::jsonb)->>'dernierMessage')::bigint,
  0::bigint,
  'et deux sujets ont deux curseurs'
);

--  LA RELÈVE SEULE. Avancer le curseur de t99 ferait disparaître les
--  demandes d analyse des autres joueurs sans laisser de trace.
select ok(
  not has_function_privilege('anon', 'releve_sujet_avancer(jsonb)', 'execute'),
  'un visiteur ne peut pas déplacer le curseur d un sujet'
);

select ok(
  not has_function_privilege('authenticated', 'releve_sujet_avancer(jsonb)', 'execute'),
  'un joueur connecté non plus'
);


rollback;

--  ON REPART PROPRE. Le bloc ci-dessus nettoie ses deux lignes avant
--  de mesurer ; il les nettoie aussi après, et c'est ce qui le rend
--  NEUTRE. `outils/migrations-rejouables.sh` relance toute cette suite
--  sur la même base après un second montage des migrations : une
--  garantie qui laisse une ligne derrière elle fait dire autre chose au
--  second tour.
--
--  Le reste de la suite y arrive déjà. Ces sept-là n'y arrivaient pas,
--  et ça ne se voyait pas : elles étaient écrites APRÈS `finish()`,
--  donc jamais exécutées.
delete from releve_sujet where sujet_id in (990099, 991036);

delete from releve_sujet where sujet_id in (990099, 991036);

select * from finish();
