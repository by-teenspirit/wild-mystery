// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/evenement.ts
//
//  La traduction entre l'événement du domaine et les deux colonnes de
//  la base (`type` et `charge`).
//
//  C'est le point le plus bête du projet et l'un des plus dangereux :
//  une clé mal orthographiée ici ne casse rien, elle fait juste
//  disparaître une capture. Alors deux précautions, et les tests qui
//  vont avec :
//
//  1. le trajet est vérifié dans les DEUX sens, pour les six variantes ;
//  2. une charge incomplète au retour **lève** au lieu de rendre un
//     événement à moitié rempli. Une ligne de registre illisible est un
//     bogue à voir, pas un zéro à verser.
// ════════════════════════════════════════════════════════════════════

import type { Evenement } from "../../domaine/cloture.ts";

export class LigneIllisible extends Error {
  constructor(type: string, charge: unknown) {
    super(`Ligne de registre illisible — type « ${type} », charge ${JSON.stringify(charge)}.`);
    this.name = "LigneIllisible";
  }
}

export type Colonnes = {
  readonly type: Evenement["type"];
  //  `boolean` EST ENTRÉ AVEC `chromatique` (1er décembre) : la colonne
  //  est du `jsonb`, et un vrai booléen s'y range comme un nombre. Le
  //  noter `1` aurait marché côté SQL — `('1')::boolean` est vrai —
  //  mais `charge->>'chromatique'` aurait rendu « 1 » à qui le relit à
  //  la main dans un litige.
  readonly charge: Record<string, number | string | boolean>;
};

/** L'événement, découpé en ses deux colonnes. Le `switch` est exhaustif
 *  sur le type de l'union : ajouter une variante au domaine sans la
 *  traiter ici ne compile pas. */
export function versColonnes(evenement: Evenement): Colonnes {
  switch (evenement.type) {
    case "croise":
      return {
        type: "croise",
        charge: {
          especeId: evenement.especeId,
          ...(evenement.rarete !== undefined ? { rarete: evenement.rarete } : {}),
        },
      };
    //  ── L'ŒUF PORTE SA ZONE, ET RIEN D'AUTRE ─────────────────────
    //
    //  Pas d'espèce : elle se tire à l'éclosion. Ce que le registre
    //  retient, c'est d'où il vient — la seule chose que l'œuf ne
    //  pourra plus dire tout seul dans six semaines.
    case "oeuf_trouve":
      return { type: "oeuf_trouve", charge: { zoneId: evenement.zoneId } };
    case "capture":
      //  ── LES CLÉS FACULTATIVES SONT LE PIÈGE DE CE FICHIER ────────
      //
      //  Son en-tête le dit : « une clé mal orthographiée ici ne casse
      //  rien, elle fait juste disparaître une capture ». Et il y a
      //  pire qu'une faute de frappe — une clé QU'ON OUBLIE D'ÉCRIRE.
      //  `chromatique` était dans l'événement du domaine depuis la
      //  0070 et n'était pas recopié ici : la charge sortait sans lui,
      //  donc un chromatique capturé perdait son éclat entre le combat
      //  et la boîte.
      //
      //  Les trois sont donc écrites, et SEULEMENT quand elles valent
      //  quelque chose : une clé `null` sur chaque capture alourdirait
      //  le registre pour dire l'ordinaire.
      return {
        type: "capture",
        charge: {
          especeId: evenement.especeId,
          niveau: evenement.niveau,
          ...(evenement.chromatique === true ? { chromatique: true } : {}),
          ...(evenement.sexe !== undefined ? { sexe: evenement.sexe } : {}),
          ...(evenement.talentId !== undefined && evenement.talentId > 0
            ? { talentId: evenement.talentId }
            : {}),
        },
      };
    case "xp":
      return { type: "xp", charge: { pokemonId: evenement.pokemonId, gain: evenement.gain } };
    case "objet_utilise":
      return {
        type: "objet_utilise",
        charge: { objetId: evenement.objetId, quantite: evenement.quantite },
      };
    case "objet_trouve":
      return {
        type: "objet_trouve",
        charge: { objetId: evenement.objetId, quantite: evenement.quantite },
      };
    case "pokedollars":
      return { type: "pokedollars", charge: { montant: evenement.montant } };
  }
}

function nombre(charge: Record<string, unknown>, cle: string, type: string): number {
  const v = charge[cle];
  if (typeof v !== "number" || !Number.isFinite(v)) throw new LigneIllisible(type, charge);
  return v;
}

function texte(charge: Record<string, unknown>, cle: string, type: string): string {
  const v = charge[cle];
  if (typeof v !== "string" || v === "") throw new LigneIllisible(type, charge);
  return v;
}

/** L'événement reconstruit depuis la base. Le type inconnu lève : une
 *  variante ajoutée à l'enum SQL sans l'être au domaine doit se voir. */
export function depuisColonnes(type: string, charge: unknown): Evenement {
  if (typeof charge !== "object" || charge === null || Array.isArray(charge)) {
    throw new LigneIllisible(type, charge);
  }
  const c = charge as Record<string, unknown>;
  switch (type) {
    case "croise":
      return {
        type,
        especeId: nombre(c, "especeId", type),
        ...(c.rarete === "peu commun" || c.rarete === "rare" ? { rarete: c.rarete } : {}),
      };
    case "capture":
      return {
        type,
        especeId: nombre(c, "especeId", type),
        niveau: nombre(c, "niveau", type),
        //  ── CE QUI MANQUAIT AU RETOUR ────────────────────────────
        //
        //  `chromatique` partait dans la charge depuis… aujourd'hui, et
        //  ne revenait pas : l'aller ne l'écrivait pas non plus. Donc
        //  depuis la 0070, le 23 novembre, AUCUN chromatique capturé
        //  n'arrivait chromatique dans la boîte — la clôture lit
        //  `effets->'captures'`, et les effets se calculent sur ce que
        //  CE fichier rend. L'éclat se perdait entre le combat et la
        //  boîte, sans un mot.
        //
        //  LES TROIS SONT FACULTATIVES ET LUES AVEC PRÉCAUTION : une
        //  ligne écrite avant aujourd'hui ne les porte pas, et une
        //  ligne illisible ne doit pas faire perdre la capture entière.
        ...(c.chromatique === true || c.chromatique === 1 ? { chromatique: true } : {}),
        ...(c.sexe === "m" || c.sexe === "f" ? { sexe: c.sexe } : {}),
        ...(typeof c.talentId === "number" && Number.isInteger(c.talentId) && c.talentId > 0
          ? { talentId: c.talentId }
          : {}),
      };
    case "xp":
      return { type, pokemonId: texte(c, "pokemonId", type), gain: nombre(c, "gain", type) };
    case "objet_utilise":
    case "objet_trouve":
      return {
        type,
        objetId: nombre(c, "objetId", type),
        quantite: nombre(c, "quantite", type),
      };
    case "pokedollars":
      return { type, montant: nombre(c, "montant", type) };
    //  L'ALLER EXISTAIT, PAS LE RETOUR : la clôture d'un sujet à œuf
    //  aurait levé ici, et le sujet serait resté ouvert (26 décembre).
    case "oeuf_trouve":
      return { type, zoneId: nombre(c, "zoneId", type) };
    default:
      throw new LigneIllisible(type, charge);
  }
}
