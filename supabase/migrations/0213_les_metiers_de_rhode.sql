-- ════════════════════════════════════════════════════════════════════
--  0213 · Les écuries, les arènes et les laboratoires
--
--  « On peut pas faire une annexe des métiers sinon avec les écuries, les
--  arènes, les scientifiques ? » — 31 décembre 2026.
--
--  Même rubrique que la 0212, mêmes gestes pour le staff. Les champions
--  gardent leur place dans « Les champions » (0201) : ils ne sont pas
--  répétés ici. Les places viennent de `data/metiers.json`.
-- ════════════════════════════════════════════════════════════════════

-- ▼ LES PLACES, ÉCRITES PAR outils/roles.py ▼
insert into role_du_jeu (cle, rubrique, groupe, titre, sous_titre, ordre, pnj, plusieurs)
values
  ('protection:pyrite:ecurie:premier-pilote', 'protection', 'Pyrite · Écurie Entei', 'Premier pilote', '', 58, false, false),
  ('protection:pyrite:ecurie:second-pilote', 'protection', 'Pyrite · Écurie Entei', 'Second pilote', '', 59, false, false),
  ('protection:pyrite:ecurie:coach-de-performance-kine', 'protection', 'Pyrite · Écurie Entei', 'Coach de performance / kiné', '', 60, false, false),
  ('protection:pyrite:ecurie:coach-mental', 'protection', 'Pyrite · Écurie Entei', 'Coach mental', '', 61, false, false),
  ('protection:pyrite:ecurie:ingenieur-de-course-simulateur', 'protection', 'Pyrite · Écurie Entei', 'Ingénieur de course / simulateur', '', 62, false, false),
  ('protection:pyrite:arene:second-du-champion', 'protection', 'Pyrite · L''arène Roche', 'Second du champion', '', 63, false, false),
  ('protection:pyrite:arene:dresseurs-maison', 'protection', 'Pyrite · L''arène Roche', 'Dresseurs maison', '', 64, false, true),
  ('protection:pyrite:arene:arbitres-et-soigneurs', 'protection', 'Pyrite · L''arène Roche', 'Arbitres et soigneurs', '', 65, false, true),
  ('protection:tour-titanite:ecurie:premier-pilote', 'protection', 'Tour Titanite · Écurie Raikou', 'Premier pilote', '', 66, false, false),
  ('protection:tour-titanite:ecurie:second-pilote', 'protection', 'Tour Titanite · Écurie Raikou', 'Second pilote', '', 67, false, false),
  ('protection:tour-titanite:ecurie:coach-de-performance-kine', 'protection', 'Tour Titanite · Écurie Raikou', 'Coach de performance / kiné', '', 68, false, false),
  ('protection:tour-titanite:ecurie:coach-mental', 'protection', 'Tour Titanite · Écurie Raikou', 'Coach mental', '', 69, false, false),
  ('protection:tour-titanite:ecurie:ingenieur-de-course-simulateur', 'protection', 'Tour Titanite · Écurie Raikou', 'Ingénieur de course / simulateur', '', 70, false, false),
  ('protection:tour-titanite:arene:second-des-champions', 'protection', 'Tour Titanite · L''arène Vol et le Colosseum de Titanite', 'Second des champions', '', 71, false, false),
  ('protection:tour-titanite:arene:dresseurs-maison', 'protection', 'Tour Titanite · L''arène Vol et le Colosseum de Titanite', 'Dresseurs maison', '', 72, false, true),
  ('protection:tour-titanite:arene:arbitres-et-soigneurs', 'protection', 'Tour Titanite · L''arène Vol et le Colosseum de Titanite', 'Arbitres et soigneurs', '', 73, false, true),
  ('protection:tour-titanite:science:directeur-de-la-recherche', 'protection', 'Tour Titanite · La Tour Porygon', 'Directeur de la recherche', '', 74, false, false),
  ('protection:tour-titanite:science:ingenieurs', 'protection', 'Tour Titanite · La Tour Porygon', 'Ingénieurs', '', 75, false, true),
  ('protection:tour-titanite:science:chercheurs', 'protection', 'Tour Titanite · La Tour Porygon', 'Chercheurs', '', 76, false, true),
  ('protection:tour-titanite:science:stagiaires', 'protection', 'Tour Titanite · La Tour Porygon', 'Stagiaires', '', 77, false, true),
  ('protection:phenacit:ecurie:premier-pilote', 'protection', 'Phénacit · Écurie Boréas', 'Premier pilote', '', 78, false, false),
  ('protection:phenacit:ecurie:second-pilote', 'protection', 'Phénacit · Écurie Boréas', 'Second pilote', '', 79, false, false),
  ('protection:phenacit:ecurie:preparateur-physique', 'protection', 'Phénacit · Écurie Boréas', 'Préparateur physique', '', 80, false, false),
  ('protection:phenacit:ecurie:preparateur-mental', 'protection', 'Phénacit · Écurie Boréas', 'Préparateur mental', '', 81, false, false),
  ('protection:phenacit:ecurie:coach-de-pilotage-performance', 'protection', 'Phénacit · Écurie Boréas', 'Coach de pilotage / performance', '', 82, false, false),
  ('protection:phenacit:arene:second-du-champion', 'protection', 'Phénacit · Le Colosseum de Phénacit', 'Second du champion', '', 83, false, false),
  ('protection:phenacit:arene:dresseurs-maison', 'protection', 'Phénacit · Le Colosseum de Phénacit', 'Dresseurs maison', '', 84, false, true),
  ('protection:phenacit:arene:arbitres-et-soigneurs', 'protection', 'Phénacit · Le Colosseum de Phénacit', 'Arbitres et soigneurs', '', 85, false, true),
  ('protection:phenacit:science:conservateur', 'protection', 'Phénacit · Le Musée de Rhode', 'Conservateur', '', 86, false, false),
  ('protection:phenacit:science:responsable-des-fossiles', 'protection', 'Phénacit · Le Musée de Rhode', 'Responsable des fossiles', '', 87, false, false),
  ('protection:phenacit:science:geologues-et-historiens', 'protection', 'Phénacit · Le Musée de Rhode', 'Géologues et historiens', '', 88, false, true),
  ('protection:phenacit:science:guides-et-etudiants', 'protection', 'Phénacit · Le Musée de Rhode', 'Guides et étudiants', '', 89, false, true),
  ('protection:suerebe:ecurie:premier-pilote', 'protection', 'Suerebe · Écurie Fulguris', 'Premier pilote', '', 90, false, false),
  ('protection:suerebe:ecurie:second-pilote', 'protection', 'Suerebe · Écurie Fulguris', 'Second pilote', '', 91, false, false),
  ('protection:suerebe:ecurie:preparateur-physique', 'protection', 'Suerebe · Écurie Fulguris', 'Préparateur physique', '', 92, false, false),
  ('protection:suerebe:ecurie:preparateur-mental', 'protection', 'Suerebe · Écurie Fulguris', 'Préparateur mental', '', 93, false, false),
  ('protection:suerebe:ecurie:coach-de-pilotage-performance', 'protection', 'Suerebe · Écurie Fulguris', 'Coach de pilotage / performance', '', 94, false, false),
  ('protection:suerebe:arene:second-des-champions', 'protection', 'Suerebe · L''arène Acier et le Colosseum de Targare', 'Second des champions', '', 95, false, false),
  ('protection:suerebe:arene:dresseurs-maison', 'protection', 'Suerebe · L''arène Acier et le Colosseum de Targare', 'Dresseurs maison', '', 96, false, true),
  ('protection:suerebe:arene:arbitres-et-soigneurs', 'protection', 'Suerebe · L''arène Acier et le Colosseum de Targare', 'Arbitres et soigneurs', '', 97, false, true),
  ('protection:port-amaree:ecurie:premier-pilote', 'protection', 'Port-Amarée · Écurie Suicune', 'Premier pilote', '', 98, false, false),
  ('protection:port-amaree:ecurie:second-pilote', 'protection', 'Port-Amarée · Écurie Suicune', 'Second pilote', '', 99, false, false),
  ('protection:port-amaree:ecurie:coach-de-performance-kine', 'protection', 'Port-Amarée · Écurie Suicune', 'Coach de performance / kiné', '', 100, false, false),
  ('protection:port-amaree:ecurie:coach-mental', 'protection', 'Port-Amarée · Écurie Suicune', 'Coach mental', '', 101, false, false),
  ('protection:port-amaree:ecurie:ingenieur-de-course-simulateur', 'protection', 'Port-Amarée · Écurie Suicune', 'Ingénieur de course / simulateur', '', 102, false, false),
  ('protection:port-amaree:arene:second-des-champions', 'protection', 'Port-Amarée · L''arène Eau et le Colosseum de Rhode', 'Second des champions', '', 103, false, false),
  ('protection:port-amaree:arene:dresseurs-maison', 'protection', 'Port-Amarée · L''arène Eau et le Colosseum de Rhode', 'Dresseurs maison', '', 104, false, true),
  ('protection:port-amaree:arene:arbitres-et-soigneurs', 'protection', 'Port-Amarée · L''arène Eau et le Colosseum de Rhode', 'Arbitres et soigneurs', '', 105, false, true),
  ('protection:port-amaree:science:directeur-de-l-aquarium', 'protection', 'Port-Amarée · L''Odyssée Bleue', 'Directeur de l''aquarium', '', 106, false, false),
  ('protection:port-amaree:science:biologistes-marins', 'protection', 'Port-Amarée · L''Odyssée Bleue', 'Biologistes marins', '', 107, false, true),
  ('protection:port-amaree:science:soigneurs', 'protection', 'Port-Amarée · L''Odyssée Bleue', 'Soigneurs', '', 108, false, true),
  ('protection:port-amaree:science:stagiaires', 'protection', 'Port-Amarée · L''Odyssée Bleue', 'Stagiaires', '', 109, false, true),
  ('protection:samaragd:ecurie:premier-pilote', 'protection', 'Samaragd · Écurie Démétéros', 'Premier pilote', '', 110, false, false),
  ('protection:samaragd:ecurie:second-pilote', 'protection', 'Samaragd · Écurie Démétéros', 'Second pilote', '', 111, false, false),
  ('protection:samaragd:ecurie:preparateur-physique', 'protection', 'Samaragd · Écurie Démétéros', 'Préparateur physique', '', 112, false, false),
  ('protection:samaragd:ecurie:preparateur-mental', 'protection', 'Samaragd · Écurie Démétéros', 'Préparateur mental', '', 113, false, false),
  ('protection:samaragd:ecurie:coach-de-pilotage-performance', 'protection', 'Samaragd · Écurie Démétéros', 'Coach de pilotage / performance', '', 114, false, false),
  ('protection:samaragd:arene:second-du-champion', 'protection', 'Samaragd · L''arène Plante', 'Second du champion', '', 115, false, false),
  ('protection:samaragd:arene:dresseurs-maison', 'protection', 'Samaragd · L''arène Plante', 'Dresseurs maison', '', 116, false, true),
  ('protection:samaragd:arene:arbitres-et-soigneurs', 'protection', 'Samaragd · L''arène Plante', 'Arbitres et soigneurs', '', 117, false, true),
  ('protection:samaragd:science:professeur-syrus', 'protection', 'Samaragd · Le Laboratoire du Professeur Syrus', 'Professeur Syrus', '', 118, true, false),
  ('protection:samaragd:science:assistant-du-professeur', 'protection', 'Samaragd · Le Laboratoire du Professeur Syrus', 'Assistant du professeur', '', 119, false, false),
  ('protection:samaragd:science:chercheurs', 'protection', 'Samaragd · Le Laboratoire du Professeur Syrus', 'Chercheurs', '', 120, false, true),
  ('protection:samaragd:science:etudiants', 'protection', 'Samaragd · Le Laboratoire du Professeur Syrus', 'Étudiants', '', 121, false, true),
  ('protection:station-service:arene:second-du-champion', 'protection', 'Station-Service · L''arène Feu', 'Second du champion', '', 122, false, false),
  ('protection:station-service:arene:dresseurs-maison', 'protection', 'Station-Service · L''arène Feu', 'Dresseurs maison', '', 123, false, true),
  ('protection:station-service:arene:arbitres-et-soigneurs', 'protection', 'Station-Service · L''arène Feu', 'Arbitres et soigneurs', '', 124, false, true),
  ('protection:ile-tenebra:arene:second-du-champion', 'protection', 'Île Ténèbra · L''arène Ténèbres', 'Second du champion', '', 125, false, false),
  ('protection:ile-tenebra:arene:dresseurs-maison', 'protection', 'Île Ténèbra · L''arène Ténèbres', 'Dresseurs maison', '', 126, false, true),
  ('protection:ile-tenebra:arene:arbitres-et-soigneurs', 'protection', 'Île Ténèbra · L''arène Ténèbres', 'Arbitres et soigneurs', '', 127, false, true)
on conflict (cle) do update set rubrique = excluded.rubrique, groupe = excluded.groupe,
  titre = excluded.titre, sous_titre = excluded.sous_titre, ordre = excluded.ordre,
  pnj = excluded.pnj, plusieurs = excluded.plusieurs;

--  LES RÉSERVATIONS DÉJÀ CONNUES, posées une fois : le staff les tient ensuite.
insert into role_tenu (role_cle, etat, qui, compte)
select 'protection:samaragd:ecurie:coach-de-pilotage-performance', 'joue', 'Jake Dalziel', 4
 where not exists (select 1 from role_tenu where role_cle = 'protection:samaragd:ecurie:coach-de-pilotage-performance');
-- ▲ FIN DES PLACES ▲
