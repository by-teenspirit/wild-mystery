/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-taille-du-texte.ts
//
//  COUVERT PAR : outils/confort.mjs — la taille du texte, mesurée sur
//  le vrai paquet, élément par élément.
//
//  ── POURQUOI UN SCRIPT, ET PAS LES JETONS ───────────────────────────
//
//  L'ancien « grossir le texte » redéfinissait les jetons de taille.
//  Relevé sur le forum le 22 décembre, élément par élément : 42 % du
//  texte du profil grossissait, 44 % de la messagerie, et ni les
//  infobulles, ni la carte de dresseur, ni les titres d'annonce, ni les
//  liens de ModernBB. Tous écrivent leur taille en pixels, et une
//  feuille de style ne sait pas multiplier un pixel qu'elle ne connaît
//  pas.
//
//  Ce module le sait : il lit la taille CALCULÉE de chaque élément,
//  puis la pose multipliée, en ligne. Tout le texte de la page grossit
//  du même facteur, quelle que soit la feuille qui l'a dessiné.
//
//  ── TROIS PRÉCAUTIONS ───────────────────────────────────────────────
//
//  · ON LIT TOUT, PUIS ON ÉCRIT TOUT. Un enfant en `em` hérite de son
//    parent : lire après avoir agrandi le parent donnerait une base
//    déjà agrandie, et le texte grossirait deux fois.
//  · CE QUI ARRIVE APRÈS (une infobulle, un message de la chatbox) est
//    mesuré en rendant d'abord à ses ancêtres leur taille d'origine, le
//    temps de la lecture. Même raison.
//  · RIEN N'EST PERDU. La taille et l'interligne écrits en ligne par
//    quelqu'un d'autre (un `[size=]` dans un message) sont gardés, et
//    rendus tels quels au retour à 100 %.
//
//  CE QUI NE GROSSIT PAS : les images (un sprite n'est jamais agrandi,
//  voir `sprite-net.ts`), les icônes dessinées par une police — elles
//  ont leur case —, les étiquettes du coin d'outils, et ce qui porte
//  `data-wm-taille-fixe`.
//
//  L'INTERLIGNE suit en proportion : un interligne écrit en pixels
//  ferait se chevaucher les lignes d'un texte agrandi. Il est posé SANS
//  priorité, pour que « Aérer le texte », qui en a une, gagne.
// ════════════════════════════════════════════════════════════════════

import { type Taille, tailleAgrandie } from "../../navigateur/confort.ts";

/** Ce qui ne grossit pas. */
export const HORS_TAILLE = [
  "script",
  "style",
  "noscript",
  "template",
  "svg",
  "svg *",
  "img",
  "picture",
  "video",
  "audio",
  "canvas",
  "iframe",
  "object",
  "br",
  "hr",
  "wbr",
  ".material-symbols-outlined",
  ".material-icons",
  "[class^='ion-']",
  "[class*=' ion-']",
  ".fa",
  "[class^='fa-']",
  "[class*=' fa-']",
].join(",");

/**
 * Ce qui garde SA taille. Pas exclu : exclu, un texte hérite de son
 * parent agrandi. Il est donc mesuré et réécrit à ×1, ce qui le fige.
 *
 *  · LES ÉTIQUETTES DU COIN D'OUTILS. Le coin est une colonne de 100 px
 *    sur le bord de l'écran ; à 130 %, « CONFORT » en sortait (capture
 *    du 22 décembre). Chaque bouton y a son icône, et le panneau qu'il
 *    ouvre, lui, grossit.
 *  · ce qui porte `data-wm-taille-fixe` (le « A » des paliers, qui
 *    montre une taille et ne doit pas en changer).
 */
export const TAILLE_FIGEE = ".wm-coin__texte,[data-wm-taille-fixe],[data-wm-taille-fixe] *";

type Origine = { taille: string; tailleP: string; interligne: string; interligneP: string };
type Base = { taille: number; ratio: number | null };

export type TailleDuTexte = {
  changer(t: Taille): void;
  /** Le facteur en cours. */
  readonly taille: () => Taille;
};

const poses = new WeakMap<Document, TailleDuTexte>();

/** Pose le réglage sur un document, ou rend celui qui y est déjà. */
export function poserLaTailleDuTexte(doc: Document, depart: Taille): TailleDuTexte {
  const deja = poses.get(doc);
  if (deja !== undefined) {
    deja.changer(depart);
    return deja;
  }
  const fen = doc.defaultView;
  let courante: Taille = 1;
  /** Les éléments qu'on a touchés, et ce qu'ils avaient en ligne avant. */
  const touches = new Map<HTMLElement, Origine>();

  const eligible = (e: Element): e is HTMLElement =>
    fen !== null && e instanceof fen.HTMLElement && !e.matches(HORS_TAILLE);

  const rendre = (e: HTMLElement): void => {
    const o = touches.get(e);
    if (o === undefined) return;
    e.style.removeProperty("font-size");
    e.style.removeProperty("line-height");
    if (o.taille !== "") e.style.setProperty("font-size", o.taille, o.tailleP);
    if (o.interligne !== "") e.style.setProperty("line-height", o.interligne, o.interligneP);
  };

  const lire = (e: HTMLElement): Base | null => {
    const s = fen?.getComputedStyle(e);
    if (s === undefined) return null;
    const taille = parseFloat(s.fontSize);
    if (!(taille > 0)) return null;
    const lh = parseFloat(s.lineHeight);
    return {
      taille,
      ratio: Number.isFinite(lh) && lh > 0 ? Math.round((lh / taille) * 1000) / 1000 : null,
    };
  };

  const ecrire = (e: HTMLElement, b: Base, t: Taille): void => {
    if (!touches.has(e)) {
      touches.set(e, {
        taille: e.style.getPropertyValue("font-size"),
        tailleP: e.style.getPropertyPriority("font-size"),
        interligne: e.style.getPropertyValue("line-height"),
        interligneP: e.style.getPropertyPriority("line-height"),
      });
    }
    const facteur = e.matches(TAILLE_FIGEE) ? 1 : t;
    e.style.setProperty("font-size", `${tailleAgrandie(b.taille, facteur)}px`, "important");
    if (b.ratio !== null) e.style.setProperty("line-height", String(b.ratio));
  };

  /**
   * LES TRANSITIONS SONT COUPÉES LE TEMPS DE LA MESURE.
   *
   * Relevé le 22 décembre dans la chatbox : de 150 % à 130 %, un
   * message passait à 23,4 px au lieu de 15,6. Ce n'était pas un double
   * comptage : la page avait une transition sur la taille (là, celle de
   * « Réduire les animations », 0,01 ms), et lire une taille qu'on vient
   * de rendre rend la valeur du DÉBUT de la transition — l'ancienne.
   *
   * Donc : aucune transition pendant qu'on rend, lit et écrit ; puis un
   * recalcul forcé AVANT de les rendre, sinon le navigateur verrait le
   * changement de taille au moment où elles reviennent et l'animerait.
   */
  const sansTransition = (travail: () => void): void => {
    const gel = doc.createElement("style");
    gel.textContent = "*,*::before,*::after{transition:none!important}";
    (doc.head ?? doc.documentElement).appendChild(gel);
    try {
      travail();
    } finally {
      if (doc.body !== null) void fen?.getComputedStyle(doc.body).fontSize;
      for (const e of touches.keys()) void fen?.getComputedStyle(e).fontSize;
      gel.remove();
    }
  };

  const tous = (): HTMLElement[] => {
    const liste: HTMLElement[] = [];
    if (doc.body !== null && eligible(doc.body)) liste.push(doc.body);
    for (const e of doc.body?.querySelectorAll("*") ?? []) if (eligible(e)) liste.push(e);
    return liste;
  };

  const changer = (t: Taille): void =>
    sansTransition(() => {
      for (const e of touches.keys()) rendre(e);
      touches.clear();
      courante = t;
      if (t === 1) return;
      const liste = tous();
      const bases = liste.map(lire); //  tout lire…
      liste.forEach((e, i) => { //      …puis tout écrire
        const b = bases[i];
        if (b !== null) ecrire(e, b, t);
      });
    });

  //  CE QUI ARRIVE APRÈS. Regroupé à l'image suivante : un module qui
  //  pose trente lignes d'un coup ne coûte qu'une mesure.
  let enAttente: Element[] = [];
  let prevu = false;
  const traiter = (): void => {
    prevu = false;
    const arrives = enAttente;
    enAttente = [];
    if (courante === 1) return;
    const neufs: HTMLElement[] = [];
    for (const r of arrives) {
      if (!r.isConnected) continue;
      if (eligible(r) && !touches.has(r)) neufs.push(r);
      for (const e of r.querySelectorAll("*")) {
        if (eligible(e) && !touches.has(e)) neufs.push(e);
      }
    }
    if (neufs.length === 0) return;
    sansTransition(() => mesurerLesNeufs(neufs));
  };

  const mesurerLesNeufs = (neufs: HTMLElement[]): void => {
    //  Les ancêtres touchés rendent leur taille le temps de la lecture.
    const ancetres = new Set<HTMLElement>();
    for (const e of neufs) {
      for (let a = e.parentElement; a !== null; a = a.parentElement) {
        if (touches.has(a)) ancetres.add(a);
      }
    }
    const garde = [...ancetres].map((a) => ({
      a,
      taille: a.style.getPropertyValue("font-size"),
      interligne: a.style.getPropertyValue("line-height"),
    }));
    for (const a of ancetres) rendre(a);
    const bases = neufs.map(lire);
    for (const g of garde) {
      g.a.style.setProperty("font-size", g.taille, "important");
      if (g.interligne !== "") g.a.style.setProperty("line-height", g.interligne);
    }
    neufs.forEach((e, i) => {
      const b = bases[i];
      if (b !== null) ecrire(e, b, courante);
    });
  };

  if (fen !== null && doc.body !== null) {
    new fen.MutationObserver((changements) => {
      if (courante === 1) return;
      for (const c of changements) {
        for (const n of c.addedNodes) if (n.nodeType === 1) enAttente.push(n as Element);
      }
      if (!prevu && enAttente.length > 0) {
        prevu = true;
        fen.requestAnimationFrame(traiter);
      }
    }).observe(doc.body, { childList: true, subtree: true });
  }

  const controle: TailleDuTexte = { changer, taille: () => courante };
  poses.set(doc, controle);
  changer(depart);
  return controle;
}
