// ════════════════════════════════════════════════════════════════════
//  src/navigateur/visite-du-carnet.ts
//
//  Les six arrêts de la visite guidée du carnet (30 décembre).
//
//  « Je pense qu'un tuto ici ferait pas de mal. » Maquette : planche 13,
//  bloc D. Une bulle par onglet, à la première ouverture, puis à la
//  demande par « Revoir la visite ». Le « ? » de chaque page reste pour
//  le détail : la visite dit OÙ sont les choses, pas comment elles
//  marchent.
// ════════════════════════════════════════════════════════════════════

export type Arret = {
  /** La valeur de `data-wm-carnet-onglet` de l'onglet montré. */
  readonly onglet: string;
  readonly titre: string;
  readonly dit: string;
};

export const ARRETS: readonly Arret[] = [
  {
    onglet: "mon-jeu",
    titre: "Dashboard",
    dit: "Ce qui t'attend aujourd'hui : tes RP à répondre, la vie de Rhode, tes nouvelles.",
  },
  {
    onglet: "mes-rp",
    titre: "Mes RP",
    dit:
      "Tous tes sujets, rangés par ce qui t'attend : à toi de répondre, en attente, terminés.",
  },
  {
    onglet: "ecrire",
    titre: "Écrire",
    dit: "L'atelier pour préparer tes réponses, et les mises en page prêtes à poster.",
  },
  {
    onglet: "mes-liens",
    titre: "Ma fiche de liens",
    dit: "Ton personnage, son histoire et ses liens, publiés en un clic dans le répertoire.",
  },
  {
    onglet: "mes-boites",
    titre: "Mes boîtes et Mon sac",
    dit:
      "Ton équipe et tes Pokémon d'un côté, tes objets, Poké Balls et pokédollars de l'autre.",
  },
  {
    onglet: "mon-pokedex",
    titre: "Mon Pokédex et Mes médailles",
    dit: "Ce que tu as vu et capturé, puis les badges et récompenses gagnés en route.",
  },
];

export const CLEF_VISITE_VUE = "wm.carnet.visite-vue";
