/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-confort.ts
//
//  COUVERT PAR : outils/confort.mjs — le panneau de confort et ce qu'il retient dans `localStorage`.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Deux choses sans maquette, faites au plus simple : les trois
//  interrupteurs d'accessibilité, et l'encart de notifications.
//
//  ── L'ACCESSIBILITÉ S'AJOUTE AU COIN D'OUTILS ───────────────────────
//
//  Elle ne prend PAS un second bloc flottant. Il y en a déjà un en bas à
//  droite, avec le thème et les flèches ; deux coins d'outils sur un même
//  écran, c'est un de trop, et le joueur chercherait le réglage dans
//  celui qui ne l'a pas.
//
//  Les trois réglages **s'ajoutent** aux préférences du système, ils ne
//  les remplacent pas : `prefers-reduced-motion` continue de valoir. Ils
//  servent à qui n'a pas la main sur son navigateur — un poste partagé,
//  un ordinateur de travail.
//
//  ── L'ENCART NE S'AFFICHE QUE S'IL A QUELQUE CHOSE À DIRE ───────────
//
//  Il ne lit **que ce que le forum écrit déjà** : le compteur de messages
//  privés, là où Forumactif le pose. Aucun nombre n'est deviné, aucun
//  appel réseau n'est fait.
//
//  Et si ce compteur est à zéro, **rien ne flotte**. « 0 message non lu »
//  n'est pas une notification, et un bloc permanent qui n'apprend rien
//  coûte un coin d'écran à tout le monde, tous les jours.
//
//  ── IL FAUT LE LIRE AVANT DE RÉÉCRIRE LA BARRE ──────────────────────
//
//  Le compteur vit dans le lien « Messagerie » de la barre, et
//  `module-navigation` réécrit cette barre. D'où `compterLesMessages`,
//  appelée AVANT — c'est une dépendance d'ordre, et c'est écrit ici
//  parce qu'elle ne se voit pas dans les types.
// ════════════════════════════════════════════════════════════════════

import {
  basculerConfort,
  CLASSE_DE_CONFORT,
  type Compteur,
  type Confort,
  CONFORTS,
  DETAIL_DE_CONFORT,
  type Encart,
  encartDepuis,
  GROUPES_DE_CONFORTS,
  LIBELLE_DE_CONFORT,
  nomDeTaille,
  phraseDeCompteur,
  type Taille,
  TAILLE_PAR_DEFAUT,
  TAILLES,
} from "../../navigateur/confort.ts";
import { poserLaTailleDuTexte } from "./module-taille-du-texte.ts";
import type { Preferences } from "../../navigateur/preferences.ts";
import { croix } from "./coin-outils.ts";
import { adresseDuScript, racineDesDonnees } from "./catalogue.ts";
import { EVENEMENT_STYLE } from "./module-style-des-sprites.ts";

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

// ── les trois interrupteurs ─────────────────────────────────────────

const SVG = "http://www.w3.org/2000/svg";

/** Le pictogramme universel d'accessibilité, en tracé.
 *
 *  PAS UNE LIGATURE MATERIAL, pour la raison écrite dans
 *  `coin-outils.ts` : un bouton qui dépend d'une police distante
 *  affiche un carré vide le jour où elle ne charge pas — et ce bouton-là
 *  est précisément celui dont a besoin la personne qui n'y voit pas
 *  bien. */
function pictoAccessibilite(doc: Document): SVGSVGElement {
  const racine = doc.createElementNS(SVG, "svg");
  racine.setAttribute("viewBox", "0 0 16 16");
  racine.setAttribute("aria-hidden", "true");
  racine.setAttribute("focusable", "false");

  const tete = doc.createElementNS(SVG, "circle");
  tete.setAttribute("cx", "8");
  tete.setAttribute("cy", "2.6");
  tete.setAttribute("r", "1.6");
  tete.setAttribute("fill", "currentColor");

  //  Les bras en croix puis les deux jambes, d'un seul tracé : c'est la
  //  silhouette qu'on reconnaît sans la lire.
  const corps = doc.createElementNS(SVG, "path");
  corps.setAttribute("d", "M2.6 6h10.8M8 6v4m0 0-2.2 5m2.2-5 2.2 5");
  corps.setAttribute("fill", "none");
  corps.setAttribute("stroke", "currentColor");
  corps.setAttribute("stroke-width", "1.7");
  corps.setAttribute("stroke-linecap", "round");
  corps.setAttribute("stroke-linejoin", "round");

  racine.append(tete, corps);
  return racine;
}

/** Pose les classes de confort sur `body`.
 *
 *  Appelée au chargement ET à chaque bascule : c'est le seul endroit qui
 *  décide de l'apparence, donc les deux ne peuvent pas diverger. */
export function appliquerLesConforts(doc: Document, actifs: readonly Confort[]): void {
  for (const c of CONFORTS) {
    doc.body?.classList.toggle(CLASSE_DE_CONFORT[c], actifs.includes(c));
  }
}

/** Les classes ET la taille : tout ce que le joueur a réglé, sur un
 *  document. Sert à la page, et à la chatbox, qui en est un autre. */
function appliquerTout(doc: Document, prefs: Preferences): void {
  appliquerLesConforts(doc, prefs.conforts());
  poserLaTailleDuTexte(doc, prefs.taille());
}

let identifiants = 0;
const unId = (racine: string): string => `${racine}-${++identifiants}`;

/**
 * Ajoute au coin d'outils UN BOUTON qui ouvre les réglages.
 *
 * Rend le panneau posé, ou `null` si le coin n'existe pas : il est posé
 * par `CoinOutils`, et sans lui il n'y a nulle part où le mettre. On
 * n'en crée pas un second.
 *
 * ── POURQUOI UN BOUTON ET PAS LES RÉGLAGES DÉPLIÉS ─────────────────
 *
 * Les interrupteurs étaient dépliés en permanence, dans un bloc de
 * 208 px accroché à un coin de 92 px : il **dépassait** du coin, et il
 * occupait un tiers de la hauteur d'un écran de téléphone pour des
 * réglages qu'on touche une fois. C'est aussi la forme de tous les
 * widgets d'accessibilité qu'on croise ailleurs — un pictogramme, et un
 * panneau qui s'ouvre.
 *
 * ── CE QUI EN FAIT UN VRAI PANNEAU, PAS UNE DIV QU'ON MONTRE ───────
 *
 *   · le bouton porte `aria-expanded`, qui dit l'état à voix haute ;
 *   · Échap referme et **rend le focus au bouton** ;
 *   · un clic à côté referme aussi ;
 *   · le panneau est `hidden` quand il est fermé ;
 *   · chaque interrupteur porte `aria-pressed`, et sa ligne
 *     d'explication lui est liée par `aria-describedby` : un lecteur
 *     d'écran la lit après le libellé ;
 *   · la taille et les sprites sont des groupes radio : les flèches
 *     changent de choix, un seul arrêt de tabulation par groupe ;
 *   · « Tout remettre par défaut » s'annonce dans une région polie,
 *     puisque rien d'autre ne change sous le doigt.
 */
export function poserLAccessibilite(
  doc: Document,
  prefs: Preferences,
): HTMLElement | null {
  //  Les réglages valent AVANT le panneau, et même sans lui : une annexe
  //  sans barre, une page de test. Les poser ici, puis seulement
  //  chercher où mettre le bouton.
  appliquerTout(doc, prefs);
  poserLeConfortDansLaChatbox(doc, prefs);

  //  ── DEUX HÔTES POSSIBLES, ET UN SEUL À LA FOIS ────────────────────
  //
  //  Le coin d'outils sur le forum ; la barre de retour sur une annexe
  //  (servie par le système de pages HTML de Forumactif, sans
  //  `overall_header`, donc sans coin — mesuré le 8 novembre).
  const coin = doc.querySelector(".wm-coin") ?? doc.querySelector(".wm-retour");
  if (coin === null) return null;
  const dansLaBarre = coin.classList.contains("wm-retour");

  const ancre = element(doc, "div", "wm-confort");

  const bouton = doc.createElement("button");
  bouton.type = "button";
  bouton.className = dansLaBarre
    ? "wm-retour__lien wm-confort__bouton wm-confort__bouton--barre"
    : "wm-coin__bouton wm-confort__bouton";
  bouton.setAttribute("aria-expanded", "false");
  bouton.setAttribute("aria-controls", "wm-confort-panneau");
  bouton.appendChild(pictoAccessibilite(doc));
  bouton.appendChild(
    element(doc, "span", dansLaBarre ? "wm-confort__mot" : "wm-coin__texte", "Confort"),
  );
  bouton.setAttribute("aria-label", "Confort de lecture");

  const panneau = element(doc, "div", "wm-confort__panneau");
  panneau.id = "wm-confort-panneau";
  panneau.hidden = true;
  panneau.setAttribute("role", "group");
  const titre = element(
    doc,
    "p",
    "wm-confort__titre wm-confort__titre--panneau",
    "Confort de lecture",
  );
  titre.id = unId("wm-confort-titre");
  panneau.setAttribute("aria-labelledby", titre.id);
  const tete = element(doc, "div", "wm-confort__tete");
  const fermer = doc.createElement("button");
  fermer.type = "button";
  fermer.className = "wm-confort__fermer";
  fermer.setAttribute("aria-label", "Fermer le confort de lecture");
  fermer.appendChild(croix(doc));
  fermer.addEventListener("click", () => {
    montrer(false);
    bouton.focus();
  });
  tete.append(titre, fermer);
  panneau.appendChild(tete);

  //  L'annonce de « tout remettre par défaut ». Vide le reste du temps.
  const annonce = element(doc, "p", "wm-confort__annonce");
  annonce.setAttribute("role", "status");
  annonce.setAttribute("aria-live", "polite");

  // ── la taille du texte ──────────────────────────────────────────
  const blocTaille = element(doc, "div", "wm-confort__section");
  const titreTaille = element(doc, "p", "wm-confort__titre", "Taille du texte");
  titreTaille.id = unId("wm-confort-taille");
  const paliers = element(doc, "div", "wm-confort__paliers");
  paliers.setAttribute("role", "radiogroup");
  paliers.setAttribute("aria-labelledby", titreTaille.id);
  const boutonsTaille = new Map<Taille, HTMLButtonElement>();
  const marquerTaille = (t: Taille): void => {
    for (const [v, b] of boutonsTaille) {
      b.setAttribute("aria-checked", String(v === t));
      b.tabIndex = v === t ? 0 : -1;
      b.classList.toggle("wm-confort__palier--choisi", v === t);
    }
  };
  const choisirTaille = (t: Taille, focus: boolean): void => {
    prefs.poserTaille(t);
    marquerTaille(t);
    poserLaTailleDuTexte(doc, t);
    poserLeConfortDansLaChatbox(doc, prefs);
    if (focus) boutonsTaille.get(t)?.focus();
  };
  for (const t of TAILLES) {
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "wm-confort__palier";
    b.setAttribute("role", "radio");
    //  Le « A » grandit d'un palier à l'autre : la taille se voit avant
    //  de se lire. Il est décoratif, le pourcentage est le nom.
    const a = element(doc, "span", "wm-confort__palier-a", "A");
    a.setAttribute("aria-hidden", "true");
    a.dataset.wmTailleFixe = "";
    a.style.fontSize = `${Math.round(12 * t)}px`;
    b.append(a, element(doc, "span", "wm-confort__palier-nom", nomDeTaille(t)));
    b.addEventListener("click", () => choisirTaille(t, false));
    b.addEventListener("keydown", (e) => {
      const pas = pasDeFleche((e as KeyboardEvent).key);
      if (pas === 0) return;
      e.preventDefault();
      const i = TAILLES.indexOf(t);
      choisirTaille(TAILLES[(i + pas + TAILLES.length) % TAILLES.length], true);
    });
    boutonsTaille.set(t, b);
    paliers.appendChild(b);
  }
  blocTaille.append(titreTaille, paliers);
  panneau.appendChild(blocTaille);

  // ── les interrupteurs, par groupe ───────────────────────────────
  const boutons = new Map<Confort, HTMLButtonElement>();
  const rafraichir = (actifs: readonly Confort[]): void => {
    appliquerLesConforts(doc, actifs);
    for (const [c, b] of boutons) {
      const coche = actifs.includes(c);
      b.setAttribute("aria-pressed", String(coche));
      b.classList.toggle("wm-confort__choix--coche", coche);
    }
  };

  for (const groupe of GROUPES_DE_CONFORTS) {
    const section = element(doc, "div", "wm-confort__section");
    const t = element(doc, "p", "wm-confort__titre wm-confort__choix-titre", groupe.titre);
    t.id = unId("wm-confort-groupe");
    const liste = element(doc, "div", "wm-confort__choix-liste");
    liste.setAttribute("role", "group");
    liste.setAttribute("aria-labelledby", t.id);
    for (const c of groupe.conforts) {
      const b = doc.createElement("button");
      b.type = "button";
      b.className = "wm-confort__choix";
      b.dataset.wmConfort = c;
      const coche = element(doc, "span", "wm-confort__coche");
      coche.setAttribute("aria-hidden", "true");
      const textes = element(doc, "span", "wm-confort__textes");
      //  Le libellé EST le texte du bouton, pas seulement un `title` :
      //  une infobulle ne se lit ni au doigt ni au clavier.
      const detail = element(doc, "span", "wm-confort__detail", DETAIL_DE_CONFORT[c]);
      detail.id = unId("wm-confort-detail");
      textes.append(element(doc, "span", "wm-confort__libelle", LIBELLE_DE_CONFORT[c]), detail);
      //  Le détail est DANS le bouton (on le voit), et lié par
      //  `aria-describedby` : le nom reste le libellé seul, court.
      b.setAttribute("aria-describedby", detail.id);
      b.setAttribute("aria-label", LIBELLE_DE_CONFORT[c]);
      b.append(coche, textes);
      b.addEventListener("click", () => {
        const suivant = basculerConfort(prefs.conforts(), c);
        prefs.poserConforts(suivant);
        rafraichir(suivant);
        //  LA TAILLE SE REMESURE : l'interligne qu'elle garde en
        //  proportion a été lu sous les réglages d'avant — « Aérer »
        //  décoché le laisserait aéré.
        poserLaTailleDuTexte(doc, prefs.taille());
        poserLeConfortDansLaChatbox(doc, prefs);
        //  Le mouvement change aussi les sprites (figés ou animés) et
        //  les aperçus du panneau.
        if (c === "animations") doc.dispatchEvent(new CustomEvent(EVENEMENT_STYLE));
      });
      boutons.set(c, b);
      liste.appendChild(b);
    }
    section.append(t, liste);
    panneau.appendChild(section);
  }

  //  ── LE STYLE DES SPRITES est parti dans « Mon coin » (26 décembre) :
  //  « comme c'est un choix personnel, pas trop lié à l'accessibilité ».
  //  Voir `choix-des-sprites.ts`.

  // ── tout remettre par défaut ────────────────────────────────────
  const remettre = doc.createElement("button");
  remettre.type = "button";
  remettre.className = "wm-confort__remettre";
  remettre.textContent = "Tout remettre par défaut";
  remettre.addEventListener("click", () => {
    prefs.poserConforts([]);
    rafraichir([]);
    choisirTaille(TAILLE_PAR_DEFAUT, false);
    doc.dispatchEvent(new CustomEvent(EVENEMENT_STYLE));
    poserLeConfortDansLaChatbox(doc, prefs);
    //  Vidée puis remplie : une région qui reçoit deux fois le même
    //  texte ne le relit pas.
    annonce.textContent = "";
    doc.defaultView?.setTimeout(() => (annonce.textContent = "Réglages remis par défaut."), 50);
  });
  panneau.append(remettre, annonce);

  const montrer = (ouvert: boolean): void => {
    panneau.hidden = !ouvert;
    bouton.setAttribute("aria-expanded", String(ouvert));
    ancre.classList.toggle("wm-confort--ouvert", ouvert);
    if (!ouvert) annonce.textContent = "";
  };

  bouton.addEventListener("click", (e) => {
    //  Sans ça, le clic qui OUVRE remonte jusqu'au document et referme
    //  aussitôt. C'est le piège classique du clic-à-côté.
    e.stopPropagation();
    montrer(panneau.hidden === true);
  });
  panneau.addEventListener("click", (e) => e.stopPropagation());
  doc.addEventListener("click", () => montrer(false));
  doc.addEventListener("keydown", (e) => {
    if ((e as KeyboardEvent).key !== "Escape" || panneau.hidden === true) return;
    montrer(false);
    //  LE FOCUS REVIENT AU BOUTON. Sans ça, il reste dans un panneau
    //  devenu `hidden`, et la tabulation suivante repart du haut.
    bouton.focus();
  });

  ancre.append(bouton, panneau);
  //  AVANT LES FLÈCHES, dans la colonne d'outils : les panneaux d'un
  //  côté, le défilement de l'autre. Dans une barre d'annexe, à la fin.
  coin.insertBefore(ancre, coin.querySelector(":scope > .wm-coin__fleches"));
  rafraichir(prefs.conforts());
  marquerTaille(prefs.taille());
  //  Le panneau vient d'arriver dans une page peut-être déjà agrandie :
  //  il suit, comme tout ce qui arrive après.
  return panneau;
}

/** Les flèches d'un groupe radio : droite et bas avancent. */
function pasDeFleche(k: string): number {
  return k === "ArrowRight" || k === "ArrowDown"
    ? 1
    : k === "ArrowLeft" || k === "ArrowUp"
    ? -1
    : 0;
}

// ── la chatbox ──────────────────────────────────────────────────────

/**
 * Le confort suit le joueur jusque dans la chatbox.
 *
 * La chatbox est un `<object>` qui charge `/chatbox/`, un DOCUMENT À
 * PART (relevé le 8 octobre) : ni notre feuille, ni nos scripts, ni
 * l'identifiant `modernbb` dont toutes nos règles dépendent. Relevé le
 * 22 décembre : aucun des réglages ne l'atteignait. Mais il est servi
 * par le forum lui-même, donc lisible depuis la page.
 *
 * On y pose donc les mêmes classes, la même taille, et une feuille
 * courte écrite ici — COSMÉTIQUE SEULEMENT : Forumactif place les
 * panneaux de la chatbox en pixels depuis son propre script, et la
 * feuille ne touche à aucune position.
 *
 * Forumactif refait l'intérieur quand on rejoint le chat sans toujours
 * recharger l'objet : on repasse au `load`, puis toutes les trois
 * secondes pendant trente secondes. Chaque passage est idempotent.
 */
export function poserLeConfortDansLaChatbox(doc: Document, prefs: Preferences): void {
  const objet = doc.querySelector<HTMLObjectElement | HTMLIFrameElement>(
    'object[data*="/chatbox"], iframe[src*="/chatbox"]',
  );
  if (objet === null) return;
  const depot = racineDesDonnees(adresseDuScript(doc))?.replace(/data\/$/, "") ?? null;
  const habiller = (): void => {
    let cd: Document | null = null;
    try {
      cd = objet.contentDocument;
    } catch {
      return; //  une autre origine : on n'y touche pas
    }
    if (cd === null || cd.body === null) return;
    if (cd.getElementById("wm-confort-chatbox") === null) {
      const feuille = cd.createElement("style");
      feuille.id = "wm-confort-chatbox";
      feuille.textContent = feuilleDeLaChatbox(depot);
      cd.head?.appendChild(feuille);
    }
    appliquerTout(cd, prefs);
    //  LE THÈME SOMBRE SUIT AUSSI (29 décembre) : « la chatbox est en
    //  blanc ». La bascule pose la classe sur le corps du forum ; celui
    //  de la chatbox est un autre. On recopie l'état de la page, et les
    //  jetons sombres, déclarés dans la feuille qu'elle charge déjà, font
    //  le reste.
    const sombre = doc.documentElement.classList.contains("wm-sombre") ||
      (doc.body?.classList.contains("wm-sombre") ?? false);
    cd.documentElement.classList.toggle("wm-sombre", sombre);
    cd.body.classList.toggle("wm-sombre", sombre);
  };
  habiller();
  if (objet.dataset.wmConfort === "1") return;
  objet.dataset.wmConfort = "1";
  objet.addEventListener("load", habiller);
  //  ET QUAND ON BASCULE LE THÈME, sans recharger la page.
  const vue = doc.defaultView;
  if (vue !== null) {
    const veille = new vue.MutationObserver(habiller);
    veille.observe(doc.documentElement, { attributes: true, attributeFilter: ["class"] });
    if (doc.body !== null) {
      veille.observe(doc.body, { attributes: true, attributeFilter: ["class"] });
    }
  }
  //  Dix passages, à trois secondes : un minuteur qui se rappelle lui-
  //  même plutôt qu'un intervalle qu'il faudrait savoir arrêter.
  const fen = doc.defaultView;
  const encore = (reste: number): void => {
    if (reste <= 0 || fen === null) return;
    fen.setTimeout(() => {
      habiller();
      encore(reste - 1);
    }, 3000);
  };
  encore(10);
}

/** Les règles de confort de la chatbox. Pas de `#modernbb` là-bas :
 *  les sélecteurs partent de `body.chatbox`. */
export function feuilleDeLaChatbox(depot: string | null): string {
  const C = CLASSE_DE_CONFORT;
  const police = depot === null ? "" : `
@font-face{font-family:"OpenDyslexic";font-weight:400;font-display:swap;src:url("${depot}assets/polices/opendyslexic-regular.woff2") format("woff2")}
@font-face{font-family:"OpenDyslexic";font-weight:700;font-display:swap;src:url("${depot}assets/polices/opendyslexic-bold.woff2") format("woff2")}`;
  const icones =
    ':not([class^="ion-"]):not([class*=" ion-"]):not(.material-symbols-outlined):not(.fa)';
  return `${police}
body.${C.espacement} *${icones}{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.6!important}
body.${C.dyslexie} *${icones}{font-family:"OpenDyslexic","Nunito Sans",system-ui,sans-serif!important}
body.${C.gauche} :is([style*="justify"],[align="justify"]){text-align:start!important;text-align-last:auto!important}
body.${C.contraste}{--wm-texte-doux:var(--wm-texte-corps);--wm-texte-pale:var(--wm-texte-corps)}
@media (max-width:560px){
body.chatbox #chatbox_members{display:none!important}
body.chatbox #chatbox{left:0!important;margin-left:0!important;width:100%!important;box-sizing:border-box;border-left:0!important}
body.chatbox #chatbox p{padding:8px 12px!important}
body.chatbox #cb_connect_option{padding-top:4px}
body.chatbox .cb_connect_avatar{width:56px!important;height:56px!important}
body.chatbox .cb_connect_button span{display:inline-flex;min-height:44px;box-sizing:border-box;align-items:center;padding:0 20px;border:0;border-radius:8px;background:var(--wm-accent-primaire,#275e7a);color:var(--wm-texte-inverse,#fffbf7)}
body.chatbox #message{font-size:16px!important}
}
body.${C.contraste} :is(.date-and-time,.chatbox-date,.msg){opacity:1!important}
body.chatbox.wm-sombre{color-scheme:dark}
body.chatbox.wm-sombre #chatbox_header{background:var(--wm-fond-terre,#f8eae1)!important;color:var(--wm-texte-corps,#4e3b30)!important}
body.chatbox.wm-sombre #chatbox_header :is(a,i,span,strong),body.chatbox.wm-sombre :is(.chatbox-options,.chatbox-options a,.title_channel_selected){color:var(--wm-texte-corps,#4e3b30)!important}
body.chatbox.wm-sombre :is(#chatbox_members,#chatbox_members *,#chatbox .msg,#chatbox strong,#message){color:var(--wm-texte-corps,#4e3b30)!important}
body.chatbox.wm-sombre :is(#message,#divsmilies,#divgifs,#divcolor,#fa_gif_picker,#chatbox_footer){background-color:var(--wm-fond-douce,#f3e1d2)!important}
body.chatbox.wm-sombre :is(.date-and-time,.chatbox-date){color:var(--wm-texte-doux,#6e5749)!important}
body.${C.liens} a{text-decoration:underline!important}
body.${C.focus} :focus-visible{outline:3px solid currentcolor!important;outline-offset:2px!important}
body.${C.animations} *,body.${C.animations} *::before,body.${C.animations} *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
`;
}

// ── l'encart de notifications ───────────────────────────────────────

/**
 * Le nombre de messages privés non lus, lu dans la page.
 *
 * **À appeler AVANT que la barre soit réécrite** : Forumactif pose ce
 * compteur dans le lien « Messagerie », et `module-navigation` remplace
 * le contenu de cette barre.
 *
 * Rend `0` quand il n'y a rien à lire — jamais une estimation.
 */
export function compterLesMessages(doc: Document): number {
  for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href*="/privmsg"]')) {
    const texte = a.textContent?.replace(/\s+/g, " ").trim() ?? "";
    //  Forumactif écrit « Messagerie 3 » ou « Messages (3) » selon le
    //  template. On prend le dernier nombre de la ligne, et seulement
    //  s'il y en a un : un lien sans compteur n'est pas un compteur à
    //  zéro, c'est l'absence d'information.
    const trouve = /(\d{1,4})\s*\)?\s*$/.exec(texte);
    if (trouve !== null) return Number(trouve[1]);
  }
  return 0;
}

function ligneDeCompteur(doc: Document, c: Compteur): HTMLElement {
  const li = element(doc, "li", "wm-notifs__ligne");
  const a = doc.createElement("a");
  a.className = "wm-notifs__lien";
  a.href = c.adresse;
  a.appendChild(element(doc, "span", "wm-notifs__nombre", String(c.nombre)));
  //  Le nombre est écrit deux fois : une fois en gros pour l'œil, une
  //  fois dans la phrase pour qui écoute. `aria-hidden` sur la pastille
  //  évite de l'entendre bégayer.
  a.firstElementChild?.setAttribute("aria-hidden", "true");
  a.appendChild(element(doc, "span", "wm-notifs__phrase", phraseDeCompteur(c)));
  li.appendChild(a);
  return li;
}

export type DependancesDesNotifs = {
  readonly doc: Document;
  /** Le nombre de messages non lus, relevé AVANT la réécriture de la barre. */
  readonly messages: number;
};

/**
 * Pose l'encart flottant, et rend `true` s'il a été posé.
 *
 * Il n'est pas posé quand il n'y a rien à annoncer, et c'est le
 * comportement voulu.
 */
export function poserLesNotifications(
  { doc, messages }: DependancesDesNotifs,
): boolean {
  const encart: Encart = encartDepuis(
    [{
      titre: "message non lu",
      pluriel: "messages non lus",
      nombre: messages,
      //  `?folder=inbox` : `/privmsg` tout nu répond « Le dossier
      //  n'existe pas ». Relevé le 13 novembre, connectée sur le
      //  forum — la page attend son dossier et n'en suppose aucun.
      adresse: "/privmsg?folder=inbox",
    }],
    [
      { titre: "Nouveaux messages", adresse: "/search?search_id=newposts" },
      { titre: "Sujets sans réponse", adresse: "/search?search_id=unanswered" },
    ],
  );
  if (encart.compteurs.length === 0) return false;

  const bloc = element(doc, "aside", "wm-notifs");
  bloc.setAttribute("aria-label", "Ce qui t'attend");

  const liste = element(doc, "ul", "wm-notifs__liste");
  for (const c of encart.compteurs) liste.appendChild(ligneDeCompteur(doc, c));
  bloc.appendChild(liste);

  if (encart.raccourcis.length > 0) {
    const pied = element(doc, "p", "wm-notifs__raccourcis");
    for (const r of encart.raccourcis) {
      const a = doc.createElement("a");
      a.className = "wm-notifs__raccourci";
      a.href = r.adresse;
      a.textContent = r.titre;
      pied.appendChild(a);
    }
    bloc.appendChild(pied);
  }

  //  Il se ferme. Un encart qu'on ne peut pas écarter est une bannière.
  const fermer = doc.createElement("button");
  fermer.type = "button";
  fermer.className = "wm-notifs__fermer";
  fermer.setAttribute("aria-label", "Masquer");
  fermer.textContent = "✕";
  fermer.addEventListener("click", () => bloc.remove());
  bloc.appendChild(fermer);

  doc.body?.appendChild(bloc);
  return true;
}
