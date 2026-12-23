// ════════════════════════════════════════════════════════════════════
//  La couture entre le jour et la nuit, sur la fiche des partenaires.
//
//  La position va de 0 (tout en jour) à 100 (tout en nuit). Le tracé se
//  calcule en pixels, parce que `clip-path: path()` ne connaît qu'eux :
//  la largeur du cadre dépend du forum qui l'affiche.
// ════════════════════════════════════════════════════════════════════

export interface Couture {
  /** Ce qui reste visible de l'image de nuit, pour `clip-path`. */
  readonly decoupe: string;
  /** Le trait clair posé sur la couture. */
  readonly trait: string;
  /** Où poser la poignée, en pixels, sans qu'elle sorte du cadre. */
  readonly poignee: number;
  /** Vrai quand la nuit occupe plus de la moitié de l'image. */
  readonly nuit: boolean;
}

const DEMI_POIGNEE = 24;

const borner = (valeur: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, valeur));

const rond = (valeur: number): number => Math.round(valeur * 10) / 10;

export function coudre(position: number, largeur: number, hauteur: number): Couture {
  const p = borner(Number.isFinite(position) ? position : 0, 0, 100);
  const x = (p / 100) * largeur;
  //  La courbe s'aplatit près des bords : à 0 et à 100, une image est
  //  entière et l'autre a disparu.
  const ampleur = borner(Math.min(p, 100 - p) / 10, 0, 1) * (largeur / 580);
  const haut = rond(x + 32 * ampleur);
  const courbe = `C${rond(x - 48 * ampleur)} ${rond(hauteur * 0.32)} ` +
    `${rond(x + 36 * ampleur)} ${rond(hauteur * 0.58)} ${rond(x)} ${rond(hauteur)}`;
  return {
    decoupe: `path("M0 0 H${haut} ${courbe} H0 Z")`,
    trait: `M${haut} 0 ${courbe}`,
    poignee: rond(borner(x, DEMI_POIGNEE, Math.max(DEMI_POIGNEE, largeur - DEMI_POIGNEE))),
    nuit: p > 50,
  };
}

/** Où en est le glissement, après `ecoule` ms sur `duree`. Il ralentit
 *  en arrivant et s'arrête exactement au but. */
export function glisser(depart: number, but: number, ecoule: number, duree: number): number {
  const avance = duree <= 0 ? 1 : borner(ecoule / duree, 0, 1);
  return depart + (but - depart) * (1 - (1 - avance) ** 3);
}
