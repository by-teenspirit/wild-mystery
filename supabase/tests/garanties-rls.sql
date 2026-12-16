-- ════════════════════════════════════════════════════════════════════
--  RLS : ce qu'un joueur voit, et ce qu'il ne voit pas
--
--  ── POURQUOI CETTE SUITE N'EXISTAIT PAS ─────────────────────────────
--
--  Les 294 essais de contrat passent par `psql` en `postgres`, et les
--  706 garanties pgTAP aussi. `postgres` CONTOURNE RLS : il voit tout,
--  toujours, quelles que soient les politiques. Toute la mesure de
--  cette base se faisait donc avec les yeux qui ne peuvent pas voir le
--  défaut qu'on cherche.
--
--  Un joueur qui lirait l'équipe d'un autre ne casserait aucun essai.
--
--  ── CE QUI REND LA MESURE POSSIBLE ──────────────────────────────────
--
--  `auth_courant()` lit `request.jwt.claims` plutôt que d'appeler
--  `auth.uid()`, et la 0004 dit pourquoi, mot pour mot : « pour que la
--  fonction se comporte à l'identique sur un PostgreSQL nu : les
--  politiques RLS deviennent testables hors Supabase, en posant
--  simplement `set request.jwt.claims` ». Cette suite est ce que cette
--  phrase promettait.
--
--  ── TROIS MESURES, ET LA TROISIÈME EST LA VRAIE ─────────────────────
--
--  1. Toute table porte RLS. Une table ajoutée sans, c'est une table
--     grande ouverte à qui a la clé publiable — qui est dans le dépôt.
--  2. Les politiques LARGES sont exactement les quatre connues. Elles
--     disent toutes leur intention dans leur nom : « le catalogue est
--     public », « le registre est public », « les médailles obtenues se
--     lisent par tous ». Une cinquième fait crier.
--  3. Et pour de vrai : deux joueuses, un Pokémon chacune, et on
--     regarde avec les yeux de la première.
--
--  PLAGE 9460-9479. Les voisines : 9440-9459 la première case libre,
--  9420-9439 les capacités, 9400-9419 le surnom.
-- ════════════════════════════════════════════════════════════════════

--  ── `begin;` N'EST PAS DE LA POLITESSE ICI ──────────────────────────
--
--  Sans lui, psql est en autocommit : chaque instruction est sa propre
--  transaction, et `set local` — qui ne vaut QUE dans une transaction —
--  n'a aucun effet. Le rôle reste `postgres`, qui contourne RLS, et
--  cette suite mesure alors exactement ce qu'elle prétend interdire :
--  tout le monde voit tout, et elle appelle ça un défaut de RLS.
--
--  C'est ce qui m'est arrivé au premier passage. J'ai lu « Aube voit
--  les deux Pokémon » et j'ai cru tenir une faille ; je tenais un
--  `begin;` manquant. Les insertions, elles, étaient bien commitées.
begin;

select plan(10);

-- ────────────────────────────────────────────────────────────────────
--  1 · TOUTE TABLE PORTE RLS
-- ────────────────────────────────────────────────────────────────────

select is(
  (select coalesce(string_agg(c.relname, ', ' order by c.relname), 'aucune')
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  'aucune',
  'AUCUNE TABLE SANS RLS — une table ouverte l''est à qui a la clé publiable, qui est dans le dépôt'
);

-- ────────────────────────────────────────────────────────────────────
--  2 · LES POLITIQUES LARGES SONT CELLES QU'ON A VOULUES
--
--  « Large » veut dire : une politique de lecture sans condition
--  (`using (true)`) sur une table qui porte un `joueur_id`. Sur une
--  table de catalogue, c'est normal ; sur une table de joueur, c'est
--  tout le contenu de tous les comptes.
-- ────────────────────────────────────────────────────────────────────

select is(
  (select coalesce(string_agg(p.tablename || '.' || p.policyname, ', ' order by p.tablename), 'aucune')
     from pg_policies p
    where p.schemaname = 'public'
      and p.cmd in ('SELECT', 'ALL')
      and (p.qual is null or p.qual = 'true')
      and exists (select 1 from information_schema.columns ic
                   where ic.table_schema = 'public' and ic.table_name = p.tablename
                     and ic.column_name = 'joueur_id')),
  'badge.le catalogue est public, defi.defi_lecture, '
  || 'medaille_obtenue.les médailles obtenues se lisent par tous, registre.le registre est public',
  'LES QUATRE POLITIQUES LARGES SONT CELLES QU''ON CONNAÎT'
);

-- ────────────────────────────────────────────────────────────────────
--  3 · ET MAINTENANT, POUR DE VRAI
-- ────────────────────────────────────────────────────────────────────

insert into espece (id, nom_fr, types, stade, pv_base)
values (9460, 'Vueboule', array['normal'], 1, 40)
  on conflict (id) do nothing;

insert into joueur (id, forum_user_id, pseudo, groupe, auth_id, courriel, lie_le)
values ('dddd9460-0000-0000-0000-00000000000a', 9461, 'Aube', 'hardi',
        'dddd9460-0000-0000-0000-0000000000fa', 'aube@exemple.fr', now()),
       ('dddd9460-0000-0000-0000-00000000000b', 9462, 'Brume', 'doux',
        'dddd9460-0000-0000-0000-0000000000fb', 'brume@exemple.fr', now())
  on conflict (id) do nothing;

insert into pokemon (id, joueur_id, espece_id, emplacement, position)
values ('dddd9460-0000-0000-0000-0000000000a1',
        'dddd9460-0000-0000-0000-00000000000a', 9460, 'equipe', 1),
       ('dddd9460-0000-0000-0000-0000000000b1',
        'dddd9460-0000-0000-0000-00000000000b', 9460, 'equipe', 1)
  on conflict (id) do nothing;

--  ── ON REGARDE SOUS LE RÔLE, ON JUGE EN POSTGRES ────────────────────
--
--  `authenticated` N'A PAS LE DROIT D'APPELER pgTAP. Un `select is(…)`
--  posé après le changement de rôle tombe sur « permission denied for
--  function is », la transaction s'avorte, et les six contrôles
--  suivants ne tournent pas du tout — « planned 9 but ran 2 ».
--
--  D'où ce détour : on RELÈVE sous le rôle, dans une table de passage,
--  puis on revient en `postgres` pour JUGER. Ce qui est mesuré reste ce
--  qu'un joueur voit ; seule la comparaison change de mains.
create temporary table vu (quoi text primary key, valeur text);
grant insert on vu to authenticated, anon;

--  ── LES YEUX D'AUBE ─────────────────────────────────────────────────
--
--  `set local` : tout retombe au `rollback` de fin, et le rôle revient
--  de lui-même.
set local role authenticated;
set local request.jwt.claims = '{"sub":"dddd9460-0000-0000-0000-0000000000fa"}';

insert into vu
select 'aube_compte', count(*)::text from pokemon
 where id in ('dddd9460-0000-0000-0000-0000000000a1',
              'dddd9460-0000-0000-0000-0000000000b1');

insert into vu
select 'aube_lequel', coalesce(max(joueur_id::text), 'aucun') from pokemon
 where id in ('dddd9460-0000-0000-0000-0000000000a1',
              'dddd9460-0000-0000-0000-0000000000b1');

insert into vu
select 'aube_ecritures_de_brume', count(*)::text from ecriture
 where joueur_id = 'dddd9460-0000-0000-0000-00000000000b';

--  ── LES YEUX DE BRUME, POUR QUE LA MESURE AIT DEUX CÔTÉS ────────────
--
--  Sans ce retournement, une politique qui rendrait TOUJOURS la ligne
--  d'Aube, quel que soit le jeton, passerait les contrôles précédents
--  sans que rien ne le dise.
set local request.jwt.claims = '{"sub":"dddd9460-0000-0000-0000-0000000000fb"}';

insert into vu
select 'brume_lequel', coalesce(max(joueur_id::text), 'aucun') from pokemon
 where id in ('dddd9460-0000-0000-0000-0000000000a1',
              'dddd9460-0000-0000-0000-0000000000b1');

--  ── UN COMPTE QUI N'EST RATTACHÉ À PERSONNE ─────────────────────────
--
--  La chaîne VIDE, pas l'absence de réglage : `current_setting(…, true)`
--  rend '' quand rien n'est posé, et c'est le cas que la 0004 a corrigé
--  en passant — `''::jsonb` levait « invalid input syntax for type
--  json », ce qui faisait TOMBER la requête au lieu de ne rien rendre.
--
--  ON MESURE ICI EN `authenticated` ET NON EN `anon` : `anon` n'a même
--  pas le droit de LIRE la table `pokemon`, donc la requête s'arrête au
--  droit et RLS n'est jamais consulté. C'est plus sûr, mais ça ne
--  mesure plus RLS — et je l'ai découvert en me prenant « permission
--  denied for table pokemon » en pleine suite. Le vrai cas limite est
--  celui-ci : un compte authentifié qui ne correspond à aucun joueur.
set local request.jwt.claims = '';

insert into vu
select 'sans_jeton_compte', count(*)::text from pokemon
 where id in ('dddd9460-0000-0000-0000-0000000000a1',
              'dddd9460-0000-0000-0000-0000000000b1');

--  LE CATALOGUE, LUI, RESTE LISIBLE — et là `anon` a bien le droit,
--  parce que les espèces s'affichent pour un visiteur. Une suite qui ne
--  mesurerait que les refus passerait au vert sur une base où RLS
--  bloque TOUT, y compris ce qui doit s'afficher sans compte.
set local role anon;
insert into vu select 'anon_especes', count(*)::text from espece;

reset role;

--  ET CE QUE `anon` NE PEUT MÊME PAS OUVRIR. Trois tables de joueur,
--  fermées au niveau du droit et pas seulement de la politique : le
--  navigateur passe par des fonctions, jamais par les tables.
insert into vu
select 'anon_tables_ouvertes',
       coalesce(string_agg(t.relname, ', ' order by t.relname), 'aucune')
  from pg_class t join pg_namespace n on n.oid = t.relnamespace
 where n.nspname = 'public' and t.relkind = 'r'
   and t.relname in ('pokemon', 'joueur', 'ecriture')
   and has_table_privilege('anon', t.oid, 'select');

--  ── ET MAINTENANT ON JUGE ───────────────────────────────────────────

select is((select valeur from vu where quoi = 'aube_compte'), '1',
          'AUBE NE VOIT QUE SON POKÉMON, PAS CELUI DE BRUME');

select is((select valeur from vu where quoi = 'aube_lequel'),
          'dddd9460-0000-0000-0000-00000000000a',
          'ET CELUI QU''ELLE VOIT EST BIEN LE SIEN');

select is((select valeur from vu where quoi = 'aube_ecritures_de_brume'), '0',
          'ELLE NE VOIT RIEN DE CE QUE BRUME ÉCRIT');

select is((select valeur from vu where quoi = 'brume_lequel'),
          'dddd9460-0000-0000-0000-00000000000b',
          'ET BRUME VOIT LE SIEN, PAS CELUI D''AUBE');

select is((select valeur from vu where quoi = 'sans_jeton_compte'), '0',
          'UN COMPTE RATTACHÉ À PERSONNE NE VOIT AUCUN DES DEUX');

select is((select valeur from vu where quoi = 'anon_tables_ouvertes'), 'aucune',
          'ET `anon` NE PEUT MÊME PAS OUVRIR pokemon, joueur NI ecriture');

select cmp_ok((select valeur::int from vu where quoi = 'anon_especes'), '>', 0,
              'LE CATALOGUE DES ESPÈCES RESTE LISIBLE SANS COMPTE');

select is(current_user::text, 'postgres',
          'ET LE RÔLE EST RENDU — sans quoi tout ce qui suit mesurerait autre chose');

select * from finish();

rollback;
