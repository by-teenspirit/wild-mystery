// ════════════════════════════════════════════════════════════════════
//  src/navigateur/palier-du-carnet.ts
//  Où en est la personne avant le palier suivant. Pur : ni DOM, ni réseau.
//
//  LA BASE COMPTE ET DÉCIDE (`palier_du_joueur`, 0185) ; ici on lit sa
//  réponse et on écrit les phrases. Le carnet et le panneau du staff
//  montrent la même.
// ════════════════════════════════════════════════════════════════════

export type ObjectifSuivi = {
  readonly clef: string;
  readonly titre: string;
  readonly genre: "commun" | "groupe" | "mission";
  /** Nuls pour une mission : elle est faite ou elle ne l'est pas. */
  readonly vaut: number | null;
  readonly seuil: number | null;
  readonly fait: boolean;
};

export type PalierSuivi = {
  readonly palier: number;
  readonly vers: number;
  readonly auPlusTot: Date;
  readonly coupDePouce: Date;
  readonly faits: number;
  readonly objectifs: readonly ObjectifSuivi[];
};

const nombre = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/** La réponse de `palier_du_joueur`. Nulle au palier 3, avant la
 *  validation, ou quand elle est illisible : dans les trois cas il n'y a
 *  rien à montrer. */
export function palierDepuis(brut: unknown): PalierSuivi | null {
  if (typeof brut !== "object" || brut === null) return null;
  const b = brut as Record<string, unknown>;
  const palier = nombre(b.palier);
  const vers = nombre(b.vers);
  const auPlusTot = new Date(String(b.auPlusTot ?? ""));
  const coupDePouce = new Date(String(b.coupDePouce ?? ""));
  if (
    palier === null || vers === null || !Array.isArray(b.objectifs) ||
    Number.isNaN(auPlusTot.getTime()) || Number.isNaN(coupDePouce.getTime())
  ) return null;
  const objectifs: ObjectifSuivi[] = [];
  for (const o of b.objectifs as Record<string, unknown>[]) {
    const genre = o?.genre;
    if (
      typeof o?.clef !== "string" || typeof o.titre !== "string" ||
      (genre !== "commun" && genre !== "groupe" && genre !== "mission")
    ) return null;
    objectifs.push({
      clef: o.clef,
      titre: o.titre,
      genre,
      vaut: nombre(o.vaut),
      seuil: nombre(o.seuil),
      fait: o.fait === true,
    });
  }
  return {
    palier,
    vers,
    auPlusTot,
    coupDePouce,
    faits: objectifs.filter((o) => o.fait).length,
    objectifs,
  };
}

/** « 12 / 15 », ou ce qu'on dit d'une mission. Un objectif fait dit
 *  « fait » : sa mesure a pu redescendre, lui non. */
export function compteDe(o: ObjectifSuivi): string {
  if (o.fait) return "fait";
  if (o.vaut === null || o.seuil === null) return "à faire";
  const n = (x: number) => x.toLocaleString("fr-FR").replace(/\u202f/g, " ");
  return `${n(o.vaut)} / ${n(o.seuil)}`;
}

/** La part remplie, sur cent. */
export function partDe(o: ObjectifSuivi): number {
  if (o.fait) return 100;
  if (o.vaut === null || o.seuil === null || o.seuil <= 0) return 0;
  return Math.min(100, Math.floor((o.vaut / o.seuil) * 100));
}

const leJour = (d: Date): string =>
  new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  }).format(d).replace(/^1 /, "1er ");

/** Ce qu'il manque, en une phrase. */
export function motDuDelai(p: PalierSuivi, maintenant: Date): string {
  const reste = p.objectifs.length - p.faits;
  const assez = reste === 0 || (maintenant >= p.coupDePouce && p.faits >= 8);
  if (maintenant < p.auPlusTot) {
    return assez
      ? `Tout est fait. Le palier ${p.vers} s'ouvre le ${leJour(p.auPlusTot)}.`
      : `Le palier ${p.vers} s'ouvre au plus tôt le ${leJour(p.auPlusTot)}.`;
  }
  if (assez) return `Tout est prêt : le palier ${p.vers} s'ouvre au prochain passage du jeu.`;
  if (maintenant >= p.coupDePouce) {
    return "Tu joues depuis longtemps : 8 objectifs sur 10 suffisent maintenant.";
  }
  return `Le palier ${p.vers} s'ouvre dès que tout est fait. ` +
    `À partir du ${leJour(p.coupDePouce)}, 8 objectifs suffisent.`;
}
