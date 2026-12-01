// ════════════════════════════════════════════════════════════════════
//  src/domaine/rencontre.ts
//  Le tirage d'une rencontre en zone sauvage.
//
//  COUCHE DOMAINE : fonctions pures. On donne une table et une graine,
//  on rend une rencontre. Même graine, même rencontre, pour toujours.
//
//  La table vient de data/faune.json, lui-même issu de
//  tables_rencontre.csv : 298 tables (zone × sous-lieu × météo), dont
//  les pourcentages font exactement 100 dans les 298 cas.
// ════════════════════════════════════════════════════════════════════

import { entreBornes, graineDepuis, suiteAleatoire } from "./alea.ts";

export type Rarete = "commun" | "peu commun" | "rare";

export type EntreeDeTable = {
  readonly especeId: number;
  readonly pourcentage: number;
  readonly niveauMin: number;
  readonly niveauMax: number;
  readonly rarete: Rarete;
};

export type Rencontre = {
  readonly especeId: number;
  readonly niveau: number;
  readonly rarete: Rarete;
  /** Un chromatique. Tiré à la rencontre, pas à la capture : « ce
   *  serait bien qu'il se tire à chaque rencontre aussi »
   *  — 23 novembre. */
  readonly chromatique: boolean;
  /** Son sexe, tiré à la rencontre (1er décembre). `inconnu` pour les
   *  espèces qui n'en ont pas — Métamorph, Magnéti, les légendaires —
   *  et pour une espèce dont on n'a pas le taux. */
  readonly sexe: Sexe;
  /** Son talent, tiré parmi ceux que son espèce peut porter.
   *  `0` quand on ne sait pas : une espèce absente de `talents.json`,
   *  ou des traits qu'on n'a pas pu lire. */
  readonly talentId: number;
};

export type Sexe = "m" | "f" | "inconnu";

/** Ce qu'il faut savoir d'une espèce pour tirer son sexe et son talent.
 *
 *  LE DOMAINE NE LIT PAS DE FICHIER. `data/genres.json` et
 *  `data/talents.json` sont dérivés des tables de PokéAPI ; les lire
 *  ici attacherait le tirage à un format de fichier, et les tests à un
 *  disque. L'appelant les apporte. */
export type TraitsDEspece = {
  /** Le taux de genre, EN HUITIÈMES DE CHANCE D'ÊTRE FEMELLE, tel que
   *  `data/genres.json` le porte : -1 = pas de sexe, 0 = toujours mâle,
   *  4 = moitié-moitié, 8 = toujours femelle. */
  readonly tauxDeGenre: number;
  /** Les talents que l'espèce peut porter, par leur identifiant, dans
   *  l'ordre des emplacements. Les talents CACHÉS n'y sont pas : voir
   *  `tirerLeTalent`. */
  readonly talents: readonly number[];
};

/** Ce que l'appelant fournit : les traits d'une espèce, ou rien. */
export type LesTraits = (especeId: number) => TraitsDEspece | null;

/*  ── LE SEXE, EN HUITIÈMES ─────────────────────────────────────────

    « Il faut afficher aussi le talent du pokémon, son sexe » —
    1er décembre. Relevé ce jour-là : `pokemon.sexe` existe depuis la
    0001 et RIEN NE L'ÉCRIT JAMAIS. La capture lit `charge->>'sexe'`,
    et aucune fonction ne posait cette clé.

    PILE OU FACE AURAIT ÉTÉ FAUX POUR UNE ESPÈCE SUR NEUF. Sur les 955
    de Rhode : 47 n'ont pas de sexe, 20 sont toujours mâles, 34
    toujours femelles, 666 moitié-moitié, et le reste entre les deux.

    LE SEUIL SE COMPARE EN HUITIÈMES, sans diviser : `tirage * 8 <
    taux`. Un `taux / 8` introduirait un flottant de plus pour rien, et
    les bornes 0 et 8 doivent être EXACTES — un Nidoran♀ mâle une fois
    sur dix mille serait un défaut qu'on ne verrait jamais en test. */
export function tirerLeSexe(tauxDeGenre: number, tirage: number): Sexe {
  if (!Number.isInteger(tauxDeGenre) || tauxDeGenre < 0 || tauxDeGenre > 8) {
    //  `-1` PASSE PAR ICI, et tout ce qui n'est pas un huitième avec
    //  lui : une donnée qu'on ne comprend pas ne doit pas devenir un
    //  sexe inventé.
    return "inconnu";
  }
  if (tauxDeGenre === 0) return "m";
  if (tauxDeGenre === 8) return "f";
  return tirage * 8 < tauxDeGenre ? "f" : "m";
}

/*  ── LE TALENT, PARMI LES VISIBLES ─────────────────────────────────

    UN TALENT CACHÉ NE SE TIRE PAS, et c'est une décision qui attend la
    tienne. `outils/talents.py` le dit déjà : « dans les jeux il demande
    un Pokémon trouvé d'une certaine façon ; ici rien ne l'impose
    encore, et Callista n'a rien tranché là-dessus ». Lui donner une
    chance ici serait inventer un chiffre ; l'écarter garde la porte
    ouverte, et `cache: true` est dans la donnée pour le jour où la
    règle s'écrira.

    Les 955 espèces de Rhode ont une ou deux possibilités visibles —
    aucune n'a QUE des talents cachés, donc écarter les cachés ne laisse
    personne sans talent. C'est mesuré, pas supposé. */
export function tirerLeTalent(talents: readonly number[], tirage: number): number {
  const choix = talents.filter((t) => Number.isInteger(t) && t > 0);
  if (choix.length === 0) return 0;
  //  `Math.min` BORNE LE CAS `tirage === 1`, que la suite ne devrait
  //  pas rendre mais que rien n'interdit : sans lui, l'index sortirait
  //  du tableau et le talent serait `undefined`.
  return choix[Math.min(choix.length - 1, Math.floor(tirage * choix.length))];
}

/*  ── LA CHANCE D'UN CHROMATIQUE ────────────────────────────────────

    « On peut faire un peu plus généreux pour le forum ? » — 23
    novembre.

    LES JEUX DONNENT 1/4096. Sur un forum, ça ne veut rien dire : on
    n'y croise pas un Pokémon toutes les vingt secondes, on en croise
    un quand on écrit un message dans une zone. À ce rythme, personne
    n'en verrait jamais un — et une mécanique que personne ne
    rencontre n'existe pas.

    1/512 EST HUIT FOIS PLUS GÉNÉREUX, et voici ce que ça donne selon
    l'activité du forum, en espérance :

      | rencontres par an, tout le forum | chromatiques par an |
      |---------------------------------:|--------------------:|
      |                              500 |                 1.0 |
      |                             1000 |                 2.0 |
      |                             2000 |                 3.9 |
      |                             5000 |                 9.8 |

    Pour une seule personne qui croise cent fois dans l'année : **17 %
    de chance** d'en voir un. C'est rare sans être hors d'atteinte, et
    ça reste un évènement dont on parle.

    POUR CHANGER LE CURSEUR, c'est cette ligne et rien d'autre. Le
    tirage est le troisième de la suite : le modifier ne déplace ni
    l'espèce ni le niveau, donc les rencontres déjà jouées se
    rejouent à l'identique. */
export const CHANCE_CHROMATIQUE = 1 / 512;

export class TableInvalide extends Error {
  constructor(raison: string) {
    super(`Table de rencontre invalide : ${raison}`);
    this.name = "TableInvalide";
  }
}

/** Tolérance sur la somme des pourcentages. Les tables sont écrites à
 *  la main, on accepte un millième d'écart, pas davantage. */
const TOLERANCE = 0.001;

/** Vérifie qu'une table est jouable, et dit pourquoi elle ne l'est pas.
 *
 *  Exportée pour que l'adaptateur qui charge les fichiers de faune puisse
 *  refuser une table dès le chargement, au lieu d'attendre le premier
 *  tirage — et sans réécrire la règle de son côté. C'est le domaine qui
 *  juge, dans les deux cas. */
export function verifieTable(table: readonly EntreeDeTable[]): void {
  if (table.length === 0) throw new TableInvalide("elle est vide");

  let total = 0;
  for (const e of table) {
    if (!(e.pourcentage > 0)) {
      throw new TableInvalide(`espèce ${e.especeId} à ${e.pourcentage} %`);
    }
    if (!Number.isInteger(e.niveauMin) || !Number.isInteger(e.niveauMax)) {
      throw new TableInvalide(`espèce ${e.especeId} : niveaux non entiers`);
    }
    if (e.niveauMin < 1 || e.niveauMax > 100 || e.niveauMin > e.niveauMax) {
      throw new TableInvalide(`espèce ${e.especeId} : niveaux ${e.niveauMin}..${e.niveauMax}`);
    }
    total += e.pourcentage;
  }
  if (Math.abs(total - 100) > TOLERANCE) {
    throw new TableInvalide(`les pourcentages font ${total}, pas 100`);
  }
}

/**
 * Tire une rencontre dans une table.
 *
 * Le tirage se fait en deux temps, dans cet ordre, et l'ordre compte :
 * d'abord l'espèce selon les pourcentages, ensuite le niveau dans
 * l'intervalle de cette espèce. Inverser les deux donnerait des
 * résultats différents pour la même graine.
 *
 * La graine est publique : elle est faite de l'identifiant du message
 * et du lieu. C'est ce qui permet de rejouer un tirage contesté.
 */
export function tirerUneRencontre(
  table: readonly EntreeDeTable[],
  graine: string,
  traits: LesTraits = () => null,
): Rencontre {
  verifieTable(table);

  const tirage = suiteAleatoire(graineDepuis(graine));

  // On avance dans les pourcentages cumulés et on s'arrête dès qu'on
  // dépasse la cible. La dernière entrée est atteinte naturellement en
  // sortie de boucle : pas de cas par défaut, donc pas de branche morte.
  const cible = tirage() * 100;
  let cumul = 0;
  let choisie = table[0];
  for (const e of table) {
    cumul += e.pourcentage;
    choisie = e;
    if (cible < cumul) break;
  }

  //  ── L'ORDRE DES TROIS TIRAGES EST UN CONTRAT ──────────────────
  //
  //  Espèce, puis niveau, puis chromatique. Le chromatique est
  //  DERNIER, et pas par hasard : une suite pseudo-aléatoire rend ses
  //  valeurs dans l'ordre où on les demande, donc glisser un tirage
  //  AVANT les deux autres changerait l'espèce et le niveau de toutes
  //  les rencontres déjà jouées. Mises en queue, elles ne bougent pas
  //  — et un tirage contesté se rejoue encore à l'identique.
  //
  //  C'est la même discipline que `tourSansFrappe` au combat, qui ne
  //  consomme aucun tirage pour ne rien décaler.
  const niveau = entreBornes(tirage(), choisie.niveauMin, choisie.niveauMax);
  const chromatique = tirage() < CHANCE_CHROMATIQUE;

  //  ── LE SEXE ET LE TALENT SONT LES DEUX DERNIERS, ET C'EST LA MÊME
  //  DISCIPLINE QUE LE CHROMATIQUE ─────────────────────────────────
  //
  //  « Le chromatique est DERNIER, et pas par hasard : glisser un
  //  tirage AVANT les deux autres changerait l'espèce et le niveau de
  //  toutes les rencontres déjà jouées. » Ces deux-ci se mettent donc
  //  derrière lui, dans cet ordre, et plus jamais ailleurs. Un
  //  tirage contesté d'avant aujourd'hui se rejoue à l'identique :
  //  l'espèce, le niveau et l'éclat ne bougent pas d'un pouce.
  //
  //  ET ILS SE TIRENT MÊME SANS TRAITS. Ne pas consommer ces deux
  //  valeurs quand on ne connaît pas l'espèce rendrait le tirage
  //  dépendant de ce qu'on sait d'elle : la même graine donnerait deux
  //  suites différentes selon que `genres.json` est à jour ou pas.
  //  Comme ils sont en queue, les consommer ne décale rien.
  const pourLeSexe = tirage();
  const pourLeTalent = tirage();
  const siens = traits(choisie.especeId);

  return {
    especeId: choisie.especeId,
    niveau,
    rarete: choisie.rarete,
    chromatique,
    sexe: siens === null ? "inconnu" : tirerLeSexe(siens.tauxDeGenre, pourLeSexe),
    talentId: siens === null ? 0 : tirerLeTalent(siens.talents, pourLeTalent),
  };
}

/** Le détail du tirage, pour le journal et pour l'arbitrage du staff.
 *  On garde la graine en clair : elle ne vaut rien à cacher, et elle
 *  vaut beaucoup à pouvoir recopier dans un sujet de litige. */
export type TirageTrace = {
  readonly graine: string;
  readonly rencontre: Rencontre;
};

export function tirerEtTracer(
  table: readonly EntreeDeTable[],
  graine: string,
): TirageTrace {
  return { graine, rencontre: tirerUneRencontre(table, graine) };
}

// ════════════════════════════════════════════════════════════════════
//  IL Y AVAIT UN TIRAGE DE LIEU ICI, PENDANT HUIT HEURES
//
//  Le 15 octobre au matin, Callista retirait le menu « Où » de la barre
//  d'actions : « on est déjà dans une zone sauvage, avec un palier. » Le
//  joueur ne choisissait plus de lieu, mais les tables vivaient encore
//  par lieu — quinze par zone — donc le serveur en tirait un,
//  `tirerUnLieu`, avec la graine du message.
//
//  Le même jour, elle est allée au bout : « enlève tous les petits
//  lieux. On a 3 paliers, 17 zones sauvages, et tu répartis le pokédex
//  comme ça. » Une zone a maintenant UNE table par condition, et il n'y
//  a plus rien à tirer : `tirerUnLieu` et `domaine/lieu.ts` sont partis
//  avec leurs tests.
//
//  Ce qui reste de ce passage, et qui valait le détour : la graine de
//  l'espèce ne porte plus de suffixe. Elle en portait un (`|lieu`) pour
//  ne pas partager la première valeur de la suite avec le tirage du
//  lieu. Plus de second tirage, plus de partage, plus de suffixe.
// ════════════════════════════════════════════════════════════════════
