// ════════════════════════════════════════════════════════════════════
//  src/navigateur/mes-onglets.ts
//
//  « Dans ma fiche de liens […] il faudrait un onglet seul pour gérer
//  complètement les onglets si on le souhaite » puis « Les 2 » — 26
//  décembre 2026. La maquette validée : chaque partie de la fiche se
//  lit en onglet ou toujours visible, se renomme et se range.
//
//  La liste (`fiche_forme.onglets`, 0174) porte les QUATRE parties,
//  chacune une fois : `fiche_onglets_valides` le vérifie en base, et
//  `ongletsDepuis` ici, avec les mêmes bornes. Tant qu'un joueur n'y a
//  pas touché, la colonne est NULL et la liste se déduit de la mise en
//  page d'avant : les trois mises en page d'aujourd'hui sont trois cas
//  de ce réglage.
// ════════════════════════════════════════════════════════════════════

export const PARTIES_DE_LA_FICHE = ["identite", "liens", "rp", "journal"] as const;
export type PartieDeLaFiche = typeof PARTIES_DE_LA_FICHE[number];
/** « avec l'identité » : le journal seulement (0177) — « on peut choisir
 *  de mettre le journal dans identité ou de faire un onglet à part ». */
export type Place = "onglet" | "visible" | "identite";
export type MiseEnPage = "identite-onglets" | "onglets" | "suite";

export type OngletDeLaFiche = {
  readonly partie: PartieDeLaFiche;
  /** Vide : le nom habituel. */
  readonly nom: string;
  readonly place: Place;
};

/** Comme `fiche_onglets_valides` : 30 caractères au plus. */
export const NOM_MAX = 30;

export const NOMS_DES_PARTIES: Readonly<Record<PartieDeLaFiche, string>> = {
  identite: "Identité",
  liens: "Liens",
  rp: "RP",
  journal: "Journal",
};

/** Ce que chaque partie rassemble, quand son nom ne le dit pas. */
export const CONTENU_DES_PARTIES: Readonly<Record<PartieDeLaFiche, string>> = {
  identite: "champs, histoire, chronologie",
  liens: "",
  rp: "",
  journal: "",
};

export function estUnePartieDeLaFiche(v: unknown): v is PartieDeLaFiche {
  return typeof v === "string" && (PARTIES_DE_LA_FICHE as readonly string[]).includes(v);
}

/** La liste qu'une mise en page d'avant voulait dire. */
export function ongletsDeLaMise(mise: MiseEnPage): OngletDeLaFiche[] {
  return PARTIES_DE_LA_FICHE.map((partie) => ({
    partie,
    nom: "",
    place: mise === "suite" || (mise === "identite-onglets" && partie === "identite")
      ? "visible"
      : "onglet",
  }));
}

/** La liste lue en base, ou `null` si elle manque ou détonne — la base
 *  l'aurait refusée de toute façon. */
export function ongletsDepuis(brut: unknown): OngletDeLaFiche[] | null {
  if (!Array.isArray(brut) || brut.length !== PARTIES_DE_LA_FICHE.length) return null;
  const vues = new Set<string>();
  const liste: OngletDeLaFiche[] = [];
  for (const e of brut) {
    if (typeof e !== "object" || e === null) return null;
    const o = e as Record<string, unknown>;
    const nom = o.nom ?? "";
    if (!estUnePartieDeLaFiche(o.partie) || vues.has(o.partie)) return null;
    if (o.place !== "onglet" && o.place !== "visible" && o.place !== "identite") return null;
    if (o.place === "identite" && o.partie !== "journal") return null;
    if (typeof nom !== "string" || nom.length > NOM_MAX) return null;
    vues.add(o.partie);
    liste.push({ partie: o.partie, nom, place: o.place });
  }
  return liste;
}

/** Le nom affiché : le sien, ou celui d'habitude. */
export function nomDeLOnglet(o: OngletDeLaFiche): string {
  return o.nom.trim() !== "" ? o.nom.trim() : NOMS_DES_PARTIES[o.partie];
}

/** Échange une partie avec sa voisine. Hors des bornes, rien ne bouge. */
export function deplacerLOnglet(
  liste: readonly OngletDeLaFiche[],
  i: number,
  sens: -1 | 1,
): OngletDeLaFiche[] {
  const j = i + sens;
  const copie = [...liste];
  if (i < 0 || j < 0 || i >= copie.length || j >= copie.length) return copie;
  [copie[i], copie[j]] = [copie[j], copie[i]];
  return copie;
}

export function placerLOnglet(
  liste: readonly OngletDeLaFiche[],
  partie: PartieDeLaFiche,
  place: Place,
): OngletDeLaFiche[] {
  if (place === "identite" && partie !== "journal") return [...liste];
  return liste.map((o) => o.partie === partie ? { ...o, place } : o);
}

/** Les places qu'une partie peut prendre : le journal a la troisième. */
export function placesDeLaPartie(partie: PartieDeLaFiche): readonly Place[] {
  return partie === "journal" ? ["onglet", "visible", "identite"] : ["onglet", "visible"];
}

export function renommerLOnglet(
  liste: readonly OngletDeLaFiche[],
  partie: PartieDeLaFiche,
  nom: string,
): OngletDeLaFiche[] {
  const propre = nom.replace(/\s+/g, " ").trim().slice(0, NOM_MAX);
  return liste.map((o) => o.partie === partie ? { ...o, nom: propre } : o);
}

/** Un raccourci change les places, et garde l'ordre et les noms. */
export function appliquerLeRaccourci(
  liste: readonly OngletDeLaFiche[],
  mise: MiseEnPage,
): OngletDeLaFiche[] {
  const places = new Map(ongletsDeLaMise(mise).map((o) => [o.partie, o.place]));
  return liste.map((o) => ({ ...o, place: places.get(o.partie) ?? o.place }));
}

/** La mise en page qu'une liste vaut, pour la colonne d'avant et pour le
 *  raccourci pressé. Moins de deux onglets, c'est « sans onglet » : la
 *  fiche n'a pas de barre (0172). */
export function miseDeLaListe(liste: readonly OngletDeLaFiche[]): MiseEnPage {
  const onglets = liste.filter((o) => o.place === "onglet").length;
  const aPlacer = liste.filter((o) => o.place !== "identite").length;
  if (onglets < 2) return "suite";
  return onglets === aPlacer ? "onglets" : "identite-onglets";
}

/** Le raccourci que la liste reproduit exactement, ou `null` : une
 *  fiche avec les RP fixés en haut n'est aucun des trois. */
export function raccourciDeLaListe(liste: readonly OngletDeLaFiche[]): MiseEnPage | null {
  for (const mise of ["identite-onglets", "onglets", "suite"] as const) {
    const attendu = ongletsDeLaMise(mise);
    if (
      liste.every((o) => attendu.find((a) => a.partie === o.partie)?.place === o.place)
    ) return mise;
  }
  return null;
}

/** Les parties en onglet, dans l'ordre : celles qu'on peut ouvrir à
 *  l'arrivée. Moins de deux, il n'y a rien à choisir. */
export function ongletsOuvrables(liste: readonly OngletDeLaFiche[]): PartieDeLaFiche[] {
  const onglets = liste.filter((o) => o.place === "onglet").map((o) => o.partie);
  return onglets.length < 2 ? [] : onglets;
}

/** L'onglet ouvert à l'arrivée : le choix s'il est ouvrable, sinon le
 *  premier — comme `ongletDArrivee` sur la fiche publiée. */
export function arriveeDeLaListe(
  liste: readonly OngletDeLaFiche[],
  choix: string,
): PartieDeLaFiche | null {
  const ouvrables = ongletsOuvrables(liste);
  return ouvrables.find((p) => p === choix) ?? ouvrables[0] ?? null;
}
