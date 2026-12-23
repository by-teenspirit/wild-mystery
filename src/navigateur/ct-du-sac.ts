// ════════════════════════════════════════════════════════════════════
//  src/navigateur/ct-du-sac.ts
//
//  Les cent CT, vues du sac. Pur : aucun DOM, aucun `fetch`.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  `data/objets.json` porte trente-quatre objets : les balls, les
//  soins, les pierres, les fossiles. Pas les CT — elles vivent dans
//  `data/ct.json`, parce qu'une CT n'est pas un objet comme un autre :
//  elle porte une capacité, un type, une puissance, et c'est ce que la
//  boutique spéciale affiche.
//
//  LE SAC, LUI, LES MÉLANGE. Et jusqu'ici il ne savait pas les nommer :
//  une CT achetée tombait dans la section « hors catalogue », avec son
//  numéro d'objet pour tout nom. Mesuré le 3 décembre, en regardant un
//  sac qui en contenait trois.
//
//  ── 992000 + LE NUMÉRO, ET POURQUOI PAS 991 ─────────────────────────
//
//  C'est `outils/ct.py` qui pose les identifiants, et son commentaire
//  dit l'histoire : 991000 écrasait LES FOSSILES, dont les onze
//  entiers occupent 991001…991011. Vu en base le 3 décembre, après
//  avoir semé. La 0094 les a déplacées dans 992000…992099.
//
//  LA CONSTANTE EST ICI ET PAS AILLEURS, et le contrat
//  `utiliser-une-ct.supabase.test.ts` la tient côté base.
// ════════════════════════════════════════════════════════════════════

import type { ObjetDuCatalogue } from "./carnet.ts";

/** Le premier identifiant d'objet-CT. La CT n° 0 est 992000. */
export const PREMIER_OBJET_DE_CT = 992000;

/** Combien de CT existent. `data/ct.json` en porte cent. */
export const COMBIEN_DE_CT = 100;

export const FAMILLE_CT = "ct";

/** Une entrée de `data/ct.json`, réduite à ce que le sac en fait. */
export interface CtDuCatalogue {
  readonly numero: number;
  readonly capaciteId: number;
  readonly nom: string;
  readonly type: string;
  readonly categorie?: string;
  readonly effet?: string;
  readonly puissance?: number;
  readonly precision?: number;
  readonly pp?: number;
  readonly prix?: number;
}

/** Le numéro de CT d'un objet, ou `null` si ce n'en est pas une.
 *
 *  ON NE SE FIE PAS À LA FAMILLE SEULE : un objet de famille « ct »
 *  hors de la plage serait une donnée abîmée, et lui inventer un
 *  numéro ferait pointer un bouton vers la mauvaise capacité. */
export function numeroDeCt(objetId: number): number | null {
  const n = objetId - PREMIER_OBJET_DE_CT;
  return Number.isSafeInteger(n) && n >= 0 && n < COMBIEN_DE_CT ? n : null;
}

/** « CT07 ». Deux chiffres, comme la boutique et comme les jeux. */
export function numeroEnClair(numero: number): string {
  return `CT${String(numero).padStart(2, "0")}`;
}

/*  ── LE DISQUE D'UNE CT PORTE LA COULEUR DE SON TYPE ───────────────

    Mesuré le 3 décembre sur le dépôt épinglé : `items/tm95.png` rend
    404, `items/tm-flying.png` rend 200. PokéAPI n'a pas cent images de
    CT, il en a DIX-HUIT — une par type. C'est aussi ce que font les
    jeux, où l'on reconnaît une CT à sa couleur avant d'avoir lu son
    numéro.

    `data/ct.json` NOMME LES TYPES EN FRANÇAIS, parce que tout le reste
    du forum les nomme ainsi — les étiquettes `.wm-type`, les fiches,
    les tables de faune. La traduction est donc ici, en un endroit, et
    `outils/sprites.py` relève les dix-huit fichiers côté anglais. */
const TYPE_EN_ANGLAIS: Readonly<Record<string, string>> = {
  normal: "normal",
  combat: "fighting",
  vol: "flying",
  poison: "poison",
  sol: "ground",
  roche: "rock",
  insecte: "bug",
  spectre: "ghost",
  acier: "steel",
  feu: "fire",
  eau: "water",
  plante: "grass",
  electrik: "electric",
  psy: "psychic",
  glace: "ice",
  dragon: "dragon",
  tenebres: "dark",
  fee: "fairy",
};

/** Le slug de vignette d'une CT, ou `""` quand son type est inconnu —
 *  le sac pose alors les deux premières lettres, pas une image cassée. */
export function slugDeLaCt(type: string): string {
  const anglais = TYPE_EN_ANGLAIS[type];
  return anglais === undefined ? "" : `tm-${anglais}`;
}

/** Les cent objets-CT, dérivés de `data/ct.json`.
 *
 *  DÉRIVÉS ET PAS RECOPIÉS : une seconde liste d'objets-CT dans
 *  `objets.json` serait à tenir d'accord avec celle-ci, et elle ne le
 *  serait pas le jour où une CT change de capacité.
 *
 *  `effet` DEVIENT `aQuoiCaSert` : c'est la phrase de PokeAPI, celle
 *  que la boutique affiche déjà. Le sac n'en invente pas une autre. */
export function objetsDesCt(ct: readonly CtDuCatalogue[]): ObjetDuCatalogue[] {
  const sortie: ObjetDuCatalogue[] = [];
  for (const m of ct) {
    if (!Number.isSafeInteger(m.numero) || m.numero < 0 || m.numero >= COMBIEN_DE_CT) {
      continue;
    }
    sortie.push({
      id: PREMIER_OBJET_DE_CT + m.numero,
      slug: slugDeLaCt(m.type),
      nom: `${numeroEnClair(m.numero)} — ${m.nom}`,
      famille: FAMILLE_CT,
      ...(m.effet === undefined || m.effet === "" ? {} : { aQuoiCaSert: m.effet }),
    });
  }
  return sortie;
}

/** Relit `data/ct.json` sans lui faire confiance. */
export function ctDepuis(brut: unknown): CtDuCatalogue[] {
  if (typeof brut !== "object" || brut === null) return [];
  const liste = (brut as Record<string, unknown>).ct;
  if (!Array.isArray(liste)) return [];
  const sortie: CtDuCatalogue[] = [];
  for (const x of liste) {
    if (typeof x !== "object" || x === null) continue;
    const o = x as Record<string, unknown>;
    if (typeof o.numero !== "number" || typeof o.nom !== "string") continue;
    sortie.push({
      numero: o.numero,
      capaciteId: typeof o.capaciteId === "number" ? o.capaciteId : 0,
      nom: o.nom,
      type: typeof o.type === "string" ? o.type : "",
      categorie: typeof o.categorie === "string" ? o.categorie : undefined,
      effet: typeof o.effet === "string" ? o.effet : undefined,
      puissance: typeof o.puissance === "number" ? o.puissance : undefined,
      precision: typeof o.precision === "number" ? o.precision : undefined,
      pp: typeof o.pp === "number" ? o.pp : undefined,
      prix: typeof o.prix === "number" ? o.prix : undefined,
    });
  }
  return sortie;
}

/** Les CT comme la boutique les nomme et les chiffre, pour dessiner une
 *  commande. Même nom et même disque que dans le sac. */
export function ctDeLaBoutique(
  ct: readonly CtDuCatalogue[],
): { id: number; nom: string; slug: string; prix: number | null }[] {
  const prix = new Map(ct.map((m) => [PREMIER_OBJET_DE_CT + m.numero, m.prix ?? null]));
  return objetsDesCt(ct).map((o) => ({
    id: o.id,
    nom: o.nom,
    slug: o.slug,
    prix: prix.get(o.id) ?? null,
  }));
}
