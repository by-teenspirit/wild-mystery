-- ════════════════════════════════════════════════════════════════════
--  0123 — un droit qui ne tenait qu'à l'ordre des migrations
--
--  ── CE QUI A ÉTÉ TROUVÉ, ET COMMENT ─────────────────────────────────
--
--  Le 15 décembre, en montant une base d'essai neuve pour les
--  capacités : `vie de Rhode · anon lit l'encart` tombe avec
--  « permission denied for function journal_dernieres ». Rien dans le
--  lot ne touche à cette fonction.
--
--  LA CAUSE EST ÉCRITE DEPUIS DES SEMAINES dans l'en-tête de
--  `outils/migrations-rejouables.sh`, à propos d'une AUTRE fonction :
--
--    « La 0008 révoque `execute on all functions in schema public from
--    anon, authenticated`. Au premier montage elle passe AVANT que les
--    fonctions des migrations suivantes existent — elles gardent donc
--    leur droit par défaut à `public`. Au second, elle les atteint. »
--
--  `journal_dernieres` est née dans la 0014, donc APRÈS la 0008. Son
--  `grant execute … to anon` est bien écrit — ligne 136 de la 0014 —
--  mais il n'est jamais rejoué : au second montage, la 0014 s'arrête
--  à sa ligne 57 sur « type evenement_de_rhode already exists », bien
--  avant d'arriver au grant. La révocation de la 0008, elle, passe.
--
--  MESURÉ DANS LES DEUX SENS sur une base montée une fois :
--
--    avant la 0008 rejouée  : anon a le droit     (t)
--    après la 0008 rejouée  : anon ne l'a plus    (f)
--    après la 0014 rejouée  : anon ne l'a toujours pas
--
--  ── POURQUOI PERSONNE NE L'A VU ─────────────────────────────────────
--
--  `migrations-rejouables.sh` rejoue bien les migrations deux fois, et
--  il a été écrit POUR attraper ce genre de chose. Mais ce qu'il lance
--  ensuite, c'est pgTAP — qui tourne en `postgres`, le propriétaire.
--  Un droit perdu par `anon` est invisible à un propriétaire. Seuls les
--  essais de contrat prennent le rôle `anon`, et eux ne tournent pas
--  après un rejeu.
--
--  LA PRODUCTION N'EST PAS TOUCHÉE AUJOURD'HUI : sa base a été montée
--  une seule fois, et le droit est là. Le jour où elle rejoue — c'est-
--  à-dire le jour où la table des migrations est en retard sur la base,
--  le seul moment où l'on rejoue — l'encart de la vie de Rhode
--  deviendrait muet pour tout visiteur déconnecté, sans message et sans
--  cause visible.
--
--  ── LA RÉPARATION EST UN `grant`, PAS UNE RÉÉCRITURE ────────────────
--
--  On ne touche NI à la 0008 — sa révocation est voulue, c'est elle qui
--  ferme la surface — NI à la 0014, qui est l'une des quatre migrations
--  que le rejeu exempte pour de bonnes raisons.
--
--  On réaffirme le droit ICI, dans une migration qui vient après tout
--  le reste et qui, elle, se rejoue sans erreur. « Un droit qui dépend
--  de l'ordre des migrations n'est pas un droit, c'est une
--  coïncidence » — c'est la phrase qui a été écrite pour
--  `brouillon_encore_vivant` le mois dernier, et elle vaut mot pour mot
--  ici.
--
--  ── ET LA PROCHAINE FOIS ────────────────────────────────────────────
--
--  Ce fichier répare UNE fonction, celle qui est tombée. La vraie
--  réparation serait que le rejeu lance aussi les essais de contrat,
--  qui sont les seuls à prendre le rôle `anon`. C'est un changement de
--  CI, donc à Callista.
-- ════════════════════════════════════════════════════════════════════

--  LE MÊME `grant` QUE LA 0014, mot pour mot. Le recopier plutôt que
--  l'inventer : si la liste des rôles change un jour là-bas, la
--  différence se verra à la relecture des deux fichiers.
grant execute on function journal_dernieres(jsonb) to anon, authenticated, service_role;

comment on function journal_dernieres(jsonb) is
  'Les derniers événements de la vie de Rhode, pour l''encart public. '
  'Son droit à `anon` est réaffirmé par la 0123 : celui de la 0014 ne '
  'survit pas à un rejeu, parce que la révocation de la 0008 l''atteint '
  'au second montage et que la 0014 s''arrête avant son grant.';
