// ════════════════════════════════════════════════════════════════════
//  src/navigateur/breche.ts
//  Les brèches, vues du forum (0180, pour la V2). Pur.
//
//  L'INTERRUPTEUR EST `data/breches.json`. `reglagesDuForum` rend `null`
//  quand il est éteint, et tout ce qui suit s'arrête là : pas d'appel à
//  la base, pas un mot à l'écran.
// ════════════════════════════════════════════════════════════════════

export type Forme = { readonly id: number; readonly nom: string };
export type RegionDuForum = {
  readonly clef: string;
  readonly nom: string;
  readonly formes: readonly Forme[];
};
export type ReglagesDuForum = {
  readonly entrees: number;
  readonly jours: number;
  readonly intervalle: number;
  readonly regions: readonly RegionDuForum[];
};

/** Éteintes, on n'a même pas besoin de `hors-nature.json`. */
export function sontAllumees(brut: unknown): boolean {
  return typeof brut === "object" && brut !== null &&
    (brut as { actives?: unknown }).actives === true;
}

export function reglagesDuForum(brut: unknown, horsNature: unknown): ReglagesDuForum | null {
  if (!sontAllumees(brut)) return null;
  const b = brut as Record<string, unknown>;
  const especes = (horsNature as { especes?: unknown } | null)?.especes;
  if (!Array.isArray(b.regions) || !Array.isArray(especes)) return null;
  const formes = especes.filter((e) => e?.origine === "breche");
  return {
    entrees: Number(b.entrees),
    jours: Number(b.jours),
    intervalle: Number(b.intervalle),
    regions: b.regions.map((r) => ({
      clef: String(r.clef),
      nom: String(r.nom),
      formes: formes.filter((f) => String(f.nom).endsWith(` ${r.marque}`)).map((f) => ({
        id: Number(f.id),
        //  « Goupix », pas « Goupix d'Alola » : la région est au-dessus.
        nom: String(f.nom).slice(0, -(String(r.marque).length + 1)),
      })),
    })),
  };
}

export type BrecheVue = {
  readonly region: RegionDuForum;
  readonly zoneId: number;
  readonly fermeLe: Date;
  /** Combien d'entrées déjà prises ; `null` sans session de jeu. */
  readonly prises: number | null;
  readonly attrapees: ReadonlySet<number>;
};

/** La réponse de `breche_ouverte`. `null` : aucune, ou illisible. */
export function brecheDepuis(brut: unknown, r: ReglagesDuForum): BrecheVue | null {
  if (typeof brut !== "object" || brut === null) return null;
  const b = brut as Record<string, unknown>;
  const region = r.regions.find((x) => x.clef === b.region);
  const fermeLe = new Date(String(b.fermeLe));
  if (
    region === undefined || typeof b.zoneId !== "number" || Number.isNaN(fermeLe.getTime())
  ) return null;
  return {
    region,
    zoneId: b.zoneId,
    fermeLe,
    prises: typeof b.prises === "number" ? b.prises : null,
    attrapees: new Set(
      Array.isArray(b.attrapees)
        ? b.attrapees.filter((x): x is number => typeof x === "number")
        : [],
    ),
  };
}

/** Ce que dit le bouton d'entrée, et s'il s'ouvre. */
export function motDesEntrees(prises: number | null, entrees: number): {
  readonly mot: string;
  readonly ouvert: boolean;
} {
  if (prises === null) return { mot: `${entrees} entrées par personnage`, ouvert: true };
  const reste = Math.max(0, entrees - prises);
  if (reste === 0) return { mot: "Tu as utilisé toutes tes entrées", ouvert: false };
  return {
    mot: `Il te reste ${reste} entrée${reste > 1 ? "s" : ""} sur ${entrees}`,
    ouvert: true,
  };
}
