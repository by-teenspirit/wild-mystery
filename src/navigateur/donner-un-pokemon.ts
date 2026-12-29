// ════════════════════════════════════════════════════════════════════
//  src/navigateur/donner-un-pokemon.ts
//
//  Ce que le panneau du staff décide quand il donne un Pokémon (0188),
//  sans toucher au DOM.
//
//  « permet nous d'attribuer via le panneau staff un pokémon à un
//  joueur. De choisir le talent, le sexe, le niveau et la nature. tu
//  t'occupes de ses attaques automatiquement. » — 27 décembre 2026.
//
//  LES ATTAQUES NE SONT PAS ICI : la base les pose (`poser_les_capacites`).
//  Ici, on lit les deux fichiers qui disent ce qu'une espèce PEUT être —
//  ses talents (`data/talents.json`) et son taux de genre
//  (`data/genres.json`) — pour ne proposer que des choix possibles, et
//  on vérifie le formulaire avant de l'envoyer.
// ════════════════════════════════════════════════════════════════════

export const NATURES_DE_POKEMON = [
  "Assuré",
  "Bizarre",
  "Brave",
  "Calme",
  "Discret",
  "Docile",
  "Doux",
  "Foufou",
  "Gentil",
  "Hardi",
  "Jovial",
  "Lâche",
  "Malin",
  "Malpoli",
  "Mauvais",
  "Modeste",
  "Naïf",
  "Pressé",
  "Prudent",
  "Pudique",
  "Relax",
  "Rigide",
  "Sérieux",
  "Solo",
  "Timide",
] as const;

export type Talent = { readonly id: number; readonly nom: string; readonly cache: boolean };
export type Sexe = "m" | "f" | "inconnu";

/** Les talents d'une espèce, dans l'ordre du fichier. Une forme inconnue
 *  rend une liste vide : le champ propose alors « sans talent ». */
export function talentsDe(brut: unknown, especeId: number): Talent[] {
  const t = (brut as { talents?: Record<string, unknown> } | null)?.talents;
  const liste = t?.[String(especeId)];
  if (!Array.isArray(liste)) return [];
  return liste.flatMap((x): Talent[] => {
    const r = (x ?? {}) as Record<string, unknown>;
    return typeof r.id === "number" && Number.isInteger(r.id) && r.id > 0 &&
        typeof r.nom === "string"
      ? [{ id: r.id, nom: r.nom, cache: r.cache === true }]
      : [];
  });
}

/** Les sexes possibles d'une espèce, d'après son taux en huitièmes de
 *  chance d'être femelle : −1 sans sexe, 0 toujours mâle, 8 toujours
 *  femelle. Un taux inconnu laisse les deux, plus « sans sexe ». */
export function sexesDe(brut: unknown, especeId: number): Sexe[] {
  const g = (brut as { genres?: Record<string, unknown> } | null)?.genres;
  const taux = g?.[String(especeId)];
  if (typeof taux !== "number") return ["m", "f", "inconnu"];
  if (taux < 0) return ["inconnu"];
  if (taux === 0) return ["m"];
  if (taux >= 8) return ["f"];
  return ["m", "f"];
}

export const SEXE_EN_CLAIR: Readonly<Record<Sexe, string>> = {
  m: "Mâle",
  f: "Femelle",
  inconnu: "Sans sexe",
};

/** L'espèce tapée : un numéro, ou un nom écrit sans se soucier de la
 *  casse ni des accents. `null` si rien ne correspond exactement. */
export function especeTapee(
  saisi: string,
  especes: ReadonlyMap<number, string>,
): number | null {
  const s = saisi.trim();
  if (/^#?\d{1,5}$/.test(s)) {
    const n = Number(s.replace("#", ""));
    return especes.has(n) ? n : null;
  }
  const plat = (x: string) =>
    x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const cherche = plat(s);
  if (cherche === "") return null;
  for (const [id, nom] of especes) if (plat(nom) === cherche) return id;
  return null;
}

/** L'espèce d'un nom écrit À LA MAIN par un joueur.
 *
 *  « La personne a rempli le champ pour Goinfrex » (29 décembre) : elle
 *  l'avait tapé au lieu de le choisir, la fiche n'avait pas de numéro,
 *  et rien n'aurait été donné. On accepte donc « Goinfrex (#446) »,
 *  « un goinfrex ! » ou « Goinfrex shiny ». DEUX ESPÈCES DANS LA PHRASE
 *  ne se devinent pas : `null`, et le staff choisit. */
export function especeEcrite(
  ecrit: string,
  especes: ReadonlyMap<number, string>,
): number | null {
  const exacte = especeTapee(ecrit, especes);
  if (exacte !== null) return exacte;
  const n = /#\s?(\d{1,5})\b/.exec(ecrit)?.[1];
  if (n !== undefined && especes.has(Number(n))) return Number(n);
  const plat = (x: string) =>
    ` ${
      x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        .replace(/[^a-z0-9♀♂]+/g, " ").trim()
    } `;
  const phrase = plat(ecrit);
  const vues = [...especes].map(([id, nom]) => ({ id, nom: plat(nom) }))
    .filter((e) => e.nom.trim() !== "" && phrase.includes(e.nom));
  //  « Zorua de Hisui » contient « Zorua » : le plus long gagne, à
  //  condition de contenir tous les autres.
  vues.sort((a, b) => b.nom.length - a.nom.length);
  const long = vues[0];
  return long !== undefined && vues.every((e) => long.nom.includes(e.nom)) ? long.id : null;
}

export type DemandeDeDon = {
  readonly forumUserId: number;
  readonly especeId: number | null;
  readonly niveau: string;
  readonly sexe: Sexe;
  readonly nature: string;
  readonly talentId: number | null;
  readonly chromatique: boolean;
  readonly ancienneEquipe: boolean;
  readonly motif: string;
};

export type DonPret =
  | { readonly ok: true; readonly appel: Record<string, unknown> }
  | { readonly ok: false; readonly manque: string };

/** Le formulaire, vérifié. La base revérifie tout : ceci n'évite que
 *  l'aller-retour pour une faute qu'on voit d'ici. */
export function preparerLeDon(d: DemandeDeDon, sexesPossibles: readonly Sexe[]): DonPret {
  if (d.especeId === null) return { ok: false, manque: "Choisis une espèce dans la liste." };
  const niveau = Number(d.niveau.trim() === "" ? "5" : d.niveau.trim());
  if (!Number.isInteger(niveau) || niveau < 1 || niveau > 100) {
    return { ok: false, manque: "Le niveau va de 1 à 100." };
  }
  if (!sexesPossibles.includes(d.sexe)) {
    return { ok: false, manque: "Cette espèce ne peut pas avoir ce sexe." };
  }
  if (d.nature !== "" && !(NATURES_DE_POKEMON as readonly string[]).includes(d.nature)) {
    return { ok: false, manque: "Choisis une nature dans la liste." };
  }
  const motif = d.motif.trim();
  if (motif === "") return { ok: false, manque: "Dis pourquoi : le motif reste au registre." };
  if (motif.length > 300) return { ok: false, manque: "Le motif tient en 300 signes." };
  return {
    ok: true,
    appel: {
      forumUserId: d.forumUserId,
      especeId: d.especeId,
      niveau,
      sexe: d.sexe,
      ...(d.nature === "" ? {} : { nature: d.nature }),
      ...(d.talentId === null ? {} : { talentId: d.talentId }),
      chromatique: d.chromatique,
      ancienneEquipe: d.ancienneEquipe,
      motif,
    },
  };
}

/** Ce que la base a répondu, en une phrase. */
export function donArrive(brut: unknown): string | null {
  const r = (brut ?? {}) as Record<string, unknown>;
  if (r.donne !== true || typeof r.espece !== "string") return null;
  const ou = (r.ou ?? {}) as Record<string, unknown>;
  const place = ou.equipe === true
    ? `dans son équipe, en ${String(ou.position)}ᵉ place`
    : `dans sa boîte ${String(ou.boite ?? 1)}`;
  const attaques = Number(r.attaques ?? 0);
  return `${r.espece} niveau ${String(r.niveau)} est arrivé ${place}, ` +
    `avec ${attaques} attaque${attaques > 1 ? "s" : ""}.`;
}
