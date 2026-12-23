// ════════════════════════════════════════════════════════════════════
//  faits-de-ct.ts — ce que veulent dire les pastilles d'une CT
//
//  « Ajoute des infobulles pour dire à quoi correspond "physique", "40",
//  "100", "10" » — 23 décembre, sur la boutique spéciale.
//
//  CES PHRASES DISENT LES RÈGLES DE RHODE, PAS CELLES DES JEUX. Un
//  Pokémon n'a que trois statistiques ici, donc une attaque spéciale
//  frappe avec l'attaque (migration 0045) ; et les PP sont en base sans
//  que le combat les consomme. Le jour où l'un des deux change, c'est ici
//  que la phrase se corrige.
// ════════════════════════════════════════════════════════════════════

export type Fait = { readonly nom: string; readonly dit: string };

/** Le fait que porte une pastille, d'après ses classes. */
export function faitDeLaPastille(classes: readonly string[], valeur: string): Fait | null {
  const v = valeur.trim();
  for (const c of classes) {
    switch (c) {
      case "wm-cat--physique":
        return {
          nom: "Attaque physique",
          dit: "Elle fait des dégâts, calculés sur l'attaque du Pokémon.",
        };
      case "wm-cat--speciale":
        return {
          nom: "Attaque spéciale",
          dit: "Elle fait des dégâts. Sur Rhode, ils se calculent aussi sur l'attaque.",
        };
      case "wm-cat--statut":
        return {
          nom: "Capacité de statut",
          dit: "Elle ne fait pas de dégâts : son effet est écrit juste en dessous.",
        };
      case "wm-pu":
        return {
          nom: `Puissance : ${v}`,
          dit: "Plus elle est haute, plus l'attaque fait de dégâts.",
        };
      case "wm-pr":
        return {
          nom: `Précision : ${v}`,
          dit: v === "100"
            ? "Elle touche à tous les coups."
            : `Elle a ${v} chances sur 100 de toucher.`,
        };
      case "wm-pp":
        return {
          nom: `PP : ${v}`,
          dit: "Le nombre de fois où elle peut servir. Les combats du forum ne les " +
            "comptent pas encore.",
        };
    }
  }
  return null;
}
