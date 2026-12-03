/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-fossiles.ts
//
//  COUVERT PAR : outils/fossiles.mjs — la planche montée dans un vrai
//  navigateur, avec un vrai sac, et le formulaire rempli à l'arrivée.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit
//   dire quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  LA PLANCHE DES FOSSILES, dans le sujet t99.
//
//  « Il faut afficher tous les fossiles & les morceaux de fossiles et
//  vérifier le sac de la personne. [...] On peut cliquer sur le
//  fossile en question et le bouton "Ramener ce fossile à la vie".
//  Quand on fait ça, ça remplit un formulaire en disant ce qu'on
//  utilise de notre sac. » — 3 décembre 2026.
//
//  ── DEUX MOMENTS, ET C'EST LE MÊME GESTE QUE LE SIGNALEMENT ─────────
//
//  1. SUR LE SUJET : la planche se pose, lit le sac, colore ce qu'on a.
//  2. SUR LA PAGE DE RÉPONSE : le fragment dit quel fossile, et le
//     formulaire s'écrit.
//
//  RIEN N'EST POSTÉ PAR LA MACHINE. La règle du projet depuis le
//  premier jour : le joueur clique, notre JavaScript écrit, le joueur
//  envoie. C'est lui qui signe.
//
//  ── ET CE MODULE NE DONNE AUCUN DROIT ───────────────────────────────
//
//  Il grise ce qu'on n'a pas, et c'est un service rendu à l'œil — pas
//  une serrure. `rendre_fossile` relit le sac avant de consommer quoi
//  que ce soit, et son refus « FOSSILE_ABSENT » existe depuis la 0013
//  précisément pour ça. Taper le formulaire à la main ne donne rien.
// ════════════════════════════════════════════════════════════════════

import {
  adresseDuFormulaire,
  type CaseDeFossile,
  cequOnADeLaCase,
  compteDeLaCase,
  type LesFossiles,
  type LigneDeSac,
  lireLeFragment,
  messageDuFormulaire,
  plancheDesFossiles,
  SUJET_FOSSILES,
} from "../../navigateur/fossiles.ts";

/** Où la planche se pose. Callista colle ce noeud dans son message :
 *  la place du tableau dans SON texte est à elle, pas à nous. */
export const CIBLE = "[data-wm-fossiles]";

function el(
  doc: Document,
  balise: string,
  classe: string,
  texte?: string,
): HTMLElement {
  const e = doc.createElement(balise);
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Ce qu'il faut pour dessiner une case. */
export interface DecorDesFossiles {
  /** L'adresse d'une vignette d'objet, ou `null` quand on ne sait pas
   *  où elles vivent — on pose alors un cadre vide plutôt qu'une
   *  image cassée, comme le carnet. */
  readonly adresseDObjet: (slug: string) => string | null;
}

/** Une case : la vignette, le nom, l'espèce, le compte, et le bouton
 *  quand il y a de quoi.
 *
 *  LE COMPTE EST SUR LA VIGNETTE, pas à côté du nom : c'est lui qu'on
 *  cherche des yeux en parcourant onze cases, et un chiffre en fin de
 *  ligne se lit case par case.
 *
 *  L'ÉTAT EST UN ATTRIBUT, pas une classe de plus : `data-wm-a` vaut
 *  « entier », « morceaux » ou « rien », et la feuille décide du gris.
 *  Trois classes pour trois états obligeraient à les retirer l'une
 *  après l'autre au prochain rendu. */
export function caseDuFossile(
  doc: Document,
  c: CaseDeFossile,
  decor: DecorDesFossiles,
): HTMLElement {
  const li = el(doc, "li", "wm-fossiles__case");
  li.dataset.wmA = cequOnADeLaCase(c);
  li.dataset.wmFossile = c.fossile.clef;

  const cadre = el(doc, "div", "wm-fossiles__cadre");
  const adresse = decor.adresseDObjet(c.fossile.slug);
  if (adresse !== null) {
    const img = doc.createElement("img");
    img.src = adresse;
    img.alt = "";
    img.loading = "lazy";
    img.className = "wm-fossiles__image";
    cadre.append(img);
  }
  cadre.append(el(doc, "span", "wm-fossiles__compte", compteDeLaCase(c)));
  li.append(cadre);

  li.append(el(doc, "p", "wm-fossiles__nom", c.fossile.objet));
  if (c.fossile.espece !== "") {
    li.append(el(doc, "p", "wm-fossiles__espece", c.fossile.espece));
  }

  //  CE QU'IL MANQUE, DIT EN CLAIR. « ×2 » seul ne dit pas combien il
  //  en faut : à onze cases, on ne va pas rouvrir le règlement.
  if (c.avecQuoi === null) {
    const reste = c.requis - c.morceaux;
    li.append(
      el(
        doc,
        "p",
        "wm-fossiles__manque",
        c.morceaux === 0
          ? `${c.requis} morceaux, ou le fossile entier`
          : `encore ${reste} morceau${reste > 1 ? "x" : ""}`,
      ),
    );
    return li;
  }

  //  LE SIGNAL DU BOUTON EST À PART. `data-wm-a` dit ce qu'on a dans
  //  le sac ; il ne dit pas si ça suffit — deux morceaux et trois
  //  morceaux portent tous les deux « morceaux ». La case qui se
  //  détache est celle où il y a quelque chose à FAIRE, et c'est
  //  exactement celle qui porte un bouton.
  li.dataset.wmPret = "oui";

  const bouton = doc.createElement("a");
  bouton.className = "wm-fossiles__bouton";
  bouton.href = adresseDuFormulaire(c.fossile.clef, c.avecQuoi);
  bouton.textContent = "Ramener ce fossile à la vie";
  li.append(bouton);
  return li;
}

/** Pose la planche. Rend le nombre de cases, ou 0 si la page n'en veut
 *  pas (c'est-à-dire partout ailleurs sur le forum). */
export function poserLaPlanche(
  doc: Document,
  lus: LesFossiles,
  sac: readonly LigneDeSac[] | null,
  decor: DecorDesFossiles,
): number {
  const hote = doc.querySelector(CIBLE);
  if (hote === null) return 0;

  if (lus.fossiles.length === 0) {
    //  SANS LA LISTE, PAS DE PLANCHE INVENTÉE. On dit pourquoi : une
    //  grille vide se lirait comme « il n'y a pas de fossiles ».
    hote.replaceChildren(
      el(doc, "p", "wm-fossiles__mot", "La liste des fossiles n'a pas pu être lue."),
    );
    return 0;
  }

  const liste = el(doc, "ul", "wm-fossiles");
  //  SANS SAC, LA PLANCHE RESTE — et toutes les cases sont à zéro.
  //  C'est ce que voit un visiteur déconnecté, et c'est juste : il
  //  peut lire ce qui existe, il ne voit simplement rien à lui.
  const planche = plancheDesFossiles(lus, sac ?? []);
  for (const c of planche) liste.append(caseDuFossile(doc, c, decor));

  const mot = el(
    doc,
    "p",
    "wm-fossiles__mot",
    sac === null
      ? "Connecte-toi pour voir ce que tu as dans ton sac."
      : planche.some((c) => c.avecQuoi !== null)
      ? "En couleur, ce que tu as. Clique sur un fossile que tu peux réveiller."
      : "En couleur, ce que tu as. Il te faut trois morceaux, ou un fossile entier.",
  );
  hote.replaceChildren(mot, liste);
  return planche.length;
}

/* ── LA PAGE DE RÉPONSE ─────────────────────────────────────────────── */

/** Écrit le formulaire dans la réponse, quand on y arrive par le
 *  bouton. Rend vrai s'il a écrit.
 *
 *  LE FRAGMENT PART TOUT DE SUITE : rechargée, la page le rejouerait
 *  et doublerait le texte. Même geste que le signalement.
 *
 *  ON NE REMPLIT QUE LE BON FORMULAIRE : un fragment collé sur une
 *  autre page de réponse écrirait dans un message qui n'a rien à
 *  voir, et la personne l'enverrait sans comprendre. */
export function remplirLaReponse(
  doc: Document,
  lus: LesFossiles,
  ecrire: (texte: string) => boolean,
): boolean {
  const vue = doc.defaultView;
  if (vue === null) return false;
  const p = new URLSearchParams(vue.location.search);
  if (p.get("mode") !== "reply" || p.get("t") !== String(SUJET_FOSSILES)) return false;
  const lu = lireLeFragment(vue.location.hash, lus);
  if (lu === null) return false;
  vue.history.replaceState(null, "", vue.location.pathname + vue.location.search);
  return ecrire(messageDuFormulaire(lu.fossile, lu.avecQuoi, lus.morceauxParFossile));
}
