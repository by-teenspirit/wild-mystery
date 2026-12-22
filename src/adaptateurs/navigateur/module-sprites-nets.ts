// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-sprites-nets.ts
//
//  Pose chaque sprite à une échelle nette, partout où il apparaît.
//  La règle est dans `src/navigateur/sprite-net.ts` ; ici, on mesure et
//  on pose.
//
//  COUVERT PAR : outils/sprites-nets.mjs
//
//  ── POURQUOI UN SEUL MODULE POUR TOUT LE FORUM ──────────────────────
//
//  Les sprites sont dessinés par une douzaine de modules : équipe du
//  profil, pension, dépôts, carte de dresseur, Pokédex, carnet, faune,
//  récapitulatifs… Corriger chacun, c'était douze façons de se tromper
//  et une treizième oubliée au prochain module. Celui-ci regarde toutes
//  les images de la page, garde celles qui sont des sprites
//  (`estUnSprite`), et les règle au moment où elles se chargent.
//
//  ── LA CASE NE BOUGE PAS ────────────────────────────────────────────
//
//  Le CSS de chaque module décide de la taille de la case, et c'est
//  bien. On mesure l'image TELLE QUE LE CSS L'A POSÉE, on fige cette
//  taille, et on dessine le sprite à l'intérieur à l'échelle nette. Le
//  vide qui reste est rendu en `padding`, réparti selon
//  l'`object-position` du CSS : un sprite posé au sol
//  (`object-position: bottom`) reste au sol, un sprite centré reste
//  centré. Aucune mise en page ne se décale.
//
//  ── `pixelated` SEULEMENT QUAND C'EST SANS PERTE ────────────────────
//
//  La règle 46 bis du garde-fou interdit `pixelated` sur une image
//  redimensionnée : sur une réduction quelconque, le plus proche voisin
//  jette des lignes de pixels. Ici, `pixelated` n'est posé que lorsque
//  chaque pixel de l'image tombe sur un nombre entier de pixels de
//  l'écran — le seul cas où il ne jette rien.
// ════════════════════════════════════════════════════════════════════

import { affichageNet, estUnSprite } from "../../navigateur/sprite-net.ts";

type Fenetre = Window & typeof globalThis;

/** La case d'un sprite telle que le CSS l'a posée : la boîte entière,
 *  et la marge intérieure que le CSS lui donnait déjà.
 *
 *  LA MARGE DU CSS EST GARDÉE (22 décembre). Le carnet fait respirer
 *  ses sprites avec un `padding` sur l'image elle-même ; l'écraser
 *  collait le Pokémon aux bords de sa case — relevé par le banc du
 *  carnet. On place donc le sprite dans la boîte de CONTENU, et notre
 *  vide s'ajoute à cette marge. */
type Case = {
  largeur: number;
  hauteur: number;
  marge: { haut: number; droite: number; bas: number; gauche: number };
};

/** `object-position` calculé, en part du vide (0 = collé à gauche ou en
 *  haut, 1 = à droite ou en bas). Le navigateur le rend en `%` ou en
 *  `px` ; les mots-clés sont déjà convertis à ce stade. */
function part(valeur: string, vide: number): number {
  const v = valeur.trim();
  if (v.endsWith("%")) return (parseFloat(v) / 100) * vide;
  if (v.endsWith("px")) return Math.min(Math.max(parseFloat(v), 0), vide);
  return vide / 2;
}

export function poserLesSpritesNets(doc: Document = document): void {
  const fen = doc.defaultView as Fenetre | null;
  if (fen === null) return;
  //  UNE FOIS PAR PAGE : une annexe charge à la fois `wild-mystery.js`
  //  et son propre script, et les deux posent ce module.
  const racine = doc.documentElement;
  if (racine.dataset.wmSpritesNets === "1") return;
  racine.dataset.wmSpritesNets = "1";

  /** La case de chaque sprite, mesurée UNE fois, avant qu'on y touche.
   *  Mesurer après coup lirait notre propre réglage. */
  const cases = new WeakMap<HTMLImageElement, Case>();

  const enAttente = new fen.ResizeObserver((entrees) => {
    for (const e of entrees) {
      const img = e.target as HTMLImageElement;
      if (e.contentRect.width > 0 && e.contentRect.height > 0) {
        enAttente.unobserve(img);
        regler(img);
      }
    }
  });

  function regler(img: HTMLImageElement): void {
    const adresse = img.currentSrc || img.src;
    if (!estUnSprite(adresse)) return;
    if (!img.complete || img.naturalWidth === 0) return; // `load` reviendra

    let boite = cases.get(img);
    if (boite === undefined) {
      const r = img.getBoundingClientRect();
      //  UNE IMAGE CACHÉE (onglet fermé, pliage) n'a pas encore de case :
      //  on attend qu'elle en ait une.
      if (r.width === 0 || r.height === 0) {
        enAttente.observe(img);
        return;
      }
      const c = fen!.getComputedStyle(img);
      const n = (v: string) => parseFloat(v) || 0;
      boite = {
        largeur: r.width,
        hauteur: r.height,
        marge: {
          haut: n(c.paddingTop) + n(c.borderTopWidth),
          droite: n(c.paddingRight) + n(c.borderRightWidth),
          bas: n(c.paddingBottom) + n(c.borderBottomWidth),
          gauche: n(c.paddingLeft) + n(c.borderLeftWidth),
        },
      };
      cases.set(img, boite);
    }
    const m = boite.marge;
    const contenu = {
      largeur: boite.largeur - m.gauche - m.droite,
      hauteur: boite.hauteur - m.haut - m.bas,
    };

    const a = affichageNet(
      { largeur: img.naturalWidth, hauteur: img.naturalHeight },
      contenu,
      fen!.devicePixelRatio || 1,
    );
    if (a === null) return;

    const s = fen!.getComputedStyle(img);
    const [px = "50%", py = "50%"] = s.objectPosition.split(/\s+/);
    const videL = Math.max(contenu.largeur - a.largeur, 0);
    const videH = Math.max(contenu.hauteur - a.hauteur, 0);
    const gauche = part(px, videL);
    const haut = part(py, videH);

    const st = img.style;
    st.boxSizing = "border-box";
    st.width = `${boite.largeur}px`;
    st.height = `${boite.hauteur}px`;
    st.maxWidth = "none";
    st.maxHeight = "none";
    //  LA BORDURE DU CSS reste ce qu'elle est : on ne recompte dans le
    //  `padding` que la part qui était déjà du `padding`.
    const c2 = fen!.getComputedStyle(img);
    const b = (v: string) => parseFloat(v) || 0;
    st.padding = [
      m.haut - b(c2.borderTopWidth) + haut,
      m.droite - b(c2.borderRightWidth) + (videL - gauche),
      m.bas - b(c2.borderBottomWidth) + (videH - haut),
      m.gauche - b(c2.borderLeftWidth) + gauche,
    ].map((v) => `${v}px`).join(" ");
    //  `contain` ET PAS `fill` : la boîte de contenu a exactement la
    //  taille du dessin, les deux rendent pareil — mais `contain` dit
    //  ce qu'on veut, et ne déformerait rien si un arrondi se glissait.
    //  `scale-down` ET PAS `contain` (22 décembre). Les deux peignent la
    //  même chose tant que la boîte est celle qu'on vient de calculer.
    //  Mais quand le style des sprites change l'image AVANT qu'on
    //  repasse, la boîte est celle de l'ancienne : `contain` agrandissait
    //  la nouvelle pour la remplir (×1,22 relevé par le guetteur des
    //  harnais), `scale-down` s'arrête à sa taille.
    st.objectFit = "scale-down";
    st.imageRendering = a.nette ? "pixelated" : "auto";
    img.dataset.wmSpriteNet = String(a.echelle);
  }

  const regarder = (racine: ParentNode) => {
    if (racine instanceof fen.HTMLImageElement) regler(racine);
    for (const img of racine.querySelectorAll?.("img") ?? []) regler(img as HTMLImageElement);
  };

  //  UNE IMAGE QUI FINIT DE SE CHARGER, ou dont l'adresse change (le
  //  lecteur choisit un autre style de sprites) : `load` ne remonte pas,
  //  on l'écoute donc en capture sur tout le document.
  doc.addEventListener(
    "load",
    (e) => {
      if (e.target instanceof fen.HTMLImageElement) regler(e.target);
    },
    true,
  );

  //  LES MODULES DESSINENT APRÈS COUP (le carnet, la pension, la carte
  //  de dresseur arrivent par le réseau) : on regarde ce qui s'ajoute.
  new fen.MutationObserver((changements) => {
    for (const c of changements) {
      for (const n of c.addedNodes) if (n.nodeType === 1) regarder(n as Element);
    }
  }).observe(doc.documentElement, { childList: true, subtree: true });

  //  L'ÉCRAN CHANGE DE DENSITÉ quand la fenêtre passe d'un écran Retina
  //  à un écran ordinaire, ou au zoom : ½ cesse d'être net. On refait.
  const surveillerLaDensite = () => {
    const mq = fen.matchMedia(`(resolution: ${fen.devicePixelRatio}dppx)`);
    mq.addEventListener("change", () => {
      for (const img of doc.querySelectorAll("img")) regler(img as HTMLImageElement);
      surveillerLaDensite();
    }, { once: true });
  };
  surveillerLaDensite();

  regarder(doc);
}
