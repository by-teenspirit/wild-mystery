/*  Les œufs du joueur, tels que `mes_oeufs` (0131) les rend, et ce
    qu'on en dit dans le carnet et à la pension.

    « affiche les oeufs dans mes boîtes + dans la pension pour pouvoir
    les faire éclore de là-bas » — 22 décembre 2026.  */

import { estUneRegion, NOM_DE_REGION, type RegionDeBreche } from "../domaine/breche.ts";

export type OrigineDOeuf = "sauvage" | "elevage" | "mystere";

export type OeufDuJoueur = {
  readonly id: string;
  readonly origine: OrigineDOeuf;
  /** Le numéro de forum de la zone, pour un œuf sauvage. */
  readonly zoneId: number | null;
  /** L'espèce de la mère, pour un œuf d'élevage. */
  readonly mereEspeceId: number | null;
  readonly trouveLe: string | null;
  /** La région, pour un œuf trouvé dans une brèche (0193). */
  readonly region?: RegionDeBreche;
};

export type MesOeufs = {
  readonly oeufs: readonly OeufDuJoueur[];
  /** Un œuf par semaine, sept jours glissants. */
  readonly peutEclore: boolean;
  readonly joursAvantLaProchaine: number;
};

export const AUCUN_OEUF: MesOeufs = { oeufs: [], peutEclore: false, joursAvantLaProchaine: 0 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function entierOuRien(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;
}

/** Lit la réponse de `mes_oeufs` sans rien croire. Un œuf illisible est
 *  laissé de côté, les autres restent. */
export function lireMesOeufs(brut: unknown): MesOeufs {
  if (typeof brut !== "object" || brut === null) return AUCUN_OEUF;
  const o = brut as Record<string, unknown>;
  const liste = Array.isArray(o.oeufs) ? o.oeufs : [];
  const oeufs: OeufDuJoueur[] = [];
  for (const e of liste) {
    if (typeof e !== "object" || e === null) continue;
    const r = e as Record<string, unknown>;
    if (typeof r.id !== "string" || !UUID.test(r.id)) continue;
    if (r.origine !== "sauvage" && r.origine !== "elevage" && r.origine !== "mystere") continue;
    oeufs.push({
      id: r.id.toLowerCase(),
      origine: r.origine,
      zoneId: entierOuRien(r.zoneId),
      mereEspeceId: entierOuRien(r.mereEspeceId),
      trouveLe: typeof r.trouveLe === "string" ? r.trouveLe : null,
      ...(estUneRegion(r.region) ? { region: r.region } : {}),
    });
  }
  const jours = entierOuRien(o.joursAvantLaProchaine) ?? 0;
  return { oeufs, peutEclore: o.peutEclore === true, joursAvantLaProchaine: jours };
}

export type Noms = {
  readonly zone: (forumId: number) => string | null;
  readonly espece: (especeId: number) => string | null;
};

const TITRES: Record<OrigineDOeuf, string> = {
  sauvage: "Œuf sauvage",
  elevage: "Œuf d'élevage",
  mystere: "Œuf mystère",
};

export function titreDeLOeuf(o: OeufDuJoueur): string {
  return TITRES[o.origine];
}

/** D'où il vient : la zone d'un œuf sauvage, la mère d'un œuf
 *  d'élevage. `null` quand on ne sait pas le dire, plutôt qu'un numéro. */
export function provenanceDeLOeuf(o: OeufDuJoueur, noms: Noms): string | null {
  if (o.region !== undefined) return `Brèche vers ${NOM_DE_REGION[o.region]}`;
  if (o.origine === "sauvage" && o.zoneId !== null) return noms.zone(o.zoneId);
  if (o.origine === "elevage" && o.mereEspeceId !== null) {
    const mere = noms.espece(o.mereEspeceId);
    return mere === null ? null : `Mère : ${mere}`;
  }
  return null;
}

/** Comment la demande d'éclosion l'appelle : un œuf n'a pas de nom. */
export function nomDansLaDemande(o: OeufDuJoueur, noms: Noms): string {
  const base = `mon ${titreDeLOeuf(o).toLowerCase()}`;
  if (o.region !== undefined) return `${base} (brèche vers ${NOM_DE_REGION[o.region]})`;
  if (o.origine === "sauvage" && o.zoneId !== null) {
    const zone = noms.zone(o.zoneId);
    return zone === null ? base : `${base} (${zone})`;
  }
  if (o.origine === "elevage" && o.mereEspeceId !== null) {
    const mere = noms.espece(o.mereEspeceId);
    return mere === null ? base : `${base} (${mere})`;
  }
  return base;
}

/** Peut-on demander son éclosion, et sinon pourquoi.
 *
 *  L'ŒUF MYSTÈRE N'A PAS ENCORE DE RÈGLE : la relève ne sait pas quelle
 *  espèce en faire sortir, et refuserait la demande. On ne propose donc
 *  pas un bouton qui échouerait cinq minutes après. */
export function pourquoiPasEncore(o: OeufDuJoueur, mes: MesOeufs): string | null {
  if (o.origine === "mystere") return "Pas encore d'éclosion pour un œuf mystère.";
  if (!mes.peutEclore) {
    const n = mes.joursAvantLaProchaine;
    return n <= 1 ? "Prochaine éclosion demain." : `Prochaine éclosion dans ${n} jours.`;
  }
  return null;
}

const MOIS = [
  "janv.",
  "févr.",
  "mars",
  "avr.",
  "mai",
  "juin",
  "juil.",
  "août",
  "sept.",
  "oct.",
  "nov.",
  "déc.",
];

/** « Trouvé le 22 déc. » ; rien si la date est illisible. */
export function trouveLe(o: OeufDuJoueur): string | null {
  if (o.trouveLe === null) return null;
  const d = new Date(o.trouveLe);
  if (Number.isNaN(d.getTime())) return null;
  return `Trouvé le ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}`;
}

/** Les noms de zones de `data/zones.json`, par numéro de forum. */
export function nomsDeZones(brut: unknown): Map<number, string> {
  const noms = new Map<number, string>();
  if (typeof brut !== "object" || brut === null) return noms;
  const zones = (brut as Record<string, unknown>).zones;
  if (!Array.isArray(zones)) return noms;
  for (const z of zones) {
    if (typeof z !== "object" || z === null) continue;
    const r = z as Record<string, unknown>;
    const id = entierOuRien(r.forumId);
    if (id !== null && typeof r.nom === "string" && r.nom !== "") noms.set(id, r.nom);
  }
  return noms;
}
