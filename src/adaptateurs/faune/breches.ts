// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/breches.ts
//  Les réglages des brèches, lus dans `data/breches.json`, et ce qui en
//  sort, lu dans `data/hors-nature.json`.
//
//  UN FICHIER MAL ÉCRIT LÈVE, il n'allume rien.
// ════════════════════════════════════════════════════════════════════
import type { CatalogueDesBreches, ReglagesDesBreches } from "../../application/ports.ts";
import type { RegionDeBreche } from "../../domaine/breche.ts";

export class BrechesIllisibles extends Error {
  constructor(quoi: string) {
    super(`data/breches.json : ${quoi}`);
    this.name = "BrechesIllisibles";
  }
}

const REGIONS: readonly string[] = ["alola", "galar", "hisui"];

/** Les réglages, sans les stades : ceux-là vivent dans la faune. */
export function reglagesDepuis(
  brut: unknown,
  horsNature: unknown,
): Omit<ReglagesDesBreches, "regions"> & {
  readonly regions: readonly { clef: RegionDeBreche; nom: string; formes: readonly number[] }[];
} {
  const o = brut as Record<string, unknown> | null;
  if (o === null || typeof o !== "object") throw new BrechesIllisibles("objet attendu");
  const nombre = (clef: string): number => {
    const v = o[clef];
    if (typeof v !== "number" || !Number.isInteger(v) || v < 1) {
      throw new BrechesIllisibles(`« ${clef} » : entier positif attendu`);
    }
    return v;
  };
  const especes = (horsNature as { especes?: unknown } | null)?.especes;
  if (!Array.isArray(especes)) throw new BrechesIllisibles("data/hors-nature.json illisible");
  const formes = especes.filter((e) => e?.origine === "breche") as {
    id: number;
    nom: string;
  }[];
  if (!Array.isArray(o.regions)) throw new BrechesIllisibles("« regions » : liste attendue");
  const regions = o.regions.map((r) => {
    if (
      !REGIONS.includes(r?.clef) || typeof r.nom !== "string" || typeof r.marque !== "string"
    ) {
      throw new BrechesIllisibles(`région illisible : ${JSON.stringify(r)}`);
    }
    const siennes = formes.filter((f) => f.nom.endsWith(` ${r.marque}`)).map((f) => f.id);
    if (siennes.length === 0) throw new BrechesIllisibles(`${r.nom} : aucune forme`);
    return { clef: r.clef as RegionDeBreche, nom: r.nom as string, formes: siennes };
  });
  return {
    //  SEUL `true` ALLUME. Une clef absente ou mal écrite laisse éteint.
    actives: o.actives === true,
    jours: nombre("jours"),
    intervalle: nombre("intervalle"),
    entrees: nombre("entrees"),
    oeuf: nombre("oeuf"),
    regions,
  };
}

export class BrechesEnFichier implements CatalogueDesBreches {
  #lus: Promise<ReglagesDesBreches> | null = null;
  constructor(
    private readonly lire: (url: string) => Promise<string>,
    private readonly racine: string,
    private readonly faune: { stadeDe(especeId: number): Promise<number | null> },
  ) {}

  reglages(): Promise<ReglagesDesBreches> {
    this.#lus ??= this.#charger();
    return this.#lus;
  }

  async #charger(): Promise<ReglagesDesBreches> {
    const [b, h] = await Promise.all([
      this.lire(`${this.racine}data/breches.json`),
      this.lire(`${this.racine}data/hors-nature.json`),
    ]);
    const r = reglagesDepuis(JSON.parse(b), JSON.parse(h));
    return {
      ...r,
      regions: await Promise.all(r.regions.map(async (x) => ({
        ...x,
        formes: await Promise.all(x.formes.map(async (especeId) => ({
          especeId,
          stade: await this.faune.stadeDe(especeId),
        }))),
      }))),
    };
  }
}
