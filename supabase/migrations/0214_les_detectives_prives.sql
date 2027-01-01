-- ════════════════════════════════════════════════════════════════════
--  0214 · Les détectives privés de Pyrite
--
--  1er janvier 2027 : Winnifred Sinclair est détective privée à Pyrite et
--  n'avait aucune place dans l'annexe 16. Le poste est ouvert à plusieurs,
--  et elle y est posée. Les places viennent de `data/metiers.json`.
-- ════════════════════════════════════════════════════════════════════

-- ▼ LES PLACES, ÉCRITES PAR outils/roles.py ▼
insert into role_du_jeu (cle, rubrique, groupe, titre, sous_titre, ordre, pnj, plusieurs)
values
  ('protection:pyrite:police:detectives-prives', 'protection', 'Pyrite · Le bureau du shérif', 'Détectives privés', '', 128, false, true)
on conflict (cle) do update set rubrique = excluded.rubrique, groupe = excluded.groupe,
  titre = excluded.titre, sous_titre = excluded.sous_titre, ordre = excluded.ordre,
  pnj = excluded.pnj, plusieurs = excluded.plusieurs;

--  LES RÉSERVATIONS DÉJÀ CONNUES, posées une fois : le staff les tient ensuite.
insert into role_tenu (role_cle, etat, qui, compte)
select 'protection:pyrite:police:detectives-prives', 'joue', 'Winnifred Sinclair', 7
 where not exists (select 1 from role_tenu where role_cle = 'protection:pyrite:police:detectives-prives');
-- ▲ FIN DES PLACES ▲
