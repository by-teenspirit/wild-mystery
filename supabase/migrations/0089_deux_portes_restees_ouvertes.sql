-- ════════════════════════════════════════════════════════════════════
--  0089 · Deux portes restées ouvertes sur la pension
--
--  Trouvé en réparant le compteur de `carte-dresseur.supabase.test.ts`,
--  le 1er décembre. Le cas s'appelle « AUCUNE AUTRE FONCTION
--  `SECURITY DEFINER` N'EST OUVERTE À `anon` », et c'est exactement son
--  travail : il ne juge pas, il oblige à regarder.
--
--  ── CE QU'IL A TROUVÉ ───────────────────────────────────────────────
--
--  Quinze fonctions `security definer` appelables par `anon`, contre
--  cinq la dernière fois qu'on a compté. Sur les dix nouvelles, SEPT
--  sont voulues et portent leur `revoke … / grant … to anon` écrit noir
--  sur blanc dans leur migration : `combat_du_sujet` (0046),
--  `mon_combat` (0051), `mon_sujet` (0054), `defi_du_sujet` (0060),
--  `pension_du_sujet` (0065), `medailles_du_joueur` (0072),
--  `repertoire` (0083). Le navigateur les appelle avec la clé
--  publiable ; il FAUT qu'elles soient ouvertes.
--
--  LES TROIS AUTRES N'ONT JAMAIS ÉTÉ FERMÉES, et ce n'est pas un choix :
--  c'est le `grant execute to public` que PostgreSQL pose tout seul sur
--  une fonction neuve. Personne n'a écrit « ouvrons-les » ; personne n'a
--  écrit « fermons-les » non plus, et le défaut a tranché.
--
--  ── POURQUOI DEUX D'ENTRE ELLES SONT UN VRAI TROU ───────────────────
--
--  `0065` ferme `confier_un_pokemon`, `prendre_en_pension` et
--  `rendre_pension` — trois `revoke … from public, anon, authenticated`
--  d'affilée. Elle oublie `ouvrir_une_pension` et `fermer_une_pension`,
--  dans le même fichier, à cinquante lignes de là.
--
--  Ces deux-là NE VÉRIFIENT PAS QUI APPELLE : elles croient le
--  `joueurId` qu'on leur passe, parce qu'elles ont été écrites pour la
--  fonction Edge, qui tient le rôle de service et a déjà vérifié la
--  signature. Ouvertes à `anon`, avec la clé publiable qui est publique
--  par construction, elles donnent donc :
--
--    · ouvrir une pension AU NOM DE N'IMPORTE QUEL JOUEUR, sur
--      n'importe quel sujet, au tarif qu'on veut ;
--    · FERMER LA PENSION DE N'IMPORTE QUI — et `fermer_une_pension` lit
--      « `joueurId` absent » comme « c'est le staff », donc ne rien
--      passer du tout suffit.
--
--  Rien n'a été exploité : la pension n'est pas encore en service, et la
--  barre d'actions passe par la fonction Edge. Ça ne change rien à ce
--  qu'il faut faire.
--
--  ── ET `est_staff()`, QUI EST BÉNIGNE MAIS MAL RANGÉE ───────────────
--
--  `0074` lui donne `grant execute to authenticated, service_role` sans
--  `revoke … from public` devant : l'intention est écrite, le défaut de
--  PostgreSQL la déborde. Pour `anon` elle rend `false` — elle lit
--  `auth_courant()`, qui est nul sans jeton —, donc elle ne montre rien
--  de personne. On la ferme quand même, parce qu'une surface ouverte
--  par accident finit par être ouverte pour de bon, et parce que le
--  panneau du staff l'appelle DÉJÀ avec le jeton de la session
--  (`appelerAvecLeJeton`), donc en `authenticated`.
--
--  ── CE QUE ÇA NE CASSE PAS ──────────────────────────────────────────
--
--  Aucun de nos modules de navigateur n'appelle ces trois fonctions avec
--  la clé publiable. Vérifié fichier par fichier : `ouvrir_une_pension`
--  et `fermer_une_pension` n'apparaissent nulle part hors des
--  migrations, et `est_staff` n'apparaît que derrière le jeton.
-- ════════════════════════════════════════════════════════════════════

--  ── 1 · LA PENSION NE S'OUVRE ET NE SE FERME QUE PAR LE SERVICE ─────

revoke all on function ouvrir_une_pension(jsonb) from public, anon, authenticated;
grant execute on function ouvrir_une_pension(jsonb) to service_role;

revoke all on function fermer_une_pension(jsonb) from public, anon, authenticated;
grant execute on function fermer_une_pension(jsonb) to service_role;

comment on function ouvrir_une_pension(jsonb) is
  'Ouvre la pension d''un sujet. ELLE CROIT SON `joueurId` : c''est la '
  'fonction Edge qui a vérifié la signature avant d''appeler, et c''est '
  'pour ça qu''elle est réservée à `service_role` (0065, refermée par '
  '0089).';

comment on function fermer_une_pension(jsonb) is
  'Ferme une gérance. `joueurId` absent vaut « c''est le staff », donc '
  'elle ne peut pas être ouverte au public : réservée à `service_role` '
  '(0065, refermée par 0089).';

--  ── 2 · `est_staff()` DEMANDE UN JETON ──────────────────────────────

revoke all on function est_staff() from public, anon;
grant execute on function est_staff() to authenticated, service_role;

comment on function est_staff() is
  'Dit si la session ouverte appartient au staff, en regardant TOUS les '
  'personnages derrière son jeton. Elle lit `auth_courant()`, donc elle '
  'demande un jeton : ouverte à `authenticated`, fermée à `anon` '
  '(0074, 0076, refermée par 0089).';
