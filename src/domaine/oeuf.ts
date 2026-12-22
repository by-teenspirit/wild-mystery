// ════════════════════════════════════════════════════════════════════
//  src/domaine/oeuf.ts
//
//  Les œufs : d'où ils viennent, ce qui en sort, et à quel rythme.
//
//  ── CE QU'ELLE A DEMANDÉ, LE 18 DÉCEMBRE ────────────────────────────
//
//  « la possibilité de trouver un œuf dans une zone sauvage. Si l'on
//  fouille et que l'on tombe sur un œuf, on doit pouvoir demander à le
//  faire éclore dans la pension de Mr Aulne. »
//
//  · un œuf par semaine et par joueur, SEPT JOURS GLISSANTS ;
//  · le serveur tire le sexe, le chromatique, la nature et le talent ;
//  · ce qui sort est au NIVEAU 1 ;
//  · trois étiquettes : sauvage (avec sa zone), élevage (avec sa mère),
//    mystère (donné par le staff, n'importe quel stade 1).
//
//  ── POURQUOI « STADE 1 » SUFFIT, SANS REGARDER LE PALIER ────────────
//
//  Sa règle : « Si ce pokémon est trouvé dans les zones sauvages de
//  palier 2 ou 3, on fera éclore son stade 1 d'évolution et pas sa
//  dernière évolution. »
//
//  MESURÉ SUR LES DIX-SEPT ZONES : le palier 1 porte 392 espèces de
//  stade 1 et 2 de stade 2 ; le palier 2 en porte 332 de stade 2 ; le
//  palier 3, 116 de stade 3. Remonter la lignée jusqu'au stade 1 donne
//  donc exactement ce qu'elle décrit, SANS avoir à lire le palier — et
//  ça traite au passage les deux intrus de stade 2 du palier 1, qui
//  auraient sinon éclos tout évolués.
//
//  UN NOMBRE DE MOINS À TENIR D'ACCORD. Le palier d'une zone vit dans
//  `data/zones.json`, les stades dans la base : les faire se répondre
//  ici créerait une troisième vérité.
//
//  ── LA NATURE EST NOUVELLE, ET LE MOT EST DÉJÀ PRIS ─────────────────
//
//  `src/domaine/nature.ts` porte les SIX NATURES D'UN SUJET — hardi,
//  sérieux, malin, doux, brave, jovial —, qui modifient les taux de
//  fouille. Elles n'ont rien à voir avec la nature d'un Pokémon.
//
//  D'où un module séparé et un nom qui ne se confond pas : ici, on
//  parle de `NatureDePokemon`. Renommer l'autre aurait touché la
//  fouille, les sujets et la moitié des harnais pour une question de
//  vocabulaire.
// ════════════════════════════════════════════════════════════════════

import { graineDepuis, suiteAleatoire } from "./alea.ts";
import {
  CHANCE_CHROMATIQUE,
  type EntreeDeTable,
  type Sexe,
  tirerLeSexe,
  tirerLeTalent,
  tirerUneRencontre,
  type TraitsDEspece,
} from "./rencontre.ts";

/** Les vingt-cinq natures des jeux.
 *
 *  ── ELLES N'AGISSENT PAS SUR LES STATISTIQUES, POUR L'INSTANT ───────
 *
 *  Dans les jeux, chacune hausse une statistique et en baisse une
 *  autre. Le combat d'ici tourne sur PV / Attaque / Défense, et y
 *  brancher vingt-cinq modificateurs est un changement d'équilibrage,
 *  pas une addition. C'est à elle de le décider.
 *
 *  La nature est donc une CARACTÉRISTIQUE AFFICHÉE, comme le
 *  chromatique. Le jour où elle agira, elle agira depuis ici.
 *
 *  L'ORDRE EST ALPHABÉTIQUE et il ne doit pas bouger : le tirage est un
 *  index dans cette liste, et un œuf déjà éclos garde la nature que cet
 *  ordre lui a donnée. Réordonner la liste réécrirait le passé.
 *
 *  ── SIX DE CES MOTS SONT DÉJÀ DANS LE JEU, AILLEURS ─────────────────
 *
 *  `nature.ts` porte six natures de SUJET : hardi, sérieux, malin,
 *  doux, brave, jovial. Ce ne sont pas des voisines des vingt-cinq —
 *  ce sont LES MÊMES MOTS, six d'entre elles.
 *
 *  Le code ne les confondra pas : deux types, deux modules, et le
 *  garde-fou de dépendance interdit à l'un d'importer l'autre. Mais
 *  l'interface, elle, affichera « Jovial » à deux endroits pour deux
 *  choses différentes — sur la carte d'un Pokémon et sur l'en-tête d'un
 *  sujet. C'est à signaler avant que quelqu'un croie à un lien. */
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

export type NatureDePokemon = typeof NATURES_DE_POKEMON[number];

/** D'où vient un œuf. L'étiquette décide de ce qui en sort. */
export type EtiquetteDOeuf =
  /** Trouvé à la fouille. `zoneId` est le forum de la zone : ce qui
   *  éclôt vient de SA faune, remontée au stade 1. */
  | { readonly genre: "sauvage"; readonly zoneId: number }
  /** Issu d'un élevage. « il sera identique à sa mère » — donc pas de
   *  tirage d'espèce du tout, on prend celle de la mère, remontée au
   *  stade 1 elle aussi (une mère évoluée pond un petit, pas une
   *  copie d'elle-même). */
  | { readonly genre: "elevage"; readonly mereEspeceId: number }
  /** Donné par le staff après un évènement. « il peut faire apparaître
   *  n'importe quel pokémon de stade 1 » — toutes zones confondues. */
  | { readonly genre: "mystere" };

/** Ce qu'un œuf donne en éclosant. */
export type Eclosion = {
  readonly especeId: number;
  readonly niveau: 1;
  readonly sexe: Sexe;
  readonly chromatique: boolean;
  readonly nature: NatureDePokemon;
  /** `0` quand l'espèce n'a aucun talent connu : la base y lit « pas de
   *  talent », exactement comme à la capture. */
  readonly talentId: number;
};

/** Sept jours, en millisecondes. */
export const DELAI_ENTRE_DEUX_ECLOSIONS = 7 * 24 * 60 * 60 * 1000;

export class OeufInvalide extends Error {
  constructor(raison: string) {
    super(`Œuf inutilisable : ${raison}`);
    this.name = "OeufInvalide";
  }
}

/** Remonte une lignée jusqu'à son stade 1.
 *
 *  `parentDe` rend l'espèce DONT `id` évolue, ou `null` si `id` est
 *  déjà une base. On remonte tant qu'il y a un parent.
 *
 *  ── POURQUOI UN GARDE-FOU DE BOUCLE ─────────────────────────────────
 *
 *  `data/evolutions.json` vient de PokéAPI, et une donnée d'origine
 *  extérieure peut porter un cycle — A évolue en B, B en A — par une
 *  faute de saisie qui ne se voit nulle part ailleurs. Sans borne, la
 *  relève tournerait à l'infini sur un seul œuf et ne poserait plus
 *  jamais aucune réponse. Dix pas suffisent : la plus longue lignée des
 *  jeux en fait trois. */
export function remonterAuStade1(
  especeId: number,
  parentDe: (id: number) => number | null,
): number {
  if (!Number.isInteger(especeId) || especeId <= 0) {
    throw new OeufInvalide(`espèce ${especeId}`);
  }
  let ici = especeId;
  const vus = new Set<number>([ici]);
  for (let pas = 0; pas < 10; pas += 1) {
    const avant = parentDe(ici);
    if (avant === null) return ici;
    if (!Number.isInteger(avant) || avant <= 0) return ici;
    //  UN CYCLE S'ARRÊTE OÙ ON L'A REPÉRÉ, il ne lève pas : un œuf
    //  perdu pour une donnée douteuse vaut mieux qu'une relève bloquée.
    if (vus.has(avant)) return ici;
    vus.add(avant);
    ici = avant;
  }
  return ici;
}

/** Peut-on faire éclore, sept jours glissants après le précédent ?
 *
 *  `derniere` est la date de la dernière éclosion de CE joueur, ou
 *  `null` s'il n'en a jamais eu. */
export function peutEclore(derniere: Date | null, maintenant: Date): boolean {
  if (derniere === null) return true;
  return maintenant.getTime() - derniere.getTime() >= DELAI_ENTRE_DEUX_ECLOSIONS;
}

/** Dans combien de temps, en jours entiers arrondis au-dessus.
 *
 *  ARRONDI AU-DESSUS, et c'est voulu : « reviens dans 1 jour » quand il
 *  reste deux heures vaut mieux que « reviens dans 0 jour ». */
export function joursAvantLaProchaine(
  derniere: Date | null,
  maintenant: Date,
): number {
  if (peutEclore(derniere, maintenant)) return 0;
  const reste = DELAI_ENTRE_DEUX_ECLOSIONS -
    (maintenant.getTime() - (derniere as Date).getTime());
  return Math.ceil(reste / (24 * 60 * 60 * 1000));
}

/** Ce qui sort de l'œuf.
 *
 *  ── LE TIRAGE EST DÉTERMINISTE, COMME CELUI DES FOSSILES ────────────
 *
 *  La graine vient de l'identifiant de l'œuf. Deux conséquences qui
 *  sont toutes les deux voulues :
 *
 *  · la relève peut relire le même œuf sans que le Pokémon change —
 *    c'est la garantie qu'un passage rejoué ne donne pas deux
 *    résultats différents ;
 *  · on peut mesurer la distribution dans un essai, en faisant varier
 *    l'identifiant, sans toucher à l'horloge ni au hasard réel.
 *
 *  `especeAEclore` est déjà remontée au stade 1 par l'appelant : le
 *  choix de l'espèce dépend de l'étiquette et de la faune, qui ne sont
 *  pas du domaine. Ce que le domaine tranche, c'est ce qui s'ajoute à
 *  une espèce donnée. */
/*  ── LA DEMANDE D'ÉCLOSION (22 décembre 2026) ────────────────────────
 *
 *  « on doit pouvoir demander à le faire éclore dans la pension de
 *  Mr Aulne ».
 *
 *  PAS DE NOUVEAU VERBE D'ACTION, mais un marqueur à charge utile, sur
 *  le modèle de `[[WM-PENSION:…]]`. La raison est que la demande doit
 *  DIRE QUEL ŒUF : la joueuse peut en avoir plusieurs, et « le plus
 *  ancien » serait un choix pris à sa place. `actionDe` ne lit que des
 *  entiers en argument, jamais un UUID — lui en apprendre un pour ce
 *  seul cas ouvrirait une grammaire à deux formes.
 *
 *  UN SEUL ŒUF PAR MESSAGE, contrairement au dépôt qui en prend deux.
 *  La règle des sept jours n'en autorise qu'un par semaine de toute
 *  façon : accepter une liste ferait écrire une demande dont le serveur
 *  refuserait tout sauf le premier élément. */
const MARQUEUR_D_OEUF = /\[\[WM-OEUF:([0-9a-fA-F-]{36})\]\]/;

/** L'œuf dont un message demande l'éclosion, ou `null`. */
export function lireLaDemandeDEclosion(texte: string): string | null {
  const m = MARQUEUR_D_OEUF.exec(texte);
  return m === null ? null : m[1].toLowerCase();
}

/** Le marqueur à écrire pour demander une éclosion. */
export function marqueurDEclosion(oeufId: string): string {
  if (!/^[0-9a-fA-F-]{36}$/.test(oeufId)) {
    throw new OeufInvalide(`identifiant ${oeufId}`);
  }
  return `[[WM-OEUF:${oeufId.toLowerCase()}]]`;
}

/** L'espèce qui sortira d'un œuf sauvage, tirée dans sa zone.
 *
 *  ── LE TIRAGE A LIEU À L'ÉCLOSION, PAS À LA PONTE ───────────────────
 *
 *  « le pokémon qui sort est Nv. 1 et correspond à un pokémon de la
 *  zone dans laquelle il a été trouvé. Si ce pokémon est trouvé dans
 *  les zones sauvages de palier 2 ou 3, on fera éclore son stade 1
 *  d'évolution et pas sa dernière évolution. » — 18 décembre 2026.
 *
 *  LA GRAINE EST CELLE DE L'ŒUF, suffixée. `eclore` tire déjà quatre
 *  nombres sur `oeuf:<id>` — chromatique, sexe, talent, nature. Tirer
 *  l'espèce sur la MÊME suite ferait dépendre les quatre autres du
 *  moment où on a inséré celui-ci : n'importe quel remaniement
 *  changerait rétroactivement le sexe d'œufs déjà posés. Un suffixe
 *  propre les rend indépendants, comme la graine `:fossile` de la
 *  fouille.
 *
 *  ON REMONTE TOUJOURS, SANS LIRE LE PALIER. Mesuré le 18 décembre : le
 *  palier 1 ne contient que des espèces de stade 1, à deux exceptions
 *  près. Donc remonter est sans effet là où ce n'est pas demandé, et la
 *  règle n'a pas besoin de connaître le palier — une donnée de moins à
 *  faire voyager, et une de moins à désaccorder. */
export function especeQuiSort(
  oeufId: string,
  table: readonly EntreeDeTable[],
  parentDe: (id: number) => number | null,
  /** Le stade d'une espèce, quand on le connaît. Fourni, il fait
   *  REFUSER une remontée qui n'aboutit pas au stade 1. */
  stadeDe: (id: number) => number | null = () => null,
): number {
  if (typeof oeufId !== "string" || oeufId.trim() === "") {
    throw new OeufInvalide("identifiant vide");
  }
  if (table.length === 0) {
    throw new OeufInvalide("table de rencontre vide");
  }
  /*  ── CE QUI NE REMONTE PAS À UN STADE 1 SORT DU TIRAGE ─────────────

      `remonterAuStade1` suit `data/evolutions.json` de proche en
      proche. Si un maillon y manque, elle S'ARRÊTE AU MILIEU et rend
      une espèce parfaitement valide — simplement pas la bonne. Rien ne
      crierait : la base l'enregistrerait, et c'est la joueuse qui
      trouverait un Pokémon de stade 2 au niveau 1 dans sa boîte.

      MESURÉ LE 22 DÉCEMBRE sur les 955 espèces : UNE SEULE est dans ce
      cas parmi celles des zones, Rosabyss (368), dans l'Océan
      Mystérieux à 5,7 %. Coquiperl a deux branches — Serpang et
      Rosabyss — et la donnée n'en porte qu'une.

      « rosabyss hors des oeufs » — 22 décembre. Donc on l'ÉCARTE du
      tirage au lieu de refuser l'éclosion : sa part revient aux autres
      espèces de la zone, et l'œuf éclôt normalement. Refuser aurait
      bloqué un œuf sur dix-sept dans cette zone, pour une espèce que le
      jeu ne tient pas à faire naître.

      LA RENORMALISATION EST FAITE PAR `tirerUneRencontre`, qui exige
      que les pourcentages fassent 100 : on les remet à l'échelle sur ce
      qui reste. Les proportions RELATIVES des autres ne bougent pas. */
  const retenues = table.filter((e) => {
    const stade = stadeDe(remonterAuStade1(e.especeId, parentDe));
    return stade === null || stade === 1;
  });
  if (retenues.length === 0) {
    throw new OeufInvalide(
      "aucune espèce de cette zone ne remonte à un stade 1",
    );
  }
  const total = retenues.reduce((s, e) => s + e.pourcentage, 0);
  const remises = retenues.map((e) => ({
    ...e,
    pourcentage: (e.pourcentage * 100) / total,
  }));

  const tiree = tirerUneRencontre(remises, `oeuf:${oeufId}:espece`);
  return remonterAuStade1(tiree.especeId, parentDe);
}

export function eclore(
  oeufId: string,
  especeAEclore: number,
  traits: TraitsDEspece | null,
): Eclosion {
  if (typeof oeufId !== "string" || oeufId.trim() === "") {
    throw new OeufInvalide("identifiant vide");
  }
  if (!Number.isInteger(especeAEclore) || especeAEclore <= 0) {
    throw new OeufInvalide(`espèce ${especeAEclore}`);
  }
  //  UNE GRAINE FILLE, `<id>:oeuf`, pour la même raison que
  //  `<graine>:fossile` : deux tirages distincts sur un même
  //  identifiant ne doivent pas se suivre.
  const suite = suiteAleatoire(graineDepuis(`oeuf:${oeufId}`));
  const chromatique = suite() < CHANCE_CHROMATIQUE;
  const pourLeSexe = suite();
  const pourLeTalent = suite();
  const pourLaNature = suite();
  return {
    especeId: especeAEclore,
    niveau: 1,
    chromatique,
    sexe: traits === null ? "inconnu" : tirerLeSexe(traits.tauxDeGenre, pourLeSexe),
    talentId: traits === null ? 0 : tirerLeTalent(traits.talents, pourLeTalent),
    nature: tirerLaNature(pourLaNature),
  };
}

/** Une nature, à part égale.
 *
 *  AUCUNE N'EST PLUS RARE QU'UNE AUTRE : les jeux ne les pondèrent pas
 *  non plus, et une nature rare n'aurait aucun effet tant qu'elles
 *  n'agissent pas sur les statistiques. */
export function tirerLaNature(tirage: number): NatureDePokemon {
  const borne = Math.min(0.999999, Math.max(0, tirage));
  return NATURES_DE_POKEMON[Math.floor(borne * NATURES_DE_POKEMON.length)];
}

/** Lit une nature venue de la base, ou `null` si ce n'en est pas une. */
export function natureDePokemonDepuis(dit: unknown): NatureDePokemon | null {
  if (typeof dit !== "string") return null;
  const propre = dit.trim();
  return NATURES_DE_POKEMON.find((n) => n === propre) ?? null;
}
