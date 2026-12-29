-- ════════════════════════════════════════════════════════════════════
--  0203 — le Groupe Ombre, partout
--
--  « Groupe Ombre partout » — Callista, 29 décembre 2026. Le forum
--  disait tantôt « Team Ombre », tantôt « Groupe Ombre ». Les textes
--  sont corrigés dans le dépôt ; la base garde les sous-titres que la
--  0201 a posés dans le bottin des rôles. La 0201 est régénérée avec
--  le bon nom (une base neuve n'a rien à corriger), et celle-ci remet
--  d'aplomb une base où la 0201 est déjà passée.
-- ════════════════════════════════════════════════════════════════════

update role_du_jeu
   set titre      = replace(titre, 'Team Ombre', 'Groupe Ombre'),
       sous_titre = replace(sous_titre, 'Team Ombre', 'Groupe Ombre'),
       groupe     = replace(groupe, 'Team Ombre', 'Groupe Ombre')
 where titre like '%Team Ombre%'
    or sous_titre like '%Team Ombre%'
    or groupe like '%Team Ombre%';

--  Le même jour : « Clan de la nuit » prend sa majuscule, comme partout
--  ailleurs sur le forum.
update role_du_jeu
   set titre = 'Clan de la Nuit'
 where cle = 'pre-lien:les-meurtres-du-canyon:clan-de-la-nuit'
   and titre = 'Clan de la nuit';
