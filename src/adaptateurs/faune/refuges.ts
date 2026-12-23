// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/refuges.ts
//
//  Les réglages du refuge (t215) : ses sujets et ses prix, lus dans
//  `data/refuges.json`, et les espèces qu'il accueille, lues dans
//  `data/starters.json` — des espèces de base de n'importe quelle
//  région, ni légendaires, ni fabuleuses, ni uniques, ni fossiles.
//
//  UN FICHIER MAL ÉCRIT LÈVE, il ne rend pas une liste vide.
// ════════════════════════════════════════════════════════════════════

import type { ReglagesDuRefuge } from "../../application/ports.ts";

const REFUGES = "data/refuges.json";
const STARTERS = "data/starters.json";

type LecteurDeTexte = (url: string) => Promise<string>;

export class RefugesIllisibles extends Error {
  constructor(fichier: string, quoi: string) {
    super(`${fichier} : ${quoi}`);
    this.name = "RefugesIllisibles";
  }
}

function json(fichier: string, texte: string): Record<string, unknown> {
  let lu: unknown;
  try {
    lu = JSON.parse(texte);
  } catch {
    throw new RefugesIllisibles(fichier, "JSON illisible");
  }
  if (lu === null || typeof lu !== "object" || Array.isArray(lu)) {
    throw new RefugesIllisibles(fichier, "objet attendu");
  }
  return lu as Record<string, unknown>;
}

const positif = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v > 0;

export function sujetsDepuis(texte: string): readonly number[] {
  const liste = json(REFUGES, texte).refuges;
  if (!Array.isArray(liste)) {
    throw new RefugesIllisibles(REFUGES, "« refuges » doit être une liste");
  }
  return liste.map((l: unknown, i) => {
    const id = (l as { sujetId?: unknown } | null)?.sujetId;
    if (!positif(id)) {
      throw new RefugesIllisibles(REFUGES, `refuges[${i}].sujetId : entier positif attendu`);
    }
    return id;
  }).filter((id, i, tous) => tous.indexOf(id) === i);
}

export function prixDepuis(texte: string): Readonly<Record<1 | 2 | 3, number>> {
  const p = json(REFUGES, texte).prix as Record<string, unknown> | undefined;
  const lu = [1, 2, 3].map((n) => p?.[String(n)]);
  if (!lu.every(positif)) {
    throw new RefugesIllisibles(REFUGES, "« prix » : un entier positif par palier, de 1 à 3");
  }
  return { 1: lu[0] as number, 2: lu[1] as number, 3: lu[2] as number };
}

export function especesDepuis(texte: string): readonly number[] {
  const liste = json(STARTERS, texte).especes;
  if (!Array.isArray(liste)) {
    throw new RefugesIllisibles(STARTERS, "« especes » doit être une liste");
  }
  return liste.map((e: unknown, i) => {
    const id = (e as { id?: unknown } | null)?.id;
    if (!positif(id)) {
      throw new RefugesIllisibles(STARTERS, `especes[${i}].id : entier positif attendu`);
    }
    return id;
  });
}

export class RefugesEnFichier implements ReglagesDuRefuge {
  constructor(
    private readonly lire: LecteurDeTexte,
    private readonly racine = "",
  ) {}

  async sujets(): Promise<readonly number[]> {
    return sujetsDepuis(await this.lire(this.racine + REFUGES));
  }

  async prix(): Promise<Readonly<Record<1 | 2 | 3, number>>> {
    return prixDepuis(await this.lire(this.racine + REFUGES));
  }

  async especes(): Promise<readonly number[]> {
    return especesDepuis(await this.lire(this.racine + STARTERS));
  }
}
