// ════════════════════════════════════════════════════════════════════
//  src/navigateur/stats-d-ecriture.ts
//
//  « On aime bien quand ça donne le nombre de mots qu'on a écrit. On
//  aime bien se donner des objectifs d'écriture aussi. Et avoir des
//  stats (plus bas ou dans un sous-onglet). » — 27 décembre.
//
//  Ce que rend `mes_stats_d_ecriture` (0187), lu et remis d'aplomb, et
//  ce qu'il faut pour dessiner les barres. Pur : mesuré à part.
// ════════════════════════════════════════════════════════════════════

export type JourEcrit = {
  readonly jour: string;
  readonly mots: number;
  readonly envois: number;
};
export type MoisEcrit = { readonly mois: string; readonly mots: number };

export type StatsDEcriture = {
  readonly aujourdhui: string;
  readonly jours: readonly JourEcrit[];
  readonly mois: readonly MoisEcrit[];
  readonly serie: number;
  /** Les jours des sept derniers où quelque chose est parti. */
  readonly semaine: readonly string[];
  readonly total: {
    readonly mots: number;
    readonly envois: number;
    readonly sprints: number;
    readonly depuis: string | null;
    readonly meilleur: { readonly mots: number; readonly minutes: number } | null;
  };
};

const entier = (v: unknown): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function lireLesStats(brut: unknown): StatsDEcriture | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const total = (o.total ?? {}) as Record<string, unknown>;
  const meilleur = total.meilleur as Record<string, unknown> | null | undefined;
  const jours = Array.isArray(o.jours) ? o.jours : [];
  const mois = Array.isArray(o.mois) ? o.mois : [];
  return {
    aujourdhui: typeof o.aujourdhui === "string" && DATE.test(o.aujourdhui) ? o.aujourdhui : "",
    jours: jours.flatMap((j: Record<string, unknown>) =>
      typeof j?.jour === "string" && DATE.test(j.jour)
        ? [{ jour: j.jour, mots: entier(j.mots), envois: entier(j.envois) }]
        : []
    ),
    mois: mois.flatMap((m: Record<string, unknown>) =>
      typeof m?.mois === "string" && /^\d{4}-\d{2}$/.test(m.mois)
        ? [{ mois: m.mois, mots: entier(m.mots) }]
        : []
    ),
    serie: entier(o.serie),
    semaine: Array.isArray(o.semaine)
      ? o.semaine.filter((d): d is string => typeof d === "string" && DATE.test(d))
      : [],
    total: {
      mots: entier(total.mots),
      envois: entier(total.envois),
      sprints: entier(total.sprints),
      depuis: typeof total.depuis === "string" ? total.depuis : null,
      meilleur: meilleur !== null && typeof meilleur === "object" && meilleur !== undefined
        ? { mots: entier(meilleur.mots), minutes: entier(meilleur.minutes) }
        : null,
    },
  };
}

const MOIS_COURTS = [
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
const MOIS_LONGS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];

/** « 27 déc. », pour l'axe. */
export function jourCourt(iso: string): string {
  const [, m, j] = iso.split("-").map(Number);
  return `${j} ${MOIS_COURTS[m - 1] ?? ""}`;
}

/** « dimanche 27 décembre », pour la bulle et le tableau. */
export function jourLong(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  return `${JOURS[d.getUTCDay()]} ${j} ${MOIS_LONGS[m - 1] ?? ""}`;
}

export function moisLong(cle: string): string {
  const [a, m] = cle.split("-").map(Number);
  return `${MOIS_LONGS[m - 1] ?? ""} ${a}`;
}

export function moisCourt(cle: string): string {
  const [, m] = cle.split("-").map(Number);
  return MOIS_COURTS[m - 1] ?? "";
}

/** Le lundi de la semaine d'une date (semaine à la française). */
export function lundiDe(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  const decale = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - decale);
  return d.toISOString().slice(0, 10);
}

export type Barre = {
  readonly cle: string;
  readonly mots: number;
  /** 0 à 100, la hauteur relative au plus haut. */
  readonly part: number;
  readonly axe: string;
  readonly bulle: string;
  /** Vrai pour la semaine (ou le mois) en cours : la barre est plus foncée. */
  readonly enCours: boolean;
};

export function nombre(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
}

/** Les barres des trente jours, ou des douze mois. */
export function barres(s: StatsDEcriture, vue: "jours" | "mois"): Barre[] {
  if (vue === "jours") {
    const max = Math.max(1, ...s.jours.map((j) => j.mots));
    const lundi = s.aujourdhui !== "" ? lundiDe(s.aujourdhui) : "";
    return s.jours.map((j) => ({
      cle: j.jour,
      mots: j.mots,
      part: Math.round((j.mots / max) * 100),
      axe: jourCourt(j.jour),
      bulle: `${jourLong(j.jour)} : ${nombre(j.mots)} mot${j.mots > 1 ? "s" : ""}` +
        (j.envois > 0 ? `, ${j.envois} envoi${j.envois > 1 ? "s" : ""}` : ""),
      enCours: lundi !== "" && j.jour >= lundi,
    }));
  }
  const max = Math.max(1, ...s.mois.map((m) => m.mots));
  const dernier = s.mois[s.mois.length - 1]?.mois;
  return s.mois.map((m) => ({
    cle: m.mois,
    mots: m.mots,
    part: Math.round((m.mots / max) * 100),
    axe: moisCourt(m.mois),
    bulle: `${moisLong(m.mois)} : ${nombre(m.mots)} mot${m.mots > 1 ? "s" : ""}`,
    enCours: m.mois === dernier,
  }));
}

/** La part d'un objectif, bornée à 100. Nulle sans objectif. */
export function part(fait: number, vise: number | undefined): number {
  if (vise === undefined || vise <= 0) return 0;
  return Math.min(100, Math.round((fait / vise) * 100));
}

/** Ce qui reste à faire pour un objectif, en une phrase. */
export function direCeQuiReste(
  fait: number,
  vise: number | undefined,
  unite: "mot" | "réponse",
): string {
  if (vise === undefined || vise <= 0) return "Pas d'objectif posé.";
  const reste = vise - fait;
  if (reste <= 0) return "Objectif atteint.";
  return `Encore ${nombre(reste)} ${unite}${reste > 1 ? "s" : ""}.`;
}

/** Les sept derniers jours, du plus ancien à aujourd'hui, écrits ou non. */
export function septJours(s: StatsDEcriture): Array<{ jour: string; ecrit: boolean }> {
  if (s.aujourdhui === "") return [];
  const [a, m, j] = s.aujourdhui.split("-").map(Number);
  const sortie: Array<{ jour: string; ecrit: boolean }> = [];
  for (let n = 6; n >= 0; n--) {
    const d = new Date(Date.UTC(a, m - 1, j - n));
    const iso = d.toISOString().slice(0, 10);
    sortie.push({ jour: iso, ecrit: s.semaine.includes(iso) });
  }
  return sortie;
}
