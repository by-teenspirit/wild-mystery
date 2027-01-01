-- ════════════════════════════════════════════════════════════════════
--  0215 · Phineas à la base ranger, Erin indépendante
--
--  « Mets Phinn dans la base ranger et Erin, elle est indépendante » —
--  1er janvier 2027.
--
--  Phineas prend une place de ranger à Phénacit : l'annexe 16 et le bottin
--  des rôles la lisent, et le bottin des métiers le range au même endroit.
--  Erin reste chercheuse, sans équipe. Rejouable : rien ne se double.
-- ════════════════════════════════════════════════════════════════════

insert into role_tenu (role_cle, etat, qui, compte)
select r.cle, 'joue', 'Phineas Holloway', 10
  from role_du_jeu r
 where r.cle = 'protection:phenacit:rangers:rangers'
   and not exists (
     select 1 from role_tenu t where t.role_cle = r.cle and t.compte = 10);

--  LA VILLE S'ÉCRIT COMME DANS `data/lieux.json` : « Phenacit ».
update joueur
   set lieu_du_metier = 'La base ranger', ville_du_metier = 'Phenacit'
 where forum_user_id = 10 and pseudo ilike 'Phineas%';

update joueur
   set lieu_du_metier = 'Indépendante', ville_du_metier = 'Samaragd'
 where forum_user_id = 5 and pseudo ilike 'Erin%';
