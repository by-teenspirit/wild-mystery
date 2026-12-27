// ════════════════════════════════════════════════════════════════════
//  src/navigateur/medailles-du-carnet.ts
//  L'onglet « Mes médailles » : où en est la personne, médaille par
//  médaille. Pur : ni DOM, ni réseau.
//
//  « Je voulais rajouter un onglet aussi dans le carnet de bord pour
//  avoir un suivi complet des médailles. » — 27 décembre 2026.
//
//  LA BASE COMPTE, ICI ON RANGE. `mon_avancement` (0179) rend les mêmes
//  mesures que celles qui décernent : l'écran ne peut pas promettre
//  autre chose que ce qui tombera.
// ════════════════════════════════════════════════════════════════════
import { palierDepuis, type PalierSuivi } from "./palier-du-carnet.ts";
import type { Catalogue, Categorie, Medaille, Serie } from "../domaine/medailles.ts";

export type Lieu = { readonly groupe: string; readonly nom: string; readonly visite: boolean };
export type Presence = { readonly nom: string; readonly jour: string };

export type Avancement = {
  /** Ce qu'il reste avant le palier suivant (0185). */
  readonly palier: PalierSuivi | null;
  readonly stats: Readonly<Record<string, number>>;
  readonly mesures: Readonly<Record<string, number>>;
  /** La clef de la médaille, et le jour où elle est tombée. */
  readonly obtenues: ReadonlyMap<string, string>;
  readonly lieux: readonly Lieu[];
  readonly evenements: readonly Presence[];
};

const nombres = (v: unknown): Record<string, number> => {
  const o: Record<string, number> = {};
  if (typeof v !== "object" || v === null) return o;
  for (const [k, x] of Object.entries(v)) {
    if (typeof x === "number" && Number.isFinite(x)) o[k] = x;
  }
  return o;
};
const objets = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x) => typeof x === "object" && x !== null) : [];

/** La réponse de `mon_avancement`, ou nul si elle est illisible. */
export function avancementDepuis(brut: unknown): Avancement | null {
  if (typeof brut !== "object" || brut === null || !("mesures" in brut)) return null;
  const b = brut as Record<string, unknown>;
  return {
    palier: palierDepuis(b.palier),
    stats: nombres(b.stats),
    mesures: nombres(b.mesures),
    obtenues: new Map(
      objets(b.obtenues).flatMap((o) =>
        typeof o.slug === "string" ? [[o.slug, String(o.le ?? "")] as const] : []
      ),
    ),
    lieux: objets(b.lieux).map((l) => ({
      groupe: String(l.groupe ?? ""),
      nom: String(l.nom ?? ""),
      visite: l.visite === true,
    })),
    evenements: objets(b.evenements).map((e) => ({
      nom: String(e.nom ?? ""),
      jour: String(e.jour ?? ""),
    })),
  };
}

/** Le catalogue livré, ou nul s'il n'a pas pu se lire. */
export function catalogueDepuis(brut: unknown): Catalogue | null {
  const c = brut as Partial<Catalogue> | null;
  if (
    c === null || typeof c !== "object" || !Array.isArray(c.medailles) ||
    !Array.isArray(c.categories)
  ) return null;
  return c as Catalogue;
}

export type Suivi = {
  readonly medaille: Medaille;
  readonly obtenueLe: string | null;
  /** Où il en est, borné au seuil. `null` : le staff la donne, ou la
   *  base ne rend pas (encore) ce compte. */
  readonly valeur: number | null;
};

export function suivre(m: Medaille, a: Avancement): Suivi {
  const brut = m.mesure === null ? undefined : a.mesures[m.mesure];
  return {
    medaille: m,
    obtenueLe: a.obtenues.get(m.slug) ?? null,
    valeur: brut === undefined || m.seuil === null
      ? null
      : Math.max(0, Math.min(brut, m.seuil)),
  };
}

export type SerieSuivie = {
  readonly serie: Serie;
  readonly suivis: readonly Suivi[];
  readonly obtenues: number;
  /** Le palier vers lequel on marche ; nul quand tout est décroché. */
  readonly prochaine: Suivi | null;
};

export function parSeries(c: Catalogue, a: Avancement): SerieSuivie[] {
  return (c.series ?? []).map((serie) => {
    const suivis = c.medailles
      .filter((m) => m.serie === serie.clef)
      .sort((x, y) => (x.rangDansLaSerie ?? 0) - (y.rangDansLaSerie ?? 0))
      .map((m) => suivre(m, a));
    return {
      serie,
      suivis,
      obtenues: suivis.filter((s) => s.obtenueLe !== null).length,
      prochaine: suivis.find((s) => s.obtenueLe === null) ?? null,
    };
  });
}

/** Celles qui ne sont dans aucune suite. */
export function lesAutres(c: Catalogue, a: Avancement): Suivi[] {
  return c.medailles.filter((m) => !m.serie).map((m) => suivre(m, a));
}

/** Les plus proches de tomber. Commencées, pas finies, et la plus
 *  avancée d'abord ; à égalité, celle à qui il reste le moins. */
export function presqueObtenues(c: Catalogue, a: Avancement, combien = 3): Suivi[] {
  const part = (s: Suivi) => s.valeur! / s.medaille.seuil!;
  return c.medailles.map((m) => suivre(m, a))
    .filter((s) => s.obtenueLe === null && s.valeur !== null && s.valeur > 0)
    //  DÉJÀ AU SEUIL : la relève la posera au prochain passage. Elle
    //  reste en tête, c'est la meilleure nouvelle de la page.
    .sort((x, y) =>
      part(y) - part(x) ||
      (x.medaille.seuil! - x.valeur!) - (y.medaille.seuil! - y.valeur!)
    )
    .slice(0, combien);
}

export type Filtre = "toutes" | "obtenues" | "en-cours" | Categorie;

export function passe(f: Filtre, s: Suivi): boolean {
  if (f === "toutes") return true;
  if (f === "obtenues") return s.obtenueLe !== null;
  if (f === "en-cours") return s.obtenueLe === null && s.valeur !== null && s.valeur > 0;
  return s.medaille.categorie === f;
}

const enFrancais = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, " ");

/** Ce qui s'écrit dans la pastille d'un palier pas encore atteint. */
export function motDuPalier(m: Medaille): string {
  const niveau = /^pokemon_niveau_(\d+)$/.exec(m.mesure ?? "")?.[1];
  if (niveau !== undefined) return `niv. ${niveau}`;
  return m.seuil === null ? "staff" : enFrancais(m.seuil);
}

/** Où en est une médaille, en une ligne. */
export function motDuSuivi(s: Suivi): string {
  if (s.medaille.mesure === null) return "Donnée par le staff";
  if (s.valeur === null || s.medaille.seuil === null) return "Pas encore";
  if (s.valeur >= s.medaille.seuil) return "C'est bon, elle arrive au prochain passage";
  return s.medaille.seuil === 1
    ? "Pas encore"
    : `${enFrancais(s.valeur)} sur ${enFrancais(s.medaille.seuil)}`;
}
