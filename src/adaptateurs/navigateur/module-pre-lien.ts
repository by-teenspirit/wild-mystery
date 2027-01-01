/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  Le formulaire du pré-lien, posé sur la page de réponse du forum
//  des pré-liens.
//
//  « Ce serait bien d'avoir la même chose que pour le modèle de
//  présentation : pouvoir avoir un formulaire et l'éditer comme on
//  veut. » — 3 décembre.
//
//  COUVERT PAR : outils/pre-liens.mjs
//
//  ── « LA MÊME CHOSE QUE » : LES CINQ RÈGLES REPRISES TELLES QUELLES ─
//
//  Ce fichier est le frère de `module-fiche.ts`, et ce n'est pas une
//  ressemblance de surface : ce sont ses cinq décisions, reprises
//  parce qu'elles ont déjà été discutées une fois.
//
//   1. IL SE POSE EN JAVASCRIPT. Le gabarit `posting_body` n'est pas
//      touché : un gabarit modifié se recolle à la main, et chaque
//      recollage est une occasion de perdre un bloc.
//
//   2. L'ÉDITEUR EST LE PRÉ-LIEN, pas un formulaire à côté. `publier`
//      rend le VRAI bloc, avec la vraie feuille, et chacune de ses
//      valeurs devient une zone où l'on écrit, là où elle se trouve.
//      Il n'y a donc pas deux mises en page qui pourraient diverger.
//
//   3. IL ÉCRIT LE MESSAGE, IL NE LE POSTE PAS. Le joueur garde son
//      bouton « Envoyer ». **Aucun robot ne poste à sa place.**
//
//   4. IL S'ARRÊTE DÈS QU'IL NE RECONNAÎT PLUS LE MESSAGE. Le
//      formulaire réécrit le message ENTIER à chaque frappe : sur un
//      message qu'il n'a pas écrit, ce serait effacer le travail de
//      quelqu'un sans le lui demander. À l'ouverture, on ne se pose
//      pas ; en cours de route, on rend le bloc d'édition.
//
//   5. AUCUN BOUTON DE SORTIE, parce qu'un bouton qui ne mène nulle
//      part est pire que pas de bouton : on ne se pose pas sur un
//      message inconnu, et l'arrêt rend le bloc de lui-même.
//
//  ── CE QUI CHANGE, ET C'EST LE MODÈLE ──────────────────────────────
//
//  Un pré-lien a DEUX formes, et on en change en cours de route. Le
//  classique porte un personnage — avatar, identité, caractère —, le
//  groupe n'en porte aucun. Basculer ne doit rien effacer : l'état de
//  l'écran garde tout, et `publier` n'écrit que ce que le modèle
//  affiche. C'est la même séparation que la case « Groupe Ombre » de
//  la fiche de présentation.
// ════════════════════════════════════════════════════════════════════

import { poserLaBarreDeBalises, zoneRiche } from "./barre-de-balises.ts";
import {
  COLONNES,
  type Colonnes,
  IDENTITE,
  inviteDe,
  INVITES,
  lirePreLien,
  type Modele,
  type Moment,
  personneVide,
  type PreLien,
  preLienVide,
  publier,
  ressembleAUnPreLien,
} from "../../navigateur/pre-lien.ts";
import type { Brouillon } from "./editeur.ts";

export type DependancesDuPreLien = {
  readonly doc: Document;
  readonly brouillon: Brouillon;
};

const ID = "wm-prelien";

/** Les zones qui acceptent des balises de mise en forme, et reçoivent
 *  donc la barre d'outils. Les autres sont des lignes : un nom en gras
 *  dans une liste de liens ferait une liste qui crie. */
/*  ── LA DESCRIPTION D'UN LIEN N'EN A PLUS ─────────────────────────

    « Les liens, j'aimerais les éditer de la même manière qu'ils vont
    s'afficher. » — 3 décembre, et c'est incompatible avec une barre
    d'outils.

    Le bloc de lien ne fait pas plus que son image : c'est la toute
    première contrainte qu'elle a posée dessus. Une barre de vingt
    boutons dedans prend soixante pixels sur cent seize, et la
    description se retrouve dans une fente de trois lignes — mesuré
    sur la photo du harnais. Des deux règles, celle qu'on garde est la
    sienne.

    LE TEXTE RESTE RICHE : les balises de mise en forme s'écrivent à
    la main, comme dans n'importe quel message du forum. C'est la
    barre qui part, pas la possibilité. */
const BALISEES = new Set(["h-texte", "m-texte", "caractere", "attentes"]);

/** Les zones qui portent une adresse d'image. Taper dedans doit
 *  montrer l'image tout de suite — c'est ce qui manquait. */
const ADRESSES = new Set(["avatar", "p-image", "m-image"]);

/** Deux pré-liens portent-ils les mêmes valeurs ?
 *
 *  `JSON.stringify` suffit et ne ment pas : un `PreLien` n'est fait que
 *  de chaînes, de booléens, de tableaux et d'objets littéraux,
 *  construits dans le même ordre par `preLienVide` et `lirePreLien`.
 *  Aucune date, aucune `Map`, aucun `undefined`. */
export function memePreLien(a: PreLien, b: PreLien): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function el<T extends HTMLElement>(
  doc: Document,
  balise: string,
  classe: string,
  texte?: string,
): T {
  const e = doc.createElement(balise) as T;
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/*  CE QU'ON RETIRE DE L'APERÇU, ET SEULEMENT DE L'APERÇU.

    Le rendre, c'est l'exécuter. Le texte vient du joueur lui-même,
    dans sa propre page : il n'y a personne à protéger de lui, et ce
    n'est pas une barrière de sécurité. C'est une barrière contre
    l'ACCIDENT — un `<script>` collé depuis un tutoriel, une
    `<iframe>` recopiée d'un générateur de bannières, et la page de
    réponse casse au milieu de la rédaction. Ce qui part dans le
    message n'est pas touché : c'est le filtre de Forumactif qui en
    décide, comme pour n'importe quel message. */
const HORS_APERCU = "script, iframe, object, embed, link, meta, base, form";

export function pourLApercu(doc: Document, html: string): DocumentFragment {
  const gabarit = doc.createElement("template");
  gabarit.innerHTML = html;
  for (const e of gabarit.content.querySelectorAll(HORS_APERCU)) e.remove();
  for (const e of gabarit.content.querySelectorAll("*")) {
    for (const a of [...e.attributes]) {
      if (/^on/i.test(a.name)) e.removeAttribute(a.name);
    }
  }
  return gabarit.content;
}

/** Le texte d'une zone, sans les `<br>` que le navigateur y laisse. */
function lu(z: HTMLElement): string {
  return (z.textContent ?? "").replace(/ /g, " ").trim() === ""
    ? ""
    : (z.innerText ?? z.textContent ?? "");
}

function boutonPlat(doc: Document, texte: string, quoi: () => void): HTMLButtonElement {
  const b = el<HTMLButtonElement>(doc, "button", "wmp-form__bouton", texte);
  b.type = "button";
  b.addEventListener("click", quoi);
  return b;
}

/** Un bouton qui dit s'il est enfoncé.
 *
 *  `aria-pressed` ET PAS UNE CLASSE, pour la même raison que les deux
 *  onglets du modèle : c'est l'attribut qui porte le sens, un lecteur
 *  d'écran l'annonce, et la feuille s'y accroche. Une classe aurait
 *  demandé les deux. */
function boutonChoix(
  doc: Document,
  texte: string,
  choisi: boolean,
  quoi: () => void,
): HTMLButtonElement {
  const b = boutonPlat(doc, texte, quoi);
  b.setAttribute("aria-pressed", String(choisi));
  return b;
}

/*  ── UN VRAI BOUTON, AVEC UNE ICÔNE ────────────────────────────────

    « Le bouton ajouter un lien : fais un vrai bouton avec une icône. »
    — 3 décembre. C'était un `boutonPlat` de plus, dans la même rangée
    grise que « image ronde » et « retirer » : rien ne disait que
    celui-là ajoutait quelque chose.

    L'ICÔNE EST DESSINÉE, pas une police d'icônes ni une image. Deux
    traits pour un plus, une croix pour une suppression : c'est tout
    ce qu'il faut, ça suit la couleur du texte, et ça ne demande
    aucune requête. Même raison que les chevrons de la FAQ. */
function plusDessine(doc: Document): SVGSVGElement {
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const d of ["M8 3.5v9", "M3.5 8h9"]) {
    const t = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    t.setAttribute("d", d);
    t.setAttribute("stroke", "currentColor");
    t.setAttribute("stroke-width", "1.6");
    t.setAttribute("stroke-linecap", "round");
    svg.append(t);
  }
  return svg;
}

function croixDessinee(doc: Document): SVGSVGElement {
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  for (const d of ["M4.5 4.5l7 7", "M11.5 4.5l-7 7"]) {
    const t = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    t.setAttribute("d", d);
    t.setAttribute("stroke", "currentColor");
    t.setAttribute("stroke-width", "1.6");
    t.setAttribute("stroke-linecap", "round");
    svg.append(t);
  }
  return svg;
}

function boutonAjouter(doc: Document, texte: string, quoi: () => void): HTMLButtonElement {
  const b = el<HTMLButtonElement>(doc, "button", "wmp-form__ajouter");
  b.type = "button";
  b.append(plusDessine(doc), doc.createTextNode(texte));
  b.addEventListener("click", quoi);
  return b;
}

/** La croix en haut à droite d'un bloc.
 *
 *  « Le bouton retirer : fais un vrai bouton avec une croix en haut à
 *  droite et enlève le mot "supprimer". » Le mot part de l'écran, pas
 *  de l'étiquette accessible : une croix sans nom ne se lit pas à
 *  voix haute. */
function boutonCroix(doc: Document, titre: string, quoi: () => void): HTMLButtonElement {
  const b = el<HTMLButtonElement>(doc, "button", "wmp-form__croix");
  b.type = "button";
  b.title = titre;
  b.setAttribute("aria-label", titre);
  b.append(croixDessinee(doc));
  b.addEventListener("click", quoi);
  return b;
}

/*  ── LA CONFIRMATION, ET POURQUOI PAS `confirm()` ──────────────────

    « Une pop-up de confirmation : êtes-vous sûr de vouloir supprimer
    ce lien ? » — 3 décembre.

    `window.confirm` aurait fait l'affaire en une ligne. On ne s'en
    sert pas : il bloque la page entière, il sort dans la langue et la
    police du navigateur au milieu d'un forum habillé, et sur
    téléphone il s'affiche tout en haut de l'écran, loin du bloc qu'on
    supprime.

    `<dialog>` AVEC `showModal` EST LA MÊME CHOSE, EN MIEUX : le
    navigateur gère le fond, le piège du clavier et la touche Échap,
    la feuille gère le reste. Il est créé une fois et réutilisé —
    un `<dialog>` par bloc de lien ferait six nœuds pour un seul clic
    possible à la fois. */
export function poserLaConfirmation(doc: Document): {
  readonly nœud: HTMLElement;
  demander(question: string, oui: () => void): void;
} {
  const boite = el<HTMLElement>(doc, "dialog", "wmp-form__confirme");
  const texte = el(doc, "p", "wmp-form__confirme-dit");
  const rangee = el(doc, "div", "wmp-form__confirme-boutons");
  const non = el<HTMLButtonElement>(doc, "button", "wmp-form__bouton", "Annuler");
  non.type = "button";
  const oui = el<HTMLButtonElement>(doc, "button", "wmp-form__bouton wmp-form__bouton--danger");
  oui.type = "button";
  oui.textContent = "Supprimer";
  rangee.append(non, oui);
  boite.append(texte, rangee);

  let fait: (() => void) | null = null;
  const fermer = (): void => {
    fait = null;
    //  `close` N'EXISTE PAS PARTOUT : le harnais monte un vrai
    //  Chromium, mais un navigateur sans `<dialog>` rendrait un
    //  `HTMLUnknownElement`, et l'appel jetterait au milieu d'une
    //  suppression. On retombe alors sur l'attribut.
    const b = boite as HTMLElement & { close?: () => void };
    if (typeof b.close === "function") b.close();
    else boite.removeAttribute("open");
  };
  non.addEventListener("click", fermer);
  oui.addEventListener("click", () => {
    const quoi = fait;
    fermer();
    quoi?.();
  });
  boite.addEventListener("cancel", () => {
    fait = null;
  });

  return {
    nœud: boite,
    demander(question: string, quoi: () => void): void {
      fait = quoi;
      texte.textContent = question;
      const b = boite as HTMLElement & { showModal?: () => void };
      if (typeof b.showModal === "function") b.showModal();
      else boite.setAttribute("open", "");
      non.focus();
    },
  };
}

export function poserLePreLien(d: DependancesDuPreLien): boolean {
  const { doc, brouillon } = d;
  const boite = doc.querySelector<HTMLElement>("#postingbox");
  if (boite === null || doc.getElementById(ID) !== null) return false;

  //  ── UN MESSAGE QU'ON NE RECONNAÎT PAS, ON NE S'Y POSE PAS ──────
  //
  //  Pour repartir d'un pré-lien neuf, le joueur vide son message :
  //  c'est explicite, et réversible tant qu'il n'a pas envoyé.
  const avant = brouillon.lire().trim();
  if (avant !== "" && !ressembleAUnPreLien(avant)) return false;
  const lue: PreLien = avant === "" ? preLienVide() : lirePreLien(avant);

  //  ── L'ÉTAT DE L'ÉCRAN N'EST PAS L'ÉTAT DU MESSAGE ──────────────
  //
  //  Le groupe n'affiche ni avatar, ni identité, ni caractère. Mais
  //  qui bascule du classique au groupe et revient doit retrouver ce
  //  qu'il avait tapé : `vue` porte tout, `publier` n'écrit que ce
  //  que le modèle montre.
  let vue: PreLien = lue;

  //  LES DEUX FORMES DE L'HISTOIRE SE GARDENT CÔTE À CÔTE : basculer
  //  de la chronologie au pavé et revenir ne doit rien effacer.
  const garde: { pave: string; moments: readonly Moment[] } = {
    pave: lue.histoire.mode === "pave" ? lue.histoire.texte : "",
    moments: lue.histoire.mode === "chronologie" ? lue.histoire.moments : [],
  };

  //  CE QU'ON A ÉCRIT EN DERNIER, pour reconnaître une retouche à la
  //  main. La chaîne vide veut dire « rien écrit encore ».
  let dernier = "";
  let arrete = false;

  const cadre = el(doc, "div", "wmp-form");
  cadre.id = ID;
  const dit = el(doc, "p", "wmp-form__dit");
  dit.setAttribute("role", "status");
  const leBloc = el(doc, "div", "wmp-form__bloc");

  const rendre = () => brouillon.lire();

  const ecrire = (): void => {
    if (arrete) return;
    const actuel = rendre();
    //  ── LA GARDE : ON NE RÉÉCRIT PAS PAR-DESSUS UNE RETOUCHE ─────
    //
    //  ON COMPARE LE PRÉ-LIEN RELU, PAS LA CHAÎNE. Une comparaison au
    //  caractère près serait la plus fragile : sceditor est un
    //  éditeur WYSIWYG, et rien ne promet qu'il rende EXACTEMENT le
    //  HTML qu'on lui a donné. La garde se déclencherait dès la
    //  seconde frappe, sur un message que personne n'a touché.
    if (
      dernier !== "" && actuel.trim() !== "" &&
      !memePreLien(lirePreLien(actuel), lirePreLien(dernier))
    ) {
      arrete = true;
      boite.hidden = false;
      dit.textContent =
        "Le message a été modifié à la main : le formulaire s'arrête et te rend le bloc d'édition.";
      return;
    }
    const html = publier(vue);
    dernier = html;
    brouillon.ecrire(html);
  };

  // ── les zones ────────────────────────────────────────────────────

  /** Pose une valeur dans l'état, puis écrit. `rang` sert aux champs
   *  qui existent plusieurs fois : les blocs de lien, les moments. */
  const poser = (clef: string, rang: number, valeur: string): void => {
    if (clef === "titre") {
      vue = { ...vue, titre: valeur };
      suivreLeTitre(valeur);
    } else if (clef === "soustitre") vue = { ...vue, sousTitre: valeur };
    else if (clef === "avatar") vue = { ...vue, avatar: valeur };
    else if (clef === "caractere") vue = { ...vue, caractere: valeur };
    else if (clef === "attentes") vue = { ...vue, attentes: valeur };
    else if (clef === "h-texte") {
      garde.pave = valeur;
      vue = { ...vue, histoire: { mode: "pave", texte: valeur } };
    } else if (clef.startsWith("m-")) {
      if (vue.histoire.mode !== "chronologie") return;
      const champ = clef.slice(2) as keyof Moment;
      const moments = vue.histoire.moments.map((m, i) =>
        i === rang ? { ...m, [champ]: valeur } : m
      );
      garde.moments = moments;
      vue = { ...vue, histoire: { mode: "chronologie", moments } };
    } else if (clef === "avatar-credit") vue = { ...vue, avatarCredit: valeur };
    else if (clef.startsWith("p-")) {
      const champ = {
        "p-image": "image",
        "p-nom": "nom",
        "p-intitule": "intitule",
        "p-description": "description",
        "p-credit": "credit",
      }[clef];
      if (champ === undefined) return;
      vue = {
        ...vue,
        personnes: vue.personnes.map((x, i) => i === rang ? { ...x, [champ]: valeur } : x),
      };
    } else if (IDENTITE.some((c) => c.clef === clef)) {
      vue = { ...vue, identite: { ...vue.identite, [clef]: valeur } };
    }
  };

  const brancher = (z: HTMLElement, clef: string, rang: number, invite: string): void => {
    z.dataset.wmpZone = clef;
    z.dataset.wmpVide = invite;
    z.contentEditable = "plaintext-only";
    z.setAttribute("role", "textbox");
    z.setAttribute("aria-label", invite);
    if (BALISEES.has(clef)) {
      //  LA BARRE D'UN MOMENT MONTE EN TÊTE DU MOMENT, pas au-dessus
      //  de sa seule colonne : posée dans la colonne, elle pousse le
      //  texte et la date se retrouve en face d'elle.
      const moment = clef === "m-texte" ? z.closest(".wmp__moment") : null;
      const barre = poserLaBarreDeBalises(doc, zoneRiche(doc, z));
      if (moment !== null) moment.prepend(barre);
      else z.before(barre);
    }
    z.addEventListener("input", () => {
      //  UNE ZONE VIDÉE GARDE UN `<br>` dans Chrome, et `:empty` ne la
      //  reconnaît plus : l'invite disparaîtrait dès la première
      //  frappe effacée.
      if (lu(z) === "") z.replaceChildren();
      poser(clef, rang, lu(z));
      if (ADRESSES.has(clef)) montrerLImage(z, lu(z));
      ecrire();
    });
    /*  ── EN SORTANT DU CHAMP, ON REVOIT CE QU'ON A ÉCRIT ───────────

        « Quand je remplis le lien de l'image et que je sors du
        champ, rien n'est écrit. » — 3 décembre.

        La valeur PART BIEN dans le message : tapée au clavier dans
        un vrai navigateur, l'adresse arrive dans le brouillon et
        l'image apparaît — mesuré. Ce qui ne va pas est ce qu'on
        VOIT : la pastille d'adresse d'un bloc de lien fait 104 px
        de large, mesurés, pour une adresse de cent cinquante
        caractères, et elle défile. Le curseur étant au bout, elle
        reste calée sur la FIN de l'adresse quand on la quitte — on
        y lit « …f6cdf.png », ou rien du tout si l'adresse finit par
        un paramètre vide. D'où « rien n'est écrit ».

        ON LA RECALE AU DÉBUT, donc, et l'adresse entière passe en
        infobulle : deux choses qui ne coûtent rien et qui disent
        qu'il y a quelque chose dedans. */
    if (ADRESSES.has(clef)) {
      const recaler = (): void => {
        z.scrollLeft = 0;
        const valeur = lu(z).trim();
        if (valeur === "") z.removeAttribute("title");
        else z.title = valeur;
      };
      //  SEULEMENT EN SORTANT, jamais à la frappe : recaler pendant
      //  qu'on tape ramènerait la vue au début à chaque caractère et
      //  on écrirait à l'aveugle.
      z.addEventListener("blur", recaler);
    }
  };

  /*  ── L'IMAGE APPARAÎT À LA FRAPPE ────────────────────────────────

      « Quand je rajoute le lien, ça n'affiche pas l'image. » — 3
      décembre, et c'était un vrai défaut.

      Le `<img>` n'est écrit QUE SI l'adresse n'est pas vide, et il
      est écrit par `publier`, qui ne repeint pas le formulaire à la
      frappe — repeindre ferait sauter le curseur au début de la zone
      à chaque caractère. Taper une adresse remplissait donc la
      balise, écrivait bien le message, et ne montrait rien jusqu'au
      rechargement de la page.

      On pose donc l'image À LA MAIN, dans le cadre qui porte la zone,
      sans toucher au reste. Une adresse vidée retire l'image : sinon
      la dernière tentative resterait affichée. */
  const montrerLImage = (z: HTMLElement, adresse: string): void => {
    const leCadre = z.closest<HTMLElement>(".wmp__cadre");
    if (leCadre === null) return;
    const deja = leCadre.querySelector<HTMLImageElement>("img.wmp__cadre-image");
    const propre = adresse.trim();
    if (propre === "") {
      deja?.remove();
      return;
    }
    if (deja !== null) {
      if (deja.getAttribute("src") !== propre) deja.src = propre;
      return;
    }
    const img = doc.createElement("img");
    img.className = "wmp__cadre-image";
    img.alt = "";
    img.src = propre;
    leCadre.prepend(img);
  };

  // ── les commandes qui changent la STRUCTURE ──────────────────────

  const choisirLeModele = (m: Modele): void => {
    if (vue.modele === m) return;
    vue = { ...vue, modele: m };
    marquerLOnglet();
    peindre();
    ecrire();
  };

  /*  ── LE NOMBRE DE COLONNES ──────────────────────────────────────

      « Proposer l'affichage en ligne, en 2 colonnes, en 3
      colonnes. » — 3 décembre.

      IL REDESSINE, parce que la classe du conteneur est écrite par
      `publier` et non posée à la main : une seule source pour la
      mise en page, celle qui partira dans le message. Un clic a déjà
      déplacé le curseur, donc redessiner ne coûte rien ici. */
  const choisirLesColonnes = (n: Colonnes): void => {
    if (vue.colonnes === n) return;
    vue = { ...vue, colonnes: n };
    peindre();
    ecrire();
  };

  const choisirLHistoire = (mode: "pave" | "chronologie"): void => {
    if (vue.histoire.mode === mode) return;
    vue = {
      ...vue,
      histoire: mode === "pave" ? { mode: "pave", texte: garde.pave } : {
        mode: "chronologie",
        //  UN MOMENT DE DÉPART : une chronologie vide n'a rien à
        //  cliquer, et on ne devine pas à quoi ressemble ce qu'on
        //  ajoute.
        moments: garde.moments.length === 0
          ? [{ date: "", texte: "", image: "", credit: "" }]
          : garde.moments,
      },
    };
    peindre();
    ecrire();
  };

  /** Le curseur va dans ce qu'on vient d'ajouter. */
  const ecrireDans = (clef: string): void => {
    const zones = leBloc.querySelectorAll<HTMLElement>(`[data-wmp-zone="${clef}"]`);
    zones[zones.length - 1]?.focus();
  };

  const ajouterUnMoment = (): void => {
    if (vue.histoire.mode !== "chronologie") return;
    const moments = [...vue.histoire.moments, { date: "", texte: "", image: "", credit: "" }];
    garde.moments = moments;
    vue = { ...vue, histoire: { mode: "chronologie", moments } };
    peindre();
    ecrire();
    ecrireDans("m-date");
  };

  const retirerUnMoment = (rang: number): void => {
    if (vue.histoire.mode !== "chronologie") return;
    const moments = vue.histoire.moments.filter((_, i) => i !== rang);
    garde.moments = moments;
    vue = {
      ...vue,
      histoire: {
        mode: "chronologie",
        moments: moments.length === 0
          ? [{ date: "", texte: "", image: "", credit: "" }]
          : moments,
      },
    };
    peindre();
    ecrire();
  };

  const ajouterUnLien = (): void => {
    vue = { ...vue, personnes: [...vue.personnes, { ...personneVide(), ronde: rondes() }] };
    peindre();
    ecrire();
    ecrireDans("p-nom");
  };

  const retirerUnLien = (rang: number): void => {
    const restants = vue.personnes.filter((_, i) => i !== rang);
    //  AU MOINS UN BLOC, toujours : un pré-lien sans lien n'a pas de
    //  raison d'être, et une liste vide ne se remplit plus.
    vue = { ...vue, personnes: restants.length === 0 ? [personneVide()] : restants };
    peindre();
    ecrire();
  };

  /*  « Si on met "image ronde", c'est pour tous les liens, pas un
      seul. » — 23 décembre. La forme reste écrite sur chaque bloc : les
      pré-liens déjà postés se relisent sans rien changer. */
  const rondes = (): boolean => vue.personnes.every((x) => x.ronde);
  const choisirLaForme = (ronde: boolean): void => {
    vue = { ...vue, personnes: vue.personnes.map((x) => ({ ...x, ronde })) };
    peindre();
    ecrire();
  };

  // ── l'équipement, après chaque peinture ──────────────────────────

  /** Des réglages dont un seul est enfoncé. */
  const groupeDeChoix = (
    nom: string,
    choix: readonly (readonly [mot: string, choisi: boolean, quoi: () => void])[],
  ): HTMLElement => {
    const g = el(doc, "div", "wmp-form__choix");
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", nom);
    for (const [mot, choisi, quoi] of choix) g.append(boutonChoix(doc, mot, choisi, quoi));
    return g;
  };

  /** Le nom du bloc à gauche, ses réglages à droite, sur une ligne. */
  const poserLEntete = (bloc: Element, ...reglages: readonly HTMLElement[]): void => {
    const entete = el(doc, "div", "wmp-form__entete");
    const bandeau = bloc.querySelector(".wmp__bandeau");
    if (bandeau !== null) entete.append(bandeau);
    const outils = el(doc, "div", "wmp-form__outils");
    outils.append(...reglages);
    entete.append(outils);
    bloc.prepend(entete);
  };

  const equiperLesBlocs = (): void => {
    const groupe = vue.modele === "groupe";
    leBloc.querySelectorAll<HTMLElement>(".wmp__lien").forEach((bloc, rang) => {
      bloc.append(
        boutonCroix(
          doc,
          groupe ? "Retirer ce personnage" : "Retirer ce lien",
          () =>
            confirmation.demander(
              groupe
                ? "Es-tu sûre de vouloir supprimer ce personnage ?"
                : "Es-tu sûre de vouloir supprimer ce lien ?",
              () => retirerUnLien(rang),
            ),
        ),
      );
    });
    const liens = leBloc.querySelector(".wmp__liens");
    if (liens === null) return;
    //  LES DEUX RÉGLAGES VALENT POUR TOUTE LA LISTE, donc ils sont en
    //  tête de la liste.
    poserLEntete(
      liens,
      groupeDeChoix("La forme des images", [
        ["images carrées", !rondes(), () => choisirLaForme(false)],
        ["images rondes", rondes(), () => choisirLaForme(true)],
      ]),
      groupeDeChoix(
        "Le nombre de colonnes",
        COLONNES.map((n) =>
          [
            n === 1 ? "1 colonne" : `${n} colonnes`,
            vue.colonnes === n,
            () => choisirLesColonnes(n),
          ] as const
        ),
      ),
    );
    liens.append(
      boutonAjouter(doc, groupe ? "Ajouter un personnage" : "Ajouter un lien", ajouterUnLien),
    );
  };

  const equiperLHistoire = (): void => {
    const bloc = leBloc.querySelector<HTMLElement>(".wmp__histoire");
    if (bloc === null) return;
    const chrono = vue.histoire.mode === "chronologie";
    poserLEntete(
      bloc,
      groupeDeChoix("La forme du texte", [
        ["en bloc", !chrono, () => choisirLHistoire("pave")],
        ["en chronologie", chrono, () => choisirLHistoire("chronologie")],
      ]),
    );
    if (!chrono) return;
    bloc.querySelectorAll<HTMLElement>(".wmp__moment").forEach((m, rang) => {
      m.append(
        boutonCroix(doc, "Retirer cette date", () =>
          confirmation.demander(
            "Es-tu sûre de vouloir supprimer cette date ?",
            () => retirerUnMoment(rang),
          )),
      );
    });
    bloc.append(boutonAjouter(doc, "Ajouter une date", ajouterUnMoment));
  };

  const equiper = (): void => {
    for (const clef of Object.keys(INVITES)) {
      leBloc
        .querySelectorAll<HTMLElement>(`wmp-${clef}`)
        .forEach((z, rang) => brancher(z, clef, rang, inviteDe(clef, vue.modele)));
    }
    equiperLHistoire();
    equiperLesBlocs();
  };

  /*  ── L'ONGLET CHOISI SE VOIT ─────────────────────────────────────

      « Mieux voir les onglets "Pré-lien classique" et "pré-lien de
      groupe". Soit lequel est sélectionné et avoir une meilleure
      couleur de bouton. » — 3 décembre.

      Les deux étaient des boutons plats identiques : rien ne disait
      lequel était en cours, et il fallait descendre voir si la carte
      d'identité était là pour le savoir.

      `aria-pressed` ET PAS UNE CLASSE : c'est l'attribut qui dit
      « ce bouton est enfoncé », un lecteur d'écran l'annonce, et la
      feuille s'y accroche. Une classe aurait demandé les deux. */
  const onglets: HTMLButtonElement[] = [];
  const marquerLOnglet = (): void => {
    for (const b of onglets) {
      b.setAttribute("aria-pressed", String(b.dataset.wmpModele === vue.modele));
    }
  };

  //  ── LE REDESSIN NE SE FAIT QUE SUR UN CHANGEMENT DE STRUCTURE ───
  //
  //  Jamais à la frappe : refaire le DOM sous le curseur le ferait
  //  sauter au début de la zone à chaque caractère. Seuls les boutons
  //  redessinent — le modèle, la forme de l'histoire, un bloc ajouté
  //  ou retiré — et un clic a déjà déplacé le curseur.
  function peindre(): void {
    leBloc.textContent = "";
    leBloc.appendChild(pourLApercu(doc, publier(vue, { pourEcrire: true })));
    equiper();
  }

  // ── l'assemblage ─────────────────────────────────────────────────

  const tete = el(doc, "div", "wmp-form__tete");
  tete.appendChild(el(doc, "div", "wmp-form__titre", "Ton pré-lien"));
  const choix = el(doc, "div", "wmp-form__onglets");
  choix.setAttribute("role", "group");
  choix.setAttribute("aria-label", "Le modèle du pré-lien");
  for (
    const [m, mot] of [["classique", "Pré-lien classique"], [
      "groupe",
      "Pré-lien de groupe",
    ]] as const
  ) {
    const b = el<HTMLButtonElement>(doc, "button", "wmp-form__onglet", mot);
    b.type = "button";
    b.dataset.wmpModele = m;
    b.addEventListener("click", () => choisirLeModele(m));
    onglets.push(b);
    choix.append(b);
  }
  tete.appendChild(choix);

  //  ── LE TITRE DU SUJET VIENT ICI ────────────────────────────────
  //
  //  « Je voulais poster mon pré-lien mais je dois préciser un titre :
  //  remets ça. » et « Je voulais mettre ce que j'avais fait en
  //  brouillon mais je crois que ça fonctionne pas justement parce
  //  que je dois mettre un titre. » — 3 décembre.
  //
  //  Le champ « Sujet » de Forumactif est DANS `#postingbox`, qu'on
  //  masque. Sans ce relais il n'existait plus, et Forumactif refusait
  //  l'envoi ET le brouillon sans dire pourquoi : le joueur voyait un
  //  formulaire complet et un envoi qui ne partait pas.
  //
  //  C'EST EXACTEMENT LE RELAIS DE `module-fiche.ts`, et il aurait dû
  //  être là dès le premier jour : la fiche l'a, parce que la fiche a
  //  déjà payé cette erreur.
  //
  //  IL SUIT LE TITRE DU PRÉ-LIEN tant que personne n'y a touché : un
  //  sujet de pré-lien s'appelle comme le pré-lien, et c'est une chose
  //  de moins à taper.
  const sujetNatif = doc.querySelector<HTMLInputElement>('input[name="subject"]');
  let titreSuitLeNom = (sujetNatif?.value ?? "").trim() === "";
  const ligneDuTitre = el(doc, "div", "wmp-form__sujet");
  const etiquette = el<HTMLLabelElement>(doc, "label", "wmp-form__sujet-mot", "Titre du sujet");
  etiquette.htmlFor = "wmp-titre-du-sujet";
  const champDuTitre = el<HTMLInputElement>(doc, "input", "inputbox");
  champDuTitre.id = "wmp-titre-du-sujet";
  champDuTitre.type = "text";
  champDuTitre.value = sujetNatif?.value ?? "";
  champDuTitre.placeholder = "le titre du sujet, tel qu'il apparaîtra dans la liste";
  champDuTitre.addEventListener("input", () => {
    titreSuitLeNom = false;
    if (sujetNatif !== null) sujetNatif.value = champDuTitre.value;
  });
  ligneDuTitre.append(etiquette, champDuTitre);
  const suivreLeTitre = (titre: string): void => {
    if (!titreSuitLeNom) return;
    champDuTitre.value = titre;
    if (sujetNatif !== null) sujetNatif.value = titre;
  };

  const confirmation = poserLaConfirmation(doc);

  cadre.append(tete, ligneDuTitre, dit, leBloc, confirmation.nœud);
  boite.before(cadre);
  //  LE BLOC D'ÉDITION S'EFFACE. Le bouton d'envoi vit dans un AUTRE
  //  panneau, donc il survit — c'est ce qui permet au joueur de
  //  relire et d'envoyer lui-même.
  boite.hidden = true;
  marquerLOnglet();

  peindre();
  //  ON N'ÉCRIT PAS À L'OUVERTURE D'UN MESSAGE VIDE. Écrire tout de
  //  suite remplirait le brouillon d'un gabarit vide, et un joueur qui
  //  change d'avis et ferme la page laisserait un message à moitié
  //  posté dans ses brouillons Forumactif.
  if (avant !== "") dernier = publier(vue);
  //  UN PRÉ-LIEN D'AVANT LE 1er JANVIER porte ses balises en toutes
  //  lettres. Le rouvrir le remet d'aplomb : il reste à envoyer.
  if (/&lt;\/?[a-z]/i.test(avant) && dernier !== avant) brouillon.ecrire(dernier);
  return true;
}
