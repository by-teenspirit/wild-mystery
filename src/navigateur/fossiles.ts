// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fossiles.ts
//
//  LA PLANCHE DES FOSSILES, ET CE QU'ON PEUT EN FAIRE.
//
//  « Il faut afficher tous les fossiles & les morceaux de fossiles et
//  vérifier le sac de la personne. Si elle a l'un des fossiles, ça
//  l'affiche en couleur avec un petit x1 ou x2 ou x3 (en fonction du
//  nombre qu'elle a), si elle ne l'a pas, x0 en gris/noir et blanc. On
//  peut cliquer sur le fossile en question et le bouton "Ramener ce
//  fossile à la vie". » — 3 décembre 2026.
//
//  ── UNE CARTE PAR FOSSILE, SES MORCEAUX DEDANS ──────────────────────
//
//  Les onze fossiles et les onze morceaux sont DEUX FACES DU MÊME
//  OBJET : trois morceaux de Vieil Ambre font un Vieil Ambre, et le
//  sujet t99 le dit depuis toujours — « il vous faudra obligatoirement
//  avoir trois morceaux de fossiles ». Les ranger en vingt-deux cases
//  séparées obligerait à chercher le morceau à l'autre bout de la
//  planche pour savoir si on peut réveiller celui qu'on regarde.
//
//  ── CE MODULE NE DÉCIDE RIEN ────────────────────────────────────────
//
//  Il dit ce qu'on AFFICHE, et ce que le formulaire écrit. C'est
//  `rendre_fossile` qui relit le sac avant de consommer quoi que ce
//  soit (0013, et son refus « FOSSILE_ABSENT » qui survit). Un joueur
//  qui taperait le formulaire à la main n'y gagnerait rien.
// ════════════════════════════════════════════════════════════════════

/** Un fossile, tel que `data/fossiles.json` le porte. */
export interface Fossile {
  readonly clef: string;
  /** L'objet « fossile entier ». */
  readonly id: number;
  /** Le nom anglais de l'image — `root-fossil`, `old-amber`… */
  readonly slug: string;
  readonly objet: string;
  /** L'objet « morceau de … ». */
  readonly morceauId: number;
  /** L'espèce qu'il rend À LUI SEUL, ou 0 pour une moitié de Galar. */
  readonly especeId: number;
  readonly espece: string;
  /** « haut », « bas », ou `null` pour les onze qui se suffisent.
   *
   *  LES QUATRE DE GALAR NE RÉVEILLENT RIEN SEULS (7 décembre 2026 :
   *  « Certains fonctionnent à 2 pour faire arriver un pokémon
   *  différent »). Oiseau et Poisson sont des hauts, Dragon et Aileron
   *  des bas — d'où quatre combinaisons et non six. */
  readonly moitie: "haut" | "bas" | null;
}

/** Deux fossiles, et ce qu'ils donnent ensemble. */
export interface Paire {
  readonly haut: string;
  readonly bas: string;
  readonly especeId: number;
  readonly espece: string;
}

export interface LesFossiles {
  /** Combien de morceaux font un fossile entier. Trois, et c'est écrit
   *  une seule fois — ici, dans la base et dans le sujet. */
  readonly morceauxParFossile: number;
  readonly fossiles: readonly Fossile[];
  readonly paires: readonly Paire[];
}

/** Lit `data/fossiles.json`. Une forme inattendue rend une planche
 *  vide : la page dit alors qu'elle n'a pas pu lire la liste, elle ne
 *  plante pas. */
export function lireLesFossiles(brut: unknown): LesFossiles {
  const vide: LesFossiles = { morceauxParFossile: 3, fossiles: [], paires: [] };
  if (typeof brut !== "object" || brut === null) return vide;
  const o = brut as Record<string, unknown>;
  if (!Array.isArray(o.fossiles)) return vide;
  const mot = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
  const nombre = (x: unknown): number => (typeof x === "number" && Number.isInteger(x) ? x : 0);
  const fossiles: Fossile[] = [];
  for (const f of o.fossiles) {
    if (typeof f !== "object" || f === null) continue;
    const r = f as Record<string, unknown>;
    const id = nombre(r.id);
    const morceauId = nombre(r.morceauId);
    const objet = mot(r.objet);
    if (id <= 0 || morceauId <= 0 || objet === "") continue;
    fossiles.push({
      clef: mot(r.clef),
      id,
      slug: mot(r.slug),
      objet,
      morceauId,
      especeId: nombre(r.especeId),
      espece: mot(r.espece),
      moitie: r.moitie === "haut" || r.moitie === "bas" ? r.moitie : null,
    });
  }
  //  UNE PAIRE DONT UN CÔTÉ MANQUE N'EST PAS UNE PAIRE. On la laisse
  //  tomber ici plutôt que de la dessiner à moitié : `outils/fossiles.py`
  //  refuse déjà d'écrire le seed dans ce cas, donc y arriver voudrait
  //  dire que le fichier servi n'est pas celui du dépôt.
  const connu = new Set(fossiles.map((f) => f.clef));
  const paires: Paire[] = [];
  for (const p of Array.isArray(o.paires) ? o.paires : []) {
    if (typeof p !== "object" || p === null) continue;
    const r = p as Record<string, unknown>;
    const haut = mot(r.haut);
    const bas = mot(r.bas);
    const espece = mot(r.espece);
    if (!connu.has(haut) || !connu.has(bas) || espece === "") continue;
    paires.push({ haut, bas, especeId: nombre(r.especeId), espece });
  }
  const parFossile = nombre(o.morceauxParFossile);
  return {
    morceauxParFossile: parFossile > 0 ? parFossile : 3,
    fossiles,
    paires,
  };
}

/** Une ligne du sac, telle que `mon_sujet` la rend. */
export interface LigneDeSac {
  readonly objetId: number;
  readonly quantite: number;
}

/** Une case de la planche. */
export interface CaseDeFossile {
  readonly fossile: Fossile;
  /** Combien de fossiles ENTIERS on en a. */
  readonly entiers: number;
  /** Combien de MORCEAUX on en a. */
  readonly morceaux: number;
  /** Combien il en faudrait, s'il n'y a pas d'entier. */
  readonly requis: number;
  /** Avec quoi on peut le réveiller tout de suite, ou `null`.
   *
   *  L'ENTIER PASSE AVANT LES MORCEAUX : le sujet dit « si vous
   *  possédez un [fossile entier], il ne vous faudra qu'un seul
   *  morceau » — un entier en main se consomme avant d'en casser
   *  trois. */
  readonly avecQuoi: "entier" | "morceaux" | null;
}

/** La planche entière : les onze fossiles, qu'on les ait ou non.
 *
 *  TOUS, ET PAS SEULEMENT LES SIENS. « afficher tous les fossiles & les
 *  morceaux de fossiles » : la planche sert d'abord à savoir ce qui
 *  EXISTE et ce qu'on cherche. Une planche réduite à son sac ne
 *  répondrait qu'à la moitié de la question.
 *
 *  L'ORDRE EST CELUI DU FICHIER, qui suit les générations. C'est
 *  l'ordre dans lequel les fossiles ont toujours été listés. */
export function plancheDesFossiles(
  lus: LesFossiles,
  sac: readonly LigneDeSac[],
): CaseDeFossile[] {
  const combien = new Map<number, number>();
  for (const l of sac) {
    if (!Number.isInteger(l.objetId) || l.quantite <= 0) continue;
    combien.set(l.objetId, (combien.get(l.objetId) ?? 0) + l.quantite);
  }
  return lus.fossiles.map((fossile) => {
    const entiers = combien.get(fossile.id) ?? 0;
    const morceaux = combien.get(fossile.morceauId) ?? 0;
    const avecQuoi = entiers > 0
      ? "entier" as const
      : morceaux >= lus.morceauxParFossile
      ? "morceaux" as const
      : null;
    return { fossile, entiers, morceaux, requis: lus.morceauxParFossile, avecQuoi };
  });
}

/** Une paire, et ce qu'on en a.
 *
 *  LES DEUX CASES SONT CELLES DE LA PLANCHE, pas des copies : un
 *  joueur qui a trois morceaux d'Oiseau voit le même « ×3 » aux deux
 *  endroits, et la paire sait qu'il peut d'abord en faire un entier. */
export interface CaseDePaire {
  readonly paire: Paire;
  readonly haut: CaseDeFossile;
  readonly bas: CaseDeFossile;
  /** Vrai quand les DEUX moitiés sont réveillables tout de suite.
   *
   *  UNE PAIRE COÛTE DEUX FOSSILES ENTIERS, donc jusqu'à six morceaux.
   *  C'est la règle des jeux, et c'est cher — le sujet le dit. */
  readonly prete: boolean;
}

/** Les quatre paires, qu'on les ait ou non. Même raison que la planche
 *  elle-même : on vient d'abord y lire ce qui EXISTE. */
export function pairesDesFossiles(
  lus: LesFossiles,
  sac: readonly LigneDeSac[],
): CaseDePaire[] {
  const par = new Map(plancheDesFossiles(lus, sac).map((c) => [c.fossile.clef, c]));
  const cases: CaseDePaire[] = [];
  for (const paire of lus.paires) {
    const haut = par.get(paire.haut);
    const bas = par.get(paire.bas);
    if (haut === undefined || bas === undefined) continue;
    cases.push({
      paire,
      haut,
      bas,
      prete: haut.avecQuoi !== null && bas.avecQuoi !== null,
    });
  }
  return cases;
}

/** Ce qu'une case a : des entiers, une avancée en morceaux, ou les deux.
 *
 *  ── « ×2 » DISAIT DEUX CHOSES OPPOSÉES ──────────────────────────────
 *
 *  « C'est pas clair entre le nombre de morceaux que j'ai et le nombre
 *  de fossiles complets que j'ai. » — 16 décembre, et elle avait les
 *  deux cas sous les yeux : Nautile portait « ×2 » pour deux MORCEAUX
 *  sur trois, Fossile Dôme portait « ×2 » pour deux FOSSILES. Le même
 *  signe, deux sens contraires.
 *
 *  PIRE, LE TROISIÈME CAS ÉTAIT MUET : l'ancien compte rendait les
 *  entiers DÈS QU'IL Y EN AVAIT, donc un joueur avec un entier et deux
 *  morceaux voyait « ×1 » et rien d'autre. Ses deux morceaux
 *  disparaissaient du tableau de bord.
 *
 *  LES DEUX COMPTES SONT DONC RENDUS SÉPARÉMENT, et c'est l'affichage
 *  qui décide de la forme : « ×2 » pour des entiers, « 2/3 » pour une
 *  avancée, « 2/3 + ×1 » quand on a les deux. Une fraction ne se
 *  confond pas avec une multiplication. */
export interface CompteDeCase {
  /** Combien de fossiles entiers, ou `null` s'il n'y en a aucun. */
  readonly entiers: number | null;
  /** L'avancée en morceaux, ou `null` quand elle n'apprend rien.
   *
   *  ELLE N'APPREND RIEN DANS UN SEUL CAS : des entiers en main et
   *  zéro morceau. Écrire « 0/3 » à côté de « ×2 » ferait croire à un
   *  manque alors qu'il n'y a rien à compléter. */
  readonly morceaux: { readonly a: number; readonly requis: number } | null;
}

export function compteDeLaCase(c: CaseDeFossile): CompteDeCase {
  return {
    entiers: c.entiers > 0 ? c.entiers : null,
    morceaux: c.morceaux > 0 || c.entiers === 0 ? { a: c.morceaux, requis: c.requis } : null,
  };
}

/** Le compte en toutes lettres : « ×2 », « 2/3 », « 2/3 + ×1 », « 0/3 ». */
export function texteDuCompte(n: CompteDeCase): string {
  const f = n.morceaux === null ? null : `${n.morceaux.a}/${n.morceaux.requis}`;
  const e = n.entiers === null ? null : `×${n.entiers}`;
  if (f !== null && e !== null) return `${f} + ${e}`;
  //  L'UN DES DEUX EST TOUJOURS LÀ : `compteDeLaCase` ne rend jamais
  //  deux `null`. Sans entier, les morceaux sont écrits même à zéro.
  return (f ?? e) as string;
}

/** Ce qu'une case montre : un fossile entier, des morceaux, ou rien. */
export function cequOnADeLaCase(c: CaseDeFossile): "entier" | "morceaux" | "rien" {
  if (c.entiers > 0) return "entier";
  if (c.morceaux > 0) return "morceaux";
  return "rien";
}

/** Le sujet où l'on réveille un fossile. */
export const SUJET_FOSSILES = 99;

const MARQUE = "#wm-fossile=";

/** Ce que le fragment transportait, ou `null`.
 *
 *  TOUT EST VÉRIFIÉ, parce que le fragment vient de la barre
 *  d'adresse : n'importe qui peut en fabriquer un et l'envoyer à
 *  quelqu'un d'autre. Une clef inconnue ne donne rien. */
export interface LuDuFragment {
  readonly fossile: Fossile;
  readonly avecQuoi: "entier" | "morceaux";
  /** La seconde moitié d'une paire, ou `null`. */
  readonly seconde:
    | { readonly fossile: Fossile; readonly avecQuoi: "entier" | "morceaux" }
    | null;
}

/** Le contenu JSON du fragment, ou `null` s'il n'y en a pas. */
function chargeDuFragment(hash: string): Record<string, unknown> | null {
  if (!hash.startsWith(MARQUE)) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(decodeURIComponent(hash.slice(MARQUE.length)));
  } catch {
    return null;
  }
  if (typeof brut !== "object" || brut === null) return null;
  return brut as Record<string, unknown>;
}

/** Toutes les demandes d'un fragment, vérifiées une par une.
 *
 *  UNE DEMANDE FAUSSE N'EN EMPORTE PAS UNE BONNE : on garde celles
 *  qui tiennent et on jette les autres, parce qu'un panier de cinq
 *  dont une clef a été mal recopiée ne doit pas rendre la page
 *  muette. Rien de valable du tout rend `null`, comme avant. */
export function lireLesDemandes(hash: string, lus: LesFossiles): LuDuFragment[] | null {
  const o = chargeDuFragment(hash);
  if (o === null) return null;
  const brutes = Array.isArray(o.d) ? o.d : [o];
  const lues: LuDuFragment[] = [];
  for (const x of brutes.slice(0, DEMANDES_MAX)) {
    if (typeof x !== "object" || x === null) continue;
    const u = uneDuFragment(x as Record<string, unknown>, lus);
    if (u !== null) lues.push(u);
  }
  return lues.length === 0 ? null : lues;
}

function uneDuFragment(
  o: Record<string, unknown>,
  lus: LesFossiles,
): LuDuFragment | null {
  const avec = (x: unknown): "entier" | "morceaux" | null =>
    x === "entier" || x === "morceaux" ? x : null;
  const avecQuoi = avec(o.q);
  const fossile = lus.fossiles.find((f) => f.clef === o.f) ?? null;
  if (avecQuoi === null || fossile === null) return null;
  if (o.g === undefined) return { fossile, avecQuoi, seconde: null };

  //  DEUX CLEFS NE SUFFISENT PAS : il faut qu'elles fassent une paire
  //  CONNUE, dans un sens ou dans l'autre. Le fragment vient de la
  //  barre d'adresse, et n'importe qui peut en fabriquer un ; sans
  //  cette vérification, un lien envoyé à quelqu'un d'autre écrirait
  //  dans son message une demande que la base refusera cinq minutes
  //  plus tard, sans qu'il comprenne pourquoi.
  const autre = lus.fossiles.find((f) => f.clef === o.g) ?? null;
  const r = avec(o.r);
  if (autre === null || r === null) return null;
  const vraie = lus.paires.some((p) =>
    (p.haut === fossile.clef && p.bas === autre.clef) ||
    (p.haut === autre.clef && p.bas === fossile.clef)
  );
  if (!vraie) return null;
  return { fossile, avecQuoi, seconde: { fossile: autre, avecQuoi: r } };
}

/** L'espèce qu'une paire rend, pour la dire dans le formulaire. */
export function especeDeLaPaire(lus: LesFossiles, a: string, b: string): string {
  const p = lus.paires.find((x) =>
    (x.haut === a && x.bas === b) || (x.haut === b && x.bas === a)
  );
  return p?.espece ?? "";
}

/** `[[WM-FOSSILE:clef:avecQuoi]]`, et la paire en deux fois.
 *
 *  LE MARQUEUR PORTE CE QU'IL FAUT POUR AGIR, et rien de plus : quel
 *  fossile, et ce qu'on sort du sac. Le reste — l'espèce, le nombre de
 *  morceaux — se retrouve dans `data/fossiles.json`, donc l'écrire
 *  dans le message aurait été une deuxième vérité à tenir d'accord.
 *
 *  LES CROCHETS DOUBLES, comme les autres blocs : Forumactif ne
 *  connaît pas cette balise, donc elle traverse l'éditeur, le BBCode
 *  et le nettoyage sans être transformée. */
export function marqueurDeFossile(
  fossile: Fossile,
  avecQuoi: "entier" | "morceaux",
  seconde?: { readonly fossile: Fossile; readonly avecQuoi: "entier" | "morceaux" },
): string {
  const un = `${fossile.clef}:${avecQuoi}`;
  return seconde === undefined
    ? `[[WM-FOSSILE:${un}]]`
    : `[[WM-FOSSILE:${un};${seconde.fossile.clef}:${seconde.avecQuoi}]]`;
}

/* ── PLUSIEURS FOSSILES EN UNE FOIS ───────────────────────────────────
 *
 *  « Fossile : comment on en ramène plusieurs à la vie en même
 *  temps ? » — 9 décembre 2026. On ne pouvait pas : un clic, un
 *  fossile, un message. Le staff recevait trois sujets pour trois
 *  fossiles sortis du même sac le même soir.
 *
 *  DEUX SÉPARATEURS, ET ILS NE SE MÉLANGENT PAS. Le `;` existait
 *  déjà et veut dire « ces deux moitiés font UNE espèce » ; il reste
 *  à lui. Le `|` sépare des demandes qui n'ont rien à voir entre
 *  elles. Les deux ensemble se lisent sans ambiguïté :
 *
 *      [[WM-FOSSILE:ambre:morceaux|oiseau:entier;dragon:morceaux]]
 *                   └ une demande └ une autre, qui est une paire
 *
 *  LE NOMBRE EST BORNÉ par la table elle-même : on ne peut pas
 *  demander plus de fossiles qu'il n'en existe. */
export const DEMANDES_MAX = 15;

/** Une demande : un fossile, ce qu'on en sort, et la seconde moitié
 *  quand c'est une paire. C'est la forme que le fragment rend
 *  déjà, pour une seule. */
export interface Demande {
  readonly fossile: Fossile;
  readonly avecQuoi: "entier" | "morceaux";
  readonly seconde:
    | { readonly fossile: Fossile; readonly avecQuoi: "entier" | "morceaux" }
    | null;
  /** L'espèce attendue : celle du fossile, ou celle de la paire. */
  readonly espece: string;
}

/** Le marqueur de plusieurs demandes, dans l'ordre reçu. */
export function marqueurDesDemandes(demandes: readonly Demande[]): string {
  const un = (d: Demande): string =>
    d.seconde === null
      ? `${d.fossile.clef}:${d.avecQuoi}`
      : `${d.fossile.clef}:${d.avecQuoi};${d.seconde.fossile.clef}:${d.seconde.avecQuoi}`;
  return `[[WM-FOSSILE:${demandes.map(un).join("|")}]]`;
}

/** Ce que le panier écrit dans la réponse.
 *
 *  UNE SEULE DEMANDE GARDE SA PHRASE. Elle est déjà posée sur le
 *  forum, le staff l'a lue cent fois, et « Je souhaite ramener 1
 *  pokémon à la vie : — Ptéra, avec… » serait une régression de
 *  langue pour rien.
 *
 *  AU-DELÀ, UNE LISTE. Trois phrases « Je souhaite ramener » à la
 *  suite se lisent mal et cachent le nombre, qui est justement ce
 *  que le staff doit voir en premier. */
export function messageDesDemandes(
  demandes: readonly Demande[],
  morceauxParFossile: number,
): string {
  if (demandes.length === 0) return "";
  const dit = (f: Fossile, q: "entier" | "morceaux"): string =>
    q === "entier"
      ? `mon ${f.objet}`
      : `mes ${morceauxParFossile} Morceau${morceauxParFossile > 1 ? "x" : ""} de ${f.objet}`;
  const avec = (d: Demande): string =>
    d.seconde === null
      ? dit(d.fossile, d.avecQuoi)
      : `${dit(d.fossile, d.avecQuoi)} et ${dit(d.seconde.fossile, d.seconde.avecQuoi)}`;

  if (demandes.length === 1) {
    const d = demandes[0];
    return [
      `Je souhaite ramener ${d.espece} à la vie avec ${avec(d)}.`,
      "",
      marqueurDesDemandes(demandes),
    ].join("\n");
  }
  return [
    `Je souhaite ramener ${demandes.length} pokémons à la vie :`,
    ...demandes.map((d) => `— ${d.espece}, avec ${avec(d)}.`),
    "",
    marqueurDesDemandes(demandes),
  ].join("\n");
}

/** L'adresse de la réponse pour un panier entier.
 *
 *  MÊME FRAGMENT, MÊME RÈGLE : on n'emporte que des clefs, jamais la
 *  phrase. Au-delà de `DEMANDES_MAX`, la liste est coupée — un
 *  fragment fabriqué à la main ne fera pas écrire un roman. */
export function adresseDesDemandes(
  demandes: readonly {
    readonly clef: string;
    readonly avecQuoi: "entier" | "morceaux";
    readonly seconde?: { readonly clef: string; readonly avecQuoi: "entier" | "morceaux" };
  }[],
): string {
  const charge = {
    d: demandes.slice(0, DEMANDES_MAX).map((x) =>
      x.seconde === undefined
        ? { f: x.clef, q: x.avecQuoi }
        : { f: x.clef, q: x.avecQuoi, g: x.seconde.clef, r: x.seconde.avecQuoi }
    ),
  };
  return `/post?t=${SUJET_FOSSILES}&mode=reply${MARQUE}` +
    encodeURIComponent(JSON.stringify(charge));
}
