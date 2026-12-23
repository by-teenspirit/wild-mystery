// ════════════════════════════════════════════════════════════════════
//  src/navigateur/demandes-de-rp.ts — le tableau de t311, sans DOM
//
//  « Ils choisissent : rp capture/combat/normal. Ils répondent s'ils ont
//  une idée de contexte ou non. On voit depuis combien de temps est la
//  demande. Si la personne a trouvé ou souhaite retirer son message,
//  elle a juste à cliquer. » — 23 décembre 2026.
// ════════════════════════════════════════════════════════════════════
import {
  avatarSur,
  type DemandeDeRp,
  ecrireLaDemande,
  type TypeDeRp,
  TYPES_DE_RP,
} from "../domaine/demandes-de-rp.ts";

export const NOM_DU_TYPE: Readonly<Record<TypeDeRp, string>> = {
  capture: "Capture",
  combat: "Combat",
  normal: "Normal",
};

/** Une carte du tableau, telle que `rp_demandes_du_sujet` la rend. */
export type CarteDeDemande = {
  readonly messageId: number;
  readonly quoi: "partenaire" | "libre";
  readonly type: TypeDeRp;
  readonly contexte: boolean;
  readonly idee: string;
  readonly pseudo: string;
  readonly forumUserId: number;
  readonly avatar: string | null;
  readonly deposeLe: string;
  readonly trouve: boolean;
  readonly rpSujetId: number | null;
  readonly rpTitre: string;
  readonly rpLieu: string;
};

/** Relit la réponse de la base sans lui faire confiance : une ligne
 *  abîmée est laissée de côté, pas le tableau entier. `null` si la
 *  réponse n'est pas une liste. */
export function lireLeTableau(brut: unknown): readonly CarteDeDemande[] | null {
  if (!Array.isArray(brut)) return null;
  return brut.flatMap((l): CarteDeDemande[] => {
    const o = (l ?? {}) as Record<string, unknown>;
    const type = o.type as TypeDeRp;
    if (
      typeof o.messageId !== "number" || !(TYPES_DE_RP as readonly unknown[]).includes(type) ||
      (o.quoi !== "partenaire" && o.quoi !== "libre") || typeof o.forumUserId !== "number" ||
      typeof o.deposeLe !== "string"
    ) {
      return [];
    }
    const texte = (v: unknown) => typeof v === "string" ? v : "";
    return [{
      messageId: o.messageId,
      quoi: o.quoi,
      type,
      contexte: o.contexte === true,
      idee: texte(o.idee),
      pseudo: texte(o.pseudo),
      forumUserId: o.forumUserId,
      avatar: avatarSur(texte(o.avatar)),
      deposeLe: o.deposeLe,
      trouve: o.trouve === true,
      rpSujetId: typeof o.rpSujetId === "number" ? o.rpSujetId : null,
      rpTitre: texte(o.rpTitre),
      rpLieu: texte(o.rpLieu),
    }];
  });
}

/** « il y a 3 jours ». */
export function depuisQuand(deposeLe: string, maintenant: number): string {
  const t = Date.parse(deposeLe);
  if (Number.isNaN(t)) return "";
  const minutes = Math.max(0, Math.floor((maintenant - t) / 60_000));
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} minute${minutes > 1 ? "s" : ""}`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `il y a ${heures} heure${heures > 1 ? "s" : ""}`;
  const jours = Math.floor(heures / 24);
  return `il y a ${jours} jour${jours > 1 ? "s" : ""}`;
}

export type Filtre = TypeDeRp | "tout";

export function filtrer(
  cartes: readonly CarteDeDemande[],
  f: Filtre,
): readonly CarteDeDemande[] {
  return f === "tout" ? cartes : cartes.filter((c) => c.type === f);
}

export function compter(cartes: readonly CarteDeDemande[]): Readonly<Record<Filtre, number>> {
  const n = { tout: cartes.length, capture: 0, combat: 0, normal: 0 };
  for (const c of cartes) n[c.type] += 1;
  return n;
}

/** Les deux parties du tableau. */
export function parPartie(cartes: readonly CarteDeDemande[]): {
  readonly partenaires: readonly CarteDeDemande[];
  readonly libres: readonly CarteDeDemande[];
} {
  return {
    partenaires: cartes.filter((c) => c.quoi === "partenaire"),
    libres: cartes.filter((c) => c.quoi === "libre"),
  };
}

/** Ce que l'auteur peut faire de sa carte. Une demande trouvée ne se
 *  re-trouve pas ; un RP libre se retire seulement. */
export function gestesPossibles(
  c: CarteDeDemande,
  moi: number | null,
): readonly ("trouve" | "retire")[] {
  if (moi === null || moi !== c.forumUserId || c.trouve) return [];
  return c.quoi === "partenaire" ? ["trouve", "retire"] : ["retire"];
}

/** Le numéro d'un sujet collé : une adresse `…/t1050-titre`, `/t1050`,
 *  ou le nombre seul. */
export function sujetColle(texte: string): number | null {
  const t = texte.trim();
  const m = /(?:^|\/)t(\d{1,9})(?:[-#?p/]|$)/.exec(t) ?? /^(\d{1,9})$/.exec(t);
  if (m === null) return null;
  const n = Number(m[1]);
  return n > 0 ? n : null;
}

/** Le message entier : une phrase qu'on lit, puis le marqueur. */
export function messageDeLaDemande(d: DemandeDeRp, adresseDuSujet = ""): string {
  const phrase = d.quoi === "partenaire"
    ? `Je cherche un partenaire pour un RP ${NOM_DU_TYPE[d.type].toLowerCase()}.\n\n` +
      (d.contexte && d.idee.trim() !== ""
        ? `Mon idée de contexte :\n${d.idee.trim()}`
        : "Pas d'idée de contexte : on l'invente ensemble.")
    : `Je propose un RP libre (${NOM_DU_TYPE[d.type].toLowerCase()}), à rejoindre : ` +
      `[url=${adresseDuSujet || `/t${d.sujetId}-`}]${d.titre || `t${d.sujetId}`}[/url]` +
      (d.lieu ? ` — ${d.lieu}` : "") + ".";
  return `${phrase}\n\n${ecrireLaDemande(d)}`;
}

/** L'adresse d'un avatar tirée du `<img>` que Forumactif met dans
 *  `_userdata.avatar`. */
export function avatarDuForum(html: string | null | undefined): string | null {
  const m = /src\s*=\s*"([^"]+)"/i.exec(html ?? "") ?? /src\s*=\s*'([^']+)'/i.exec(html ?? "");
  return avatarSur(m?.[1] ?? null);
}
