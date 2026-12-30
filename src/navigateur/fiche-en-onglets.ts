// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fiche-en-onglets.ts
//
//  « propose une fiche avec onglets, une fiche sans onglet. Une fiche
//  avec l'identité puis deux onglets liens & rps » — 24 décembre 2026.
//
//  Ce que la page a à décider, sans la page : quel onglet ouvrir en
//  arrivant, et lequel vient après celui-ci au clavier.
//
//  La fiche publiée porte `data-wm-onglet` — le choix du joueur dans
//  son carnet — et le lecteur peut arriver avec une ancre
//  `#fiche-rp` : l'ancre gagne, parce qu'elle dit ce qu'on est venu
//  voir. Un nom qui n'est pas un onglet de cette fiche ne gagne rien.
// ════════════════════════════════════════════════════════════════════

//  LE JOURNAL A SON ONGLET (0172) : « fait un onglet spécial pour le
//  journal » — 26 décembre.
//  `famille` (0209) : l'arbre généalogique. Le message publié ne la
//  porte pas — le script ajoute l'onglet quand l'arbre existe.
export const PARTIES = ["identite", "liens", "rp", "journal", "famille"] as const;
export type Partie = typeof PARTIES[number];

export function estUnePartie(valeur: unknown): valeur is Partie {
  return typeof valeur === "string" && (PARTIES as readonly string[]).includes(valeur);
}

/** L'ancre qui ouvre une partie : `#fiche-liens`. */
export function ancreDe(partie: Partie): string {
  return `#fiche-${partie}`;
}

/** La partie qu'une ancre demande, ou `null`. */
export function partieDeLAncre(ancre: string): Partie | null {
  const m = /^#fiche-([a-z]+)$/.exec(ancre);
  return m !== null && estUnePartie(m[1]) ? m[1] : null;
}

/**
 *  L'onglet à ouvrir. Dans l'ordre : l'ancre, le choix du joueur, la
 *  première partie présente. Jamais une partie absente — un joueur sans
 *  RP n'a pas d'onglet RP, même s'il l'avait choisi un jour.
 */
export function ongletDArrivee(
  presentes: readonly Partie[],
  choix: string | null,
  ancre: string,
): Partie | null {
  const demandee = partieDeLAncre(ancre);
  if (demandee !== null && presentes.includes(demandee)) return demandee;
  if (estUnePartie(choix) && presentes.includes(choix)) return choix;
  return presentes[0] ?? null;
}

/** L'onglet voisin, au clavier : les flèches tournent en boucle. */
export function ongletVoisin(
  presentes: readonly Partie[],
  courant: Partie,
  sens: 1 | -1,
): Partie {
  const i = presentes.indexOf(courant);
  if (i < 0 || presentes.length === 0) return courant;
  return presentes[(i + sens + presentes.length) % presentes.length];
}
