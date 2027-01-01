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
import { decouper } from "./texte-riche.ts";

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
/*  ── LES INVITES NE RESSEMBLENT PLUS À DES RÉPONSES ────────────────

    « Les champs à remplir (âge, etc.) sont pré-remplis : mais quand on
    veut cliquer dedans, on se rend pas compte qu'il faut les modifier,
    on dirait que c'est déjà écrit et verrouillé. Baisse l'opacité et
    ne pré-remplis pas avec de vraies infos. » — 3 décembre.

    Elles disaient « 26 ans », « Rhode, Port-Amarée », « célibataire » :
    des réponses plausibles, dans la police et la couleur du texte
    voisin. Rien ne distinguait un champ à remplir d'un champ déjà
    rempli, et un pré-lien parti avec « 26 ans » dedans était à peu
    près garanti.

    ELLES DISENT MAINTENANT CE QU'ON ATTEND, pas un exemple : « son
    âge » ne peut pas se confondre avec une réponse. L'opacité est
    l'autre moitié, et elle est dans la feuille. */
export const IDENTITE: readonly Champ[] = [
  { clef: "i-age", etiquette: "Âge", invite: "son âge" },
  { clef: "i-origine", etiquette: "Région d'origine", invite: "d'où il ou elle vient" },
  { clef: "i-orientation", etiquette: "Orientation", invite: "son orientation" },
  { clef: "i-statut", etiquette: "Statut civil", invite: "son statut civil" },
  { clef: "i-metier", etiquette: "Métier", invite: "son métier" },
  //  « Les suggestions d'avatar possibles » : des NOMS de personnes,
  //  pas des images. C'est à qui prend le pré-lien de trouver les
  //  siennes.
  { clef: "i-avatars", etiquette: "Suggestions d'avatar", invite: "quelques noms" },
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
  /** Qui a fait l'image. « Le lien de l'avatar, pareil, un crédit + un
   *  overflow » — 3 décembre. Même règle que la fiche de présentation :
   *  une image qu'on n'a pas faite se crédite. */
  readonly credit: string;
};

export function personneVide(): Personne {
  return { image: "", ronde: false, nom: "", intitule: "", description: "", credit: "" };
}

export type Modele = "classique" | "groupe";

/** Combien de blocs de lien par rangée.
 *
 *  ── POURQUOI C'EST UN CHOIX ET PLUS UN CALCUL ──────────────────────
 *
 *  « Afficher les liens de la même manière qu'on les édite : en
 *  colonne. Proposer l'affichage en ligne, en 2 colonnes, en 3
 *  colonnes. » — 3 décembre.
 *
 *  La grille était en `auto-fill` : elle décidait toute seule, d'après
 *  la largeur du message. Deux colonnes sur un écran large, une sur un
 *  portable, et rien à dire. Mais le nombre de colonnes dépend de ce
 *  qu'on écrit DEDANS, pas de la largeur : trois liens de deux lignes
 *  tiennent à trois de front, deux liens de dix lignes n'en veulent
 *  qu'un. C'est l'auteur qui sait, donc c'est lui qui le dit.
 *
 *  ELLE SE GARDE DANS LE MESSAGE, comme le modèle et le mode de
 *  l'histoire, et pour la même raison : sinon un pré-lien rouvert
 *  changerait de forme.
 *
 *  CE SERA LE MÊME RÉGLAGE POUR LA FICHE DE LIENS — « proposer un
 *  affichage des lignes en 1 par colonne, 2 par colonne, 3 par
 *  colonnes ». Il est écrit une fois, ici. */
export type Colonnes = 1 | 2 | 3;

export const COLONNES: readonly Colonnes[] = [1, 2, 3];

/** Le nombre de colonnes relu dans le message.
 *
 *  UN MESSAGE SANS LA BALISE REND 1, et c'est le bon défaut à deux
 *  titres : c'est ce qu'elle demande (« les afficher de la même
 *  manière qu'on les édite : en colonne »), et c'est ce qui rend
 *  lisible un pré-lien écrit avant que le réglage existe. */
export function lireColonnes(x: string): Colonnes {
  const n = Number(x.trim());
  return n === 2 || n === 3 ? n : 1;
}

export type PreLien = {
  readonly modele: Modele;
  /** « On donne un titre au pré-lien (au choix). » */
  readonly titre: string;
  readonly sousTitre: string;
  /** « On peut ajouter un avatar. » Classique seulement. */
  readonly avatar: string;
  /** Qui a fait l'avatar. « Afficher le champ du crédit aussi. » */
  readonly avatarCredit: string;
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
  /** Combien par rangée. « En ligne, en 2 colonnes, en 3 colonnes. » */
  readonly colonnes: Colonnes;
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
    avatarCredit: "",
    identite: Object.fromEntries(IDENTITE.map((c) => [c.clef, ""])),
    caractere: "",
    histoire: { mode: "pave", texte: "" },
    //  UN BLOC DE DÉPART, VIDE. Un pré-lien sans aucun bloc de lien
    //  n'a pas de raison d'être, et une liste vide devant un bouton
    //  « ajouter » demande de deviner à quoi ressemble ce qu'on
    //  ajoute.
    personnes: [personneVide()],
    //  UNE SEULE COLONNE AU DÉPART : « afficher les liens de la même
    //  manière qu'on les édite : en colonne ».
    colonnes: 1,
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
  avatar: "l'adresse de l'image",
  "avatar-credit": "qui l'a faite",
  caractere: "son caractère, en quelques lignes",
  attentes: "écris ici ce que tu attends de qui le prendra",
  "h-texte": "raconte son histoire ici",
  "m-date": "la date",
  "m-texte": "raconte ici ce qui s'est passé à cette date",
  "m-image": "l'adresse de l'image",
  "m-credit": "qui l'a faite",
  "p-image": "l'adresse de l'image",
  "p-credit": "qui l'a faite",
  "p-nom": "le nom du personnage",
  "p-intitule": "ce qui les lie, en deux mots",
  "p-description": "ce qui les lie, en détail",
  ...Object.fromEntries(IDENTITE.map((c) => [c.clef, c.invite])),
};

/** La même chose pour un groupe, là où le mot change. */
export function inviteDe(clef: string, modele: Modele): string {
  if (modele === "groupe") {
    if (clef === "h-texte") return "présente le groupe ici";
    if (clef === "p-intitule") return "sa place dans le groupe, en deux mots";
    if (clef === "p-description") return "qui c'est, en détail";
  }
  return INVITES[clef] ?? "";
}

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

/** Les champs où la mise en forme compte : ceux qui ont la barre, et la
 *  description d'un lien, où les balises s'écrivent à la main. */
const RICHES: ReadonlySet<string> = new Set([
  "h-texte",
  "m-texte",
  "caractere",
  "attentes",
  "p-description",
]);

/** Les balises qui n'ont pas de fermeture. */
const SEULES: ReadonlySet<string> = new Set(["br", "hr", "img"]);

/** Celles qui n'ont rien à faire dans un message. */
const REFUSEES: ReadonlySet<string> = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "link",
  "meta",
  "base",
  "form",
  //  Les nôtres : `decouper` lit `<wmp-nom>` comme « wmp ».
  "wmp",
  "wmf",
]);

/** Le texte d'un champ riche, avec ses balises VIVANTES.
 *
 *  « Le justify ne fonctionne pas » — 1er janvier, t1067 :
 *  `<div style="text-align:justify">` se lisait en toutes lettres, et les
 *  `<b>` avec. Tout était échappé, alors que la barre écrit des balises.
 *
 *  UNE BALISE SANS SA MOITIÉ RESTE DU TEXTE : un `</div>` de trop
 *  fermerait la carte, un `<div>` oublié avalerait la suite. Elle se voit
 *  donc telle qu'écrite, et la relecture la rend intacte. */
function vivant(texte: string): string {
  const jetons = decouper(texte);
  const gardes = new Set<number>();
  const pile: { readonly nom: string; readonly i: number }[] = [];
  jetons.forEach((j, i) => {
    if (j.t === "texte" || j.t === "autre" || REFUSEES.has(j.nom)) return;
    if (SEULES.has(j.nom)) {
      if (j.t === "ouvre") gardes.add(i);
      return;
    }
    if (j.t === "ouvre") {
      pile.push({ nom: j.nom, i });
      return;
    }
    const k = pile.findLastIndex((x) => x.nom === j.nom);
    if (k < 0) return;
    gardes.add(pile[k].i).add(i);
    pile.length = k;
  });
  return jetons.map((j, i) => {
    if (j.t === "texte") {
      //  CE QUE LA RELECTURE DÉFERAIT SE PROTÈGE : sinon un « &lt; » écrit
      //  exprès reviendrait en balise.
      return j.v === "&lt;" ? j.v : j.v.replace(/&(?=(?:lt|gt|quot|amp);)/g, "&amp;");
    }
    if (j.t === "autre") return echappe(j.v);
    return gardes.has(i) ? j.brut : echappe(j.brut);
  }).join("").replace(/\r\n|\r|\n/g, "<br />");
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
  //  DANS LE FORMULAIRE, TOUT EST DU TEXTE : une balise vivante dans la
  //  zone se perdrait à la relecture (voir `echappe` dans `fiche.ts`).
  const dedans = pourEcrire ? echappe(valeur) : RICHES.has(clef) ? vivant(valeur) : sur(valeur);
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
/*  ── LA CLASSE EST ENTIÈRE, PAS UN PRÉFIXE ─────────────────────────

    Le motif disait `wmp__lien[^"]*`, et il attrapait AUSSI le
    conteneur `<div class="wmp__liens">` : « wmp__lien » suivi de
    « s ». Le premier découpage rendait donc le bandeau collé au
    premier bloc.

    ÇA MARCHAIT PAR ACCIDENT : `lire` prend la première valeur
    trouvée, et dans ce bloc fusionné la première valeur était bien
    celle du premier lien. Le jour où le conteneur porte sa classe de
    colonnes — `wmp__liens wmp__liens--c2` — l'accident tient
    toujours, et c'est précisément le genre de chose qui cède sans
    prévenir. Le motif exige maintenant la classe entière. */
const UN_BLOC_DE_LIEN = /<div class="wmp__lien(?: [^"]*)?">([\s\S]*?)<\/div><!--\/lien-->/g;

function blocsDePersonne(html: string): readonly string[] {
  const out: string[] = [];
  for (const m of html.matchAll(new RegExp(UN_BLOC_DE_LIEN))) out.push(m[1]);
  return out;
}

/*  ── LE CADRE D'UNE IMAGE, COMME DANS LA PRÉSENTATION ──────────────

    « L'image en haut : afficher comme la présentation : même quand y'a
    pas encore d'image, un vrai cadre et l'adresse de l'image à mettre
    s'affiche en bas. Quand je rajoute le lien, ça n'affiche pas
    l'image + j'aimerais que le champ soit en overflow, comme la
    présentation. » et « Afficher le champ du crédit aussi. »
    — 3 décembre.

    TROIS CHOSES MANQUAIENT, ET LA DEUXIÈME ÉTAIT UN VRAI DÉFAUT.

    1. SANS IMAGE, IL N'Y AVAIT PAS DE CADRE. L'avatar était un `div`
       vide de zéro pixel de haut : rien ne disait qu'on pouvait en
       mettre une, et l'adresse flottait sous le vide.

    2. AVEC UNE ADRESSE, L'IMAGE N'APPARAISSAIT PAS. Le `src` n'est
       écrit qu'au moment de PUBLIER : dans le formulaire, taper une
       adresse remplissait la balise et le `<img>` restait absent
       jusqu'au rechargement de la page. C'est le module qui le
       repose maintenant, à la frappe.

    3. PAS DE CRÉDIT, et une image qu'on n'a pas faite se crédite.

    LA FORME EST CELLE DE `cadreImage` DANS `fiche.ts`, au nom près :
    un cadre qui porte son rayon, l'image dedans, le crédit en tag par
    dessus, l'adresse en bas qui défile. Deux dessins pour la même
    chose dans le même forum, c'est deux choses à réapprendre. */
function cadre(
  classe: string,
  adresse: string,
  clefAdresse: string,
  clefCredit: string,
  credit: string,
  pourEcrire: boolean,
): string {
  const propre = adresse.trim();
  const img = propre === ""
    ? ""
    : `<img class="wmp__cadre-image" src="${echappe(propre)}" alt="" />`;
  return `<div class="${classe}">` +
    img +
    `<div class="wmp__credit-tag">${balise(clefCredit, credit, pourEcrire)}</div>` +
    //  L'ADRESSE PART AUSSI EN BALISE, et pas seulement dans le `src` :
    //  c'est elle que la relecture retrouve. Sans elle, rouvrir un
    //  pré-lien perdait toutes les images — le défaut que la fiche de
    //  présentation a payé une fois.
    `<div class="wmp__adresse">${balise(clefAdresse, adresse, pourEcrire)}</div>` +
    `</div>`;
}

function personneEnHtml(p: Personne, pourEcrire: boolean): string {
  const forme = p.ronde ? " wmp__lien--rond" : "";
  return `<div class="wmp__lien${forme}">` +
    cadre("wmp__cadre wmp__cadre--lien", p.image, "p-image", "p-credit", p.credit, pourEcrire) +
    `<div class="wmp__lien-texte">` +
    `<div class="wmp__lien-nom">${balise("p-nom", p.nom, pourEcrire)}</div>` +
    `<div class="wmp__lien-intitule">${balise("p-intitule", p.intitule, pourEcrire)}</div>` +
    `<div class="wmp__lien-description">${
      balise("p-description", p.description, pourEcrire)
    }</div>` +
    `</div>` +
    `</div><!--/lien-->`;
}

function histoireEnHtml(h: Histoire, modele: Modele, pourEcrire: boolean): string {
  //  LE MODE EST ÉCRIT, PAS DEVINÉ. Une chronologie d'un seul moment
  //  ressemble à un pavé, et un pavé qui commence par une date
  //  ressemble à une chronologie : deviner ferait changer de forme un
  //  pré-lien qu'on rouvre.
  //  LE BANDEAU MANQUAIT. « L'histoire : il manque le titre. Est-ce
  //  que tu peux aussi l'affichage exactement comme dans la
  //  présentation pour ce bloc ? » — 3 décembre. Les liens avaient le
  //  leur, les attentes aussi ; l'histoire commençait par du texte nu
  //  entre deux blocs titrés, et on ne savait pas ce qu'on lisait.
  //  ── ET UN GROUPE N'A PAS D'HISTOIRE, IL A UNE DESCRIPTION ────────
  //
  //  « Ne mets pas son histoire mais description du groupe plutôt. »
  //  — 3 décembre. Le bloc est le même — un pavé ou une chronologie —
  //  mais le mot change ce qu'on y écrit : sous « son histoire » on
  //  raconte une vie, sous « description du groupe » on dit ce qu'est
  //  le groupe. C'est le même partage que le bandeau des blocs, qui
  //  dit « les liens » ou « les personnages ».
  const bandeau = `<div class="wmp__bandeau">${
    modele === "groupe" ? "DESCRIPTION DU GROUPE" : "SON HISTOIRE"
  }</div>`;
  if (h.mode === "pave") {
    return `<div class="wmp__histoire wmp__histoire--pave">` +
      bandeau +
      `<wmp-h-mode>pave</wmp-h-mode>` +
      `<div class="wmp__pave">${balise("h-texte", h.texte, pourEcrire)}</div>` +
      `</div>`;
  }
  const moments = h.moments.map((m) =>
    `<div class="wmp__moment">` +
    `<div class="wmp__moment-date">${balise("m-date", m.date, pourEcrire)}</div>` +
    `<div class="wmp__moment-corps">` +
    //  L'IMAGE VIENT AVANT LE TEXTE, comme dans la présentation : elle
    //  flotte à gauche et le texte l'habille.
    cadre(
      "wmp__cadre wmp__cadre--moment",
      m.image,
      "m-image",
      "m-credit",
      m.credit,
      pourEcrire,
    ) +
    `<div class="wmp__moment-texte">${balise("m-texte", m.texte, pourEcrire)}</div>` +
    `</div>` +
    `</div><!--/moment-->`
  ).join("");
  return `<div class="wmp__histoire wmp__histoire--chrono">` +
    bandeau +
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
  //  LES COLONNES AUSSI, pour la même raison, et au même endroit : ce
  //  qui décide de la mise en page se garde dans le message.
  bouts.push(`<wmp-colonnes>${p.colonnes}</wmp-colonnes>`);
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
    bouts.push(
      `<div class="wmp__haut">` +
        `<div class="wmp__avatar">` +
        cadre(
          "wmp__cadre wmp__cadre--avatar",
          p.avatar,
          "avatar",
          "avatar-credit",
          p.avatarCredit,
          ecrire,
        ) +
        `</div>` +
        `<div class="wmp__infos">` +
        `<div class="wmp__bandeau">SES INFORMATIONS</div>` +
        //  ── PAS D'ESPACE ENTRE L'ÉTIQUETTE ET LA VALEUR ────────────
        //
        //  « L'écart entre le champ et le contenu du champ est
        //  bizarre. Mets plutôt un after après le champ et rapproche
        //  le contenu du champ. » — 3 décembre.
        //
        //  L'écart était fait de DEUX choses qui s'ajoutaient : une
        //  marge de huit pixels sur l'étiquette, et une espace écrite
        //  ici, dans le balisage. Onze pixels mesurés sur le forum
        //  entre « ÂGE » et « 21 ans », sans rien pour dire que l'un
        //  nomme l'autre.
        //
        //  L'ESPACE PART, le deux-points arrive dans la feuille, et
        //  la ligne se range en flex : une valeur longue tient alors
        //  sa propre colonne au lieu de repasser sous l'étiquette.
        IDENTITE.map((c) =>
          `<div class="wmp__info"><y>${c.etiquette}</y>` +
          `${b(c.clef, p.identite[c.clef] ?? "")}</div>`
        ).join("") +
        //  ── LE CARACTÈRE EST UNE INFORMATION, PAS UN BLOC ──────────
        //
        //  « Caractère : propose un champ plus haut. Comme dans la
        //  présentation. Le caractère va avec le reste des infos par
        //  contre. Donc ce n'est pas un bloc solitaire. » — 3
        //  décembre. Il était seul entre l'identité et l'histoire,
        //  avec son propre encadré : trois blocs là où il y a deux
        //  idées. Il rentre dans la carte d'identité, en dernier et
        //  sur toute sa largeur, parce qu'il se lit en lignes et pas
        //  en mots.
        `<div class="wmp__info wmp__info--large"><y>${"Caractère"}</y>${
          b("caractere", p.caractere)
        }</div>` +
        `</div>` +
        `</div>`,
    );
  }

  bouts.push(histoireEnHtml(p.histoire, p.modele, ecrire));

  //  ── LES BLOCS DE LIEN ───────────────────────────────────────────
  //
  //  Le même bloc dans les deux modèles, et seul le bandeau change :
  //  ce sont « ses liens avec plusieurs joueurs » d'un côté, « les
  //  différents personnages » de l'autre.
  //  LE NOMBRE DE COLONNES EST UNE CLASSE, pas un style en ligne :
  //  Forumactif garde les deux, mais une classe se relit, se surcharge
  //  dans la feuille, et change au téléphone — trois colonnes sur 390
  //  pixels ne sont pas trois colonnes, quoi qu'on ait choisi.
  bouts.push(
    `<div class="wmp__liens wmp__liens--c${p.colonnes}">` +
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
    credit: lire(bloc, "p-credit"),
  }));
  return {
    modele,
    titre: lire(html, "titre"),
    sousTitre: lire(html, "soustitre"),
    avatar: lire(html, "avatar"),
    //  `avatar-credit` ET PAS `avatar` : `lire` n'est pas gourmand et
    //  les deux balises sont distinctes, donc aucune des deux ne
    //  mange l'autre.
    avatarCredit: lire(html, "avatar-credit"),
    identite,
    caractere: lire(html, "caractere"),
    histoire: lireHistoire(html),
    //  AU MOINS UN BLOC, toujours : un pré-lien relu sans aucun lien
    //  rouvrirait un formulaire sans rien à remplir.
    personnes: personnes.length === 0 ? [personneVide()] : personnes,
    colonnes: lireColonnes(lire(html, "colonnes")),
    attentes: lire(html, "attentes"),
  };
}

/** Les blocs de lien AVEC leur balise ouvrante, pour y relire la
 *  classe de forme. */
function blocsDePersonneEntiers(html: string): readonly string[] {
  const out: string[] = [];
  for (const m of html.matchAll(new RegExp(UN_BLOC_DE_LIEN))) out.push(m[0]);
  return out;
}

export { lireTous };
