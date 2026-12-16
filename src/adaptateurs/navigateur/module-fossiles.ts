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
  adresseDesDemandes,
  type CaseDeFossile,
  type CaseDePaire,
  cequOnADeLaCase,
  compteDeLaCase,
  DEMANDES_MAX,
  especeDeLaPaire,
  type Fossile,
  type LesFossiles,
  type LigneDeSac,
  lireLesDemandes,
  messageDesDemandes,
  pairesDesFossiles,
  plancheDesFossiles,
  SUJET_FOSSILES,
  texteDuCompte,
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

/** Ce qu'il faut pour dessiner une case.
 *
 *  ── LES IMAGES DES FOSSILES SONT CELLES DE CALLISTA ─────────────────
 *
 *  Et plus celles de PokéAPI, depuis le 7 décembre 2026. Deux raisons,
 *  mesurées le jour même :
 *
 *  1 · LA CARTE DES VIGNETTES NE CONNAISSAIT AUCUN FOSSILE.
 *      `outils/sprites.py` ne lisait que `data/objets.json`, où les
 *      fossiles ne sont pas — ils ne se vendent pas. `adresseDObjet`
 *      rendait donc `null` pour les quinze, et la planche montrait
 *      quinze cadres vides depuis le premier jour.
 *  2 · LES QUATRE DE GALAR N'Y SONT PAS NON PLUS. Le commit épinglé de
 *      PokéAPI est antérieur à leurs images : 404 sur les quatre. Les
 *      épingler plus loin déplacerait les neuf cents autres.
 *
 *  Callista a découpé les quinze fossiles en trois morceaux le même
 *  jour, et les morceaux sont découpés À LEUR PLACE : superposés, ils
 *  redessinent le fossile entier. `img/fossiles/<clef>/entier.png` est
 *  exactement cette superposition, calculée une fois. Tout vient donc
 *  du dépôt, et les quinze ont la même main. */
export interface DecorDesFossiles {
  /** L'adresse d'une image de fossile : le fossile entier, ou l'un de
   *  ses trois morceaux. `null` quand on ne sait pas où elles vivent —
   *  on pose alors un cadre vide plutôt qu'une image cassée. */
  readonly adresseDeFossile: (clef: string, quoi: "entier" | 1 | 2 | 3) => string | null;
}

/** Le cadre d'une case : le fossile entier, ou les morceaux qu'on a.
 *
 *  DEUX DESSINS, ET PAS UN DE PLUS.
 *
 *  · ON A LE FOSSILE ENTIER (ou rien du tout) → la vignette PokéAPI.
 *    À zéro elle est là aussi, en gris : la planche sert d'abord à
 *    savoir ce qui existe et à quoi ça ressemble.
 *  · ON A DES MORCEAUX → les morceaux de Callista, empilés à leur
 *    place. Deux morceaux sur trois, c'est un fossile aux deux tiers
 *    dessiné, et on voit du premier coup d'œil ce qui manque.
 *
 *  LESQUELS DES TROIS ? Les n premiers. La base ne compte que des
 *  quantités — « deux morceaux de Nautile », pas « le 1 et le 3 » —
 *  et lui faire distinguer trois morceaux interchangeables coûterait
 *  trois objets par fossile pour rien. Montrer les n premiers est donc
 *  exact : c'est bien n morceaux sur trois. */
function cadreDuFossile(
  doc: Document,
  c: CaseDeFossile,
  decor: DecorDesFossiles,
): HTMLElement {
  const cadre = el(doc, "div", "wm-fossiles__cadre");
  //  L'ÉTAT EST AUSSI SUR LE CADRE, et pas seulement sur la case :
  //  dans une rangée de paire il n'y a PAS de case autour, et sans
  //  cet attribut les deux moitiés qu'on n'a pas s'afficheraient en
  //  couleur, comme si on les avait.
  cadre.dataset.wmA = cequOnADeLaCase(c);
  const pose = (adresse: string | null, classe: string): boolean => {
    if (adresse === null) return false;
    const img = doc.createElement("img");
    img.src = adresse;
    img.alt = "";
    img.loading = "lazy";
    img.className = classe;
    cadre.append(img);
    return true;
  };

  //  ── LA PASTILLE PREND LA FORME DE CE QU'ELLE COMPTE ───────────────
  //
  //  Trois classes pour trois choses : les entiers à droite, l'avancée
  //  en morceaux à gauche, et les deux ensemble au milieu. La feuille
  //  n'a pas à deviner le cas depuis le texte.
  const poserLeCompte = (): void => {
    const n = compteDeLaCase(c);
    if (n.entiers !== null && n.morceaux !== null) {
      //  DEUX MORCEAUX DE TEXTE, PAS UNE CHAÎNE : la fraction s'efface
      //  devant l'entier, et une seule chaîne ne permettrait pas de
      //  donner deux graisses sans injecter du HTML.
      const pastille = el(doc, "span", "wm-fossiles__compte wm-fossiles__compte--deux");
      pastille.append(
        el(doc, "span", "wm-fossiles__part", `${n.morceaux.a}/${n.morceaux.requis}`),
        doc.createTextNode(` + ×${n.entiers}`),
      );
      cadre.append(pastille);
      return;
    }
    const classe = n.morceaux !== null
      ? "wm-fossiles__compte wm-fossiles__compte--morceaux"
      : "wm-fossiles__compte";
    cadre.append(el(doc, "span", classe, texteDuCompte(n)));
  };

  //  ── LA PILE RECONSTITUE LE FOSSILE ────────────────────────────────
  //
  //  Les trois images d'un fossile ne sont pas trois vignettes : ce
  //  sont trois PORTIONS, superposées à la même place, qui redonnent
  //  le fossile entier une fois réunies.
  //
  //  ON LES DESSINE DONC TOUTES LES TROIS, et celles qu'on n'a pas
  //  restent en creux. La case montre alors ce qui manque À L'IMAGE,
  //  pas seulement un chiffre — c'est ce qu'elle a retenu le 16
  //  décembre, et la fraction à côté dit le compte exact.
  //
  //  Y COMPRIS QUAND ON N'A RIEN : le fossile en creux montre le but.
  //  L'ancienne case y posait la vignette entière en couleur, passée
  //  au gris par la feuille — ce qui se lisait comme une image qui
  //  n'avait pas chargé.
  if (c.entiers === 0) {
    const pile = el(doc, "div", "wm-fossiles__pile");
    for (let n = 1; n <= c.requis; n++) {
      const a = decor.adresseDeFossile(c.fossile.clef, n as 1 | 2 | 3);
      if (a === null) continue;
      const img = doc.createElement("img");
      img.src = a;
      img.alt = "";
      img.loading = "lazy";
      img.className = n <= c.morceaux
        ? "wm-fossiles__morceau"
        : "wm-fossiles__morceau wm-fossiles__morceau--absent";
      pile.append(img);
    }
    if (pile.childElementCount > 0) {
      cadre.append(pile);
      poserLeCompte();
      return cadre;
    }
  }

  //  UN ENTIER EN MAIN SE MONTRE ENTIER. Ses morceaux, s'il y en a,
  //  sont dits par la pastille et non par l'image : empiler une
  //  reconstitution par-dessus un fossile qu'on possède déjà ne dirait
  //  rien de plus et brouillerait les deux.
  pose(decor.adresseDeFossile(c.fossile.clef, "entier"), "wm-fossiles__image");
  poserLeCompte();
  return cadre;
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

  li.append(cadreDuFossile(doc, c, decor));

  li.append(el(doc, "p", "wm-fossiles__nom", c.fossile.objet));
  if (c.fossile.espece !== "") {
    li.append(el(doc, "p", "wm-fossiles__espece", c.fossile.espece));
  }

  //  UNE MOITIÉ N'A JAMAIS DE BOUTON, même avec trois morceaux en
  //  main : elle ne réveille rien seule. Lui en donner un ferait
  //  partir une demande que la base refuse par « MOITIE_SEULE », et le
  //  joueur attendrait une réponse pour rien. Ce qu'elle dit à la
  //  place, c'est où aller la combiner.
  //  ── ET ELLE NE LE DIT QUE QUAND C'EST UTILE ───────────────────
  //
  //  Les deux autres phrases qu'elle portait — « 3 morceaux, ou le
  //  fossile entier » et « encore 1 morceau » — répétaient la
  //  fraction qui est juste au-dessus, sur la vignette. Celle-ci ne
  //  répète rien : aucun chiffre ne dit qu'une moitié prête attend sa
  //  jumelle, et c'est la seule chose qu'un joueur a besoin de lire
  //  ici.
  if (c.fossile.moitie !== null) {
    li.dataset.wmMoitie = c.fossile.moitie;
    if (c.avecQuoi !== null) {
      li.append(el(doc, "p", "wm-fossiles__manque", "prêt — il lui faut son autre moitié"));
    }
    return li;
  }

  //  ── « ENCORE 1 MORCEAU » EST PARTI, 16 DÉCEMBRE ───────────────────
  //
  //  Cette phrase existait parce que « ×2 » ne disait pas combien il en
  //  faut. La fraction le dit : « 2/3 » porte le compte ET le but, et
  //  la pile montre la part qui manque. Garder les deux ferait répéter
  //  la même chose à deux endroits de la même case.
  //
  //  LA LIGNE RESTE POUR LES MOITIÉS, juste au-dessus : là elle ne
  //  compte pas, elle dit où aller — une moitié seule ne réveille rien,
  //  et aucun chiffre ne l'explique.
  if (c.avecQuoi === null) return li;

  //  LE SIGNAL DU BOUTON EST À PART. `data-wm-a` dit ce qu'on a dans
  //  le sac ; il ne dit pas si ça suffit — deux morceaux et trois
  //  morceaux portent tous les deux « morceaux ». La case qui se
  //  détache est celle où il y a quelque chose à FAIRE, et c'est
  //  exactement celle qui porte un bouton.
  li.dataset.wmPret = "oui";
  li.append(boutonDeChoix(doc, { clef: c.fossile.clef, avecQuoi: c.avecQuoi }));
  return li;
}

/* ── LE PANIER ───────────────────────────────────────────────────────
 *
 *  « Fossile : comment on en ramène plusieurs à la vie en même
 *  temps ? » — 9 décembre. On ne pouvait pas, et le bouton le disait
 *  mal : « Ramener ce fossile à la vie » partait écrire tout de suite.
 *
 *  LE BOUTON CHOISIT, LA BARRE ENVOIE. C'est le geste du comptoir, et
 *  le joueur le connaît déjà : on coche ce qu'on veut, on voit ce
 *  qu'on a coché, on part en une fois. Un seul fossile coûte un clic
 *  de plus qu'avant — c'est le prix, et il est payé par ceux qui en
 *  réveillent trois.
 *
 *  LE CHOIX NE SURVIT PAS À LA PAGE : rien n'est rangé nulle part. Un
 *  panier qui ressort au rechargement ferait partir une demande pour
 *  un morceau utilisé entre-temps. */

/** Ce qu'un bouton de choix porte, lu au clic. */
interface Choix {
  readonly clef: string;
  readonly avecQuoi: "entier" | "morceaux";
  readonly seconde?: { readonly clef: string; readonly avecQuoi: "entier" | "morceaux" };
}

function cleDuChoix(x: Choix): string {
  return x.seconde === undefined ? x.clef : `${x.clef}+${x.seconde.clef}`;
}

function boutonDeChoix(doc: Document, x: Choix): HTMLButtonElement {
  const b = doc.createElement("button");
  b.type = "button";
  b.className = "wm-fossiles__bouton";
  b.dataset.wmChoix = cleDuChoix(x);
  b.dataset.wmAvec = x.avecQuoi;
  if (x.seconde !== undefined) b.dataset.wmSecondAvec = x.seconde.avecQuoi;
  b.setAttribute("aria-pressed", "false");
  b.textContent = x.seconde === undefined ? "Ajouter à la demande" : "Combiner les deux";
  return b;
}

/** Une rangée de paires : deux cadres, une flèche, l'espèce, et le
 *  bouton quand les deux moitiés sont là.
 *
 *  POURQUOI UNE SECTION À PART ET PAS QUATRE CASES DE PLUS. Une paire
 *  n'est pas un objet : c'est une relation entre deux. La mettre dans
 *  la grille obligerait soit à répéter l'Oiseau dans deux cases, soit
 *  à cacher dans une case ce qu'une autre contient. Les quinze
 *  fossiles restent quinze, et ce qu'ils font ensemble se lit en
 *  dessous. */
export function rangeeDeLaPaire(
  doc: Document,
  c: CaseDePaire,
  decor: DecorDesFossiles,
): HTMLElement {
  const li = el(doc, "li", "wm-paires__ligne");
  li.dataset.wmPaire = `${c.paire.haut}+${c.paire.bas}`;
  if (c.prete) li.dataset.wmPret = "oui";

  const deux = el(doc, "div", "wm-paires__deux");
  deux.append(cadreDuFossile(doc, c.haut, decor));
  deux.append(el(doc, "span", "wm-paires__plus", "+"));
  deux.append(cadreDuFossile(doc, c.bas, decor));
  li.append(deux);

  const dit = el(doc, "div", "wm-paires__dit");
  dit.append(
    el(doc, "p", "wm-fossiles__nom", `${c.haut.fossile.objet} + ${c.bas.fossile.objet}`),
  );
  dit.append(el(doc, "p", "wm-fossiles__espece", c.paire.espece));
  if (!c.prete) {
    //  ON DIT LAQUELLE MANQUE, pas « il vous manque quelque chose ».
    const manque = [c.haut, c.bas].filter((x) => x.avecQuoi === null)
      .map((x) => x.fossile.objet).join(" et ");
    dit.append(el(doc, "p", "wm-fossiles__manque", `il te manque ${manque}`));
  }
  li.append(dit);

  if (c.prete && c.haut.avecQuoi !== null && c.bas.avecQuoi !== null) {
    li.append(boutonDeChoix(doc, {
      clef: c.haut.fossile.clef,
      avecQuoi: c.haut.avecQuoi,
      seconde: { clef: c.bas.fossile.clef, avecQuoi: c.bas.avecQuoi },
    }));
  }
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

  //  LES PAIRES, EN DESSOUS. Quatre lignes, pas quatre cases : voir
  //  `rangeeDeLaPaire`.
  const paires = pairesDesFossiles(lus, sac ?? []);
  if (paires.length > 0) {
    hote.append(
      el(doc, "h3", "wm-paires__titre", "Ceux qui vont par deux"),
      el(
        doc,
        "p",
        "wm-fossiles__mot",
        "Ces quatre-là ne réveillent rien tout seuls. Il en faut un de " +
          "chaque côté, et les deux partent ensemble.",
      ),
    );
    const l = el(doc, "ul", "wm-paires");
    for (const c of paires) l.append(rangeeDeLaPaire(doc, c, decor));
    hote.append(l);
  }

  brancherLePanier(doc, hote);
  return planche.length;
}

/** La barre du panier : ce qui est choisi, et le lien qui part.
 *
 *  ELLE N'EXISTE QUE S'IL Y A DE QUOI CHOISIR. Une barre vide sous
 *  une planche où rien n'est prêt dirait au joueur qu'il lui manque
 *  un geste, alors qu'il lui manque des morceaux. */
export function brancherLePanier(doc: Document, hote: Element): boolean {
  const boutons = Array.from(
    hote.querySelectorAll<HTMLButtonElement>("button[data-wm-choix]"),
  );
  if (boutons.length === 0) return false;

  const choisis = new Map<string, Choix>();

  const barre = el(doc, "div", "wm-fossiles__panier");
  barre.hidden = true;
  const compte = el(doc, "p", "wm-fossiles__combien");
  const partir = doc.createElement("a");
  partir.className = "wm-fossiles__partir";
  barre.append(compte, partir);
  hote.append(barre);

  const nomDe = (b: HTMLButtonElement): string => {
    const li = b.closest("li");
    return li?.querySelector(".wm-fossiles__espece")?.textContent ??
      li?.querySelector(".wm-fossiles__nom")?.textContent ?? "ce fossile";
  };

  const redire = (): void => {
    const n = choisis.size;
    barre.hidden = n === 0;
    //  LE COMPTE EST DIT EN TOUTES LETTRES : « 3 » seul, dans une
    //  barre qui vient d'apparaître, ne dit pas 3 de quoi.
    compte.textContent = n === 1 ? "1 pokémon à réveiller" : `${n} pokémons à réveiller`;
    partir.textContent = n === 1 ? "Faire la demande" : `Faire la demande (${n})`;
    partir.href = adresseDesDemandes([...choisis.values()]);
  };

  for (const b of boutons) {
    const lu = choixDuBouton(b);
    if (lu === null) continue;
    const motDeDepart = b.textContent ?? "";
    b.addEventListener("click", () => {
      const cle = cleDuChoix(lu);
      if (choisis.delete(cle)) {
        b.setAttribute("aria-pressed", "false");
        b.textContent = motDeDepart;
      } else if (choisis.size >= DEMANDES_MAX) {
        //  LA BORNE SE DIT LÀ OÙ ELLE SE HEURTE. Un bouton qui ne
        //  réagit pas se lit comme une panne.
        compte.textContent = `${DEMANDES_MAX} à la fois, pas plus`;
        return;
      } else {
        choisis.set(cle, lu);
        b.setAttribute("aria-pressed", "true");
        b.textContent = `${nomDe(b)} est dans la demande — retirer`;
      }
      redire();
    });
  }
  redire();
  return true;
}

/** Ce qu'un bouton porte, relu depuis ses attributs. */
function choixDuBouton(b: HTMLButtonElement): Choix | null {
  const cle = b.dataset.wmChoix ?? "";
  const avec = b.dataset.wmAvec;
  if (cle === "" || (avec !== "entier" && avec !== "morceaux")) return null;
  const [un, deux] = cle.split("+");
  if (deux === undefined) return { clef: un, avecQuoi: avec };
  const second = b.dataset.wmSecondAvec;
  if (second !== "entier" && second !== "morceaux") return null;
  return { clef: un, avecQuoi: avec, seconde: { clef: deux, avecQuoi: second } };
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
  const lues = lireLesDemandes(vue.location.hash, lus);
  if (lues === null) return false;
  vue.history.replaceState(null, "", vue.location.pathname + vue.location.search);
  //  L'ESPÈCE SE RETROUVE ICI, pas dans le fragment : celui d'une
  //  paire est celle de la paire, celui d'un fossile seul la sienne.
  return ecrire(messageDesDemandes(
    lues.map((lu) => ({
      fossile: lu.fossile,
      avecQuoi: lu.avecQuoi,
      seconde: lu.seconde,
      espece: lu.seconde === null
        ? lu.fossile.espece
        : especeDeLaPaire(lus, lu.fossile.clef, lu.seconde.fossile.clef),
    })),
    lus.morceauxParFossile,
  ));
}

/* ── LA DEMANDE, DESSINÉE ────────────────────────────────────────────
 *
 *  « ça génère une réponse avec un joli code : Je souhaite ramener
 *  "tel" pokémon à la vie avec : soit mes 3 morceaux de fossile "X",
 *  soit mon fossile "X". Et on met un marqueur sur le message, le
 *  maître du jeu passe derrière ? » — 8 décembre 2026.
 *
 *  LE MESSAGE PORTE DÉJÀ LA PHRASE : c'est `messageDuFormulaire` qui
 *  l'écrit, et elle se lit sans nous. Ce qu'on ajoute ici, c'est la
 *  carte — le fossile dessiné, ce qu'on en sort, et l'espèce qu'on
 *  attend — à la place du marqueur.
 *
 *  LE HTML D'UN MESSAGE NE PASSE PAS le filtre de Forumactif (mesuré
 *  sur t977 le 8 décembre), donc la carte ne peut pas être écrite dans
 *  la réponse. Même raison et même geste que `module-commandes.ts`. */

const FORME = /\[\[WM-FOSSILE:([^\]]*)\]\]/;

export type DemandeLue = {
  readonly fossile: Fossile;
  readonly avecQuoi: "entier" | "morceaux";
};

/** Ce qu'un marqueur demande, ou `null`.
 *
 *  UNE CLEF INCONNUE NE DONNE RIEN : n'importe qui peut taper un
 *  marqueur, et dessiner une carte pour un fossile qui n'existe pas
 *  ferait croire à une demande que la base refusera. */
export function lireLeMarqueur(texte: string, lus: LesFossiles): DemandeLue[] | null {
  const m = FORME.exec(texte);
  if (m === null) return null;
  const sortie: DemandeLue[] = [];
  //  LES DEUX SÉPARATEURS SE LISENT PAREIL ICI. `;` joint les deux
  //  moitiés d'une paire, `|` sépare deux demandes sans rapport —
  //  mais la carte dessine un fossile par vignette dans les deux
  //  cas, donc la distinction ne lui sert pas.
  for (const part of m[1].split(/[;|]/)) {
    const [clef, quoi] = part.split(":");
    if (quoi !== "entier" && quoi !== "morceaux") return null;
    const fossile = lus.fossiles.find((f) => f.clef === clef);
    if (fossile === undefined) return null;
    sortie.push({ fossile, avecQuoi: quoi });
  }
  return sortie.length === 0 ? null : sortie;
}

/** La carte d'une demande. */
function carteDeDemande(
  doc: Document,
  demandes: readonly DemandeLue[],
  lus: LesFossiles,
  decor: DecorDesFossiles,
): HTMLElement {
  const bloc = el(doc, "div", "wm-reveil");
  //  L'ESPÈCE D'UNE PAIRE N'EST CELLE D'AUCUNE DES DEUX MOITIÉS : c'est
  //  tout l'intérêt des quatre de Galar.
  const espece = demandes.length === 2
    ? especeDeLaPaire(lus, demandes[0].fossile.clef, demandes[1].fossile.clef)
    : demandes[0].fossile.espece;

  const tete = el(doc, "div", "wm-reveil__tete");
  tete.append(el(doc, "span", "wm-reveil__surtitre", "Laboratoire"));
  tete.append(el(doc, "p", "wm-reveil__titre", `Ramener ${espece} à la vie`));
  bloc.append(tete);

  const liste = el(doc, "ul", "wm-reveil__liste");
  for (const d of demandes) {
    const li = el(doc, "li", "wm-reveil__piece");
    //  LE DESSIN DIT CE QU'ON SORT : le fossile entier, ou ses trois
    //  morceaux empilés. C'est la même image que sur la planche, et
    //  c'est voulu — on reconnaît ce qu'on a cliqué.
    const cadre = el(doc, "span", "wm-reveil__cadre");
    const adresse = d.avecQuoi === "entier"
      ? decor.adresseDeFossile(d.fossile.clef, "entier")
      : decor.adresseDeFossile(d.fossile.clef, 1);
    if (adresse !== null) {
      const img = doc.createElement("img");
      img.src = adresse;
      img.alt = "";
      img.loading = "lazy";
      img.className = "wm-reveil__image";
      cadre.append(img);
    }
    li.append(cadre);
    const dit = el(doc, "span", "wm-reveil__dit");
    dit.append(el(doc, "span", "wm-reveil__nom", d.fossile.objet));
    dit.append(el(
      doc,
      "span",
      "wm-reveil__quoi",
      d.avecQuoi === "entier" ? "le fossile entier" : `${lus.morceauxParFossile} morceaux`,
    ));
    li.append(dit);
    liste.append(li);
  }
  bloc.append(liste);

  //  CE QUI SE PASSE ENSUITE, DIT AU JOUEUR. « le maître du jeu passe
  //  derrière » : sans cette ligne, il attend sans savoir quoi.
  bloc.append(el(
    doc,
    "p",
    "wm-reveil__suite",
    "Le Maître du Jeu passe derrière : les fossiles quittent ton sac au " +
      "moment où il valide.",
  ));
  return bloc;
}

/** Dessine les demandes de réveil de la page. Rend le nombre de cartes.
 *
 *  ON CHERCHE AUSSI DANS LES MARQUEURS DÉJÀ MASQUÉS. `marqueurs.ts`
 *  passe avant nous — il part dès le corps de la page, nous après la
 *  lecture de `data/fossiles.json` — et il enferme le marqueur dans un
 *  `<span hidden>`. Ne regarder que les nœuds de texte ne trouverait
 *  donc jamais rien sur une page réelle. */
export function dessinerLesDemandes(
  doc: Document,
  lus: LesFossiles,
  decor: DecorDesFossiles,
): number {
  let posees = 0;
  for (const corps of doc.querySelectorAll(".postbody .content")) {
    const masque = [...corps.querySelectorAll("span.wm-marqueur")]
      .find((s) => FORME.test(s.textContent ?? ""));
    const texte = masque?.textContent ?? corps.textContent ?? "";
    const demandes = lireLeMarqueur(texte, lus);
    if (demandes === null) continue;
    const carte = carteDeDemande(doc, demandes, lus, decor);

    if (masque !== undefined) {
      //  LE MARQUEUR RESTE DANS LE MESSAGE, caché dans la carte : c'est
      //  lui que le staff recopie, et le retirer de l'affichage le
      //  retirerait aussi d'une citation.
      carte.append(masque.cloneNode(true));
      masque.replaceWith(carte);
      posees += 1;
      continue;
    }
    const marcheur = doc.createTreeWalker(corps, 4 /* SHOW_TEXT */);
    let n = marcheur.nextNode();
    while (n !== null) {
      const brut = (n as Text).data;
      const trouve = FORME.exec(brut);
      if (trouve !== null) {
        const morceaux = doc.createDocumentFragment();
        const avant = brut.slice(0, trouve.index);
        const apres = brut.slice(trouve.index + trouve[0].length);
        if (avant !== "") morceaux.append(doc.createTextNode(avant));
        morceaux.append(carte);
        if (apres !== "") morceaux.append(doc.createTextNode(apres));
        (n as Text).replaceWith(morceaux);
        posees += 1;
        break;
      }
      n = marcheur.nextNode();
    }
  }
  return posees;
}
