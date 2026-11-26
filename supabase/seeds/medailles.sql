--  DÉRIVÉ DE data/medailles.json — NE PAS MODIFIER À LA MAIN.
--  Régénérer avec :
--    python3 outils/medailles.py --sql > supabase/seeds/medailles.sql
--
--  `on conflict do update` et pas `insert` seul : ce fichier se
--  rejoue à chaque déploiement, et un texte corrigé doit
--  s'appliquer sans vider la table — `medaille_obtenue`
--  référence ces lignes.
--
--  `rang` est l'ordre du sujet t1012. C'est lui qui ordonne
--  l'annexe et le carnet : deux écrans qui listeraient les
--  médailles dans deux ordres différents se liraient comme deux
--  jeux.

insert into medaille (slug, nom, categorie, exigence, recompense, pokedollars, objets, mesure, seuil, rang)
values
  ('petit-collectionneur', 'Petit collectionneur', 'capture', 'Posséder 5 Pokémon', '100 Pokédollars', 100, '[]'::jsonb, 'pokemon_possedes', 5, 1),
  ('collectionneur-en-herbe', 'Collectionneur en herbe', 'capture', 'Posséder 10 Pokémon', '200 Pokédollars + 2 Poké Balls', 200, '[{"slug": "poke-ball", "quantite": 2}]'::jsonb, 'pokemon_possedes', 10, 2),
  ('dresseur-confirme', 'Dresseur confirmé', 'capture', 'Posséder 20 Pokémon', '300 Pokédollars + 2 Super Balls', 300, '[{"slug": "great-ball", "quantite": 2}]'::jsonb, 'pokemon_possedes', 20, 3),
  ('grand-collectionneur', 'Grand collectionneur', 'capture', 'Posséder 50 Pokémon', '500 Pokédollars + 3 Super Balls', 500, '[{"slug": "great-ball", "quantite": 3}]'::jsonb, 'pokemon_possedes', 50, 4),
  ('dresseur-aguerri', 'Dresseur aguerri', 'capture', 'Posséder 100 Pokémon', '750 Pokédollars + 2 Hyper Balls', 750, '[{"slug": "ultra-ball", "quantite": 2}]'::jsonb, 'pokemon_possedes', 100, 5),
  ('encyclopedie-vivante', 'Encyclopédie vivante', 'capture', 'Posséder 150 Pokémon', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'pokemon_possedes', 150, 6),
  ('maitre-collectionneur', 'Maître collectionneur', 'capture', 'Posséder 200 Pokémon', '1500 000 Pokédollars + 2 Master Ball', 1500000, '[{"slug": "master-ball", "quantite": 2}]'::jsonb, 'pokemon_possedes', 200, 7),
  ('famille-nombreuse', 'Famille nombreuse', 'capture', 'Avoir son équipe au complet', '200 Pokédollars + 2 Potions', 200, '[{"slug": "potion", "quantite": 2}]'::jsonb, 'equipe_complete', 1, 8),
  ('favoritisme', 'Favoritisme', 'capture', 'Avoir une équipe composée uniquement de Pokémon du même type (les doubles types sont acceptés)', '300 Pokédollars + 1 pierre d’évolution du type concerné', 300, '[{"slug": "bon-pierre-evolution", "quantite": 1}]'::jsonb, 'equipe_mono_type', 1, 9),
  ('la-diversite-fait-la-force', 'La diversité fait la force', 'capture', 'Avoir attrapé au moins un Pokémon de chaque type connu', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'types_attrapes', 18, 10),
  ('eleve', 'Élève', 'capture', 'Avoir attrapé 10 Pokémon de type Normal', '150 Pokédollars + 1 Pierre Ovale', 150, '[{"slug": "oval-stone", "quantite": 1}]'::jsonb, 'type_normal', 10, 11),
  ('karateka', 'Karatéka', 'capture', 'Avoir attrapé 10 Pokémon de type Combat', '150 Pokédollars + 1 Poing Chance', 150, '[{"slug": "poing-chance", "quantite": 1}]'::jsonb, 'type_combat', 10, 12),
  ('ornithologue', 'Ornithologue', 'capture', 'Avoir attrapé 10 Pokémon de type Vol', '150 Pokédollars + 1 Bec Pointu', 150, '[{"slug": "sharp-beak", "quantite": 1}]'::jsonb, 'type_vol', 10, 13),
  ('vaurienne', 'Vaurienne', 'capture', 'Avoir attrapé 10 Pokémon de type Poison', '150 Pokédollars + 1 Tissu Fauche', 150, '[{"slug": "spell-tag", "quantite": 1}]'::jsonb, 'type_poison', 10, 14),
  ('archeologue', 'Archéologue', 'capture', 'Avoir attrapé 10 Pokémon de type Sol', '150 Pokédollars + 1 Pierre Soleil', 150, '[{"slug": "sun-stone", "quantite": 1}]'::jsonb, 'type_sol', 10, 15),
  ('montagnard', 'Montagnard', 'capture', 'Avoir attrapé 10 Pokémon de type Roche', '150 Pokédollars + 1 Pierre Dure', 150, '[{"slug": "hard-stone", "quantite": 1}]'::jsonb, 'type_roche', 10, 16),
  ('scout', 'Scout', 'capture', 'Avoir attrapé 10 Pokémon de type Insecte', '150 Pokédollars + 1 Pierre Stase', 150, '[{"slug": "pierre-stase", "quantite": 1}]'::jsonb, 'type_insecte', 10, 17),
  ('mystimaniac', 'Mystimaniac', 'capture', 'Avoir attrapé 10 Pokémon de type Spectre', '150 Pokédollars + 1 Tissu Fauche', 150, '[{"slug": "spell-tag", "quantite": 1}]'::jsonb, 'type_spectre', 10, 18),
  ('controleur', 'Contrôleur', 'capture', 'Avoir attrapé 10 Pokémon de type Acier', '150 Pokédollars + 1 Peau Métal', 150, '[{"slug": "metal-coat", "quantite": 1}]'::jsonb, 'type_acier', 10, 19),
  ('saltimbanque', 'Saltimbanque', 'capture', 'Avoir attrapé 10 Pokémon de type Feu', '150 Pokédollars + 1 Pierre Feu', 150, '[{"slug": "fire-stone", "quantite": 1}]'::jsonb, 'type_feu', 10, 20),
  ('nageur', 'Nageur', 'capture', 'Avoir attrapé 10 Pokémon de type Eau', '150 Pokédollars + 1 Pierre Eau', 150, '[{"slug": "water-stone", "quantite": 1}]'::jsonb, 'type_eau', 10, 21),
  ('jardinier', 'Jardinier', 'capture', 'Avoir attrapé 10 Pokémon de type Plante', '150 Pokédollars + 1 Pierre Plante', 150, '[{"slug": "leaf-stone", "quantite": 1}]'::jsonb, 'type_plante', 10, 22),
  ('rockeur', 'Rockeur', 'capture', 'Avoir attrapé 10 Pokémon de type Électrik', '150 Pokédollars + 1 Pierre Foudre', 150, '[{"slug": "thunder-stone", "quantite": 1}]'::jsonb, 'type_electrik', 10, 23),
  ('kinesiste', 'Kinésiste', 'capture', 'Avoir attrapé 10 Pokémon de type Psy', '150 Pokédollars + 1 Pierre Éclat', 150, '[{"slug": "shiny-stone", "quantite": 1}]'::jsonb, 'type_psy', 10, 24),
  ('dracologue', 'Dracologue', 'capture', 'Avoir attrapé 10 Pokémon de type Dragon', '150 Pokédollars + 1 Écaille Draco', 150, '[{"slug": "dragon-scale", "quantite": 1}]'::jsonb, 'type_dragon', 10, 25),
  ('fillette', 'Fillette', 'capture', 'Avoir attrapé 10 Pokémon de type Fée', '150 Pokédollars + 1 Pierre Lune', 150, '[{"slug": "moon-stone", "quantite": 1}]'::jsonb, 'type_fee', 10, 26),
  ('premiers-pas', 'Premiers pas', 'progression', 'Posséder 3 Pokémon de niveau 15 ou plus', '150 Pokédollars + 2 Potions', 150, '[{"slug": "potion", "quantite": 2}]'::jsonb, 'pokemon_niveau_15', 3, 27),
  ('ca-va-chauffer', 'Ça va chauffer', 'progression', 'Posséder 3 Pokémon de niveau 20 ou plus', '200 Pokédollars + 2 Super Potions', 200, '[{"slug": "super-potion", "quantite": 2}]'::jsonb, 'pokemon_niveau_20', 3, 28),
  ('dresseur-experimente', 'Dresseur expérimenté', 'progression', 'Posséder 3 Pokémon de niveau 30 ou plus', '300 Pokédollars + 1 Super Bonbon', 300, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'pokemon_niveau_30', 3, 29),
  ('la-force-tranquille', 'La force tranquille', 'progression', 'Posséder 3 Pokémon de niveau 40 ou plus', '400 Pokédollars + 2 Hyper Potions', 400, '[{"slug": "hyper-potion", "quantite": 2}]'::jsonb, 'pokemon_niveau_40', 3, 30),
  ('au-sommet', 'Au sommet', 'progression', 'Posséder 3 Pokémon de niveau 50 ou plus', '500 Pokédollars + 2 Super Bonbons', 500, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'pokemon_niveau_50', 3, 31),
  ('equipe-de-choc', 'Équipe de choc', 'progression', 'Posséder 6 Pokémon de niveau 40 ou plus', '750 Pokédollars + 2 Supers Bonbons', 750, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'pokemon_niveau_40', 6, 32),
  ('ascension-fulgurante', 'Ascension fulgurante', 'progression', 'Avoir fait gagner plus de 10 niveaux à un seul et même Pokémon', '500 Pokédollars + 1 Super Bonbon', 500, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, null, null, 33),
  ('le-maitre-des-evolutions', 'Le maître des évolutions', 'progression', 'Posséder toutes les évolutions d''Évoli', '1 000 Pokédollars + 1 Pierre évolutive au choix', 1000, '[{"slug": "bon-pierre-evolution", "quantite": 1}]'::jsonb, 'evolutions_evoli', 8, 34),
  ('le-plein-potentiel', 'Le plein potentiel', 'progression', 'Faire évoluer un Pokémon jusqu''à son dernier stade évolutif (ne compte que jusqu''au troisième stade)', '300 Pokédollars + 1 Pierre évolutive au choix', 300, '[{"slug": "bon-pierre-evolution", "quantite": 1}]'::jsonb, 'dernier_stade', 1, 35),
  ('l-amour-nous-guidera', 'L''amour nous guidera', 'progression', 'Faire évoluer un Pokémon grâce au bonheur', '500 Pokédollars', 500, '[]'::jsonb, null, null, 36),
  ('premiere-victoire', 'Première victoire', 'progression', 'Obtenir son premier badge d''arène', '200 Pokédollars + 1 Rappel', 200, '[{"slug": "revive", "quantite": 1}]'::jsonb, 'badges', 1, 37),
  ('combattant-aguerri', 'Combattant aguerri', 'progression', 'Avoir obtenu son troisième badge d''arène', '400 Pokédollars + 1 Super Bonbon + 1 Super Potion', 400, '[{"slug": "rare-candy", "quantite": 1}, {"slug": "super-potion", "quantite": 1}]'::jsonb, 'badges', 3, 38),
  ('esprit-competitif', 'Esprit compétitif', 'progression', 'Avoir obtenu son cinquième badge d''arène', '600 Pokédollars + 2 Super Bonbons', 600, '[{"slug": "rare-candy", "quantite": 2}]'::jsonb, 'badges', 5, 39),
  ('top-dresseur', 'Top dresseur', 'progression', 'Avoir obtenu tous les badges d''arène', '1 500 Pokédollars + 1 CT au choix', 1500, '[{"slug": "bon-ct", "quantite": 1}]'::jsonb, 'badges', 8, 40),
  ('champion-de-rhode', 'Champion de Rhode', 'progression', 'Avoir vaincu la Ligue', '2 500 Pokédollars + 1 objet rare au choix', 2500, '[{"slug": "bon-objet-rare", "quantite": 1}]'::jsonb, null, null, 41),
  ('voyageur-en-herbe', 'Voyageur en herbe', 'progression', 'Avoir visité toutes les zones faciles de la région', '200 Pokédollars + 5 Poké Balls', 200, '[{"slug": "poke-ball", "quantite": 5}]'::jsonb, null, null, 42),
  ('voyageur-aguerri', 'Voyageur aguerri', 'progression', 'Avoir visité toutes les zones moyennes de la région', '400 Pokédollars + 5 Super Balls', 400, '[{"slug": "great-ball", "quantite": 5}]'::jsonb, null, null, 43),
  ('grand-explorateur', 'Grand explorateur', 'progression', 'Avoir visité toutes les zones sauvages de la région', '750 Pokédollars + 2 Hyper Ball', 750, '[{"slug": "ultra-ball", "quantite": 2}]'::jsonb, null, null, 44),
  ('rhode-n-a-plus-de-secrets', 'Rhode n''a plus de secrets', 'progression', 'Avoir visité toutes les villes de la région en RP', '1 000 Pokédollars', 1000, '[]'::jsonb, null, null, 45),
  ('premiers-mots', 'Premiers mots', 'rp', 'Avoir posté 10 RP', '200 Pokédollars', 200, '[]'::jsonb, 'rp_clotures', 10, 46),
  ('plume-debutante', 'Plume débutante', 'rp', 'Avoir posté 20 RP', '400 Pokédollars', 400, '[]'::jsonb, 'rp_clotures', 20, 47),
  ('plume-confirmee', 'Plume confirmée', 'rp', 'Avoir posté 50 RP', '600 Pokédollars', 600, '[]'::jsonb, 'rp_clotures', 50, 48),
  ('ecrivain-passionne', 'Écrivain passionné', 'rp', 'Avoir posté 100 RP', '1 000 Pokédollars + 1 Super Bonbon', 1000, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'rp_clotures', 100, 49),
  ('toujours-inspire', 'Toujours inspiré', 'rp', 'Participer à 5 RPs en même temps', '250 Pokédollars', 250, '[]'::jsonb, 'rp_en_cours', 5, 50),
  ('plus-rapide-que-l-eclair', 'Plus rapide que l''éclair', 'rp', 'Répondre à un RP en moins de 30 minutes', '200 Pokédollars + 1 Poké Ball', 200, '[{"slug": "poke-ball", "quantite": 1}]'::jsonb, null, null, 51),
  ('infatigable', 'Infatigable', 'rp', 'Poster 5 RPs de plus de 500 mots dans la même journée', '500 Pokédollars + 1 Super Bonbon', 500, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, null, null, 52),
  ('premieres-rencontres', 'Premières rencontres', 'rp', 'Avoir fait un RP avec cinq membres différents', '250 Pokédollars', 250, '[]'::jsonb, 'partenaires', 5, 53),
  ('toujours-plus-d-amis', 'Toujours plus d''amis', 'rp', 'Avoir fait un RP avec dix membres différents', '500 Pokédollars + 2 Super Balls', 500, '[{"slug": "great-ball", "quantite": 2}]'::jsonb, 'partenaires', 10, 54),
  ('engage-dans-la-vie-active', 'Engagé dans la vie active', 'rp', 'Participer à son premier événement officiel du forum', '300 Pokédollars', 300, '[]'::jsonb, null, null, 55),
  ('toujours-de-la-partie', 'Toujours de la partie', 'rp', 'Avoir participé à trois événements officiels du forum', '600 Pokédollars + 1 objet exclusif d''événement', 600, '[{"slug": "bon-objet-evenement", "quantite": 1}]'::jsonb, null, null, 56),
  ('fidele-au-rendez-vous', 'Fidèle au rendez-vous', 'rp', 'Avoir participé à dix événements officiels du forum', '1 500 Pokédollars + 1 pierre d’évolution au choix', 1500, '[{"slug": "bon-pierre-evolution", "quantite": 1}]'::jsonb, null, null, 57),
  ('chance-insolente', 'Chance insolente', 'speciale', 'Capturer son tout premier Pokémon chromatique', '500 Pokédollars + 5 Poké Balls', 500, '[{"slug": "poke-ball", "quantite": 5}]'::jsonb, 'chromatiques', 1, 58),
  ('equipe-atypique', 'Équipe atypique', 'speciale', 'Avoir une équipe composée de six types différents', '500 Pokédollars + 1 Super Bonbon', 500, '[{"slug": "rare-candy", "quantite": 1}]'::jsonb, 'equipe_six_types', 1, 59),
  ('la-legende-de-rhode', 'La Légende de Rhode', 'speciale', 'Avoir vu un Pokémon légendaire au cours d''un événement', '300 Pokédollars', 300, '[]'::jsonb, null, null, 60),
  ('legende-vivante', 'Légende vivante', 'speciale', 'Avoir obtenu plus de 20 médailles', '1 000 Pokédollars + 1 Rappel', 1000, '[{"slug": "revive", "quantite": 1}]'::jsonb, 'medailles', 21, 61),
  ('pipelette', 'Pipelette', 'speciale', 'Avoir posté plus de 300 messages sur le forum', '200 Pokédollars', 200, '[]'::jsonb, 'messages_forum', 301, 62),
  ('accro-du-clavier', 'Accro du clavier', 'speciale', 'Avoir posté plus de 500 messages sur le forum', '400 Pokédollars + 5 Poké Balls', 400, '[{"slug": "poke-ball", "quantite": 5}]'::jsonb, 'messages_forum', 501, 63),
  ('veteran-de-rhode', 'Vétéran de Rhode', 'speciale', 'Avoir posté plus de 1 000 messages sur le forum', '1 000 Pokédollars + 1 objet au choix de la boutique pokemon', 1000, '[{"slug": "bon-boutique", "quantite": 1}]'::jsonb, 'messages_forum', 1001, 64)
on conflict (slug) do update set
  nom = excluded.nom,
  categorie = excluded.categorie,
  exigence = excluded.exigence,
  recompense = excluded.recompense,
  pokedollars = excluded.pokedollars,
  objets = excluded.objets,
  mesure = excluded.mesure,
  seuil = excluded.seuil,
  rang = excluded.rang;
