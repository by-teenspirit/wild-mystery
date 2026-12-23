/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
//  COUVERT PAR : outils/sujet.mjs — un message qui demande la clôture
//  montre un bandeau au lieu du mot `[cloture]`.
//
//  « avant le passage du MJ, juste un petit truc pour bien montrer qu'on
//  clôt mais sans forcément de résumé » — 23 décembre 2026.
//
//  LE MOT RESTE DANS LE MESSAGE, MASQUÉ : c'est lui que la relève lit
//  (`demandes.ts`), et un joueur qui cite le message le recopie. On ne
//  fait que l'habiller, comme les marqueurs.

import { EST_UNE_CLOTURE } from "../../navigateur/redaction.ts";

const CORPS = ".postbody .content";
const SVG = "http://www.w3.org/2000/svg";

function cadenas(doc: Document): SVGSVGElement {
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("class", "wm-cloture-demandee__icone");
  svg.setAttribute("aria-hidden", "true");
  const anse = doc.createElementNS(SVG, "path");
  anse.setAttribute("d", "M5 7V5a3 3 0 0 1 6 0v2");
  anse.setAttribute("fill", "none");
  anse.setAttribute("stroke", "currentColor");
  anse.setAttribute("stroke-width", "1.6");
  const corps = doc.createElementNS(SVG, "rect");
  corps.setAttribute("x", "3");
  corps.setAttribute("y", "7");
  corps.setAttribute("width", "10");
  corps.setAttribute("height", "7");
  corps.setAttribute("rx", "1.5");
  corps.setAttribute("fill", "currentColor");
  svg.append(anse, corps);
  return svg;
}

function bandeau(doc: Document, mot: string): HTMLElement {
  const b = doc.createElement("span");
  b.className = "wm-cloture-demandee";
  b.setAttribute("role", "note");
  const cache = doc.createElement("span");
  cache.className = "wm-marqueur";
  cache.hidden = true;
  cache.textContent = mot;
  const pastille = doc.createElement("span");
  pastille.className = "wm-cloture-demandee__pastille";
  pastille.append(cadenas(doc), doc.createTextNode("Clôture demandée"));
  b.append(cache, pastille);
  return b;
}

/** Habille chaque `[cloture]` des messages de la page. Rend le nombre
 *  de bandeaux posés. Une seconde passe n'en pose pas d'autre : le mot
 *  habillé est dans un `.wm-marqueur`, qu'elle saute. */
export function habillerLesClotures(doc: Document): number {
  const motif = new RegExp(EST_UNE_CLOTURE.source, "gi");
  let poses = 0;
  for (const corps of doc.querySelectorAll(CORPS)) {
    const parcours = doc.createTreeWalker(corps, NodeFilter.SHOW_TEXT);
    const textes: Text[] = [];
    while (parcours.nextNode()) {
      const t = parcours.currentNode as Text;
      if (t.parentElement?.closest(".wm-marqueur, blockquote, cite") !== null) continue;
      motif.lastIndex = 0;
      if (motif.test(t.data)) textes.push(t);
    }
    for (const texte of textes) {
      const morceaux = doc.createDocumentFragment();
      let curseur = 0;
      motif.lastIndex = 0;
      for (const trouve of texte.data.matchAll(motif)) {
        const debut = trouve.index ?? 0;
        if (debut > curseur) {
          morceaux.append(doc.createTextNode(texte.data.slice(curseur, debut)));
        }
        morceaux.append(bandeau(doc, trouve[0]));
        curseur = debut + trouve[0].length;
        poses += 1;
      }
      if (curseur < texte.data.length) {
        morceaux.append(doc.createTextNode(texte.data.slice(curseur)));
      }
      texte.replaceWith(morceaux);
    }
  }
  return poses;
}

/** Vrai si un message de la page demande déjà la clôture.
 *
 *  « on doit pas pouvoir demander plusieurs fois une clôture » —
 *  23 décembre 2026. La relève n'en lit qu'une par sujet, et la base
 *  ne clôt qu'une fois ; une seconde demande ne ferait rien, sinon un
 *  second bandeau. C'est la barre qui ne la propose plus.
 *
 *  LE MOT HABILLÉ COMPTE AUSSI : après `habillerLesClotures`, il vit
 *  dans un `.wm-marqueur` caché, et c'est toujours une demande. CE QUI
 *  EST CITÉ NE COMPTE PAS : citer la demande d'un autre n'en refait
 *  pas une, et la relève fait la même différence. */
export function clotureDejaDemandee(doc: Document): boolean {
  const motif = new RegExp(EST_UNE_CLOTURE.source, "i");
  for (const corps of doc.querySelectorAll(CORPS)) {
    const parcours = doc.createTreeWalker(corps, NodeFilter.SHOW_TEXT);
    while (parcours.nextNode()) {
      const t = parcours.currentNode as Text;
      if (t.parentElement?.closest("blockquote, cite") !== null) continue;
      if (motif.test(t.data)) return true;
    }
  }
  return false;
}
