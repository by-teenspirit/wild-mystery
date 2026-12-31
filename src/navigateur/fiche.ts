// ════════════════════════════════════════════════════════════════════
//  La fiche de présentation — ce qu'elle contient, ce qu'elle publie,
//  et comment on la relit.
//
//  « Normalement, quand on crée un sujet [dans Présentations] ça
//  remplit un formulaire HTML. Et d'ailleurs quand on édite son
//  message, ce serait super que ça reste comme ça. » — 23 novembre.
//
//  ── LA SECONDE PHRASE COMMANDE TOUT LE FICHIER ──────────────────────
//
//  Un formulaire qui écrit un message, n'importe qui l'écrit. Un
//  formulaire qui SE RELIT dans le message qu'il a écrit demande que le
//  message publié soit lisible par une machine — et ça, ça se décide
//  avant d'écrire la première ligne, pas après.
//
//  **LE MESSAGE PUBLIÉ EST LE SEUL ENTREPÔT.** Rien n'est gardé en
//  base, rien dans `localStorage`. La fiche appartient au joueur : il
//  peut la retoucher à la main, la déplacer, la citer. Si on gardait
//  une copie ailleurs, les deux divergeraient le premier jour où
//  quelqu'un corrige une faute de frappe dans son sujet.
//
//  C'est le même choix que la fiche de liens du carnet (`33-…`, § 4) :
//  « le carnet est l'éditeur, le sujet est la publication ». Ici
//  l'éditeur est la page de réponse elle-même, parce que c'est là
//  qu'elle l'a demandé.
//
//  ── POURQUOI UNE BALISE PAR CHAMP, ET PAS UN ATTRIBUT ───────────────
//
//  Il faut retrouver chaque valeur dans le HTML publié. Trois routes :
//
//   1. `data-champ="surnom"` — le plus propre à lire, et **non
//      vérifié** : je n'ai pas pu ouvrir la page de réponse du forum
//      pour m'assurer que Forumactif laisse passer les attributs
//      `data-`. Parier là-dessus, c'est livrer une fiche qui ne se
//      relit pas.
//   2. Une classe — `class="bk1"` traverse, l'ancienne fiche le prouve.
//      Mais une classe se perd au copier-coller entre deux fiches, et
//      elle se confond avec celles de la mise en page.
//   3. **Une balise par champ** — `<wmf-surnom>…</wmf-surnom>`.
//      L'ancienne fiche emploie déjà `<y>`, `<x>`, `<tw>`, `<ifn>`,
//      `<iat>` : ces balises-là traversent, mesurées dans le sujet t50.
//
//  C'est la troisième. Elle a un second avantage, décisif ici : **elle
//  se lit sans DOM.** Le dépôt n'embarque aucun analyseur HTML — pas de
//  dépendance réseau, c'est la règle — donc une lecture par DOM ne
//  serait testable que dans un navigateur, et l'aller-retour est
//  précisément ce qui doit être prouvé sans en ouvrir un.
//
//  Et le contenu du joueur peut contenir n'importe quoi : du gras, des
//  sauts de ligne, des balises à lui. Une balise unique par champ rend
//  la fermeture non ambiguë — personne n'écrit `</wmf-surnom>` dans son
//  histoire.
//
//  ── L'ALLER-RETOUR EST LA PROPRIÉTÉ, ET ELLE EST TESTÉE ─────────────
//
//      lireUneFiche(publier(f)) === f
//
//  Tout le reste en découle. Un champ qu'on ajoute sans le faire
//  traverser casse ce test, et c'est voulu.
// ════════════════════════════════════════════════════════════════════

/** Un champ de texte de la fiche, tel qu'il se demande et se publie. */
export type Champ = {
  /** La clé technique. Elle nomme la balise publiée : `wmf-<clef>`. */
  readonly clef: string;
  /** Ce que le joueur lit à côté du champ, et ce qui s'imprime dans la
   *  fiche. **C'est le texte de l'ancienne fiche**, mot pour mot. */
  readonly etiquette: string;
  /** Ce qu'on écrit dans le champ vide, pour dire ce qu'on en attend.
   *  Jamais publié : c'est une aide de saisie, pas une valeur. */
  readonly exemple?: string;
  /** Un paragraphe plutôt qu'une ligne. « On doit pouvoir écrire
   *  quelques mots ou un paragraphe pour chaque si on veut. » */
  readonly long?: boolean;
};

/*  ── LES INFORMATIONS DU PERSONNAGE ────────────────────────────────

    L'ORDRE EST CELUI QU'ELLE A DICTÉ, et il n'est pas innocent : la
    date de naissance, l'origine et le métier arrivent AVANT le
    starter, parce que c'est d'eux que le staff déduit son niveau
    (`107-…`). Un formulaire qui demanderait le Pokémon d'abord ferait
    choisir avant de savoir.

    « ALLÉGEANCE » REMPLACE « MEMBRE D'UNE ORGANISATION » de l'ancienne
    fiche : c'est le mot qu'elle emploie maintenant, et c'est celui de
    l'annexe 14. */
export const IDENTITE: readonly Champ[] = [
  { clef: "surnom", etiquette: "SURNOM", exemple: "comment on l'appelle" },
  { clef: "pronoms", etiquette: "PRONOMS", exemple: "ceux du personnage" },
  /*  L'ÂGE SEUL, PAS LA DATE. « On va garder juste l'âge je pense et
      ne pas mettre toute la date de naissance, ça facilite la
      recherche » — 3 décembre 2026.

      Elle a raison deux fois. Pour la recherche d'abord : le
      répertoire range les personnages par tranche d'âge, et il lisait
      la tranche en cherchant le premier nombre de deux ou trois
      chiffres du champ. Sur la fiche d'Erin, « 13 novembre 1988
      (38 ans) » donnait donc 13 — le JOUR — et la rangeait dans les
      moins de dix-huit ans. Le défaut était dans la page depuis le
      début ; demander l'âge seul le supprime au lieu de le rattraper.

      LA CLEF RESTE `naissance`. C'est le nom de la colonne en base et
      du champ de profil Forumactif : la renommer demanderait une
      migration et un recollage, pour aucun gain visible. Ce que le
      joueur lit, c'est l'étiquette. */
  {
    clef: "naissance",
    etiquette: "ÂGE",
    exemple: "22 ans",
  },
  {
    clef: "origine",
    etiquette: "VILLE ET RÉGION D'ORIGINE",
    exemple: "Port-Amarée, Rhode",
  },
  /*  L'ADRESSE EN TROIS CHAMPS. « Ce serait cool d'être un peu précis
      sur les lieux d'habitation (la ville, le type d'habitation, le
      numéro). » — 23 décembre 2026. Trois champs et pas un : le bottin
      range par ville puis par type, et « maison 7 à Port-Amarée » écrit
      d'un trait ne se range pas.

      LA VILLE ET LE TYPE SE CHOISISSENT dans l'éditeur, comme l'espèce
      du starter : tapés, « Port Amarée » et « Port-Amarée » feraient
      deux villes. */
  { clef: "h-ville", etiquette: "VILLE DE RÉSIDENCE", exemple: "sa ville" },
  { clef: "h-type", etiquette: "TYPE DE LOGEMENT", exemple: "maison, appartement…" },
  { clef: "h-numero", etiquette: "NUMÉRO", exemple: "7" },
  /*  LA PORTE, DANS UN IMMEUBLE OU UN HÔTEL. « un numéro pour le
      building (genre 1007), et ensuite appartement #7 » — 28 décembre
      2026. Le numéro au-dessus devient celui de l'immeuble. */
  { clef: "h-appart", etiquette: "APPARTEMENT OU CHAMBRE", exemple: "7" },
  { clef: "orientation", etiquette: "ORIENTATION SEXUELLE" },
  { clef: "statut", etiquette: "STATUT CIVIL" },
  { clef: "metier", etiquette: "MÉTIER" },
  {
    clef: "allegeance",
    etiquette: "ALLÉGEANCE",
    exemple: "un clan, le Groupe Ombre, aucune…",
  },
  { clef: "traits", etiquette: "TRAITS DE CARACTÈRE", long: true },
];

/*  ── DERRIÈRE L'ÉCRAN ──────────────────────────────────────────────

    LES ÉTIQUETTES SONT CELLES DE L'ANCIENNE FICHE, mot pour mot,
    relevées dans le sujet t50. On ne réécrit pas leur texte.

    « IMAGE POUR LA TRAINER CARD » en dernier, comme là-bas. */
export const JOUEUR: readonly Champ[] = [
  { clef: "j-pseudo", etiquette: "PSEUDO/PRÉNOM" },
  { clef: "j-age", etiquette: "ÂGE" },
  { clef: "j-pronoms", etiquette: "PRONOMS", exemple: "les tiens" },
  { clef: "j-region", etiquette: "RÉGION/PAYS" },
  { clef: "j-avatar", etiquette: "AVATAR", exemple: "qui te sert de visage" },
  { clef: "j-groupe", etiquette: "GROUPE CHOISI" },
  {
    clef: "j-type",
    etiquette: "TYPE DE PERSONNAGE",
    exemple: "inventé, pré-lien, pv ?",
  },
  { clef: "j-connaissance", etiquette: "D'OÙ NOUS CONNAIS-TU ?" },
  { clef: "j-avis", etiquette: "AVIS SUR LE FORUM", long: true },
  //  PLUS DE CHAMP « CRÉDITS » LIBRE. « Dans le cadre "derrière
  //  l'écran", enlève le champ crédits. » — 25 novembre. Les deux
  //  crédits qui comptent sont attachés à leur image depuis le 24, en
  //  tag sous le cadre ; celui-ci ne restait que par habitude.
  { clef: "j-credit-avatar", etiquette: "L'AVATAR", exemple: "crédit" },
  { clef: "j-credit-tcard", etiquette: "L'IMAGE CARRÉE", exemple: "crédit" },
  { clef: "j-autre", etiquette: "AUTRE", exemple: "une dernière information ?" },
  {
    clef: "j-tcard",
    etiquette: "IMAGE POUR LA TRAINER CARD",
    exemple: "en png et carrée de préférence",
  },
];

/*  ── LE GROUPE OMBRE ───────────────────────────────────────────────

    « On la garde, en option du formulaire » — 23 novembre. Une case à
    cocher ajoute ce bloc ; décochée, il ne s'écrit pas du tout.

    LES CINQ QUESTIONS SONT CELLES DE L'ANCIENNE FICHE, mot pour mot. */
export const OMBRE: readonly Champ[] = [
  { clef: "o-avis", etiquette: "Que pensez-vous de l'organisation ?", long: true },
  { clef: "o-connue", etiquette: "Comment l'avez-vous connue ?", long: true },
  { clef: "o-role", etiquette: "Quel est votre rôle en son sein ?", long: true },
  { clef: "o-pourquoi", etiquette: "Pourquoi avoir rejoint la Team Ombre ?", long: true },
  { clef: "o-obscurs", etiquette: "Que pensez-vous des Pokémons Obscurs ?", long: true },
];

/** Une entrée de chronologie : une date, ce qui s'y est passé. */
export type Moment = {
  readonly date: string;
  readonly texte: string;
  /** Une image ou un gif pour ce moment-là. « Faudrait permettre de
   *  rajouter un gif ou une image pour chaque moment de la
   *  chronologie » — 24 novembre. */
  readonly image: string;
  /** Qui l'a faite. Une image qu'on pose se crédite, comme l'avatar
   *  et la carte. */
  readonly credit: string;
};

/** L'histoire, dans la forme que le joueur a choisie.
 *
 *  « Soit de faire un grand pavé et de pouvoir ajouter des balises de
 *  texte comme on veut. Soit faire une chronologie. » — et c'est le
 *  joueur qui choisit, pas nous. */
export type Histoire =
  | { readonly mode: "pave"; readonly texte: string }
  | { readonly mode: "chronologie"; readonly moments: readonly Moment[] };

/** Le premier Pokémon.
 *
 *  NI NIVEAU NI ATTAQUES, et c'est une règle, pas un oubli : « les
 *  niveaux ne sont pas choisis par les joueurs, le staff les attribuera
 *  selon l'âge, le métier et le passé du personnage » (`107-…`).
 *  L'ancienne fiche faisait taper « ATTAQUE 0PP (PUISSANCE) » quatre
 *  fois ; ce n'est plus au joueur de les écrire. */
export type Starter = {
  readonly especeId: number;
  /** Le nom de l'espèce, publié tel quel : la fiche doit rester
   *  lisible sans aller chercher le catalogue. */
  readonly espece: string;
  readonly surnom: string;
  readonly talent: string;
  /** Le numéro du talent dans `data/talents.json`.
   *
   *  LE NOM NE SUFFIT PAS À LA VALIDATION : `valider_le_personnage`
   *  ne connaît que `talent_id`, et les 260 talents vivent dans le
   *  dépôt, pas en base (0063). Zéro quand on ne l'a pas — une fiche
   *  écrite avant le 1er décembre, ou un talent absent du catalogue.
   *  Mieux vaut un numéro à poser plus tard qu'une fiche qu'on refuse
   *  de lire. */
  readonly talentId: number;
  /** « Compagnon d'une vie » — comment le personnage l'a rencontré.
   *  C'est ce paragraphe qui permet au staff d'évaluer le niveau. */
  readonly rencontre: string;
};

export type Fiche = {
  /** Le nom du personnage, en titre, collé à gauche. */
  readonly nom: string;
  /** La phrase sous le nom — une réplique, un titre de chanson, ce
   *  que le joueur veut. C'est un CHAMP À PART des trigger warnings :
   *  « avoir une section différente pour les triggers warnings et
   *  pour le sous-titre », 24 novembre. Les deux se suivaient sous le
   *  nom et se lisaient comme une seule ligne. */
  readonly sousTitre: string;
  /** Les trigger warnings, en tête, comme dans l'ancienne fiche —
   *  mais dans leur propre encadré, étiquette comprise : un
   *  avertissement qui ressemble à un sous-titre n'avertit personne. */
  readonly tw: string;
  /** L'adresse de l'image de la colonne de gauche. « On peut rajouter
   *  le lien de l'avatar pour afficher l'avatar qu'on souhaite dans sa
   *  fiche. » */
  readonly avatar: string;
  readonly identite: Readonly<Record<string, string>>;
  readonly histoire: Histoire;
  readonly starter: Starter | null;
  /** L'ancienne équipe, en texte libre — « le starter, et un champ
   *  libre pour le reste », 23 novembre. Quatre emplacements
   *  mécaniques auraient demandé une mécanique de récupération que
   *  personne n'a encore décrite. */
  readonly ancienneEquipe: string;
  readonly ombre: Readonly<Record<string, string>> | null;
  readonly joueur: Readonly<Record<string, string>>;
};

/** La fiche vide, celle qu'un sujet neuf présente. */
export function ficheVide(): Fiche {
  const vides = (champs: readonly Champ[]) =>
    Object.fromEntries(champs.map((c) => [c.clef, ""]));
  return {
    nom: "",
    sousTitre: "",
    tw: "",
    avatar: "",
    identite: vides(IDENTITE),
    histoire: { mode: "pave", texte: "" },
    starter: null,
    ancienneEquipe: "",
    ombre: null,
    joueur: vides(JOUEUR),
  };
}

// ── publier ─────────────────────────────────────────────────────────

/*  CE QU'ON N'ÉCHAPPE PAS, ET POURQUOI.

    Le texte du joueur part TEL QUEL dans le message. C'est voulu :
    « pouvoir ajouter des balises de texte comme on veut » — du gras,
    de l'italique, une citation. L'échapper ferait apparaître
    `&lt;b&gt;` dans sa fiche.

    LE SEUL ENDROIT QU'ON PROTÈGE EST LA FERMETURE DE NOS PROPRES
    BALISES : un joueur qui écrirait `</wmf-surnom>` dans son histoire
    couperait la fiche en deux à la relecture. On remplace ce motif-là,
    et rien d'autre. Il ne peut pas apparaître par accident.

    CE N'EST PAS UNE PROTECTION DE SÉCURITÉ. Forumactif autorise déjà
    le HTML dans les messages, et c'est le joueur qui écrit son propre
    message : il ne peut atteindre que sa propre fiche. La protection
    du forum, c'est le filtre de Forumactif, pas celui-ci. */
/*  LE SÉPARATEUR EST UN ESPACE DE LARGEUR NULLE, ÉCRIT EN ÉCHAPPEMENT.

    Il se glisse entre le `<` et le reste, donc le motif ne correspond
    plus à une balise à la relecture, et il ne se voit pas dans la
    fiche publiée.

    `"\u200b"` ET PAS LE CARACTÈRE LUI-MÊME : un caractère invisible
    posé en clair dans un fichier source est une ligne que personne ne
    peut relire, ni chercher, ni corriger. */
const SEPARE = "\u200b";

function sur(texte: string): string {
  //  LA BARRE SE GARDE, et c'est tout le piège : écrire « `/` » dans
  //  le remplacement transformait un `<wmf-nom>` OUVRANT en
  //  `</wmf-nom>` FERMANT à la relecture. Le texte du joueur en
  //  ressortait changé, et seul le groupe capturé le rend fidèlement.
  return texte.replace(/<(\/?)wmf-/gi, `<${SEPARE}$1wmf-`);
}

/** Ce que `sur` a mis de côté, rendu tel qu'il a été tapé. */
function rendu(texte: string): string {
  return texte.replace(new RegExp(`<${SEPARE}(/?)wmf-`, "g"), "<$1wmf-");
}

/*  CE QU'IL FAUT ÉCHAPPER POUR L'ÉDITEUR, ET SEULEMENT POUR LUI.

    L'éditeur rend cette fiche puis rend chaque valeur modifiable sur
    place. Or une valeur PORTE LES BALISES DU JOUEUR — « pouvoir
    ajouter des balises de texte comme on veut » — et le navigateur les
    analyse : son `<b>mardi</b>` devient un vrai élément dans la zone.

    LA PERTE EST SILENCIEUSE ET DÉFINITIVE. Relire la zone rend
    « mardi » sans ses balises ; la frappe suivante réécrit le message
    avec cette version appauvrie, et le joueur voit son gras disparaître
    sans savoir ce qui l'a mangé. Mesuré le 23 novembre, sur le vrai
    navigateur.

    Pour l'écran, le texte du joueur est donc du TEXTE : ses balises
    s'affichent telles qu'il les a tapées, et se relisent telles
    quelles. Pour le message, rien n'est échappé — c'est tout l'objet.

    `sur` NE SUFFIRAIT PAS : elle ne protège que `<wmf-`, ce qui
    empêche de forger une balise à nous, pas d'en faire analyser
    d'autres. */
function echappe(texte: string): string {
  return texte
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/*  CE QU'UN CHAMP VIDE AFFICHE, À L'ÉCRAN COMME DANS LE MESSAGE.
 *
 *  « Si je remplis rien, la fiche doit quand même garder son gabarit,
 *  avoir du texte par défaut » — 24 novembre, devant une fiche de test
 *  qui ne montrait que deux bandeaux.
 *
 *  LA TABLE EST ICI, ET PAS DANS L'ADAPTATEUR, parce que les deux
 *  rendus s'en servent : l'éditeur la pose sur ses zones, le message
 *  l'écrit en attribut. Deux tables auraient divergé au premier mot
 *  changé. */
export const INVITES: Readonly<Record<string, string>> = Object.fromEntries([
  ["nom", "Nom de ton personnage"],
  ["soustitre", "une phrase, une réplique, un titre de chanson"],
  [
    "tw",
    "sujets présents dans ta présentation pouvant heurter la sensibilité de " +
    "certains lecteurs.",
  ],
  ["avatar", "l'adresse de l'image à afficher à gauche"],
  ["histoire", "son histoire, aussi longue que tu veux"],
  ["m-date", "2015, ou « l'hiver d'après »"],
  ["m-texte", "ce qui s'est passé"],
  ["m-image", "l'adresse d'une image ou d'un gif, si tu veux"],
  ["m-credit", "crédit"],
  ["s-surnom", "son surnom, si tu lui en donnes un"],
  ["s-espece", "l'espèce de ton premier Pokémon"],
  ["s-talent", "son talent"],
  [
    "s-rencontre",
    "comment vous vous êtes rencontrés — c'est ce qui permet au staff de " +
    "fixer son niveau",
  ],
  [
    "ancienne",
    "les Pokémon que ton personnage avait déjà, et qu'il récupérera aux paliers",
  ],
  ...OMBRE.map((c) => [c.clef, "ta réponse"] as const),
  ...IDENTITE.map((c) => [c.clef, c.exemple ?? c.etiquette.toLowerCase()] as const),
  ...JOUEUR.map((c) => [c.clef, c.exemple ?? c.etiquette.toLowerCase()] as const),
]);

/*  LES TROIS BALISES QUI NE SONT PAS DU TEXTE À LIRE : trois adresses
    d'image. Le message les porte mais ne les montre pas, donc un
    texte par défaut n'y serait lu par personne — et s'afficherait si
    une feuille de style venait à manquer.

    `s-id` EN SORT LE 1er DÉCEMBRE : les deux numéros passent
    maintenant par `numero()`, qui n'écrit la balise que quand il y a
    un nombre. Rien à rendre muet là où rien n'est écrit. */
const MUETTES = new Set(["avatar", "j-tcard", "m-image"]);

function balise(clef: string, valeur: string, brut = false): string {
  const dedans = brut ? echappe(valeur) : sur(valeur);
  //  LE TEXTE PAR DÉFAUT NE PART QUE DANS LE MESSAGE. L'éditeur pose
  //  le sien sur la zone, au moment où il la branche.
  const vide = !brut && dedans.trim() === "" && !MUETTES.has(clef)
    ? ` data-vide="${echappe(INVITES[clef] ?? "")}"`
    : "";
  return `<wmf-${clef}${vide}>${dedans}</wmf-${clef}>`;
}

/*  UN NUMÉRO, OU RIEN DU TOUT.

    Zéro n'est pas un identifiant : c'est « on ne sait pas encore ».
    Une balise `<wmf-s-tid>0</wmf-s-tid>` afficherait « (#0) » sur la
    carte, et une balise vide afficherait « (#) » — la feuille de
    style pose les parenthèses, elle ne peut pas deviner qu'il n'y a
    rien dedans. On n'écrit donc la balise que quand il y a un
    nombre, et son absence est la bonne réponse. */
function numero(clef: string, valeur: number): string {
  return Number.isInteger(valeur) && valeur > 0 ? `<wmf-${clef}>${valeur}</wmf-${clef}>` : "";
}

/** Les champs qui ne se publient que remplis — voir `bloc`. */
const SANS_OBJET_SI_VIDE = new Set(["h-appart"]);

/** L'intitulé des deux numéros, selon le logement choisi.
 *
 *  « Améliorer l'affichage des champs du logement » — 31 décembre 2026.
 *  « NUMÉRO » tout court ne disait pas de quoi, et « APPARTEMENT OU
 *  CHAMBRE » laissait la personne trancher à la place de la fiche. */
export function etiquetteDuLogement(c: Champ, type: string): string {
  const hotel = /h[ôo]tel/i.test(type);
  const immeuble = /^\s*(appartement|duplex|loft)\s*$/i.test(type);
  if (c.clef === "h-numero") {
    return hotel
      ? "NUMÉRO DE L'HÔTEL"
      : immeuble
      ? "NUMÉRO DE L'IMMEUBLE"
      : "NUMÉRO DU LOGEMENT";
  }
  if (c.clef === "h-appart") {
    return hotel ? "NUMÉRO DE CHAMBRE" : "NUMÉRO D'APPARTEMENT";
  }
  return c.etiquette;
}

function bloc(
  champs: readonly Champ[],
  valeurs: Readonly<Record<string, string>>,
  ecrire: boolean,
): string {
  //  UN CHAMP VIDE GARDE SON ÉTIQUETTE. « Si les champs ne sont pas
  //  remplis, tu dois quand même afficher le label » — 24 novembre.
  //
  //  C'est l'inverse de ce qu'on faisait, et la raison a changé avec
  //  la forme. Tant qu'un champ était une ligne, « SURNOM » tout seul
  //  n'apprenait rien et occupait une ligne pour rien. Depuis que
  //  chaque champ est un bloc avec son étiquette au-dessus, les
  //  retirer trouait la grille : une fiche à trois champs sur dix
  //  n'avait plus de forme, et deux fiches côte à côte n'avaient plus
  //  la même. L'étiquette dit aussi ce que le joueur a choisi de ne
  //  pas remplir, ce qui est une information pour le staff.
  //
  //  LES SECTIONS ENTIÈRES, ELLES, RESTENT FACULTATIVES : le starter,
  //  l'organisation, les trigger warnings, le sous-titre. Une carte de
  //  Pokémon vide n'est pas un champ vide, c'est une rubrique qui ne
  //  concerne pas ce personnage.
  //
  //  ── UN CHAMP EST UN BLOC, ET L'ÉTIQUETTE EST AU-DESSUS ───────────
  //
  //  « Mets sur une seule [colonne], les gens ont tendance à
  //  développer et à écrire quelques lignes pour chaque info. »
  //  — 23 novembre.
  //
  //  C'est ce qui a décidé la forme. Tant que les valeurs tenaient en
  //  trois mots, « MÉTIER : ranger » sur une ligne suffisait. À quatre
  //  lignes de texte, l'étiquette se perd au milieu du paragraphe
  //  précédent : il faut qu'elle ouvre son champ, pas qu'elle le
  //  coupe.
  //
  //  `data-long` MARQUE CEUX QUI NE SE RANGENT PAS EN GRILLE — l'avis
  //  sur le forum, les traits de caractère. Le CSS leur donne la
  //  largeur entière ; sans cette marque, une colonne de grille
  //  s'étirerait sur la hauteur d'un paragraphe et laisserait un trou
  //  en face.
  return champs
    //  LA PORTE N'EST PAS UN CHAMP VIDE, C'EST UN CHAMP SANS OBJET chez
    //  qui vit dans une maison : publiée vide, elle n'apprendrait rien.
    //  L'éditeur, lui, la garde — c'est lui qui la cache selon le type.
    .filter((c) => ecrire || !SANS_OBJET_SI_VIDE.has(c.clef) || (valeurs[c.clef] ?? "") !== "")
    .map((c) =>
      `<div class="wmf__champ"${c.long === true ? ` data-long="oui"` : ""}>` +
      `<y>${etiquetteDuLogement(c, valeurs["h-type"] ?? "")}</y> ` +
      balise(c.clef, valeurs[c.clef] ?? "", ecrire) +
      `</div>`
    )
    .join("");
}

/*  CE QUI SORT DU BLOC « DERRIÈRE L'ÉCRAN », ET POURQUOI.

    Deux champs du joueur ne sont pas du texte : ce sont des adresses
    d'image, et les laisser en texte afficherait une URL de deux cents
    caractères au milieu de la fiche.

    LE FACECLAIM MONTE EN TÊTE, dans un encadré sous
    l'image du personnage — « le mieux, mettre ça sous l'avatar, dans
    un encadré », 23 novembre. C'est là qu'on le cherche : à côté du
    visage, pas trente écrans plus bas.

    L'IMAGE DE LA TRAINER CARD est carrée, et elle s'affiche. « C'est
    une image carrée. Le mieux, c'est de mettre le lien et de
    l'intégrer dans la fiche pour que ça rende bien. » */
/*  LES DEUX ADRESSES D'IMAGE NE SONT PAS DU TEXTE : elles montent en
    tête de leur bloc, sous forme d'image. */
const DANS_LA_TETE = new Set(["j-avatar", "j-tcard"]);

/*  LES DEUX CRÉDITS D'IMAGE VIVENT DANS LEUR CADRE, en haut à droite
    de l'image qu'ils créditent — voir `cadreImage`. Ils sortent donc
    de la grille, comme les deux adresses. */
const CREDITS = new Set(["j-credit-avatar", "j-credit-tcard"]);

const JOUEUR_EN_BLOC: readonly Champ[] = JOUEUR.filter(
  (c) => !DANS_LA_TETE.has(c.clef) && !CREDITS.has(c.clef),
);

/** Comment rendre la fiche. */
export type Rendu = {
  /** Rendre AUSSI ce qui est vide : chaque champ, le bloc du starter,
   *  le bloc de l'organisation.
   *
   *  ── POURQUOI CETTE OPTION EXISTE ────────────────────────────────
   *
   *  « Je veux pas juste remplir les champs. Je veux visuellement
   *  remplir ma fiche de présentation. » — 23 novembre.
   *
   *  L'éditeur n'est pas un formulaire posé à côté de la fiche : c'est
   *  la fiche, rendue par cette fonction, dont chaque valeur devient
   *  une zone où l'on écrit. Une seule mise en page, donc, pour
   *  l'écran et pour le message — et rien à faire diverger.
   *
   *  Mais la fiche publiée TAIT ce qui est vide, et c'est voulu. Un
   *  champ qu'on ne rend pas n'offre aucune zone où écrire — et c'est
   *  précisément celui qu'il reste à remplir. D'où cette option :
   *  l'écran montre tout, le message ne garde que ce qui est rempli.
   *
   *  ELLE NE CHANGE RIEN PAR DÉFAUT, et l'aller-retour qui fait foi
   *  (`publier` → `lireUneFiche`) est mesuré sans elle. */
  readonly pourEcrire?: boolean;

  /** L'adresse complète du sprite du starter, ou rien.
   *
   *  ── POURQUOI UNE ADRESSE TOUTE FAITE ────────────────────────────
   *
   *  Elle est écrite DANS le message, et c'est la seule façon : un
   *  message est du HTML figé, aucun script n'y tourne pour aller
   *  chercher l'image plus tard.
   *
   *  MAIS ON NE LA CALCULE PLUS ICI. C'était `racine` et un chemin
   *  deviné, qui menait au PNG que nous figions nous-mêmes. « Si tu
   *  les prends pas animé, évite de prendre l'animé et de le figer »
   *  — 23 novembre : on sert maintenant le GIF d'origine, dont
   *  l'adresse dépend de la source qui a l'espèce et que seule la
   *  couverture connaît. `data/starters.json` la porte, déjà chargé
   *  par l'éditeur, et l'appelant la passe telle quelle.
   *
   *  Sans adresse, pas d'image — et pas d'image cassée non plus. */
  readonly sprite?: string;
};

const STARTER_VIDE: Starter = {
  especeId: 0,
  espece: "",
  surnom: "",
  talent: "",
  talentId: 0,
  rencontre: "",
};

/** Le message à publier, tel qu'il entrera dans l'éditeur.
 *
 *  ── LA MISE EN PAGE EST CELLE QU'ELLE A DÉCRITE ───────────────────
 *
 *  « Le nom du personnage en haut, en titre, collé à gauche. En
 *  dessous, 2 colonnes : une pour l'avatar […], à droite les
 *  informations du personnage. »
 *
 *  PAS DE `<center>`, contrairement à l'ancienne fiche : « collé à
 *  gauche » est une consigne, et c'est la seule différence de fond
 *  avec la mise en page de la V1.
 *
 *  LES DEUX COLONNES SONT UN FLEX, pas un tableau — « je veux pas de
 *  tableau, que du flexbox ». Le CSS vit dans la feuille du forum ;
 *  ici on ne pose que la structure et les classes. */
/*  ── LES TROIS NOTES, MOT POUR MOT ─────────────────────────────────

    Ce sont SES phrases, du 24 novembre, et elles ne se réécrivent
    pas : elles disent des règles du forum — quel Pokémon de départ
    est permis, ce qui se récupère à quel palier — et une reformulation
    changerait la règle.

    ELLES NE PARTENT PAS DANS LE MESSAGE. Ce sont des consignes pour
    qui remplit sa fiche, pas du contenu de fiche : les laisser
    partir ferait apparaître le règlement en double sous chaque
    présentation publiée. */
const HISTOIRE_NOTE = "Tu es libre d'écrire avec la forme qu'il te plaît : soit " +
  "d'un seul tenant, soit sous la forme d'une chronologie. Plusieurs balises " +
  "semblables au bloc d'édition ont été ajoutées pour faciliter la " +
  "personnalisation. Tu es libre de rajouter d'autres balises, de mettre une " +
  "image, un tableau ou tout ce qui pourrait te sembler intéressant pour " +
  "l'histoire de ton personnage.";

const COMPAGNON_NOTE = "Nous avons conscience que votre personnage a eu une vie " +
  "avant d'écrire cette présentation. Dans un soucis de cohérence, nous avons " +
  "décidé qu'il serait possible d'avoir n'importe quel pokémon de départ, tant " +
  "qu'il est au stade 1. (hors légendaires, fabuleux, fossiles, " +
  "Ultra-Chimères et Pokémon Paradoxes) Vous êtes libre de choisir son talent. Lors de votre validation, " +
  "nous lui attribuerons un niveau en fonction de l'âge de votre personnage, de " +
  "son métier et du passé du personnage et du pokémon. Les formes d'Hisui, de " +
  "Galar et d'Alola sont possibles à condition de bien justifier la raison. " +
  //  28 décembre 2026, Callista : « le starter est pas chromatique ».
  "Votre pokémon de départ ne peut pas être chromatique.";

const EQUIPE_NOTE = "Toujours dans un soucis de cohérence, nous avons estimé que " +
  "votre personnage ne débarque pas forcément avec 1 seul pokémon. C'est " +
  "pourquoi vous avez la possibilité de décrire jusqu'à 2 pokémons dans cette " +
  "section qui font partie de votre vie. Quand vous passerez le palier 2, vous " +
  "en récupérez un pokémon (possibilité de choisir un pokémon de stade 2). Quand " +
  "vous passez au palier 3, vous récupérez le 2e (possibilité de choisir un " +
  "pokémon de stade 3). Les conditions ici sont les mêmes : pas de légendaires, " +
  "fabuleux, Ultra-Chimères, Pokémon Paradoxes ou fossiles. Le niveau de votre pokémon sera adapté " +
  "à votre palier et au niveau de vos autres pokémons. Concrètement, cela " +
  "signifie que ces deux pokémons pourront être cités en RP mais ne pourront " +
  "pas faire partie de votre équipe tout de suite et ne vous aideront pas à " +
  "combattre avant que vous ayez obtenu le palier en question.";

function note(ecrire: boolean, texte: string): string {
  return ecrire ? `<p class="wmf__note">${texte}</p>` : "";
}

/** Un cadre d'image : l'image, son crédit en haut à droite, son
 *  adresse en bas.
 *
 *  ── POURQUOI TOUT EST DANS LE CADRE ────────────────────────────────
 *
 *  « Placer à l'intérieur, en bas, le champ "adresse de l'image". Le
 *  mettre sur une ligne, laisse le champ en défilement horizontal si
 *  besoin. En haut à droite, placer le champ pour indiquer le crédit.
 *  Sur la présentation finale : l'afficher comme un tag. » —
 *  24 novembre.
 *
 *  Les trois choses parlent de la MÊME image, donc elles vivent au
 *  même endroit. Le bloc de crédits séparé, en bas de la fiche,
 *  demandait de se souvenir de quelle image on parlait : c'est ce
 *  qu'il remplace.
 *
 *  L'ADRESSE PART DANS LE MESSAGE, MAIS NE S'Y VOIT PAS. Elle doit y
 *  être : c'est elle, et pas l'image affichée, que `lireUneFiche`
 *  relit pour retrouver l'avatar quand on rouvre sa fiche. La retirer
 *  faisait perdre l'image à la première réédition — attrapé par les
 *  tests avant d'arriver sur le forum. C'est la feuille qui la cache,
 *  et seulement dans la fiche publiée.
 *
 *  UN CRÉDIT VIDE NE LAISSE PAS DE TAG VIDE sur la fiche publiée. Le
 *  gabarit vaut pour les champs d'une fiche, pas pour une étiquette
 *  posée par-dessus une image. */
function cadreImage(
  adresse: string,
  clefAdresse: string,
  clefCredit: string,
  credit: string,
  ecrire: boolean,
  carre: boolean,
): string {
  const propre = adresse.trim();
  const img = propre === "" ? "" : `<img src="${ecrire ? echappe(propre) : propre}" alt="" />`;
  //  LE TAG PART TOUJOURS, LUI AUSSI, pour la même raison que le
  //  cadre : les crédits des moments se relisent par rang, et en
  //  sauter un donne le crédit du second au premier. La feuille cache
  //  un tag vide sur la fiche publiée — elle le reconnaît à son
  //  `data-vide`, que seul le rendu du message pose.
  const tag = `<div class="wmf__credit-tag">${balise(clefCredit, credit, ecrire)}</div>`;
  const sous = `<div class="wmf__adresse">${balise(clefAdresse, adresse, ecrire)}</div>`;
  return `<div class="wmf__cadre${carre ? " wmf__cadre--carre" : ""}">` +
    img + tag + sous + `</div>`;
}

export function publier(f: Fiche, r: Rendu = {}): string {
  const ecrire = r.pourEcrire === true;
  const b = (clef: string, v: string): string => balise(clef, v, ecrire);
  const morceaux: string[] = [];
  morceaux.push(`<div class="wmf">`);
  //  ── LA TÊTE DU MESSAGE : DEUX SECTIONS, PAS UNE ────────────────
  //
  //  Le nom et sa phrase vont ensemble, collés. Les trigger warnings
  //  sont autre chose : ils ont leur encadré et leur étiquette, en
  //  dessous. « Avoir une section différente pour les triggers
  //  warnings et pour le sous-titre » — 24 novembre.
  morceaux.push(`<div class="wmf__tete">`);
  morceaux.push(`<div class="wmf__titre">${b("nom", f.nom)}</div>`);
  morceaux.push(`<div class="wmf__soustitre">${b("soustitre", f.sousTitre)}</div>`);
  morceaux.push(`</div>`);
  morceaux.push(
    `<div class="wmf__tw"><y>TRIGGER WARNINGS</y> <x>${b("tw", f.tw)}</x></div>`,
  );

  //  ── LA TÊTE : DEUX COLONNES DE MÊME HAUTEUR ────────────────────
  //
  //  « Mets en 2 colonnes l'avatar et les infos à côté, et fais en
  //  sorte que la 2e colonne soit aussi haute que l'avatar. »
  //
  //  La colonne de gauche porte l'image PUIS l'encadré du faceclaim,
  //  donc elle est plus haute que l'image seule : c'est sur ELLE que
  //  la droite s'aligne, sinon l'encadré dépasserait tout seul en bas.
  const fc = f.joueur["j-avatar"] ?? "";
  morceaux.push(`<div class="wmf__haut">`);
  morceaux.push(
    `<div class="wmf__avatar">` +
      cadreImage(
        f.avatar,
        "avatar",
        "j-credit-avatar",
        f.joueur["j-credit-avatar"] ?? "",
        ecrire,
        false,
      ) +
      //  L'ENCADRÉ DU FACECLAIM FAIT PARTIE DU GABARIT, rempli ou non.
      //  Il était resté conditionnel quand tout le reste est devenu
      //  permanent, donc il disparaissait des fiches vides : « tu as
      //  enlevé l'avatar utilisé sous l'avatar du coup, remets »,
      //  24 novembre.
      `<div class="wmf__fc"><y>FACECLAIM</y> ${b("j-avatar", fc)}</div>` +
      `</div>`,
  );
  //  LE BLOC PORTE SON TITRE, comme les autres. « Ajouter le titre
  //  "informations" » — 24 novembre : c'était la seule carte de la
  //  fiche dont on ne savait pas ce qu'elle rassemblait.
  morceaux.push(
    `<div class="wmf__infos">` +
      `<div class="wmf__bandeau">INFORMATIONS</div>` +
      bloc(IDENTITE, f.identite, ecrire) +
      `</div>`,
  );
  morceaux.push(`</div>`);

  //  ── L'HISTOIRE, DANS LA FORME CHOISIE ──────────────────────────
  //
  //  LE MODE EST ÉCRIT DANS LA FICHE, pas deviné à la relecture. Une
  //  chronologie à un seul moment ressemble à un pavé, et un pavé qui
  //  commence par une date ressemble à une chronologie : deviner
  //  ferait changer de forme une fiche qu'on rouvre.
  //  LE CORPS EST UNE SEULE CHAÎNE, et ce n'est pas qu'une question de
  //  style : il porte `white-space: pre-wrap`, pour que les
  //  paragraphes tapés par le joueur restent des paragraphes. Un
  //  retour à la ligne de NOTRE fabrication s'y afficherait comme une
  //  ligne vide au-dessus de son texte.
  //
  //  ET UNE CHRONOLOGIE VIDE OFFRE QUAND MÊME UN MOMENT À REMPLIR :
  //  sinon, choisir la chronologie n'afficherait rien du tout, et le
  //  joueur devrait deviner qu'il y a un bouton à trouver.
  const corps = f.histoire.mode === "pave"
    ? b("histoire", f.histoire.texte)
    : `<div class="wmf__chrono">` +
      (ecrire && f.histoire.moments.length === 0
        ? [{ date: "", texte: "", image: "", credit: "" } as Moment]
        : f.histoire.moments)
        .map((m) =>
          `<div class="wmf__moment">` +
          `<div class="wmf__moment-date">${b("m-date", m.date)}</div>` +
          //  L'IMAGE EST AVANT LE TEXTE, ET DANS LE MÊME BLOC QUE LUI.
          //  « Peut-être juste un petit rectangle de la taille d'un
          //  gif à gauche, en float du texte. » — 25 novembre. Un
          //  float ne pousse que les LIGNES qui le croisent : pour
          //  que le texte l'habille, il faut qu'ils partagent un
          //  contexte, et que l'image vienne en premier. D'où ce
          //  `corps` : la colonne de l'image a disparu de la grille.
          `<div class="wmf__moment-corps">` +
          //  L'IMAGE DU MOMENT PASSE PAR LE MÊME CADRE que l'avatar
          //  et la carte : l'adresse dessous, le crédit en tag. Trois
          //  images dans la fiche, une seule façon de les poser.
          //
          //  LE CADRE PART TOUJOURS, MÊME VIDE, et c'est la feuille
          //  qui le cache sur la fiche publiée.
          //
          //  ── POURQUOI PAS LE SAUTER ────────────────────────────
          //
          //  Parce que les moments se relisent PAR RANG. Sauter le
          //  cadre d'un moment sans image décale tous les suivants :
          //  une chronologie dont seul le second moment est illustré
          //  rendait cette image au PREMIER à la réouverture.
          //  Attrapé par un test, pas sur le forum.
          `<div class="wmf__moment-image">` +
          cadreImage(m.image, "m-image", "m-credit", m.credit, ecrire, false) +
          `</div>` +
          `<div class="wmf__moment-texte">${b("m-texte", m.texte)}</div>` +
          `</div>` +
          `</div>`
        )
        .join("") +
      `</div>`;
  morceaux.push(
    `<div class="wmf__histoire" data-mode="${f.histoire.mode}">` +
      `<div class="wmf__bandeau">RACONTE-NOUS TON HISTOIRE</div>` +
      note(ecrire, HISTOIRE_NOTE) +
      `<div class="wmf__histoire-corps">${corps}</div>` +
      `</div>`,
  );

  //  LE STARTER ET L'ÉQUIPE D'AVANT FONT PARTIE DU GABARIT, remplis ou
  //  non : « la fiche doit quand même garder son gabarit ». Une carte
  //  de Pokémon vide porte son texte par défaut et dit ce qui manque,
  //  là où son absence ne disait rien.
  {
    const s = f.starter ?? STARTER_VIDE;
    //  PAS D'ESPÈCE, PAS DE SPRITE : l'éditeur rend le bloc du starter
    //  avant qu'on ait choisi, pour qu'il y ait où écrire.
    const sprite = s.especeId > 0 && r.sprite !== undefined && r.sprite !== ""
      ? echappe(r.sprite)
      : null;
    morceaux.push(`<div class="wmf__starter">`);
    morceaux.push(
      `<div class="wmf__pokemon">` +
        (sprite === null ? "" : `<img class="wmf__sprite" src="${sprite}" alt="" />`) +
        //  LES TROIS LIGNES PORTENT LEUR ÉTIQUETTE, et elles sont de
        //  même largeur : « qu'ils soient bien alignés et fassent la
        //  même largeur ». Sans étiquette, un surnom et un talent se
        //  lisaient l'un sous l'autre sans qu'on sache lequel était
        //  lequel.
        //
        //  LES DEUX NUMÉROS SE RANGENT DERRIÈRE LEUR NOM, 1er
        //  décembre : « écris les pokémon et les talents sous la
        //  forme NomduPokemon (#ID) ». Ils sont DEHORS de
        //  `<wmf-s-espece>` et de `<wmf-s-talent>`, pas dedans : ces
        //  deux balises sont relues telles quelles par `lireUneFiche`
        //  et le menu de l'éditeur s'y branche. Un numéro mis dedans
        //  reviendrait collé au nom à la relecture suivante, et
        //  « Absol (#359) » finirait par être le nom de l'espèce.
        //
        //  Les parenthèses et le dièse sont posés par la feuille de
        //  style : le message ne porte que le nombre.
        `<div class="wmf__espece"><y>CHOISIS TON COMPAGNON</y> ${b("s-espece", s.espece)}${
          numero("s-id", s.especeId)
        }</div>` +
        `<div class="wmf__surnom"><y>SON SURNOM</y> <ifn>${
          b("s-surnom", s.surnom)
        }</ifn></div>` +
        `<div class="wmf__talent"><y>SON TALENT</y> <ifi>${b("s-talent", s.talent)}${
          numero("s-tid", s.talentId)
        }</ifi></div>` +
        `</div>`,
    );
    morceaux.push(
      `<div class="wmf__rencontre">` +
        `<div class="wmf__bandeau">COMPAGNON D'UNE VIE</div>` +
        note(ecrire, COMPAGNON_NOTE) +
        b("s-rencontre", s.rencontre) +
        `</div>`,
    );
    morceaux.push(`</div>`);
  }
  {
    morceaux.push(
      `<div class="wmf__ancienne">` +
        `<div class="wmf__bandeau">L'ÉQUIPE D'AVANT</div>` +
        note(ecrire, EQUIPE_NOTE) +
        b("ancienne", f.ancienneEquipe) +
        `</div>`,
    );
  }

  if (f.ombre !== null || ecrire) {
    morceaux.push(`<div class="wmf__ombre">`);
    morceaux.push(`<div class="wmf__bandeau">L'ORGANISATION</div>`);
    for (const c of OMBRE) {
      const v = f.ombre?.[c.clef] ?? "";
      morceaux.push(
        `<div class="wmf__question"><o>${c.etiquette}</o> ${b(c.clef, v)}</div>`,
      );
    }
    morceaux.push(`</div>`);
  }

  //  ── LE PIED REPREND LA GRAMMAIRE DE LA TÊTE ────────────────────
  //
  //  « Derrière l'écran, les informations sont pareilles du coup,
  //  comme tout en haut. » Une image à gauche, les champs à droite,
  //  même hauteur — mais carrée, parce que la trainer card l'est.
  const tcard = f.joueur["j-tcard"] ?? "";
  morceaux.push(
    `<div class="wmf__joueur">` +
      `<div class="wmf__bandeau">DERRIÈRE L'ÉCRAN</div>` +
      `<div class="wmf__joueur-haut">` +
      `<div class="wmf__tcard">` +
      cadreImage(
        tcard,
        "j-tcard",
        "j-credit-tcard",
        f.joueur["j-credit-tcard"] ?? "",
        ecrire,
        true,
      ) +
      `</div>` +
      `<div class="wmf__joueur-infos">${bloc(JOUEUR_EN_BLOC, f.joueur, ecrire)}</div>` +
      `</div>` +
      `</div>`,
  );
  morceaux.push(`</div>`);
  //  ── AUCUN SAUT DE LIGNE DANS LE MESSAGE ────────────────────────
  //
  //  « Quand on poste il semble y avoir des espaces bizarres » —
  //  24 novembre, et c'est mesurable : sur la fiche de Xaden en ligne,
  //  SEPT `<br>` étaient posés entre les blocs, un par saut de ligne
  //  de ce `join`.
  //
  //  sceditor rend notre HTML au caractère près, retours à la ligne
  //  compris, et Forumactif les transforme en `<br>` à l'affichage.
  //  Dans `.wmf`, qui est une colonne flex à 20 px de `gap`, chaque
  //  `<br>` devient un élément de plus : une ligne vide ET un
  //  intervalle supplémentaire, avant chaque bloc.
  //
  //  On n'en écrit donc plus aucun. La feuille en cache ce qu'il
  //  reste, pour les fiches déjà publiées que personne ne rouvrira.
  return morceaux.join("");
}

// ── relire ──────────────────────────────────────────────────────────

/*  UNE LECTURE PAR MOTIF, ET PAS PAR DOM.

    Le dépôt n'embarque aucun analyseur HTML, et l'aller-retour doit se
    prouver sans navigateur. La balise est unique par champ, donc sa
    fermeture n'est pas ambiguë : `[\s\S]*?` jusqu'à `</wmf-clef>` rend
    exactement ce qu'on avait mis, balises du joueur comprises.

    ON NE RÉCLAME RIEN. Un champ absent rend la chaîne vide, un bloc
    absent rend `null`. Une fiche écrite à la main, ou l'ancienne fiche
    de la V1, ne porte aucune de ces balises : on rend alors une fiche
    vide, et c'est à l'appelant de ne pas écraser ce qu'il n'a pas
    compris — voir `ressembleAUneFiche`. */
/*  L'OUVERTURE PEUT PORTER DES ATTRIBUTS, et c'est arrivé le
    24 novembre : une balise vide reçoit son `data-vide`, et le motif
    qui exigeait `<wmf-clef>` tout court ne la voyait plus. Sur une
    chronologie dont seul le second moment était crédité, le crédit
    remontait donc au PREMIER — les moments se relisent par rang, et
    un rang sauté les décale tous.

    `(?:\s[^>]*)?` EXIGE UNE ESPACE AVANT L'ATTRIBUT, donc la garde
    des préfixes tient toujours : `<wmf-nom` ne peut pas attraper
    `<wmf-nombre>`. */
function ouverture(clef: string): string {
  return `<wmf-${clef}(?:\\s[^>]*)?>`;
}

function dedans(html: string, clef: string): string {
  const re = new RegExp(`${ouverture(clef)}([\\s\\S]*?)</wmf-${clef}>`, "i");
  const t = re.exec(html);
  return t === null ? "" : rendu(t[1]);
}

function tous(html: string, clef: string): string[] {
  const re = new RegExp(`${ouverture(clef)}([\\s\\S]*?)</wmf-${clef}>`, "gi");
  return [...html.matchAll(re)].map((m) => rendu(m[1]));
}

function lesChamps(html: string, champs: readonly Champ[]): Record<string, string> {
  return Object.fromEntries(champs.map((c) => [c.clef, dedans(html, c.clef)]));
}

/** Est-ce que ce message est une fiche que ce formulaire a écrite ?
 *
 *  ── LA QUESTION QUI ÉVITE D'EFFACER LE TRAVAIL DE QUELQU'UN ────────
 *
 *  Le formulaire écrit le message entier à chaque frappe. Sur un
 *  message qu'il n'a pas écrit — une fiche de la V1, une fiche
 *  retouchée à la main jusqu'à en perdre les balises — écrire
 *  reviendrait à effacer le texte de quelqu'un sans le lui demander.
 *
 *  Il ne suffit pas que le mot `wmf` apparaisse : on exige la balise
 *  du NOM, qui est la seule qu'une fiche publiée porte toujours. */
export function ressembleAUneFiche(html: string): boolean {
  return /<wmf-nom>/i.test(html);
}

/** Ce message EST une fiche, et pas un message qui en contient une.
 *
 *  ── LA QUESTION QUE POSE UNE PAGE SANS NUMÉRO DE FORUM ─────────────
 *
 *  « Quand je fais prévisualiser, ou si je publie et que je modifie,
 *  ça doit rester le formulaire. » — 23 novembre.
 *
 *  Ces deux pages ne disent pas dans quel forum on est : l'édition
 *  s'ouvre sur `/post?p=…&mode=editpost`, sans `f=`, et la
 *  prévisualisation re-poste le formulaire sur `/post` tout court. Le
 *  seul indice qui reste est le message lui-même.
 *
 *  ── ET POURQUOI PAS `ressembleAUneFiche` ───────────────────────────
 *
 *  Parce qu'elle dirait oui à une fiche CITÉE. Quelqu'un qui répond à
 *  une présentation en citant son auteur a `<wmf-nom>` dans son
 *  message, dans un forum qui n'est pas celui des présentations : le
 *  formulaire se poserait, lirait la fiche de l'autre, et la première
 *  frappe remplacerait sa réponse par une fiche.
 *
 *  On exige donc que la fiche OUVRE le message. Une citation la fait
 *  précéder de son propre balisage, et sceditor nous rend notre HTML
 *  au caractère près — mesuré sur la vraie page le 23 novembre. */
export function estUneFicheEntiere(html: string): boolean {
  const propre = html.trim();
  return propre.startsWith(`<div class="wmf">`) && ressembleAUneFiche(propre);
}

/** La fiche que porte ce message, ou la fiche vide.
 *
 *  Elle rend toujours une fiche : l'appelant demande d'abord
 *  `ressembleAUneFiche` s'il a quelque chose à perdre. */
export function lireUneFiche(html: string): Fiche {
  const vide = ficheVide();
  if (!ressembleAUneFiche(html)) return vide;

  //  LE MODE EST LU DANS L'ATTRIBUT, parce qu'il a été écrit là. Une
  //  chronologie vide et un pavé vide produisent le même corps ; sans
  //  l'attribut, rouvrir sa fiche changerait sa forme.
  const mode = /class="wmf__histoire" data-mode="chronologie"/i.test(html)
    ? "chronologie"
    : "pave";
  const dates = tous(html, "m-date");
  const textes = tous(html, "m-texte");
  //  LES DEUX ARRIVÉES DU 24 NOVEMBRE SONT FACULTATIVES À LA
  //  LECTURE : les chronologies écrites avant ce jour n'en portent
  //  pas, et une fiche qui ne se relit plus est une fiche perdue.
  const images = tous(html, "m-image");
  const credits = tous(html, "m-credit");
  const histoire: Histoire = mode === "chronologie"
    ? {
      mode,
      //  ON APPARIE PAR RANG, et on s'arrête au plus court : une
      //  moitié de moment, c'est un moment qu'on ne sait pas lire.
      moments: dates.slice(0, Math.min(dates.length, textes.length))
        .map((date, i) => ({
          date,
          texte: textes[i],
          image: images[i] ?? "",
          credit: credits[i] ?? "",
        })),
    }
    : { mode: "pave", texte: dedans(html, "histoire") };

  const especeId = Number(/<wmf-s-id>(\d+)<\/wmf-s-id>/i.exec(html)?.[1] ?? "");
  //  LE NUMÉRO DU TALENT PEUT MANQUER, et la fiche reste lisible :
  //  toutes celles postées avant le 1er décembre sont dans ce cas.
  //  Zéro, et l'éditeur le retrouvera depuis le nom.
  const talentId = Number(/<wmf-s-tid>(\d+)<\/wmf-s-tid>/i.exec(html)?.[1] ?? "");
  const starter: Starter | null = Number.isInteger(especeId) && especeId > 0
    ? {
      especeId,
      espece: dedans(html, "s-espece"),
      surnom: dedans(html, "s-surnom"),
      talent: dedans(html, "s-talent"),
      talentId: Number.isInteger(talentId) && talentId > 0 ? talentId : 0,
      rencontre: dedans(html, "s-rencontre"),
    }
    : null;

  //  LE BLOC OMBRE EXISTE OU N'EXISTE PAS, et c'est sa boîte qui le
  //  dit — pas ses réponses. Un joueur du Groupe Ombre qui n'a encore
  //  rempli aucune des cinq questions doit retrouver sa case cochée.
  const ombre = /class="wmf__ombre"/i.test(html) ? lesChamps(html, OMBRE) : null;

  return {
    ...vide,
    nom: dedans(html, "nom"),
    sousTitre: dedans(html, "soustitre"),
    tw: dedans(html, "tw"),
    avatar: dedans(html, "avatar"),
    identite: lesChamps(html, IDENTITE),
    histoire,
    starter,
    ancienneEquipe: dedans(html, "ancienne"),
    ombre,
    joueur: lesChamps(html, JOUEUR),
  };
}
