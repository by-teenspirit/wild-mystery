/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  module-faits-de-ct.ts — l'infobulle des pastilles d'une CT
//
//  COUVERT PAR : outils/boutique.mjs
//
//  LE MESSAGE NE CHANGE PAS : les cent CT sont collées dans t72, et cent
//  fois quatre phrases l'auraient fait déborder. La bulle se fabrique au
//  moment où on la demande, et une seule fois par pastille.
//
//  AU DOIGT AUSSI : `tabindex="-1"` rend la pastille touchable sans
//  ajouter quatre cents arrêts à qui tabule vers les boutons « + ». Un
//  lecteur d'écran, lui, a déjà le mot : `.wm-pu::after` et ses voisines.
// ════════════════════════════════════════════════════════════════════

import { faitDeLaPastille } from "../../navigateur/faits-de-ct.ts";

const MARGE = 8;

function ouvrir(pastille: HTMLElement): void {
  const doc = pastille.ownerDocument;
  let bulle = pastille.querySelector<HTMLElement>(".wm-infobulle");
  if (bulle === null) {
    const fait = faitDeLaPastille([...pastille.classList], pastille.textContent ?? "");
    if (fait === null) return;
    bulle = doc.createElement("span");
    bulle.className = "wm-infobulle wm-infobulle--fait";
    bulle.setAttribute("aria-hidden", "true");
    for (const [classe, mot] of [["nom", fait.nom], ["dit", fait.dit]]) {
      const s = doc.createElement("span");
      s.className = `wm-infobulle__${classe}`;
      s.textContent = mot;
      bulle.append(s);
    }
    pastille.append(bulle);
  }
  //  ELLE RESTE DANS L'ÉCRAN : centrée sur sa pastille, elle en sortait
  //  par la gauche sur un téléphone.
  bulle.style.translate = "none";
  const r = bulle.getBoundingClientRect();
  const large = doc.documentElement.clientWidth;
  const d = Math.max(0, MARGE - r.left) - Math.max(0, r.right - (large - MARGE));
  bulle.style.translate = `${Math.round(d)}px`;
}

/** Rend le nombre de pastilles expliquées. */
export function expliquerLesFaits(doc: Document): number {
  let n = 0;
  for (const p of doc.querySelectorAll<HTMLElement>(".wm-boutique__faits > *")) {
    if (faitDeLaPastille([...p.classList], p.textContent ?? "") === null) continue;
    p.classList.add("wm-boutique__fait");
    p.tabIndex = -1;
    for (const e of ["pointerenter", "focus"]) p.addEventListener(e, () => ouvrir(p));
    n++;
  }
  return n;
}
