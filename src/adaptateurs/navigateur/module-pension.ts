/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-pension.ts
//
//  COUVERT PAR : outils/pension.mjs — le tableau monté dans un vrai
//  navigateur, avec la feuille, et une liste venue de la base.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit
//   dire quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  LE TABLEAU DES PENSIONNAIRES, dans le sujet de la pension.
//
//  « ça actualise le sujet pour montrer tous les pokémons en pension,
//  depuis combien de temps, combien de niveaux gagnés. »
//  — 4 décembre 2026.
//
//  ── IL S'ACTUALISE PARCE QU'IL EST LU, PAS PARCE QU'IL EST RÉÉCRIT ──
//
//  L'autre façon aurait été de faire rééditer le premier message par
//  la relève à chaque passage. Trois raisons de ne pas le faire :
//
//  1. le message de Callista serait réécrit par une machine, et la
//     règle du projet est qu'aucun robot ne touche au texte de
//     personne ;
//  2. il serait juste à cinq minutes près au mieux, alors que les
//     niveaux se gagnent à la journée et que le joueur regarde
//     justement pour savoir où il en est MAINTENANT ;
//  3. une relève qui édite est une relève qui peut écraser.
//
//  Ici, la page demande à la base au moment où on la regarde. Le
//  message, lui, ne contient qu'un noeud vide.
//
//  ── ET IL NE DONNE AUCUN DROIT ──────────────────────────────────────
//
//  C'est une LECTURE, `pensionnaires_du_sujet` (0106), ouverte à tous
//  parce que le sujet est public et que savoir qui a déposé quoi est
//  la demande. Elle ne rend ni pokédollars, ni adresse, ni identifiant
//  de compte — rien que ce qu'on écrirait dans le message à la main.
// ════════════════════════════════════════════════════════════════════

import {
  gainEnClair,
  type LignePensionnaire,
  type Pensionnaire,
  type RythmeDePension,
  tableauDesPensionnaires,
} from "../../navigateur/pension.ts";

/** Où le tableau se pose. Callista colle ce noeud dans son message :
 *  la place du tableau dans SON texte est à elle, pas à nous. */
export const CIBLE = "[data-wm-pension]";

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

export interface DecorDePension {
  /** L'adresse du sprite d'une espèce, ou `null` quand on ne sait pas
   *  où ils vivent — on pose alors un cadre vide plutôt qu'une image
   *  cassée, comme le carnet et la planche des fossiles. */
  readonly spriteDEspece: (especeId: number) => string | null;
}

/** Une ligne : le pokémon, son dresseur, son séjour, son gain.
 *
 *  L'ÉTAT EST UN ATTRIBUT, pas une classe de plus : `data-wm-a` vaut
 *  « attente », « plafond » ou « en-cours », et la feuille décide. */
export function ligneDuTableau(
  doc: Document,
  l: LignePensionnaire,
  decor: DecorDePension,
): HTMLElement {
  const li = el(doc, "li", "wm-pension__ligne");
  li.dataset.wmA = l.enAttente ? "attente" : l.auPlafond ? "plafond" : "en-cours";

  const cadre = el(doc, "div", "wm-pension__cadre");
  const adresse = decor.spriteDEspece(l.especeId);
  if (adresse !== null) {
    const img = doc.createElement("img");
    img.src = adresse;
    img.alt = "";
    img.loading = "lazy";
    img.className = "wm-pension__sprite";
    cadre.append(img);
  }
  li.append(cadre);

  const corps = el(doc, "div", "wm-pension__corps");
  corps.append(el(doc, "p", "wm-pension__nom", l.nom));
  //  L'ESPÈCE N'EST PAS RÉPÉTÉE quand elle sert déjà de nom : « Pikachu
  //  / Pikachu » sur deux lignes se lit comme une erreur d'affichage.
  if (l.espece !== l.nom && l.espece !== "") {
    corps.append(el(doc, "p", "wm-pension__espece", l.espece));
  }
  corps.append(el(doc, "p", "wm-pension__dresseur", l.pseudo));
  li.append(corps);

  const etat = el(doc, "div", "wm-pension__etat");
  //  LE NIVEAU D'ABORD, parce que c'est ce qu'on vient voir. « 12 → 15 »
  //  dit le départ et l'arrivée en trois caractères, là où « niveau 15
  //  (+3) » demande une soustraction.
  etat.append(
    el(
      doc,
      "p",
      "wm-pension__niveau",
      l.niveauxGagnes === 0
        ? `niv. ${l.niveauAuDepot}`
        : `niv. ${l.niveauAuDepot} → ${l.niveau}`,
    ),
  );
  etat.append(el(doc, "p", "wm-pension__sejour", l.sejour));
  etat.append(el(doc, "p", "wm-pension__gain", gainEnClair(l)));
  li.append(etat);

  return li;
}

/** Pose le tableau dans le noeud que Callista a collé.
 *
 *  LA LISTE PEUT ÊTRE NULLE : la base n'a pas répondu, ou personne
 *  n'est connecté. On le dit, on ne laisse pas un trou — un bloc vide
 *  et muet se lit comme une panne.
 *
 *  LE NOEUD EST VIDÉ AVANT, pour que deux passages n'empilent pas deux
 *  tableaux. C'est le défaut qu'on a eu sur la planche des fossiles. */
export function poserLeTableau(
  doc: Document,
  pensionnaires: readonly Pensionnaire[] | null,
  rythme: RythmeDePension,
  decor: DecorDePension,
): void {
  const cible = doc.querySelector<HTMLElement>(CIBLE);
  if (cible === null) return;
  cible.textContent = "";
  cible.classList.add("wm-pension");

  if (pensionnaires === null) {
    cible.append(
      el(
        doc,
        "p",
        "wm-pension__mot",
        "La liste des pensionnaires n'a pas pu être lue. Réessaie dans un moment.",
      ),
    );
    return;
  }

  const lignes = tableauDesPensionnaires(pensionnaires, rythme);
  if (lignes.length === 0) {
    cible.append(
      el(doc, "p", "wm-pension__mot", "Personne en pension pour l'instant."),
    );
    return;
  }

  //  LE COMPTE EN TÊTE : à quinze lignes, on veut savoir combien avant
  //  de les compter.
  const combien = lignes.length;
  const attente = lignes.filter((l) => l.enAttente).length;
  cible.append(
    el(
      doc,
      "p",
      "wm-pension__compte",
      attente === 0
        ? `${combien} pokémon en pension`
        : `${combien} pokémon en pension, dont ${attente} qui ${
          attente > 1 ? "attendent" : "attend"
        } d'être pris`,
    ),
  );

  const ul = el(doc, "ul", "wm-pension__liste");
  for (const l of lignes) ul.append(ligneDuTableau(doc, l, decor));
  cible.append(ul);

  //  LE RYTHME EST DIT UNE FOIS, EN PIED. Il explique tous les chiffres
  //  au-dessus, et le répéter sur chaque ligne ferait quinze fois la
  //  même phrase.
  cible.append(
    el(
      doc,
      "p",
      "wm-pension__pied",
      `Un niveau tous les ${rythme.joursParNiveau} jours, ${rythme.plafond} au plus. ` +
        `Le séjour commence quand la pension prend le pokémon, pas au dépôt.`,
    ),
  );
}
