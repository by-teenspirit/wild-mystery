// ════════════════════════════════════════════════════════════════════
//  src/domaine/refuge.ts
//
//  Le refuge de Rhode (t215) : chaque mois, huit Pokémon par palier,
//  qu'on adopte en payant. Une adoption par personnage et par mois.
//
//  ── LES RÈGLES, TRANCHÉES PAR CALLISTA LE 23 DÉCEMBRE ───────────────
//
//  · des espèces de base de n'importe quelle région : la liste des
//    starters (ni légendaire, ni fabuleux, ni unique, ni fossile) ;
//  · huit par palier, et un prix par palier ;
//  · le niveau est celui de la zone de l'espèce si elle vit à Rhode,
//    sinon celui du palier ;
//  · le sexe et l'éclat sont tirés à l'adoption.
//
//  CE FICHIER TIENT CE QUI SE CALCULE : le marqueur, les offres du mois
//  et le tirage d'une adoption. Ce qui se vérifie contre la base — le
//  palier, l'argent, le premier arrivé, une par mois — vit dans
//  `refuge_adopter`.
// ════════════════════════════════════════════════════════════════════

import { entreBornes, graineDepuis, suiteAleatoire } from "./alea.ts";
import { type Palier, PALIERS, type TableDeZone } from "./miracle.ts";
import { type NatureDePokemon, tirerLaNature } from "./oeuf.ts";
import { type LesTraits, type Sexe, tirerUneRencontre } from "./rencontre.ts";

export const PAR_PALIER = 8;

// ── le marqueur ─────────────────────────────────────────────────────

export type DemandeDuRefuge = {
  readonly offreId: string;
  readonly especeId: number;
  readonly palier: Palier;
};

/** `null` : pas de marqueur. « illisible » : un marqueur qu'on ne sait
 *  pas lire, et le joueur attend quand même une réponse. */
export type LectureDuRefuge = DemandeDuRefuge | "illisible" | null;

const MARQUEUR = /\[\[WM-REFUGE:([^\]]*)\]\]/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ecrireLaDemande(d: DemandeDuRefuge): string {
  return `[[WM-REFUGE:${d.offreId},${d.especeId},${d.palier}]]`;
}

/** La demande d'un message. UNE PAR MESSAGE : on n'adopte qu'une fois
 *  par mois, le premier marqueur compte. */
export function lireLaDemande(texte: string): LectureDuRefuge {
  const m = MARQUEUR.exec(texte);
  if (m === null) return null;
  const [offreId, espece, palier] = m[1].split(",");
  const especeId = /^\d{1,5}$/.test(espece ?? "") ? Number(espece) : 0;
  const p = Number(palier);
  if (!UUID.test(offreId) || especeId < 1 || !PALIERS.includes(p as Palier)) {
    return "illisible";
  }
  return { offreId: offreId.toLowerCase(), especeId, palier: p as Palier };
}

// ── les offres du mois ──────────────────────────────────────────────

export type Bornes = { readonly min: number; readonly max: number };

export type OffreTiree = {
  readonly palier: Palier;
  readonly rang: number;
  readonly especeId: number;
  readonly niveau: number;
  readonly prix: number;
};

export class RefugeTropPetit extends Error {
  constructor(especes: number) {
    super(`le refuge a besoin de ${PAR_PALIER * PALIERS.length} espèces, il en a ${especes}`);
    this.name = "RefugeTropPetit";
  }
}

/** Les bornes de niveau d'une espèce pour un palier.
 *
 *  ── « ZONE SI ELLE EXISTE, SINON PALIER » ───────────────────────────
 *
 *  La zone du même palier d'abord ; sinon la première zone où elle vit,
 *  du palier le plus bas au plus haut ; sinon l'étendue de toutes les
 *  zones du palier. */
export function bornesDuNiveau(
  zones: readonly TableDeZone[],
  especeId: number,
  palier: Palier,
): Bornes {
  const ordre = [palier, ...PALIERS.filter((p) => p !== palier)];
  for (const p of ordre) {
    for (const z of zones) {
      if (z.palier !== p) continue;
      const e = z.table.find((t) => t.especeId === especeId);
      if (e !== undefined) return { min: e.niveauMin, max: e.niveauMax };
    }
  }
  const siennes = zones.filter((z) => z.palier === palier).flatMap((z) => z.table);
  if (siennes.length === 0) return { min: 1, max: 1 };
  return {
    min: Math.min(...siennes.map((e) => e.niveauMin)),
    max: Math.max(...siennes.map((e) => e.niveauMax)),
  };
}

/** Les huit de chaque palier, pour un mois (`AAAA-MM-01`).
 *
 *  ── LE TIRAGE EST FIGÉ AU MOIS ──────────────────────────────────────
 *
 *  Une relève qui repasse retire exactement les mêmes : la base n'en
 *  garde qu'un jeu par mois, et c'est le même. AUCUNE ESPÈCE DEUX FOIS
 *  dans un même mois, tous paliers confondus. */
export function tirerLesOffres(
  mois: string,
  especes: readonly number[],
  zones: readonly TableDeZone[],
  prix: Readonly<Record<Palier, number>>,
): readonly OffreTiree[] {
  const restantes = [...new Set(especes)].sort((a, b) => a - b);
  if (restantes.length < PAR_PALIER * PALIERS.length) {
    throw new RefugeTropPetit(restantes.length);
  }
  const offres: OffreTiree[] = [];
  for (const palier of PALIERS) {
    const hasard = suiteAleatoire(graineDepuis(`refuge:${mois}:${palier}`));
    for (let rang = 1; rang <= PAR_PALIER; rang++) {
      const i = entreBornes(hasard(), 0, restantes.length - 1);
      const [especeId] = restantes.splice(i, 1);
      const b = bornesDuNiveau(zones, especeId, palier);
      offres.push({
        palier,
        rang,
        especeId,
        niveau: entreBornes(hasard(), b.min, b.max),
        prix: prix[palier],
      });
    }
  }
  return offres;
}

// ── l'adoption ──────────────────────────────────────────────────────

export type TirageDAdoption = {
  readonly sexe: Sexe;
  readonly chromatique: boolean;
  readonly talentId: number;
  readonly nature: NatureDePokemon;
};

/** Ce que l'adopté apporte de lui : son sexe, son éclat, son talent et
 *  sa nature. Le niveau n'en est pas : c'est celui de l'offre. La
 *  graine est le message, comme pour une rencontre : une
 *  relève qui relit la demande tire la même chose. */
export function tirerLAdoption(
  messageId: number,
  especeId: number,
  traits: LesTraits = () => null,
): TirageDAdoption {
  const graine = `refuge:${messageId}`;
  const r = tirerUneRencontre(
    [{ especeId, pourcentage: 100, niveauMin: 1, niveauMax: 1, rarete: "commun" }],
    graine,
    traits,
  );
  return {
    sexe: r.sexe,
    chromatique: r.chromatique,
    talentId: r.talentId,
    nature: tirerLaNature(suiteAleatoire(graineDepuis(`${graine}:nature`))()),
  };
}

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/** « décembre », depuis `2026-12-01`. Le Maître du Jeu et la page
 *  disent le même mot. */
export function moisDit(mois: string): string {
  return MOIS[Number(mois.slice(5, 7)) - 1] ?? "ce mois-ci";
}
