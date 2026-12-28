// ════════════════════════════════════════════════════════════════════
//  Le message de signalement — « j'ai fini, venez valider ».
//
//  « Est-ce que ça peut déclencher une réponse pré-remplie dans un
//  autre sujet ? » — 25 novembre, avec le lien de t53.
//
//  ── NI BALISES NI BOTTINS ───────────────────────────────────────────
//
//  « Pas besoin d'utiliser les balises vu que ces infos iront dans le
//  répertoire des personnages. À la base, ça servait surtout pour
//  remplir les anciens bottins qu'on avait. » — 25 novembre.
//
//  Le formulaire de t53 est de la V1 : ses `<y>`, `<t>`, `<l>`, `<f>`
//  et ses cinq bottins existaient pour que le staff RECOPIE les
//  lignes dans cinq sujets-annuaires tenus à la main. CES ANNUAIRES
//  N'EXISTENT PLUS : `pages/repertoire-des-personnages.html` dérive
//  ses bottins — prénoms, noms, avatars, métiers — de
//  `data/repertoire.json`, et une ligne recopiée à la main dérive au
//  premier renommage.
//
//  Le message ne porte donc plus que des questions, en texte simple.
//  Ce qu'il récolte sert à remplir le répertoire, pas à être collé
//  quelque part.
//
//  ── ON NE REMPLIT QUE LE NOM ET LE PRÉNOM ───────────────────────────
//
//  « Au clic, ça remplit juste les champs nom et prénom
//  automatiquement, le reste tu peux remplir toi-même. »
//
//  C'EST UN CHOIX, PAS UNE LIMITE TECHNIQUE : la fiche sait plusieurs
//  de ces réponses. Mais un champ pré-rempli se relit mal — on le
//  valide des yeux sans le lire — et le formulaire demande justement
//  ce que la fiche dit en prose, pas en étiquette. « Originaire
//  d'alola, elle est née à malié » n'est pas une région d'origine, et
//  le raccourcir serait réécrire le texte de la joueuse.
//
//  Le nom et le prénom, eux, ne se discutent pas : ils sont déjà en
//  titre de la fiche.
//
//  LE LIEN DE LA PRÉSENTATION EST POSÉ AUSSI, et il n'entre pas dans
//  l'exception : ce n'est pas une réponse, c'est le signalement
//  lui-même. Sans lui, le staff n'a pas de quoi agir.
//
//  ── LES TROIS QUESTIONS AJOUTÉES SONT TROIS COLONNES ────────────────
//
//  « Demande la région d'origine, le statut marital et le lieu de vie
//  (ces infos permettront de remplir le répertoire). » Ce sont
//  exactement les colonnes que le répertoire ne peut pas lire dans une
//  fiche : le lieu de vie n'y est demandé nulle part, et les deux
//  autres y sont de la prose.
// ════════════════════════════════════════════════════════════════════

import type { Fiche } from "./fiche.ts";

/** Ce qu'il faut savoir en plus de la fiche pour écrire le message. */
export type Signalement = {
  /** La fiche, relue dans le message de la présentation. */
  readonly fiche: Fiche;
  /** Le nom du compte sur le forum — c'est celui du personnage. */
  readonly compte: string;
  /** L'adresse du sujet de présentation, telle qu'on la lit dans la
   *  barre du navigateur. */
  readonly presentation: string;
};

/** Ce que le formulaire dit quand personne n'a encore répondu. Les
 *  deux premières tournures sont celles de t53, relevées le 25
 *  novembre ; les suivantes reprennent son « réponse ici. ». */
const INVITES = {
  scenario: "mettre le nom du créateur le cas échéant.",
  comptes: "le nom du compte",
  reponse: "réponse ici.",
  //  LE LIEU DU MÉTIER SE CHOISIT, IL NE S'INVENTE PAS. L'invite
  //  nomme les six villes et renvoie à leurs sujets : c'est la seule
  //  façon, dans un message de forum, d'obtenir une réponse qui
  //  tombe dans la liste. Un champ libre donnerait « galeries
  //  leuphorie », « Les Galeries Leuphorie » et « Galerie Leuphorie »
  //  dans trois fiches, et le bottin ne regrouperait rien.
  ouTravaille: "la ville, puis le lieu, tels que le sujet " +
    "« Liste des commerces et lieux » de cette ville les écrit.",
  prenom: "prénom",
  famille: "nom de famille",
  porte: "si tu habites un immeuble ou un hôtel, sinon rien.",
  dire: "oui ou non",
} as const;

/** `uc` est le mot que Callista écrit dans une fiche d'essai là où
 *  elle n'a pas encore répondu. CE N'EST PAS UNE VALEUR, et le
 *  recopier ferait entrer « uc » dans le répertoire. */
function repondu(valeur: string): string {
  const v = valeur.trim();
  return v === "" || v.toLowerCase() === "uc" ? "" : v;
}

/** Le prénom et le nom de famille, découpés sur le premier espace.
 *  Un nom en un seul mot n'a pas de famille — et c'est courant chez
 *  les personnages de jeu. */
export function coupeLeNom(nom: string): { prenom: string; famille: string } {
  const mots = repondu(nom).split(/\s+/).filter((m) => m !== "");
  if (mots.length === 0) return { prenom: "", famille: "" };
  return { prenom: mots[0], famille: mots.slice(1).join(" ") };
}

/** Une ligne du message : son étiquette, et ce qu'elle contient. */
export type ChampDuSignalement = {
  /** La clé, pour la machine. Elle ne s'affiche pas : elle devient le
   *  nom de balise qui entoure la valeur dans le message mis en forme,
   *  `<wmf-v-metier>` par exemple.
   *
   *  POURQUOI UNE CLÉ ET PAS L'ÉTIQUETTE. La relève doit retrouver le
   *  métier dans un message posté. Chercher « MÉTIER : » marche jusqu'au
   *  jour où l'on corrige une majuscule ou un accent. Mesuré le 30
   *  novembre : un message posté CONSERVE les noms de balises propres —
   *  c'est comme ça que la fiche elle-même se relit. */
  readonly clef: string;
  /** L'étiquette, sans sa ponctuation finale. */
  readonly etiquette: string;
  /** Ce qui sépare l'étiquette de la valeur — « : » partout, sauf la
   *  question du poste-vacant, qui se termine par « ? ». */
  readonly fin: string;
  readonly valeur: string;
  /** Vrai quand la valeur est une adresse du forum, et pas du texte :
   *  la mise en forme en fait un lien, le texte brut la laisse telle
   *  quelle. */
  readonly lien?: true;
};

/** Les huit lignes du signalement, décidées le 25 novembre.
 *
 *  LA LISTE EST LA SOURCE, et les deux rendus en découlent — le texte
 *  brut ci-dessous, la mise en forme dans `signalement-bouton.ts`.
 *  Première écriture : une seule fonction rendait la chaîne finale,
 *  et la mettre en forme demandait de la RELIRE pour la redécouper.
 *  Un reparsage qui marche presque : la septième ligne se termine par
 *  « ? » et pas par « : », et c'est exactement celle qu'il aurait
 *  fallu penser à excepter. */
export function champsDuSignalement(s: Signalement): ChampDuSignalement[] {
  const { prenom, famille } = coupeLeNom(s.fiche.nom);
  const ou = (valeur: string, invite: string) => valeur === "" ? invite : valeur;
  const deuxPoints = (
    clef: string,
    etiquette: string,
    valeur: string,
  ): ChampDuSignalement => ({ clef, etiquette, fin: ":", valeur });

  return [
    {
      clef: "presentation",
      etiquette: "LIEN DE LA PRÉSENTATION",
      fin: ":",
      valeur: s.presentation,
      lien: true,
    },
    deuxPoints("prenom", "PRÉNOM", ou(prenom, INVITES.prenom)),
    deuxPoints("famille", "NOM DE FAMILLE", ou(famille, INVITES.famille)),
    deuxPoints("origine", "RÉGION D'ORIGINE", INVITES.reponse),
    deuxPoints("statut", "STATUT MARITAL", INVITES.reponse),
    deuxPoints("lieu", "LIEU DE VIE", INVITES.reponse),
    //  ── LE MÉTIER, AJOUTÉ LE 30 NOVEMBRE ────────────────────────
    //
    //  « Le joueur, dans le signalement. » C'est la quatrième colonne
    //  du répertoire, et la seule qui n'avait aucune source courte :
    //  le champ `métier` de la fiche est de la PROSE — 201 caractères
    //  chez Erin, « chercheuse pokémon, comme ses parents avant
    //  elle… ». En tirer un mot serait réécrire son texte.
    //
    //  IL PASSE LE FORMULAIRE DE HUIT À NEUF LIGNES, et le contrôle
    //  d'à côté disait « huit, pas une de plus » pour une bonne
    //  raison — « une question ajoutée ici se paie en abandons ». La
    //  neuvième a été pesée contre ça et acceptée : sans elle, le
    //  métier se tape à la main à chaque validation, pour toujours.
    deuxPoints("metier", "MÉTIER", INVITES.reponse),
    //  ── ET OÙ IL L'EXERCE, AJOUTÉ LE 3 DÉCEMBRE ─────────────────
    //
    //  « dans la validation d'un compte, dans le formulaire ajoute
    //  dans le métier : Nom du métier & le lieu où le métier est
    //  exercé. »
    //
    //  CE N'EST PAS LE LIEU DE VIE, et c'est pour ça que c'est une
    //  ligne de plus plutôt qu'une précision dans la précédente : on
    //  peut habiter Samaragd et tenir un bar à Port-Amarée. Le bottin
    //  des métiers range par lieu de TRAVAIL, et il rangeait les gens
    //  là où ils dorment faute de le demander.
    //
    //  LA DIXIÈME LIGNE, et le même arbitrage qu'à la neuvième : « une
    //  question ajoutée ici se paie en abandons ». Elle est acceptée
    //  parce que, sans elle, le lieu se tape à la main à chaque
    //  validation, pour toujours — et que personne d'autre que le
    //  joueur ne sait où son personnage travaille.
    deuxPoints("ouTravaille", "LIEU OÙ IL EXERCE", INVITES.ouTravaille),
    //  ── ET L'ÂGE ET LE GROUPE, LE 30 NOVEMBRE AUSSI ────────────
    //
    //  « Rajoute l'âge et la date de naissance aussi, et le groupe.
    //  Ce sont des champs libres où les joueurs peuvent faire de
    //  longues lignes. Contrairement à l'avatar, au nom etc. »
    //
    //  C'EST EXACT, ET LA MESURE M'AVAIT TROMPÉ : sur la fiche
    //  d'Erin, `naissance` valait « 13 novembre 1988 (38 ans) » et
    //  `j-groupe` valait « doux » — courts tous les deux, donc je les
    //  avais rangés avec le nom et l'avatar. Mais ce sont des champs
    //  LIBRES : Erin les a remplis proprement, rien ne l'y obligeait.
    //  Un champ qui peut être long doit être demandé court ici, sans
    //  quoi la règle dépend de qui écrit.
    //  L'ÂGE SEUL depuis le 3 décembre — voir `fiche.ts` : la date
    //  complète trompait le classement par tranche d'âge du
    //  répertoire, qui lisait le jour au lieu de l'âge.
    deuxPoints("naissance", "ÂGE", INVITES.reponse),
    deuxPoints("groupe", "GROUPE", INVITES.reponse),
    {
      clef: "poste",
      etiquette: "ES-TU UN POSTE-VACANT OU SCÉNARIO",
      fin: "?",
      valeur: INVITES.scenario,
    },
    deuxPoints("comptes", "AUTRES COMPTES SUR LE FORUM", INVITES.comptes),
    //  ── CE QUE « VALIDER ET LIER » DEMANDE, 28 DÉCEMBRE 2026 ──────
    //
    //  « dans valider et lier, les infos que tu mets, faut les demander
    //  dans "signaler sa fiche de présentation" ». Le formulaire du coin
    //  du staff se remplit avec ces réponses (`coin-du-staff.ts`) :
    //  l'adresse dans la ville, le visage, le pokémon de départ, et qui
    //  joue le personnage.
    //
    //  TOUJOURS RIEN DE PRÉ-REMPLI hors du nom : la règle du 25 novembre
    //  tient. La joueuse répond, le staff relit.
    deuxPoints("logement", "TYPE DE LOGEMENT", INVITES.reponse),
    deuxPoints("numero", "NUMÉRO DE LA MAISON OU DE L'IMMEUBLE", INVITES.reponse),
    deuxPoints("porte", "APPARTEMENT OU CHAMBRE", INVITES.porte),
    deuxPoints("faceclaim", "FACECLAIM", INVITES.reponse),
    deuxPoints("starter", "POKÉMON DE DÉPART", INVITES.reponse),
    deuxPoints("surnom", "SURNOM DU POKÉMON", INVITES.reponse),
    deuxPoints("joueuse", "TON PSEUDO DE JOUEUR·SE", INVITES.reponse),
    {
      clef: "dire",
      etiquette: "L'AFFICHER SUR TA FICHE",
      fin: "?",
      valeur: INVITES.dire,
    },
  ];
}

/** Le message à poser dans la réponse, en texte brut.
 *
 *  GARDÉ TEL QUEL : c'est le repli quand la mise en forme ne peut pas
 *  s'appliquer, et c'est ce que la personne copie à la main si
 *  l'éditeur ne répond pas. */
export function messageDeSignalement(s: Signalement): string {
  return champsDuSignalement(s)
    .map((c) => `${c.etiquette} ${c.fin} ${c.valeur}`)
    .join("\n");
}
