// ════════════════════════════════════════════════════════════════════
//  src/navigateur/sprite-net.ts
//
//  À quelle taille afficher un sprite pour qu'il reste net.
//
//  « tu peux regarder les sprites pour améliorer leur affichage partout
//  sur le forum et qu'ils ne soient pas pixellisés ? » — Callista, 22
//  décembre, puis, entre cinq rendus côte à côte : « ultra soleil
//  recadré ».
//
//  ── CE QUI LES ABÎMAIT ──────────────────────────────────────────────
//
//  Mesuré sur le forum le 22 décembre : un sprite Ultra-Soleil fait 40 à
//  90 px, et il était posé dans des cases de 36 à 96 px avec
//  `object-fit: scale-down`. Le navigateur le réduisait donc à 49 %,
//  59 %… — des échelles où un pixel de l'image tombe à cheval sur deux
//  pixels de l'écran. Sur un écran Retina, qui double tout, l'image
//  devenait une bouillie floue et crénelée à la fois.
//
//  ── LA RÈGLE ────────────────────────────────────────────────────────
//
//  Un pixel de l'image doit tomber sur un nombre ENTIER de pixels de
//  l'écran. Sur un écran de densité d, les échelles nettes sont donc
//  1/d, 2/d, 3/d… : sur un écran ordinaire ×1, ×2, ×3 ; sur un écran
//  Retina (d = 2) ½, ×1, ×1,5, ×2… On prend la plus grande qui tient
//  dans la case, sans dépasser ×4.
//
//  ── MAIS PAS AU PRIX DE LA TAILLE ───────────────────────────────────
//
//  Mesuré sur la pension le 22 décembre : un Kranidos de 48 × 68 dans
//  une case de 64 s'affichait à 94 %. L'échelle nette la plus proche
//  sous 94 %, sur Retina, est ½ : il serait passé de 64 à 34 px de haut
//  pour gagner une netteté qu'à 94 % on ne voit presque pas.
//
//  D'où la règle : si l'échelle nette fait perdre plus d'un QUART de la
//  taille qui tient, on garde la taille qui tient, avec le lissage du
//  navigateur. Une réduction légère est à peine floue ; un Pokémon
//  réduit de moitié se voit de loin.
//
//  POUR AGRANDIR, JAMAIS d'échelle bâtarde : un sprite agrandi à ×1,7
//  est franchement flou, alors qu'à ×1,5 ou ×1 il est net. Le quart de
//  tolérance ne joue que pour les réductions.
//
//  PURE : ni DOM, ni réseau. `module-sprites-nets.ts` mesure et pose.
// ════════════════════════════════════════════════════════════════════

export type Taille = { largeur: number; hauteur: number };

export type Affichage = {
  /** La taille à donner à l'image, en pixels CSS. */
  largeur: number;
  hauteur: number;
  echelle: number;
  /** Vrai quand chaque pixel de l'image tombe sur un nombre entier de
   *  pixels de l'écran : `pixelated` est alors sans perte. */
  nette: boolean;
};

/** **UN SPRITE N'EST JAMAIS AGRANDI.** Il peut être réduit pour tenir
 *  dans sa case, jamais montré plus grand que sa taille d'origine.
 *
 *  « fait attention, des fois tu fais agrandir les sprites. Vérifie
 *  partout qu'ils ne sont agrandis nulle part » — 22 décembre. Le
 *  plafond était à ×4 : un sprite de 40 px dans une case de 96 sortait
 *  à ×2, en gros pixels. Une case plus grande que son sprite garde du
 *  vide autour, placé selon `object-position`. */
const PLAFOND = 1;

/** La part de taille qu'on accepte de perdre pour être net. */
const TOLERANCE = 0.75;

/** Une densité de 2,0000001 vaut 2 : les navigateurs arrondissent mal
 *  leurs zooms, et un sprite ne doit pas perdre sa netteté pour ça. */
const estEntier = (x: number) => Math.abs(x - Math.round(x)) < 0.01;

/**
 *  La taille nette d'un sprite dans une case, ou `null` si l'image n'a
 *  pas encore de taille (pas chargée) ou si la case est vide.
 *
 *  `densite` est `devicePixelRatio`. On ne la devine pas : un écran
 *  Retina et un écran ordinaire n'ont pas les mêmes échelles nettes.
 */
export function affichageNet(
  image: Taille,
  case_: Taille,
  densite: number,
): Affichage | null {
  if (image.largeur <= 0 || image.hauteur <= 0) return null;
  if (case_.largeur <= 0 || case_.hauteur <= 0) return null;
  const d = densite > 0 ? densite : 1;

  //  LA TAILLE QUI TIENT, sans plafond pour l'instant.
  const tient = Math.min(case_.largeur / image.largeur, case_.hauteur / image.hauteur);
  //  UNE IMAGE SIX FOIS PLUS GRANDE QUE SA CASE n'est pas un sprite :
  //  on ne la touche pas, plutôt que de la réduire à un timbre-poste.
  if (tient < 1 / 6) return null;

  //  L'ÉCHELLE NETTE la plus grande qui tient.
  const pas = estEntier(d) ? 1 / Math.round(d) : 1;
  let nette = Math.floor((Math.min(tient, PLAFOND) + 0.001) / pas) * pas;
  if (nette <= 0) {
    //  Même le plus petit pas ne tient pas (une image deux fois plus
    //  grande que sa case sur un écran ordinaire) : ½, ⅓…
    nette = 1 / Math.ceil(1 / tient - 0.001);
  }

  let echelle = nette;
  let estNette = estEntier(nette * d);
  if (tient < 1 && nette < tient * TOLERANCE) {
    echelle = tient;
    estNette = false;
  }

  return {
    largeur: Math.round(image.largeur * echelle * 100) / 100,
    hauteur: Math.round(image.hauteur * echelle * 100) / 100,
    echelle,
    nette: estNette,
  };
}

/** Les images dont on s'occupe : les sprites figés du dépôt, et les
 *  sprites de PokeAPI que le forum sert tels quels (gifs des zones,
 *  carte de dresseur). Ni les avatars, ni les décors, ni les médailles. */
export function estUnSprite(adresse: string): boolean {
  return /\/assets\/sprites-figes\//.test(adresse) || /\/PokeAPI\/sprites[@/]/.test(adresse);
}
