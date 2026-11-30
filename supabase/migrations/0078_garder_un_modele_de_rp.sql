-- ════════════════════════════════════════════════════════════════════
--  0078 · Garder un modèle de RP
--
--  « J'arrive pas à rajouter des modèles : Ce modèle n'a pas pu être
--  gardé : permission denied for table rp_modele » — 30 novembre.
--
--  ── LE DROIT D'ÉCRIRE PAR COLONNES, ET L'UPSERT QUI EN DEMANDE UNE
--     DE PLUS ───────────────────────────────────────────────────────
--
--  La 0067 serrait les droits d'écriture colonne par colonne, et
--  c'était la bonne intention : `id` et `cree_le` ont leur défaut, et
--  laisser le navigateur poser `cree_le` reviendrait à lui laisser
--  choisir une date.
--
--      grant insert (joueur_id, nom, corps) on rp_modele to authenticated;
--      grant update (nom, corps)            on rp_modele to authenticated;
--
--  Sauf que « garder ce texte » n'est pas un insert : c'est un UPSERT.
--  Le navigateur envoie `Prefer: resolution=merge-duplicates` sur
--  `?on_conflict=joueur_id,nom`, parce que garder deux fois sous le
--  même nom doit REMPLACER. PostgREST le traduit en :
--
--      insert into rp_modele (joueur_id, nom, corps) values (…)
--        on conflict (joueur_id, nom) do update
--           set joueur_id = excluded.joueur_id,
--               nom       = excluded.nom,
--               corps     = excluded.corps;
--
--  Il remet TOUTES les colonnes insérées dans le `set`, `joueur_id`
--  compris. Et `joueur_id` n'était pas dans le `grant update`.
--
--  ── CE QUI REND LA PANNE TOTALE PLUTÔT QU'OCCASIONNELLE ─────────────
--
--  On pourrait croire que seul le second enregistrement échoue, celui
--  qui déclenche vraiment le conflit. Non : PostgreSQL vérifie les
--  droits de colonne du `do update` À LA PLANIFICATION, avant de
--  savoir s'il y aura conflit. Mesuré sur un PostgreSQL 16 réel, avec
--  toutes les migrations rejouées :
--
--    · insert pur                                      → INSERT 0 1
--    · upsert complet, nom déjà pris                   → permission denied
--    · upsert complet, nom JAMAIS VU                   → permission denied
--    · upsert sans `joueur_id` dans le `set`           → INSERT 0 1
--
--  Le bouton n'a donc jamais marché, pas même au premier modèle. Ce
--  qu'on lisait à l'écran — « Ce modèle n'a pas pu être gardé :
--  permission denied for table rp_modele » — était le message de la
--  base, rendu mot pour mot par `ecrire.ts`. C'est ce qui a permis de
--  trouver la cause en une heure plutôt qu'en une journée.
--
--  ── POURQUOI OUVRIR `joueur_id` NE DESSERRE RIEN ────────────────────
--
--  Le droit de colonne n'est pas ce qui protège `joueur_id` : c'est la
--  RLS, et elle ne bouge pas.
--
--      create policy rp_modele_reecriture … for update to authenticated
--        using      (joueur_id in (select mes_joueurs()))
--        with check (joueur_id in (select mes_joueurs()));
--
--  Vérifié sur la même base, UNE FOIS LE GRANT ÉLARGI :
--
--    · `set joueur_id = null`  (offrir son modèle au forum entier)
--        → new row violates row-level security policy
--    · `set joueur_id = <quelqu'un d'autre>`
--        → new row violates row-level security policy
--    · `set cree_le = now()`
--        → permission denied for table rp_modele
--
--  Les deux gardes tiennent chacune son rôle : la RLS dit À QUI la
--  ligne peut appartenir, le droit de colonne dit QUELLES colonnes
--  existent pour le navigateur. `cree_le` et `id` restent fermés.
--
--  L'autre réparation possible — faire écrire au navigateur un
--  `?columns=` qui exclut `joueur_id` du `set` — n'existe pas dans
--  PostgREST : il n'y a pas de moyen de choisir les colonnes du
--  `do update`. C'était donc le grant ou rien.
-- ════════════════════════════════════════════════════════════════════

grant update (joueur_id, nom, corps) on rp_modele to authenticated;

comment on table rp_modele is
  'Les modèles de RP : ceux du forum (`joueur_id` nul, posés avec la '
  'clé de service) et ceux que chacun se garde. Le navigateur écrit '
  '`joueur_id`, `nom` et `corps` — `joueur_id` parce que l''upsert de '
  'PostgREST le remet dans son `do update`, et c''est la RLS, pas le '
  'droit de colonne, qui l''empêche de désigner quelqu''un d''autre. '
  '`id` et `cree_le` restent fermés.';
