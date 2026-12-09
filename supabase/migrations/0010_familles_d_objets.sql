-- ════════════════════════════════════════════════════════════════════
--  0010 · les familles d'objets, alignées sur le catalogue réel
--
--  `0001` fixait `famille in ('ball','soin','pierre','fossile','divers')`
--  AVANT qu'un catalogue existe. Le catalogue est arrivé le 5 octobre
--  (`data/objets.json`, 34 articles) et en utilise six, dont quatre que
--  la contrainte refuse : `statut`, `rappel`, `evolution`, `tenu`.
--
--  Le `insert` du seed échouait donc deux fois, et la première erreur
--  cachait la seconde.
--
--  ── POURQUOI ÉLARGIR PLUTÔT QUE REPLIER ─────────────────────────────
--
--  On aurait pu ranger les soins de statut et les rappels sous `soin`,
--  et les objets tenus sous `divers`. C'est ce que le schéma suggérait.
--  Mais la famille sert à GROUPER LE CATALOGUE DANS LE MESSAGE du sujet
--  de boutique — « Les soins », « Les soins de statut », « Les rappels »
--  — et replier ici obligerait à tenir un second groupement ailleurs.
--  Deux groupements du même catalogue finiraient par diverger, comme
--  tout le reste cette semaine.
--
--  ── `pierre` DEVIENT `evolution` ────────────────────────────────────
--
--  Même chose sous deux noms. Aucune ligne ne porte `pierre` — la table
--  n'en a qu'une, une Poké Ball d'essai — donc rien à migrer. On garde
--  `fossile` et `divers` : ils ne sont pas au catalogue parce que ces
--  objets NE SE VENDENT PAS, pas parce qu'ils n'existent pas.
--
--  ── LES IDENTIFIANTS DU CATALOGUE SONT UNE PLAGE RÉSERVÉE ───────────
--
--  `id` est `generated always as identity`, et le seed force 990001 et
--  suivants avec `overriding system value`. La séquence, elle, n'est
--  PAS déplacée : on veut qu'un objet créé plus tard par la base prenne
--  1, 2, 3… et pas 990104. La plage haute est au catalogue, la basse à
--  la base, et elles ne se croisent pas avant cent mille objets.
-- ════════════════════════════════════════════════════════════════════

--  ── POURQUOI ON NE DÉTRUIT PAS LA CONTRAINTE AVANT DE LA POSER ──────
--
--  Ces vingt lignes étaient `drop constraint if exists` puis `add
--  constraint`. Sur une base vierge, c'est la même chose. REJOUÉE SUR
--  UNE BASE VIVANTE, ce n'est pas du tout la même chose : la 0090 a
--  élargi cette contrainte pour y faire entrer `'ct'`, et rejouer
--  celle-ci la REMPLACE par la version étroite d'avant — qui tombe
--  aussitôt sur les cent CT du catalogue :
--
--      ERROR: check constraint "objet_famille_check" of relation
--      "objet" is violated by some row
--
--  Et ce rejeu n'est pas théorique : c'est exactement le cas du
--  17 novembre, quand la table des migrations de la base distante
--  s'était arrêtée à la 0015 alors que la base portait la 0029. La
--  production, elle, PORTE le catalogue. Un `supabase db push` dans
--  cette situation s'arrêterait ici.
--
--  Repéré le 9 décembre par `outils/migrations-rejouables.sh`, le jour
--  où le travail des garanties a commencé à semer le catalogue avant
--  de mesurer. Le contrôle existait depuis le 17 novembre ; il lui
--  manquait seulement une base qui ressemble à la vraie.
--
--  ── ET « SI ELLE MANQUE » NE SUFFIT PAS ─────────────────────────────
--
--  La 0001 a DÉJÀ posé une contrainte de ce nom, avec sa liste de
--  cinq. Ne rien faire quand elle existe ferait échouer le seed sur
--  une base vierge — l'erreur même que ce fichier était venu réparer.
--
--  Le bon critère est donc ce que la contrainte en place ACCEPTE, et
--  `'tenu'` le dit à lui seul : la 0001 ne l'a pas, celle d'ici l'a,
--  et la 0090 — qui n'ajoute que `'ct'` — l'a gardé. Absent, on
--  remplace ; présent, la définition en place est au moins aussi large
--  que la nôtre, et c'est elle qui a raison.
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'objet_famille_check'
       and conrelid = 'objet'::regclass
       and pg_get_constraintdef(oid) like '%''tenu''%'
  ) then
    alter table objet drop constraint if exists objet_famille_check;
    alter table objet
      add constraint objet_famille_check
      check (famille in (
        'ball',       -- les balls de capture
        'soin',       -- rendre des PV
        'statut',     -- soigner un statut
        'rappel',     -- ranimer un pokémon K.O.
        'evolution',  -- pierres et objets d'évolution
        'tenu',       -- objets qu'un pokémon tient
        'fossile',    -- se trouvent, ne se vendent pas
        'divers'      -- le reste
      ));
  end if;
end $$;
