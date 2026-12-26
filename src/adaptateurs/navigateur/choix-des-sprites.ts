/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/choix-des-sprites.ts
//
//  COUVERT PAR : outils/sprites-nets.mjs (le choix, l'aperçu, la page
//  réécrite) et outils/accueil.mjs (l'onglet « Sprites » de Mon coin).
//
//  Le choix du style des sprites, posé dans l'onglet « Sprites » de Mon
//  coin. Les classes gardent leur préfixe `wm-confort__` : la feuille
//  qui les habille (12-confort.css) n'a pas à changer pour un bloc qui
//  a seulement changé de panneau.
// ════════════════════════════════════════════════════════════════════

import { CLASSE_DE_CONFORT } from "../../navigateur/confort.ts";
import type { Preferences } from "../../navigateur/preferences.ts";
import type { StyleDeSprite } from "../../navigateur/sprites.ts";
import {
  adresseDeLApercu,
  PHRASE_DU_REPLI,
  STYLES_PROPOSES,
} from "../../navigateur/style-des-sprites.ts";
import { EVENEMENT_STYLE } from "./module-style-des-sprites.ts";

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

let identifiants = 0;
const unId = (racine: string): string => `${racine}-${++identifiants}`;

/** Les flèches d'un groupe radio : droite et bas avancent. */
function pasDeFleche(k: string): number {
  return k === "ArrowRight" || k === "ArrowDown"
    ? 1
    : k === "ArrowLeft" || k === "ArrowUp"
    ? -1
    : 0;
}

/**
 * Le choix du style des sprites, avec un aperçu du même Pokémon dans
 * chaque style.
 *
 * « j'aimerai laisser la possibilité aux joueurs de choisir la version
 * des sprites qu'ils veulent afficher (et d'avoir un aperçu avec un
 * pokémon), pour tout le forum » — 22 décembre.
 *
 * DANS « MON COIN » DEPUIS LE 26 DÉCEMBRE : « je verrais bien le choix
 * des sprites dans "mon coin", comme c'est un choix personnel, pas trop
 * lié à l'accessibilité ». Il était d'abord dans le panneau de confort,
 * qui garde ce qui aide à lire. Mon coin est lui aussi sur toutes les
 * pages, dans la même colonne d'outils.
 *
 * UN GROUPE DE BOUTONS RADIO, pas trois interrupteurs : un seul style à
 * la fois. Les flèches changent de choix, comme dans tout groupe radio,
 * et seul le choix courant est dans l'ordre de tabulation.
 *
 * LE CHOIX S'APPLIQUE TOUT DE SUITE : le réglage est rangé, puis
 * `EVENEMENT_STYLE` part, et `module-style-des-sprites.ts` réécrit les
 * sprites de la page sans la recharger.
 */
export function blocDesSprites(
  doc: Document,
  prefs: Preferences,
  depot: string,
  //  DÉPLIÉ DANS SON ONGLET : dans le panneau de confort, les dix aperçus
  //  se repliaient pour ne pas prendre la moitié de la place. Dans Mon
  //  coin, l'onglet « Sprites » n'a que ça à montrer.
  { deplie = false }: { deplie?: boolean } = {},
): { bloc: HTMLElement; choisir: (style: StyleDeSprite) => void } {
  const bloc = element(doc, "div", "wm-confort__sprites wm-confort__section");
  const titre = element(doc, "p", "wm-confort__titre", "Sprites");
  titre.id = "wm-confort-sprites-titre";
  const groupe = element(doc, "div", "wm-confort__styles");
  groupe.setAttribute("role", "radiogroup");
  groupe.setAttribute("aria-labelledby", titre.id);

  //  L'APERÇU BOUGE SI LE JOUEUR N'A PAS DEMANDÉ MOINS DE MOUVEMENT —
  //  à son système OU au panneau — la même règle que les sprites.
  const bouge = (): boolean =>
    !(doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false) &&
    !(doc.body?.classList.contains(CLASSE_DE_CONFORT.animations) ?? false);

  //  LES DIX APERÇUS SE DÉPLIENT : ils faisaient la moitié du panneau
  //  pour un réglage qu'on touche une fois. Repliée, la ligne dit le
  //  style en cours.
  const corps = element(doc, "div", "wm-confort__sprites-corps");
  corps.id = unId("wm-confort-sprites");
  corps.hidden = !deplie;
  const changer = doc.createElement("button");
  changer.type = "button";
  changer.className = "wm-confort__changer";
  changer.setAttribute("aria-controls", corps.id);
  const direLeStyle = (): void => {
    const nom = STYLES_PROPOSES.find((s) => s.style === prefs.styleDeSprite())?.nom ?? "";
    changer.textContent = `${nom}, ${corps.hidden ? "changer" : "replier"}`;
    changer.setAttribute("aria-label", `Sprites : ${changer.textContent}`);
    changer.setAttribute("aria-expanded", String(!corps.hidden));
  };
  changer.addEventListener("click", () => {
    corps.hidden = !corps.hidden;
    direLeStyle();
  });

  const choix: { style: StyleDeSprite; bouton: HTMLButtonElement }[] = [];
  const marquer = (actif: StyleDeSprite): void => {
    for (const c of choix) {
      const oui = c.style === actif;
      c.bouton.setAttribute("aria-checked", String(oui));
      c.bouton.tabIndex = oui ? 0 : -1;
      c.bouton.classList.toggle("wm-confort__style--choisi", oui);
    }
    direLeStyle();
  };
  const choisir = (style: StyleDeSprite, focus: boolean): void => {
    prefs.poserStyleDeSprite(style);
    marquer(style);
    if (focus) choix.find((c) => c.style === style)?.bouton.focus();
    doc.dispatchEvent(new CustomEvent(EVENEMENT_STYLE, { detail: style }));
  };

  for (const { style, nom, detail } of STYLES_PROPOSES) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "wm-confort__style";
    b.setAttribute("role", "radio");
    b.dataset.wmStyle = style;
    const img = doc.createElement("img");
    img.className = "wm-confort__apercu";
    //  DIX APERÇUS, DONT DES APNG DE TRENTE KILOS : ils ne se chargent
    //  qu'à l'ouverture du panneau. Fermé, le panneau est en
    //  `display: none`, et une image paresseuse n'y est pas demandée.
    img.loading = "lazy";
    img.decoding = "async";
    img.src = adresseDeLApercu(style, bouge(), depot);
    //  L'IMAGE EST DÉCORATIVE : le nom du style dit tout. Et elle montre
    //  SON style, jamais celui du joueur — la réécriture ne la touche pas.
    img.alt = "";
    img.dataset.wmSpriteFixe = "";
    b.append(
      img,
      element(doc, "span", "wm-confort__style-nom", nom),
      element(doc, "span", "wm-confort__style-detail", detail),
    );
    b.addEventListener("click", () => choisir(style, false));
    b.addEventListener("keydown", (e) => {
      const pas = pasDeFleche((e as KeyboardEvent).key);
      if (pas === 0) return;
      e.preventDefault();
      const i = choix.findIndex((c) => c.style === style);
      choisir(choix[(i + pas + choix.length) % choix.length].style, true);
    });
    choix.push({ style, bouton: b });
    groupe.appendChild(b);
  }
  marquer(prefs.styleDeSprite());
  //  Le mouvement se règle sans recharger : les aperçus suivent.
  doc.addEventListener(EVENEMENT_STYLE, () => {
    for (const { style, bouton } of choix) {
      const img = bouton.querySelector("img");
      const voulue = adresseDeLApercu(style, bouge(), depot);
      if (img !== null && img.getAttribute("src") !== voulue) img.src = voulue;
    }
  });
  //  « informe le joueur que pour certaines générations, quand un style
  //  n'a pas un Pokémon, il prend le sprite de la génération suivante »
  //  — 22 décembre. La phrase est la sienne.
  const repli = element(doc, "p", "wm-confort__repli", PHRASE_DU_REPLI);
  const ligne = element(doc, "div", "wm-confort__sprites-tete");
  //  Déplié pour de bon, le bouton « changer / replier » n'a plus rien
  //  à faire : le titre suffit.
  //  Dans son onglet, le titre « Sprites » redirait le nom de l'onglet :
  //  le groupe prend son nom autrement, pour le lecteur d'écran.
  if (deplie) {
    groupe.removeAttribute("aria-labelledby");
    groupe.setAttribute("aria-label", "Le style des sprites");
  } else ligne.append(titre, changer);
  corps.append(groupe, repli);
  if (deplie) bloc.append(corps);
  else bloc.append(ligne, corps);
  return {
    bloc,
    choisir: (style) => {
      prefs.poserStyleDeSprite(style);
      marquer(style);
    },
  };
}
