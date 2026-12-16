// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fossiles-du-sac.ts
//
//  Les trente objets-fossiles du sac, dérivés de `data/fossiles.json`.
//
//  « Dans les objets, les fossiles et morceaux de fossile s'affichent
//  mal » — 14 décembre.
//
//  ── CE QUE « MAL » VOULAIT DIRE, MESURÉ DANS SON SAC ────────────────
//
//  Relevé sur /h17-mon-carnet, onglet « Mon sac » : dix cases sur
//  quatorze portaient « Objet n° 991003 », « Objet n° 991004 », sans
//  image, avec « Ob » pour toute vignette, rangées dans une section
//  « Pas encore au catalogue ».
//
//  LA BASE LES CONNAÎT POURTANT TOUS LES TRENTE. `supabase/seeds/
//  fossiles.sql` les insère avec leur nom et la famille `fossile`,
//  depuis le 7 octobre. C'est le NAVIGATEUR qui ne les connaissait
//  pas : son catalogue vient de `data/objets.json`, qui tient la
//  boutique — et les fossiles ne se vendent pas.
//
//  LE MÊME DÉFAUT QUE LES CENT CT, mot pour mot, relevé le
//  3 décembre : « une CT achetée tombait dans Pas encore au catalogue,
//  avec son numéro d'objet pour tout nom ». La réparation est la même
//  et elle est volontairement la même — `ct-du-sac.ts` a tracé le
//  chemin, on le reprend plutôt que d'en inventer un second.
//
//  ── DÉRIVÉS, JAMAIS RECOPIÉS ────────────────────────────────────────
//
//  Les trente noms sortent de `data/fossiles.json` par la règle
//  d'`outils/fossiles.py` : le fossile porte son champ `objet`, le
//  morceau porte « Morceau de » suivi du même champ. Recopier la liste
//  ici en ferait une seconde vérité, à tenir d'accord avec le seed le
//  jour où un fossile est renommé — et elle ne le serait pas.
//
//  `fossiles-du-sac.test.ts` RELIT LE SEED et compare les trente lignes
//  une à une. C'est ce qui garantit que le sac ne montre jamais un nom
//  que la base n'a pas.
//
//  ── LES IMAGES SONT CELLES DE CALLISTA, PAS CELLES DE POKÉAPI ───────
//
//  Décidé le 7 décembre pour la planche des fossiles, et l'argument
//  vaut ici sans changement : la carte des vignettes ne connaît aucun
//  fossile (`outils/sprites.py` ne lit que `data/objets.json`), et les
//  quatre fossiles de Galar n'ont de toute façon pas d'image au commit
//  PokéAPI épinglé. `adresseDObjet` rendrait donc `null` trente fois.
//
//  Le chemin est RELATIF À LA RACINE DU DÉPÔT, comme celui des badges :
//  ce module ne sait pas — et n'a pas à savoir — où le dépôt est servi.
//  C'est la couche qui connaît les adresses qui recolle.
//
//  LE MORCEAU MONTRE LE PREMIER DES TROIS. Les trois sont découpés à
//  leur place dans le fossile entier, donc `1.png` est un fragment
//  reconnaissable et pas une vignette générique. La base ne compte que
//  des quantités — « deux morceaux de Nautile », pas « le 1 et le 3 » —
//  et une case de sac n'a la place que d'une image.
// ════════════════════════════════════════════════════════════════════

import type { ObjetDuCatalogue } from "./carnet.ts";

/** La famille du sac où les trente se rangent. Le seed écrit la même
 *  chaîne dans `objet.famille`, et `FAMILLES_DU_SAC` lui donne déjà sa
 *  poche, « Les fossiles » — elle était vide depuis le premier jour. */
export const FAMILLE_FOSSILE = "fossile";

/** Le morceau qu'on montre dans une case de sac. */
const PREMIER_MORCEAU = "1.png";

/** Un fossile de `data/fossiles.json`, réduit à ce que le sac demande. */
export interface FossileDuSac {
  /** Le dossier de ses images : `img/fossiles/<clef>/`. */
  readonly clef: string;
  readonly id: number;
  readonly slug: string;
  /** Le nom de l'objet — « Fossile Racine », « Nautile ». */
  readonly objet: string;
  readonly morceauId: number;
  /** L'espèce que le laboratoire en tire. Elle sert la phrase. */
  readonly espece: string;
}

/** Le chemin de l'image d'un fossile entier, relatif à la racine du
 *  dépôt. */
export function imageDuFossile(clef: string): string {
  return `img/fossiles/${clef}/entier.png`;
}

/** Celui d'un de ses morceaux. */
export function imageDuMorceau(clef: string): string {
  return `img/fossiles/${clef}/${PREMIER_MORCEAU}`;
}

/** Les trente objets-fossiles, dérivés de `data/fossiles.json`.
 *
 *  `aQuoiCaSert` DIT CE QU'ON EN FAIT, et c'est la question du joueur
 *  qui vient d'en ramasser un : un fossile part au laboratoire, trois
 *  morceaux font un fossile. Les deux phrases viennent de la règle
 *  qu'elle a tranchée le 7 octobre, pas d'une invention d'ici.
 *
 *  L'ESPÈCE EST NOMMÉE sur le fossile entier, parce que c'est ce qui
 *  décide si on l'envoie au laboratoire ou si on le garde. Elle ne
 *  l'est PAS sur le morceau : avec un morceau sur trois, la prochaine
 *  chose à faire est d'en trouver deux autres. */
export function objetsDesFossiles(fossiles: readonly FossileDuSac[]): ObjetDuCatalogue[] {
  const sortie: ObjetDuCatalogue[] = [];
  for (const f of fossiles) {
    sortie.push({
      id: f.id,
      slug: f.slug,
      nom: f.objet,
      famille: FAMILLE_FOSSILE,
      image: imageDuFossile(f.clef),
      aQuoiCaSert: f.espece === ""
        ? "Le laboratoire peut le ramener à la vie."
        : `Le laboratoire peut en tirer ${f.espece}.`,
    });
    sortie.push({
      id: f.morceauId,
      //  LE SLUG DU SEED, « morceau-root-fossil ». Il ne sert à aucune
      //  vignette — `image` s'en charge — mais le garder aligné sur la
      //  base évite qu'un futur lecteur croie à deux objets distincts.
      slug: `morceau-${f.slug}`,
      nom: `Morceau de ${f.objet}`,
      famille: FAMILLE_FOSSILE,
      image: imageDuMorceau(f.clef),
      aQuoiCaSert: "Trois morceaux font un fossile entier.",
    });
  }
  return sortie;
}

/** Relit `data/fossiles.json` sans lui faire confiance.
 *
 *  UNE LIGNE INCOMPLÈTE EST ÉCARTÉE, PAS RÉPARÉE : un fossile sans
 *  clef n'a pas d'images, un fossile sans nom afficherait une case
 *  vide — mieux vaut qu'il retombe dans « Pas encore au catalogue »,
 *  qui dit au moins la vérité, que de le montrer à moitié. */
export function fossilesDepuis(brut: unknown): FossileDuSac[] {
  if (typeof brut !== "object" || brut === null) return [];
  const liste = (brut as Record<string, unknown>).fossiles;
  if (!Array.isArray(liste)) return [];

  const sortie: FossileDuSac[] = [];
  for (const x of liste) {
    if (typeof x !== "object" || x === null) continue;
    const o = x as Record<string, unknown>;
    const clef = typeof o.clef === "string" ? o.clef.trim() : "";
    const slug = typeof o.slug === "string" ? o.slug.trim() : "";
    const objet = typeof o.objet === "string" ? o.objet.trim() : "";
    const espece = typeof o.espece === "string" ? o.espece.trim() : "";
    const id = o.id;
    const morceauId = o.morceauId;
    if (clef === "" || slug === "" || objet === "") continue;
    if (!Number.isSafeInteger(id) || !Number.isSafeInteger(morceauId)) continue;
    if ((id as number) <= 0 || (morceauId as number) <= 0) continue;
    sortie.push({
      clef,
      id: id as number,
      slug,
      objet,
      morceauId: morceauId as number,
      espece,
    });
  }
  return sortie;
}
