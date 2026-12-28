-- ════════════════════════════════════════════════════════════════════
--  0189 · Les évolutions se font dans Mes boîtes
--
--  « on doit pouvoir gérer les évolutions seul dans le carnet de bord
--    (avec l'annonce dans le dashboard et l'action dans mes boîtes). »
--  « oui, tu mets tout en place, ça m'aidera à rédiger l'annexe »
--    — Callista, 27 décembre 2026.
--
--  ── CE QUI MANQUAIT ──────────────────────────────────────────────────
--
--  `evoluer_un_pokemon` (0063) existait, et PERSONNE NE L'APPELAIT : le
--  bloc `[[WM-ACTION:evoluer:…]]` se lisait (`domaine/action.ts`) mais la
--  relève n'en faisait rien. Une évolution ne s'est donc jamais faite.
--
--  ── LA BASE DÉCIDE, PARCE QUE C'EST LE JOUEUR QUI APPELLE ────────────
--
--  Le carnet parle à la base avec la session du joueur. Si la règle
--  vivait dans le navigateur, un appel tapé à la main ferait évoluer
--  n'importe quoi. La table `evolution_possible` est donc la copie de
--  `data/evolutions.json`, écrite par `outils/evolutions-sql.py`, et
--  `src/contrat/evolutions.supabase.test.ts` vérifie qu'elle le suit.
--  Le fichier reste la vérité ; la table est son reflet.
--
--  ── LES QUATRE FAÇONS, ET LA CINQUIÈME ───────────────────────────────
--
--    · niveau    le niveau atteint (l'échange simple est devenu le
--                niveau 40, l'ancienne annexe) ;
--    · objet     l'objet du sac, consommé (l'échange avec objet tenu est
--                devenu « seul l'objet est nécessaire », même annexe) ;
--    · bonheur   cinq étoiles, PUIS UN NIVEAU DE PLUS ;
--    · attaque   connaître l'attaque, PUIS UN NIVEAU DE PLUS ;
--    · echange   « oui, vrai échange » (27 décembre) : en changeant de
--                dresseur au marché, pas depuis Mes boîtes. S'il porte
--                un objet dans les jeux, celui qui l'envoie le donne de
--                son sac ; sans l'objet, il arrive tel quel ;
--    · special   jamais d'ici : « le staff tranche ».
--
--  « PUIS UN NIVEAU DE PLUS » DEMANDE DE SE SOUVENIR. Deux colonnes le
--  retiennent : `pokemon.bonheur_au_niveau`, posé quand la jauge atteint
--  cinq, et `pokemon_capacite.apprise_au_niveau`, posé quand une
--  attaque entre dans une case. Pour ce qui existe déjà, c'est le niveau
--  d'aujourd'hui : il faudra en prendre un. On ne devine pas le passé.
--
--  `moment` : jour ou nuit, à l'heure de Paris — 20 h à 6 h, la même
--  borne que `estLaNuit` (src/domaine/meteo.ts).
--
--  UN POKÉMON OBSCUR N'ÉVOLUE PAS (src/navigateur/evolutions.ts) : sa
--  jauge est une conscience, c'est la purification qui l'attend. Ni en
--  pension, ni en combat, ni annoncé au marché.
-- ════════════════════════════════════════════════════════════════════

-- ── 1 · la table des chemins ────────────────────────────────────────
--
--  SANS CLÉ ÉTRANGÈRE vers `espece` ni `objet` : les espèces arrivent
--  par le seed APRÈS les migrations sur une base neuve, et une ligne qui
--  vise une espèce absente ne peut simplement jamais servir.
create table if not exists evolution_possible (
  id              bigint generated always as identity primary key,
  de_espece       integer not null,
  vers_espece     integer not null,
  par             text    not null check (par in ('niveau', 'bonheur', 'objet', 'attaque', 'echange', 'special')),
  niveau          smallint,
  objet_id        integer,
  attaque         text,
  attaque_de_type text,
  moment          text check (moment is null or moment in ('jour', 'nuit'))
);
create unique index if not exists evolution_possible_unique
  on evolution_possible (de_espece, vers_espece, par, coalesce(niveau, 0), coalesce(objet_id, 0), coalesce(attaque, ''),
                         coalesce(moment, ''));
create index if not exists evolution_possible_de on evolution_possible (de_espece);
alter table evolution_possible enable row level security;
drop policy if exists "tout le monde lit les chemins" on evolution_possible;
create policy "tout le monde lit les chemins" on evolution_possible for select using (true);
grant select on evolution_possible to anon, authenticated;

--  LE FICHIER PEUT CHANGER : on repart d'une table vide à chaque
--  passage de cette migration, puis l'outil la remplit.
delete from evolution_possible;

--  ▼▼▼ LIGNES ÉCRITES PAR outils/evolutions-sql.py ▼▼▼
insert into evolution_possible
  (de_espece, vers_espece, par, niveau, objet_id, attaque, attaque_de_type, moment)
values
  (1, 2, 'niveau', 16, null, null, null, null),
  (2, 3, 'niveau', 32, null, null, null, null),
  (4, 5, 'niveau', 16, null, null, null, null),
  (5, 6, 'niveau', 36, null, null, null, null),
  (7, 8, 'niveau', 16, null, null, null, null),
  (8, 9, 'niveau', 36, null, null, null, null),
  (10, 11, 'niveau', 7, null, null, null, null),
  (11, 12, 'niveau', 10, null, null, null, null),
  (13, 14, 'niveau', 7, null, null, null, null),
  (14, 15, 'niveau', 10, null, null, null, null),
  (16, 17, 'niveau', 18, null, null, null, null),
  (17, 18, 'niveau', 36, null, null, null, null),
  (19, 20, 'niveau', 20, null, null, null, null),
  (19, 20, 'niveau', 20, null, null, null, 'nuit'),
  (19, 10092, 'niveau', 20, null, null, null, null),
  (19, 10092, 'niveau', 20, null, null, null, 'nuit'),
  (21, 22, 'niveau', 20, null, null, null, null),
  (23, 24, 'niveau', 22, null, null, null, null),
  (25, 26, 'objet', null, 990082, null, null, null),
  (25, 10100, 'objet', null, 990082, null, null, null),
  (27, 28, 'niveau', 22, null, null, null, null),
  (27, 10102, 'niveau', 22, null, null, null, null),
  (27, 28, 'objet', null, 990084, null, null, null),
  (27, 10102, 'objet', null, 990084, null, null, null),
  (29, 30, 'niveau', 16, null, null, null, null),
  (30, 31, 'objet', null, 990085, null, null, null),
  (32, 33, 'niveau', 16, null, null, null, null),
  (33, 34, 'objet', null, 990085, null, null, null),
  (35, 36, 'objet', null, 990085, null, null, null),
  (37, 38, 'objet', null, 990080, null, null, null),
  (37, 38, 'objet', null, 990084, null, null, null),
  (37, 10104, 'objet', null, 990080, null, null, null),
  (37, 10104, 'objet', null, 990084, null, null, null),
  (39, 40, 'objet', null, 990085, null, null, null),
  (41, 42, 'niveau', 22, null, null, null, null),
  (42, 169, 'bonheur', null, null, null, null, null),
  (43, 44, 'niveau', 21, null, null, null, null),
  (44, 45, 'objet', null, 990083, null, null, null),
  (44, 182, 'objet', null, 990086, null, null, null),
  (46, 47, 'niveau', 24, null, null, null, null),
  (48, 49, 'niveau', 31, null, null, null, null),
  (50, 51, 'niveau', 26, null, null, null, null),
  (50, 10106, 'niveau', 26, null, null, null, null),
  (52, 53, 'bonheur', null, null, null, null, null),
  (52, 10108, 'bonheur', null, null, null, null, null),
  (52, 53, 'niveau', 28, null, null, null, null),
  (52, 863, 'niveau', 28, null, null, null, null),
  (52, 10108, 'niveau', 28, null, null, null, null),
  (54, 55, 'niveau', 33, null, null, null, null),
  (56, 57, 'niveau', 28, null, null, null, null),
  (57, 979, 'special', null, null, null, null, null),
  (58, 59, 'objet', null, 990080, null, null, null),
  (58, 10230, 'objet', null, 990080, null, null, null),
  (60, 61, 'niveau', 25, null, null, null, null),
  (61, 186, 'echange', null, 990103, null, null, null),
  (61, 62, 'objet', null, 990081, null, null, null),
  (63, 64, 'niveau', 16, null, null, null, null),
  (64, 65, 'echange', null, null, null, null, null),
  (64, 65, 'objet', null, null, null, null, null),
  (66, 67, 'niveau', 28, null, null, null, null),
  (67, 68, 'echange', null, null, null, null, null),
  (67, 68, 'objet', null, null, null, null, null),
  (69, 70, 'niveau', 21, null, null, null, null),
  (70, 71, 'objet', null, 990083, null, null, null),
  (72, 73, 'niveau', 30, null, null, null, null),
  (74, 75, 'niveau', 25, null, null, null, null),
  (74, 10110, 'niveau', 25, null, null, null, null),
  (75, 76, 'echange', null, null, null, null, null),
  (75, 10111, 'echange', null, null, null, null, null),
  (75, 76, 'objet', null, null, null, null, null),
  (75, 10111, 'objet', null, null, null, null, null),
  (77, 78, 'niveau', 40, null, null, null, null),
  (77, 10163, 'niveau', 40, null, null, null, null),
  (79, 199, 'echange', null, 990103, null, null, null),
  (79, 10172, 'echange', null, 990103, null, null, null),
  (79, 80, 'niveau', 37, null, null, null, null),
  (79, 10165, 'niveau', 37, null, null, null, null),
  (79, 80, 'objet', null, null, null, null, null),
  (79, 199, 'objet', null, null, null, null, null),
  (79, 10165, 'objet', null, null, null, null, null),
  (79, 10172, 'objet', null, null, null, null, null),
  (81, 82, 'niveau', 30, null, null, null, null),
  (82, 462, 'objet', null, 990082, null, null, null),
  (83, 865, 'special', null, null, null, null, null),
  (84, 85, 'niveau', 31, null, null, null, null),
  (86, 87, 'niveau', 34, null, null, null, null),
  (88, 89, 'niveau', 38, null, null, null, null),
  (88, 10113, 'niveau', 38, null, null, null, null),
  (90, 91, 'objet', null, 990081, null, null, null),
  (92, 93, 'niveau', 25, null, null, null, null),
  (93, 94, 'echange', null, null, null, null, null),
  (93, 94, 'objet', null, null, null, null, null),
  (95, 208, 'echange', null, 990100, null, null, null),
  (95, 208, 'objet', null, 990100, null, null, null),
  (96, 97, 'niveau', 26, null, null, null, null),
  (98, 99, 'niveau', 28, null, null, null, null),
  (100, 101, 'niveau', 30, null, null, null, null),
  (100, 10232, 'niveau', 30, null, null, null, null),
  (100, 101, 'objet', null, 990083, null, null, null),
  (100, 10232, 'objet', null, 990083, null, null, null),
  (102, 103, 'objet', null, 990083, null, null, null),
  (102, 10114, 'objet', null, 990083, null, null, null),
  (104, 105, 'niveau', 28, null, null, null, null),
  (104, 105, 'niveau', 28, null, null, null, 'nuit'),
  (104, 10115, 'niveau', 28, null, null, null, null),
  (104, 10115, 'niveau', 28, null, null, null, 'nuit'),
  (108, 463, 'attaque', null, null, 'Roulade', null, null),
  (109, 110, 'niveau', 35, null, null, null, null),
  (109, 10167, 'niveau', 35, null, null, null, null),
  (111, 112, 'niveau', 42, null, null, null, null),
  (112, 464, 'echange', null, null, null, null, null),
  (112, 464, 'objet', null, null, null, null, null),
  (113, 242, 'bonheur', null, null, null, null, null),
  (114, 465, 'attaque', null, null, 'Pouvoir Antique', null, null),
  (116, 117, 'niveau', 32, null, null, null, null),
  (117, 230, 'echange', null, null, null, null, null),
  (118, 119, 'niveau', 33, null, null, null, null),
  (120, 121, 'objet', null, 990081, null, null, null),
  (122, 866, 'niveau', 42, null, null, null, null),
  (123, 212, 'echange', null, 990100, null, null, null),
  (123, 212, 'objet', null, 990100, null, null, null),
  (123, 900, 'objet', null, null, null, null, null),
  (125, 466, 'echange', null, null, null, null, null),
  (125, 466, 'objet', null, null, null, null, null),
  (126, 467, 'echange', null, null, null, null, null),
  (126, 467, 'objet', null, null, null, null, null),
  (129, 130, 'niveau', 20, null, null, null, null),
  (133, 196, 'bonheur', null, null, null, null, 'jour'),
  (133, 197, 'bonheur', null, null, null, null, 'nuit'),
  (133, 700, 'bonheur', null, null, null, 'Fée', null),
  (133, 134, 'objet', null, 990081, null, null, null),
  (133, 135, 'objet', null, 990082, null, null, null),
  (133, 136, 'objet', null, 990080, null, null, null),
  (133, 470, 'objet', null, 990083, null, null, null),
  (133, 471, 'objet', null, 990084, null, null, null),
  (137, 233, 'echange', null, null, null, null, null),
  (137, 233, 'objet', null, null, null, null, null),
  (138, 139, 'niveau', 40, null, null, null, null),
  (140, 141, 'niveau', 40, null, null, null, null),
  (147, 148, 'niveau', 30, null, null, null, null),
  (148, 149, 'niveau', 55, null, null, null, null),
  (152, 153, 'niveau', 16, null, null, null, null),
  (153, 154, 'niveau', 32, null, null, null, null),
  (155, 156, 'niveau', 14, null, null, null, null),
  (155, 156, 'niveau', 17, null, null, null, null),
  (156, 157, 'niveau', 36, null, null, null, null),
  (156, 10233, 'niveau', 36, null, null, null, null),
  (158, 159, 'niveau', 18, null, null, null, null),
  (159, 160, 'niveau', 30, null, null, null, null),
  (161, 162, 'niveau', 15, null, null, null, null),
  (163, 164, 'niveau', 20, null, null, null, null),
  (165, 166, 'niveau', 18, null, null, null, null),
  (167, 168, 'niveau', 22, null, null, null, null),
  (170, 171, 'niveau', 27, null, null, null, null),
  (172, 25, 'bonheur', null, null, null, null, null),
  (173, 35, 'bonheur', null, null, null, null, null),
  (174, 39, 'bonheur', null, null, null, null, null),
  (175, 176, 'bonheur', null, null, null, null, null),
  (176, 468, 'objet', null, 990087, null, null, null),
  (177, 178, 'niveau', 25, null, null, null, null),
  (179, 180, 'niveau', 15, null, null, null, null),
  (180, 181, 'niveau', 30, null, null, null, null),
  (183, 184, 'niveau', 18, null, null, null, null),
  (187, 188, 'niveau', 18, null, null, null, null),
  (188, 189, 'niveau', 27, null, null, null, null),
  (190, 424, 'attaque', null, null, 'Coup Double', null, null),
  (191, 192, 'objet', null, 990086, null, null, null),
  (193, 469, 'attaque', null, null, 'Pouvoir Antique', null, null),
  (194, 195, 'niveau', 20, null, null, null, null),
  (194, 980, 'niveau', 20, null, null, null, null),
  (198, 430, 'objet', null, 990088, null, null, null),
  (200, 429, 'objet', null, 990088, null, null, null),
  (203, 981, 'attaque', null, null, 'Double Laser', null, null),
  (204, 205, 'niveau', 31, null, null, null, null),
  (206, 982, 'attaque', null, null, 'Hyperceuse', null, null),
  (207, 472, 'objet', null, null, null, null, null),
  (209, 210, 'niveau', 23, null, null, null, null),
  (211, 904, 'attaque', null, null, 'Multitoxik', null, null),
  (215, 461, 'objet', null, null, null, null, null),
  (215, 903, 'objet', null, null, null, null, null),
  (216, 217, 'niveau', 30, null, null, null, null),
  (217, 901, 'objet', null, null, null, null, null),
  (218, 219, 'niveau', 38, null, null, null, null),
  (220, 221, 'niveau', 33, null, null, null, null),
  (221, 473, 'attaque', null, null, 'Pouvoir Antique', null, null),
  (222, 864, 'niveau', 38, null, null, null, null),
  (223, 224, 'niveau', 25, null, null, null, null),
  (228, 229, 'niveau', 24, null, null, null, null),
  (231, 232, 'niveau', 25, null, null, null, null),
  (233, 474, 'echange', null, null, null, null, null),
  (233, 474, 'objet', null, null, null, null, null),
  (234, 899, 'special', null, null, null, null, null),
  (236, 106, 'special', null, null, null, null, null),
  (236, 107, 'special', null, null, null, null, null),
  (236, 237, 'special', null, null, null, null, null),
  (238, 124, 'niveau', 30, null, null, null, null),
  (239, 125, 'niveau', 30, null, null, null, null),
  (240, 126, 'niveau', 30, null, null, null, null),
  (246, 247, 'niveau', 30, null, null, null, null),
  (247, 248, 'niveau', 55, null, null, null, null),
  (252, 253, 'niveau', 16, null, null, null, null),
  (253, 254, 'niveau', 36, null, null, null, null),
  (255, 256, 'niveau', 16, null, null, null, null),
  (256, 257, 'niveau', 36, null, null, null, null),
  (258, 259, 'niveau', 16, null, null, null, null),
  (259, 260, 'niveau', 36, null, null, null, null),
  (261, 262, 'niveau', 18, null, null, null, null),
  (263, 264, 'niveau', 20, null, null, null, null),
  (263, 10175, 'niveau', 20, null, null, null, null),
  (264, 862, 'niveau', 35, null, null, null, 'nuit'),
  (265, 266, 'niveau', 7, null, null, null, null),
  (265, 268, 'niveau', 7, null, null, null, null),
  (266, 267, 'niveau', 10, null, null, null, null),
  (268, 269, 'niveau', 10, null, null, null, null),
  (270, 271, 'niveau', 14, null, null, null, null),
  (271, 272, 'objet', null, 990081, null, null, null),
  (273, 274, 'niveau', 14, null, null, null, null),
  (274, 275, 'objet', null, 990083, null, null, null),
  (276, 277, 'niveau', 22, null, null, null, null),
  (278, 279, 'niveau', 25, null, null, null, null),
  (280, 281, 'niveau', 20, null, null, null, null),
  (281, 282, 'niveau', 30, null, null, null, null),
  (281, 475, 'special', null, null, null, null, null),
  (283, 284, 'niveau', 22, null, null, null, null),
  (285, 286, 'niveau', 23, null, null, null, null),
  (287, 288, 'niveau', 18, null, null, null, null),
  (288, 289, 'niveau', 36, null, null, null, null),
  (290, 291, 'niveau', 20, null, null, null, null),
  (290, 292, 'special', null, null, null, null, null),
  (293, 294, 'niveau', 20, null, null, null, null),
  (294, 295, 'niveau', 40, null, null, null, null),
  (296, 297, 'niveau', 24, null, null, null, null),
  (298, 183, 'bonheur', null, null, null, null, null),
  (299, 476, 'objet', null, 990082, null, null, null),
  (300, 301, 'objet', null, 990085, null, null, null),
  (304, 305, 'niveau', 32, null, null, null, null),
  (305, 306, 'niveau', 42, null, null, null, null),
  (307, 308, 'niveau', 37, null, null, null, null),
  (309, 310, 'niveau', 26, null, null, null, null),
  (315, 407, 'objet', null, 990087, null, null, null),
  (316, 317, 'niveau', 26, null, null, null, null),
  (318, 319, 'niveau', 30, null, null, null, null),
  (320, 321, 'niveau', 40, null, null, null, null),
  (322, 323, 'niveau', 33, null, null, null, null),
  (325, 326, 'niveau', 32, null, null, null, null),
  (328, 329, 'niveau', 35, null, null, null, null),
  (329, 330, 'niveau', 45, null, null, null, null),
  (331, 332, 'niveau', 32, null, null, null, null),
  (333, 334, 'niveau', 35, null, null, null, null),
  (339, 340, 'niveau', 30, null, null, null, null),
  (341, 342, 'niveau', 30, null, null, null, null),
  (343, 344, 'niveau', 36, null, null, null, null),
  (345, 346, 'niveau', 40, null, null, null, null),
  (347, 348, 'niveau', 40, null, null, null, null),
  (349, 350, 'echange', null, 990101, null, null, null),
  (349, 350, 'echange', null, null, null, null, null),
  (353, 354, 'niveau', 37, null, null, null, null),
  (355, 356, 'niveau', 37, null, null, null, null),
  (356, 477, 'echange', null, null, null, null, null),
  (356, 477, 'objet', null, null, null, null, null),
  (360, 202, 'niveau', 15, null, null, null, null),
  (361, 362, 'niveau', 42, null, null, null, null),
  (361, 478, 'special', null, null, null, null, null),
  (363, 364, 'niveau', 32, null, null, null, null),
  (364, 365, 'niveau', 44, null, null, null, null),
  (366, 367, 'objet', 40, 990101, null, null, null),
  (371, 372, 'niveau', 30, null, null, null, null),
  (372, 373, 'niveau', 50, null, null, null, null),
  (374, 375, 'niveau', 20, null, null, null, null),
  (375, 376, 'niveau', 45, null, null, null, null),
  (387, 388, 'niveau', 18, null, null, null, null),
  (388, 389, 'niveau', 32, null, null, null, null),
  (390, 391, 'niveau', 14, null, null, null, null),
  (391, 392, 'niveau', 36, null, null, null, null),
  (393, 394, 'niveau', 16, null, null, null, null),
  (394, 395, 'niveau', 36, null, null, null, null),
  (396, 397, 'niveau', 14, null, null, null, null),
  (397, 398, 'niveau', 34, null, null, null, null),
  (399, 400, 'niveau', 15, null, null, null, null),
  (401, 402, 'niveau', 10, null, null, null, null),
  (403, 404, 'niveau', 15, null, null, null, null),
  (404, 405, 'niveau', 30, null, null, null, null),
  (406, 315, 'bonheur', null, null, null, null, 'jour'),
  (408, 409, 'niveau', 30, null, null, null, null),
  (410, 411, 'niveau', 30, null, null, null, null),
  (412, 413, 'special', null, null, null, null, null),
  (412, 414, 'special', null, null, null, null, null),
  (415, 416, 'special', null, null, null, null, null),
  (418, 419, 'niveau', 26, null, null, null, null),
  (420, 421, 'niveau', 25, null, null, null, null),
  (422, 423, 'niveau', 30, null, null, null, null),
  (425, 426, 'niveau', 28, null, null, null, null),
  (427, 428, 'bonheur', null, null, null, null, null),
  (431, 432, 'niveau', 38, null, null, null, null),
  (433, 358, 'bonheur', null, null, null, null, 'nuit'),
  (434, 435, 'niveau', 34, null, null, null, null),
  (436, 437, 'niveau', 33, null, null, null, null),
  (438, 185, 'attaque', null, null, 'Copie', null, null),
  (439, 122, 'attaque', null, null, 'Copie', null, null),
  (439, 10168, 'attaque', null, null, 'Copie', null, null),
  (440, 113, 'objet', null, null, null, null, null),
  (443, 444, 'niveau', 24, null, null, null, null),
  (444, 445, 'niveau', 48, null, null, null, null),
  (446, 143, 'bonheur', null, null, null, null, null),
  (447, 448, 'bonheur', null, null, null, null, 'jour'),
  (449, 450, 'niveau', 34, null, null, null, null),
  (451, 452, 'niveau', 40, null, null, null, null),
  (453, 454, 'niveau', 37, null, null, null, null),
  (456, 457, 'niveau', 31, null, null, null, null),
  (458, 226, 'special', null, null, null, null, null),
  (459, 460, 'niveau', 40, null, null, null, null),
  (495, 496, 'niveau', 17, null, null, null, null),
  (496, 497, 'niveau', 36, null, null, null, null),
  (498, 499, 'niveau', 17, null, null, null, null),
  (499, 500, 'niveau', 36, null, null, null, null),
  (501, 502, 'niveau', 17, null, null, null, null),
  (502, 503, 'niveau', 36, null, null, null, null),
  (502, 10236, 'niveau', 36, null, null, null, null),
  (504, 505, 'niveau', 20, null, null, null, null),
  (506, 507, 'niveau', 16, null, null, null, null),
  (507, 508, 'niveau', 32, null, null, null, null),
  (509, 510, 'niveau', 20, null, null, null, null),
  (511, 512, 'objet', null, 990083, null, null, null),
  (513, 514, 'objet', null, 990080, null, null, null),
  (515, 516, 'objet', null, 990081, null, null, null),
  (517, 518, 'objet', null, 990085, null, null, null),
  (519, 520, 'niveau', 21, null, null, null, null),
  (520, 521, 'niveau', 32, null, null, null, null),
  (522, 523, 'niveau', 27, null, null, null, null),
  (524, 525, 'niveau', 25, null, null, null, null),
  (525, 526, 'echange', null, null, null, null, null),
  (527, 528, 'bonheur', null, null, null, null, null),
  (529, 530, 'niveau', 31, null, null, null, null),
  (532, 533, 'niveau', 25, null, null, null, null),
  (533, 534, 'echange', null, null, null, null, null),
  (535, 536, 'niveau', 25, null, null, null, null),
  (536, 537, 'niveau', 36, null, null, null, null),
  (540, 541, 'niveau', 20, null, null, null, null),
  (541, 542, 'bonheur', null, null, null, null, null),
  (543, 544, 'niveau', 22, null, null, null, null),
  (544, 545, 'niveau', 30, null, null, null, null),
  (546, 547, 'objet', null, 990086, null, null, null),
  (548, 549, 'objet', null, 990086, null, null, null),
  (548, 10237, 'objet', null, 990086, null, null, null),
  (550, 902, 'special', null, null, null, null, null),
  (551, 552, 'niveau', 29, null, null, null, null),
  (552, 553, 'niveau', 40, null, null, null, null),
  (554, 555, 'niveau', 35, null, null, null, null),
  (554, 10177, 'niveau', 35, null, null, null, null),
  (554, 555, 'objet', null, 990084, null, null, null),
  (554, 10177, 'objet', null, 990084, null, null, null),
  (557, 558, 'niveau', 34, null, null, null, null),
  (559, 560, 'niveau', 39, null, null, null, null),
  (562, 563, 'niveau', 34, null, null, null, null),
  (562, 867, 'special', null, null, null, null, null),
  (564, 565, 'niveau', 37, null, null, null, null),
  (566, 567, 'niveau', 37, null, null, null, null),
  (568, 569, 'niveau', 36, null, null, null, null),
  (570, 571, 'niveau', 30, null, null, null, null),
  (570, 10239, 'niveau', 30, null, null, null, null),
  (572, 573, 'objet', null, 990087, null, null, null),
  (574, 575, 'niveau', 32, null, null, null, null),
  (575, 576, 'niveau', 41, null, null, null, null),
  (577, 578, 'niveau', 32, null, null, null, null),
  (578, 579, 'niveau', 41, null, null, null, null),
  (580, 581, 'niveau', 35, null, null, null, null),
  (582, 583, 'niveau', 35, null, null, null, null),
  (583, 584, 'niveau', 47, null, null, null, null),
  (585, 586, 'niveau', 34, null, null, null, null),
  (588, 589, 'niveau', 25, null, null, null, null),
  (590, 591, 'niveau', 39, null, null, null, null),
  (592, 593, 'niveau', 40, null, null, null, null),
  (595, 596, 'niveau', 36, null, null, null, null),
  (597, 598, 'niveau', 40, null, null, null, null),
  (599, 600, 'niveau', 38, null, null, null, null),
  (600, 601, 'niveau', 49, null, null, null, null),
  (602, 603, 'objet', null, 990082, null, null, null),
  (603, 604, 'objet', null, 990082, null, null, null),
  (605, 606, 'niveau', 42, null, null, null, null),
  (607, 608, 'niveau', 41, null, null, null, null),
  (608, 609, 'objet', null, 990088, null, null, null),
  (610, 611, 'niveau', 38, null, null, null, null),
  (611, 612, 'niveau', 48, null, null, null, null),
  (613, 614, 'niveau', 37, null, null, null, null),
  (616, 617, 'niveau', 25, null, null, null, null),
  (619, 620, 'niveau', 50, null, null, null, null),
  (622, 623, 'niveau', 40, null, null, null, null),
  (624, 625, 'niveau', 52, null, null, null, null),
  (625, 983, 'special', null, null, null, null, null),
  (627, 628, 'niveau', 54, null, null, null, null),
  (627, 10240, 'niveau', 54, null, null, null, null),
  (629, 630, 'niveau', 54, null, null, null, null),
  (633, 634, 'niveau', 50, null, null, null, null),
  (634, 635, 'niveau', 64, null, null, null, null),
  (636, 637, 'niveau', 59, null, null, null, null),
  (650, 651, 'niveau', 16, null, null, null, null),
  (651, 652, 'niveau', 36, null, null, null, null),
  (653, 654, 'niveau', 16, null, null, null, null),
  (654, 655, 'niveau', 36, null, null, null, null),
  (656, 657, 'niveau', 16, null, null, null, null),
  (657, 658, 'niveau', 36, null, null, null, null),
  (659, 660, 'niveau', 20, null, null, null, null),
  (661, 662, 'niveau', 17, null, null, null, null),
  (662, 663, 'niveau', 35, null, null, null, null),
  (664, 665, 'niveau', 9, null, null, null, null),
  (665, 666, 'niveau', 12, null, null, null, null),
  (667, 668, 'niveau', 35, null, null, null, null),
  (669, 670, 'niveau', 19, null, null, null, null),
  (670, 671, 'objet', null, 990087, null, null, null),
  (672, 673, 'niveau', 32, null, null, null, null),
  (674, 675, 'special', null, null, null, null, null),
  (677, 678, 'special', null, null, null, null, null),
  (679, 680, 'niveau', 35, null, null, null, null),
  (680, 681, 'objet', null, 990088, null, null, null),
  (682, 683, 'echange', null, null, null, null, null),
  (684, 685, 'echange', null, null, null, null, null),
  (686, 687, 'niveau', 30, null, null, null, null),
  (688, 689, 'niveau', 39, null, null, null, null),
  (690, 691, 'niveau', 48, null, null, null, null),
  (692, 693, 'niveau', 37, null, null, null, null),
  (694, 695, 'objet', null, 990086, null, null, null),
  (696, 697, 'niveau', 39, null, null, null, 'jour'),
  (698, 699, 'niveau', 39, null, null, null, 'nuit'),
  (704, 705, 'niveau', 40, null, null, null, null),
  (704, 10241, 'niveau', 40, null, null, null, null),
  (705, 706, 'special', null, null, null, null, null),
  (705, 10242, 'special', null, null, null, null, null),
  (708, 709, 'echange', null, null, null, null, null),
  (710, 711, 'echange', null, null, null, null, null),
  (712, 713, 'niveau', 37, null, null, null, null),
  (712, 10243, 'niveau', 37, null, null, null, null),
  (714, 715, 'niveau', 48, null, null, null, null),
  (722, 723, 'niveau', 17, null, null, null, null),
  (723, 724, 'niveau', 34, null, null, null, null),
  (723, 724, 'niveau', 36, null, null, null, null),
  (723, 10244, 'niveau', 34, null, null, null, null),
  (723, 10244, 'niveau', 36, null, null, null, null),
  (725, 726, 'niveau', 17, null, null, null, null),
  (726, 727, 'niveau', 34, null, null, null, null),
  (728, 729, 'niveau', 17, null, null, null, null),
  (729, 730, 'niveau', 34, null, null, null, null),
  (731, 732, 'niveau', 14, null, null, null, null),
  (732, 733, 'niveau', 28, null, null, null, null),
  (734, 735, 'niveau', 20, null, null, null, 'jour'),
  (736, 737, 'niveau', 20, null, null, null, null),
  (737, 738, 'objet', null, 990082, null, null, null),
  (739, 740, 'objet', null, 990084, null, null, null),
  (742, 743, 'niveau', 25, null, null, null, null),
  (744, 745, 'niveau', 25, null, null, null, 'jour'),
  (744, 745, 'niveau', 25, null, null, null, 'nuit'),
  (744, 10126, 'niveau', 25, null, null, null, 'jour'),
  (744, 10126, 'niveau', 25, null, null, null, 'nuit'),
  (744, 10152, 'niveau', 25, null, null, null, 'jour'),
  (744, 10152, 'niveau', 25, null, null, null, 'nuit'),
  (747, 748, 'niveau', 38, null, null, null, null),
  (749, 750, 'niveau', 30, null, null, null, null),
  (751, 752, 'niveau', 22, null, null, null, null),
  (753, 754, 'niveau', 34, null, null, null, 'jour'),
  (755, 756, 'niveau', 24, null, null, null, null),
  (757, 758, 'special', null, null, null, null, null),
  (759, 760, 'niveau', 27, null, null, null, null),
  (761, 762, 'niveau', 18, null, null, null, null),
  (762, 763, 'attaque', null, null, 'Écrasement', null, null),
  (767, 768, 'niveau', 30, null, null, null, null),
  (769, 770, 'niveau', 42, null, null, null, null),
  (782, 783, 'niveau', 35, null, null, null, null),
  (783, 784, 'niveau', 45, null, null, null, null),
  (810, 811, 'niveau', 16, null, null, null, null),
  (811, 812, 'niveau', 35, null, null, null, null),
  (813, 814, 'niveau', 16, null, null, null, null),
  (814, 815, 'niveau', 35, null, null, null, null),
  (816, 817, 'niveau', 16, null, null, null, null),
  (817, 818, 'niveau', 35, null, null, null, null),
  (819, 820, 'niveau', 24, null, null, null, null),
  (821, 822, 'niveau', 18, null, null, null, null),
  (822, 823, 'niveau', 38, null, null, null, null),
  (824, 825, 'niveau', 10, null, null, null, null),
  (825, 826, 'niveau', 30, null, null, null, null),
  (827, 828, 'niveau', 18, null, null, null, null),
  (829, 830, 'niveau', 20, null, null, null, null),
  (831, 832, 'niveau', 24, null, null, null, null),
  (833, 834, 'niveau', 22, null, null, null, null),
  (835, 836, 'niveau', 25, null, null, null, null),
  (837, 838, 'niveau', 18, null, null, null, null),
  (838, 839, 'niveau', 34, null, null, null, null),
  (840, 841, 'objet', null, null, null, null, null),
  (840, 842, 'objet', null, null, null, null, null),
  (840, 1011, 'objet', null, null, null, null, null),
  (843, 844, 'niveau', 36, null, null, null, null),
  (846, 847, 'niveau', 26, null, null, null, null),
  (848, 849, 'special', null, null, null, null, null),
  (850, 851, 'niveau', 28, null, null, null, null),
  (852, 853, 'attaque', null, null, 'Provoc', null, null),
  (854, 855, 'objet', null, null, null, null, null),
  (854, 855, 'objet', null, null, null, null, null),
  (856, 857, 'niveau', 32, null, null, null, null),
  (857, 858, 'niveau', 42, null, null, null, null),
  (859, 860, 'niveau', 32, null, null, null, null),
  (860, 861, 'niveau', 42, null, null, null, null),
  (868, 869, 'objet', null, 990102, null, null, null),
  (872, 873, 'bonheur', null, null, null, null, 'nuit'),
  (878, 879, 'niveau', 34, null, null, null, null),
  (884, 1018, 'objet', null, null, null, null, null),
  (885, 886, 'niveau', 50, null, null, null, null),
  (886, 887, 'niveau', 60, null, null, null, null),
  (906, 907, 'niveau', 16, null, null, null, null),
  (907, 908, 'niveau', 36, null, null, null, null),
  (909, 910, 'niveau', 16, null, null, null, null),
  (910, 911, 'niveau', 36, null, null, null, null),
  (912, 913, 'niveau', 16, null, null, null, null),
  (913, 914, 'niveau', 36, null, null, null, null),
  (915, 916, 'special', null, null, null, null, null),
  (917, 918, 'niveau', 15, null, null, null, null),
  (919, 920, 'niveau', 24, null, null, null, null),
  (921, 922, 'niveau', 18, null, null, null, null),
  (922, 923, 'special', null, null, null, null, null),
  (924, 925, 'special', null, null, null, null, null),
  (926, 927, 'niveau', 26, null, null, null, null),
  (928, 929, 'niveau', 25, null, null, null, null),
  (929, 930, 'niveau', 35, null, null, null, null),
  (932, 933, 'niveau', 24, null, null, null, null),
  (933, 934, 'niveau', 38, null, null, null, null),
  (935, 936, 'objet', null, null, null, null, null),
  (935, 937, 'objet', null, null, null, null, null),
  (938, 939, 'objet', null, 990082, null, null, null),
  (940, 941, 'niveau', 25, null, null, null, null),
  (942, 943, 'niveau', 30, null, null, null, null),
  (944, 945, 'niveau', 28, null, null, null, null),
  (946, 947, 'special', null, null, null, null, null),
  (948, 949, 'niveau', 30, null, null, null, null),
  (951, 952, 'objet', null, 990080, null, null, null),
  (953, 954, 'special', null, null, null, null, null),
  (955, 956, 'niveau', 35, null, null, null, null),
  (957, 958, 'niveau', 24, null, null, null, null),
  (958, 959, 'niveau', 38, null, null, null, null),
  (960, 961, 'niveau', 26, null, null, null, null),
  (963, 964, 'special', null, null, null, null, null),
  (965, 966, 'niveau', 40, null, null, null, null),
  (969, 970, 'niveau', 35, null, null, null, null),
  (971, 972, 'niveau', 30, null, null, null, 'nuit'),
  (974, 975, 'objet', null, 990084, null, null, null),
  (996, 997, 'niveau', 35, null, null, null, null),
  (997, 998, 'niveau', 54, null, null, null, null),
  (999, 1000, 'special', null, null, null, null, null),
  (1011, 1019, 'attaque', null, null, 'Cri Draconique', null, null),
  (1012, 1013, 'objet', null, null, null, null, null),
  (1012, 1013, 'objet', null, null, null, null, null)
on conflict do nothing;
--  ▲▲▲ FIN DES LIGNES ÉCRITES ▲▲▲

-- ── 2 · se souvenir du niveau ───────────────────────────────────────
alter table pokemon add column if not exists bonheur_au_niveau smallint;
alter table pokemon_capacite add column if not exists apprise_au_niveau smallint;

comment on column pokemon.bonheur_au_niveau is
  'Le niveau du Pokémon quand sa jauge de bonheur a atteint cinq étoiles. '
  'Une évolution par bonheur demande un niveau de plus (0189).';
comment on column pokemon_capacite.apprise_au_niveau is
  'Le niveau du Pokémon quand cette attaque est entrée dans sa case. '
  'Une évolution par attaque demande un niveau de plus (0189).';

update pokemon set bonheur_au_niveau = niveau
 where etoiles >= 5 and not obscur and bonheur_au_niveau is null;
update pokemon_capacite c set apprise_au_niveau = k.niveau
  from pokemon k where k.id = c.pokemon_id and c.apprise_au_niveau is null;

create or replace function pokemon_retenir_le_bonheur() returns trigger as $$
begin
  if new.obscur or new.etoiles < 5 then
    new.bonheur_au_niveau := null;
  elsif new.bonheur_au_niveau is null then
    new.bonheur_au_niveau := new.niveau;
  end if;
  return new;
end $$ language plpgsql;

drop trigger if exists pokemon_retenir_le_bonheur on pokemon;
create trigger pokemon_retenir_le_bonheur
  before insert or update of etoiles, obscur on pokemon
  for each row execute function pokemon_retenir_le_bonheur();

create or replace function capacite_retenir_le_niveau() returns trigger as $$
begin
  if tg_op = 'INSERT' or new.capacite_id is distinct from old.capacite_id then
    new.apprise_au_niveau := (select niveau from pokemon where id = new.pokemon_id);
  end if;
  return new;
end $$ language plpgsql;

drop trigger if exists capacite_retenir_le_niveau on pokemon_capacite;
create trigger capacite_retenir_le_niveau
  before insert or update of capacite_id on pokemon_capacite
  for each row execute function capacite_retenir_le_niveau();

-- ── 3 · ce qui manque, chemin par chemin ────────────────────────────
--
--  `null` : le chemin est ouvert. Sinon, un code que le carnet met en
--  phrase. L'ordre des tests est celui que le joueur peut régler.
create or replace function sans_accent(t text) returns text as $$
  select translate(lower(coalesce(t, '')), 'éèêëàâäîïôöûüùç', 'eeeeaaaiioouuuc')
$$ language sql immutable;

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

  if v_ch.par = 'niveau' and v_pk.niveau < coalesce(v_ch.niveau, 101) then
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
  if v_ch.moment = 'nuit' and not (v_h >= 20 or v_h < 6) then return 'NUIT'; end if;
  if v_ch.moment = 'jour' and (v_h >= 20 or v_h < 6) then return 'JOUR'; end if;
  return null;
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

--  Ce qui empêche le Pokémon lui-même, quel que soit le chemin.
create or replace function evolution_empeche(p_pokemon uuid) returns text as $$
  select case
    when k.obscur then 'OBSCUR'
    when exists (select 1 from pension where pokemon_id = k.id and recupere_le is null) then 'EN_PENSION'
    when exists (select 1 from combat c where c.etat = 'ouvert' and k.id in (
                   c.pokemon_id, c.adverse_pokemon_id, c.pokemon2_id, c.adverse_pokemon2_id))
      then 'EN_COMBAT'
    when exists (select 1 from marche_annonce m where m.pokemon_id = k.id and m.etat = 'ouverte')
      then 'AU_MARCHE'
  end
  from pokemon k where k.id = p_pokemon
$$ language sql stable security definer set search_path = public, pg_temp;

--  Les chemins d'UN Pokémon, prêts ou pas, avec ce qui manque.
--  p = { "pokemonId": "…" }
create or replace function evolutions_du_pokemon(p jsonb) returns jsonb as $$
declare
  v_pk pokemon%rowtype;
begin
  select * into v_pk from pokemon
   where id = nullif(p->>'pokemonId', '')::uuid and joueur_id in (select mes_joueurs());
  if not found then raise exception 'POKEMON_PAS_A_MOI'; end if;
  return jsonb_build_object(
    'empeche', evolution_empeche(v_pk.id),
    'chemins', coalesce((
      select jsonb_agg(jsonb_build_object(
               'chemin', e.id, 'vers', e.vers_espece, 'nom', s.nom_fr, 'par', e.par,
               'niveau', e.niveau, 'objetId', e.objet_id, 'objet', o.nom,
               'attaque', e.attaque, 'attaqueDeType', e.attaque_de_type, 'moment', e.moment,
               'manque', evolution_manque(v_pk.id, e.id)) order by e.vers_espece, e.id)
        from evolution_possible e
        left join espece s on s.id = e.vers_espece
        left join objet o on o.id = e.objet_id
       where e.de_espece = v_pk.espece_id and s.id is not null), '[]'::jsonb));
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

--  Les Pokémon d'un personnage qui peuvent évoluer TOUT DE SUITE, pour
--  le Dashboard. p = { "forumUserId": 4 } ; sans lui, le personnage de
--  la session.
--
--  SANS LES PIERRES : « les pokémons que l'on peut évoluer par pierre,
--  ça affiche dans le sac, quand on veut l'utiliser » — 3 décembre. Le
--  Dashboard annonce le niveau, le bonheur et l'attaque ; le sac garde
--  les pierres.
create or replace function mes_evolutions_pretes(p jsonb default '{}'::jsonb) returns jsonb as $$
declare
  v_moi uuid;
begin
  select id into v_moi from joueur
   where id in (select mes_joueurs())
     and forum_user_id = nullif(p->>'forumUserId', '')::integer;
  v_moi := coalesce(v_moi, joueur_courant());
  if v_moi is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('pokemonId', x.pokemon_id, 'formes', x.formes))
      from (
        select k.id as pokemon_id,
               jsonb_agg(distinct jsonb_build_object('vers', e.vers_espece, 'nom', s.nom_fr,
                                                     'par', e.par)) as formes
          from pokemon k
          join evolution_possible e on e.de_espece = k.espece_id
          join espece s on s.id = e.vers_espece
         where k.joueur_id = v_moi
           and e.par in ('niveau', 'bonheur', 'attaque')
           and evolution_empeche(k.id) is null
           and evolution_manque(k.id, e.id) is null
         group by k.id
      ) x), '[]'::jsonb);
end $$ language plpgsql stable security definer set search_path = public, pg_temp;

-- ── 4 · faire évoluer ───────────────────────────────────────────────
--
--  LES REFUS SONT DES VALEURS DE RETOUR, comme `donner_un_super_bonbon`
--  (0178) : le carnet les met en phrase.
--
--  `evolution_faite.message_id` devient facultatif : une évolution du
--  carnet ne vient d'aucun message. L'unicité reste pour celles qui en
--  ont un.
alter table evolution_faite alter column message_id drop not null;

--  p = { "pokemonId": "…", "versEspeceId": 26 }
create or replace function faire_evoluer(p jsonb) returns jsonb as $$
declare
  v_pk     pokemon%rowtype;
  v_vers   integer := nullif(p->>'versEspeceId', '')::integer;
  v_ch     evolution_possible%rowtype;
  v_manque text;
  v_un     text;
  v_nom    text;
begin
  select * into v_pk from pokemon
   where id = nullif(p->>'pokemonId', '')::uuid and joueur_id in (select mes_joueurs())
   for update;
  if not found then raise exception 'POKEMON_PAS_A_MOI'; end if;

  v_manque := evolution_empeche(v_pk.id);
  if v_manque is not null then
    return jsonb_build_object('evolue', false, 'raison', v_manque);
  end if;

  --  UN CHEMIN OUVERT SUFFIT. Raichu s'atteint par la Pierre Foudre, et
  --  une espèce peut avoir deux chemins vers la même forme ; on garde la
  --  première raison du premier pour le cas où aucun ne s'ouvre.
  for v_ch in select * from evolution_possible
               where de_espece = v_pk.espece_id and vers_espece = v_vers
               order by case par when 'niveau' then 1 when 'bonheur' then 2
                                 when 'attaque' then 3 when 'objet' then 4 else 5 end, id loop
    v_un := evolution_manque(v_pk.id, v_ch.id);
    if v_un is null then
      v_manque := null;
      exit;
    end if;
    v_manque := coalesce(v_manque, v_un);
  end loop;
  if v_ch.id is null then
    return jsonb_build_object('evolue', false, 'raison', 'PAS_CE_CHEMIN');
  end if;
  if v_manque is not null then
    return jsonb_build_object('evolue', false, 'raison', v_manque);
  end if;

  if v_ch.par = 'objet' then
    update sac set quantite = quantite - 1
     where joueur_id = v_pk.joueur_id and objet_id = v_ch.objet_id and quantite > 0;
    delete from sac where joueur_id = v_pk.joueur_id and objet_id = v_ch.objet_id and quantite = 0;
  end if;

  insert into evolution_faite (pokemon_id, joueur_id, message_id, sujet_id, de_espece, vers_espece, objet_id)
  values (v_pk.id, v_pk.joueur_id, null, null, v_pk.espece_id, v_vers,
          case when v_ch.par = 'objet' then v_ch.objet_id end);

  --  L'ESPÈCE CHANGE, ET RIEN D'AUTRE — la règle de la 0063 : niveau,
  --  XP, surnom, attaques, place, étoiles et talent restent.
  update pokemon set espece_id = v_vers where id = v_pk.id;

  insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
  values (v_pk.joueur_id, v_vers, now(), now())
     on conflict (joueur_id, espece_id)
     do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                   attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);

  select nom_fr into v_nom from espece where id = v_vers;
  return jsonb_build_object(
    'evolue', true, 'pokemonId', v_pk.id, 'deEspece', v_pk.espece_id, 'versEspece', v_vers,
    'nom', v_nom, 'par', v_ch.par, 'surnom', v_pk.surnom);
end $$ language plpgsql security definer set search_path = public, pg_temp;

-- ── 5 · le vrai échange ─────────────────────────────────────────────
--
--  UN DÉCLENCHEUR SUR LE CHANGEMENT DE DRESSEUR : le marché est le seul
--  à changer `pokemon.joueur_id` (0140, 0141), échange, vente ou don.
--  L'ancien dresseur est `old.joueur_id` : c'est son sac qui donne
--  l'objet tenu, comme dans les jeux où l'objet part avec le Pokémon.
--  Une seule évolution par passage : la première ouverte, par ordre
--  d'espèce d'arrivée.
create or replace function pokemon_evoluer_a_l_echange() returns trigger as $$
declare
  v_ch  evolution_possible%rowtype;
  v_ok  boolean := false;
begin
  if new.obscur then return null; end if;
  for v_ch in select * from evolution_possible
               where de_espece = new.espece_id and par = 'echange'
               order by (objet_id is null), vers_espece, id loop
    if v_ch.objet_id is null then
      v_ok := true;
    else
      update sac set quantite = quantite - 1
       where joueur_id = old.joueur_id and objet_id = v_ch.objet_id and quantite > 0;
      v_ok := found;
      if v_ok then
        delete from sac where joueur_id = old.joueur_id and objet_id = v_ch.objet_id and quantite = 0;
      end if;
    end if;
    exit when v_ok;
  end loop;
  if not v_ok or not exists (select 1 from espece where id = v_ch.vers_espece) then
    return null;
  end if;

  insert into evolution_faite (pokemon_id, joueur_id, message_id, sujet_id, de_espece, vers_espece, objet_id)
  values (new.id, new.joueur_id, null, null, new.espece_id, v_ch.vers_espece, v_ch.objet_id);
  update pokemon set espece_id = v_ch.vers_espece where id = new.id;
  insert into pokedex (joueur_id, espece_id, croise_le, attrape_le)
  values (new.joueur_id, v_ch.vers_espece, now(), now())
     on conflict (joueur_id, espece_id)
     do update set croise_le  = least(pokedex.croise_le, excluded.croise_le),
                   attrape_le = coalesce(pokedex.attrape_le, excluded.attrape_le);
  return null;
end $$ language plpgsql security definer set search_path = public, pg_temp;

drop trigger if exists pokemon_evoluer_a_l_echange on pokemon;
create trigger pokemon_evoluer_a_l_echange
  after update of joueur_id on pokemon
  for each row when (old.joueur_id is distinct from new.joueur_id)
  execute function pokemon_evoluer_a_l_echange();

-- ── 6 · qui a le droit ──────────────────────────────────────────────
revoke all on function sans_accent(text), evolution_manque(uuid, bigint), evolution_empeche(uuid),
  evolutions_du_pokemon(jsonb), mes_evolutions_pretes(jsonb), faire_evoluer(jsonb),
  pokemon_retenir_le_bonheur(), capacite_retenir_le_niveau(), pokemon_evoluer_a_l_echange()
  from public, anon;
revoke all on function evolution_manque(uuid, bigint), evolution_empeche(uuid) from authenticated;
grant execute on function sans_accent(text) to authenticated, service_role;
grant execute on function evolution_manque(uuid, bigint), evolution_empeche(uuid) to service_role;
grant execute on function evolutions_du_pokemon(jsonb), mes_evolutions_pretes(jsonb), faire_evoluer(jsonb)
  to authenticated, service_role;
