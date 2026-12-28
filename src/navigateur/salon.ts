// ════════════════════════════════════════════════════════════════════
//  src/navigateur/salon.ts
//
//  Le salon (0195), en ce qui se calcule : lire ce que rend la base,
//  reconnaître les tags, couper un message en morceaux à afficher,
//  donner une clé stable à une ligne de la vie de Rhode pour qu'on
//  puisse y réagir, et décider ce que la bulle annonce.
// ════════════════════════════════════════════════════════════════════

import type { LigneDeVie, Quoi } from "./vie.ts";

export type SalonListe = {
  readonly id: number;
  readonly nom: string;
  readonly description: string;
  readonly staffSeul: boolean;
  readonly nonLus: number;
};
export type ADeux = {
  readonly avec: string;
  readonly pseudo: string;
  readonly avatar: string | null;
  readonly nonLus: number;
};
export type Annonce = {
  readonly id: number;
  readonly texte: string;
  readonly pseudo: string;
  readonly le: string;
};
export type Message = {
  readonly id: number;
  readonly auteur: string;
  readonly pseudo: string;
  readonly avatar: string | null;
  readonly texte: string;
  readonly repondA: number | null;
  readonly mentions: readonly string[];
  readonly le: string;
};
export type Compte = { readonly n: number; readonly moi: boolean };
export type Reglages = {
  readonly vie: boolean;
  readonly annonces: boolean;
  readonly salonsCoupes: readonly number[];
};
export type Personne = {
  readonly id: string;
  readonly pseudo: string;
  readonly avatar: string | null;
};
export type VueDuSalon = {
  readonly ou: string;
  readonly moi: { readonly id: string; readonly pseudo: string; readonly staff: boolean };
  readonly salons: readonly SalonListe[];
  readonly deux: readonly ADeux[];
  readonly annonces: readonly Annonce[];
  readonly reactions: Readonly<Record<string, Readonly<Record<string, Compte>>>>;
  readonly reglages: Reglages;
  readonly messages: readonly Message[];
  readonly trouves: readonly Personne[];
};

const objet = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === "object" && !Array.isArray(v)
    ? v as Record<string, unknown>
    : null;
const liste = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v)
    ? v.flatMap((x): Record<string, unknown>[] => {
      const o = objet(x);
      return o === null ? [] : [o];
    })
    : [];
const texte = (v: unknown, max = 1000): string => typeof v === "string" ? v.slice(0, max) : "";
const entier = (v: unknown): number | null =>
  typeof v === "number" && Number.isInteger(v) ? v : null;
const image = (v: unknown): string | null =>
  typeof v === "string" && /^https:\/\/[^\s"'<>]+$/i.test(v.trim()) ? v.trim() : null;
const UUID = /^[0-9a-f-]{36}$/;

export function lireLeSalon(brut: unknown): VueDuSalon | null {
  const o = objet(brut);
  if (o === null || typeof o.erreur === "string") return null;
  const moi = objet(o.moi);
  if (moi === null || typeof moi.id !== "string") return null;
  const reglages = objet(o.reglages) ?? {};
  const reactions: Record<string, Record<string, Compte>> = {};
  for (const [cible, mots] of Object.entries(objet(o.reactions) ?? {})) {
    const m: Record<string, Compte> = {};
    for (const [mot, c] of Object.entries(objet(mots) ?? {})) {
      const co = objet(c);
      if (co !== null && entier(co.n) !== null) {
        m[mot] = { n: entier(co.n)!, moi: co.moi === true };
      }
    }
    reactions[cible] = m;
  }
  return {
    ou: texte(o.ou, 60) || "fil",
    moi: { id: moi.id, pseudo: texte(moi.pseudo, 80), staff: moi.staff === true },
    salons: liste(o.salons).flatMap((s) =>
      entier(s.id) === null ? [] : [{
        id: entier(s.id)!,
        nom: texte(s.nom, 30),
        description: texte(s.description, 120),
        staffSeul: s.staffSeul === true,
        nonLus: entier(s.nonLus) ?? 0,
      }]
    ),
    deux: liste(o.deux).flatMap((d) =>
      typeof d.avec === "string" && UUID.test(d.avec)
        ? [{
          avec: d.avec,
          pseudo: texte(d.pseudo, 80),
          avatar: image(d.avatar),
          nonLus: entier(d.nonLus) ?? 0,
        }]
        : []
    ),
    annonces: liste(o.annonces).flatMap((a) =>
      entier(a.id) === null ? [] : [{
        id: entier(a.id)!,
        texte: texte(a.texte),
        pseudo: texte(a.pseudo, 80),
        le: texte(a.le, 40),
      }]
    ),
    reactions,
    reglages: {
      vie: reglages.vie !== false,
      annonces: reglages.annonces !== false,
      salonsCoupes: Array.isArray(reglages.salonsCoupes)
        ? reglages.salonsCoupes.filter((x): x is number => typeof x === "number")
        : [],
    },
    messages: liste(o.messages).flatMap(lireUnMessage),
    trouves: liste(o.trouves).flatMap((t) =>
      typeof t.id === "string" && UUID.test(t.id)
        ? [{ id: t.id, pseudo: texte(t.pseudo, 80), avatar: image(t.avatar) }]
        : []
    ),
  };
}

function lireUnMessage(m: Record<string, unknown>): Message[] {
  const id = entier(m.id);
  if (id === null || typeof m.auteur !== "string") return [];
  return [{
    id,
    auteur: m.auteur,
    pseudo: texte(m.pseudo, 80),
    avatar: image(m.avatar),
    texte: texte(m.texte),
    repondA: entier(m.repondA),
    mentions: Array.isArray(m.mentions)
      ? m.mentions.filter((x): x is string => typeof x === "string")
      : [],
    le: texte(m.le, 40),
  }];
}

/** Ajoute les nouveaux messages aux anciens, sans doublon, dans l'ordre,
 *  et oublie ce qui a plus de 30 jours. */
export function fondreLesMessages(
  anciens: readonly Message[],
  nouveaux: readonly Message[],
  maintenant: number,
): Message[] {
  const vus = new Map<number, Message>();
  for (const m of [...anciens, ...nouveaux]) vus.set(m.id, m);
  const limite = maintenant - 30 * 86_400_000;
  return [...vus.values()].filter((m) => !(Date.parse(m.le) < limite)).sort((a, b) =>
    a.id - b.id
  );
}

// ── la vie de Rhode, à réagir ───────────────────────────────────────

/** Une clé stable pour une ligne de la vie de Rhode : la même ligne
 *  donne la même clé à chaque lecture, puisqu'elle vient des tables où
 *  l'événement est écrit. Les millisecondes ne comptent pas. */
export function cleDeVie(l: LigneDeVie): string {
  const quand = l.quand.toISOString().replace(/\.\d+Z$/, "Z");
  return `vie:${l.quoi}:${l.compte ?? 0}:${l.especeId ?? 0}:${quand}`;
}

export type Reaction = {
  readonly mot: "bravo" | "chanceux" | "enfin" | "interesse";
  readonly dit: string;
};

/** Les réactions qu'une ligne propose. Une réaction est un clic, jamais
 *  un message : on réagit au fil, on n'y écrit pas. */
export function reactionsPour(quoi: Quoi): readonly Reaction[] {
  switch (quoi) {
    case "bienvenue":
      return [{ mot: "bravo", dit: "Bienvenue" }];
    case "capture":
    case "eclosion":
    case "miracle":
    case "fossile":
      return [{ mot: "bravo", dit: "Bravo" }, { mot: "chanceux", dit: "Quelle chance" }];
    case "badge":
    case "palier":
    case "medaille":
    case "evolution":
      return [{ mot: "bravo", dit: "Bravo" }, { mot: "enfin", dit: "Enfin" }];
    case "rp_libre":
    case "rp_demande":
      return [{ mot: "interesse", dit: "Je suis intéressé·e" }];
    default:
      return [{ mot: "bravo", dit: "Bravo" }];
  }
}

// ── les tags ────────────────────────────────────────────────────────

const sansAccent = (s: string): string =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Le « @Er » en train d'être tapé juste avant le curseur, ou `null`. */
export function tagEnCours(
  valeur: string,
  curseur: number,
): { debut: number; mot: string } | null {
  const avant = valeur.slice(0, curseur);
  const m = /(^|\s)@([^\s@]{0,30})$/.exec(avant);
  if (m === null) return null;
  return { debut: curseur - m[2].length - 1, mot: m[2] };
}

/** Remplace le tag en cours par « @Pseudo » suivi d'une espace. */
export function poserLeTag(
  valeur: string,
  curseur: number,
  pseudo: string,
): { valeur: string; curseur: number } | null {
  const t = tagEnCours(valeur, curseur);
  if (t === null) return null;
  const pose = `@${pseudo} `;
  return {
    valeur: valeur.slice(0, t.debut) + pose + valeur.slice(curseur),
    curseur: t.debut + pose.length,
  };
}

/** Les personnes taguées dans le texte, parmi celles qu'on connaît. Le
 *  pseudo le plus long gagne : « @Jake Dalziel » n'est pas « @Jake ». */
export function tagsDuTexte(valeur: string, connues: readonly Personne[]): string[] {
  //  Chaque tag trouvé est effacé du texte lu : « @Jake Dalziel » pris,
  //  il ne reste plus de « @Jake » à trouver dedans.
  let t = sansAccent(valeur);
  const ids: string[] = [];
  for (const p of [...connues].sort((a, b) => b.pseudo.length - a.pseudo.length)) {
    const cle = "@" + sansAccent(p.pseudo);
    let i = t.indexOf(cle);
    while (i >= 0) {
      const apres = t[i + cle.length];
      if (apres === undefined || !/[\p{L}\p{N}_-]/u.test(apres)) {
        if (!ids.includes(p.id)) ids.push(p.id);
        t = t.slice(0, i) + " ".repeat(cle.length) + t.slice(i + cle.length);
      }
      i = t.indexOf(cle, i + 1);
    }
  }
  return ids.slice(0, 5);
}

export type Morceau =
  | { readonly genre: "texte"; readonly texte: string }
  | { readonly genre: "tag"; readonly texte: string; readonly moi: boolean }
  | { readonly genre: "sujet"; readonly texte: string; readonly adresse: string };

/** Le texte d'un message en morceaux : du texte, des tags, et les
 *  adresses de sujets du forum, qui deviennent des liens. */
export function morceaux(
  valeur: string,
  pseudos: readonly string[],
  monPseudo: string,
): Morceau[] {
  const noms = [...pseudos].filter((p) => p !== "").sort((a, b) => b.length - a.length)
    .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const tag = noms.length === 0 ? null : `@(?:${noms.join("|")})`;
  const sujet = String.raw`(?:https?:\/\/[^\s/]+)?\/t\d+(?:p\d+)?-[^\s]*`;
  const re = new RegExp(tag === null ? sujet : `${tag}|${sujet}`, "giu");
  const sortie: Morceau[] = [];
  let i = 0;
  for (const m of valeur.matchAll(re)) {
    const debut = m.index ?? 0;
    if (debut > i) sortie.push({ genre: "texte", texte: valeur.slice(i, debut) });
    if (m[0].startsWith("@")) {
      sortie.push({
        genre: "tag",
        texte: m[0],
        moi: sansAccent(m[0]) === "@" + sansAccent(monPseudo),
      });
    } else {
      const adresse = m[0].replace(/^https?:\/\/[^\s/]+/, "");
      sortie.push({
        genre: "sujet",
        texte: "le sujet " + (/\/t(\d+)/.exec(adresse)?.[1] ?? ""),
        adresse,
      });
    }
    i = debut + m[0].length;
  }
  if (i < valeur.length) sortie.push({ genre: "texte", texte: valeur.slice(i) });
  return sortie;
}

// ── la bulle ────────────────────────────────────────────────────────

export type Nouvelle = {
  readonly genre: "message" | "mention" | "annonce" | "vie";
  readonly ou: string;
  readonly nom: string;
  readonly pseudo: string;
  readonly texte: string;
  readonly ligne: unknown;
  readonly le: string;
};

export function lireLesNouvelles(
  brut: unknown,
): { maintenant: string; nouvelles: Nouvelle[] } | null {
  //  `maintenant` VIENT TOUJOURS DE LA BASE : une réponse sans lui
  //  n'est pas celle de `salon_nouvelles`, et ne pose pas de bulle.
  const o = objet(brut);
  if (o === null || typeof o.erreur === "string") return null;
  if (typeof o.maintenant !== "string" || Number.isNaN(Date.parse(o.maintenant))) return null;
  return {
    maintenant: texte(o.maintenant, 40),
    nouvelles: liste(o.nouvelles).flatMap((n) => {
      const genre = n.genre;
      if (
        genre !== "message" && genre !== "mention" && genre !== "annonce" && genre !== "vie"
      ) return [];
      return [{
        genre,
        ou: texte(n.ou, 60),
        nom: texte(n.nom, 80),
        pseudo: texte(n.pseudo, 80),
        texte: texte(n.texte, 120),
        ligne: n.ligne ?? null,
        le: texte(n.le, 40),
      }];
    }),
  };
}

/** Ce que la bulle montre en passant : les trois plus récentes, les
 *  tags d'abord. */
export function aMontrer(nouvelles: readonly Nouvelle[]): Nouvelle[] {
  return [...nouvelles]
    .sort((a, b) =>
      Number(b.genre === "mention") - Number(a.genre === "mention") ||
      Date.parse(b.le) - Date.parse(a.le)
    )
    .slice(0, 3);
}

/** « 14 h 05 », à l'heure de Paris. */
export function heureDuSalon(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  })
    .format(new Date(t)).replace(":", " h ");
}

/** Un message qui suit un message du même auteur à moins de cinq
 *  minutes ne répète pas le nom. */
export function estUneSuite(avant: Message | undefined, m: Message): boolean {
  return avant !== undefined && avant.auteur === m.auteur && m.repondA === null &&
    Date.parse(m.le) - Date.parse(avant.le) < 5 * 60_000;
}
