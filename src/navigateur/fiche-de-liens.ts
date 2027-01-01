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
  "journal",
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
export const GENRES_UNIQUES: readonly Genre[] = [
  "identite",
  "histoire",
  "journal",
  "liens",
  "rp",
];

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
  journal: "Mon journal",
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
  journal: "Des pages écrites par le personnage, la plus récente d'abord.",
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

// ── la fiche publiée, retrouvée et actualisée ─────────────────────────
//
//  « il ne détecte pas que ma fiche de liens est publiée et ne
//  l'actualise pas » ; « on peut faire un bouton sinon pour actualiser
//  la fiche ? » — 23 décembre 2026, /t1039.

/** L'édition de SON message, avec la demande d'y écrire la fiche à jour.
 *
 *  Le drapeau `wm=fiche` est ce qui distingue cette édition d'une autre :
 *  sans lui, rouvrir son message pour corriger une faute le
 *  remplacerait par la fiche. */
export function adresseDActualisation(messageId: number): string {
  return `/post?p=${messageId}&mode=editpost&wm=fiche`;
}

export function veutLActualisation(recherche: string): number | null {
  const q = new URLSearchParams(recherche);
  if (q.get("mode") !== "editpost" || q.get("wm") !== "fiche") return null;
  const p = Number(q.get("p"));
  return Number.isInteger(p) && p > 0 ? p : null;
}

/** Ce que la page d'un sujet montre de son premier message. */
export type PremierMessageVu = {
  readonly sujetId: number | null;
  readonly messageId: number | null;
  readonly auteurId: number | null;
  /** Les liens du fil d'Ariane, jamais ceux du menu : le menu liste
   *  f78 sur chaque page. */
  readonly ariane: readonly string[];
  /** Le message est-il une fiche de liens (`.wm-fdl`) ? */
  readonly estUneFiche: boolean;
};

/** Est-ce la fiche de celui qui regarde ? Seul l'auteur la retrouve :
 *  un visiteur qui lit la fiche de Jake ne déclare rien au carnet de
 *  Jake. */
export function estSaFiche(moi: number | null, vu: PremierMessageVu): boolean {
  return moi !== null && moi > 0 && vu.auteurId === moi && vu.estUneFiche &&
    vu.sujetId !== null && vu.messageId !== null &&
    vu.ariane.some((h) => new RegExp(`^/f${FORUM_DES_FICHES}-`).test(h));
}

/** La liste du forum des fiches, où un sujet vivant figure. */
export const ADRESSE_DES_FICHES = `/f${FORUM_DES_FICHES}-repertoires-liens-rp`;

/** Ce sujet, qui répond, est-il autre chose que la fiche de `moi` ?
 *
 *  FORUMACTIF REDONNE LES NUMÉROS. Xaden supprime sa fiche, la dernière
 *  créée, puis ouvre un RP : le RP reçoit le numéro de la fiche, 1060, et
 *  celui de son message. « Quand je clique sur mettre à jour, ça
 *  m'emporte dans mon RP » — 1er janvier. Un sujet qui répond ne prouve
 *  donc rien : il faut regarder ce qu'il est.
 *
 *  DANS LE DOUTE, NON : une page qu'on ne sait pas lire garde la fiche
 *  publiée, à tort on en ferait poster une deuxième. */
export function estUnAutreSujet(moi: number, vu: PremierMessageVu): boolean {
  if (vu.messageId === null || vu.auteurId === null) return false;
  if (vu.auteurId !== moi) return true;
  return !vu.estUneFiche &&
    !vu.ariane.some((h) => new RegExp(`^/f${FORUM_DES_FICHES}-`).test(h));
}

/** La liste du forum montre-t-elle ce sujet ? */
export function laListeMontre(html: string, sujetId: number): boolean {
  return new RegExp(`/t${sujetId}-`).test(html);
}

/** Ce que le carnet sait déjà de la fiche. */
export type CeQueLeCarnetSait = {
  readonly sujetId: number | null;
  readonly messageId: number | null;
  readonly aChange: boolean;
};

/** Ce que la page doit faire en voyant SA fiche.
 *
 *  · `publiee` : on revient d'un envoi fait depuis le carnet ou le
 *    bouton du forum. Ce qui est en ligne est ce que la base vient de
 *    donner : la fiche est à jour.
 *  · `retrouvee` : le carnet ne connaissait pas ce message. Il le
 *    retient, sans dire la fiche à jour : il ne sait pas quelle version
 *    a été postée.
 *  · `rien` : il le connaissait déjà. */
export function quoiFaireDeSaFiche(
  sait: CeQueLeCarnetSait | null,
  vu: PremierMessageVu,
  revientDUnEnvoi: boolean,
): "publiee" | "retrouvee" | "rien" {
  if (revientDUnEnvoi) return "publiee";
  if (sait === null) return "retrouvee";
  return sait.sujetId === vu.sujetId && sait.messageId === vu.messageId ? "rien" : "retrouvee";
}

/** Un envoi se retient vingt minutes : au-delà, on ne sait plus si
 *  c'est bien lui qui a mené ici. */
export const DUREE_D_UN_ENVOI_MS = 20 * 60 * 1000;

export function envoiRecent(retenuLe: string | null, maintenant: number): boolean {
  const t = Number(retenuLe);
  return Number.isFinite(t) && t > 0 && maintenant - t >= 0 &&
    maintenant - t < DUREE_D_UN_ENVOI_MS;
}

/** Remplace la fiche (`<div class="wm-fdl …">…</div>`) dans le
 *  message, et seulement elle : ce qui est écrit avant ou après reste.
 *  `null` si le message n'a pas de fiche — on ne remplace alors rien.
 *
 *  LES `<div>` SE COMPTENT : la fiche en contient d'autres, et la fin
 *  de la fiche est celle qui ramène le compte à zéro.
 *
 *  LA RACINE PORTE PLUSIEURS CLASSES DEPUIS LA 0158 : `wm-fdl
 *  wm-fdl--identite-onglets wm-fdl--lac…`. On cherchait `class="wm-fdl"`
 *  tout court, que plus aucune fiche n'écrivait : « Actualiser ma
 *  fiche » laissait l'ancienne dans le message, et le code à jour
 *  n'arrivait jamais (« le code qui est livré quand je souhaite publier
 *  à nouveau ne correspond pas » — 27 décembre). On reconnaît
 *  maintenant `wm-fdl` parmi les classes, où qu'elle soit, avec des
 *  guillemets simples, doubles ou sans — mais pas `wm-fdl__…` ni
 *  `wm-fdl--…` seuls, qui sont des morceaux de la fiche, pas elle. */
export function remplacerLaFiche(message: string, fiche: string): string | null {
  const debut =
    /<div\b[^>]*?\bclass\s*=\s*(?:"(?:[^"]*\s)?wm-fdl(?=[\s"])[^"]*"|'(?:[^']*\s)?wm-fdl(?=[\s'])[^']*'|wm-fdl(?=[\s>]))/i
      .exec(message);
  if (debut === null) return null;
  const balise = /<(\/?)div\b[^>]*>/gi;
  balise.lastIndex = debut.index;
  let profondeur = 0;
  for (let m = balise.exec(message); m !== null; m = balise.exec(message)) {
    profondeur += m[1] === "/" ? -1 : 1;
    if (profondeur === 0) {
      const fin = m.index + m[0].length;
      return message.slice(0, debut.index) + fiche + message.slice(fin);
    }
  }
  return null;
}

// ── la fiche dans l'ordre de la fiche (0167) ─────────────────────────
//
//  « "ordre des blocs" c'est pas compréhensible » — 25 décembre. Le
//  carnet ne range plus de blocs : il montre cinq parties, et chacune
//  allume ou éteint ses blocs. Les règles qui disent quoi allumer sont
//  ici, sans navigateur.

/** Ce que l'histoire montre : le texte, la chronologie, les deux, ou
 *  rien. Lu sur les interrupteurs des blocs, qui restent la vérité. */
export type ModeDeLHistoire = "texte" | "chronologie" | "deux" | "rien";
export const MODES_DE_L_HISTOIRE = ["texte", "chronologie", "deux", "rien"] as const;

export function modeDeLHistoire(blocs: readonly Bloc[]): ModeDeLHistoire {
  const texte = blocs.some((b) => b.genre === "histoire" && b.affiche);
  const dates = blocs.some((b) => b.genre === "chronologie" && b.affiche);
  if (texte && dates) return "deux";
  if (texte) return "texte";
  if (dates) return "chronologie";
  return "rien";
}

/** Ce qu'un mode allume : l'histoire, et TOUTES les chronologies — un
 *  joueur qui en avait rangé deux avant la 0167 ne doit pas en voir une
 *  rester allumée quand il choisit « Le texte ». */
export function interrupteursDuMode(
  mode: typeof MODES_DE_L_HISTOIRE[number],
): { readonly histoire: boolean; readonly chronologie: boolean } {
  return {
    histoire: mode === "texte" || mode === "deux",
    chronologie: mode === "chronologie" || mode === "deux",
  };
}

/** Les genres qui doivent exister pour que chaque partie ait son
 *  interrupteur. Ceux qui manquent se posent à la première ouverture. */
export const GENRES_DES_PARTIES: readonly Genre[] = [
  "identite",
  "histoire",
  "chronologie",
  "journal",
  "liens",
  "rp",
];

/** Les parties qui naissent éteintes : on prépare sa chronologie ou son
 *  journal avant de les montrer. */
export const GENRES_ETEINTS_A_LA_NAISSANCE: readonly Genre[] = ["chronologie", "journal"];

export function genresManquants(blocs: readonly Bloc[]): Genre[] {
  return GENRES_DES_PARTIES.filter((g) => !blocs.some((b) => b.genre === g));
}
