// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-style-des-sprites.ts
//
//  Applique à toute la page le style de sprites choisi par le joueur,
//  et le réapplique dès qu'il en change.
//
//  COUVERT PAR : outils/sprites-nets.mjs
//  (la règle pure est dans src/navigateur/style-des-sprites.test.ts)
//
//  ── RIEN À CHARGER POUR QUI GARDE LE STYLE DU FORUM ─────────────────
//
//  La carte de couverture pèse 600 Ko. La plupart des visiteurs ne
//  toucheront jamais au réglage, et leurs pages sont déjà écrites dans
//  le style du forum : pour eux, ce module ne fait RIEN, pas même une
//  requête. La carte n'est demandée qu'au premier choix d'un autre
//  style, ou au chargement d'une page quand ce choix est déjà fait.
//
//  ── L'ADRESSE D'ORIGINE EST GARDÉE ──────────────────────────────────
//
//  Chaque image réécrite garde son adresse de départ
//  (`data-wm-sprite-origine`). Revenir au style du forum la remet
//  telle quelle, sans recharger la page — et un module qui pose une
//  nouvelle adresse sur la même image (le carnet qui repeint une
//  fiche) est reconnu : son adresse devient la nouvelle origine.
//
//  ── L'ÉCHELLE NETTE SUIT ────────────────────────────────────────────
//
//  Une image dont l'adresse change se recharge, et `load` repasse par
//  `module-sprites-nets.ts`, qui recalcule l'échelle pour la nouvelle
//  taille. Les deux modules ne se parlent pas : l'événement suffit.
// ════════════════════════════════════════════════════════════════════

import {
  type CarteDeCouverture,
  Sprites,
  type StyleDeSprite,
} from "../../navigateur/sprites.ts";
import { adresseDansLeStyle } from "../../navigateur/style-des-sprites.ts";
import { CLASSE_DE_CONFORT } from "../../navigateur/confort.ts";
import { jeuDesTypes } from "../../navigateur/types-du-style.ts";

/** L'événement que le panneau de confort envoie quand le joueur choisit. */
export const EVENEMENT_STYLE = "wm:style-des-sprites";

type Fenetre = Window & typeof globalThis;

export type Reglage = { styleDeSprite(): StyleDeSprite };

export function poserLeStyleDesSprites(
  doc: Document,
  prefs: Reglage,
  racine: string | null,
  charger: (adresse: string) => Promise<unknown> = (a) => fetch(a).then((r) => r.json()),
): void {
  const fen = doc.defaultView as Fenetre | null;
  //  UNE FOIS PAR PAGE : une annexe charge deux de nos scripts.
  const html = doc.documentElement;
  /*  LES ÉTIQUETTES DE TYPE SUIVENT LE STYLE (29 décembre). Un seul
      attribut sur <html> : `76-les-types-du-jeu.css` fait le reste, y
      compris dans les messages déjà postés. Posé avant la sortie sans
      racine : il ne dépend ni de la carte des sprites ni du dépôt. */
  if (html.dataset.wmTypes === undefined) {
    const poserLesTypes = (): void => {
      html.dataset.wmTypes = jeuDesTypes(prefs.styleDeSprite());
    };
    poserLesTypes();
    doc.addEventListener(EVENEMENT_STYLE, poserLesTypes);
  }
  if (fen === null || racine === null) return;
  if (html.dataset.wmStyleDesSprites === "1") return;
  html.dataset.wmStyleDesSprites = "1";

  const depot = racine.replace(/data\/$/, "");
  //  LE MOUVEMENT EST REFUSÉ PAR LE SYSTÈME OU PAR LE PANNEAU. « Réduire
  //  les animations » fige les sprites comme `prefers-reduced-motion`
  //  (22 décembre) : un réglage qui arrête tout sauf ce qui bouge le
  //  plus n'a pas tenu sa promesse. Il se lit à chaque passage, puisque
  //  le joueur peut le cocher sans recharger la page.
  const systeme = fen.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const mouvementRefuse = (): boolean =>
    systeme || (doc.body?.classList.contains(CLASSE_DE_CONFORT.animations) ?? false);

  let carte: CarteDeCouverture | null = null;
  let sprites: Sprites | null = null;
  let refusQuandConstruit = false;
  let enChargement: Promise<CarteDeCouverture | null> | null = null;
  /** Vrai dès qu'on a réécrit une image : revenir au style du forum
   *  doit alors remettre les origines, même sans carte. */
  let aTouche = false;

  const laCarte = async (): Promise<Sprites | null> => {
    enChargement ??= charger(`${racine}sprites-couverture.json`)
      .then((c) => (carte = c as CarteDeCouverture))
      .catch(() => null);
    await enChargement;
    if (carte === null) return null;
    //  Reconstruite quand le refus du mouvement a changé : c'est elle
    //  qui choisit entre l'animé et le figé.
    if (sprites === null || refusQuandConstruit !== mouvementRefuse()) {
      refusQuandConstruit = mouvementRefuse();
      sprites = new Sprites(carte, refusQuandConstruit);
    }
    return sprites;
  };

  const regler = (img: HTMLImageElement, style: StyleDeSprite): void => {
    //  LES APERÇUS DU PANNEAU montrent chacun SON style : on n'y touche pas.
    if (img.dataset.wmSpriteFixe !== undefined) return;
    const courante = img.getAttribute("src") ?? "";
    //  UNE ADRESSE QUE NOUS N'AVONS PAS ÉCRITE est une nouvelle origine :
    //  un module vient de repeindre l'image.
    if (img.dataset.wmSpriteEcrite !== courante) img.dataset.wmSpriteOrigine = courante;
    const origine = img.dataset.wmSpriteOrigine ?? courante;

    let voulue = origine;
    if (style !== "forum" || sprites !== null) {
      if (sprites === null) return;
      voulue = adresseDansLeStyle(origine, sprites, style, depot) ?? origine;
    }
    if (voulue !== courante) {
      img.dataset.wmSpriteEcrite = voulue;
      img.setAttribute("src", voulue);
      aTouche = true;
    } else {
      img.dataset.wmSpriteEcrite = courante;
    }
  };

  const toutes = (racine_: ParentNode): HTMLImageElement[] => {
    const liste: HTMLImageElement[] = [];
    if (racine_ instanceof fen.HTMLImageElement) liste.push(racine_);
    for (const i of racine_.querySelectorAll?.("img") ?? []) liste.push(i as HTMLImageElement);
    return liste;
  };

  const appliquer = async (racine_: ParentNode = doc): Promise<void> => {
    const style = prefs.styleDeSprite();
    //  Mouvement refusé : même au style du forum, les gifs posés par
    //  Forumactif (zones, messages) passent à leur figé.
    const fige = mouvementRefuse();
    if (style === "forum" && !aTouche && !fige) return; // rien à faire, rien à charger
    if (style !== "forum" || fige || aTouche) await laCarte();
    for (const img of toutes(racine_)) regler(img, style);
  };

  //  CE QUI ARRIVE APRÈS COUP : les modules dessinent par le réseau, et
  //  repeignent leurs fiches. On regarde les ajouts et les adresses.
  new fen.MutationObserver((changements) => {
    if (prefs.styleDeSprite() === "forum" && !aTouche && !mouvementRefuse()) return;
    for (const c of changements) {
      if (c.type === "attributes") {
        const img = c.target as HTMLImageElement;
        if (img.getAttribute("src") !== img.dataset.wmSpriteEcrite) void appliquer(img);
      } else {
        for (const n of c.addedNodes) if (n.nodeType === 1) void appliquer(n as Element);
      }
    }
  }).observe(html, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["src"],
  });

  doc.addEventListener(EVENEMENT_STYLE, () => void appliquer());
  void appliquer();
}
