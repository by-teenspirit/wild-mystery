// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/demandes-de-rp.ts — où lire les demandes de RP
//
//  `data/demandes-de-rp.json`, servi avec le reste du dépôt : un sujet
//  s'ajoute par une ligne, sans toucher au code.
// ════════════════════════════════════════════════════════════════════
import type { SujetsDesDemandesDeRp } from "../../application/ports.ts";

const FICHIER = "data/demandes-de-rp.json";

type LecteurDeTexte = (url: string) => Promise<string>;

export class SujetsDeDemandesIllisibles extends Error {
  constructor(quoi: string) {
    super(`${FICHIER} : ${quoi}`);
    this.name = "SujetsDeDemandesIllisibles";
  }
}

export function sujetsDeDemandesDepuis(texte: string): readonly number[] {
  let lu: unknown;
  try {
    lu = JSON.parse(texte);
  } catch {
    throw new SujetsDeDemandesIllisibles("JSON illisible");
  }
  const liste = (lu as { sujets?: unknown } | null)?.sujets;
  if (!Array.isArray(liste)) {
    throw new SujetsDeDemandesIllisibles("« sujets » doit être une liste");
  }
  return liste.map((l: unknown, i) => {
    const id = (l as { sujetId?: unknown } | null)?.sujetId;
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new SujetsDeDemandesIllisibles(`sujets[${i}].sujetId : entier positif attendu`);
    }
    return id;
  }).filter((id, i, tous) => tous.indexOf(id) === i);
}

export class SujetsDeDemandesEnFichier implements SujetsDesDemandesDeRp {
  constructor(
    private readonly lire: LecteurDeTexte,
    private readonly racine = "",
  ) {}

  async sujets(): Promise<readonly number[]> {
    return sujetsDeDemandesDepuis(await this.lire(this.racine + FICHIER));
  }
}
