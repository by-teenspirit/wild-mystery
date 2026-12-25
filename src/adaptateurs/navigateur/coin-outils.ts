/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/coin-outils.ts
//
//  COUVERT PAR : outils/confort.mjs — le coin d'outils, ses boutons et leur état retenu.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Le bloc fixé en bas à droite : la bascule de thème, et les deux
//  flèches de défilement. Dessiné dans Figma (page Composants,
//  « Bouton de thème » et « Flèches de défilement »).
//
//  QUE DU DOM. Aucune décision ne se prend ici — quel thème s'applique,
//  ce que le bouton annonce, ce qu'on enregistre : tout vient de
//  `src/navigateur/`, où c'est testé sans navigateur.
//
//  LES ICÔNES SONT DES TRACÉS, pas des ligatures Material. Le forum
//  charge bien Material Symbols, mais un bouton qui dépend d'une police
//  distante affiche un carré vide le jour où elle ne charge pas — et ce
//  jour-là, personne ne sait plus comment revenir en thème clair.
// ════════════════════════════════════════════════════════════════════

import {
  choixApresClic,
  CLASSE_SOMBRE,
  destination,
  type Theme,
  themeApplique,
} from "../../navigateur/theme.ts";
import type { Preferences } from "../../navigateur/preferences.ts";

const SVG = "http://www.w3.org/2000/svg";

function svg(enfants: (doc: Document) => SVGElement[], doc: Document): SVGSVGElement {
  const racine = doc.createElementNS(SVG, "svg");
  racine.setAttribute("viewBox", "0 0 16 16");
  racine.setAttribute("aria-hidden", "true");
  racine.setAttribute("focusable", "false");
  for (const e of enfants(doc)) racine.appendChild(e);
  return racine;
}

export function lune(doc: Document): SVGSVGElement {
  return svg((d) => {
    const p = d.createElementNS(SVG, "path");
    //  Un disque dont on a mordu un second disque, écrit en une courbe.
    p.setAttribute("d", "M13 9.3A5.6 5.6 0 0 1 6.2 2.6a5.8 5.8 0 1 0 6.8 6.7z");
    //  AU TRAIT, comme les quatre autres icônes de la colonne : pleine,
    //  elle pesait plus lourd que ses voisines.
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", "1.7");
    p.setAttribute("stroke-linejoin", "round");
    return [p];
  }, doc);
}

/** La croix : fermer un panneau, retirer un favori. */
export const croix = (doc: Document): SVGSVGElement =>
  trait(doc, "M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6");

/** Le plus : garder une page. */
export const plus = (doc: Document): SVGSVGElement => trait(doc, "M8 3v10M3 8h10");

function trait(doc: Document, trace: string): SVGSVGElement {
  return svg((d) => {
    const p = d.createElementNS(SVG, "path");
    p.setAttribute("d", trace);
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", "1.6");
    p.setAttribute("stroke-linecap", "round");
    return [p];
  }, doc);
}

export function soleil(doc: Document): SVGSVGElement {
  return svg((d) => {
    const coeur = d.createElementNS(SVG, "circle");
    coeur.setAttribute("cx", "8");
    coeur.setAttribute("cy", "8");
    coeur.setAttribute("r", "3.1");
    coeur.setAttribute("fill", "currentColor");

    //  Huit rayons, posés par un pointillé sur un cercle : un seul nœud
    //  au lieu de huit traits à placer à la main.
    const rayons = d.createElementNS(SVG, "circle");
    rayons.setAttribute("cx", "8");
    rayons.setAttribute("cy", "8");
    rayons.setAttribute("r", "6.2");
    rayons.setAttribute("fill", "none");
    rayons.setAttribute("stroke", "currentColor");
    rayons.setAttribute("stroke-width", "1.7");
    rayons.setAttribute("stroke-linecap", "round");
    rayons.setAttribute("stroke-dasharray", "1.2 3.67");
    return [coeur, rayons];
  }, doc);
}

function chevron(versLeHaut: boolean, doc: Document): SVGSVGElement {
  return svg((d) => {
    const p = d.createElementNS(SVG, "path");
    p.setAttribute("d", versLeHaut ? "M3 10l5-5 5 5" : "M3 6l5 5 5-5");
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", "currentColor");
    p.setAttribute("stroke-width", "1.8");
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    return [p];
  }, doc);
}

function bouton(doc: Document, classe: string, libelle: string): HTMLButtonElement {
  const b = doc.createElement("button");
  b.type = "button";
  b.className = classe;
  //  LE LIBELLÉ EST UNE BULLE, au survol et au clavier (25 décembre) ;
  //  `aria-label` le dit de toute façon.
  const texte = doc.createElement("span");
  texte.className = "wm-coin__texte";
  texte.textContent = libelle;
  b.appendChild(texte);
  return b;
}

export class CoinOutils {
  readonly #doc: Document;
  readonly #prefs: Preferences;
  #boutonTheme?: HTMLButtonElement;

  constructor(doc: Document, prefs: Preferences) {
    this.#doc = doc;
    this.#prefs = prefs;
  }

  /** Vrai si la machine du joueur est réglée en sombre. */
  #systemeEstSombre(): boolean {
    return globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  }

  #themeCourant(): Theme {
    return themeApplique(this.#prefs.theme(), this.#systemeEstSombre());
  }

  /** Pose ou retire la classe sur `html` ET sur `body`. À appeler le
   *  plus tôt possible : tout retard se voit comme un éclair clair
   *  avant le thème sombre.
   *
   *  ── POURQUOI `html` D'ABORD, ET PAS SEULEMENT LE CORPS ────────────
   *
   *  « Quand je suis en mode sombre, j'ai toujours le glitch du mode
   *  clair même s'il est léger » — 18 novembre, après une première
   *  réparation le 9 novembre qui n'avait traité que la moitié du
   *  problème.
   *
   *  LA MOITIÉ RESTANTE EST UNE QUESTION DE MOMENT, pas de sélecteur.
   *  Relevé sur le forum le 18 : notre script est dans le `<head>`,
   *  en huitième position et sans `defer`. À ce moment-là
   *  `document.body` VAUT NULL — le corps n'est pas encore analysé.
   *  La pose attendait donc `DOMContentLoaded`, c'est-à-dire la fin de
   *  l'analyse de toute la page ; le navigateur, lui, peint avant.
   *
   *  `documentElement` EXISTE DÉJÀ, LUI, dès la première ligne de
   *  l'analyse. La classe y va donc tout de suite, et `jetons.css`
   *  déclare la palette sombre sur `html.wm-sombre` : la toile et le
   *  fond de page sont sombres dès le premier pixel peint.
   *
   *  LE CORPS GARDE LA SIENNE : toutes nos règles de composant passent
   *  par `body`, et elles ne vont pas changer d'ancre pour ça. */
  appliquerLeTheme(): Theme {
    const theme = this.#themeCourant();
    this.#doc.documentElement?.classList.toggle(CLASSE_SOMBRE, theme === "sombre");
    this.#doc.body?.classList.toggle(CLASSE_SOMBRE, theme === "sombre");
    return theme;
  }

  #habillerLeBouton(theme: Theme): void {
    const b = this.#boutonTheme;
    if (!b) return;
    const vers = destination(theme);
    const libelle = vers === "sombre" ? "Sombre" : "Clair";
    b.querySelector(".wm-coin__texte")!.textContent = libelle;
    b.setAttribute(
      "aria-label",
      vers === "sombre" ? "Passer en thème sombre" : "Passer en thème clair",
    );
    const ancienne = b.querySelector("svg");
    const icone = vers === "sombre" ? lune(this.#doc) : soleil(this.#doc);
    if (ancienne) b.replaceChild(icone, ancienne);
    else b.insertBefore(icone, b.firstChild);
  }

  /** Construit le bloc et l'accroche au document. */
  poser(): HTMLElement {
    const coin = this.#doc.createElement("aside");
    coin.className = "wm-coin";
    //  Un bloc d'outils, pas du contenu : il ne doit pas s'intercaler
    //  dans la lecture d'un lecteur d'écran qui parcourt la page.
    coin.setAttribute("aria-label", "Réglages d'affichage et navigation");

    this.#boutonTheme = bouton(this.#doc, "wm-coin__bouton wm-coin__theme", "");
    this.#boutonTheme.addEventListener("click", () => {
      const choix = choixApresClic(this.#prefs.theme(), this.#systemeEstSombre());
      this.#prefs.poserTheme(choix);
      this.#habillerLeBouton(this.appliquerLeTheme());
    });
    this.#habillerLeBouton(this.#themeCourant());
    coin.appendChild(this.#boutonTheme);

    const fleches = this.#doc.createElement("div");
    fleches.className = "wm-coin__fleches";
    for (
      const [versLeHaut, libelle] of [[true, "Haut de page"], [false, "Bas de page"]] as const
    ) {
      const b = bouton(this.#doc, "wm-coin__bouton", libelle);
      b.insertBefore(chevron(versLeHaut, this.#doc), b.firstChild);
      b.setAttribute("aria-label", versLeHaut ? "Remonter en haut" : "Descendre en bas");
      b.addEventListener("click", () => {
        //  `scrollTo` et pas une ancre : une ancre écrit dans l'adresse
        //  et pollue l'historique à chaque clic.
        globalThis.scrollTo({
          top: versLeHaut ? 0 : this.#doc.documentElement.scrollHeight,
          behavior: this.#mouvementRefuse() ? "auto" : "smooth",
        });
      });
      fleches.appendChild(b);
    }
    coin.appendChild(fleches);

    this.#doc.body.appendChild(coin);
    return coin;
  }

  #mouvementRefuse(): boolean {
    return globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  }
}
