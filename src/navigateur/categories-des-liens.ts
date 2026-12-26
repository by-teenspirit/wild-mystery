// ════════════════════════════════════════════════════════════════════
//  src/navigateur/categories-des-liens.ts
//
//  « Mes catégories » dans « Gestion des liens » (0174) : on les
//  ajoute, on les retire, on les range. L'ordre rangé est
//  `fiche_forme.liens_categories` ; une catégorie écrite sur un lien et
//  jamais rangée vient après, à son premier lien — c'est le rangement
//  d'avant la 0174, et `fiche_rendue` fait pareil.
// ════════════════════════════════════════════════════════════════════

/** Comme `fiche_categories_valides` : 40 caractères, trente au plus. */
export const CATEGORIE_MAX = 40;
export const CATEGORIES_MAX = 30;

export function nettoyerLaCategorie(c: string): string {
  return c.replace(/\s+/g, " ").trim().slice(0, CATEGORIE_MAX);
}

/** Les catégories dans l'ordre de la fiche : les rangées d'abord, puis
 *  celles des liens que le joueur n'a pas encore rangées. */
export function categoriesDansLOrdre(
  rangees: readonly unknown[],
  liens: readonly { categorie?: string }[],
): string[] {
  const vues = new Set<string>();
  const liste: string[] = [];
  const garder = (c: unknown) => {
    if (typeof c !== "string") return;
    const n = nettoyerLaCategorie(c);
    if (n === "" || vues.has(n)) return;
    vues.add(n);
    liste.push(n);
  };
  rangees.forEach(garder);
  liens.forEach((l) => garder(l.categorie ?? ""));
  return liste.slice(0, CATEGORIES_MAX);
}

export function ajouterLaCategorie(liste: readonly string[], c: string): string[] {
  const n = nettoyerLaCategorie(c);
  if (n === "" || liste.includes(n) || liste.length >= CATEGORIES_MAX) return [...liste];
  return [...liste, n];
}

export function retirerLaCategorie(liste: readonly string[], c: string): string[] {
  return liste.filter((x) => x !== c);
}

/** Avance (`-1`) ou recule (`1`) une catégorie d'un cran. */
export function deplacerLaCategorie(
  liste: readonly string[],
  i: number,
  sens: -1 | 1,
): string[] {
  const j = i + sens;
  const copie = [...liste];
  if (i < 0 || j < 0 || i >= copie.length || j >= copie.length) return copie;
  [copie[i], copie[j]] = [copie[j], copie[i]];
  return copie;
}
