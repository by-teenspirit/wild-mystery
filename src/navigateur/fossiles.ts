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

/** Le compte à afficher sur une case : « ×2 », et rien d'autre.
 *
 *  L'ENTIER L'EMPORTE QUAND ON EN A UN : montrer « ×0 » à côté d'un
 *  fossile entier qu'on possède serait faux. */
export function compteDeLaCase(c: CaseDeFossile): string {
  return `×${c.entiers > 0 ? c.entiers : c.morceaux}`;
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

/** L'adresse de la réponse, avec de quoi réécrire le formulaire.
 *
 *  LE FRAGMENT, ET PAS AUTRE CHOSE — même raison que le signalement :
 *  il part avec la navigation, ne quitte jamais le navigateur, n'est
 *  pas envoyé au serveur, et se lit sans rien stocker.
 *
 *  ON N'EMPORTE QUE LA CLEF DU FOSSILE ET CE QU'ON UTILISE. Le texte
 *  se reconstruit à l'arrivée depuis `data/fossiles.json`, qui est la
 *  source : emporter la phrase ferait du fragment un endroit d'où
 *  écrire ce qu'on veut dans un message signé par quelqu'un d'autre. */
export function adresseDuFormulaire(
  clef: string,
  avecQuoi: "entier" | "morceaux",
  //  LA SECONDE MOITIÉ, pour les quatre paires de Galar. Elle voyage
  //  par le même chemin et subit la même vérification : une clef
  //  inconnue, ou deux clefs qui ne font pas une paire, ne donnent
  //  rien.
  seconde?: { readonly clef: string; readonly avecQuoi: "entier" | "morceaux" },
): string {
  const charge = seconde === undefined
    ? { f: clef, q: avecQuoi }
    : { f: clef, q: avecQuoi, g: seconde.clef, r: seconde.avecQuoi };
  return `/post?t=${SUJET_FOSSILES}&mode=reply${MARQUE}` +
    encodeURIComponent(JSON.stringify(charge));
}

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

export function lireLeFragment(hash: string, lus: LesFossiles): LuDuFragment | null {
  if (!hash.startsWith(MARQUE)) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(decodeURIComponent(hash.slice(MARQUE.length)));
  } catch {
    return null;
  }
  if (typeof brut !== "object" || brut === null) return null;
  const o = brut as Record<string, unknown>;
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

/** Ce que le bouton écrit dans la réponse.
 *
 *  ── UNE PHRASE, ET UN MARQUEUR ──────────────────────────────────────
 *
 *  « Quand je dois ramener le fossile à la vie, on peut pas simplement
 *  faire comme sur les zones rp ? Quand on clique sur "Ramener un
 *  fossile à la vie", ça génère une réponse avec un joli code : Je
 *  souhaite ramener "tel" pokémon à la vie avec : soit mes 3 morceaux
 *  de fossile "X", soit mon fossile "X". Et on met un marqueur sur le
 *  message, le maître du jeu passe derrière ? » — 8 décembre 2026.
 *
 *  CE QU'IL Y AVAIT : trois lignes de formulaire — « Lien vers la carte
 *  dresseur : », « Nombre de morceaux de fossile : », « Ce que je sors
 *  de mon sac : ». C'était le formulaire que t99 demandait de remplir à
 *  la main, et le bouton le remplissait à la place du joueur. Il n'y a
 *  plus de formulaire à remplir : il y a une demande à faire.
 *
 *  LA PHRASE DIT L'ESPÈCE, parce que c'est ce que le joueur veut et ce
 *  que le staff doit vérifier. Le marqueur dit le reste, et il ne se
 *  lit pas — `marqueurs.ts` le masque, et `module-fossiles.ts` dessine
 *  la carte par-dessus.
 *
 *  LE MARQUEUR N'OUVRE AUCUN DROIT. La base relit le sac avant de
 *  consommer quoi que ce soit, et son refus « FOSSILE_ABSENT » existe
 *  depuis la 0013 pour ça. Taper le marqueur à la main ne donne rien. */
export function messageDuFormulaire(
  fossile: Fossile,
  avecQuoi: "entier" | "morceaux",
  morceauxParFossile: number,
  seconde?: {
    readonly fossile: Fossile;
    readonly avecQuoi: "entier" | "morceaux";
    readonly espece: string;
  },
): string {
  //  « mes 3 morceaux de fossile X » / « mon fossile X », dans ses
  //  mots. Le singulier et le pluriel comptent : un joueur qui lit
  //  « mes 1 morceaux » voit tout de suite que personne n'a relu.
  const dit = (f: Fossile, q: "entier" | "morceaux"): string =>
    q === "entier"
      ? `mon ${f.objet}`
      : `mes ${morceauxParFossile} Morceau${morceauxParFossile > 1 ? "x" : ""} de ${f.objet}`;

  if (seconde === undefined) {
    return [
      `Je souhaite ramener ${fossile.espece} à la vie avec ${dit(fossile, avecQuoi)}.`,
      "",
      marqueurDeFossile(fossile, avecQuoi),
    ].join("\n");
  }
  //  UNE PAIRE PART EN UNE SEULE PHRASE, les deux moitiés ensemble :
  //  c'est l'espèce qui explique au staff pourquoi deux fossiles
  //  quittent le sac d'un coup.
  return [
    `Je souhaite ramener ${seconde.espece} à la vie avec ${dit(fossile, avecQuoi)} et ${
      dit(seconde.fossile, seconde.avecQuoi)
    }.`,
    "",
    marqueurDeFossile(fossile, avecQuoi, seconde),
  ].join("\n");
}
