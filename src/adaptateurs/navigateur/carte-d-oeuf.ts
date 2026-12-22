//  COUVERT PAR : outils/carnet.mjs et outils/pension.mjs — la carte d'un
//  œuf, posée dans « Mes boîtes » et sur la planche de la pension.

import {
  type Noms,
  type OeufDuJoueur,
  provenanceDeLOeuf,
  titreDeLOeuf,
  trouveLe,
} from "../../navigateur/oeufs.ts";

const SVG = "http://www.w3.org/2000/svg";

/** Un œuf dessiné : une coque et trois taches, la couleur vient de la
 *  feuille selon l'origine. */
export function dessinDOeuf(doc: Document): SVGSVGElement {
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 40 48");
  svg.setAttribute("class", "wm-oeuf__dessin");
  svg.setAttribute("aria-hidden", "true");
  const coque = doc.createElementNS(SVG, "path");
  coque.setAttribute("class", "wm-oeuf__coque");
  coque.setAttribute("d", "M20 2C10 2 3 19 3 30c0 10 7.5 16 17 16s17-6 17-16C37 19 30 2 20 2z");
  svg.append(coque);
  for (const [cx, cy, r] of [[14, 18, 3.5], [26, 27, 4.5], [15, 35, 2.8]]) {
    const tache = doc.createElementNS(SVG, "circle");
    tache.setAttribute("class", "wm-oeuf__tache");
    tache.setAttribute("cx", String(cx));
    tache.setAttribute("cy", String(cy));
    tache.setAttribute("r", String(r));
    svg.append(tache);
  }
  return svg;
}

function texte(doc: Document, tag: string, classe: string, contenu: string): HTMLElement {
  const e = doc.createElement(tag);
  e.className = classe;
  e.textContent = contenu;
  return e;
}

/** La carte : le dessin, le titre, d'où il vient, quand il a été trouvé. */
export function carteDOeuf(doc: Document, o: OeufDuJoueur, noms: Noms): HTMLElement {
  const carte = doc.createElement("div");
  carte.className = `wm-oeuf wm-oeuf--${o.origine}`;
  carte.dataset.wmOeuf = o.id;
  carte.append(dessinDOeuf(doc));
  const mots = doc.createElement("div");
  mots.className = "wm-oeuf__mots";
  mots.append(texte(doc, "span", "wm-oeuf__titre", titreDeLOeuf(o)));
  const d = provenanceDeLOeuf(o, noms);
  if (d !== null) mots.append(texte(doc, "span", "wm-oeuf__sous", d));
  const quand = trouveLe(o);
  if (quand !== null) mots.append(texte(doc, "span", "wm-oeuf__sous", quand));
  carte.append(mots);
  return carte;
}
