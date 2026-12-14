--  ════════════════════════════════════════════════════════════════
--  supabase/tests/garanties-appels.sql
--
--  LA FORME QUE POSTGREST ATTEND, vérifiée dans la base.
--
--  ── POURQUOI CE FICHIER, PUISQUE LE GARDE-FOU LE FAIT DÉJÀ ───────
--
--  La règle 44 du garde-fou croise les fonctions appelées par le
--  relais avec leurs signatures dans `supabase/migrations/`. Elle
--  attrape le défaut au commit, et c'est le bon endroit.
--
--  Mais elle lit la SOURCE. Elle ne peut rien dire d'une base où la
--  migration n'est jamais passée — et celle de Callista a dérivé une
--  fois déjà (la 0104 appliquée hors du chemin normal, jamais
--  élucidée). Ces garanties-ci interrogent `pg_proc` : elles disent ce
--  que la base PORTE, pas ce que le dépôt DEMANDE.
--
--  ── CE QUI EST MESURÉ ────────────────────────────────────────────
--
--  Les deux fonctions réparées par la 0118. Elles ne prenaient aucun
--  argument, et le relais envoie tous ses appels en
--  `{ p: <argument> }` : PostgREST cherchait `…(p …)`, ne trouvait
--  rien, et rendait 404 avec « not found in the schema cache ». Le
--  message désignait le cache ; la cause était la signature.
--
--  ET QU'ELLES NE SOIENT PAS EN DOUBLE. `create or replace` ne
--  remplace pas une fonction dont la signature change : sans le
--  `drop` de la 0118, la base porterait les DEUX, et PostgREST
--  refuserait alors de choisir — « could not choose the best candidate
--  function ». Un 404 deviendrait un 300, ce qui n'est pas un progrès.
--  ════════════════════════════════════════════════════════════════

select plan(8);

--  ── medailles_sans_compteur ──────────────────────────────────────
select is(
  (select count(*)::int from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'medailles_sans_compteur'),
  1,
  'medailles_sans_compteur existe en un seul exemplaire, pas surchargée'
);

select is(
  (select pg_get_function_identity_arguments(p.oid) from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'medailles_sans_compteur'),
  'p jsonb',
  'et elle prend « p jsonb », ce que PostgREST cherche'
);

select ok(
  has_function_privilege('service_role', 'medailles_sans_compteur(jsonb)', 'execute'),
  'la relève peut l appeler'
);

select ok(
  not has_function_privilege('anon', 'medailles_sans_compteur(jsonb)', 'execute'),
  'un visiteur ne peut pas auditer les compteurs du jeu'
);

--  ── joueurs_a_relever ────────────────────────────────────────────
--
--  Celle-ci n'avait jamais crié : sa tâche ne tourne qu'une fois par
--  semaine, et son 404 passe pour « rien à relever ».
select is(
  (select count(*)::int from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'joueurs_a_relever'),
  1,
  'joueurs_a_relever existe en un seul exemplaire, pas surchargée'
);

select is(
  (select pg_get_function_identity_arguments(p.oid) from pg_proc p
     join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'joueurs_a_relever'),
  'p jsonb',
  'et elle prend « p jsonb » elle aussi'
);

select ok(
  has_function_privilege('service_role', 'joueurs_a_relever(jsonb)', 'execute'),
  'la relève peut l appeler'
);

select ok(
  not has_function_privilege('anon', 'joueurs_a_relever(jsonb)', 'execute'),
  'un visiteur ne peut pas lister les joueurs par cette porte'
);

select * from finish();
