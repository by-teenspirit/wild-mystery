-- ════════════════════════════════════════════════════════════════════
--  0212 · La police, les casernes et les rangers
--
--  « Ajouter les rôles dans le bottin des rôles […] avec les hiérarchies
--  et qui il y a dedans, ce qui est libre ou pas » — 31 décembre 2026.
--
--  Une cinquième rubrique du bottin (0201), avec les mêmes gestes pour le
--  staff : réserver, donner, libérer. Les places viennent de
--  `data/protection.json`. Aucune n'est donnée ici.
-- ════════════════════════════════════════════════════════════════════

alter table role_du_jeu drop constraint if exists role_du_jeu_rubrique_check;
alter table role_du_jeu add constraint role_du_jeu_rubrique_check
  check (rubrique in ('champion', 'jouable', 'pre-lien', 'ombre', 'protection'));

-- ▼ LES PLACES, ÉCRITES PAR outils/roles.py ▼
insert into role_du_jeu (cle, rubrique, groupe, titre, sous_titre, ordre, pnj, plusieurs)
values
  ('protection:pyrite:police:sherif', 'protection', 'Pyrite · Le bureau du shérif', 'Shérif', '', 0, false, false),
  ('protection:pyrite:police:adjoint-en-chef', 'protection', 'Pyrite · Le bureau du shérif', 'Adjoint en chef', '', 1, false, false),
  ('protection:pyrite:police:adjoints', 'protection', 'Pyrite · Le bureau du shérif', 'Adjoints', '', 2, false, true),
  ('protection:pyrite:police:volontaires-du-desert', 'protection', 'Pyrite · Le bureau du shérif', 'Volontaires du désert', '', 3, false, true),
  ('protection:pyrite:caserne:chef-de-caserne', 'protection', 'Pyrite · La caserne des Dunes', 'Chef de caserne', '', 4, false, false),
  ('protection:pyrite:caserne:chefs-d-equipe', 'protection', 'Pyrite · La caserne des Dunes', 'Chefs d''équipe', '', 5, false, true),
  ('protection:pyrite:caserne:pompiers-et-secouristes', 'protection', 'Pyrite · La caserne des Dunes', 'Pompiers et secouristes', '', 6, false, true),
  ('protection:pyrite:caserne:recrues', 'protection', 'Pyrite · La caserne des Dunes', 'Recrues', '', 7, false, true),
  ('protection:tour-titanite:police:directeur-de-la-securite', 'protection', 'Tour Titanite · La sécurité de la Tour', 'Directeur de la sécurité', '', 8, false, false),
  ('protection:tour-titanite:police:policier-de-liaison', 'protection', 'Tour Titanite · La sécurité de la Tour', 'Policier de liaison', '', 9, false, false),
  ('protection:tour-titanite:police:chefs-d-etage', 'protection', 'Tour Titanite · La sécurité de la Tour', 'Chefs d''étage', '', 10, false, true),
  ('protection:tour-titanite:police:agents-de-securite', 'protection', 'Tour Titanite · La sécurité de la Tour', 'Agents de sécurité', '', 11, false, true),
  ('protection:tour-titanite:caserne:chef-de-caserne', 'protection', 'Tour Titanite · La caserne haute', 'Chef de caserne', '', 12, false, false),
  ('protection:tour-titanite:caserne:chefs-d-equipe', 'protection', 'Tour Titanite · La caserne haute', 'Chefs d''équipe', '', 13, false, true),
  ('protection:tour-titanite:caserne:pompiers-et-secouristes', 'protection', 'Tour Titanite · La caserne haute', 'Pompiers et secouristes', '', 14, false, true),
  ('protection:tour-titanite:caserne:recrues', 'protection', 'Tour Titanite · La caserne haute', 'Recrues', '', 15, false, true),
  ('protection:phenacit:police:commissaire', 'protection', 'Phénacit · Le commissariat central', 'Commissaire', '', 16, false, false),
  ('protection:phenacit:police:capitaine', 'protection', 'Phénacit · Le commissariat central', 'Capitaine', '', 17, false, false),
  ('protection:phenacit:police:inspecteurs-et-brigadiers', 'protection', 'Phénacit · Le commissariat central', 'Inspecteurs et brigadiers', '', 18, false, true),
  ('protection:phenacit:police:agents-et-recrues', 'protection', 'Phénacit · Le commissariat central', 'Agents et recrues', '', 19, false, true),
  ('protection:phenacit:caserne:chef-de-caserne', 'protection', 'Phénacit · La caserne centrale', 'Chef de caserne', '', 20, false, false),
  ('protection:phenacit:caserne:chefs-d-equipe', 'protection', 'Phénacit · La caserne centrale', 'Chefs d''équipe', '', 21, false, true),
  ('protection:phenacit:caserne:pompiers-et-secouristes', 'protection', 'Phénacit · La caserne centrale', 'Pompiers et secouristes', '', 22, false, true),
  ('protection:phenacit:caserne:recrues', 'protection', 'Phénacit · La caserne centrale', 'Recrues', '', 23, false, true),
  ('protection:phenacit:rangers:ranger-en-chef', 'protection', 'Phénacit · La base ranger', 'Ranger en chef', '', 24, false, false),
  ('protection:phenacit:rangers:responsable-de-la-base', 'protection', 'Phénacit · La base ranger', 'Responsable de la base', '', 25, false, false),
  ('protection:phenacit:rangers:rangers', 'protection', 'Phénacit · La base ranger', 'Rangers', '', 26, false, true),
  ('protection:phenacit:rangers:eleves-rangers', 'protection', 'Phénacit · La base ranger', 'Élèves rangers', '', 27, false, true),
  ('protection:suerebe:police:conseil-des-veilleurs', 'protection', 'Suerebe · Les Veilleurs', 'Conseil des Veilleurs', '', 28, false, true),
  ('protection:suerebe:police:porte-parole', 'protection', 'Suerebe · Les Veilleurs', 'Porte-parole', '', 29, false, false),
  ('protection:suerebe:police:veilleurs-de-quartier', 'protection', 'Suerebe · Les Veilleurs', 'Veilleurs de quartier', '', 30, false, true),
  ('protection:suerebe:police:guetteurs-du-metro', 'protection', 'Suerebe · Les Veilleurs', 'Guetteurs du métro', '', 31, false, true),
  ('protection:suerebe:caserne:chef-de-caserne', 'protection', 'Suerebe · La caserne souterraine', 'Chef de caserne', '', 32, false, false),
  ('protection:suerebe:caserne:chefs-d-equipe', 'protection', 'Suerebe · La caserne souterraine', 'Chefs d''équipe', '', 33, false, true),
  ('protection:suerebe:caserne:pompiers-et-secouristes', 'protection', 'Suerebe · La caserne souterraine', 'Pompiers et secouristes', '', 34, false, true),
  ('protection:suerebe:caserne:recrues', 'protection', 'Suerebe · La caserne souterraine', 'Recrues', '', 35, false, true),
  ('protection:port-amaree:police:capitaine-du-port', 'protection', 'Port-Amarée · La police du port', 'Capitaine du port', '', 36, false, false),
  ('protection:port-amaree:police:chefs-de-quart', 'protection', 'Port-Amarée · La police du port', 'Chefs de quart', '', 37, false, true),
  ('protection:port-amaree:police:garde-cotes-et-douaniers', 'protection', 'Port-Amarée · La police du port', 'Garde-côtes et douaniers', '', 38, false, true),
  ('protection:port-amaree:police:matelots-en-formation', 'protection', 'Port-Amarée · La police du port', 'Matelots en formation', '', 39, false, true),
  ('protection:port-amaree:caserne:chef-de-caserne', 'protection', 'Port-Amarée · La caserne du port', 'Chef de caserne', '', 40, false, false),
  ('protection:port-amaree:caserne:chefs-d-equipe', 'protection', 'Port-Amarée · La caserne du port', 'Chefs d''équipe', '', 41, false, true),
  ('protection:port-amaree:caserne:pompiers-et-secouristes', 'protection', 'Port-Amarée · La caserne du port', 'Pompiers et secouristes', '', 42, false, true),
  ('protection:port-amaree:caserne:recrues', 'protection', 'Port-Amarée · La caserne du port', 'Recrues', '', 43, false, true),
  ('protection:port-amaree:rangers:responsable-de-l-antenne', 'protection', 'Port-Amarée · L''antenne du littoral', 'Responsable de l''antenne', '', 44, false, false),
  ('protection:port-amaree:rangers:rangers', 'protection', 'Port-Amarée · L''antenne du littoral', 'Rangers', '', 45, false, true),
  ('protection:port-amaree:rangers:eleves-rangers', 'protection', 'Port-Amarée · L''antenne du littoral', 'Élèves rangers', '', 46, false, true),
  ('protection:samaragd:police:maire', 'protection', 'Samaragd · Les gardes champêtres', 'Maire', '', 47, true, false),
  ('protection:samaragd:police:garde-chef', 'protection', 'Samaragd · Les gardes champêtres', 'Garde-chef', '', 48, false, false),
  ('protection:samaragd:police:gardes-champetres', 'protection', 'Samaragd · Les gardes champêtres', 'Gardes champêtres', '', 49, false, true),
  ('protection:samaragd:police:habitants-volontaires', 'protection', 'Samaragd · Les gardes champêtres', 'Habitants volontaires', '', 50, false, true),
  ('protection:samaragd:caserne:chef-elu', 'protection', 'Samaragd · La caserne des volontaires', 'Chef élu', '', 51, false, false),
  ('protection:samaragd:caserne:anciens', 'protection', 'Samaragd · La caserne des volontaires', 'Anciens', '', 52, false, true),
  ('protection:samaragd:caserne:volontaires', 'protection', 'Samaragd · La caserne des volontaires', 'Volontaires', '', 53, false, true),
  ('protection:samaragd:caserne:volontaires-en-formation', 'protection', 'Samaragd · La caserne des volontaires', 'Volontaires en formation', '', 54, false, true),
  ('protection:samaragd:rangers:responsable-de-l-antenne', 'protection', 'Samaragd · L''antenne de la forêt', 'Responsable de l''antenne', '', 55, false, false),
  ('protection:samaragd:rangers:rangers', 'protection', 'Samaragd · L''antenne de la forêt', 'Rangers', '', 56, false, true),
  ('protection:samaragd:rangers:eleves-rangers', 'protection', 'Samaragd · L''antenne de la forêt', 'Élèves rangers', '', 57, false, true)
on conflict (cle) do update set rubrique = excluded.rubrique, groupe = excluded.groupe,
  titre = excluded.titre, sous_titre = excluded.sous_titre, ordre = excluded.ordre,
  pnj = excluded.pnj, plusieurs = excluded.plusieurs;
-- ▲ FIN DES PLACES ▲
