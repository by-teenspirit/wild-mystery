// ════════════════════════════════════════════════════════════════════
//  src/navigateur/boites.ts
//
//  Ce que l'écran « Mes boîtes » décide sans toucher au DOM : comment
//  dire d'où vient un Pokémon, ce qu'une recherche garde, et les ordres
//  de tri que la base connaît (0134). Testé par `boites.test.ts`.
// ════════════════════════════════════════════════════════════════════

/** Les origines que la base écrit depuis la 0134. */
export type Origine =
  | "capture"
  | "starter"
  | "oeuf"
  | "fossile"
  | "ancienne_equipe"
  | "echange"
  | "miracle"
  | "autre";

const ORIGINES: Readonly<Record<Origine, { mot: string; date: string }>> = {
  capture: { mot: "Capturé", date: "Attrapé le" },
  starter: { mot: "Son starter", date: "Reçu le" },
  oeuf: { mot: "Éclos d'un œuf", date: "Éclos le" },
  fossile: { mot: "Ressuscité d'un fossile", date: "Ressuscité le" },
  ancienne_equipe: { mot: "Son ancienne équipe", date: "Retrouvé le" },
  echange: { mot: "Reçu d'un autre dresseur", date: "Reçu le" },
  //  0149 : l'échange miracle (t93).
  miracle: { mot: "Reçu à l'échange miracle", date: "Reçu le" },
  autre: { mot: "Obtenu autrement", date: "Obtenu le" },
};

/** Ce que la fiche écrit pour une origine. Une valeur absente (carnet
 *  lu avant la 0134) ou inconnue se dit « Obtenu le », sans inventer
 *  de mot : mieux vaut ne rien affirmer que dire « Capturé » à tort. */
export function origineDite(origine: string | undefined | null): {
  mot: string | null;
  date: string;
} {
  if (origine !== undefined && origine !== null && Object.hasOwn(ORIGINES, origine)) {
    return ORIGINES[origine as Origine];
  }
  return { mot: null, date: "Obtenu le" };
}

// ── la recherche ──────────────────────────────────────────────────────

export interface CritereDeRecherche {
  texte: string;
  type: string;
  niveauMin: number | null;
  niveauMax: number | null;
}

export const RECHERCHE_VIDE: CritereDeRecherche = {
  texte: "",
  type: "",
  niveauMin: null,
  niveauMax: null,
};

/** Une recherche est-elle en cours ? Un champ vide ne cherche rien. */
export function chercheQuelqueChose(c: CritereDeRecherche): boolean {
  return c.texte.trim() !== "" || c.type !== "" || c.niveauMin !== null ||
    c.niveauMax !== null;
}

/** Sans accents ni majuscules : « eve » trouve « Évoli ». */
function plat(t: string): string {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

/** Ce Pokémon répond-il à la recherche ? Le texte cherche dans le
 *  surnom ET dans l'espèce : un « Zorro » se retrouve en tapant
 *  « Zédune » comme en tapant « Zor ». */
export function correspond(
  p: { surnom: string | null; niveau: number },
  espece: string,
  types: readonly string[],
  c: CritereDeRecherche,
): boolean {
  const texte = plat(c.texte);
  if (texte !== "" && !plat(`${p.surnom ?? ""} ${espece}`).includes(texte)) return false;
  if (c.type !== "" && !types.includes(c.type)) return false;
  if (c.niveauMin !== null && p.niveau < c.niveauMin) return false;
  if (c.niveauMax !== null && p.niveau > c.niveauMax) return false;
  return true;
}

/** Un nombre de niveau tapé dans un champ : vide ou hors de 1 à 100
 *  ne borne rien. */
export function niveauLu(valeur: string): number | null {
  const n = Number(valeur.trim());
  if (valeur.trim() === "" || !Number.isInteger(n) || n < 1 || n > 100) return null;
  return n;
}

// ── le tri ────────────────────────────────────────────────────────────

/** Les ordres que `trier_les_boites` accepte, dans l'ordre du menu. */
export const ORDRES_DE_TRI = [
  { cle: "pokedex", mot: "N° de Pokédex" },
  { cle: "nom", mot: "Nom" },
  { cle: "niveau", mot: "Niveau" },
  { cle: "type", mot: "Type" },
  { cle: "date", mot: "Date d'arrivée" },
] as const;

export type OrdreDeTri = typeof ORDRES_DE_TRI[number]["cle"];

/** Ce que la base rend après un tri : la nouvelle place de chacun. */
export interface PlaceTriee {
  id: string;
  boite: number;
  place: number;
}

/** Les places rendues par `trier_les_boites`, ou rien de sûr. */
export function placesTriees(reponse: unknown): PlaceTriee[] | null {
  const places = (reponse as { places?: unknown } | null)?.places;
  if (!Array.isArray(places)) return null;
  const lues: PlaceTriee[] = [];
  for (const x of places) {
    const { id, boite, place } = (x ?? {}) as Record<string, unknown>;
    if (typeof id !== "string" || typeof boite !== "number" || typeof place !== "number") {
      return null;
    }
    lues.push({ id, boite, place });
  }
  return lues;
}
