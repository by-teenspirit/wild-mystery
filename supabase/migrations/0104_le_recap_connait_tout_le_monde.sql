-- ════════════════════════════════════════════════════════════════════
--  0104 — « où j'en suis » lit le sujet entier, pas la page affichée
--
--  « "où j'en suis" ne lit que la page, pas le sujet entier. »
--  — 4 décembre 2026, sur /t1020p25.
--
--  ── LA CAUSE, TROUVÉE EN LISANT LE CHEMIN DU PSEUDO ─────────────────
--
--  Les CHIFFRES du récapitulatif venaient déjà de la base, pour le
--  sujet entier : `mon_sujet` pour l'équipe et le combat,
--  `registre?sujet_id=eq.N` pour les lignes. Ce n'était pas là.
--
--  C'était le NOM. `lecteurDePseudos` construit sa table en parcourant
--  les messages PRÉSENTS DANS LA PAGE :
--
--      for (const post of doc.querySelectorAll('[class*="post--"]'))
--
--  et `colonnesDuBilan` écarte, en une ligne, tout joueur qu'il ne
--  sait pas nommer :
--
--      const pseudo = pseudos.get(joueurId);
--      if (pseudo === undefined) continue;
--
--  Sur la page 25 d'un sujet, les joueurs qui ont écrit page 1
--  n'existent dans aucun `post--` : ils n'ont pas de nom, donc pas de
--  colonne. Leurs lignes de registre étaient là, lues, cumulées, puis
--  jetées faute d'étiquette.
--
--  ── POURQUOI LE PSEUDO DOIT VENIR D'ICI ─────────────────────────────
--
--  `joueur.pseudo` existe, mais la RLS de la table ne laisse chacun
--  lire que SES fiches — « chacun lit ses fiches ». Une requête
--  PostgREST sur `registre?select=...,joueur(pseudo)` rendrait donc
--  `null` pour tout le monde sauf soi.
--
--  `repertoire()` est publique et rend les pseudos, mais elle les
--  rend avec `forum_user_id` et PAS avec `joueur.id` : le registre
--  travaille en `joueur_id`, les deux listes ne se recollent pas.
--
--  `mon_sujet` est déjà la porte du récapitulatif, déjà
--  `security definer`, et déjà bornée à un sujet. C'est là que le nom
--  manque, c'est là qu'on l'ajoute.
--
--  ── CE QU'ON OUVRE, ET CE QU'ON N'OUVRE PAS ─────────────────────────
--
--  On rend, POUR CE SUJET SEULEMENT, les pseudos des personnages qui
--  y ont une ligne de registre. C'est exactement la même information
--  que la page : pour avoir une ligne de registre dans un sujet, il
--  faut y avoir agi, donc y avoir posté sous ce pseudo. On ne révèle
--  rien de neuf — on cesse d'oublier ce que la page 1 disait.
--
--  ON NE REND NI `forum_user_id`, NI LE GROUPE, NI RIEN D'AUTRE : un
--  identifiant et un pseudo, les deux colonnes dont l'étiquette a
--  besoin.
--
--  UN VISITEUR DÉCONNECTÉ N'A TOUJOURS RIEN : la fonction rend `null`
--  avant toute lecture quand `joueur_courant()` est vide, et cette
--  garde-là ne bouge pas.
--
--  ── ÉCRITE À PARTIR DU TEXTE EN BASE, PAS DE MA MÉMOIRE ─────────────
--
--  `mon_sujet` fait 177 lignes et touche au combat, à l'équipe, aux
--  PV et au sac. La 0101 a appris la leçon à mes dépens : j'avais
--  réécrit `valider_le_personnage` de mémoire et le corps réel était
--  substantiellement différent. On relit donc le corps DEPUIS
--  `pg_proc`, on y fait deux remplacements, et chacun est gardé par un
--  `assert` qui exige exactement une occurrence. Si le corps change un
--  jour, cette migration refuse de tourner au lieu d'écraser.
-- ════════════════════════════════════════════════════════════════════

do $migration$
declare
  v_def   text;
  v_neuf  text;
  v_avant text;
  v_apres text;
begin
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'mon_sujet';

  if v_def is null then
    raise exception 'mon_sujet est introuvable : la 0104 ne sait pas sur quoi travailler';
  end if;

  --  ── DÉJÀ FAITE ? ALORS ON SORT ─────────────────────────────────
  --
  --  Relevé le 10 décembre sur la base de production : `mon_sujet`
  --  portait déjà `'pseudos', v_pseudos` alors que la table de suivi
  --  s'arrêtait bien avant. Une base qui a reçu le changement hors du
  --  chemin normal n'est pas une base qu'on ne reconnaît pas — c'est
  --  une base où il n'y a plus rien à faire.
  --
  --  Toutes les autres migrations se rejouent sans se plaindre, parce
  --  qu'elles remplacent franchement. Celle-ci réécrit un corps lu en
  --  base, donc elle doit distinguer trois états et pas deux : à
  --  faire, DÉJÀ FAITE, et méconnaissable. Le garde-fou en dessous ne
  --  perd rien de sa force : il ne parle plus que du troisième.
  if position('''pseudos'', v_pseudos' in v_def) > 0 then
    raise notice '0104 : mon_sujet porte déjà les pseudos, rien à faire';
    return;
  end if;

  --  ── 1 · LA VARIABLE ────────────────────────────────────────────
  v_avant := E'  v_sac    jsonb;\n';
  v_apres := E'  v_sac    jsonb;\n  v_pseudos jsonb;\n';
  if (length(v_def) - length(replace(v_def, v_avant, ''))) / length(v_avant) <> 1 then
    raise exception 'la déclaration de v_sac n''apparaît pas exactement une fois dans mon_sujet';
  end if;
  v_neuf := replace(v_def, v_avant, v_apres);

  --  ── 2 · LA LECTURE, ET LA CLEF DE SORTIE ───────────────────────
  --
  --  `distinct on (j.id)` parce qu'un joueur a autant de lignes de
  --  registre qu'il a agi : on veut un nom par personne, pas un par
  --  geste.
  v_avant := E'  return jsonb_build_object(\n'
          || E'    ''equipe'', v_equipe,\n'
          || E'    ''combat'', v_combat,\n'
          || E'    ''fini'',   v_fini,\n'
          || E'    ''sac'',    v_sac\n'
          || E'  );\n';
  v_apres := E'  --  ── LES NOMS DU SUJET, DEPUIS LA 0104 ────────────────────────\n'
          || E'  --\n'
          || E'  --  Le récapitulatif ne savait nommer que les joueurs dont un\n'
          || E'  --  message était dans la page affichée. Sur la page 25, ceux de\n'
          || E'  --  la page 1 perdaient leur colonne.\n'
          || E'  select coalesce(jsonb_agg(jsonb_build_object(\n'
          || E'           ''joueurId'', x.id,\n'
          || E'           ''pseudo'',   x.pseudo\n'
          || E'         )), ''[]''::jsonb)\n'
          || E'    into v_pseudos\n'
          || E'    from (select distinct on (j.id) j.id, j.pseudo\n'
          || E'            from registre r\n'
          || E'            join joueur j on j.id = r.joueur_id\n'
          || E'           where r.sujet_id = v_sujet\n'
          || E'             and j.pseudo is not null\n'
          || E'             and btrim(j.pseudo) <> ''''\n'
          || E'           order by j.id) x;\n'
          || E'\n'
          || E'  return jsonb_build_object(\n'
          || E'    ''equipe'',  v_equipe,\n'
          || E'    ''combat'',  v_combat,\n'
          || E'    ''fini'',    v_fini,\n'
          || E'    ''sac'',     v_sac,\n'
          || E'    ''pseudos'', v_pseudos\n'
          || E'  );\n';
  if (length(v_neuf) - length(replace(v_neuf, v_avant, ''))) / length(v_avant) <> 1 then
    raise exception 'le bloc de retour de mon_sujet n''est pas celui attendu par la 0104';
  end if;
  v_neuf := replace(v_neuf, v_avant, v_apres);

  execute v_neuf;
end
$migration$;

--  LES DROITS SE REPOSENT : `create or replace` les garde, mais un
--  `pg_get_functiondef` rejoué perd le `revoke` si quelqu'un l'a
--  relâché entre-temps. On redit ce que la fonction a toujours eu.
revoke all on function mon_sujet(jsonb) from public;
grant execute on function mon_sujet(jsonb) to anon, authenticated;
