// ════════════════════════════════════════════════════════════════════
//  src/navigateur/pre-lien.ts
//
//  Le pré-lien — ce qu'il contient, ce qu'il publie, et comment on le
//  relit.
//
//  « Lorsque l'on crée un pré-lien ici : /f6-pre-liens — ce serait
//  bien d'avoir la même chose que pour le modèle de présentation :
//  pouvoir avoir un formulaire et l'éditer comme on veut. Ici, on
//  pourrait proposer deux modèles : les pré-liens classiques et les
//  pré-liens de groupe. » — 3 décembre.
//
//  ── « LA MÊME CHOSE QUE POUR LE MODÈLE DE PRÉSENTATION » ────────────
//
//  C'est une consigne d'architecture, et elle est suivie à la lettre :
//  même forme que `fiche.ts`, et pour les mêmes raisons.
//
//  **LE MESSAGE PUBLIÉ EST LE SEUL ENTREPÔT.** Rien en base, rien dans
//  `localStorage`. Le pré-lien appartient à qui l'écrit : il peut le
//  retoucher à la main, le déplacer, le citer. Une copie ailleurs
//  divergerait le premier jour où quelqu'un corrige une faute de
//  frappe dans son sujet.
//
//  **UNE BALISE PAR CHAMP**, `<wmp-…>`, parce qu'il faut retrouver
//  chaque valeur dans le HTML publié et que ces balises-là traversent
//  Forumactif — mesuré sur t50 pour la fiche. Et parce qu'elles se
//  lisent SANS DOM : le dépôt n'embarque aucun analyseur HTML, donc
//  l'aller-retour se prouve sans ouvrir un navigateur.
//
//  **L'ALLER-RETOUR EST LA PROPRIÉTÉ** :
//
//      lirePreLien(publier(p)) === p
//
//  Un champ ajouté sans le faire traverser casse ce test, et c'est
//  voulu.
//
//  ── POURQUOI `wmp-` ET PAS `wmf-` ──────────────────────────────────
//
//  Deux vocabulaires séparés. Un pré-lien collé dans une fiche de
//  présentation, ou l'inverse, ne doit pas se faire relire à moitié
//  par l'autre lecteur — et `ressembleAUnPreLien` doit pouvoir dire
//  non sans ambiguïté. Les quatre fonctions d'échappement et de
//  balisage sont donc écrites ici plutôt qu'importées : elles tiennent
//  en vingt lignes, et les deux formats doivent pouvoir diverger.
//
//  ── UN SEUL TYPE POUR DEUX MODÈLES, ET C'EST UN CHOIX ──────────────
//
//  Le groupe n'a ni avatar, ni fiche d'identité, ni caractère : « la
//  différence réside dans le fait que dans une fiche, y'a plusieurs
//  personnes qui sont liées au même groupe ». On aurait donc pu faire
//  deux types.
//
//  UN SEUL, PARCE QU'ON CHANGE D'AVIS. Quelqu'un qui commence un
//  classique, remplit l'identité, puis bascule en groupe ne doit pas
//  perdre ce qu'il a tapé — et le jour où il revient au classique, le
//  retrouver. Le modèle décide de ce qui S'AFFICHE, pas de ce qui est
//  gardé.
// ════════════════════════════════════════════════════════════════════

import type { Histoire, Moment } from "./fiche.ts";

export type { Histoire, Moment };

/** Un champ de la carte d'identité, tel qu'il se demande et se publie. */
export type Champ = {
  /** La clé technique. Elle nomme la balise publiée : `wmp-<clef>`. */
  readonly clef: string;
  /** Ce que le joueur lit à côté du champ, et ce qui s'imprime. */
  readonly etiquette: string;
  /** Ce qu'on écrit dans le champ vide. Jamais publié : c'est une aide
   *  de saisie, pas une valeur. */
  readonly invite: string;
};

/** « Les informations principales du personnage : son âge, sa région
 *  d'origine, son orientation, son statut civil, son métier et les
 *  suggestions d'avatar possibles. »
 *
 *  SIX CHAMPS, DANS SON ORDRE. Ce sont ses mots et son ordre ; les
 *  reclasser par goût ferait un formulaire qui ne répond plus à ce
 *  qu'elle a demandé. */
export const IDENTITE: readonly Champ[] = [
  { clef: "i-age", etiquette: "Âge", invite: "26 ans" },
  { clef: "i-origine", etiquette: "Région d'origine", invite: "Rhode, Port-Amarée" },
  { clef: "i-orientation", etiquette: "Orientation", invite: "à définir avec le joueur" },
  { clef: "i-statut", etiquette: "Statut civil", invite: "célibataire" },
  { clef: "i-metier", etiquette: "Métier", invite: "garde-pêche" },
  //  « Les suggestions d'avatar possibles » : des NOMS de personnes,
  //  pas des images. C'est à qui prend le pré-lien de trouver les
  //  siennes.
  { clef: "i-avatars", etiquette: "Suggestions d'avatar", invite: "deux ou trois noms" },
];

/** Le bloc d'un lien : une image, un nom, un intitulé, une description.
 *
 *  ── IL SERT DEUX FOIS, ET C'EST ELLE QUI LE DIT ────────────────────
 *
 *  Dans le pré-lien classique, c'est « un endroit pour y décrire ses
 *  liens avec plusieurs joueurs du forum ». Dans le pré-lien de
 *  groupe, ce sont « les différents personnages (utiliser le même bloc
 *  que les liens d'un pré-lien classique) ». Un seul bloc, donc, et un
 *  seul morceau de feuille. */
export type Personne = {
  /** « La personne peut mettre l'image qu'elle veut ici. » */
  readonly image: string;
  /** « Carrée ou ronde » : c'est un choix, donc il se garde. */
  readonly ronde: boolean;
  readonly nom: string;
  /** « L'intitulé du lien en dessous » — « sa sœur », « son ancien
   *  coéquipier », ce qu'on veut. */
  readonly intitule: string;
  /** « La description en dessous. » Elle défile dans le bloc plutôt
   *  que de l'allonger : « ce bloc ne doit pas être plus haut que
   *  l'image. La description est en overflow auto. » */
  readonly description: string;
};

export function personneVide(): Personne {
  return { image: "", ronde: false, nom: "", intitule: "", description: "" };
}

export type Modele = "classique" | "groupe";

export type PreLien = {
  readonly modele: Modele;
  /** « On donne un titre au pré-lien (au choix). » */
  readonly titre: string;
  readonly sousTitre: string;
  /** « On peut ajouter un avatar. » Classique seulement. */
  readonly avatar: string;
  readonly identite: Readonly<Record<string, string>>;
  /** « On y ajoute aussi son caractère. » Classique seulement. */
  readonly caractere: string;
  /** « Son histoire (bloc ou chronologie ici aussi) », et pour le
   *  groupe « un bloc histoire/chrono pour expliquer la formation d'un
   *  groupe ou l'histoire d'une famille ». Le même objet pour les
   *  deux : c'est la même forme, elle ne raconte pas la même chose. */
  readonly histoire: Histoire;
  /** Les liens du classique, les personnages du groupe. */
  readonly personnes: readonly Personne[];
  /** « Un bloc pour que le créateur du pré-lien puisse écrire ses
   *  attentes. » */
  readonly attentes: string;
};

export function preLienVide(modele: Modele = "classique"): PreLien {
  return {
    modele,
    titre: "",
    sousTitre: "",
    avatar: "",
    identite: Object.fromEntries(IDENTITE.map((c) => [c.clef, ""])),
    caractere: "",
    histoire: { mode: "pave", texte: "" },
    //  UN BLOC DE DÉPART, VIDE. Un pré-lien sans aucun bloc de lien
    //  n'a pas de raison d'être, et une liste vide devant un bouton
    //  « ajouter » demande de deviner à quoi ressemble ce qu'on
    //  ajoute.
    personnes: [personneVide()],
    attentes: "",
  };
}

/** Ce qu'un champ vide affiche dans le formulaire.
 *
 *  JAMAIS PUBLIÉ : c'est une aide de saisie. Elle dit ce qu'on attend
 *  là, ce qu'aucune étiquette seule ne fait — « intitulé » ne dit pas
 *  qu'on écrit « sa sœur » et pas « familial ».
 *
 *  ELLE VIT ICI ET PAS DANS LE MODULE, pour la même raison que les
 *  étiquettes : c'est du vocabulaire du pré-lien, et le module ne doit
 *  pas avoir à le réinventer. */
export const INVITES: Readonly<Record<string, string>> = {
  titre: "le titre du pré-lien",
  soustitre: "une phrase, une accroche",
  avatar: "l'adresse d'une image",
  caractere: "en quelques lignes",
  attentes: "ce que tu attends de qui le prendra",
  "h-texte": "son histoire, d'un seul tenant",
  "m-date": "2021",
  "m-texte": "ce qui s'est passé",
  "m-image": "l'adresse d'une image",
  "m-credit": "qui l'a faite",
  "p-image": "l'adresse d'une image",
  "p-nom": "le nom du personnage",
  "p-intitule": "sa sœur, son ancien coéquipier…",
  "p-description": "ce qui les lie",
  ...Object.fromEntries(IDENTITE.map((c) => [c.clef, c.invite])),
};

// ── ce qui s'écrit ──────────────────────────────────────────────────

function echappe(texte: string): string {
  return texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Le texte du joueur, tel qu'il part dans le message.
 *
 *  LES SAUTS DE LIGNE DEVIENNENT DES `<br>`, parce que Forumactif
 *  publie du HTML et qu'un paragraphe tapé à la main doit rester un
 *  paragraphe. La relecture les retransforme : c'est la moitié de
 *  l'aller-retour. */
function sur(texte: string): string {
  return echappe(texte).replace(/\r\n|\r|\n/g, "<br />");
}

function debalise(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    //  `&amp;` EN DERNIER, sinon « &amp;lt; » se relit « < » au lieu
    //  de « &lt; ».
    .replace(/&amp;/g, "&");
}

function balise(clef: string, valeur: string, pourEcrire: boolean): string {
  const dedans = pourEcrire ? echappe(valeur) : sur(valeur);
  return `<wmp-${clef}>${dedans}</wmp-${clef}>`;
}

/** La valeur d'une balise, ou la chaîne vide.
 *
 *  ON PREND LA PREMIÈRE, et le motif n'est pas gourmand : une
 *  description qui contient le mot `</wmp-` n'existe pas, mais deux
 *  blocs de lien contiennent chacun leur `<wmp-p-nom>`, et c'est par
 *  découpage qu'on les sépare avant d'arriver ici. */
function lire(html: string, clef: string): string {
  const m = new RegExp(`<wmp-${clef}>([\\s\\S]*?)</wmp-${clef}>`).exec(html);
  return m === null ? "" : debalise(m[1]);
}

function lireTous(html: string, clef: string): readonly string[] {
  const out: string[] = [];
  const r = new RegExp(`<wmp-${clef}>([\\s\\S]*?)</wmp-${clef}>`, "g");
  for (const m of html.matchAll(r)) out.push(debalise(m[1]));
  return out;
}

/** Les blocs de lien, un par personne.
 *
 *  LE DÉCOUPAGE SE FAIT SUR LE CONTENEUR, pas sur les champs : lire
 *  tous les `wmp-p-nom` puis tous les `wmp-p-intitule` et les apparier
 *  par rang casse dès qu'un bloc n'a pas de nom. Le conteneur, lui,
 *  est toujours là. */
function blocsDePersonne(html: string): readonly string[] {
  const out: string[] = [];
  for (
    const m of html.matchAll(/<div class="wmp__lien[^"]*">([\s\S]*?)<\/div><!--\/lien-->/g)
  ) {
    out.push(m[1]);
  }
  return out;
}

function personneEnHtml(p: Personne, pourEcrire: boolean): string {
  const forme = p.ronde ? " wmp__lien--rond" : "";
  const img = p.image.trim() === ""
    ? ""
    : `<img class="wmp__lien-image" src="${echappe(p.image)}" alt="" />`;
  return `<div class="wmp__lien${forme}">` +
    img +
    //  L'ADRESSE PART AUSSI EN BALISE, et pas seulement dans le `src` :
    //  c'est elle que la relecture retrouve. Sans elle, rouvrir un
    //  pré-lien perdait toutes les images — le défaut que la fiche de
    //  présentation a payé une fois.
    `<div class="wmp__lien-adresse">${balise("p-image", p.image, pourEcrire)}</div>` +
    `<div class="wmp__lien-texte">` +
    `<div class="wmp__lien-nom">${balise("p-nom", p.nom, pourEcrire)}</div>` +
    `<div class="wmp__lien-intitule">${balise("p-intitule", p.intitule, pourEcrire)}</div>` +
    `<div class="wmp__lien-description">${
      balise("p-description", p.description, pourEcrire)
    }</div>` +
    `</div>` +
    `</div><!--/lien-->`;
}

function histoireEnHtml(h: Histoire, pourEcrire: boolean): string {
  //  LE MODE EST ÉCRIT, PAS DEVINÉ. Une chronologie d'un seul moment
  //  ressemble à un pavé, et un pavé qui commence par une date
  //  ressemble à une chronologie : deviner ferait changer de forme un
  //  pré-lien qu'on rouvre.
  if (h.mode === "pave") {
    return `<div class="wmp__histoire wmp__histoire--pave">` +
      `<wmp-h-mode>pave</wmp-h-mode>` +
      `<div class="wmp__pave">${balise("h-texte", h.texte, pourEcrire)}</div>` +
      `</div>`;
  }
  const moments = h.moments.map((m) =>
    `<div class="wmp__moment">` +
    (m.image.trim() === ""
      ? ""
      : `<img class="wmp__moment-image" src="${echappe(m.image)}" alt="" />`) +
    `<div class="wmp__moment-adresse">${balise("m-image", m.image, pourEcrire)}</div>` +
    `<div class="wmp__moment-credit">${balise("m-credit", m.credit, pourEcrire)}</div>` +
    `<div class="wmp__moment-date">${balise("m-date", m.date, pourEcrire)}</div>` +
    `<div class="wmp__moment-texte">${balise("m-texte", m.texte, pourEcrire)}</div>` +
    `</div><!--/moment-->`
  ).join("");
  return `<div class="wmp__histoire wmp__histoire--chrono">` +
    `<wmp-h-mode>chronologie</wmp-h-mode>${moments}</div>`;
}

export type Rendu = {
  /** `true` quand le résultat part dans l'éditeur plutôt que dans le
   *  message : les sauts de ligne restent des sauts de ligne, pour
   *  que le joueur retrouve ses paragraphes dans la zone de saisie. */
  readonly pourEcrire?: boolean;
};

/** Le pré-lien, tel qu'il part dans le message. */
export function publier(p: PreLien, r: Rendu = {}): string {
  const ecrire = r.pourEcrire === true;
  const b = (clef: string, v: string) => balise(clef, v, ecrire);
  const bouts: string[] = [];

  bouts.push(`<div class="wmp wmp--${p.modele}">`);
  //  LE MODÈLE EST ÉCRIT, pour la même raison que le mode de
  //  l'histoire : c'est lui qui dit ce qui s'affiche, et le deviner
  //  ferait changer de forme un pré-lien qu'on rouvre.
  bouts.push(`<wmp-modele>${p.modele}</wmp-modele>`);
  bouts.push(
    `<div class="wmp__tete">` +
      `<div class="wmp__titre">${b("titre", p.titre)}</div>` +
      `<div class="wmp__soustitre">${b("soustitre", p.sousTitre)}</div>` +
      `</div>`,
  );

  //  ── LE CLASSIQUE PORTE UN PERSONNAGE, LE GROUPE N'EN PORTE AUCUN ─
  //
  //  Les champs existent dans les deux — on change d'avis — mais ils
  //  ne s'écrivent que là où ils veulent dire quelque chose. Un
  //  encadré « Âge » vide en tête d'un pré-lien de famille serait une
  //  question sans réponse.
  if (p.modele === "classique") {
    const img = p.avatar.trim() === ""
      ? ""
      : `<img class="wmp__avatar-image" src="${echappe(p.avatar)}" alt="" />`;
    bouts.push(
      `<div class="wmp__haut">` +
        `<div class="wmp__avatar">${img}` +
        `<div class="wmp__avatar-adresse">${b("avatar", p.avatar)}</div></div>` +
        `<div class="wmp__infos">` +
        IDENTITE.map((c) =>
          `<div class="wmp__info"><y>${c.etiquette}</y> ` +
          `${b(c.clef, p.identite[c.clef] ?? "")}</div>`
        ).join("") +
        `</div>` +
        `</div>`,
    );
    bouts.push(
      `<div class="wmp__caractere"><y>CARACTÈRE</y> ${b("caractere", p.caractere)}</div>`,
    );
  }

  bouts.push(histoireEnHtml(p.histoire, ecrire));

  //  ── LES BLOCS DE LIEN ───────────────────────────────────────────
  //
  //  Le même bloc dans les deux modèles, et seul le bandeau change :
  //  ce sont « ses liens avec plusieurs joueurs » d'un côté, « les
  //  différents personnages » de l'autre.
  bouts.push(
    `<div class="wmp__liens">` +
      `<div class="wmp__bandeau">${
        p.modele === "groupe" ? "LES PERSONNAGES" : "LES LIENS"
      }</div>` +
      p.personnes.map((x) => personneEnHtml(x, ecrire)).join("") +
      `</div>`,
  );

  bouts.push(
    `<div class="wmp__attentes"><y>CE QUE J'ATTENDS</y> ${b("attentes", p.attentes)}</div>`,
  );
  bouts.push(`</div>`);
  return bouts.join("");
}

// ── ce qui se relit ─────────────────────────────────────────────────

/** Assez de marques pour que ce soit un pré-lien, et pas autre chose.
 *
 *  LE CONTENEUR SEUL NE SUFFIT PAS : quelqu'un peut citer un pré-lien
 *  dans un message, balises comprises. On exige le modèle, qui est
 *  écrit une seule fois et toujours. */
export function ressembleAUnPreLien(html: string): boolean {
  return /<wmp-modele>(classique|groupe)<\/wmp-modele>/.test(html);
}

function lireHistoire(html: string): Histoire {
  const mode = lire(html, "h-mode");
  if (mode !== "chronologie") return { mode: "pave", texte: lire(html, "h-texte") };
  const moments: Moment[] = [];
  for (const m of html.matchAll(/<div class="wmp__moment">([\s\S]*?)<\/div><!--\/moment-->/g)) {
    const bloc = m[1];
    moments.push({
      date: lire(bloc, "m-date"),
      texte: lire(bloc, "m-texte"),
      image: lire(bloc, "m-image"),
      credit: lire(bloc, "m-credit"),
    });
  }
  return { mode: "chronologie", moments };
}

/** Le pré-lien, relu dans le message qu'il a écrit.
 *
 *  CE QU'ON NE TROUVE PAS EST VIDE, jamais une erreur : un message
 *  retouché à la main reste un pré-lien, et le formulaire doit pouvoir
 *  le rouvrir avec ce qui reste plutôt que de refuser de s'ouvrir. */
export function lirePreLien(html: string): PreLien {
  const modele: Modele = lire(html, "modele") === "groupe" ? "groupe" : "classique";
  const identite = Object.fromEntries(
    IDENTITE.map((c) => [c.clef, lire(html, c.clef)]),
  );
  const personnes = blocsDePersonne(html).map((bloc, i) => ({
    //  LA FORME SE RELIT SUR LE CONTENEUR, parce qu'elle n'a pas de
    //  balise à elle : c'est une classe, et une classe suffit pour un
    //  booléen.
    ronde: /<div class="wmp__lien wmp__lien--rond">/.test(
      blocsDePersonneEntiers(html)[i] ?? "",
    ),
    image: lire(bloc, "p-image"),
    nom: lire(bloc, "p-nom"),
    intitule: lire(bloc, "p-intitule"),
    description: lire(bloc, "p-description"),
  }));
  return {
    modele,
    titre: lire(html, "titre"),
    sousTitre: lire(html, "soustitre"),
    avatar: lire(html, "avatar"),
    identite,
    caractere: lire(html, "caractere"),
    histoire: lireHistoire(html),
    //  AU MOINS UN BLOC, toujours : un pré-lien relu sans aucun lien
    //  rouvrirait un formulaire sans rien à remplir.
    personnes: personnes.length === 0 ? [personneVide()] : personnes,
    attentes: lire(html, "attentes"),
  };
}

/** Les blocs de lien AVEC leur balise ouvrante, pour y relire la
 *  classe de forme. */
function blocsDePersonneEntiers(html: string): readonly string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<div class="wmp__lien[^"]*">[\s\S]*?<\/div><!--\/lien-->/g)) {
    out.push(m[0]);
  }
  return out;
}

export { lireTous };
