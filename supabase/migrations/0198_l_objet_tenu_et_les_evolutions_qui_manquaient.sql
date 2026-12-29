-- ════════════════════════════════════════════════════════════════════
--  0198 · L'objet tenu, et les évolutions qui manquaient
--
--  Callista, 29 décembre 2026 :
--    « Évolution immédiate pour la proposition » (l'objet tenu) ;
--    « Ajoute ces objets en vente mais mets-les très chers » ;
--    « Celles qui dépendent du sexe, automatise. Pareil pour la nature.
--      Debugant : oui, choix du joueur. Babimanta et Pandespiègle, il
--      faut juste que la personne ait dans ses boîtes l'autre Pokémon.
--      Colimucus, on abandonne la pluie. Seulement à un certain niveau. »
--
--  ── 1 · L'OBJET TENU ─────────────────────────────────────────────────
--
--  AVANT, l'échange prenait l'objet DANS LE SAC de celui qui envoyait :
--  quelqu'un qui vendait son Onix avec une Peau Métal au fond du sac la
--  perdait, et Onix évoluait sans que personne l'ait choisi. Le Pokémon
--  TIENT maintenant son objet : on le lui donne depuis Mes boîtes, il
--  part avec lui au marché, et c'est lui seul qui fait l'évolution — à
--  l'arrivée, tout de suite, comme dans les jeux. L'objet est alors
--  consommé. Un objet tenu qui ne sert à rien voyage, et reste.
--
--  ── 2 · TROIS CONDITIONS DE PLUS SUR UN CHEMIN ───────────────────────
--
--    · `sexe`         Cheniti, Kirlia, Stalgamin, Tritox… (m ou f) ;
--    · `avec_espece`  Babimanta : avoir un Rémoraid, où qu'il soit ;
--    · `avec_type`    Pandespiègle : avoir un Pokémon de type Ténèbres.
--
--  « DANS SES BOÎTES » : le compagnon se cherche dans tout ce que le
--  personnage possède, équipe comprise, sauf le Pokémon lui-même. Un
--  chemin `niveau` sans niveau mais avec un compagnon s'ouvre dès que le
--  compagnon est là (Babimanta n'a pas de niveau dans les jeux).
--
--  La nature ne change que la forme de Salarsen, que Rhode ne porte
--  pas : elle tombe, et Toxizap évolue au niveau 30. Les statistiques de
--  Debugant aussi : les trois voies s'ouvrent au niveau 20, au choix.
--
--  ── 3 · LES LIGNES ───────────────────────────────────────────────────
--
--  Toujours écrites par `outils/evolutions-sql.py` depuis
--  `data/evolutions.json`, désormais ICI (la 0193 garde les siennes,
--  qu'elle a déjà posées en production).
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · la place de l'objet ─────────────────────────────────────────
alter table pokemon add column if not exists objet_tenu integer references objet(id);
comment on column pokemon.objet_tenu is
  'L''objet que le Pokémon tient (0198). Il part avec lui au marché ; '
  's''il fait une évolution par échange, il est consommé.';

-- ── 2 · les conditions ──────────────────────────────────────────────
alter table evolution_possible add column if not exists sexe text
  check (sexe is null or sexe in ('m', 'f'));
alter table evolution_possible add column if not exists avec_espece integer;
alter table evolution_possible add column if not exists avec_type text;

drop index if exists evolution_possible_unique;
create unique index if not exists evolution_possible_unique
  on evolution_possible (de_espece, vers_espece, par, coalesce(niveau, 0), coalesce(objet_id, 0),
                         coalesce(attaque, ''), coalesce(moment, ''), coalesce(sexe, ''),
                         coalesce(avec_espece, 0), coalesce(avec_type, ''));

-- ── 3 · les lignes ──────────────────────────────────────────────────
delete from evolution_possible;

--  ▼▼▼ LIGNES ÉCRITES PAR outils/evolutions-sql.py ▼▼▼
insert into evolution_possible
  (de_espece, vers_espece, par, niveau, objet_id, attaque, attaque_de_type, moment,
   sexe, avec_espece, avec_type)
values
  (1, 2, 'niveau', 16, null, null, null, null, null, null, null),
  (2, 3, 'niveau', 32, null, null, null, null, null, null, null),
  (4, 5, 'niveau', 16, null, null, null, null, null, null, null),
  (5, 6, 'niveau', 36, null, null, null, null, null, null, null),
  (7, 8, 'niveau', 16, null, null, null, null, null, null, null),
  (8, 9, 'niveau', 36, null, null, null, null, null, null, null),
  (10, 11, 'niveau', 7, null, null, null, null, null, null, null),
  (11, 12, 'niveau', 10, null, null, null, null, null, null, null),
  (13, 14, 'niveau', 7, null, null, null, null, null, null, null),
  (14, 15, 'niveau', 10, null, null, null, null, null, null, null),
  (16, 17, 'niveau', 18, null, null, null, null, null, null, null),
  (17, 18, 'niveau', 36, null, null, null, null, null, null, null),
  (19, 20, 'niveau', 20, null, null, null, null, null, null, null),
  (21, 22, 'niveau', 20, null, null, null, null, null, null, null),
  (23, 24, 'niveau', 22, null, null, null, null, null, null, null),
  (25, 26, 'objet', null, 990082, null, null, null, null, null, null),
  (25, 10100, 'objet', null, 990082, null, null, null, null, null, null),
  (27, 28, 'niveau', 22, null, null, null, null, null, null, null),
  (29, 30, 'niveau', 16, null, null, null, null, null, null, null),
  (30, 31, 'objet', null, 990085, null, null, null, null, null, null),
  (32, 33, 'niveau', 16, null, null, null, null, null, null, null),
  (33, 34, 'objet', null, 990085, null, null, null, null, null, null),
  (35, 36, 'objet', null, 990085, null, null, null, null, null, null),
  (37, 38, 'objet', null, 990080, null, null, null, null, null, null),
  (39, 40, 'objet', null, 990085, null, null, null, null, null, null),
  (41, 42, 'niveau', 22, null, null, null, null, null, null, null),
  (42, 169, 'bonheur', null, null, null, null, null, null, null, null),
  (43, 44, 'niveau', 21, null, null, null, null, null, null, null),
  (44, 45, 'objet', null, 990083, null, null, null, null, null, null),
  (44, 182, 'objet', null, 990086, null, null, null, null, null, null),
  (46, 47, 'niveau', 24, null, null, null, null, null, null, null),
  (48, 49, 'niveau', 31, null, null, null, null, null, null, null),
  (50, 51, 'niveau', 26, null, null, null, null, null, null, null),
  (52, 53, 'niveau', 28, null, null, null, null, null, null, null),
  (54, 55, 'niveau', 33, null, null, null, null, null, null, null),
  (56, 57, 'niveau', 28, null, null, null, null, null, null, null),
  (57, 979, 'special', null, null, null, null, null, null, null, null),
  (58, 59, 'objet', null, 990080, null, null, null, null, null, null),
  (60, 61, 'niveau', 25, null, null, null, null, null, null, null),
  (61, 186, 'echange', null, 990103, null, null, null, null, null, null),
  (61, 62, 'objet', null, 990081, null, null, null, null, null, null),
  (63, 64, 'niveau', 16, null, null, null, null, null, null, null),
  (64, 65, 'echange', null, null, null, null, null, null, null, null),
  (64, 65, 'objet', null, 990127, null, null, null, null, null, null),
  (66, 67, 'niveau', 28, null, null, null, null, null, null, null),
  (67, 68, 'echange', null, null, null, null, null, null, null, null),
  (67, 68, 'objet', null, 990127, null, null, null, null, null, null),
  (69, 70, 'niveau', 21, null, null, null, null, null, null, null),
  (70, 71, 'objet', null, 990083, null, null, null, null, null, null),
  (72, 73, 'niveau', 30, null, null, null, null, null, null, null),
  (74, 75, 'niveau', 25, null, null, null, null, null, null, null),
  (75, 76, 'echange', null, null, null, null, null, null, null, null),
  (75, 76, 'objet', null, 990127, null, null, null, null, null, null),
  (77, 78, 'niveau', 40, null, null, null, null, null, null, null),
  (79, 199, 'echange', null, 990103, null, null, null, null, null, null),
  (79, 80, 'niveau', 37, null, null, null, null, null, null, null),
  (81, 82, 'niveau', 30, null, null, null, null, null, null, null),
  (82, 462, 'objet', null, 990082, null, null, null, null, null, null),
  (84, 85, 'niveau', 31, null, null, null, null, null, null, null),
  (86, 87, 'niveau', 34, null, null, null, null, null, null, null),
  (88, 89, 'niveau', 38, null, null, null, null, null, null, null),
  (90, 91, 'objet', null, 990081, null, null, null, null, null, null),
  (92, 93, 'niveau', 25, null, null, null, null, null, null, null),
  (93, 94, 'echange', null, null, null, null, null, null, null, null),
  (93, 94, 'objet', null, 990127, null, null, null, null, null, null),
  (95, 208, 'echange', null, 990100, null, null, null, null, null, null),
  (95, 208, 'objet', null, 990100, null, null, null, null, null, null),
  (96, 97, 'niveau', 26, null, null, null, null, null, null, null),
  (98, 99, 'niveau', 28, null, null, null, null, null, null, null),
  (100, 101, 'niveau', 30, null, null, null, null, null, null, null),
  (102, 103, 'objet', null, 990083, null, null, null, null, null, null),
  (102, 10114, 'objet', null, 990083, null, null, null, null, null, null),
  (104, 105, 'niveau', 28, null, null, null, null, null, null, null),
  (104, 10115, 'niveau', 28, null, null, null, 'nuit', null, null, null),
  (104, 10115, 'niveau', 28, null, null, null, null, null, null, null),
  (108, 463, 'attaque', null, null, 'Roulade', null, null, null, null, null),
  (109, 110, 'niveau', 35, null, null, null, null, null, null, null),
  (109, 10167, 'niveau', 35, null, null, null, null, null, null, null),
  (111, 112, 'niveau', 42, null, null, null, null, null, null, null),
  (112, 464, 'echange', null, 990119, null, null, null, null, null, null),
  (112, 464, 'objet', null, 990119, null, null, null, null, null, null),
  (113, 242, 'bonheur', null, null, null, null, null, null, null, null),
  (114, 465, 'attaque', null, null, 'Pouvoir Antique', null, null, null, null, null),
  (116, 117, 'niveau', 32, null, null, null, null, null, null, null),
  (117, 230, 'echange', null, 990108, null, null, null, null, null, null),
  (118, 119, 'niveau', 33, null, null, null, null, null, null, null),
  (120, 121, 'objet', null, 990081, null, null, null, null, null, null),
  (123, 212, 'echange', null, 990100, null, null, null, null, null, null),
  (123, 212, 'objet', null, 990100, null, null, null, null, null, null),
  (123, 900, 'objet', null, 990130, null, null, null, null, null, null),
  (125, 466, 'echange', null, 990120, null, null, null, null, null, null),
  (125, 466, 'objet', null, 990120, null, null, null, null, null, null),
  (126, 467, 'echange', null, 990121, null, null, null, null, null, null),
  (126, 467, 'objet', null, 990121, null, null, null, null, null, null),
  (129, 130, 'niveau', 20, null, null, null, null, null, null, null),
  (133, 196, 'bonheur', null, null, null, null, 'jour', null, null, null),
  (133, 197, 'bonheur', null, null, null, null, 'nuit', null, null, null),
  (133, 700, 'bonheur', null, null, null, 'Fée', null, null, null, null),
  (133, 134, 'objet', null, 990081, null, null, null, null, null, null),
  (133, 135, 'objet', null, 990082, null, null, null, null, null, null),
  (133, 136, 'objet', null, 990080, null, null, null, null, null, null),
  (133, 470, 'objet', null, 990083, null, null, null, null, null, null),
  (133, 471, 'objet', null, 990084, null, null, null, null, null, null),
  (137, 233, 'echange', null, 990122, null, null, null, null, null, null),
  (137, 233, 'objet', null, 990122, null, null, null, null, null, null),
  (138, 139, 'niveau', 40, null, null, null, null, null, null, null),
  (140, 141, 'niveau', 40, null, null, null, null, null, null, null),
  (147, 148, 'niveau', 30, null, null, null, null, null, null, null),
  (148, 149, 'niveau', 55, null, null, null, null, null, null, null),
  (152, 153, 'niveau', 16, null, null, null, null, null, null, null),
  (153, 154, 'niveau', 32, null, null, null, null, null, null, null),
  (155, 156, 'niveau', 14, null, null, null, null, null, null, null),
  (155, 156, 'niveau', 17, null, null, null, null, null, null, null),
  (156, 157, 'niveau', 36, null, null, null, null, null, null, null),
  (158, 159, 'niveau', 18, null, null, null, null, null, null, null),
  (159, 160, 'niveau', 30, null, null, null, null, null, null, null),
  (161, 162, 'niveau', 15, null, null, null, null, null, null, null),
  (163, 164, 'niveau', 20, null, null, null, null, null, null, null),
  (165, 166, 'niveau', 18, null, null, null, null, null, null, null),
  (167, 168, 'niveau', 22, null, null, null, null, null, null, null),
  (170, 171, 'niveau', 27, null, null, null, null, null, null, null),
  (172, 25, 'bonheur', null, null, null, null, null, null, null, null),
  (173, 35, 'bonheur', null, null, null, null, null, null, null, null),
  (174, 39, 'bonheur', null, null, null, null, null, null, null, null),
  (175, 176, 'bonheur', null, null, null, null, null, null, null, null),
  (176, 468, 'objet', null, 990087, null, null, null, null, null, null),
  (177, 178, 'niveau', 25, null, null, null, null, null, null, null),
  (179, 180, 'niveau', 15, null, null, null, null, null, null, null),
  (180, 181, 'niveau', 30, null, null, null, null, null, null, null),
  (183, 184, 'niveau', 18, null, null, null, null, null, null, null),
  (187, 188, 'niveau', 18, null, null, null, null, null, null, null),
  (188, 189, 'niveau', 27, null, null, null, null, null, null, null),
  (190, 424, 'attaque', null, null, 'Coup Double', null, null, null, null, null),
  (191, 192, 'objet', null, 990086, null, null, null, null, null, null),
  (193, 469, 'attaque', null, null, 'Pouvoir Antique', null, null, null, null, null),
  (194, 195, 'niveau', 20, null, null, null, null, null, null, null),
  (194, 980, 'niveau', 20, null, null, null, null, null, null, null),
  (198, 430, 'objet', null, 990088, null, null, null, null, null, null),
  (200, 429, 'objet', null, 990088, null, null, null, null, null, null),
  (203, 981, 'attaque', null, null, 'Double Laser', null, null, null, null, null),
  (204, 205, 'niveau', 31, null, null, null, null, null, null, null),
  (206, 982, 'attaque', null, null, 'Hyperceuse', null, null, null, null, null),
  (207, 472, 'objet', null, 990129, null, null, null, null, null, null),
  (209, 210, 'niveau', 23, null, null, null, null, null, null, null),
  (215, 461, 'objet', null, 990128, null, null, null, null, null, null),
  (216, 217, 'niveau', 30, null, null, null, null, null, null, null),
  (217, 901, 'objet', null, 990131, null, null, null, null, null, null),
  (218, 219, 'niveau', 38, null, null, null, null, null, null, null),
  (220, 221, 'niveau', 33, null, null, null, null, null, null, null),
  (221, 473, 'attaque', null, null, 'Pouvoir Antique', null, null, null, null, null),
  (223, 224, 'niveau', 25, null, null, null, null, null, null, null),
  (228, 229, 'niveau', 24, null, null, null, null, null, null, null),
  (231, 232, 'niveau', 25, null, null, null, null, null, null, null),
  (233, 474, 'echange', null, 990123, null, null, null, null, null, null),
  (233, 474, 'objet', null, 990123, null, null, null, null, null, null),
  (234, 899, 'special', null, null, null, null, null, null, null, null),
  (236, 106, 'niveau', 20, null, null, null, null, null, null, null),
  (236, 107, 'niveau', 20, null, null, null, null, null, null, null),
  (236, 237, 'niveau', 20, null, null, null, null, null, null, null),
  (238, 124, 'niveau', 30, null, null, null, null, null, null, null),
  (239, 125, 'niveau', 30, null, null, null, null, null, null, null),
  (240, 126, 'niveau', 30, null, null, null, null, null, null, null),
  (246, 247, 'niveau', 30, null, null, null, null, null, null, null),
  (247, 248, 'niveau', 55, null, null, null, null, null, null, null),
  (252, 253, 'niveau', 16, null, null, null, null, null, null, null),
  (253, 254, 'niveau', 36, null, null, null, null, null, null, null),
  (255, 256, 'niveau', 16, null, null, null, null, null, null, null),
  (256, 257, 'niveau', 36, null, null, null, null, null, null, null),
  (258, 259, 'niveau', 16, null, null, null, null, null, null, null),
  (259, 260, 'niveau', 36, null, null, null, null, null, null, null),
  (261, 262, 'niveau', 18, null, null, null, null, null, null, null),
  (263, 264, 'niveau', 20, null, null, null, null, null, null, null),
  (265, 266, 'niveau', 7, null, null, null, null, null, null, null),
  (265, 268, 'niveau', 7, null, null, null, null, null, null, null),
  (266, 267, 'niveau', 10, null, null, null, null, null, null, null),
  (268, 269, 'niveau', 10, null, null, null, null, null, null, null),
  (270, 271, 'niveau', 14, null, null, null, null, null, null, null),
  (271, 272, 'objet', null, 990081, null, null, null, null, null, null),
  (273, 274, 'niveau', 14, null, null, null, null, null, null, null),
  (274, 275, 'objet', null, 990083, null, null, null, null, null, null),
  (276, 277, 'niveau', 22, null, null, null, null, null, null, null),
  (278, 279, 'niveau', 25, null, null, null, null, null, null, null),
  (280, 281, 'niveau', 20, null, null, null, null, null, null, null),
  (281, 282, 'niveau', 30, null, null, null, null, null, null, null),
  (281, 475, 'objet', null, 990089, null, null, null, 'm', null, null),
  (283, 284, 'niveau', 22, null, null, null, null, null, null, null),
  (285, 286, 'niveau', 23, null, null, null, null, null, null, null),
  (287, 288, 'niveau', 18, null, null, null, null, null, null, null),
  (288, 289, 'niveau', 36, null, null, null, null, null, null, null),
  (290, 291, 'niveau', 20, null, null, null, null, null, null, null),
  (290, 292, 'special', null, null, null, null, null, null, null, null),
  (293, 294, 'niveau', 20, null, null, null, null, null, null, null),
  (294, 295, 'niveau', 40, null, null, null, null, null, null, null),
  (296, 297, 'niveau', 24, null, null, null, null, null, null, null),
  (298, 183, 'bonheur', null, null, null, null, null, null, null, null),
  (299, 476, 'objet', null, 990082, null, null, null, null, null, null),
  (300, 301, 'objet', null, 990085, null, null, null, null, null, null),
  (304, 305, 'niveau', 32, null, null, null, null, null, null, null),
  (305, 306, 'niveau', 42, null, null, null, null, null, null, null),
  (307, 308, 'niveau', 37, null, null, null, null, null, null, null),
  (309, 310, 'niveau', 26, null, null, null, null, null, null, null),
  (315, 407, 'objet', null, 990087, null, null, null, null, null, null),
  (316, 317, 'niveau', 26, null, null, null, null, null, null, null),
  (318, 319, 'niveau', 30, null, null, null, null, null, null, null),
  (320, 321, 'niveau', 40, null, null, null, null, null, null, null),
  (322, 323, 'niveau', 33, null, null, null, null, null, null, null),
  (325, 326, 'niveau', 32, null, null, null, null, null, null, null),
  (328, 329, 'niveau', 35, null, null, null, null, null, null, null),
  (329, 330, 'niveau', 45, null, null, null, null, null, null, null),
  (331, 332, 'niveau', 32, null, null, null, null, null, null, null),
  (333, 334, 'niveau', 35, null, null, null, null, null, null, null),
  (339, 340, 'niveau', 30, null, null, null, null, null, null, null),
  (341, 342, 'niveau', 30, null, null, null, null, null, null, null),
  (343, 344, 'niveau', 36, null, null, null, null, null, null, null),
  (345, 346, 'niveau', 40, null, null, null, null, null, null, null),
  (347, 348, 'niveau', 40, null, null, null, null, null, null, null),
  (349, 350, 'echange', null, 990101, null, null, null, null, null, null),
  (349, 350, 'echange', null, 990126, null, null, null, null, null, null),
  (353, 354, 'niveau', 37, null, null, null, null, null, null, null),
  (355, 356, 'niveau', 37, null, null, null, null, null, null, null),
  (356, 477, 'echange', null, 990111, null, null, null, null, null, null),
  (356, 477, 'objet', null, 990111, null, null, null, null, null, null),
  (360, 202, 'niveau', 15, null, null, null, null, null, null, null),
  (361, 362, 'niveau', 42, null, null, null, null, null, null, null),
  (361, 478, 'objet', null, 990089, null, null, null, 'f', null, null),
  (363, 364, 'niveau', 32, null, null, null, null, null, null, null),
  (364, 365, 'niveau', 44, null, null, null, null, null, null, null),
  (366, 367, 'objet', 40, 990101, null, null, null, null, null, null),
  (371, 372, 'niveau', 30, null, null, null, null, null, null, null),
  (372, 373, 'niveau', 50, null, null, null, null, null, null, null),
  (374, 375, 'niveau', 20, null, null, null, null, null, null, null),
  (375, 376, 'niveau', 45, null, null, null, null, null, null, null),
  (387, 388, 'niveau', 18, null, null, null, null, null, null, null),
  (388, 389, 'niveau', 32, null, null, null, null, null, null, null),
  (390, 391, 'niveau', 14, null, null, null, null, null, null, null),
  (391, 392, 'niveau', 36, null, null, null, null, null, null, null),
  (393, 394, 'niveau', 16, null, null, null, null, null, null, null),
  (394, 395, 'niveau', 36, null, null, null, null, null, null, null),
  (396, 397, 'niveau', 14, null, null, null, null, null, null, null),
  (397, 398, 'niveau', 34, null, null, null, null, null, null, null),
  (399, 400, 'niveau', 15, null, null, null, null, null, null, null),
  (401, 402, 'niveau', 10, null, null, null, null, null, null, null),
  (403, 404, 'niveau', 15, null, null, null, null, null, null, null),
  (404, 405, 'niveau', 30, null, null, null, null, null, null, null),
  (406, 315, 'bonheur', null, null, null, null, 'jour', null, null, null),
  (408, 409, 'niveau', 30, null, null, null, null, null, null, null),
  (410, 411, 'niveau', 30, null, null, null, null, null, null, null),
  (412, 413, 'niveau', 20, null, null, null, null, 'f', null, null),
  (412, 414, 'niveau', 20, null, null, null, null, 'm', null, null),
  (415, 416, 'niveau', 21, null, null, null, null, 'f', null, null),
  (418, 419, 'niveau', 26, null, null, null, null, null, null, null),
  (420, 421, 'niveau', 25, null, null, null, null, null, null, null),
  (422, 423, 'niveau', 30, null, null, null, null, null, null, null),
  (425, 426, 'niveau', 28, null, null, null, null, null, null, null),
  (427, 428, 'bonheur', null, null, null, null, null, null, null, null),
  (431, 432, 'niveau', 38, null, null, null, null, null, null, null),
  (433, 358, 'bonheur', null, null, null, null, 'nuit', null, null, null),
  (434, 435, 'niveau', 34, null, null, null, null, null, null, null),
  (436, 437, 'niveau', 33, null, null, null, null, null, null, null),
  (438, 185, 'attaque', null, null, 'Copie', null, null, null, null, null),
  (439, 122, 'attaque', null, null, 'Copie', null, null, null, null, null),
  (439, 10168, 'attaque', null, null, 'Copie', null, null, null, null, null),
  (440, 113, 'objet', null, 990106, null, null, null, null, null, null),
  (443, 444, 'niveau', 24, null, null, null, null, null, null, null),
  (444, 445, 'niveau', 48, null, null, null, null, null, null, null),
  (446, 143, 'bonheur', null, null, null, null, null, null, null, null),
  (447, 448, 'bonheur', null, null, null, null, 'jour', null, null, null),
  (449, 450, 'niveau', 34, null, null, null, null, null, null, null),
  (451, 452, 'niveau', 40, null, null, null, null, null, null, null),
  (453, 454, 'niveau', 37, null, null, null, null, null, null, null),
  (456, 457, 'niveau', 31, null, null, null, null, null, null, null),
  (458, 226, 'niveau', null, null, null, null, null, null, 223, null),
  (459, 460, 'niveau', 40, null, null, null, null, null, null, null),
  (495, 496, 'niveau', 17, null, null, null, null, null, null, null),
  (496, 497, 'niveau', 36, null, null, null, null, null, null, null),
  (498, 499, 'niveau', 17, null, null, null, null, null, null, null),
  (499, 500, 'niveau', 36, null, null, null, null, null, null, null),
  (501, 502, 'niveau', 17, null, null, null, null, null, null, null),
  (502, 503, 'niveau', 36, null, null, null, null, null, null, null),
  (504, 505, 'niveau', 20, null, null, null, null, null, null, null),
  (506, 507, 'niveau', 16, null, null, null, null, null, null, null),
  (507, 508, 'niveau', 32, null, null, null, null, null, null, null),
  (509, 510, 'niveau', 20, null, null, null, null, null, null, null),
  (511, 512, 'objet', null, 990083, null, null, null, null, null, null),
  (513, 514, 'objet', null, 990080, null, null, null, null, null, null),
  (515, 516, 'objet', null, 990081, null, null, null, null, null, null),
  (517, 518, 'objet', null, 990085, null, null, null, null, null, null),
  (519, 520, 'niveau', 21, null, null, null, null, null, null, null),
  (520, 521, 'niveau', 32, null, null, null, null, null, null, null),
  (522, 523, 'niveau', 27, null, null, null, null, null, null, null),
  (524, 525, 'niveau', 25, null, null, null, null, null, null, null),
  (525, 526, 'echange', null, null, null, null, null, null, null, null),
  (527, 528, 'bonheur', null, null, null, null, null, null, null, null),
  (529, 530, 'niveau', 31, null, null, null, null, null, null, null),
  (532, 533, 'niveau', 25, null, null, null, null, null, null, null),
  (533, 534, 'echange', null, null, null, null, null, null, null, null),
  (535, 536, 'niveau', 25, null, null, null, null, null, null, null),
  (536, 537, 'niveau', 36, null, null, null, null, null, null, null),
  (540, 541, 'niveau', 20, null, null, null, null, null, null, null),
  (541, 542, 'bonheur', null, null, null, null, null, null, null, null),
  (543, 544, 'niveau', 22, null, null, null, null, null, null, null),
  (544, 545, 'niveau', 30, null, null, null, null, null, null, null),
  (546, 547, 'objet', null, 990086, null, null, null, null, null, null),
  (548, 549, 'objet', null, 990086, null, null, null, null, null, null),
  (550, 902, 'special', null, null, null, null, null, null, null, null),
  (551, 552, 'niveau', 29, null, null, null, null, null, null, null),
  (552, 553, 'niveau', 40, null, null, null, null, null, null, null),
  (554, 555, 'niveau', 35, null, null, null, null, null, null, null),
  (557, 558, 'niveau', 34, null, null, null, null, null, null, null),
  (559, 560, 'niveau', 39, null, null, null, null, null, null, null),
  (562, 563, 'niveau', 34, null, null, null, null, null, null, null),
  (564, 565, 'niveau', 37, null, null, null, null, null, null, null),
  (566, 567, 'niveau', 37, null, null, null, null, null, null, null),
  (568, 569, 'niveau', 36, null, null, null, null, null, null, null),
  (570, 571, 'niveau', 30, null, null, null, null, null, null, null),
  (572, 573, 'objet', null, 990087, null, null, null, null, null, null),
  (574, 575, 'niveau', 32, null, null, null, null, null, null, null),
  (575, 576, 'niveau', 41, null, null, null, null, null, null, null),
  (577, 578, 'niveau', 32, null, null, null, null, null, null, null),
  (578, 579, 'niveau', 41, null, null, null, null, null, null, null),
  (580, 581, 'niveau', 35, null, null, null, null, null, null, null),
  (582, 583, 'niveau', 35, null, null, null, null, null, null, null),
  (583, 584, 'niveau', 47, null, null, null, null, null, null, null),
  (585, 586, 'niveau', 34, null, null, null, null, null, null, null),
  (588, 589, 'niveau', 25, null, null, null, null, null, null, null),
  (590, 591, 'niveau', 39, null, null, null, null, null, null, null),
  (592, 593, 'niveau', 40, null, null, null, null, null, null, null),
  (595, 596, 'niveau', 36, null, null, null, null, null, null, null),
  (597, 598, 'niveau', 40, null, null, null, null, null, null, null),
  (599, 600, 'niveau', 38, null, null, null, null, null, null, null),
  (600, 601, 'niveau', 49, null, null, null, null, null, null, null),
  (602, 603, 'objet', null, 990082, null, null, null, null, null, null),
  (603, 604, 'objet', null, 990082, null, null, null, null, null, null),
  (605, 606, 'niveau', 42, null, null, null, null, null, null, null),
  (607, 608, 'niveau', 41, null, null, null, null, null, null, null),
  (608, 609, 'objet', null, 990088, null, null, null, null, null, null),
  (610, 611, 'niveau', 38, null, null, null, null, null, null, null),
  (611, 612, 'niveau', 48, null, null, null, null, null, null, null),
  (613, 614, 'niveau', 37, null, null, null, null, null, null, null),
  (616, 617, 'niveau', 25, null, null, null, null, null, null, null),
  (619, 620, 'niveau', 50, null, null, null, null, null, null, null),
  (622, 623, 'niveau', 40, null, null, null, null, null, null, null),
  (624, 625, 'niveau', 52, null, null, null, null, null, null, null),
  (625, 983, 'special', null, null, null, null, null, null, null, null),
  (627, 628, 'niveau', 54, null, null, null, null, null, null, null),
  (629, 630, 'niveau', 54, null, null, null, null, null, null, null),
  (633, 634, 'niveau', 50, null, null, null, null, null, null, null),
  (634, 635, 'niveau', 64, null, null, null, null, null, null, null),
  (636, 637, 'niveau', 59, null, null, null, null, null, null, null),
  (650, 651, 'niveau', 16, null, null, null, null, null, null, null),
  (651, 652, 'niveau', 36, null, null, null, null, null, null, null),
  (653, 654, 'niveau', 16, null, null, null, null, null, null, null),
  (654, 655, 'niveau', 36, null, null, null, null, null, null, null),
  (656, 657, 'niveau', 16, null, null, null, null, null, null, null),
  (657, 658, 'niveau', 36, null, null, null, null, null, null, null),
  (659, 660, 'niveau', 20, null, null, null, null, null, null, null),
  (661, 662, 'niveau', 17, null, null, null, null, null, null, null),
  (662, 663, 'niveau', 35, null, null, null, null, null, null, null),
  (664, 665, 'niveau', 9, null, null, null, null, null, null, null),
  (665, 666, 'niveau', 12, null, null, null, null, null, null, null),
  (667, 668, 'niveau', 35, null, null, null, null, null, null, null),
  (669, 670, 'niveau', 19, null, null, null, null, null, null, null),
  (670, 671, 'objet', null, 990087, null, null, null, null, null, null),
  (672, 673, 'niveau', 32, null, null, null, null, null, null, null),
  (674, 675, 'niveau', 32, null, null, null, null, null, null, 'Ténèbres'),
  (677, 678, 'niveau', 25, null, null, null, null, 'm', null, null),
  (677, 678, 'niveau', 25, null, null, null, null, 'f', null, null),
  (679, 680, 'niveau', 35, null, null, null, null, null, null, null),
  (680, 681, 'objet', null, 990088, null, null, null, null, null, null),
  (682, 683, 'echange', null, 990124, null, null, null, null, null, null),
  (684, 685, 'echange', null, 990125, null, null, null, null, null, null),
  (686, 687, 'niveau', 30, null, null, null, null, null, null, null),
  (688, 689, 'niveau', 39, null, null, null, null, null, null, null),
  (690, 691, 'niveau', 48, null, null, null, null, null, null, null),
  (692, 693, 'niveau', 37, null, null, null, null, null, null, null),
  (694, 695, 'objet', null, 990086, null, null, null, null, null, null),
  (696, 697, 'niveau', 39, null, null, null, 'jour', null, null, null),
  (698, 699, 'niveau', 39, null, null, null, 'nuit', null, null, null),
  (704, 705, 'niveau', 40, null, null, null, null, null, null, null),
  (705, 706, 'niveau', 50, null, null, null, null, null, null, null),
  (708, 709, 'echange', null, null, null, null, null, null, null, null),
  (710, 711, 'echange', null, null, null, null, null, null, null, null),
  (712, 713, 'niveau', 37, null, null, null, null, null, null, null),
  (714, 715, 'niveau', 48, null, null, null, null, null, null, null),
  (722, 723, 'niveau', 17, null, null, null, null, null, null, null),
  (723, 724, 'niveau', 34, null, null, null, null, null, null, null),
  (725, 726, 'niveau', 17, null, null, null, null, null, null, null),
  (726, 727, 'niveau', 34, null, null, null, null, null, null, null),
  (728, 729, 'niveau', 17, null, null, null, null, null, null, null),
  (729, 730, 'niveau', 34, null, null, null, null, null, null, null),
  (731, 732, 'niveau', 14, null, null, null, null, null, null, null),
  (732, 733, 'niveau', 28, null, null, null, null, null, null, null),
  (734, 735, 'niveau', 20, null, null, null, 'jour', null, null, null),
  (736, 737, 'niveau', 20, null, null, null, null, null, null, null),
  (737, 738, 'objet', null, 990082, null, null, null, null, null, null),
  (739, 740, 'objet', null, 990084, null, null, null, null, null, null),
  (742, 743, 'niveau', 25, null, null, null, null, null, null, null),
  (744, 745, 'niveau', 25, null, null, null, 'jour', null, null, null),
  (744, 745, 'niveau', 25, null, null, null, 'nuit', null, null, null),
  (744, 10126, 'niveau', 25, null, null, null, 'jour', null, null, null),
  (744, 10126, 'niveau', 25, null, null, null, 'nuit', null, null, null),
  (744, 10152, 'niveau', 25, null, null, null, 'jour', null, null, null),
  (744, 10152, 'niveau', 25, null, null, null, 'nuit', null, null, null),
  (747, 748, 'niveau', 38, null, null, null, null, null, null, null),
  (749, 750, 'niveau', 30, null, null, null, null, null, null, null),
  (751, 752, 'niveau', 22, null, null, null, null, null, null, null),
  (753, 754, 'niveau', 34, null, null, null, 'jour', null, null, null),
  (755, 756, 'niveau', 24, null, null, null, null, null, null, null),
  (757, 758, 'niveau', 33, null, null, null, null, 'f', null, null),
  (759, 760, 'niveau', 27, null, null, null, null, null, null, null),
  (761, 762, 'niveau', 18, null, null, null, null, null, null, null),
  (762, 763, 'attaque', null, null, 'Écrasement', null, null, null, null, null),
  (767, 768, 'niveau', 30, null, null, null, null, null, null, null),
  (769, 770, 'niveau', 42, null, null, null, null, null, null, null),
  (782, 783, 'niveau', 35, null, null, null, null, null, null, null),
  (783, 784, 'niveau', 45, null, null, null, null, null, null, null),
  (810, 811, 'niveau', 16, null, null, null, null, null, null, null),
  (811, 812, 'niveau', 35, null, null, null, null, null, null, null),
  (813, 814, 'niveau', 16, null, null, null, null, null, null, null),
  (814, 815, 'niveau', 35, null, null, null, null, null, null, null),
  (816, 817, 'niveau', 16, null, null, null, null, null, null, null),
  (817, 818, 'niveau', 35, null, null, null, null, null, null, null),
  (819, 820, 'niveau', 24, null, null, null, null, null, null, null),
  (821, 822, 'niveau', 18, null, null, null, null, null, null, null),
  (822, 823, 'niveau', 38, null, null, null, null, null, null, null),
  (824, 825, 'niveau', 10, null, null, null, null, null, null, null),
  (825, 826, 'niveau', 30, null, null, null, null, null, null, null),
  (827, 828, 'niveau', 18, null, null, null, null, null, null, null),
  (829, 830, 'niveau', 20, null, null, null, null, null, null, null),
  (831, 832, 'niveau', 24, null, null, null, null, null, null, null),
  (833, 834, 'niveau', 22, null, null, null, null, null, null, null),
  (835, 836, 'niveau', 25, null, null, null, null, null, null, null),
  (837, 838, 'niveau', 18, null, null, null, null, null, null, null),
  (838, 839, 'niveau', 34, null, null, null, null, null, null, null),
  (840, 841, 'objet', null, 990132, null, null, null, null, null, null),
  (840, 842, 'objet', null, 990133, null, null, null, null, null, null),
  (840, 1011, 'objet', null, 990134, null, null, null, null, null, null),
  (843, 844, 'niveau', 36, null, null, null, null, null, null, null),
  (846, 847, 'niveau', 26, null, null, null, null, null, null, null),
  (848, 849, 'niveau', 30, null, null, null, null, null, null, null),
  (850, 851, 'niveau', 28, null, null, null, null, null, null, null),
  (852, 853, 'attaque', null, null, 'Provoc', null, null, null, null, null),
  (854, 855, 'objet', null, 990135, null, null, null, null, null, null),
  (854, 855, 'objet', null, 990136, null, null, null, null, null, null),
  (856, 857, 'niveau', 32, null, null, null, null, null, null, null),
  (857, 858, 'niveau', 42, null, null, null, null, null, null, null),
  (859, 860, 'niveau', 32, null, null, null, null, null, null, null),
  (860, 861, 'niveau', 42, null, null, null, null, null, null, null),
  (868, 869, 'objet', null, 990102, null, null, null, null, null, null),
  (872, 873, 'bonheur', null, null, null, null, 'nuit', null, null, null),
  (878, 879, 'niveau', 34, null, null, null, null, null, null, null),
  (884, 1018, 'objet', null, 990139, null, null, null, null, null, null),
  (885, 886, 'niveau', 50, null, null, null, null, null, null, null),
  (886, 887, 'niveau', 60, null, null, null, null, null, null, null),
  (906, 907, 'niveau', 16, null, null, null, null, null, null, null),
  (907, 908, 'niveau', 36, null, null, null, null, null, null, null),
  (909, 910, 'niveau', 16, null, null, null, null, null, null, null),
  (910, 911, 'niveau', 36, null, null, null, null, null, null, null),
  (912, 913, 'niveau', 16, null, null, null, null, null, null, null),
  (913, 914, 'niveau', 36, null, null, null, null, null, null, null),
  (915, 916, 'niveau', 18, null, null, null, null, 'm', null, null),
  (915, 916, 'niveau', 18, null, null, null, null, 'f', null, null),
  (917, 918, 'niveau', 15, null, null, null, null, null, null, null),
  (919, 920, 'niveau', 24, null, null, null, null, null, null, null),
  (921, 922, 'niveau', 18, null, null, null, null, null, null, null),
  (922, 923, 'special', null, null, null, null, null, null, null, null),
  (924, 925, 'special', null, null, null, null, null, null, null, null),
  (926, 927, 'niveau', 26, null, null, null, null, null, null, null),
  (928, 929, 'niveau', 25, null, null, null, null, null, null, null),
  (929, 930, 'niveau', 35, null, null, null, null, null, null, null),
  (932, 933, 'niveau', 24, null, null, null, null, null, null, null),
  (933, 934, 'niveau', 38, null, null, null, null, null, null, null),
  (935, 936, 'objet', null, 990140, null, null, null, null, null, null),
  (935, 937, 'objet', null, 990141, null, null, null, null, null, null),
  (938, 939, 'objet', null, 990082, null, null, null, null, null, null),
  (940, 941, 'niveau', 25, null, null, null, null, null, null, null),
  (942, 943, 'niveau', 30, null, null, null, null, null, null, null),
  (944, 945, 'niveau', 28, null, null, null, null, null, null, null),
  (946, 947, 'special', null, null, null, null, null, null, null, null),
  (948, 949, 'niveau', 30, null, null, null, null, null, null, null),
  (951, 952, 'objet', null, 990080, null, null, null, null, null, null),
  (953, 954, 'special', null, null, null, null, null, null, null, null),
  (955, 956, 'niveau', 35, null, null, null, null, null, null, null),
  (957, 958, 'niveau', 24, null, null, null, null, null, null, null),
  (958, 959, 'niveau', 38, null, null, null, null, null, null, null),
  (960, 961, 'niveau', 26, null, null, null, null, null, null, null),
  (963, 964, 'special', null, null, null, null, null, null, null, null),
  (965, 966, 'niveau', 40, null, null, null, null, null, null, null),
  (969, 970, 'niveau', 35, null, null, null, null, null, null, null),
  (971, 972, 'niveau', 30, null, null, null, 'nuit', null, null, null),
  (974, 975, 'objet', null, 990084, null, null, null, null, null, null),
  (996, 997, 'niveau', 35, null, null, null, null, null, null, null),
  (997, 998, 'niveau', 54, null, null, null, null, null, null, null),
  (999, 1000, 'special', null, null, null, null, null, null, null, null),
  (1011, 1019, 'attaque', null, null, 'Cri Draconique', null, null, null, null, null),
  (1012, 1013, 'objet', null, 990137, null, null, null, null, null, null),
  (1012, 1013, 'objet', null, 990138, null, null, null, null, null, null),
  (10091, 10092, 'niveau', 20, null, null, null, 'nuit', null, null, null),
  (10091, 10092, 'niveau', 20, null, null, null, null, null, null, null),
  (10101, 10102, 'niveau', 22, null, null, null, null, null, null, null),
  (10101, 10102, 'objet', null, 990084, null, null, null, null, null, null),
  (10103, 10104, 'objet', null, 990084, null, null, null, null, null, null),
  (10103, 10104, 'objet', null, 990080, null, null, null, null, null, null),
  (10105, 10106, 'niveau', 26, null, null, null, null, null, null, null),
  (10107, 10108, 'bonheur', null, null, null, null, null, null, null, null),
  (10107, 10108, 'niveau', 28, null, null, null, null, null, null, null),
  (10109, 10110, 'niveau', 25, null, null, null, null, null, null, null),
  (10110, 10111, 'echange', null, null, null, null, null, null, null, null),
  (10110, 10111, 'objet', null, 990127, null, null, null, null, null, null),
  (10112, 10113, 'niveau', 38, null, null, null, null, null, null, null),
  (10161, 863, 'niveau', 28, null, null, null, null, null, null, null),
  (10162, 10163, 'niveau', 40, null, null, null, null, null, null, null),
  (10164, 10172, 'echange', null, 990103, null, null, null, null, null, null),
  (10164, 10165, 'niveau', 37, null, null, null, null, null, null, null),
  (10164, 10165, 'objet', null, 990142, null, null, null, null, null, null),
  (10164, 10172, 'objet', null, 990143, null, null, null, null, null, null),
  (10166, 865, 'special', null, null, null, null, null, null, null, null),
  (10168, 866, 'niveau', 42, null, null, null, null, null, null, null),
  (10173, 864, 'niveau', 38, null, null, null, null, null, null, null),
  (10174, 10175, 'niveau', 20, null, null, null, null, null, null, null),
  (10175, 862, 'niveau', 35, null, null, null, 'nuit', null, null, null),
  (10176, 10177, 'niveau', 35, null, null, null, null, null, null, null),
  (10176, 10177, 'objet', null, 990084, null, null, null, null, null, null),
  (10179, 867, 'niveau', 34, null, null, null, null, null, null, null),
  (10229, 10230, 'objet', null, 990080, null, null, null, null, null, null),
  (10231, 10232, 'niveau', 30, null, null, null, null, null, null, null),
  (10231, 10232, 'objet', null, 990083, null, null, null, null, null, null),
  (10234, 904, 'attaque', null, null, 'Multitoxik', null, null, null, null, null),
  (10235, 903, 'niveau', 40, null, null, null, null, null, null, null),
  (10238, 10239, 'niveau', 30, null, null, null, null, null, null, null),
  (10241, 10242, 'niveau', 50, null, null, null, null, null, null, null)
on conflict do nothing;
--  ▲▲▲ FIN DES LIGNES ÉCRITES ▲▲▲

-- ── 4 · ce qui manque à un chemin ───────────────────────────────────
--  repart de la 0189
create or replace function evolution_manque(p_pokemon uuid, p_chemin bigint) returns text as $$
declare
  v_pk  pokemon%rowtype;
  v_ch  evolution_possible%rowtype;
  v_h   integer := extract(hour from now() at time zone 'Europe/Paris')::integer;
  v_apr smallint;
begin
  select * into v_pk from pokemon where id = p_pokemon;
  select * into v_ch from evolution_possible where id = p_chemin;
  if v_pk.id is null or v_ch.id is null or v_ch.de_espece <> v_pk.espece_id then
    return 'PAS_CE_CHEMIN';
  end if;
  if v_ch.par = 'special' then return 'SPECIAL'; end if;
  if v_ch.par = 'echange' then return 'ECHANGE'; end if;

  --  LE SEXE D'ABORD : un Cheniti mâle ne deviendra jamais Cheniselle,
  --  et le lui dire avant le niveau évite de le faire attendre pour rien.
  if v_ch.sexe is not null and coalesce(v_pk.sexe, '') <> v_ch.sexe then
    return 'SEXE';
  end if;

  --  UN NIVEAU NUL AVEC UN COMPAGNON n'exige aucun niveau (Babimanta).
  if v_ch.par = 'niveau'
     and not (v_ch.niveau is null and (v_ch.avec_espece is not null or v_ch.avec_type is not null))
     and v_pk.niveau < coalesce(v_ch.niveau, 101) then
    return 'NIVEAU';
  end if;
  if v_ch.par = 'objet' then
    if v_ch.objet_id is null then return 'OBJET_INCONNU'; end if;
    if not exists (select 1 from sac where joueur_id = v_pk.joueur_id
                     and objet_id = v_ch.objet_id and quantite > 0) then
      return 'OBJET';
    end if;
  end if;
  if v_ch.par = 'bonheur' then
    if v_pk.etoiles < 5 then return 'ETOILES'; end if;
    if v_pk.bonheur_au_niveau is null or v_pk.niveau <= v_pk.bonheur_au_niveau then
      return 'NIVEAU_DE_PLUS';
    end if;
  end if;
  if v_ch.attaque_de_type is not null then
    if not exists (select 1 from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
                    where pc.pokemon_id = v_pk.id
                      and sans_accent(c.type) = sans_accent(v_ch.attaque_de_type)) then
      return 'ATTAQUE_DE_TYPE';
    end if;
  end if;
  if v_ch.par = 'attaque' then
    select pc.apprise_au_niveau into v_apr
      from pokemon_capacite pc join capacite c on c.id = pc.capacite_id
     where pc.pokemon_id = v_pk.id and sans_accent(c.nom) = sans_accent(v_ch.attaque)
     limit 1;
    if not found then return 'ATTAQUE'; end if;
    if v_apr is null or v_pk.niveau <= v_apr then return 'NIVEAU_DE_PLUS'; end if;
  end if;
  --  LE COMPAGNON, dans tout ce que le personnage possède, sauf lui.
  if v_ch.avec_espece is not null and not exists (
       select 1 from pokemon k where k.joueur_id = v_pk.joueur_id and k.id <> v_pk.id
                                 and k.espece_id = v_ch.avec_espece) then
    return 'COMPAGNON';
  end if;
  if v_ch.avec_type is not null and not exists (
       select 1 from pokemon k join espece s on s.id = k.espece_id
        where k.joueur_id = v_pk.joueur_id and k.id <> v_pk.id
          and exists (select 1 from unnest(s.types) t
                       where sans_accent(lower(t)) = sans_accent(lower(v_ch.avec_type)))) then
    return 'COMPAGNON_DE_TYPE';
  end if;
  if v_ch.moment = 'nuit' and not (v_h >= 20 or v_h < 6) then return 'NUIT'; end if;
  if v_ch.moment = 'jour' and (v_h >= 20 or v_h < 6) then return 'JOUR'; end if;
  return null;
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 5 · ce que le carnet lit d'un Pokémon : les conditions et l'objet ─
--  repart de la 0189
create or replace function evolutions_du_pokemon(p jsonb) returns jsonb as $$
declare
  v_pk pokemon%rowtype;
begin
  select * into v_pk from pokemon
   where id = nullif(p->>'pokemonId', '')::uuid and joueur_id in (select mes_joueurs());
  if not found then raise exception 'POKEMON_PAS_A_MOI'; end if;
  return jsonb_build_object(
    'empeche', evolution_empeche(v_pk.id),
    'objetTenu', v_pk.objet_tenu,
    'objetTenuNom', (select nom from objet where id = v_pk.objet_tenu),
    'chemins', coalesce((
      select jsonb_agg(jsonb_build_object(
               'chemin', e.id, 'vers', e.vers_espece, 'nom', s.nom_fr, 'par', e.par,
               'niveau', e.niveau, 'objetId', e.objet_id, 'objet', o.nom,
               'attaque', e.attaque, 'attaqueDeType', e.attaque_de_type, 'moment', e.moment,
               'sexe', e.sexe, 'avecEspece', e.avec_espece,
               'avecEspeceNom', (select nom_fr from espece where id = e.avec_espece),
               'avecType', e.avec_type,
               'manque', evolution_manque(v_pk.id, e.id)) order by e.vers_espece, e.id)
        from evolution_possible e
        left join espece s on s.id = e.vers_espece
        left join objet o on o.id = e.objet_id
       where e.de_espece = v_pk.espece_id and s.id is not null), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 6 · donner un objet à tenir, le reprendre ───────────────────────
--
--  p = { "pokemonId": "…", "objetId": 990100 }. L'objet sort du sac ;
--  s'il en tenait déjà un, celui-là y retourne. Pas pendant une pension,
--  un combat ou une annonce au marché : le Pokémon n'est pas sous la main.
create or replace function tenir_un_objet(p jsonb) returns jsonb as $$
declare
  v_pk    pokemon%rowtype;
  v_objet integer := nullif(p->>'objetId', '')::integer;
  v_occupe text;
begin
  select * into v_pk from pokemon
   where id = nullif(p->>'pokemonId', '')::uuid and joueur_id in (select mes_joueurs())
   for update;
  if not found then raise exception 'POKEMON_PAS_A_MOI'; end if;
  v_occupe := evolution_empeche(v_pk.id);
  if v_occupe is not null and v_occupe <> 'OBSCUR' then
    return jsonb_build_object('fait', false, 'raison', v_occupe);
  end if;
  if v_objet is null or not exists (select 1 from objet where id = v_objet) then
    return jsonb_build_object('fait', false, 'raison', 'OBJET_INCONNU');
  end if;
  if v_pk.objet_tenu = v_objet then
    return jsonb_build_object('fait', true, 'objetTenu', v_objet);
  end if;
  update sac set quantite = quantite - 1
   where joueur_id = v_pk.joueur_id and objet_id = v_objet and quantite > 0;
  if not found then
    return jsonb_build_object('fait', false, 'raison', 'PAS_DANS_LE_SAC');
  end if;
  delete from sac where joueur_id = v_pk.joueur_id and objet_id = v_objet and quantite = 0;
  if v_pk.objet_tenu is not null then
    insert into sac (joueur_id, objet_id, quantite) values (v_pk.joueur_id, v_pk.objet_tenu, 1)
    on conflict (joueur_id, objet_id) do update set quantite = sac.quantite + 1;
  end if;
  update pokemon set objet_tenu = v_objet where id = v_pk.id;
  return jsonb_build_object('fait', true, 'objetTenu', v_objet);
end $$ language plpgsql security definer set search_path = public, pg_temp;

--  p = { "pokemonId": "…" }. L'objet retourne au sac.
create or replace function reprendre_l_objet(p jsonb) returns jsonb as $$
declare
  v_pk pokemon%rowtype;
  v_occupe text;
begin
  select * into v_pk from pokemon
   where id = nullif(p->>'pokemonId', '')::uuid and joueur_id in (select mes_joueurs())
   for update;
  if not found then raise exception 'POKEMON_PAS_A_MOI'; end if;
  if v_pk.objet_tenu is null then
    return jsonb_build_object('fait', true, 'objetTenu', null);
  end if;
  v_occupe := evolution_empeche(v_pk.id);
  if v_occupe is not null and v_occupe <> 'OBSCUR' then
    return jsonb_build_object('fait', false, 'raison', v_occupe);
  end if;
  insert into sac (joueur_id, objet_id, quantite) values (v_pk.joueur_id, v_pk.objet_tenu, 1)
  on conflict (joueur_id, objet_id) do update set quantite = sac.quantite + 1;
  update pokemon set objet_tenu = null where id = v_pk.id;
  return jsonb_build_object('fait', true, 'objetTenu', null);
end $$ language plpgsql security definer set search_path = public, pg_temp;

revoke all on function tenir_un_objet(jsonb), reprendre_l_objet(jsonb) from public, anon;
grant execute on function tenir_un_objet(jsonb), reprendre_l_objet(jsonb) to authenticated;

-- ── 7 · le vrai échange lit l'objet TENU ────────────────────────────
--
--  Plus rien n'est pris dans le sac de l'ancien dresseur. Un chemin avec
--  objet ne s'ouvre que si le Pokémon le tient ; l'objet est consommé.
--  Les chemins avec objet passent avant les autres : un Tarpaud demande
--  sa Roche Royale, un Kadabra n'en demande pas.
--  repart de la 0189
create or replace function pokemon_evoluer_a_l_echange() returns trigger as $$
declare
  v_ch  evolution_possible%rowtype;
  v_ok  boolean := false;
begin
  if new.obscur then return null; end if;
  for v_ch in select * from evolution_possible
               where de_espece = new.espece_id and par = 'echange'
               order by (objet_id is null), vers_espece, id loop
    --  `coalesce` : un objet tenu NUL comparé à la Peau Métal donne NUL,
    --  et `if not NUL` ne refuse rien — l'Onix les mains vides évoluait.
    v_ok := coalesce((v_ch.objet_id is null or new.objet_tenu = v_ch.objet_id)
                     and (v_ch.sexe is null or new.sexe = v_ch.sexe), false);
    exit when v_ok;
  end loop;
  if not v_ok or not exists (select 1 from espece where id = v_ch.vers_espece) then
    return null;
  end if;

  insert into evolution_faite (pokemon_id, joueur_id, message_id, sujet_id, de_espece, vers_espece, objet_id)
  values (new.id, new.joueur_id, null, null, new.espece_id, v_ch.vers_espece, v_ch.objet_id);
  update pokemon
     set espece_id = v_ch.vers_espece,
         objet_tenu = case when v_ch.objet_id is not null then null else objet_tenu end
   where id = new.id;
  insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
  values (new.joueur_id, v_ch.vers_espece, now(), now())
     on conflict (joueur_id, espece_id)
     do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                   attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);
  return null;
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 8 · les vingt-huit objets d'évolution, en vente ─────────────────
--
--  Recopiés de `data/objets.json` (le seed les pose aussi, sur une base
--  neuve). 15 000 ₽ chacun : « mets-les très chers ».
--  LA FLEUR SUCRÉE PREND SON VRAI NOM DE FICHIER : « sweet-apple » est la
--  Pomme Sucrée, qui arrive. Le nom affiché ne change pas.
update objet set slug = 'flower-sweet' where id = 990102;

insert into objet (id, slug, nom, famille, prix, en_vente)
overriding system value values
  (990119, 'protector', 'Protecteur', 'tenu', 15000, true),
  (990120, 'electirizer', 'Électriseur', 'tenu', 15000, true),
  (990121, 'magmarizer', 'Magmariseur', 'tenu', 15000, true),
  (990122, 'up-grade', 'Améliorator', 'tenu', 15000, true),
  (990123, 'dubious-disc', 'CD Douteux', 'tenu', 15000, true),
  (990124, 'sachet', 'Sachet Senteur', 'tenu', 15000, true),
  (990125, 'whipped-dream', 'Chantibonbon', 'tenu', 15000, true),
  (990126, 'meteorite', 'Météorite', 'tenu', 15000, true),
  (990127, 'linking-cord', 'Fil de Liaison', 'evolution', 15000, true),
  (990128, 'razor-claw', 'Griffe Rasoir', 'evolution', 15000, true),
  (990129, 'razor-fang', 'Croc Rasoir', 'evolution', 15000, true),
  (990130, 'black-augurite', 'Obsidienne', 'evolution', 15000, true),
  (990131, 'peat-block', 'Bloc de Tourbe', 'evolution', 15000, true),
  (990132, 'tart-apple', 'Pomme Acidulée', 'evolution', 15000, true),
  (990133, 'sweet-apple', 'Pomme Sucrée', 'evolution', 15000, true),
  (990134, 'syrupy-apple', 'Pomme Nectar', 'evolution', 15000, true),
  (990135, 'cracked-pot', 'Théière Fêlée', 'evolution', 15000, true),
  (990136, 'chipped-pot', 'Théière Ébréchée', 'evolution', 15000, true),
  (990137, 'unremarkable-teacup', 'Bol Médiocre', 'evolution', 15000, true),
  (990138, 'masterpiece-teacup', 'Bol Exceptionnel', 'evolution', 15000, true),
  (990139, 'metal-alloy', 'Métal Composite', 'evolution', 15000, true),
  (990140, 'auspicious-armor', 'Armure de la Fortune', 'evolution', 15000, true),
  (990141, 'malicious-armor', 'Armure de la Rancune', 'evolution', 15000, true),
  (990142, 'galarica-cuff', 'Bracelet Galanoa', 'evolution', 15000, true),
  (990143, 'galarica-wreath', 'Couronne Galanoa', 'evolution', 15000, true),
  (990106, 'oval-stone', 'Pierre Ovale', 'evolution', 15000, true),
  (990108, 'dragon-scale', 'Écaille Draco', 'evolution', 15000, true),
  (990111, 'spell-tag', 'Tissu Fauche', 'tenu', 15000, true)
on conflict (id) do update set slug = excluded.slug, nom = excluded.nom, famille = excluded.famille,
                               prix = excluded.prix, en_vente = excluded.en_vente;


