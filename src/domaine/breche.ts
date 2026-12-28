// ════════════════════════════════════════════════════════════════════
//  src/domaine/breche.ts
//  Ce qui sort d'une brèche (0180, pour la V2).
//
//  COUCHE DOMAINE : des fonctions pures.
//
//  UNE BRÈCHE EST UNE TABLE DE RENCONTRE, comme celle d'une zone : le
//  tirage, le combat et la capture sont ceux de tous les jours.
// ════════════════════════════════════════════════════════════════════
import type { EntreeDeTable, Rarete } from "./rencontre.ts";

export type RegionDeBreche = "alola" | "galar" | "hisui";

export const NOM_DE_REGION: Readonly<Record<RegionDeBreche, string>> = {
  alola: "Alola",
  galar: "Galar",
  hisui: "Hisui",
};

export function estUneRegion(v: unknown): v is RegionDeBreche {
  return v === "alola" || v === "galar" || v === "hisui";
}

export type FormeDAilleurs = { readonly especeId: number; readonly stade: number | null };

/*  LA MÊME PONDÉRATION QUE LES ZONES (6/3/1) : une forme de base est
 *  commune, une évolution finale rare. Et les niveaux d'une zone facile,
 *  1 à 20 — une forme évoluée n'y sort pas au niveau 3. */
const PAR_STADE: Readonly<
  Record<number, { poids: number; rarete: Rarete; min: number; max: number }>
> = {
  1: { poids: 6, rarete: "commun", min: 5, max: 20 },
  2: { poids: 3, rarete: "peu commun", min: 15, max: 20 },
  3: { poids: 1, rarete: "rare", min: 18, max: 20 },
};

/** La table d'une région. Les pourcentages font 100 : la dernière entrée
 *  absorbe l'arrondi, comme dans `data/faune/`. */
export function tableDeLaBreche(formes: readonly FormeDAilleurs[]): EntreeDeTable[] {
  const lignes = formes.map((f) => ({ f, s: PAR_STADE[f.stade ?? 1] ?? PAR_STADE[3] }));
  const total = lignes.reduce((t, { s }) => t + s.poids, 0);
  let reste = 100;
  return lignes.map(({ f, s }, i) => {
    const juste = i === lignes.length - 1
      ? Math.round(reste * 1e4) / 1e4
      : Math.round((s.poids / total) * 1e6) / 1e4;
    reste -= juste;
    return {
      especeId: f.especeId,
      pourcentage: juste,
      niveauMin: s.min,
      niveauMax: s.max,
      rarete: s.rarete,
    };
  });
}

/** Ce qui peut naître d'un œuf trouvé dans une brèche : les formes de
 *  BASE de la région, à parts égales. Raichu d'Alola n'y est pas : son
 *  œuf donnerait un Pikachu ordinaire. */
export function tableDesOeufs(formes: readonly FormeDAilleurs[]): EntreeDeTable[] {
  return tableDeLaBreche(formes.filter((f) => f.stade === 1));
}

/** « encore 5 jours », « encore 3 heures », « elle se referme ». */
export function tempsQuiReste(fermeLe: Date, maintenant: Date): string {
  const heures = (fermeLe.getTime() - maintenant.getTime()) / 3_600_000;
  if (heures < 1) return "Elle se referme dans moins d'une heure";
  if (heures < 24) {
    const h = Math.floor(heures);
    return `Encore ${h} heure${h > 1 ? "s" : ""}`;
  }
  const j = Math.floor(heures / 24);
  return `Encore ${j} jour${j > 1 ? "s" : ""}`;
}
