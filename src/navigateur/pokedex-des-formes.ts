// ════════════════════════════════════════════════════════════════════
//  src/navigateur/pokedex-des-formes.ts
//
//  LE POKÉDEX CLASSIQUE COMPTE DES ESPÈCES, CELUI-CI COMPTE DES FORMES.
//
//  « pour chaque pokémon, y'a le pokedex classique et le pokedex où on a
//  toutes les formes donc pour chaque pokémon avec des formes
//  différentes, au clic, on affiche en onglet les différentes formes
//  (mâles, femelles, formes spéciales), si on a un Caninos mâle mais pas
//  femelle, ne pas afficher le Caninos femelle comme obtenu dans ce cas.
//  Mais ça nous empêche pas de remplir le pokedex sans les formes. »
//  — Callista, 29 décembre 2026.
//
//  CE FICHIER NE TOUCHE NI AU DOM NI AU RÉSEAU. Il lit `data/formes.json`
//  (ce qui existe) et la réponse de `mon_pokedex_des_formes` (ce qu'on a
//  eu), et dit, pour une espèce, ses onglets et ses cases ♂ / ♀.
// ════════════════════════════════════════════════════════════════════

import type { CaseDePokedex, EspeceDeRhode, EtatDEspece, LignePokedex } from "./carnet.ts";

export type Sexe = "m" | "f" | "";

/** Une forme de `data/formes.json`. `forme` vide : une espèce à part
 *  (son `id`) ; sinon une apparence tirée, gardée dans `pokemon.forme`. */
export interface FormeDuCatalogue {
  readonly nom: string;
  readonly id: number;
  readonly forme: string;
  /** Le chemin de l'image sous la racine des images, sans `.png`. */
  readonly image: string;
}

export interface FicheDeFormes {
  readonly sexes: readonly Sexe[];
  /** L'image de la femelle quand elle diffère (Pikachu, Mistigrix). */
  readonly femelle: string | null;
  readonly formes: readonly FormeDuCatalogue[];
}

export interface CatalogueDesFormes {
  /** `https://…/sprites/pokemon`, épinglé. `null` : pas d'image. */
  readonly images: string | null;
  readonly especes: ReadonlyMap<number, FicheDeFormes>;
}

const texte = (v: unknown): string | null => typeof v === "string" ? v : null;

function sexesDe(code: string): Sexe[] {
  if (code === "mf") return ["m", "f"];
  if (code === "m" || code === "f") return [code];
  return [""];
}

/** `data/formes.json`, sans rien croire : une fiche abîmée disparaît, et
 *  l'espèce retombe sur une seule forme, sans sexe. */
export function lireLeCatalogueDesFormes(brut: unknown): CatalogueDesFormes {
  const r = (brut ?? {}) as { images?: unknown; especes?: unknown };
  const especes = new Map<number, FicheDeFormes>();
  const source = typeof r.especes === "object" && r.especes !== null
    ? r.especes as Record<string, unknown>
    : {};
  for (const [cle, valeur] of Object.entries(source)) {
    const id = Number(cle);
    if (!Number.isInteger(id) || id <= 0 || typeof valeur !== "object" || valeur === null) {
      continue;
    }
    const v = valeur as Record<string, unknown>;
    const formes = (Array.isArray(v.formes) ? v.formes : []).flatMap(
      (x): FormeDuCatalogue[] => {
        const f = (x ?? {}) as Record<string, unknown>;
        const fid = typeof f.id === "number" && Number.isInteger(f.id) && f.id > 0
          ? f.id
          : null;
        const image = texte(f.image);
        if (fid === null || image === null || image === "") return [];
        return [{ nom: texte(f.nom) ?? "", id: fid, forme: texte(f.forme) ?? "", image }];
      },
    );
    especes.set(id, {
      sexes: sexesDe(texte(v.sexes) ?? ""),
      femelle: texte(v.femelle),
      formes: formes.length > 0 ? formes : [{ nom: "", id, forme: "", image: String(id) }],
    });
  }
  return { images: texte(r.images), especes };
}

/** La clé d'une forme eue : espèce (ou forme à part), apparence, sexe. */
export function clefDeForme(especeId: number, forme: string, sexe: Sexe): string {
  return `${especeId}|${forme}|${sexe}`;
}

/** La réponse de `mon_pokedex_des_formes` : clé → date. */
export function lireLesFormesEues(brut: unknown): ReadonlyMap<string, string | null> {
  const eues = new Map<string, string | null>();
  for (const x of Array.isArray(brut) ? brut : []) {
    const l = (x ?? {}) as Record<string, unknown>;
    const id = typeof l.especeId === "number" ? l.especeId : NaN;
    if (!Number.isInteger(id) || id <= 0) continue;
    const sexe = l.sexe === "m" || l.sexe === "f" ? l.sexe : "";
    eues.set(clefDeForme(id, texte(l.forme) ?? "", sexe), texte(l.obtenuLe));
  }
  return eues;
}

/** Une case ♂ / ♀ d'un onglet. */
export interface CaseDeForme {
  readonly sexe: Sexe;
  readonly image: string;
  readonly obtenuLe: string | null;
  readonly obtenue: boolean;
}

export interface OngletDeForme {
  readonly nom: string;
  readonly cases: readonly CaseDeForme[];
}

/** La fiche d'une espèce dont on n'a pas de catalogue : une forme, sans sexe. */
function ficheParDefaut(espece: number): FicheDeFormes {
  return {
    sexes: [""],
    femelle: null,
    formes: [{ nom: "", id: espece, forme: "", image: String(espece) }],
  };
}

/** Les onglets d'une espèce, et dans chacun ses cases ♂ / ♀.
 *
 *  LA FEMELLE A SON IMAGE quand elle diffère, mais seulement pour la
 *  forme habituelle : PokéAPI ne dessine pas de Rattata d'Alola femelle.
 *  Une case n'est « obtenue » que pour CE sexe : un Caninos mâle
 *  n'allume pas la femelle. */
export function ongletsDeLEspece(
  espece: number,
  catalogue: CatalogueDesFormes,
  eues: ReadonlyMap<string, string | null>,
): OngletDeForme[] {
  const fiche = catalogue.especes.get(espece) ?? ficheParDefaut(espece);
  return fiche.formes.map((f) => ({
    nom: f.nom,
    cases: fiche.sexes.map((sexe): CaseDeForme => {
      const clef = clefDeForme(f.id, f.forme, sexe);
      const habituelle = f.id === espece && fiche.formes[0] === f;
      return {
        sexe,
        image: sexe === "f" && habituelle && fiche.femelle !== null ? fiche.femelle : f.image,
        obtenuLe: eues.get(clef) ?? null,
        obtenue: eues.has(clef),
      };
    }),
  }));
}

/** « 2 sur 4 » pour une espèce : cases eues, cases en tout. */
export function compteDeLEspece(
  espece: number,
  catalogue: CatalogueDesFormes,
  eues: ReadonlyMap<string, string | null>,
): { eues: number; enTout: number } {
  const cases = ongletsDeLEspece(espece, catalogue, eues).flatMap((o) => o.cases);
  return { eues: cases.filter((c) => c.obtenue).length, enTout: cases.length };
}

/** Le compte du Pokédex des formes, sur les espèces données. */
export function compteDesFormes(
  especes: readonly number[],
  catalogue: CatalogueDesFormes,
  eues: ReadonlyMap<string, string | null>,
): { eues: number; enTout: number } {
  let e = 0;
  let t = 0;
  for (const id of especes) {
    const c = compteDeLEspece(id, catalogue, eues);
    e += c.eues;
    t += c.enTout;
  }
  return { eues: e, enTout: t };
}

/** Le mot d'une case. */
export function motDuSexe(sexe: Sexe): string {
  return sexe === "m" ? "♂ Mâle" : sexe === "f" ? "♀ Femelle" : "Sans sexe";
}

// ── LE POKÉDEX CLASSIQUE, PAR ESPÈCE ───────────────────────────────

const RANG: Readonly<Record<EtatDEspece, number>> = { inconnu: 0, croise: 1, attrape: 2 };

const plusTot = (a: string | null, b: string | null): string | null =>
  a === null ? b : b === null ? a : (a < b ? a : b);

/** Une case par ESPÈCE : la forme habituelle la représente, et toutes
 *  ses formes comptent.
 *
 *  « Mais ça nous empêche pas de remplir le pokedex sans les formes. »
 *  Un Rattata d'Alola attrapé coche Rattata. La case prend l'état le plus
 *  avancé de ses formes, la somme des captures, et les dates les plus
 *  anciennes. Elle garde la zone de la forme habituelle — ou la première
 *  forme qui en a une, quand l'habituelle n'en a pas. */
export function pokedexParEspece(
  catalogue: readonly EspeceDeRhode[],
  lignes: readonly LignePokedex[],
): CaseDePokedex[] {
  const parId = new Map(lignes.map((l) => [l.especeId, l]));
  const groupes = new Map<number, EspeceDeRhode[]>();
  for (const e of catalogue) {
    const base = e.espece ?? e.id;
    const g = groupes.get(base);
    if (g === undefined) groupes.set(base, [e]);
    else g.push(e);
  }
  const cases: CaseDePokedex[] = [];
  for (const [base, formes] of groupes) {
    const habituelle = formes.find((f) => f.id === base) ?? formes[0];
    const zone = habituelle.zone ?? formes.find((f) => f.zone !== null)?.zone ?? null;
    const avecZone = zone === habituelle.zone
      ? habituelle
      : formes.find((f) => f.zone === zone) ?? habituelle;
    let etat: EtatDEspece = "inconnu";
    let fois = 0;
    let croiseLe: string | null = null;
    let attrapeLe: string | null = null;
    for (const f of formes) {
      const l = parId.get(f.id);
      if (l === undefined) continue;
      const e: EtatDEspece = l.attrapeLe !== null
        ? "attrape"
        : l.croiseLe !== null
        ? "croise"
        : "inconnu";
      if (RANG[e] > RANG[etat]) etat = e;
      fois += l.fois;
      croiseLe = plusTot(croiseLe, l.croiseLe);
      attrapeLe = plusTot(attrapeLe, l.attrapeLe);
    }
    cases.push({
      espece: {
        ...habituelle,
        zone,
        min: avecZone.min,
        max: avecZone.max,
        quand: avecZone.quand,
      },
      etat,
      fois,
      croiseLe,
      attrapeLe,
    });
  }
  return cases;
}
