// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fiche-de-liens.ts — les blocs, et leurs règles
//
//  « on peut ajouter des blocs de textes ou des blocs de chronologie si
//  on veut. on peut réorganiser les blocs dans l'ordre que l'on
//  souhaite. » — 3 décembre 2026.
//
//  Pur : aucun DOM, aucun `fetch`. Les mêmes règles que les migrations
//  0110 et 0111 — quels genres existent, lesquels sont uniques, ce que
//  chacun règle — écrites une fois pour l'écran.
//
//  ── POURQUOI LES DEUX, ET PAS SEULEMENT LA BASE ─────────────────────
//
//  Parce que la base REFUSE et que l'écran doit GUIDER. L'index unique
//  de la 0110 empêche un second bloc « liens » ; il ne sait pas griser
//  le bouton qui le proposerait. Les deux disent la même chose, et
//  c'est voulu : celle qui tient est celle de la base, celle qui
//  explique est celle-ci.
// ════════════════════════════════════════════════════════════════════

/** Le forum où la fiche se publie.
 *
 *  ── f78 DEPUIS LE 3 DÉCEMBRE, ET PLUS f46 ──────────────────────────
 *
 *  « Qu'on poste ici : https://mysteryinrhode.forumactif.com/f78-
 *  repertoires-liens-rp ». f46 venait d'un relevé de l'index le
 *  30 octobre, jamais confirmé ; celui-ci vient d'elle.
 *
 *  LE DASHBOARD LE CONNAÎT AUSSI, pour distinguer une réponse sous une
 *  fiche de liens d'une réponse dans un RP. Un numéro écrit à deux
 *  endroits finit par être deux numéros. */
export const FORUM_DES_FICHES = 78;

export const GENRES = [
  "identite",
  "histoire",
  "chronologie",
  "liens",
  "rp",
  "texte",
] as const;

export type Genre = typeof GENRES[number];

/** Les quatre genres dont on n'a qu'un.
 *
 *  Un second bloc « liens » publierait deux fois la même liste, un
 *  second « identite » deux fois le même avatar. `texte` et
 *  `chronologie` n'y sont pas, et c'est tout l'intérêt de « on peut en
 *  ajouter si on veut ». */
export const GENRES_UNIQUES: readonly Genre[] = ["identite", "histoire", "liens", "rp"];

export function estUnGenre(valeur: unknown): valeur is Genre {
  return typeof valeur === "string" && (GENRES as readonly string[]).includes(valeur);
}

/** Ce que le carnet écrit au-dessus d'un bloc sans titre. Les mêmes
 *  mots que `fiche_titre_du_bloc` (0111) : deux vocabulaires pour une
 *  même chose, et la personne croit que ce sont deux choses. */
export const TITRE_PAR_DEFAUT: Readonly<Record<Genre, string>> = {
  identite: "L'identité",
  histoire: "Mon histoire",
  chronologie: "Quelques dates",
  liens: "Mes liens",
  rp: "Mes RP",
  texte: "Un texte",
};

/** Ce qu'on dit du genre dans l'écran, pour que le joueur sache ce
 *  qu'il range. Une ligne, pas un mode d'emploi. */
export const A_QUOI: Readonly<Record<Genre, string>> = {
  identite: "L'avatar, le nom, les traits et les champs que tu as allumés.",
  histoire: "Le texte de ton histoire.",
  chronologie: "Des dates, rangées par ordre chronologique.",
  liens: "Les personnes que tu as ajoutées, avec leur image et leur crédit.",
  rp: "Tes sujets, dans les états que tu choisis de montrer.",
  texte: "Ce que tu veux, en toutes lettres.",
};

export interface Bloc {
  readonly id: string;
  readonly genre: Genre;
  readonly titre: string;
  readonly texte: string;
  readonly ordre: number;
  readonly affiche: boolean;
  readonly reglages: Readonly<Record<string, unknown>>;
}

/** Les états de RP qu'un bloc peut montrer. Les mêmes clefs que
 *  `tableau-des-rp.ts`, et les mêmes mots. */
export const ETATS_DE_RP: readonly { readonly clef: string; readonly mot: string }[] = [
  { clef: "prevu", mot: "prévus" },
  { clef: "en-cours", mot: "en cours" },
  { clef: "en-pause", mot: "en pause" },
  { clef: "cloture", mot: "terminés" },
  { clef: "abandonne", mot: "abandonnés" },
  { clef: "solo", mot: "solos" },
];

export const COLONNES_POSSIBLES = [1, 2, 3] as const;

/** Combien de colonnes ce bloc demande, bornées comme la 0111 les
 *  borne. Un `colonnes: 40` écrit à la main ferait une grille
 *  illisible dans le sujet de quelqu'un d'autre. */
export function colonnesDuBloc(b: Bloc): 1 | 2 | 3 {
  const brut = b.reglages.colonnes;
  const n = typeof brut === "number" ? Math.round(brut) : 2;
  return (n <= 1 ? 1 : n >= 3 ? 3 : 2);
}

/** Les états que ce bloc montre. Par défaut les prévus et les en
 *  cours : ce sont ceux qu'on affiche pour qu'on vienne vous écrire. */
export function etatsDuBloc(b: Bloc): string[] {
  const brut = b.reglages.etats;
  if (!Array.isArray(brut)) return ["prevu", "en-cours"];
  const connus = new Set(ETATS_DE_RP.map((e) => e.clef));
  return brut.filter((x): x is string => typeof x === "string" && connus.has(x));
}

/** Les genres qu'on peut encore ajouter. */
export function genresAAjouter(blocs: readonly Bloc[]): Genre[] {
  const pris = new Set(blocs.map((b) => b.genre));
  return GENRES.filter((g) => !GENRES_UNIQUES.includes(g) || !pris.has(g));
}

/** Les blocs, rangés comme la fabrique les lit : par ordre, puis par
 *  genre pour départager deux blocs au même rang. */
export function blocsRanges(blocs: readonly Bloc[]): Bloc[] {
  return [...blocs].sort((a, b) =>
    a.ordre !== b.ordre ? a.ordre - b.ordre : a.genre.localeCompare(b.genre)
  );
}

/** Le bloc qui monte d'un cran, et celui qui descend : les deux
 *  échangent leur rang.
 *
 *  ON REND LA LISTE ENTIÈRE AVEC SES NOUVEAUX RANGS, et pas la paire :
 *  deux blocs peuvent partager un rang (tout le monde à zéro sur une
 *  fiche jamais rangée), et échanger deux zéros ne déplace rien. En
 *  renumérotant de zéro à n, le premier clic range la liste et le
 *  suivant la déplace. */
export function deplacer(
  blocs: readonly Bloc[],
  id: string,
  sens: "haut" | "bas",
): Bloc[] {
  const ranges = blocsRanges(blocs);
  const ou = ranges.findIndex((b) => b.id === id);
  if (ou < 0) return ranges.map((b, i) => ({ ...b, ordre: i }));
  const vers = sens === "haut" ? ou - 1 : ou + 1;
  if (vers < 0 || vers >= ranges.length) return ranges.map((b, i) => ({ ...b, ordre: i }));
  const bouge = [...ranges];
  [bouge[ou], bouge[vers]] = [bouge[vers], bouge[ou]];
  return bouge.map((b, i) => ({ ...b, ordre: i }));
}

/** Relit une ligne de `fiche_bloc` sans lui faire confiance. */
export function blocDepuis(brut: unknown): Bloc | null {
  if (typeof brut !== "object" || brut === null) return null;
  const o = brut as Record<string, unknown>;
  if (typeof o.id !== "string" || !estUnGenre(o.genre)) return null;
  return {
    id: o.id,
    genre: o.genre,
    titre: typeof o.titre === "string" ? o.titre : "",
    texte: typeof o.texte === "string" ? o.texte : "",
    ordre: typeof o.ordre === "number" ? o.ordre : 0,
    //  AFFICHÉ SAUF SI LA LIGNE DIT NON : c'est le `default true` de
    //  la base, et une lecture abîmée ne doit pas éteindre une fiche.
    affiche: o.affiche !== false,
    reglages: typeof o.reglages === "object" && o.reglages !== null
      ? o.reglages as Record<string, unknown>
      : {},
  };
}
