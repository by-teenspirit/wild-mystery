// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/marches.ts
//
//  Les sujets de marché, lus dans `data/marches.json`. Le pendant de
//  `laboratoires.ts`, et la même exigence : un fichier mal écrit LÈVE,
//  il ne rend pas une liste vide. Ne pas savoir où lire n'est pas « il
//  n'y a rien à lire ».
// ════════════════════════════════════════════════════════════════════

const FICHIER = "data/marches.json";

type LecteurDeTexte = (url: string) => Promise<string>;

export class MarchesIllisibles extends Error {
  constructor(quoi: string) {
    super(`${FICHIER} : ${quoi}`);
    this.name = "MarchesIllisibles";
  }
}

export function marchesDepuis(texte: string): readonly number[] {
  let lu: unknown;
  try {
    lu = JSON.parse(texte);
  } catch {
    throw new MarchesIllisibles("JSON illisible");
  }
  const liste = (lu as { marches?: unknown } | null)?.marches;
  if (!Array.isArray(liste)) throw new MarchesIllisibles("« marches » doit être une liste");
  return liste.map((l: unknown, i) => {
    const id = (l as { sujetId?: unknown } | null)?.sujetId;
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new MarchesIllisibles(`marches[${i}].sujetId : entier positif attendu`);
    }
    return id;
  }).filter((id, i, tous) => tous.indexOf(id) === i);
}

export class MarchesEnFichier {
  constructor(
    private readonly lire: LecteurDeTexte,
    private readonly racine = "",
  ) {}

  async sujets(): Promise<readonly number[]> {
    return marchesDepuis(await this.lire(this.racine + FICHIER));
  }
}
