// ════════════════════════════════════════════════════════════════════
//  src/navigateur/carte.ts
//
//  La carte de Rhode : les RÈGLES, sans une ligne de DOM.
//
//  ── CE QUE CE FICHIER DÉCIDE ────────────────────────────────────────
//
//  Trois choses, et elles tiennent toutes les trois en une phrase :
//
//  1. ce qu'est un lieu lisible — et ce qu'on fait d'un lieu bancal ;
//  2. où l'on se trouve quand on se déplace dans la carte, et jusqu'où
//     on peut aller ;
//  3. comment un comptage relevé ailleurs vient se poser sur un lieu.
//
//  Le dessin, le panneau, la liste et la souris sont dans
//  `src/adaptateurs/navigateur/module-carte.ts`.
//
//  ── POURQUOI LE DÉPLACEMENT EST ICI ET PAS DANS LE MODULE ───────────
//
//  Parce que c'est de l'arithmétique, et que l'arithmétique d'une carte
//  qu'on traîne à la souris est exactement le genre de code qui se
//  trompe d'un signe et qu'on ne voit qu'en ligne, sur un écran étroit,
//  un jour où on cherchait autre chose. `deplacer` et `borner` se
//  testent en une ligne chacun.
//
//  ── LA COULEUR NE DIT JAMAIS RIEN TOUTE SEULE ───────────────────────
//
//  Callista veut « un code couleur ville, un code couleur pour les
//  zones palier 1, palier 2, palier 3 ». On le fait — et on écrit le
//  palier EN TOUTES LETTRES partout où la couleur le dit : sur la
//  vignette de la liste, dans le panneau, et dans le nom accessible de
//  la forme. Un joueur daltonien ne doit pas avoir à deviner, et il y
//  en a un sur douze.
// ════════════════════════════════════════════════════════════════════

/** Ce qu'un lieu de la carte est, une fois relu. */
export type Lieu = {
  /** L'identifiant Forumactif, qui fait le lien avec la page du forum. */
  readonly forumId: number;
  readonly nom: string;
  /** `zone` se parcourt, `ville` s'habite, `ligue` s'arpente sur
   *  invitation. Les trois se dessinent autrement. */
  readonly type: "zone" | "ville" | "ligue";
  /** 1, 2 ou 3 pour une zone ; absent pour le reste. */
  readonly palier?: 1 | 2 | 3;
  /** Les niveaux recommandés, écrits tels qu'on les affiche. */
  readonly niveau: string;
  readonly description: string;
  /** Le contour, en chemin SVG. Les villes n'en ont pas : ce sont des
   *  épingles, pas des territoires. */
  readonly forme?: string;
  /** Où poser la forme ou l'épingle, dans le repère de la carte. */
  readonly ancre: { readonly x: number; readonly y: number };
  /** Où poser le NOM, qui n'est pas forcément sur le lieu.
   *
   *  VINGT-SIX NOMS SUR 1000 × 640 SE MARCHENT DESSUS : « Mont
   *  Bataille » tombait sur « Suerebe », « Phenacit » sur « Fleuve
   *  Paisible ». Les positions sont écartées une fois pour toutes
   *  dans `data/carte.json`, par relaxation, et pas à l'exécution :
   *  la carte doit être la même à chaque chargement, et mesurer du
   *  texte à chaque redessin coûterait cher pour rien.
   *
   *  Absente, le nom se pose sur l'ancre — c'est le cas d'une carte
   *  écrite à la main. */
  readonly etiquette?: { readonly x: number; readonly y: number };
  /** L'image d'en-tête du panneau, demandée le 8 octobre : « on doit
   *  avoir une image ou un fond pour chaque catégorie ».
   *
   *  ABSENTE, LE PANNEAU NE MET PAS DE TROU : la feuille 16 retombe
   *  sur `--wm-bandeau-categorie`, le même bandeau que les en-têtes
   *  de catégorie. Aucun lieu n'a encore la sienne — il faut
   *  vingt-six images, et elles n'existent pas. */
  readonly image?: string;
};

/** Le repère dans lequel toutes les coordonnées sont écrites. */
export type Repere = { readonly largeur: number; readonly hauteur: number };

/** La mer, calculée par `outils/carte-mer.py` depuis le contour du
 *  continent.
 *
 *  ── POURQUOI ELLE EST DANS LE SVG ET PAS EN IMAGE DE FOND ───────────
 *
 *  Une image posée sur le cadre ne suivrait ni le déplacement ni le
 *  zoom : on traînerait le continent sur une mer immobile. Et elle ne
 *  se calerait pas — le SVG se met à l'échelle en `meet`, un fond CSS
 *  en `cover`, et les deux ne coïncident qu'à un seul rapport de
 *  côtés. Dessinée ici, elle est calée sur la côte par construction.
 *
 *  ELLE EST FACULTATIVE. Une carte sans `mer` se dessine sur l'aplat
 *  du cadre, comme avant : le jour où Callista donne sa vraie carte,
 *  le contour change et la mer se recalcule — mais entre les deux, la
 *  carte marche. */
export type Mer = {
  /** Les rivages parallèles, de la PLUS PROCHE de la côte à la plus
   *  lointaine. Le module les peint dans l'ordre inverse, pour
   *  qu'elles s'emboîtent au lieu de se recouvrir. */
  readonly bandes: readonly string[];
  /** Les ronds dans l'eau. */
  readonly rides: readonly {
    readonly x: number;
    readonly y: number;
    readonly r: number;
  }[];
};

export type Carte = {
  readonly repere: Repere;
  /** Le contour du continent, en chemin SVG. */
  readonly terre: string;
  /** Les îles, séparées du continent. L'Île Ténèbra en est une, et
   *  c'est ce qui justifie le port de la Relique Sacrée : on ne s'y
   *  rend pas à pied. */
  readonly iles: readonly string[];
  /** L'adresse de la carte PEINTE, posée dans le SVG derrière les
   *  zones.
   *
   *  ELLE EST FACULTATIVE, ET C'EST LE POINT. Le dessin vectoriel —
   *  mer, terre, territoires — reste dessous : si l'adresse tombe, ou
   *  tant qu'elle n'est pas renseignée, la carte marche, elle est
   *  simplement moins belle. Une image qui ne charge pas ne doit
   *  jamais laisser un trou là où il y avait un continent. */
  readonly fond: string;
  readonly lieux: readonly Lieu[];
  readonly mer?: Mer;
};

const TYPES = new Set(["zone", "ville", "ligue"]);

function texte(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

function nombre(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Relit un lieu. Rend `null` si quoi que ce soit manque.
 *
 *  ON NE RÉPARE RIEN. Un lieu sans nom, sans identifiant de forum ou
 *  sans ancre ne peut ni se dessiner, ni se cliquer, ni mener quelque
 *  part : le poser quand même donnerait une tache muette au milieu de
 *  la carte, et c'est pire qu'un trou. */
export function lieuDepuis(brut: unknown): Lieu | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const forumId = nombre(o.forumId);
  const nom = texte(o.nom);
  const type = texte(o.type);
  const ancre = o.ancre as Record<string, unknown> | undefined;
  const x = nombre(ancre?.x);
  const y = nombre(ancre?.y);
  if (forumId === null || nom === "" || !TYPES.has(type) || x === null || y === null) {
    return null;
  }
  const p = nombre(o.palier);
  const palier = p === 1 || p === 2 || p === 3 ? (p as 1 | 2 | 3) : undefined;
  const forme = texte(o.forme);
  const image = texte(o.image);
  const e = o.etiquette as Record<string, unknown> | undefined;
  const ex = nombre(e?.x);
  const ey = nombre(e?.y);
  return {
    forumId,
    nom,
    type: type as Lieu["type"],
    ...(palier === undefined ? {} : { palier }),
    niveau: texte(o.niveau),
    description: texte(o.description),
    ...(forme === "" ? {} : { forme }),
    ancre: { x, y },
    ...(ex === null || ey === null ? {} : { etiquette: { x: ex, y: ey } }),
    ...(image === "" ? {} : { image }),
  };
}

/** Relit la carte entière.
 *
 *  Rend `null` s'il ne reste aucun lieu lisible : une carte vide n'est
 *  pas une carte, et le module préfère ne rien poser du tout plutôt
 *  qu'un cadre avec un océan dedans. */
export function carteDepuis(brut: unknown): Carte | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const r = o.repere as Record<string, unknown> | undefined;
  const largeur = nombre(r?.largeur) ?? 1000;
  const hauteur = nombre(r?.hauteur) ?? 640;
  const bruts = Array.isArray(o.lieux) ? o.lieux : [];
  const lieux = bruts.map(lieuDepuis).filter((l): l is Lieu => l !== null);
  if (lieux.length === 0) return null;
  const mer = merDepuis(o.mer);
  const iles = (Array.isArray(o.iles) ? o.iles : [])
    .map(texte).filter((i) => i !== "");
  return {
    repere: { largeur, hauteur },
    terre: texte(o.terre),
    iles,
    fond: texte(o.fond),
    lieux,
    ...(mer === null ? {} : { mer }),
  };
}

/** Relit la mer. Rend `null` dès qu'elle est douteuse.
 *
 *  ON NE GARDE PAS UNE MER À MOITIÉ. Trois bandes sur quatre, ou des
 *  bandes sans rides, c'est un fichier à moitié écrit : on retombe sur
 *  l'aplat, qui est une mer honnête. Une bande manquante, elle,
 *  laisserait un trou en forme de rivage au milieu de l'eau. */
export function merDepuis(brut: unknown): Mer | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  if (!Array.isArray(o.bandes)) return null;
  const bandes = o.bandes.map(texte).filter((b) => b !== "");
  if (bandes.length !== o.bandes.length || bandes.length === 0) return null;
  const brutes = Array.isArray(o.rides) ? o.rides : [];
  const rides: { x: number; y: number; r: number }[] = [];
  for (const b of brutes) {
    const p = b as Record<string, unknown>;
    const x = nombre(p?.x);
    const y = nombre(p?.y);
    const r = nombre(p?.r);
    //  Un rayon nul ou négatif ferait un cercle invisible ou une
    //  erreur de rendu selon le navigateur. On le laisse tomber.
    if (x === null || y === null || r === null || r <= 0) continue;
    rides.push({ x, y, r });
  }
  return { bandes, rides };
}

// ── le classement ───────────────────────────────────────────────────

/** Le nom de la famille d'un lieu, écrit pour être lu.
 *
 *  C'EST CE TEXTE QUI DOUBLE LA COULEUR. Il part dans l'étiquette de la
 *  liste, dans le panneau, et dans le `aria-label` de la forme : les
 *  trois endroits où la couleur, seule, laisserait quelqu'un dehors. */
export function familleDe(lieu: Lieu): string {
  if (lieu.type === "ville") return "Ville";
  //  LA LIGUE RESTE « LIGUE », MÊME AVEC UN PALIER. Mont Bataille en a
  //  un depuis le 3 décembre — « il faut valider le palier 3 pour y
  //  accéder » —, et l'y écrire ici ferait une CINQUIÈME famille dans
  //  la légende, pour un seul lieu. Le harnais l'a dit tout de suite.
  //  La condition se lit dans le panneau, par `conditionDEntree`.
  if (lieu.type === "ligue") return "Ligue";
  return `Palier ${lieu.palier ?? "?"}`;
}

/** Ce qu'il faut avoir pour entrer. Chaîne vide quand il n'y a rien à
 *  demander — une ville est ouverte à tout le monde.
 *
 *  « Mont Bataille : il faut valider le palier 3 pour y accéder. Mais
 *  ça ne change rien. » — 3 décembre. Ça ne changeait rien parce que
 *  rien ne le DISAIT : le palier était dans la donnée des zones, la
 *  couleur le peignait, et aucun écran n'écrivait la condition.
 *
 *  ── CE QUE CETTE PHRASE EST, ET CE QU'ELLE N'EST PAS ───────────────
 *
 *  C'est la RÈGLE, écrite là où on la lit. Ce n'est pas la SERRURE :
 *  la porte d'un forum est une permission de groupe de Forumactif, qui
 *  se règle dans le panneau d'administration et que rien, dans ce
 *  dépôt, ne peut poser à sa place. Les deux doivent dire la même
 *  chose ; celle-ci rend l'écart visible au lieu de le laisser muet. */
export function conditionDEntree(lieu: Lieu): string {
  if (lieu.type === "ville") return "";
  const p = lieu.palier;
  if (p === undefined || p === null) return "";
  //  ── ON NE LE DIT PAS DEUX FOIS ─────────────────────────────────
  //
  //  « Sur la map, tu écris : Palier 1 / Abordable / Niveaux 1 à 20 /
  //  Palier 1 exigé pour entrer. Enlève : Palier 1 exigé pour
  //  entrer. » — 3 décembre.
  //
  //  Elle a raison, et la raison est précise : sur une zone de
  //  palier, la FAMILLE écrit déjà « Palier 1 » en tête de la
  //  bannière. La condition répétait le même mot deux lignes plus
  //  bas, et une bannière de quatre lignes dont deux disent la même
  //  chose ne se lit plus.
  //
  //  ELLE RESTE LÀ OÙ ELLE APPREND QUELQUE CHOSE. Mont Bataille est
  //  une LIGUE : sa famille dit « Ligue », pas « Palier 3 ». Sans
  //  cette ligne, rien n'écrirait qu'il faut le palier 3 pour y
  //  entrer — et c'est précisément le défaut qu'elle a signalé le
  //  matin même, « ça ne change rien ».
  if (familleDe(lieu) === `Palier ${p}`) return "";
  return `Palier ${p} exigé pour entrer`;
}

/** La clé de style que la feuille 16 utilise, en `data-wm-famille`.
 *
 *  Un mot sans accent ni espace, parce qu'il devient un sélecteur
 *  d'attribut et qu'on ne veut pas avoir à le citer. */
export function cleDeFamille(lieu: Lieu): string {
  if (lieu.type === "ville") return "ville";
  if (lieu.type === "ligue") return "ligue";
  return `palier${lieu.palier ?? 0}`;
}

/** L'ordre de la liste de droite.
 *
 *  Les villes d'abord — c'est de là qu'on part —, puis les zones par
 *  palier croissant, puis la Ligue, qui est l'arrivée. À l'intérieur
 *  d'un groupe, l'ordre du fichier est gardé : c'est celui de la carte,
 *  et deux ordres différents entre la liste et le dessin se paient en
 *  allers-retours des yeux. */
export function rang(lieu: Lieu): number {
  if (lieu.type === "ville") return 0;
  if (lieu.type === "ligue") return 9;
  return lieu.palier ?? 8;
}

/** Les lieux, rangés. Le tri est STABLE en JavaScript depuis 2019 :
 *  l'ordre du fichier survit à l'intérieur de chaque groupe. */
export function ranger(lieux: readonly Lieu[]): readonly Lieu[] {
  return [...lieux].sort((a, b) => rang(a) - rang(b));
}

/** Un groupe de la liste de droite : son titre, sa clé de style, ses
 *  lieux. */
export type Groupe = {
  /** Le titre du groupe, au pluriel quand il y a lieu. */
  readonly titre: string;
  /** La famille au singulier, telle que `familleDe` l'écrit : elle
   *  sert encore dans le panneau et les noms accessibles. */
  readonly famille: string;
  readonly cle: string;
  readonly lieux: readonly Lieu[];
};

/** Le titre d'un groupe. « Ville » au singulier au-dessus de huit
 *  villes se lit mal ; les paliers, eux, sont déjà des noms propres. */
export function titreDeFamille(lieu: Lieu): string {
  if (lieu.type === "ville") return "Les villes";
  if (lieu.type === "ligue") return "La ligue";
  return `Palier ${lieu.palier ?? "?"}`;
}

/** Les lieux, rangés PUIS regroupés par famille.
 *
 *  ── POURQUOI ON GROUPE ──────────────────────────────────────────────
 *
 *  Vingt-six entrées plates, chacune portant son palier écrit à droite,
 *  c'est vingt-six fois le même mot à relire. Demandé le 8 octobre :
 *  « pour la liste : améliore la hiérarchie, et l'affichage ». Un titre
 *  par famille dit le palier UNE fois, et les entrées n'ont plus qu'à
 *  porter leur nom.
 *
 *  LE GROUPAGE SUIT `ranger`, IL NE LE REFAIT PAS. On parcourt la liste
 *  déjà triée et on coupe au changement de clé : si `rang` change
 *  demain, les groupes changent avec lui, et il n'y a pas deux ordres à
 *  garder d'accord. */
export function grouper(lieux: readonly Lieu[]): readonly Groupe[] {
  const sortie: { titre: string; famille: string; cle: string; lieux: Lieu[] }[] = [];
  for (const lieu of ranger(lieux)) {
    const cle = cleDeFamille(lieu);
    const dernier = sortie[sortie.length - 1];
    if (dernier !== undefined && dernier.cle === cle) dernier.lieux.push(lieu);
    else {
      sortie.push({
        titre: titreDeFamille(lieu),
        famille: familleDe(lieu),
        cle,
        lieux: [lieu],
      });
    }
  }
  return sortie;
}

/** L'ordre dans lequel les lieux se DESSINENT, qui n'est pas celui
 *  dans lequel ils se lisent.
 *
 *  ── CE QUI SE PASSE QUAND ON L'OUBLIE ───────────────────────────────
 *
 *  Dans un SVG, c'est l'ordre du document qui fait l'empilement. Au
 *  premier jet on dessinait simplement `ranger` à l'envers — les
 *  villes en dernier, donc au-dessus. Mais la Ligue a le rang 9 : à
 *  l'envers, elle passait EN PREMIER, et la tache de « Lande
 *  Broussailleuse » venait recouvrir le nom « Mont Bataille », qu'on
 *  lisait à moitié. Un défaut qu'aucun test ne voyait et qu'il a fallu
 *  regarder pour trouver.
 *
 *  LA RÈGLE N'EST DONC PAS LE RANG, C'EST LA FORME. Ce qui a un
 *  contour est un territoire : ça s'étale, ça va dessous. Ce qui n'en
 *  a pas est une épingle : c'est un point, ça va dessus. Les villes ET
 *  la Ligue sont des épingles, et elles passent ensemble à la fin. */
export function ordreDeDessin(lieux: readonly Lieu[]): readonly Lieu[] {
  //  À l'envers du rang À L'INTÉRIEUR des territoires : le palier 3
  //  est le plus foncé et le plus large, il tient le fond ; le palier
  //  1 se pose dessus.
  const envers = [...ranger(lieux)].reverse();
  return [
    ...envers.filter((l) => l.forme !== undefined),
    ...envers.filter((l) => l.forme === undefined),
  ];
}

/** L'adresse de la page d'un forum.
 *
 *  Forumactif accepte `/fNN-` sans le nom : il redirige vers l'adresse
 *  complète. C'est l'inverse exact de `forumDeLAdresse`, et les deux
 *  sont ici pour qu'un seul test les tienne.
 *
 *  Demandé le 8 octobre : « cliquer sur la catégorie à droite nous fait
 *  rentrer dans la catégorie ». */
export function adresseDuForum(forumId: number): string {
  return `/f${forumId}-`;
}

// ── se déplacer dans la carte ───────────────────────────────────────

/** La fenêtre qu'on regarde, dans le repère de la carte. C'est
 *  exactement un `viewBox` SVG. */
export type Vue = {
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
};

/** Le zoom, borné. Au-delà de 2,6 on ne voit plus qu'une tache ; en
 *  deçà de 1, la carte flotte dans son cadre et le déplacement n'a plus
 *  de sens — c'est la vue d'ensemble, elle est le plancher. */
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 2.6;

/** Ramène une vue à l'intérieur du repère.
 *
 *  ── POURQUOI CETTE FONCTION EXISTE ──────────────────────────────────
 *
 *  Sans elle, on traîne la carte et on finit sur du vide : le continent
 *  sort par la gauche et il n'y a plus rien à l'écran, pas même un
 *  bord pour comprendre où l'on est. Une vraie carte s'arrête à ses
 *  bords.
 *
 *  LE CAS QUI SE TROMPE EST CELUI OÙ LA VUE EST PLUS GRANDE QUE LA
 *  CARTE — au zoom 1 avec un cadre plus large que haut, par exemple.
 *  `Math.min(max, Math.max(0, x))` donnerait alors un maximum négatif
 *  et collerait la carte en haut à gauche. On la CENTRE, ce qui est la
 *  seule chose sensée quand il y a du mou. */
export function borner(vue: Vue, repere: Repere): Vue {
  const bornerAxe = (v: number, taille: number, cadre: number): number => {
    const mou = cadre - taille;
    //  Pas de mou : la vue est plus large que la carte. On centre, et
    //  la position demandée n'a plus voix au chapitre.
    if (mou <= 0) return mou / 2;
    return Math.min(mou, Math.max(0, v));
  };
  return {
    x: bornerAxe(vue.x, vue.largeur, repere.largeur),
    y: bornerAxe(vue.y, vue.hauteur, repere.hauteur),
    largeur: vue.largeur,
    hauteur: vue.hauteur,
  };
}

/** Déplace la vue d'un glissement de souris.
 *
 *  `dx` et `dy` sont en unités de la CARTE, pas en pixels d'écran : la
 *  conversion se fait dans le module, qui seul connaît la taille réelle
 *  du cadre. Le sens est celui d'une carte qu'on traîne — on pousse le
 *  papier vers la droite, la fenêtre va vers la gauche. */
export function deplacer(vue: Vue, dx: number, dy: number, repere: Repere): Vue {
  return borner({ ...vue, x: vue.x - dx, y: vue.y - dy }, repere);
}

/** La vue qui cadre un lieu, au zoom donné, centrée sur son ancre.
 *
 *  Sert quand on clique dans la liste de droite : le lieu doit venir
 *  au milieu, sinon on clique un nom et il ne se passe rien de visible
 *  parce que la tache était déjà hors champ. */
export function cadrerSur(
  ancre: { readonly x: number; readonly y: number },
  zoom: number,
  repere: Repere,
): Vue {
  const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
  const largeur = repere.largeur / z;
  const hauteur = repere.hauteur / z;
  return borner(
    { x: ancre.x - largeur / 2, y: ancre.y - hauteur / 2, largeur, hauteur },
    repere,
  );
}

// ── ce que la page sait déjà ────────────────────────────────────────

/** Ce qu'on a pu relever sur un forum, ailleurs dans la page. */
export type Comptage = {
  readonly sujets: number | null;
  readonly messages: number | null;
  /** Le titre du dernier sujet, et où il mène. */
  readonly dernier?: { readonly titre: string; readonly url: string };
  /** L'adresse de l'avatar du dernier posteur. */
  readonly avatar?: string;
  /** Le nom de l'auteur du dernier message. */
  readonly qui?: string;
  /** La date du dernier message, recopiée telle quelle. */
  readonly quand?: string;
  /** LA DESCRIPTION ÉCRITE DANS LE PANNEAU D'ADMINISTRATION.
   *
   *  Demandée le 8 octobre : « la description doit s'appuyer sur celle
   *  qui est indiquée et qu'on a écrit dans les catégories ». Celles
   *  de `data/carte.json` étaient de moi ; celles-ci sont de
   *  Callista, et c'est le forum qui fait foi. */
  readonly description?: string;
  /** Les sous-forums, tels que la ligne les liste. */
  readonly sousForums?: readonly { readonly titre: string; readonly url: string }[];
  /** Des messages que le compte connecté n'a pas lus. */
  readonly nonLu?: boolean;
};

/** Lit un nombre dans un libellé de ModernBB — « 26 Sujets » → 26.
 *
 *  LES ESPACES DES MILLIERS COMPTENT : Forumactif écrit « 1 240 » avec
 *  une espace fine insécable qu'aucun `parseInt` ne franchit. On les
 *  retire avant de lire, et on nomme le caractère plutôt que de faire
 *  confiance à `\s`. */
export function nombreDans(libelle: string): number | null {
  const net = libelle.replace(/[\s  ]/g, "");
  const m = net.match(/-?\d+/);
  if (m === null) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

/** L'identifiant de forum contenu dans une adresse Forumactif.
 *
 *  `/f37-canyon-lekro` → 37. Rend `null` pour tout le reste : un lien
 *  de sujet, une ancre, une page de profil. */
export function forumDeLAdresse(url: string): number | null {
  const m = url.match(/\/f(\d+)-/);
  return m === null ? null : Number(m[1]);
}

// ── les étiquettes qui se marchent dessus ───────────────────────────

/** Une boîte d'étiquette, en unités de carte. */
export type Boite = {
  readonly cle: number;
  readonly x: number;
  readonly y: number;
  readonly largeur: number;
  readonly hauteur: number;
};

/** De combien on peut pousser une étiquette avant de mentir.
 *
 *  Au-delà, le nom ne désigne plus sa zone : mieux vaut un léger
 *  chevauchement qu'un nom posé sur le voisin. */
export const ECART_MAX = 20;

/** L'écart vertical à donner à chaque étiquette pour qu'aucune n'en
 *  recouvre une autre.
 *
 *  ── POURQUOI PAS DES COORDONNÉES À LA MAIN ──────────────────────────
 *
 *  « Le titre "Samaragd" et "Fleuve Paisible" se chevauchent »,
 *  9 octobre. On pourrait déplacer Samaragd de dix pixels dans
 *  `data/carte.json` et passer à la suite. Ça tiendrait jusqu'à la
 *  prochaine zone ajoutée, ou jusqu'au prochain renommage qui rallonge
 *  un nom — et on ne le verrait qu'en regardant.
 *
 *  Alors on mesure et on écarte. Les boîtes arrivent du navigateur,
 *  qui seul sait ce que font une police et un contour ; la règle, elle,
 *  est ici, et elle se teste sans navigateur.
 *
 *  ── LA RÈGLE ────────────────────────────────────────────────────────
 *
 *  Du haut vers le bas. Chaque étiquette est comparée à celles déjà
 *  posées ; si elle en touche une, elle descend juste assez pour la
 *  dégager, plus deux unités d'air. La PREMIÈRE ne bouge jamais : il
 *  faut un point fixe, sinon tout glisse.
 *
 *  Au-delà de `ECART_MAX`, on renonce et on laisse l'étiquette où elle
 *  est — un nom à vingt unités de sa zone ne désigne plus rien.
 *
 *  Rend un écart par clé, et seulement pour celles qui bougent. */
export function ecarterLesEtiquettes(boites: readonly Boite[]): ReadonlyMap<number, number> {
  const ordre = [...boites].sort((a, b) => a.y - b.y || a.x - b.x);
  const posees: Boite[] = [];
  const ecarts = new Map<number, number>();

  for (const b of ordre) {
    let dy = 0;
    //  On repasse tant qu'on bouge : dégager une voisine peut en
    //  rencontrer une autre juste en dessous.
    for (let tour = 0; tour < 8; tour += 1) {
      const gene = posees.find((p) =>
        b.x + dy * 0 < p.x + p.largeur && p.x < b.x + b.largeur &&
        b.y + dy < p.y + p.hauteur && p.y < b.y + dy + b.hauteur
      );
      if (gene === undefined) break;
      dy = gene.y + gene.hauteur + 2 - b.y;
      if (dy > ECART_MAX) break;
    }
    if (dy > ECART_MAX || dy <= 0) {
      posees.push(b);
      continue;
    }
    ecarts.set(b.cle, dy);
    posees.push({ ...b, y: b.y + dy });
  }
  return ecarts;
}

/** Le mot qui dit la difficulté d'un palier.
 *
 *  « Une indication du niveau de difficulté dans le panneau latéral ? »
 *  Trois paliers, trois mots. Le MOT et pas seulement la couleur : un
 *  joueur sur douze ne distingue pas le vert du rouge, et une pastille
 *  seule ne dit rien à qui écoute la page.
 *
 *  Une ville ou la Ligue n'ont pas de palier — elles n'ont donc pas de
 *  difficulté, et on rend la chaîne vide plutôt qu'un « Palier ? ». */
export function difficulteDe(lieu: Lieu): string {
  switch (lieu.palier) {
    case 1:
      return "Abordable";
    case 2:
      return "Exigeant";
    case 3:
      return "Redoutable";
    default:
      return "";
  }
}

// ── ce que l'entrée de la liste montre ──────────────────────────────

/*  ── LA LISTE DISAIT LE NOM, ET RIEN D'AUTRE ────────────────────────

    « On a l'habitude de voir les dernières catégories où y'a eu une
    réponse. Avec le modèle actuel, on est obligé de cliquer sur chaque
    zone pour avoir cette info. » — 4 décembre.

    ELLE AVAIT RAISON, ET LA DONNÉE ÉTAIT DÉJÀ LÀ. `Comptage` porte
    `dernier`, `qui` et `quand` depuis le 8 octobre : l'index les
    écrit sur chaque ligne de forum, et on les relevait déjà. Ils ne
    servaient qu'au panneau, c'est-à-dire après un clic. Vingt-six
    zones, vingt-six clics pour savoir où ça a bougé.

    CES DEUX FONCTIONS NE LISENT PAS LA PAGE et ne dessinent rien :
    elles mettent en phrase ce que le relevé contient, et c'est tout
    ce qu'on peut tester sans navigateur. */

/** Ce qu'on écrit sous le nom d'une zone : qui a répondu, et quand.
 *
 *  `null` quand le relevé n'est pas arrivé ou que le forum est vide —
 *  l'entrée n'écrit alors rien du tout. Une ligne « — » sous chaque
 *  nom ferait vingt-six tirets et ne dirait rien de plus que le vide. */
export function derniereReponse(c: Comptage | undefined): string | null {
  if (c === undefined) return null;
  const qui = (c.qui ?? "").trim();
  const quand = (c.quand ?? "").trim();
  if (qui === "" && quand === "") return null;
  if (qui === "") return quand;
  if (quand === "") return `par ${qui}`;
  return `par ${qui} · ${quand}`;
}

/** Les deux comptes d'une zone, en une ligne : « 12 sujets · 48 messages ».
 *
 *  ZÉRO N'EST PAS « JE NE SAIS PAS », et la distinction est celle que
 *  le panneau tient déjà : un forum vide dit « 0 sujets », un relevé
 *  qui n'est pas arrivé rend `null` et l'entrée garde son tiret.
 *
 *  LE PLURIEL À ZÉRO EST CELUI DU PANNEAU, pas une distraction :
 *  `dit()` écrit « 0 sujets » depuis octobre, et deux conventions
 *  côte à côte dans la même colonne se verraient plus que l'erreur
 *  d'usage. */
export function chiffresEnClair(c: Comptage | undefined): string | null {
  if (c === undefined) return null;
  const bout = (n: number | null | undefined, un: string, plusieurs: string): string | null =>
    n === null || n === undefined ? null : `${n} ${n === 1 ? un : plusieurs}`;
  const morceaux = [
    bout(c.sujets, "sujet", "sujets"),
    bout(c.messages, "message", "messages"),
  ].filter((m): m is string => m !== null);
  return morceaux.length === 0 ? null : morceaux.join(" · ");
}
