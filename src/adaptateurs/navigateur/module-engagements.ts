/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-engagements.ts
//
//  COUVERT PAR : outils/carnet.mjs — l'encart posé sous le bilan, sa
//  forme, ses liens, son contraste, et son silence quand il n'a rien à
//  dire. Dans le harnais du carnet parce qu'il parle du même sac.
//
//  L'encart « Ton sac et tes autres sujets », sous le bilan d'un sujet.
//
//  « comment va-t-on gérer la gestion du sac à travers les divers
//  sujets ouverts par le joueur par contre ? » — 23 décembre. Réponse
//  choisie : rien n'est réservé, et la première clôture consomme ;
//  mais le joueur doit le VOIR avant la clôture, pas l'apprendre par
//  un refus trois semaines plus tard.
//
//  ── À CÔTÉ DU BILAN, PAS DEDANS ─────────────────────────────────────
//
//  Le bilan (`module-bilan.ts`) se reconstruit souvent, et d'autres
//  mains y travaillent. L'encart est un frère, posé juste après la
//  section `.wm-bilan` : il ne dépend que de son existence, pas de sa
//  forme intérieure. Sans bilan, pas d'encart — c'est la même porte
//  (une zone sauvage, un sujet).
//
//  ── POUR LE JOUEUR LUI-MÊME, ET SEULEMENT LUI ───────────────────────
//
//  Il passe par le laissez-passer (`engagements_de_la_session`, 0146) :
//  le sac d'un joueur ne se lit pas avec le seul numéro de son compte,
//  c'est la porte que la 0027 a refermée. Un visiteur, ou un joueur
//  sans carnet relié, ne voit rien — et rien ne lui manque, puisque ce
//  sont les objets d'un autre.
//
//  ── IL SE TAIT QUAND IL N'A RIEN À DIRE ─────────────────────────────
//
//  Un objet engagé ici seulement, en quantité suffisante, ne sort pas
//  (`lignesDuSujet`). Un encart qui avertirait de tout cesserait d'être
//  lu.
// ════════════════════════════════════════════════════════════════════

import { adresseDuSujet } from "../../navigateur/tableau-des-rp.ts";
import {
  engagementsDepuis,
  type LigneDuSujet,
  lignesDuSujet,
  nomDuSujet,
  phraseDuSujet,
} from "../../navigateur/engagements.ts";

export type Entrees = {
  readonly doc: Document;
  readonly sujetId: number;
  /** La réponse brute de `engagements_de_la_session`, ou `undefined`
   *  si elle n'a pas pu être lue (pas de laissez-passer, panne). */
  readonly lire: () => Promise<unknown>;
  readonly nomsDObjets: (ids: readonly number[]) => Promise<ReadonlyMap<number, string>>;
};

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Pose l'encart, ou rien. Rend l'encart posé, pour les harnais. */
export async function poserLesEngagements(x: Entrees): Promise<HTMLElement | null> {
  const bilan = x.doc.querySelector(".wm-bilan");
  if (bilan === null) return null;
  const engagements = engagementsDepuis(await x.lire().catch(() => undefined));
  if (engagements === null) return null;
  const lignes = lignesDuSujet(engagements, x.sujetId);
  if (lignes.length === 0) return null;
  const noms = await x.nomsDObjets(lignes.map((l) => l.objetId)).catch(() => new Map());

  //  Un seul encart, même si le module est appelé deux fois.
  x.doc.querySelector(".wm-engagements")?.remove();

  const encart = element(x.doc, "aside", "wm-engagements");
  const titre = element(x.doc, "p", "wm-engagements__titre", "Ton sac et tes autres sujets");
  titre.id = "wm-engagements-titre";
  encart.setAttribute("aria-labelledby", titre.id);
  const manque = lignes.some((l) => l.manquera > 0);
  if (manque) encart.classList.add("wm-engagements--manque");

  const liste = element(x.doc, "ul", "wm-engagements__liste");
  for (const l of lignes) {
    liste.appendChild(ligne(x.doc, l, noms.get(l.objetId) ?? `objet n° ${l.objetId}`));
  }

  //  LA RÈGLE, UNE FOIS, EN PETIT. C'est elle qui rend l'encart
  //  lisible : sans elle, « engagé » se lirait « réservé ».
  const regle = element(
    x.doc,
    "p",
    "wm-engagements__regle",
    "Rien n'est réservé : un objet reste dans ton sac jusqu'à la clôture du sujet qui l'utilise.",
  );
  encart.append(titre, liste, regle);
  bilan.after(encart);
  return encart;
}

/** Une ligne : la phrase, puis les autres sujets en liens. */
function ligne(doc: Document, l: LigneDuSujet, nom: string): HTMLElement {
  const li = element(
    doc,
    "li",
    l.manquera > 0
      ? "wm-engagements__ligne wm-engagements__ligne--manque"
      : "wm-engagements__ligne",
  );
  li.appendChild(element(doc, "span", "", phraseDuSujet(l, nom)));
  if (l.ailleurs.length > 0) {
    const ou = element(doc, "span", "wm-engagements__ou");
    ou.append(doc.createTextNode(" Voir : "));
    l.ailleurs.forEach((s, i) => {
      if (i > 0) ou.append(doc.createTextNode(", "));
      const a = element(doc, "a", "", nomDuSujet(s)) as HTMLAnchorElement;
      a.href = adresseDuSujet(s.sujetId);
      ou.append(a);
    });
    ou.append(doc.createTextNode("."));
    li.appendChild(ou);
  }
  return li;
}
