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
  IDENTITE,
  INVITES,
  lirePreLien,
  type Modele,
  type Moment,
  type Personne,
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
const BALISEES = new Set(["h-texte", "m-texte", "p-description", "caractere", "attentes"]);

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
    if (clef === "titre") vue = { ...vue, titre: valeur };
    else if (clef === "soustitre") vue = { ...vue, sousTitre: valeur };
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
    } else if (clef.startsWith("p-")) {
      const champ = {
        "p-image": "image",
        "p-nom": "nom",
        "p-intitule": "intitule",
        "p-description": "description",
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
      ecrire();
    });
  };

  // ── les commandes qui changent la STRUCTURE ──────────────────────

  const choisirLeModele = (m: Modele): void => {
    if (vue.modele === m) return;
    vue = { ...vue, modele: m };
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

  const ajouterUnMoment = (): void => {
    if (vue.histoire.mode !== "chronologie") return;
    const moments = [...vue.histoire.moments, { date: "", texte: "", image: "", credit: "" }];
    garde.moments = moments;
    vue = { ...vue, histoire: { mode: "chronologie", moments } };
    peindre();
    ecrire();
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
    vue = { ...vue, personnes: [...vue.personnes, personneVide()] };
    peindre();
    ecrire();
  };

  const retirerUnLien = (rang: number): void => {
    const restants = vue.personnes.filter((_, i) => i !== rang);
    //  AU MOINS UN BLOC, toujours : un pré-lien sans lien n'a pas de
    //  raison d'être, et une liste vide ne se remplit plus.
    vue = { ...vue, personnes: restants.length === 0 ? [personneVide()] : restants };
    peindre();
    ecrire();
  };

  const changerLaForme = (rang: number): void => {
    vue = {
      ...vue,
      personnes: vue.personnes.map((x, i) => i === rang ? { ...x, ronde: !x.ronde } : x),
    };
    peindre();
    ecrire();
  };

  // ── l'équipement, après chaque peinture ──────────────────────────

  const equiperLesBlocs = (): void => {
    leBloc.querySelectorAll<HTMLElement>(".wmp__lien").forEach((bloc, rang) => {
      const barre = el(doc, "div", "wmp-form__outils");
      barre.append(
        boutonPlat(
          doc,
          (vue.personnes[rang]?.ronde ?? false) ? "image carrée" : "image ronde",
          () => changerLaForme(rang),
        ),
        boutonPlat(doc, "retirer", () => retirerUnLien(rang)),
      );
      bloc.prepend(barre);
    });
    const liens = leBloc.querySelector(".wmp__liens");
    liens?.append(boutonPlat(doc, "ajouter un lien", ajouterUnLien));
  };

  const equiperLHistoire = (): void => {
    const bloc = leBloc.querySelector<HTMLElement>(".wmp__histoire");
    if (bloc === null) return;
    const barre = el(doc, "div", "wmp-form__outils");
    barre.append(
      boutonPlat(doc, "en un pavé", () => choisirLHistoire("pave")),
      boutonPlat(doc, "en chronologie", () => choisirLHistoire("chronologie")),
    );
    bloc.prepend(barre);
    if (vue.histoire.mode !== "chronologie") return;
    bloc.querySelectorAll<HTMLElement>(".wmp__moment").forEach((m, rang) => {
      m.append(boutonPlat(doc, "retirer ce moment", () => retirerUnMoment(rang)));
    });
    bloc.append(boutonPlat(doc, "ajouter un moment", ajouterUnMoment));
  };

  const equiper = (): void => {
    for (const [clef, invite] of Object.entries(INVITES)) {
      leBloc
        .querySelectorAll<HTMLElement>(`wmp-${clef}`)
        .forEach((z, rang) => brancher(z, clef, rang, invite));
    }
    equiperLHistoire();
    equiperLesBlocs();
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
  const choix = el(doc, "div", "wmp-form__outils");
  choix.append(
    boutonPlat(doc, "pré-lien classique", () => choisirLeModele("classique")),
    boutonPlat(doc, "pré-lien de groupe", () => choisirLeModele("groupe")),
  );
  tete.appendChild(choix);

  cadre.append(tete, dit, leBloc);
  boite.before(cadre);
  //  LE BLOC D'ÉDITION S'EFFACE. Le bouton d'envoi vit dans un AUTRE
  //  panneau, donc il survit — c'est ce qui permet au joueur de
  //  relire et d'envoyer lui-même.
  boite.hidden = true;

  peindre();
  //  ON N'ÉCRIT PAS À L'OUVERTURE D'UN MESSAGE VIDE. Écrire tout de
  //  suite remplirait le brouillon d'un gabarit vide, et un joueur qui
  //  change d'avis et ferme la page laisserait un message à moitié
  //  posté dans ses brouillons Forumactif.
  if (avant !== "") dernier = publier(vue);
  return true;
}
