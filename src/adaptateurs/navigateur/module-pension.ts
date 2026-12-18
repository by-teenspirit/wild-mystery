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
import {
  etatDuSejour,
  fragmentDeReprendre,
  fragmentDesConfies,
  groupesAConfier,
  type MaPension,
  phraseDesPlaces,
  placesRestantes,
  prixDeLaReprise,
} from "../../navigateur/pension-planche.ts";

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

/* ── LA PLANCHE DE DÉPÔT, ET LES BOUTONS DE REPRISE ───────────────── */
/*
    « Il faudrait pouvoir mettre les pokémons que l'on veut en pension,
    que ça vienne de l'équipe ou des boîtes. […] Du coup, pas de
    formulaire. Et quand on a mis un pokémon en pension, avoir un
    bouton pour le faire sortir. » — 14 décembre.

    CE QUI ÉTAIT LÀ : deux codebox. « Remplacez 1 par la case de votre
    équipe, de 1 à 6, où se trouve le Pokémon que vous déposez », et
    pour reprendre, un code sans argument qui prenait le plus ancien
    séjour — donc pas forcément celui qu'on voulait.

    LE JOUEUR CLIQUE, NOTRE JAVASCRIPT ÉCRIT, LE JOUEUR ENVOIE. La
    règle du projet ne bouge pas : le clic ouvre la page de réponse
    avec un fragment, et c'est le joueur qui appuie sur Envoyer.

    DES LIENS, PAS DES BOUTONS. Un `<a href>` s'ouvre dans un nouvel
    onglet au clic du milieu, se copie, et marche sans JavaScript côté
    navigation. La planche des fossiles fait pareil depuis le
    8 décembre.
*/

/** Où la planche de dépôt se pose. */
export const CIBLE_CONFIER = "[data-wm-pension-confier]";
/** Où les boutons de reprise se posent. */
export const CIBLE_REPRENDRE = "[data-wm-pension-reprendre]";

/** Ce que la planche a besoin de savoir pour dessiner. */
export type DecorDeLaPlanche = DecorDePension & {
  /** L'adresse de la page de réponse de CE sujet, fragment exclu. */
  readonly adresseDeReponse: string;
};

/** Pourquoi un pokémon ne peut pas partir, en français.
 *
 *  UN CODE N'EST PAS UNE PHRASE. `EN_COMBAT` dans l'écran ferait
 *  chercher ; « il est au combat » répond. Un code inconnu rend une
 *  phrase prudente plutôt que son propre texte — la base peut en
 *  ajouter un avant que ce fichier le sache. */
export function pourquoiPasLui(code: string): string {
  if (code === "EN_COMBAT") return "il est au combat";
  if (code === "DEJA_EN_PENSION") return "il est déjà en pension";
  return "il ne peut pas partir pour l'instant";
}

function vignette(
  doc: Document,
  decor: DecorDePension,
  especeId: number,
  nom: string,
): HTMLElement | null {
  const adresse = decor.spriteDEspece(especeId);
  if (adresse === null) return null;
  const img = doc.createElement("img");
  img.className = "wm-pension__sprite";
  img.src = adresse;
  //  L'ALTERNATIVE PORTE LE NOM : Forumactif remplit les alternatives
  //  vides avec le titre du sujet et le nom du fichier (relevé le
  //  18 novembre sur /t1000).
  img.alt = nom;
  img.loading = "lazy";
  img.width = 64;
  img.height = 64;
  return img;
}

/** Le nom qu'on montre : le surnom s'il y en a un, l'espèce sinon.
 *
 *  L'ESPÈCE NE DISPARAÎT PAS derrière un surnom — c'est le carnet qui
 *  a fixé cette règle, et un joueur qui appelle trois Pokémon
 *  « Bidule » doit pouvoir les distinguer. */
function nomDuPokemon(surnom: string | null, espece: string | null): string {
  const propre = surnom?.trim();
  if (propre === undefined || propre === "") return espece ?? "Pokémon";
  return espece === null ? propre : `${propre} (${espece})`;
}

/** La planche : mes Pokémon, rangés, cliquables.
 *
 *  SANS LAISSEZ-PASSER, LA LISTE EST VIDE et on le dit — un visiteur
 *  déconnecté ne doit pas lire « tu n'as aucun Pokémon », qui serait
 *  faux, mais « connecte-toi », qui est la raison. */
export function poserLaPlancheDeDepot(
  doc: Document,
  ma: MaPension,
  decor: DecorDeLaPlanche,
  nomDEspece: (especeId: number) => string | null,
  connecte: boolean,
): void {
  const cible = doc.querySelector<HTMLElement>(CIBLE_CONFIER);
  if (cible === null) return;
  cible.textContent = "";
  cible.classList.add("wm-pension__planche");

  if (!connecte) {
    cible.append(el(
      doc,
      "p",
      "wm-pension__mot",
      "Connecte ton carnet de bord pour déposer un Pokémon d'ici.",
    ));
    return;
  }

  const groupes = groupesAConfier(ma.aConfier);
  if (groupes.length === 0) {
    cible.append(el(
      doc,
      "p",
      "wm-pension__mot",
      "Tu n'as aucun Pokémon à confier pour l'instant.",
    ));
    return;
  }

  /*  ── LE PLAFOND VIENT DE LA BASE (17 décembre) ───────────────────

      Il y avait un `2` écrit ici, en plus de celui du déclencheur de
      la 0002 et de celui de `confier_un_pokemon` : trois exemplaires
      de la même règle, dont celui-ci partait en ligne séparément des
      deux autres. `pension_depots_max()` est la seule vérité depuis la
      0126, et `ma_pension` la rend.

      ET ON LE DIT AVANT DE CLIQUER. Le découvrir après avoir posté,
      c'est un message pour rien — et cinq minutes d'attente, puisque
      le Maître du Jeu ne passe que toutes les cinq minutes.

      `?? 1` QUAND LA BASE NE L'A PAS DIT : une base pas encore migrée
      ne rend pas `depotsMax`. Bloquer serait empêcher un dépôt
      légitime ; inventer deux serait réécrire la règle ici. Un à la
      fois, et la base tranche — avec sa phrase.  */
  const restantes = placesRestantes(ma) ?? 1;
  const plein = phraseDesPlaces(ma);
  if (plein !== null) {
    cible.append(el(doc, "p", "wm-pension__mot wm-pension__mot--fort", plein));
  }

  /*  ── LE CHOIX MULTIPLE ───────────────────────────────────────────

      « Comme les fossiles, on peut en déposer plusieurs. » Le panier
      du laboratoire coche puis valide depuis le 8 décembre ; le dépôt
      fait pareil, et pour la même raison — un clic par Pokémon, c'est
      un message par Pokémon, et le staff recevait trois sujets pour
      trois fossiles.

      UNE SEULE FAÇON DE FAIRE, MÊME QUAND IL NE RESTE QU'UNE PLACE :
      un lien direct quand il reste une place et une sélection quand il
      en reste deux, ce serait deux gestes à apprendre pour la même
      chose.  */
  const choisis = new Set<string>();
  const barre = el(doc, "div", "wm-pension__barre");
  const compte = el(doc, "span", "wm-pension__compte", "");
  const partir = el(doc, "button", "wm-pension__deposer", "Déposer") as HTMLButtonElement;
  partir.type = "button";

  const cartes: { readonly id: string; readonly bouton: HTMLButtonElement }[] = [];

  const rafraichir = () => {
    const n = choisis.size;
    partir.disabled = n === 0;
    partir.textContent = n === 0
      ? "Déposer"
      : n === 1
      ? "Déposer ce Pokémon"
      : `Déposer ces ${n} Pokémon`;
    //  CE QUI RESTE, EN TOUTES LETTRES. « 1 place sur 2 » dit à la fois
    //  ce qu'on peut faire et pourquoi on ne peut pas en faire plus,
    //  là où une carte simplement grisée ne dit ni l'un ni l'autre.
    compte.textContent = restantes === 0
      ? ""
      : n >= restantes
      ? `Tu as choisi le maximum : ${restantes} ${restantes > 1 ? "places" : "place"}.`
      : `Tu peux en choisir ${restantes - n} de plus.`;
    //  AU MAXIMUM, LES AUTRES SE FERMENT — mais pas celles qui sont
    //  déjà cochées : il faut pouvoir en décocher une pour en choisir
    //  une autre, sinon le seul recours est de recharger la page.
    for (const c of cartes) {
      const pris = choisis.has(c.id);
      c.bouton.setAttribute("aria-pressed", pris ? "true" : "false");
      c.bouton.classList.toggle("wm-pension__carte--choisie", pris);
      c.bouton.disabled = !pris && n >= restantes;
    }
  };

  partir.addEventListener("click", () => {
    if (choisis.size === 0) return;
    //  L'ORDRE EST CELUI DES COCHES, et le `Set` le garde. C'est lui
    //  que le marqueur portera, et c'est à lui que « le dépôt 2 a été
    //  refusé » renverra.
    location.href = decor.adresseDeReponse + fragmentDesConfies([...choisis]);
  });

  for (const g of groupes) {
    cible.append(el(doc, "p", "wm-pension__titre", g.titre));
    const ul = el(doc, "ul", "wm-pension__choix");
    for (const p of g.pokemon) {
      const li = el(doc, "li", "");
      const nom = nomDuPokemon(p.surnom, nomDEspece(p.especeId));
      const bloque = p.empeche !== null || restantes === 0;

      /*  BLOQUÉ : UN `<span>`, PAS UN BOUTON MORT. Un bouton désactivé
          se lit quand même comme quelque chose qu'on pourrait presser,
          et celui-ci ne le sera jamais tant que le Pokémon est au
          combat ou la pension pleine.

          DISPONIBLE : UN `<button>`, PLUS UN `<a>`. Une carte qui se
          coche et se décoche n'est pas une adresse — un lien aurait
          promis une page, et le clic du milieu en aurait ouvert une.  */
      const carte = el(doc, bloque ? "span" : "button", "wm-pension__carte");
      if (bloque) carte.classList.add("wm-pension__carte--bloquee");
      else {
        const b = carte as HTMLButtonElement;
        b.type = "button";
        b.setAttribute("aria-pressed", "false");
        b.addEventListener("click", () => {
          if (choisis.has(p.id)) choisis.delete(p.id);
          else if (choisis.size < restantes) choisis.add(p.id);
          rafraichir();
        });
        cartes.push({ id: p.id, bouton: b });
      }

      const img = vignette(doc, decor, p.especeId, nom);
      if (img !== null) carte.append(img);
      carte.append(el(doc, "span", "wm-pension__nom", nom));
      carte.append(el(doc, "span", "wm-pension__sous", `niv. ${p.niveau}`));
      if (p.empeche !== null) {
        carte.append(el(
          doc,
          "span",
          "wm-pension__sous wm-pension__sous--bloque",
          pourquoiPasLui(p.empeche),
        ));
      }
      li.append(carte);
      ul.append(li);
    }
    cible.append(ul);
  }

  //  LA BARRE EN DERNIER, sous les cartes : on choisit puis on valide,
  //  et un bouton posé au-dessus de ce qu'il valide se lit comme un
  //  titre.
  if (restantes > 0) {
    barre.append(compte, partir);
    cible.append(barre);
    rafraichir();
  }
}

/** Les séjours en cours, avec un bouton pour reprendre chacun.
 *
 *  UN BOUTON PAR SÉJOUR, et il nomme le Pokémon : « rendez-moi mon
 *  Pokémon » sans dire lequel prenait le plus ancien, et le joueur qui
 *  en a deux n'avait aucun moyen de choisir. */
export function poserLaReprise(
  doc: Document,
  ma: MaPension,
  decor: DecorDeLaPlanche,
  nomDEspece: (especeId: number) => string | null,
  connecte: boolean,
): void {
  const cible = doc.querySelector<HTMLElement>(CIBLE_REPRENDRE);
  if (cible === null) return;
  cible.textContent = "";
  cible.classList.add("wm-pension__reprises");

  if (!connecte) {
    cible.append(el(
      doc,
      "p",
      "wm-pension__mot",
      "Connecte ton carnet de bord pour reprendre un Pokémon d'ici.",
    ));
    return;
  }

  if (ma.sejours.length === 0) {
    cible.append(el(doc, "p", "wm-pension__mot", "Tu n'as aucun Pokémon en pension."));
    return;
  }

  const ul = el(doc, "ul", "wm-pension__choix");
  for (const s of ma.sejours) {
    const li = el(doc, "li", "");
    const nom = nomDuPokemon(s.surnom, nomDEspece(s.especeId));
    //  AILLEURS : on reprend son Pokémon là où on l'a laissé. Le
    //  montrer quand même répond à « pourquoi on me refuse le
    //  troisième ».
    const ici = s.reprenableIci && s.accepte;
    const carte = el(doc, ici ? "a" : "span", "wm-pension__carte");
    if (ici) {
      (carte as HTMLAnchorElement).href = decor.adresseDeReponse +
        fragmentDeReprendre(s.pensionId);
    } else {
      carte.classList.add("wm-pension__carte--bloquee");
    }

    const img = vignette(doc, decor, s.especeId, nom);
    if (img !== null) carte.append(img);
    carte.append(el(doc, "span", "wm-pension__nom", nom));
    carte.append(el(
      doc,
      "span",
      "wm-pension__sous",
      etatDuSejour(s, ma.joursParNiveau, ma.plafond),
    ));
    carte.append(el(
      doc,
      "span",
      "wm-pension__sous wm-pension__sous--prix",
      prixDeLaReprise(s),
    ));
    if (!s.reprenableIci) {
      carte.append(el(
        doc,
        "span",
        "wm-pension__sous wm-pension__sous--bloque",
        s.gerant === null ? "déposé dans une autre pension" : `chez ${s.gerant}`,
      ));
    }
    li.append(carte);
    ul.append(li);
  }
  cible.append(ul);
}
