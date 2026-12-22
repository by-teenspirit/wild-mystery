// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/dex-du-sujet.ts
//
//  COUVERT PAR : outils/sujet.mjs — la Poké Ball d'une carte de
//  combat, en couleur, en noir et blanc, ou absente.
//
//  « Rajoute un signe quand on a déjà rencontré ou déjà capturé un
//  pokémon dans un sujet, affiche une pokéball en couleur ou en noir
//  et blanc. » (22 décembre)
//
//  C'est le signe des jeux : la petite Poké Ball devant le nom d'un
//  sauvage qu'on a déjà. Elle se pose devant le nom et pas après : le
//  nom se coupe en points de suspension quand il est long, et la balle
//  partirait avec.
//
//  ── LE DEX EST CELUI DE QUI LIT ──────────────────────────────────────
//
//  Pas celui de l'auteur du message. Deux joueurs qui lisent la même
//  carte ne voient pas la même balle, et c'est voulu. La lecture est
//  celle de l'annexe des zones (`dex-du-joueur.ts`), avec sa règle :
//  un carnet qu'on n'a pas su lire ne marque RIEN, ni « vu » ni
//  « jamais vu ».
//
//  ── SEULEMENT CE QU'ON N'A PAS AMENÉ SOI-MÊME ────────────────────────
//
//  Le sauvage et le Pokémon d'un adversaire. Le sien porterait toujours
//  une balle en couleur, et un signe qui ne change jamais ne dit rien.
// ════════════════════════════════════════════════════════════════════

import type { EtatDEspece } from "../../navigateur/carnet.ts";
import { especeDeLAdresse } from "./module-combat.ts";

const CAMPS = ".wm-combat__camp--sauvage, .wm-combat__camp--adverse";
const SVG = "http://www.w3.org/2000/svg";

/** Ce que dit la balle au survol. L'annexe des zones garde ses mots
 *  (« dans ton Pokédex », « déjà croisé ») ; ici, ceux de Callista
 *  le 22 décembre. */
export const MOT_DE_LA_BALLE: Readonly<Record<Exclude<EtatDEspece, "inconnu">, string>> = {
  attrape: "Déjà capturé",
  croise: "Déjà rencontré",
};

/** Une carte de combat d'en face est-elle dans la page ? Sans elle, on
 *  ne demande rien au réseau. */
export function aDesCampsAMarquer(doc: Document): boolean {
  return doc.querySelector(CAMPS) !== null;
}

function trace(
  doc: Document,
  nom: string,
  classe: string,
  attributs: Record<string, string>,
): SVGElement {
  const e = doc.createElementNS(SVG, nom) as SVGElement;
  e.setAttribute("class", classe);
  for (const [k, v] of Object.entries(attributs)) e.setAttribute(k, v);
  return e;
}

/** La Poké Ball, dessinée : un haut, un bas, la bande et le bouton. */
function pokeBall(doc: Document): SVGElement {
  const s = trace(doc, "svg", "wm-combat__dex-balle", {
    viewBox: "0 0 16 16",
    "aria-hidden": "true",
    focusable: "false",
  });
  s.appendChild(trace(doc, "circle", "wm-combat__dex-bas", { cx: "8", cy: "8", r: "7" }));
  s.appendChild(trace(doc, "path", "wm-combat__dex-haut", { d: "M1 8a7 7 0 0 1 14 0z" }));
  s.appendChild(trace(doc, "path", "wm-combat__dex-trait", { d: "M1 8h14" }));
  s.appendChild(trace(doc, "circle", "wm-combat__dex-tour", { cx: "8", cy: "8", r: "7" }));
  s.appendChild(trace(doc, "circle", "wm-combat__dex-bouton", { cx: "8", cy: "8", r: "2.4" }));
  return s;
}

/** Le numéro d'espèce d'un camp, lu sur son sprite. */
function especeDuCamp(camp: Element): number | null {
  const img = camp.querySelector<HTMLImageElement>("img.wm-combat__sprite");
  if (img === null) return null;
  const rendu = Number(img.dataset.wmRendu);
  if (Number.isInteger(rendu) && rendu > 0) return rendu;
  return especeDeLAdresse(img.getAttribute("src") ?? "");
}

/** Pose la balle devant le nom des Pokémon d'en face que le lecteur a
 *  déjà croisés ou pris. Renvoie combien en ont reçu une. */
export function marquerLesCamps(doc: Document, dex: ReadonlyMap<number, EtatDEspece>): number {
  let faites = 0;
  for (const camp of doc.querySelectorAll<HTMLElement>(CAMPS)) {
    camp.querySelector(".wm-combat__dex")?.remove();
    const nom = camp.querySelector(".wm-combat__nom");
    const espece = especeDuCamp(camp);
    if (nom === null || espece === null) continue;
    const etat = dex.get(espece);
    if (etat === undefined || etat === "inconnu") continue;

    //  LE NOM PASSE DANS SA PROPRE BOÎTE : c'est elle qui se coupe en
    //  points de suspension, et le paragraphe peut alors laisser
    //  déborder la bulle de la balle au lieu de la rogner.
    if (nom.querySelector(".wm-combat__nom-texte") === null) {
      const texte = doc.createElement("span");
      texte.className = "wm-combat__nom-texte";
      texte.append(...nom.childNodes);
      nom.appendChild(texte);
    }
    //  PAS DE `title` : la bulle du navigateur arrive une seconde plus
    //  tard, par-dessus la nôtre. Le mot est écrit dans la balle, la
    //  feuille le montre au survol, et un lecteur d'écran le lit.
    const signe = doc.createElement("span");
    signe.className = "wm-combat__dex";
    signe.dataset.wmDex = etat;
    signe.appendChild(pokeBall(doc));
    const mot = doc.createElement("span");
    mot.className = "wm-combat__dex-mot";
    mot.textContent = MOT_DE_LA_BALLE[etat];
    signe.appendChild(mot);
    nom.prepend(signe);
    faites += 1;
  }
  return faites;
}
