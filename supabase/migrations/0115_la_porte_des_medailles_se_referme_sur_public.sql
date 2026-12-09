-- ════════════════════════════════════════════════════════════════════
--  0115 · La porte des médailles se referme sur PUBLIC
--
--  « Fermer la surface. » La 0089 l'avait fait pour trois fonctions ;
--  `medailles_du_joueur` est la quatrième, et elle était restée ouverte
--  depuis la 0072.
--
--  ── CE QUE PERSONNE N'AVAIT ÉCRIT ───────────────────────────────────
--
--  La 0072 donne le droit à qui doit l'avoir :
--
--      grant execute on function medailles_du_joueur(jsonb)
--        to anon, authenticated, service_role;
--
--  Ce qu'elle ne dit pas, c'est que PostgreSQL avait déjà donné ce
--  droit à TOUT LE MONDE : `execute` va à `public` par défaut à la
--  création d'une fonction. Le `grant` explicite ne retire rien — il
--  répète ce qui était déjà vrai pour n'importe quel rôle de la base,
--  y compris ceux qu'on ajoutera.
--
--  La garantie SQL de la 0028 le dit depuis le premier jour : « aucune
--  fonction `security definer` n'est exécutable par PUBLIC », avec deux
--  exceptions nommées, `joueur_courant` et `auth_courant`, que les
--  politiques appellent à chaque lecture. Elle criait donc sur celle-ci
--  depuis le 3 décembre.
--
--  ── POURQUOI ÇA NE CHANGE RIEN, ET POURQUOI IL FAUT LE FAIRE ────────
--
--  Rien, parce que `medailles_du_joueur` est OUVERTE À `anon` exprès :
--  elle sert le profil, que le forum montre déjà à tout le monde. La
--  refermer à `anon` cacherait les médailles aux invités.
--
--  Et il faut le faire quand même, parce qu'un droit à `public` n'est
--  pas un droit à `anon` : il suit tous les rôles de la base, présents
--  et futurs, y compris ceux dont on voudra qu'ils ne voient rien. La
--  liste des portes ouvertes n'a de valeur que si chaque nom y a été
--  défendu ; celui-ci n'y était pas par distraction, pas par décision.
-- ════════════════════════════════════════════════════════════════════

revoke all on function medailles_du_joueur(jsonb) from public;

--  ET ON REDONNE À CEUX QUI DOIVENT L'AVOIR, au cas où le `revoke`
--  ci-dessus les ait privés d'un droit qu'ils ne tenaient que de
--  `public`. La 0072 le fait déjà ; le répéter est sans effet si rien
--  n'a changé, et c'est la seule écriture qui rend ce fichier sûr à
--  rejouer seul.
grant execute on function medailles_du_joueur(jsonb)
  to anon, authenticated, service_role;
