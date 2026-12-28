// ════════════════════════════════════════════════════════════════════
//  src/navigateur/telephone.ts
//
//  Ce que le téléphone range autrement. Pur : aucun DOM, aucun réseau.
//
//  « En bas, tu peux tenter un menu comme sur une app ? » et « rends plus
//  lisible en mobile, sinon on défile longtemps » : Callista, 26 décembre.
// ════════════════════════════════════════════════════════════════════

export type Lieu = "forum" | "annexe" | "carnet";

/** `adresse` mène quelque part, `geste` ouvre quelque chose sur place. */
export type EntreeDuBas = {
  readonly clef: string;
  readonly titre: string;
  readonly adresse: string | null;
  readonly geste: "messages" | "outils" | "menu" | "tiroir" | null;
};

const lien = (clef: string, titre: string, adresse: string): EntreeDuBas => ({
  clef,
  titre,
  adresse,
  geste: null,
});

const bouton = (
  clef: string,
  titre: string,
  geste: NonNullable<EntreeDuBas["geste"]>,
): EntreeDuBas => ({ clef, titre, adresse: null, geste });

const ACCUEIL = lien("accueil", "Accueil", "/");
const CARNET = lien("carnet", "Carnet", "/h17-mon-carnet");
const ANNEXES = lien("annexes", "Annexes", "/h1-par-ou-commencer");
//  `?folder=inbox` n'est pas décoratif : `/privmsg` tout nu répond « Le
//  dossier n'existe pas » (voir `_messagerie`, data/navigation.json).
const MESSAGERIE = lien("messages", "Messages", "/privmsg?folder=inbox");

/** La barre du bas, selon l'endroit. La page où l'on est n'y figure pas
 *  comme un lien : sa place va à ce qui l'ouvre, son sommaire. */
export function barreDuBas(lieu: Lieu): readonly EntreeDuBas[] {
  if (lieu === "annexe") {
    return [ACCUEIL, CARNET, MESSAGERIE, bouton("sommaire", "Sommaire", "tiroir")];
  }
  if (lieu === "carnet") {
    return [ACCUEIL, ANNEXES, MESSAGERIE, bouton("onglets", "Onglets", "tiroir")];
  }
  return [
    ACCUEIL,
    CARNET,
    bouton("messages", "Messages", "messages"),
    bouton("outils", "Outils", "outils"),
    bouton("menu", "Menu", "menu"),
  ];
}

/** Une famille de blocs qui se replient au téléphone. */
export type Repli = {
  readonly bloc: string;
  /** Le titre, enfant du bloc, qui reste visible et qui ouvre. */
  readonly titre: string;
  /** En dessous de ce nombre dans le même message, on ne replie rien. */
  readonly des: number;
  readonly premierOuvert: boolean;
  /** Compte entre voisins directs, et non dans tout le message : deux
   *  encarts dans chacune des cinq fiches ne font pas une longue liste. */
  readonly voisins?: true;
};

export const REPLIS: readonly Repli[] = [
  { bloc: ".wm-annonce", titre: ".wm-annonce__titre", des: 2, premierOuvert: true },
  { bloc: ".wm-annonce__duel", titre: ".wm-annonce__duel-tete", des: 2, premierOuvert: true },
  {
    bloc: ".wm-annonce__bloc",
    titre: ".wm-annonce__bloc-titre",
    des: 3,
    premierOuvert: false,
    voisins: true,
  },
  {
    bloc: ".wm-prl-guide__etape",
    titre: ".wm-prl-guide__nom",
    des: 2,
    premierOuvert: false,
  },
  { bloc: ".wm-zonerp", titre: ".wm-zonerp__tete", des: 2, premierOuvert: true },
  { bloc: ".wm-annexe__carte", titre: ".wm-annexe__carte-titre", des: 3, premierOuvert: true },
  { bloc: ".wm-maitrise", titre: ".wm-maitrise__tete", des: 3, premierOuvert: false },
  {
    bloc: ".wm-paliers__branche",
    titre: ".wm-paliers__nom",
    des: 2,
    premierOuvert: false,
  },
  { bloc: ".wm-groupe__texte", titre: ".wm-groupe__nom", des: 2, premierOuvert: true },
];

/** Le bloc de rang `rang`, parmi `total`, naît-il fermé ? */
export function naitFerme(repli: Repli, rang: number, total: number): boolean {
  if (total < repli.des) return false;
  return !(repli.premierOuvert && rang === 0);
}

const nu = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Chaque mot de la requête est-il quelque part dans le texte ? Sans
 *  accents ni casse : « eclair » trouve « Poing Éclair ». */
export function correspond(requete: string, texte: string): boolean {
  const t = nu(texte);
  return nu(requete).split(/\s+/).every((mot) => t.includes(mot));
}
