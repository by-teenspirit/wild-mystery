-- ════════════════════════════════════════════════════════════════════
--  0199 · Des objectifs de palier plus clairs
--
--  « " Croiser 4 espèces dans une même zone " préciser dans 1 seul
--  sujet ? » et « Gagner un combat / Aller au bout de un duel : je ne
--  suis pas sûre de cerner la différence » — 29 décembre 2026.
--
--  RIEN NE CHANGE DANS CE QUI EST COMPTÉ (0185) : seuls les titres
--  disent enfin ce que la base compte déjà.
--
--   · une même zone, c'est tous les sujets de cette zone ensemble ;
--   · gagner un combat, c'est contre un sauvage comme en duel ;
--   · terminer un duel, c'est contre un autre dresseur, gagné ou perdu.
--
--  Les titres sont aussi dans `data/arbre.json`, l'arbre des paliers et
--  l'annexe 08 : les quatre disent la même chose.
-- ════════════════════════════════════════════════════════════════════

update objectif_de_palier o
   set titre = v.titre
  from (values
    ('hardi-2-q3',   'Croiser 4 espèces différentes dans une même zone, en un ou plusieurs sujets'),
    ('hardi-3-q3',   'Croiser 15 espèces différentes dans une même zone, en un ou plusieurs sujets'),
    ('serieux-2-q2', 'Croiser 5 espèces différentes dans une même zone, en un ou plusieurs sujets'),
    ('serieux-3-q2', 'Croiser 20 espèces différentes dans une même zone, en un ou plusieurs sujets'),
    ('doux-2-q4',    'Croiser 4 espèces différentes dans une même zone, en un ou plusieurs sujets'),
    ('doux-3-q4',    'Croiser 15 espèces différentes dans une même zone, en un ou plusieurs sujets'),
    ('jovial-2-q4',  'Croiser 4 espèces différentes dans une même zone, en un ou plusieurs sujets'),
    ('jovial-3-q4',  'Croiser 15 espèces différentes dans une même zone, en un ou plusieurs sujets'),
    ('hardi-2-q4',   'Gagner un combat, contre un sauvage ou en duel'),
    ('hardi-3-q4',   'Gagner 4 combats, contre des sauvages ou en duel'),
    ('brave-2-q1',   'Gagner un combat, contre un sauvage ou en duel'),
    ('brave-3-q1',   'Gagner 6 combats, contre des sauvages ou en duel'),
    ('brave-2-q2',   'Terminer un duel contre un autre dresseur, gagné ou perdu'),
    ('brave-3-q2',   'Terminer 3 duels contre d''autres dresseurs, gagnés ou perdus')
  ) as v(clef, titre)
 where o.clef = v.clef;
