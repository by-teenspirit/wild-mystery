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
  compteurDuSejour,
  type LignePensionnaire,
  type Pensionnaire,
  prochainEnClair,
  type RythmeDePension,
  tableauDesPensionnaires,
} from "../../navigateur/pension.ts";
import { type MesOeufs, type Noms, pourquoiPasEncore } from "../../navigateur/oeufs.ts";
import { carteDOeuf } from "./carte-d-oeuf.ts";
import {
  fragmentDEclore,
  fragmentDeLaDemande,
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
/** Ce qu'il faut pour poser le bouton de reprise sur une ligne.
 *
 *  ── POURQUOI IL REMONTE ICI (18 décembre) ───────────────────────────
 *
 *  Un pensionnaire à moi apparaissait DEUX FOIS sur la page : en haut
 *  dans la liste publique, et tout en bas dans une petite carte seule
 *  au milieu d'une rangée vide. Même Pokémon, même séjour, deux
 *  endroits, et il fallait descendre pour agir.
 *
 *  LA JONCTION EST `pensionId`, qui est des deux côtés : la liste
 *  publique vient de `pensionnaires_du_sujet`, la reprise de
 *  `ma_pension`, et elles ne se connaissent pas autrement. */
/** Les reprises du lecteur, rangées par identifiant de séjour. */
export type ReprisesParPension = ReadonlyMap<string, ReprisePossible>;

export type ReprisePossible = {
  /** Le séjour dont on parle. Il est déjà la clé de la map, mais la
   *  ligne du tableau reçoit la valeur seule — et elle en a besoin
   *  depuis que le lien emporte aussi les dépôts choisis. */
  readonly pensionId: string;
  /** L'adresse de la réponse pré-remplie, ou `null` si on ne peut pas
   *  reprendre d'ici. */
  readonly adresse: string | null;
  readonly prix: string;
  /** Pourquoi on ne peut pas reprendre d'ici, ou `null`. */
  readonly empeche: string | null;
};

export function ligneDuTableau(
  doc: Document,
  l: LignePensionnaire,
  decor: DecorDePension,
  reprise: ReprisePossible | null = null,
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
  /*  ── LE NIVEAU CONTRE LE NOM, PAS AU BOUT DE LA LIGNE ────────────

      Il vivait dans la colonne de droite, à toute la largeur du nom
      auquel il appartient. Collé en pastille, il se lit avec lui.  */
  const titre = el(doc, "p", "wm-pension__nom", l.nom);
  titre.append(el(
    doc,
    "span",
    "wm-pension__pastille",
    l.niveauxGagnes === 0 ? `Niv. ${l.niveauAuDepot}` : `Niv. ${l.niveauAuDepot} → ${l.niveau}`,
  ));
  corps.append(titre);
  //  L'ESPÈCE N'EST PAS RÉPÉTÉE quand elle sert déjà de nom : « Pikachu
  //  / Pikachu » sur deux lignes se lit comme une erreur d'affichage.
  if (l.espece !== l.nom && l.espece !== "") {
    corps.append(el(doc, "p", "wm-pension__espece", l.espece));
  }
  corps.append(el(doc, "p", "wm-pension__dresseur", l.pseudo));
  if (l.jauge !== null) {
    const barre = el(doc, "div", "wm-pension__jauge");
    if (l.jauge.quoi === "niveaux") {
      barre.classList.add("wm-pension__jauge--niveaux");
    }
    //  LA PART EST CALCULÉE DANS LE DOMAINE, pas ici : la barre et la
    //  phrase d'à côté sortent des mêmes nombres, donc elles ne
    //  peuvent pas se contredire.
    const part = l.jauge.sur <= 0 ? 0 : (l.jauge.fait / l.jauge.sur) * 100;
    const dedans = doc.createElement("i");
    dedans.style.width = `${Math.max(0, Math.min(100, part))}%`;
    barre.append(dedans);
    barre.setAttribute("role", "img");
    barre.setAttribute("aria-label", prochainEnClair(l));
    corps.append(barre);
  }
  li.append(corps);

  /*  ── LA COLONNE NE DIT PLUS QUE LE TEMPS ────────────────────────

      Elle portait le niveau, la durée et le gain, sur trois lignes de
      gris. Le niveau est passé en pastille contre le nom, et la durée
      est devenue la barre : il ne reste que le compteur et ce qui
      arrive ensuite.  */
  const etat = el(doc, "div", "wm-pension__etat");
  etat.append(el(doc, "p", "wm-pension__compteur", compteurDuSejour(l)));
  etat.append(el(doc, "p", "wm-pension__gain", prochainEnClair(l)));
  li.append(etat);

  /*  ── ET LA REPRISE, QUAND C'EST LE MIEN ──────────────────────────

      La colonne n'apparaît que pour les séjours du lecteur : sur la
      ligne de quelqu'un d'autre, il n'y a rien à proposer, et la
      grille reste à trois colonnes.  */
  if (reprise !== null) {
    li.classList.add("wm-pension__ligne--mienne");
    const coin = el(doc, "div", "wm-pension__reprendre");
    if (reprise.adresse === null) {
      coin.append(
        el(doc, "span", "wm-pension__bouton wm-pension__bouton--bloque", "Reprendre"),
      );
    } else {
      const lien = doc.createElement("a");
      lien.className = "wm-pension__bouton";
      lien.href = reprise.adresse;
      lien.textContent = "Reprendre";
      /*  L'IDENTIFIANT RESTE SUR LE LIEN (22 décembre). La section du
          dessous réécrit cette adresse à chaque coche pour y joindre
          les dépôts choisis : « en un seul message je puisse reprendre
          un pokémon et en déposer un autre ». Elle a besoin de savoir
          de quel séjour parle ce lien, et le relire depuis le
          fragment serait lire sa propre écriture.  */
      lien.dataset.wmPension = reprise.pensionId;
      coin.append(lien);
    }
    const sous = el(doc, "p", "wm-pension__sous-bouton", reprise.empeche ?? reprise.prix);
    //  CE QUE DIT CETTE LIGNE QUAND RIEN N'EST COCHÉ, pour pouvoir y
    //  revenir quand on décoche tout.
    sous.dataset.wmSeul = reprise.empeche ?? reprise.prix;
    coin.append(sous);
    li.append(coin);
  }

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
  /** Les séjours du lecteur, pour poser le bouton sur SES lignes.
   *  `null` quand le carnet n'est pas connecté : la liste reste
   *  publique et purement informative. */
  miens: ReprisesParPension | null = null,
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
  for (const l of lignes) {
    ul.append(ligneDuTableau(doc, l, decor, miens?.get(l.pensionId) ?? null));
  }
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
  if (code === "AU_MARCHE") return "il est au marché";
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
    joindreAuxReprises();
  };

  /*  ── LE LIEN « REPRENDRE » EMPORTE CE QUI EST COCHÉ ────────────────

      « est-ce que tu peux faire en sorte qu'en un seul message je
      puisse reprendre un pokémon et en déposer un autre si je
      veux ? » — 22 décembre 2026.

      PAS DE TROISIÈME BOUTON. On aurait pu ajouter « Reprendre et
      déposer » à côté des deux autres ; ce serait un geste de plus à
      apprendre pour une chose que les deux existants savent déjà
      faire. Alors c'est le lien du séjour qui grossit : il part avec
      la reprise seule, ou avec la reprise ET les dépôts cochés.

      ET IL LE DIT. Une adresse qui change en silence ferait poster
      autre chose que ce qu'on croyait demander — c'est exactement le
      défaut qu'on a passé la semaine à réparer. La ligne sous le
      bouton annonce donc ce qu'il emmène.

      ON ÉCRIT DANS LE DOM DE L'AUTRE SECTION, et c'est le point
      discutable. Les séjours sont en haut, les cartes en bas, et les
      deux sont construits par deux fonctions qui ne se connaissent
      pas. Passer un rappel de l'une à l'autre demanderait de les faire
      se connaître pour de bon ; les estampilles `data-wm-pension` les
      laissent étrangères, au prix d'un `querySelectorAll`. */
  const joindreAuxReprises = () => {
    const pris = [...choisis];
    for (const lien of doc.querySelectorAll("a.wm-pension__bouton[data-wm-pension]")) {
      const a = lien as HTMLAnchorElement;
      const pensionId = a.dataset.wmPension;
      if (pensionId === undefined) continue;
      a.href = decor.adresseDeReponse +
        fragmentDeLaDemande({ reprendre: pensionId, confier: pris });
      const sous = a.closest(".wm-pension__reprendre")
        ?.querySelector(".wm-pension__sous-bouton") as HTMLElement | null;
      if (sous === null || sous === undefined) continue;
      const seul = sous.dataset.wmSeul ?? sous.textContent ?? "";
      sous.textContent = pris.length === 0
        ? seul
        : `${seul} — et dépose ${
          pris.length === 1 ? "le Pokémon choisi" : `les ${pris.length} choisis`
        }`;
    }
  };

  partir.addEventListener("click", () => {
    if (choisis.size === 0) return;
    //  L'ORDRE EST CELUI DES COCHES, et le `Set` le garde. C'est lui
    //  que le marqueur portera, et c'est à lui que « le dépôt 2 a été
    //  refusé » renverra.
    location.href = decor.adresseDeReponse + fragmentDesConfies([...choisis]);
  });

  /*  ── LES ONGLETS ET LA RECHERCHE (18 décembre) ───────────────────

      « Comment est l'affichage du sujet si j'ai beaucoup de pokémons
      dans chaque boîte ? » — mesuré avant de répondre : six cartes
      font 487 px, trente en font 2 044, et huit boîtes de trente en
      font 15 854, soit dix-huit écrans de téléphone, avec la barre
      « Déposer » tout en bas. Rien ne débordait, rien n'était coupé,
      et c'était inutilisable au-delà d'une boîte.

      LES DEUX, ET PAS L'UN OU L'AUTRE : « j'aime bien mettre les
      onglets de boîte + la recherche ». Ils ne servent pas à la même
      chose — l'onglet pour parcourir, la recherche pour retrouver un
      nom qu'on a en tête sans savoir où il est rangé.

      ── TOUT EST CONSTRUIT UNE FOIS, PUIS MONTRÉ OU CACHÉ ────────────

      Et c'est la décision qui compte ici. Reconstruire les cartes à
      chaque onglet perdrait la sélection — or on dépose justement un
      Pokémon de l'équipe ET un de la boîte 4, ce qui demande de
      changer d'onglet entre les deux coches. Les boutons gardent donc
      leur identité, et seule leur visibilité bouge.  */
  const onglets = el(doc, "div", "wm-pension__onglets");
  const chercher = doc.createElement("input");
  chercher.type = "search";
  chercher.className = "wm-pension__chercher";
  chercher.placeholder = "Chercher un Pokémon";
  //  PAS DE `<label>` VISIBLE : la planche vit dans un message de
  //  forum, où une étiquette de plus ferait une ligne de plus. Le nom
  //  accessible est porté par l'attribut, qui ne prend pas de place.
  chercher.setAttribute("aria-label", "Chercher un Pokémon à confier");

  let ongletOuvert = groupes[0].titre;
  let filtre = "";

  type Rangee = {
    readonly titre: string;
    readonly nom: string;
    readonly li: HTMLElement;
    readonly groupe: HTMLElement;
  };
  const rangees: Rangee[] = [];
  const boutonsDOnglet: { readonly titre: string; readonly b: HTMLButtonElement }[] = [];
  const blocs: { readonly titre: string; readonly bloc: HTMLElement }[] = [];

  /*  SANS RIEN À MONTRER, ON LE DIT. Une recherche qui ne rend rien
      laisse sinon une planche vide, et on cherche ce qu'on a cassé. */
  const bredouille = el(
    doc,
    "p",
    "wm-pension__mot wm-pension__mot--vide",
    "Aucun Pokémon de ce nom.",
  );
  bredouille.hidden = true;

  const montrer = () => {
    const cherche = filtre.trim().toLowerCase();
    let vus = 0;
    for (const r of rangees) {
      //  LA RECHERCHE TRAVERSE LES ONGLETS : un nom qu'on tape sans
      //  savoir dans quelle boîte il est rangé n'aurait aucun sens
      //  s'il fallait d'abord trouver la bonne boîte.
      const pris = cherche === ""
        ? r.titre === ongletOuvert
        : r.nom.toLowerCase().includes(cherche);
      r.li.hidden = !pris;
      if (pris) vus += 1;
    }
    for (const g of blocs) {
      const dedans = rangees.some((r) => r.groupe === g.bloc && !r.li.hidden);
      g.bloc.hidden = !dedans;
    }
    for (const o of boutonsDOnglet) {
      //  PENDANT UNE RECHERCHE, AUCUN ONGLET N'EST « OUVERT » : en
      //  laisser un allumé dirait que la liste vient de lui, alors
      //  qu'elle vient de partout.
      o.b.setAttribute(
        "aria-pressed",
        cherche === "" && o.titre === ongletOuvert ? "true" : "false",
      );
    }
    bredouille.hidden = vus > 0;
  };

  for (const g of groupes) {
    const b = el(doc, "button", "wm-pension__onglet") as HTMLButtonElement;
    b.type = "button";
    //  LE COMPTE EST DANS L'ONGLET : « Boîte 4 · 12 » dit où regarder
    //  avant d'y aller, et c'est la leçon des onglets du carnet —
    //  « je suis pas très fan de l'affichage des onglets des boîtes »,
    //  14 décembre, où le mot « Boîte » répété quinze fois disait
    //  moins que le chiffre.
    b.append(el(doc, "span", "wm-pension__onglet-nom", g.titre));
    b.append(el(doc, "span", "wm-pension__onglet-compte", String(g.pokemon.length)));
    b.addEventListener("click", () => {
      ongletOuvert = g.titre;
      //  CHANGER D'ONGLET EFFACE LA RECHERCHE : sinon on clique sur
      //  « Boîte 4 » et il ne se passe rien, parce qu'un filtre posé
      //  plus tôt masque tout.
      if (chercher.value !== "") chercher.value = "";
      filtre = "";
      montrer();
    });
    boutonsDOnglet.push({ titre: g.titre, b });
    onglets.append(b);
  }

  chercher.addEventListener("input", () => {
    filtre = chercher.value;
    montrer();
  });

  //  UN SEUL GROUPE : PAS D'ONGLETS. Un onglet unique n'est pas un
  //  choix, c'est un titre qui se déguise en bouton.
  const tete = el(doc, "div", "wm-pension__entete");
  if (groupes.length > 1) tete.append(onglets);
  //  LA RECHERCHE N'APPARAÎT QUE QUAND IL Y A DE QUOI CHERCHER. Sur
  //  six Pokémon, elle coûte une ligne et ne fait rien gagner.
  if (ma.aConfier.length > 12) tete.append(chercher);
  if (tete.children.length > 0) cible.append(tete);

  for (const g of groupes) {
    const bloc = el(doc, "div", "wm-pension__groupe");
    //  LE TITRE RESTE, même avec les onglets : pendant une recherche,
    //  c'est lui qui dit d'où vient chaque résultat.
    bloc.append(el(doc, "p", "wm-pension__titre", g.titre));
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
      rangees.push({ titre: g.titre, nom, li, groupe: bloc });
    }
    bloc.append(ul);
    blocs.push({ titre: g.titre, bloc });
    cible.append(bloc);
  }
  cible.append(bredouille);
  montrer();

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
/** Les reprises du lecteur, prêtes à poser sur les lignes du tableau.
 *
 *  ── CE QUI DÉCIDE DE L'ÉTAT DU BOUTON ───────────────────────────────
 *
 *  · pas encore pris par la pension → rien à reprendre, on le dit ;
 *  · déposé ailleurs                → le bouton est mort, et il dit où ;
 *  · sinon                          → un lien vers la réponse remplie.
 *
 *  C'EST LA MÊME LECTURE QUE L'ANCIENNE CARTE, déplacée telle quelle :
 *  `reprenableIci && accepte` était déjà la condition du lien, et
 *  `prixDeLaReprise` déjà la phrase du dessous. */
export function reprisesDuLecteur(
  ma: MaPension,
  decor: DecorDeLaPlanche,
): ReprisesParPension {
  const par = new Map<string, ReprisePossible>();
  for (const s of ma.sejours) {
    const ici = s.reprenableIci && s.accepte;
    par.set(s.pensionId, {
      pensionId: s.pensionId,
      adresse: ici ? decor.adresseDeReponse + fragmentDeReprendre(s.pensionId) : null,
      //  LE RYTHME ET LE PLAFOND VIENNENT DE `ma_pension` : le prix
      //  dépend des jours facturés, qui s'arrêtent au plafond.
      prix: prixDeLaReprise(s, ma.joursParNiveau, ma.plafond),
      empeche: ici
        ? null
        : !s.accepte
        ? "pas encore pris par la pension"
        : s.gerant === null
        ? "déposé dans une autre pension"
        : `chez ${s.gerant}`,
    });
  }
  return par;
}

/** La section « Rendez-moi mon Pokémon ».
 *
 *  ── ELLE NE PORTE PLUS LES BOUTONS (18 décembre) ────────────────────
 *
 *  Elle dessinait une carte par séjour : sprite, nom, état, prix. Les
 *  mêmes Pokémon étaient déjà listés en haut de page, dans le tableau
 *  des pensionnaires — même séjour, deux endroits, et il fallait
 *  descendre pour agir.
 *
 *  LES BOUTONS SONT REMONTÉS SUR LA LIGNE. Cette section garde son
 *  texte, qui explique ce que la reprise fait et ce qu'elle coûte, et
 *  dit où aller. Ce qui ne demande pas d'explication — le bouton — est
 *  là où se trouve déjà le Pokémon.
 *
 *  ELLE NE DISPARAÎT PAS pour autant : un carnet déconnecté ou un
 *  joueur sans pensionnaire n'aurait, sinon, aucune réponse à « et moi,
 *  comment je reprends le mien ? ». */
export function poserLaReprise(
  doc: Document,
  ma: MaPension,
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
  //  ON DIT COMBIEN ET OÙ. « Le bouton est plus haut » sans dire
  //  combien laisserait chercher lequel.
  cible.append(el(
    doc,
    "p",
    "wm-pension__mot",
    ma.sejours.length === 1
      ? "Ton Pokémon en pension est dans la liste en haut de ce sujet, avec son bouton de reprise."
      : `Tes ${ma.sejours.length} Pokémon en pension sont dans la liste en haut de ce sujet, chacun avec son bouton de reprise.`,
  ));
}

/** Les œufs du lecteur, sous la planche de dépôt, chacun avec son
 *  bouton « Faire éclore » — ou la raison pour laquelle il n'en a pas.
 *
 *  « affiche les oeufs dans mes boîtes + dans la pension pour pouvoir
 *  les faire éclore de là-bas » — 22 décembre 2026. */
export function poserLesOeufsALaPension(
  doc: Document,
  mes: MesOeufs,
  noms: Noms,
  decor: DecorDeLaPlanche,
  connecte: boolean,
): void {
  const cible = doc.querySelector<HTMLElement>(CIBLE_CONFIER);
  if (cible === null || !connecte || mes.oeufs.length === 0) return;
  const bloc = el(doc, "div", "wm-pension__oeufs");
  bloc.append(el(doc, "p", "wm-pension__titre", "Tes œufs"));
  const ul = el(doc, "ul", "wm-pension__oeufs-liste");
  for (const o of mes.oeufs) {
    const li = el(doc, "li", "");
    li.append(carteDOeuf(doc, o, noms));
    const pas = pourquoiPasEncore(o, mes);
    if (pas === null) {
      const lien = doc.createElement("a");
      lien.className = "wm-pension__bouton";
      lien.dataset.wmEclore = o.id;
      lien.href = decor.adresseDeReponse + fragmentDEclore(o.id);
      lien.textContent = "Faire éclore";
      li.append(lien);
    } else {
      li.append(el(doc, "span", "wm-pension__sous wm-pension__sous--bloque", pas));
    }
    ul.append(li);
  }
  bloc.append(ul);
  cible.append(bloc);
}
