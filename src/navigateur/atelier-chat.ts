// ════════════════════════════════════════════════════════════════════
//  src/navigateur/atelier-chat.ts
//
//  Le chat de l'onglet Écrire et ses sprints communs (0192), en ce qui se
//  calcule : lire ce que rend `l_atelier`, et ranger les messages pour
//  l'affichage. Les mots de fin de sprint qui se suivent deviennent UN
//  classement — « comme le Sprinto bot sur Discord » (27 décembre).
// ════════════════════════════════════════════════════════════════════

export type MotDAtelier = {
  readonly id: number;
  readonly auteur: string;
  readonly pseudo: string;
  readonly genre: "mot" | "sprint";
  readonly texte: string;
  readonly sprintId: number | null;
  readonly mots: number | null;
  readonly le: string;
};

export type Sprinteur = {
  readonly joueurId: string;
  readonly pseudo: string;
  readonly mots: number | null;
};

export type SprintCommun = {
  readonly id: number;
  readonly lancePar: string;
  readonly pseudo: string;
  readonly debut: number;
  readonly fin: number;
  readonly minutes: number;
  readonly sprinteurs: readonly Sprinteur[];
};

export type SalonADeux = {
  readonly salon: string;
  readonly avec: string;
  readonly pseudo: string;
};
export type Trouve = {
  readonly joueurId: string;
  readonly pseudo: string;
  readonly salon: string;
};

export type Atelier = {
  readonly salon: string;
  readonly mots: readonly MotDAtelier[];
  readonly sprints: readonly SprintCommun[];
  readonly salons: readonly SalonADeux[];
  readonly trouves: readonly Trouve[];
};

const texte = (v: unknown, max = 600): string => typeof v === "string" ? v.slice(0, max) : "";
const entierOuNul = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null;
const instant = (v: unknown): number => {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : 0;
};

export function lireLAtelier(brut: unknown): Atelier | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  if (typeof o.erreur === "string") return null;
  const liste = (v: unknown): Record<string, unknown>[] =>
    Array.isArray(v) ? v.filter((x) => x !== null && typeof x === "object") : [];
  return {
    salon: texte(o.salon, 90) || "general",
    mots: liste(o.mots).flatMap((m) => {
      const id = entierOuNul(m.id);
      if (id === null || typeof m.auteur !== "string") return [];
      return [{
        id,
        auteur: m.auteur,
        pseudo: texte(m.pseudo, 80),
        genre: m.genre === "sprint" ? "sprint" as const : "mot" as const,
        texte: texte(m.texte, 500),
        sprintId: entierOuNul(m.sprintId),
        mots: entierOuNul(m.mots),
        le: texte(m.le, 40),
      }];
    }),
    sprints: liste(o.sprints).flatMap((s) => {
      const id = entierOuNul(s.id);
      if (id === null) return [];
      return [{
        id,
        lancePar: texte(s.lancePar, 40),
        pseudo: texte(s.pseudo, 80),
        debut: instant(s.debut),
        fin: instant(s.fin),
        minutes: entierOuNul(s.minutes) ?? 0,
        sprinteurs: liste(s.sprinteurs).map((t) => ({
          joueurId: texte(t.joueurId, 40),
          pseudo: texte(t.pseudo, 80),
          mots: entierOuNul(t.mots),
        })),
      }];
    }),
    salons: liste(o.salons).flatMap((c) =>
      typeof c.salon === "string" && typeof c.avec === "string"
        ? [{ salon: c.salon, avec: c.avec, pseudo: texte(c.pseudo, 80) }]
        : []
    ),
    trouves: liste(o.trouves).flatMap((t) =>
      typeof t.joueurId === "string" && typeof t.salon === "string"
        ? [{ joueurId: t.joueurId, pseudo: texte(t.pseudo, 80), salon: t.salon }]
        : []
    ),
  };
}

/** Ajoute les nouveaux messages aux anciens, sans doublon, dans l'ordre,
 *  et oublie ce qui a plus de 24 h. */
export function fondre(
  anciens: readonly MotDAtelier[],
  nouveaux: readonly MotDAtelier[],
  maintenant: number,
): MotDAtelier[] {
  const vus = new Map<number, MotDAtelier>();
  for (const m of [...anciens, ...nouveaux]) vus.set(m.id, m);
  const limite = maintenant - 24 * 3600_000;
  return [...vus.values()]
    .filter((m) => m.le === "" || Date.parse(m.le) > limite)
    .sort((a, b) => a.id - b.id);
}

export type Ligne =
  | { readonly genre: "mot"; readonly mot: MotDAtelier; readonly suite: boolean }
  | { readonly genre: "lancement"; readonly mot: MotDAtelier }
  | {
    readonly genre: "classement";
    readonly sprintId: number;
    readonly le: string;
    readonly resultats: ReadonlyArray<{ pseudo: string; mots: number; auteur: string }>;
  };

/** Les lignes à montrer. Un message qui suit un message du même auteur
 *  à moins de cinq minutes est une « suite » (pas de nom répété). Les
 *  résultats d'un même sprint se rassemblent en un classement, posé à la
 *  place du premier. */
export function ranger(mots: readonly MotDAtelier[]): Ligne[] {
  const lignes: Ligne[] = [];
  const classements = new Map<
    number,
    { index: number; resultats: Array<{ pseudo: string; mots: number; auteur: string }> }
  >();
  let precedent: MotDAtelier | null = null;
  for (const m of mots) {
    if (m.genre === "sprint" && m.mots !== null && m.sprintId !== null) {
      const deja = classements.get(m.sprintId);
      const r = { pseudo: m.pseudo, mots: m.mots, auteur: m.auteur };
      if (deja !== undefined) deja.resultats.push(r);
      else {
        classements.set(m.sprintId, { index: lignes.length, resultats: [r] });
        lignes.push({ genre: "classement", sprintId: m.sprintId, le: m.le, resultats: [] });
      }
      precedent = null;
      continue;
    }
    if (m.genre === "sprint") {
      lignes.push({ genre: "lancement", mot: m });
      precedent = null;
      continue;
    }
    const suite = precedent !== null && precedent.auteur === m.auteur &&
      Date.parse(m.le) - Date.parse(precedent.le) < 5 * 60_000;
    lignes.push({ genre: "mot", mot: m, suite });
    precedent = m;
  }
  for (const [sprintId, c] of classements) {
    const l = lignes[c.index];
    if (l.genre !== "classement") continue;
    lignes[c.index] = {
      genre: "classement",
      sprintId,
      le: l.le,
      resultats: [...c.resultats].sort((a, b) => b.mots - a.mots),
    };
  }
  return lignes;
}

/** « 15 h 42 », à l'heure de Paris. */
export function heure(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const f = new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
  return f.format(new Date(t)).replace(":", " h ");
}

/** Où en est un sprint commun pour l'affichage. */
export function etatDuSprint(
  s: SprintCommun,
  maintenant: number,
): "a-venir" | "en-cours" | "fini" {
  if (maintenant < s.debut) return "a-venir";
  return maintenant < s.fin ? "en-cours" : "fini";
}

/** Les sprints qu'on peut encore rejoindre (pas finis), du plus proche
 *  au plus lointain. */
export function sprintsOuverts(
  sprints: readonly SprintCommun[],
  maintenant: number,
): SprintCommun[] {
  return sprints.filter((s) => s.fin > maintenant).sort((a, b) => a.debut - b.debut);
}
