// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/miracles.ts
//
//  Les sujets d'échange miracle, lus dans `data/miracles.json`. Le
//  pendant de `marches.ts`, et la même exigence : un fichier mal écrit
//  LÈVE, il ne rend pas une liste vide. Ne pas savoir où lire n'est pas
//  « il n'y a rien à lire ».
// ════════════════════════════════════════════════════════════════════

const FICHIER = "data/miracles.json";

type LecteurDeTexte = (url: string) => Promise<string>;

export class MiraclesIllisibles extends Error {
  constructor(quoi: string) {
    super(`${FICHIER} : ${quoi}`);
    this.name = "MiraclesIllisibles";
  }
}

export function miraclesDepuis(texte: string): readonly number[] {
  let lu: unknown;
  try {
    lu = JSON.parse(texte);
  } catch {
    throw new MiraclesIllisibles("JSON illisible");
  }
  const liste = (lu as { miracles?: unknown } | null)?.miracles;
  if (!Array.isArray(liste)) throw new MiraclesIllisibles("« miracles » doit être une liste");
  return liste.map((l: unknown, i) => {
    const id = (l as { sujetId?: unknown } | null)?.sujetId;
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
      throw new MiraclesIllisibles(`miracles[${i}].sujetId : entier positif attendu`);
    }
    return id;
  }).filter((id, i, tous) => tous.indexOf(id) === i);
}

export class MiraclesEnFichier {
  constructor(
    private readonly lire: LecteurDeTexte,
    private readonly racine = "",
  ) {}

  async sujets(): Promise<readonly number[]> {
    return miraclesDepuis(await this.lire(this.racine + FICHIER));
  }
}
