--  ════════════════════════════════════════════════════════════
--   supabase/seeds/zones.sql
--
--   DÉRIVÉ de data/zones.json par outils/zones-sql.py.
--   Ne pas modifier à la main : la prochaine exécution l'écrase.
--
--   `registre.zone_id` et `fouille.zone_id` pointent ici. Une
--   table vide rend toute fouille impossible, et l'erreur ne se
--   voit qu'au moment où un joueur en lance une.
--
--   Se rejoue : `on conflict` met à jour plutôt que de refuser,
--   pour qu'un changement de nom ou de niveaux arrive en base
--   sans qu'on ait à effacer la table — ce que les clés
--   étrangères interdiraient de toute façon.
--  ════════════════════════════════════════════════════════════

insert into zone (id, nom, palier, niveau_min, niveau_max, ordre) values
  (9, 'Forêt Marécageuse', 1, 1, 20, 1),
  (34, 'Montagnes Embrumées', 1, 1, 20, 2),
  (38, 'Lande Broussailleuse', 1, 1, 20, 3),
  (100, 'Fleuve Paisible', 1, 1, 20, 4),
  (32, 'Plage Grain de Sel', 1, 1, 20, 5),
  (36, 'Steppes Arides', 1, 1, 20, 6),
  (31, 'Manoir Barjok', 2, 15, 40, 7),
  (35, 'Usine Désaffectée', 2, 15, 40, 8),
  (39, 'Volcan Nuageux', 2, 15, 40, 9),
  (33, 'Libra Échoué', 2, 15, 40, 10),
  (37, 'Canyon Lekro', 2, 15, 40, 11),
  (101, 'Oasis Perdue', 2, 15, 40, 12),
  (102, 'Planque Snatch', 3, 35, 100, 13),
  (103, 'Monts Enneigés', 3, 35, 100, 14),
  (46, 'Relique Sacrée', 3, 35, 100, 15),
  (104, 'Océan Mystérieux', 3, 35, 100, 16),
  (105, 'Volcan Sombre', 3, 35, 100, 17)
on conflict (id) do update set
  nom        = excluded.nom,
  palier     = excluded.palier,
  niveau_min = excluded.niveau_min,
  niveau_max = excluded.niveau_max,
  ordre      = excluded.ordre;
