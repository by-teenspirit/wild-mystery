// ════════════════════════════════════════════════════════════════════
//  src/navigateur/refuge.ts
//
//  Le refuge de Rhode, vu de la page : relire ce que la base rend,
//  dire ce qui empêche une adoption, et écrire la demande dans la
//  réponse. Aucun DOM.
// ════════════════════════════════════════════════════════════════════

import { ecrireLaDemande, lireLaDemande } from "../domaine/refuge.ts";
export { moisDit } from "../domaine/refuge.ts";
import type { Palier } from "../domaine/miracle.ts";

export type OffreDeLaPage = {
  readonly id: string;
  readonly palier: Palier;
  readonly especeId: number;
  readonly espece: string;
  readonly niveau: number;
  readonly prix: number;
  readonly adoptee: boolean;
  readonly adopteePar: string | null;
};

export type LeRefuge = { readonly mois: string; readonly offres: readonly OffreDeLaPage[] };

export type MonRefuge = {
  readonly palier: Palier;
  readonly pokedollars: number;
  readonly adopteCeMois: boolean;
};

const entier = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) ? v : null;
const palierDe = (v: unknown): Palier | null => v === 1 || v === 2 || v === 3 ? v : null;

/** `refuge_du_mois`, relu. Une offre abîmée est laissée de côté : le
 *  reste du refuge s'affiche quand même. */
export function lireLeRefuge(brut: unknown): LeRefuge | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  if (typeof o.mois !== "string" || !Array.isArray(o.offres)) return null;
  return {
    mois: o.mois,
    offres: o.offres.flatMap((l): OffreDeLaPage[] => {
      const x = (l ?? {}) as Record<string, unknown>;
      const palier = palierDe(x.palier);
      const [especeId, niveau, prix] = [entier(x.especeId), entier(x.niveau), entier(x.prix)];
      if (
        typeof x.id !== "string" || x.id === "" || palier === null || especeId === null ||
        niveau === null || prix === null || typeof x.espece !== "string"
      ) return [];
      return [{
        id: x.id,
        palier,
        especeId,
        espece: x.espece,
        niveau,
        prix,
        adoptee: x.adoptee === true,
        adopteePar: typeof x.adopteePar === "string" && x.adopteePar !== ""
          ? x.adopteePar
          : null,
      }];
    }),
  };
}

/** `mon_refuge`, relu. */
export function lireMonRefuge(brut: unknown): MonRefuge | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const palier = palierDe(o.palier);
  const argent = entier(o.pokedollars);
  if (palier === null || argent === null) return null;
  return { palier, pokedollars: argent, adopteCeMois: o.adopteCeMois === true };
}

export type Empechement = "ADOPTEE" | "PALIER" | "ARGENT" | "DEJA";

/** Ce qui empêche d'adopter, ou `null`. Dans l'ordre où la base refuse :
 *  la page ne promet rien que la relève dirait non. */
export function empechement(o: OffreDeLaPage, moi: MonRefuge): Empechement | null {
  if (o.adoptee) return "ADOPTEE";
  if (o.palier > moi.palier) return "PALIER";
  if (moi.adopteCeMois) return "DEJA";
  if (moi.pokedollars < o.prix) return "ARGENT";
  return null;
}

export const ruban = (n: number): string => `${n.toLocaleString("fr-FR")} ₽`;

/** Le mot court sous une carte. */
export function pourquoiPas(o: OffreDeLaPage, e: Empechement | null): string {
  switch (e) {
    case "ADOPTEE":
      return o.adopteePar === null ? "adopté" : `adopté par ${o.adopteePar}`;
    case "PALIER":
      return `palier ${o.palier}`;
    case "DEJA":
      return `niv. ${o.niveau} · ${ruban(o.prix)}`;
    case "ARGENT":
      return `${ruban(o.prix)} · trop cher`;
    default:
      return `niv. ${o.niveau} · ${ruban(o.prix)}`;
  }
}

/** La phrase entière, quand on clique quand même. */
export function erreurPour(o: OffreDeLaPage, e: Empechement, moi: MonRefuge): string {
  switch (e) {
    case "ADOPTEE":
      return o.adopteePar === null
        ? `${o.espece} a déjà été adopté.`
        : `${o.espece} a déjà été adopté par ${o.adopteePar}.`;
    case "PALIER":
      return `${o.espece} attend un dresseur du palier ${o.palier} : tu es au palier ${moi.palier}.`;
    case "DEJA":
      return "Tu as déjà adopté ce mois-ci : reviens le mois prochain.";
    case "ARGENT":
      return `${o.espece} coûte ${ruban(o.prix)}, et tu as ${ruban(moi.pokedollars)}.`;
  }
}

/** La phrase lisible qui accompagne le marqueur dans le message. */
export function phraseDeLaDemande(espece: string): string {
  return `J'adopte ${espece} au refuge.`;
}

const MARQUEUR = /\[\[WM-REFUGE:[^\]]*\]\]/g;

/** La réponse, avec CETTE demande et aucune autre : on n'adopte qu'une
 *  fois par mois. Ce que le joueur a écrit autour reste. */
export function avecLaDemande(texte: string, o: OffreDeLaPage): string {
  const sans = sansLaDemande(texte);
  const demande = `${phraseDeLaDemande(o.espece)}\n${
    ecrireLaDemande({ offreId: o.id, especeId: o.especeId, palier: o.palier })
  }`;
  return sans === "" ? demande : `${sans}\n\n${demande}`;
}

export function sansLaDemande(texte: string): string {
  return texte
    .replace(/J'adopte [^\n]* au refuge\.\n?(?=\[\[WM-REFUGE:)/g, "")
    .replace(MARQUEUR, "")
    .trim();
}

/** L'offre que la réponse demande, ou `null`. */
export function offreDeLaReponse(texte: string): string | null {
  const d = lireLaDemande(texte);
  return d === null || d === "illisible" ? null : d.offreId;
}
