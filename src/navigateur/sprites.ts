// ════════════════════════════════════════════════════════════════════
//  src/navigateur/sprites.ts
//
//  Quelle image sort, pour quelle espèce, dans quel style, à quel
//  endroit. Pure : la carte de couverture entre par le constructeur,
//  rien n'est deviné, rien n'est demandé au réseau.
//
//  POURQUOI UNE CARTE ET PAS UN `onerror`. Aucun jeu de sprites ne couvre
//  les 444 espèces de Rhode — Ultra-Soleil en a 370, Noir/Blanc animé
//  393, la génération III 201. Un repli côté navigateur coûterait une
//  requête ratée par image manquante et un clignotement, chez chaque
//  visiteur, à chaque page. La carte est calculée à la livraison par
//  `outils/sprites.py` ; ici on ne fait que la lire.
//
//  LA RÈGLE D'ANIMATION, décidée le 2 octobre : animé quand il y en a un,
//  figé dès qu'il y en a plusieurs. Et `prefers-reduced-motion` fige
//  partout, rencontre comprise — ce n'est pas une préférence de confort,
//  c'est une demande qu'on honore.
// ════════════════════════════════════════════════════════════════════

/** Les styles que le joueur peut choisir. Les trois premiers datent
 *  d'octobre ; les sept autres, un par génération, du 22 décembre
 *  (« mets tout dans le panneau »). Les clés d'octobre ne changent
 *  pas : elles sont rangées dans les préférences des joueurs. */
export const STYLES_DE_SPRITE = [
  "forum",
  "retro",
  "gba-ds",
  "gen1",
  "gen2",
  "gen3",
  "gen4",
  "gen6",
  "gen9",
  "showdown",
] as const;

export type StyleDeSprite = typeof STYLES_DE_SPRITE[number];

export const STYLE_PAR_DEFAUT: StyleDeSprite = "forum";

/*  LE DOSSIER DES CHROMATIQUES, produit par `outils/sprites.py` depuis
    les mêmes sources avec `/shiny` au bout. Ce n'est PAS un
    `StyleDeSprite` : voir `adresse`. */
const VARIANTE_CHROMATIQUE = "forum-chromatique";

/** Là où un sprite s'affiche. C'est l'endroit qui décide s'il bouge, pas
 *  l'appelant : sinon la règle se perd en trois opinions différentes. */
export type Emplacement =
  | "rencontre"
  | "fiche"
  | "zone"
  | "trainer-card"
  | "boite"
  | "pokedex";

/*  CE QUI BOUGE, ET POURQUOI PAS TOUT.
 *
 *  « Les sprites doivent bouger » (4 novembre) — pour la faune d'une
 *  zone, qui en montre une soixantaine. D'où `zone`, ajouté ce jour-là.
 *
 *  `pokedex` reste figé, et ce n'est pas un oubli : la grille du carnet
 *  en pose NEUF CENT TRENTE-TROIS d'un coup, et neuf cent trente-trois
 *  GIF animés font ramer la page avant de l'avoir lue. Une silhouette
 *  éteinte n'a d'ailleurs aucune raison de s'agiter.
 *
 *  `prefers-reduced-motion` passe avant tout ça : il fige partout. */
const BOUGE: ReadonlySet<Emplacement> = new Set<Emplacement>([
  "rencontre",
  "fiche",
  "zone",
]);

export function estUnStyleDeSprite(valeur: unknown): valeur is StyleDeSprite {
  return (STYLES_DE_SPRITE as readonly unknown[]).includes(valeur);
}

export type EntreeDeCouverture = {
  /** L'image d'origine, animée quand le style l'est. */
  readonly source: string;
  /** Sa jumelle fixe. Identique à `source` quand elle l'est déjà. */
  readonly fige: string;
};

export type CarteDeCouverture = {
  readonly base: string;
  /** Le dossier des vignettes d'objet, dans le même dépôt épinglé. */
  readonly baseObjets?: string;
  readonly commit: string;
  /** Les objets dont la vignette existe au commit épinglé. */
  readonly objets?: {
    readonly slugs: readonly string[];
    readonly manquants?: readonly string[];
  };
  readonly styles: Readonly<
    Record<string, {
      readonly anime: boolean;
      readonly especes: Readonly<Record<string, EntreeDeCouverture>>;
    }>
  >;
};

export class StyleInconnu extends Error {
  constructor(style: string) {
    super(`Style de sprite absent de la carte de couverture : « ${style} ».`);
    this.name = "StyleInconnu";
  }
}

/**
 * Décide l'adresse d'un sprite.
 *
 * `mouvementRefuse` vient de `prefers-reduced-motion`. Il fige TOUT, y
 * compris la rencontre : une personne qui demande moins d'animation ne
 * demande pas « moins sauf là où c'est joli ».
 */
export class Sprites {
  constructor(
    private readonly carte: CarteDeCouverture,
    private readonly mouvementRefuse = false,
  ) {}

  /** Vrai si l'image doit être animée à cet endroit, dans ce style. */
  anime(style: StyleDeSprite, ou: Emplacement): boolean {
    if (this.mouvementRefuse) return false;
    const voulu = this.carte.styles[style];
    if (!voulu) throw new StyleInconnu(style);
    return voulu.anime && BOUGE.has(ou);
  }

  /** L'adresse complète, ou null si l'espèce n'est pas dans la carte —
   *  auquel cas l'appelant n'affiche rien plutôt qu'une image cassée. */
  /*  ── LE CHROMATIQUE N'EST PAS UN STYLE ──────────────────────────

      Il serait tentant d'ajouter « forum-chromatique » à
      `StyleDeSprite` : le dossier existe, la carte le connaît, une
      ligne suffirait.

      **CE SERAIT FAUX.** `StyleDeSprite` est ce que le JOUEUR CHOISIT
      dans ses préférences — `estUnStyleDeSprite` garde cette porte —
      et personne ne veut « tout le forum en chromatique ». L'éclat
      n'appartient pas au lecteur, il appartient à l'individu qu'on
      regarde.

      D'où un argument à part, et un seul style concerné : celui du
      forum. Les deux autres servent le Pokédex et la carte, où l'on
      montre l'espèce et pas l'individu. */
  adresse(
    especeId: number,
    style: StyleDeSprite,
    ou: Emplacement,
    chromatique = false,
  ): string | null {
    const voulu =
      this.carte.styles[chromatique && style === "forum" ? VARIANTE_CHROMATIQUE : style];
    //  ON NOMME LA CLÉ RÉELLEMENT DEMANDÉE : « style inconnu : forum »
    //  sur une carte sans le dossier chromatique enverrait chercher au
    //  mauvais endroit.
    if (!voulu) throw new StyleInconnu(chromatique ? VARIANTE_CHROMATIQUE : style);
    const entree = voulu.especes[String(especeId)];
    if (!entree) return null;

    //  `anime` REÇOIT LE STYLE CHOISISSABLE, pas la variante : c'est
    //  l'emplacement qui décide si ça bouge, et un chromatique bouge
    //  exactement comme les autres.
    const chemin = this.anime(style, ou) ? entree.source : entree.fige;
    //  Les images figées que nous produisons vivent dans NOTRE dépôt ; les
    //  autres chemins sont relatifs au dépôt des sprites. Le préfixe le dit.
    return chemin.startsWith("assets/") ? chemin : `${this.carte.base}/${chemin}`;
  }

  /** L'illustration officielle, pour le SEUL endroit qui montre une
   *  espèce en grand : la fiche du Pokédex.
   *
   *  ── POURQUOI PAS LE SPRITE DE LA GRILLE ──────────────────────────
   *
   *  « comme l'image est bloquée, elle est pixellisée. Tu peux pas
   *  utiliser directement le png et pas le gif bloqué sur une
   *  image ? » — 3 décembre.
   *
   *  C'en EST un, de png : `outils/sprites.py` découpe la première
   *  image du gif d'Ultra-Soleil. Elle fait quatre-vingt-seize pixels
   *  de côté — juste ce qu'il faut dans une case de grille, trois
   *  fois trop peu dans un portrait.
   *
   *  ── CE QU'ON NE PROMET PAS ───────────────────────────────────────
   *
   *  `other/official-artwork` existe pour les espèces du dex
   *  national, formes régionales comprises (vérifié sur le commit
   *  épinglé). Il n'existe PAS pour les quatre fossiles de Galar que
   *  nous avons inventés, et c'est pour ça que l'appelant garde un
   *  repli : cette carte ne porte pas la liste de ce dossier, et la
   *  relever coûterait neuf cent cinquante-cinq requêtes pour quatre
   *  cas connus d'avance. */
  adresseEnGrand(especeId: number): string | null {
    if (!Number.isSafeInteger(especeId) || especeId <= 0) return null;
    return `${this.carte.base}/other/official-artwork/${especeId}.png`;
  }

  /** L'adresse de la vignette d'un objet, ou `null`.
   *
   *  LES OBJETS SONT DÉJÀ DES PNG FIXES chez PokeAPI : rien à figer,
   *  rien à recopier chez nous. On ne garde que la carte de ce qui
   *  existe — `outils/sprites.py` la relève —, pour la même raison que
   *  pour les espèces : un repli `onerror` côté navigateur coûterait
   *  une requête ratée et un clignotement par vignette absente, chez
   *  chaque visiteur, à chaque page.
   *
   *  `sweet-apple` n'en a pas au commit épinglé, et c'est exactement le
   *  cas que cette carte permet de traiter sans le découvrir à l'écran. */
  adresseDObjet(slug: string): string | null {
    const base = this.carte.baseObjets;
    const connus = this.carte.objets?.slugs;
    if (base === undefined || connus === undefined) return null;
    return connus.includes(slug) ? `${base}/${slug}.png` : null;
  }

  /** Le numéro d'espèce porté par une adresse déjà écrite — c'est ce qui
   *  permet de réécrire le sprite d'une fiche publiée, dont l'adresse est
   *  figée dans le message au moment où le joueur le poste. */
  especeDe(adresse: string): number | null {
    const m = /\/(\d+)\.(?:png|gif)(?:[?#].*)?$/.exec(adresse);
    if (!m) return null;
    const id = Number(m[1]);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }
}
