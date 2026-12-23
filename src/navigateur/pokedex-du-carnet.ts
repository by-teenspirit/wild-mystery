/** Mon Pokédex, piste D : la grille de A et le détail par zone de B.
 *
 *  « ça donnerait quoi un mélange ? parce que j'aime bien avoir le
 *  détail par zone aussi, l'affichage avec tous les pokémons en A,
 *  comme ça on voit rapidement aussi » — puis « replis les zones par
 *  contre, ça s'ouvre que si on clique parce sinon ce serait trop gros
 *  et on peut afficher que certains paliers » — 23 décembre.
 *
 *  CE FICHIER NE TOUCHE NI AU DOM NI AU RÉSEAU : il dit quelles cases
 *  montrer, quelles zones proposer et ce qu'on écrit sur chacune. Le
 *  dessin est dans `module-carnet.ts`. */

import type { CaseDePokedex, EspeceDeRhode } from "./carnet.ts";

/** La tuile qui rend la grille complète. */
export const TOUTES = "toutes";
/** Les espèces qu'aucune zone ne porte : fossiles, évolutions, brèches. */
export const AILLEURS = "ailleurs";
/** Le palier donné à « Ailleurs » dans les filtres. */
export const PALIER_AILLEURS = 0;
/** Combien de cases par page, comme sur la planche D. */
export const PAR_PAGE = 40;

export interface ZoneDuDecor {
  forumId: number;
  nom: string;
  palier: number;
}

export interface TuileDeZone {
  /** `toutes`, `ailleurs` ou `zone-<forumId>` : c'est aussi le dièse. */
  clef: string;
  nom: string;
  /** `null` pour « Toutes », `0` pour « Ailleurs ». */
  palier: number | null;
  especes: number;
  /** Vues : croisées ou attrapées, comme le compte du haut. */
  croisees: number;
  attrapees: number;
}

/** La clef de zone d'une espèce. */
export function clefDeLEspece(e: EspeceDeRhode): string {
  return e.zone === null ? AILLEURS : `zone-${e.zone}`;
}

function compter(cases: readonly CaseDePokedex[]): Pick<
  TuileDeZone,
  "especes" | "croisees" | "attrapees"
> {
  return {
    especes: cases.length,
    croisees: cases.filter((k) => k.etat !== "inconnu").length,
    attrapees: cases.filter((k) => k.etat === "attrape").length,
  };
}

/** « Toutes », puis les zones dans l'ordre du décor, puis « Ailleurs »
 *  s'il en reste. Une zone sans espèce n'a pas de tuile : la proposer
 *  ouvrirait une grille vide. */
export function tuilesDuPokedex(
  cases: readonly CaseDePokedex[],
  zones: readonly ZoneDuDecor[],
): TuileDeZone[] {
  const tuiles: TuileDeZone[] = [
    { clef: TOUTES, nom: "Toutes", palier: null, ...compter(cases) },
  ];
  for (const z of zones) {
    const dedans = cases.filter((k) => k.espece.zone === z.forumId);
    if (dedans.length === 0) continue;
    tuiles.push({
      clef: `zone-${z.forumId}`,
      nom: z.nom,
      palier: z.palier,
      ...compter(dedans),
    });
  }
  const ailleurs = cases.filter((k) => k.espece.zone === null);
  if (ailleurs.length > 0) {
    tuiles.push({
      clef: AILLEURS,
      nom: "Hors des zones",
      palier: PALIER_AILLEURS,
      ...compter(ailleurs),
    });
  }
  return tuiles;
}

/** Les paliers à proposer en filtre, dans l'ordre, « Ailleurs » (0) à
 *  la fin. */
export function paliersDesTuiles(tuiles: readonly TuileDeZone[]): number[] {
  const p = [...new Set(tuiles.map((t) => t.palier).filter((x): x is number => x !== null))];
  return p.sort((a, b) => (a === PALIER_AILLEURS ? 1 : b === PALIER_AILLEURS ? -1 : a - b));
}

/** Les tuiles des paliers cochés. Aucun coché, c'est « Tous les
 *  paliers ». « Toutes » reste toujours là : c'est le chemin du retour. */
export function tuilesDesPaliers(
  tuiles: readonly TuileDeZone[],
  coches: ReadonlySet<number>,
): TuileDeZone[] {
  if (coches.size === 0) return [...tuiles];
  return tuiles.filter((t) => t.palier === null || coches.has(t.palier));
}

/** Le mot d'un palier, sur une tuile ou un filtre. */
export function motDuPalier(palier: number | null): string {
  if (palier === null) return "Tout Rhode";
  return palier === PALIER_AILLEURS ? "Ailleurs" : `Palier ${palier}`;
}

/** « 4 vus · 0 pris », ou « rien croisé ». */
export function resumeDeLaTuile(t: TuileDeZone): string {
  if (t.croisees === 0) return "rien croisé";
  return `${t.croisees} vu${t.croisees > 1 ? "s" : ""} · ${t.attrapees} pris`;
}

export type FiltreDEtat = "toutes" | "croise" | "attrape";

/** Sans accents ni capitales, pour chercher « eevee » ou « évoli ». */
function plat(s: string): string {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

/** Une case répond-elle à la recherche ?
 *
 *  UN NUMÉRO TROUVE TOUTES LES ESPÈCES, UN NOM SEULEMENT CELLES QU'ON A
 *  VUES. « Tant que je n'ai pas rencontré le pokémon, je n'ai que son
 *  numéro » — 3 décembre. Chercher « Absol » et voir une ombre
 *  s'allumer, ce serait lire son nom par un autre chemin. */
export function repondALaRecherche(k: CaseDePokedex, texte: string): boolean {
  const t = plat(texte).replace(/^n\s*°?\s*/, "");
  if (t === "") return true;
  if (/^\d+$/.test(t)) return String(k.espece.no).startsWith(String(Number(t)));
  if (k.etat === "inconnu") return false;
  return plat(k.espece.nom).includes(t);
}

export interface Choix {
  zone: string;
  etat: FiltreDEtat;
  recherche: string;
}

export function filtrerLePokedex(
  cases: readonly CaseDePokedex[],
  choix: Choix,
): CaseDePokedex[] {
  return cases.filter((k) =>
    (choix.zone === TOUTES || clefDeLEspece(k.espece) === choix.zone) &&
    (choix.etat === "toutes" ||
      (choix.etat === "attrape" ? k.etat === "attrape" : k.etat !== "inconnu")) &&
    repondALaRecherche(k, choix.recherche)
  );
}

export interface Page {
  page: number;
  pages: number;
  debut: number;
  fin: number;
}

/** La page demandée, ramenée entre 1 et la dernière. */
export function pageDuPokedex(combien: number, page: number, parPage = PAR_PAGE): Page {
  const pages = Math.max(1, Math.ceil(combien / parPage));
  const p = Math.min(Math.max(1, Math.floor(page)), pages);
  return { page: p, pages, debut: (p - 1) * parPage, fin: Math.min(combien, p * parPage) };
}

/** Les boutons de page : vingt-quatre pages ne tiennent pas sur une
 *  ligne. La première, la dernière, et deux de part et d'autre de la
 *  page courante ; un `null` est une ellipse. */
export function pagesAMontrer(page: number, pages: number): (number | null)[] {
  const garde = new Set([1, pages, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => garde.add(n));
  if (page >= pages - 2) [pages - 1, pages - 2, pages - 3].forEach((n) => garde.add(n));
  const liste = [...garde].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const sortie: (number | null)[] = [];
  for (const n of liste) {
    const avant = sortie.at(-1);
    if (typeof avant === "number" && n - avant > 1) {
      sortie.push(n - avant === 2 ? avant + 1 : null);
    }
    sortie.push(n);
  }
  return sortie;
}

/** Les niveaux d'une zone, de son plus petit à son plus grand. */
export function niveauxDeLaZone(
  cases: readonly CaseDePokedex[],
  forumId: number,
): { min: number; max: number } | null {
  const n = cases.filter((k) => k.espece.zone === forumId);
  const mins = n.map((k) => k.espece.min).filter((x): x is number => x !== null);
  const maxs = n.map((k) => k.espece.max).filter((x): x is number => x !== null);
  if (mins.length === 0 || maxs.length === 0) return null;
  return { min: Math.min(...mins), max: Math.max(...maxs) };
}

/** Ce que la fiche dit sous le nom. */
export function phraseDeLEtat(k: CaseDePokedex): string {
  if (k.etat === "attrape") return "Attrapé";
  return k.etat === "croise" ? "Croisé, pas encore attrapé" : "Pas encore croisé";
}

/** La ligne « Attrapés » de la fiche.
 *
 *  ELLE DISAIT « JAMAIS » SUR UNE CASE ATTRAPÉE (Absol, relevé le 23
 *  décembre) : l'état vient de `attrape_le`, le nombre de `fois`, et
 *  une capture d'avant le compteur a une date sans compte. La date
 *  l'emporte : on n'écrit jamais « jamais » à côté d'une Poké Ball. */
export function ligneDesCaptures(k: CaseDePokedex): string {
  if (k.etat !== "attrape") return "pas encore";
  return k.fois > 0 ? `${k.fois} fois` : "oui";
}
