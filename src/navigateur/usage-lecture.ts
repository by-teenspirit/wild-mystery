// ════════════════════════════════════════════════════════════════════
//  src/navigateur/usage-lecture.ts
//
//  Lire les compteurs d'usage du carnet (0166) : du chiffre à la phrase.
//  Pur — ni DOM, ni réseau.
//
//  « A » — 26 décembre, sur la maquette « Statistiques du carnet de
//  bord » : ce qui coince d'abord, puis les onglets les plus ouverts.
//
//  ── POURQUOI UN DICTIONNAIRE ────────────────────────────────────────
//
//  Les compteurs portent des noms de code (`wm-boites__place`), jamais
//  ce qui est écrit sur le bouton : c'est la garantie que rien d'un
//  joueur ne part (`usage.ts`). La phrase se refait donc ICI, pour le
//  staff. Un bouton ajouté au carnet sans son nom ci-dessous s'affiche
//  avec son nom de code, et `outils/carnet.mjs` le réclame.
// ════════════════════════════════════════════════════════════════════

import { ONGLETS } from "./carnet.ts";
import { type Appareil, type Mesure, PORTE } from "./usage.ts";

export type Ligne = {
  readonly onglet: string;
  readonly quoi: Mesure;
  readonly cle: string;
  readonly appareil: Appareil;
  readonly n: number;
  readonly somme: number;
};

export type Releve = {
  /** Le premier jour compté, `null` tant que rien ne l'est. */
  readonly premier: string | null;
  readonly lignes: readonly Ligne[];
};

const compte = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** La réponse de `carnet_usage_lire`, ou nul si elle est illisible. */
export function lireLeReleve(brut: unknown): Releve | null {
  if (typeof brut !== "object" || brut === null) return null;
  const { premier, lignes } = brut as { premier?: unknown; lignes?: unknown };
  if (!Array.isArray(lignes)) return null;
  for (const l of lignes) {
    if (
      typeof l !== "object" || l === null || !compte(l.n) || !compte(l.somme) ||
      [l.onglet, l.quoi, l.cle, l.appareil].some((v) => typeof v !== "string")
    ) return null;
  }
  return { premier: typeof premier === "string" ? premier : null, lignes };
}

// ── LES NOMS ─────────────────────────────────────────────────────────

/** Ce sur quoi on clique, tel que le staff le reconnaît à l'écran. Entre
 *  guillemets quand c'est le libellé, avec un article quand il change
 *  d'une ligne à l'autre. */
const GESTES: Readonly<Record<string, string>> = {
  "a": "un lien",
  "button": "un petit bouton sans nom",
  "select": "une liste déroulante",
  "summary": "un volet",
  "wm-btn": "« Suggérer une amélioration »",
  "wm-evitement": "« Aller au contenu »",
  "wm-perso__lien": "« Toute la région, et ses évènements »",
  "wm-vers": "le renvoi vers un autre onglet",
  "wm-retour__lien": "un lien de la barre du haut",
  "wm-retour__nom": "« Wild Mystery » (en haut)",
  "wm-bas": "la barre du bas (téléphone)",
  "wm-tuto-ouvrir": "« Comment ça marche »",
  "wm-tuto-fermer": "la croix de l'aide",
  //  La barre, l'entrée, le Dashboard.
  "wm-carnet-onglet": "un onglet du carnet",
  "wm-carnet__onglet": "un lien au bas de la barre",
  "wm-carnet-replier": "« Replier la barre »",
  "wm-carnet-connexion-lien": "« Me connecter »",
  "wm-carnet-renvoyer": "« Changer d'adresse ou redemander un lien »",
  "wm-carnet-essayer": "« J'ai été validé·e, essayer quand même »",
  "wm-carnet-visite": "« Revoir la visite »",
  "wm-carnet-avatar-garder": "« Garder » (l'avatar)",
  "wm-carnet-poster-carte": "« Ma Trainer Card »",
  "wm-carnet-avatar-ouvrir": "le crayon de l'avatar",
  "wm-dash__bouton": "un bouton du Dashboard",
  "wm-dash__croix": "la croix d'une chose à faire",
  //  Mes médailles.
  "wm-med-filtre": "un filtre des médailles",
  "wm-medaille": "une médaille",
  "wm-carnet__ailleurs": "un lien vers le forum",
  "wm-carnet__bouton": "un bouton du panneau ouvert",
  "wm-moncoin__ajouter": "« Ajouter un favori »",
  "wm-moncoin__bouton": "un bouton de Mon coin",
  "wm-moncoin__lien": "un favori",
  "wm-moncoin__petit": "« Modifier » ou « Retirer » (un favori)",
  //  Le confort de lecture.
  "wm-confort": "un réglage de confort",
  "wm-confort__changer": "« Changer » (les sprites)",
  "wm-confort__fermer": "la croix du confort de lecture",
  "wm-confort__palier": "une taille de texte",
  "wm-confort__remettre": "« Tout remettre par défaut »",
  "wm-style": "un style de sprites",
  //  Mes RP.
  "wm-rp-ajout-annuler": "« Annuler » (l'ajout d'un RP)",
  "wm-rp-ajout-fermer": "la croix du tiroir « Ajouter un RP »",
  "wm-rp-ajout-ouvrir": "« + un RP »",
  "wm-rp-ajouter": "« Ajouter le RP »",
  "wm-rp-brouillon": "« Mon brouillon » (sur un RP)",
  "wm-rp-pli": "une partie du reste de « Mes RP »",
  "wm-rp-projet-retirer": "la croix d'un RP sans sujet",
  "wm-rp-rattacher": "« Rattacher » (un RP sans sujet)",
  "wm-rp-tri": "le tri de « Mes RP »",
  "wm-aide__etape-image": "une capture du pas à pas d'une aide, en grand",
  "wm-rp-colonne-montree": "une colonne à montrer",
  "wm-rp-confirme-non": "« Annuler » (le retrait d'un RP)",
  "wm-rp-confirme-oui": "« Retirer » (confirmer pour un RP)",
  "wm-rp-desinviter": "la croix d'un partenaire de RP",
  "wm-rp-grand-fermer": "« Fermer » (le RP en grand)",
  "wm-rp-grand-garder": "« Enregistrer » (le RP en grand)",
  "wm-rp-grand-inviter": "« Ajouter » (un partenaire)",
  "wm-rp-grand-titre": "le titre du RP en grand",
  "wm-rp-ouvrir": "« Afficher en grand » (un RP)",
  "wm-rp-renommer": "le nom d'une colonne de RP",
  "wm-rp-retirer": "la croix d'un RP",
  "wm-rp-vue": "« Tableau » ou « Liste »",
  "wm-rp__colonnes-bouton": "« Colonnes »",
  "wm-rp__carte-titre": "le titre d'un RP",
  "wm-rp__sms-titre": "le titre d'un échange de SMS",
  "wm-rp__titre": "le titre d'un RP",
  //  Écrire.
  "wm-ecrire-action": "une action à joindre au message",
  "wm-ecrire-ambiance": "l'ambiance du mode focus",
  "wm-ecrire-code": "« Code » (le texte en code)",
  "wm-ecrire-etat": "un outil de mise en forme (gras, italique…)",
  "wm-ecrire-normal": "« Texte normal » (sortir d'une réplique)",
  "wm-ecrire-pour-geste": "« un nouveau sujet » ou « un autre RP »",
  "wm-ecrire-sortir": "« Sortir » du mode focus",
  "wm-ecrire-style": "le style du paragraphe",
  "wm-ecrire-typo": "la typo pour écrire",
  "wm-ecrire-voix": "une réplique (moi, l'autre, un PNJ)",
  "wm-ecrire__outil": "un outil de la barre d'écriture",
  "wm-ecrire__ou-choix": "un choix de typo ou de forme",
  "wm-ecrire-vers-mep": "« Mettre en page »",
  "wm-mep-allume": "« Mettre ce texte en page »",
  "wm-mep__modele-choix": "un modèle de mise en page",
  "wm-mep-forme": "une forme de mise en page",
  "wm-mep-teinte": "une teinte de mise en page",
  "wm-mep-nombre": "le nombre de visages",
  "wm-mep-forme-visage": "la forme des visages",
  "wm-mep-typo": "une typo du message",
  "wm-mep-taille": "la taille du message",
  "wm-mep-interligne": "l'interligne du message",
  "wm-mep-montre": "afficher une ligne de l'en-tête",
  "wm-mep-pnj": "« + un PNJ »",
  "wm-mep-ecran": "l'aperçu ordinateur ou téléphone",
  "wm-mep-garder": "« Garder comme modèle »",
  "wm-stats-vue": "30 jours ou 12 mois",
  "wm-stats-tableau": "« En tableau »",
  "wm-stats-barre": "une barre des stats",
  "wm-ecrire-supprimer": "« Supprimer » un brouillon",
  "wm-ecrire-qui": "« Seule » ou « Avec les autres »",
  "wm-ecrire-focus-chat": "« Voir le chat » en mode focus",
  "wm-chat-envoyer": "« Envoyer » au chat",
  "wm-chat-salon": "une conversation du chat",
  "wm-chat-plus": "« + un joueur » dans le chat",
  "wm-chat-trouve": "un joueur à qui écrire",
  "wm-chat-rejoindre": "« Rejoindre » un sprint",
  "wm-ecrire-confirmer-non": "« Garder le brouillon »",
  "wm-ecrire-confirmer-oui": "« Supprimer » (confirmé)",
  "wm-ecrire-arreter": "« Arrêter la session »",
  "wm-ecrire-chrono-voir": "« Voir le temps »",
  "wm-ecrire-depart": "un départ de session d'écriture",
  "wm-ecrire-envoyer": "« Envoyer dans le sujet »",
  "wm-ecrire-focus": "« Mode focus »",
  "wm-ecrire-forum": "le choix du forum",
  "wm-ecrire-garder-modele": "« Garder ce texte »",
  "wm-ecrire-libre": "« À moi de dire »",
  "wm-ecrire-mon-rp": "le choix du RP",
  "wm-ecrire-onglet": "« Le texte », « Modèles » ou « Brouillons »",
  "wm-ecrire-ou-mode": "« Un nouveau sujet » ou « Répondre à un RP »",
  "wm-ecrire-relire": "« Relire le dernier message »",
  "wm-ecrire-vers-modeles": "« Ajouter un modèle »",
  "wm-ecrire__duree": "une durée de session",
  "wm-ecrire__place": "un brouillon",
  //  Ma fiche de liens.
  "wm-blocs-ajout-genre": "le choix du bloc à ajouter",
  "wm-blocs-ajouter": "« Ajouter » (un bloc)",
  "wm-blocs__choix-bouton": "un réglage de bloc",
  "wm-blocs__fleche": "une flèche pour déplacer un bloc",
  "wm-blocs__oter": "« Retirer le bloc »",
  "wm-forme-appareil": "« Ordinateur » ou « Téléphone »",
  "wm-forme-avatar": "le choix de l'avatar",
  "wm-forme-fond3": "le choix du fond",
  "wm-partie-bascule": "l'interrupteur d'une partie",
  "wm-histoire-montre": "le choix « histoire, chronologie ou les deux »",
  "wm-liens-colonnes": "le nombre de liens par ligne",
  "wm-sous": "un sous-onglet : « La fiche » ou « Gestion des liens »",
  "wm-sous-aller": "« Gestion des liens → »",
  "wm-onglet-place": "« En onglet » ou « Toujours visible »",
  "wm-onglet-focus": "une flèche de « Mes onglets »",
  "wm-liens-neuf-source": "« Son avatar » ou « Une autre image » (lien neuf)",
  "wm-liens-categorie-ajouter": "« Ajouter » (une catégorie)",
  "wm-liens-neuf-categorie": "la catégorie d'un lien neuf",
  "wm-page-cote": "la place de l'image d'une page du journal",
  "wm-liens-categorie-retirer": "« Retirer » (une catégorie)",
  "wm-arbre-ajouter": "« Ajouter une personne » (mon arbre)",
  "wm-arbre-enregistrer": "« Enregistrer l'arbre »",
  "wm-arbre-accepter": "« L'ajouter » (une proposition d'arbre)",
  "wm-rp-etat": "un état de RP à montrer",
  "wm-forme-bascule": "une option de la fiche",
  "wm-forme-choix": "un choix de mise en forme",
  "wm-forme-replier": "« Réduire » (l'aperçu)",
  "wm-histoire-ajouter-champ": "« Ajouter un champ »",
  "wm-histoire-ajouter-moment": "« Ajouter un moment »",
  "wm-journal-ajouter": "« + une page » du journal",
  "wm-presentation-reprendre": "« Reprendre ma présentation »",
  "wm-histoire-ajouter-trait": "« Ajouter un trait »",
  "wm-histoire-lier": "« Relier un RP » (à un moment)",
  "wm-histoire-mode": "« Mon avatar » ou « Un gif »",
  "wm-histoire__bascule": "« Affiché » ou « masqué »",
  "wm-histoire__lie-oter": "« Détacher » (un RP d'un moment)",
  "wm-liens-ajouter": "« Ajouter le lien »",
  "wm-liens-publier": "« Publier ma fiche »",
  "wm-liens-publier-bas": "« Publier ma fiche »",
  "wm-liens-voir": "« Voir le sujet » (la fiche)",
  //  Mes boîtes.
  "wm-boites-bouger": "« Ranger » (un Pokémon)",
  "wm-boites-equipe-vers": "« Mettre dans l'équipe »",
  "wm-boites-onglet": "le nom d'une boîte",
  "wm-boites-ordre": "« Trier par »",
  "wm-boites-portee": "le choix des boîtes à trier",
  "wm-boites-trier-ok": "« Ranger » (trier les boîtes)",
  "wm-boites-type": "le filtre par type",
  "wm-boites__attaque-oubli": "« Oublier » (une attaque)",
  "wm-boites__case": "une case de boîte",
  "wm-boites__fermer": "« Fermer » (la fiche du Pokémon)",
  "wm-boites__place": "une place de l'équipe",
  "wm-boites__plan-apprendre": "« Apprendre » (une attaque)",
  "wm-boites__renommer": "« Renommer » (un Pokémon)",
  "wm-boites__vers-boite": "le choix de la boîte",
  "wm-type": "une CT à utiliser",
  //  Mon sac.
  "wm-carnet__case-objet": "un objet du sac",
  "wm-carnet__sac-fleche": "une flèche des poches",
  "wm-poche": "une poche du sac",
  //  Mon Pokédex.
  "wm-carnet__filtre": "un filtre par palier",
  "wm-dex-page": "un numéro de page",
  "wm-dex-mode": "« Espèces » ou « Toutes les formes »",
  "wm-dex-onglet": "un onglet de forme, dans la fiche",
  "wm-dex-retour": "« Revenir à toutes les espèces »",
  "wm-dex-tuile": "une zone du Pokédex",
  "wm-dex-zone": "le choix de la zone",
  "wm-dex__page": "« Page suivante » ou « précédente »",
  "wm-filtre": "« Toutes », « Croisées » ou « Attrapées »",
  "wm-zone": "une espèce du Pokédex",
};

/** Le nom d'un bouton, ou `null` s'il manque au dictionnaire. */
export const gesteConnu = (cle: string): string | null =>
  Object.hasOwn(GESTES, cle) ? GESTES[cle] : null;

const nomDuBouton = (cle: string): string => gesteConnu(cle) ?? `un bouton (${cle})`;

/** Ce que le carnet demandait à la base, à l'infinitif. */
const DEMANDES: Readonly<Record<string, string>> = {
  "apprendre_une_capacite": "apprendre une attaque",
  "oublier_une_capacite": "oublier une attaque",
  "deplacer_une_capacite": "déplacer une attaque",
  "capacites_a_venir": "lire les attaques à venir",
  "utiliser_une_ct": "utiliser une CT",
  "carnet_de_la_session": "ouvrir le carnet",
  "lier_mon_personnage": "relier le compte au personnage",
  "coin_garder": "garder un favori",
  "coin_noter": "garder la note",
  "coin_retirer": "retirer un favori",
  "mon_coin": "lire Mon coin",
  "mon_avancement": "lire ses chiffres et ses médailles",
  "fiche_a_publier": "publier la fiche de liens",
  "fiche_apercu": "montrer l'aperçu de la fiche",
  "fiche_blocs_par_defaut": "préparer les blocs de la fiche",
  "mes_oeufs": "lire les œufs",
  "mon_ecriture": "lire les chiffres d'écriture",
  "ranger": "ranger un Pokémon",
  "renommer_un_pokemon": "renommer un Pokémon",
  "trier_les_boites": "trier les boîtes",
  "auth.otp": "envoyer le lien de connexion",
  "auth.token": "garder la session ouverte",
};

const TABLES: Readonly<Record<string, string>> = {
  "brouillon": "un brouillon",
  "ecriture": "le compte des mots",
  "fiche": "la fiche de liens",
  "fiche_bloc": "un bloc de la fiche",
  "fiche_champ": "un champ de la fiche",
  "fiche_description": "un texte de la fiche",
  "fiche_forme": "la mise en forme de la fiche",
  "fiche_moment": "un moment de l'histoire",
  "fiche_moment_rp": "le RP d'un moment",
  "fiche_trait": "un trait de caractère",
  "joueur": "le profil de jeu",
  "lien": "un lien de la fiche",
  "objectif_de_mots": "l'objectif de mots",
  "rp": "un RP",
  "rp_colonne": "une colonne de RP",
  "rp_invite": "un partenaire de RP",
  "rp_modele": "un modèle de texte",
};

const VERBES: Readonly<Record<string, string>> = {
  get: "lire",
  post: "enregistrer",
  patch: "modifier",
  put: "enregistrer",
  delete: "retirer",
};

/** « rp.patch » → « modifier un RP ». */
export function demandeEnClair(nom: string): string {
  if (Object.hasOwn(DEMANDES, nom)) return DEMANDES[nom];
  const [table, methode] = nom.split(".");
  if (methode !== undefined && Object.hasOwn(VERBES, methode)) {
    return `${VERBES[methode]} ${Object.hasOwn(TABLES, table) ? TABLES[table] : table}`;
  }
  return `faire « ${nom} »`;
}

const CODES: Readonly<Record<string, string>> = {
  "BOITE_INCONNUE": "la boîte n'existe pas",
  "CASE_DE_DEPART_VIDE": "la case de départ est vide",
  "CASE_EN_PENSION": "la place est tenue par un Pokémon en pension",
  "CASE_HORS_BORNES": "la case n'existe pas",
  "CT_INCONNUE": "la CT n'est pas au catalogue",
  "DERNIERE_CAPACITE": "c'est sa dernière attaque",
  "DESTINATION_INCONNUE": "la destination n'existe pas",
  "EN_PENSION": "le Pokémon est en pension",
  "FAVORI_INCONNU": "le favori n'existe plus",
  "JETON_SANS_ADRESSE": "le lien de connexion ne porte pas d'adresse",
  "NOM_VIDE": "le nom est vide",
  "NOTE_TROP_LONGUE": "la note est trop longue",
  "PAS_DE_PERSONNAGE": "aucun personnage n'est relié au compte",
  "PAS_DE_SESSION": "la session est fermée",
  "PLACE_HORS_BOITE": "la place n'existe pas dans la boîte",
  "PLACE_HORS_EQUIPE": "la place n'existe pas dans l'équipe",
  "SURNOM_TROP_LONG": "le surnom est trop long",
  "TROP_DE_FAVORIS": "il y a déjà trop de favoris",
  "HTTP_401": "la session n'est plus valable",
  "HTTP_403": "la base ne l'autorise pas",
  "HTTP_404": "la base ne connaît pas cette demande",
  "HTTP_429": "trop de demandes à la fois",
};

const codeEnClair = (code: string): string =>
  Object.hasOwn(CODES, code)
    ? CODES[code]
    : /^HTTP_5/.test(code)
    ? "la base est en panne"
    : `code ${code}`;

export const nomDeLOnglet = (clef: string): string =>
  clef === PORTE ? "L'entrée du carnet" : ONGLETS.find((o) => o.clef === clef)?.titre ?? clef;

const APPAREILS: Readonly<Record<Appareil, string>> = {
  telephone: "téléphone",
  tablette: "tablette",
  ordinateur: "ordinateur",
};

// ── LES CHIFFRES EN MOTS ─────────────────────────────────────────────

const fois = (n: number) => `${n} fois`;
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const de = (verbe: string) => /^[aeéiouyœ]/i.test(verbe) ? `d'${verbe}` : `de ${verbe}`;
/** 4230 → « 4,2 s ». */
const secondes = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")}\u202fs`;

/** 70 → « 1 min 10 ». */
export function dureeEnClair(s: number): string {
  const t = Math.round(s);
  if (t < 60) return `${t} s`;
  const [h, m] = [Math.floor(t / 3600), Math.floor((t % 3600) / 60)];
  if (h > 0) return `${h} h ${String(m).padStart(2, "0")}`;
  return t % 60 === 0 || m >= 10 ? `${m} min` : `${m} min ${String(t % 60).padStart(2, "0")}`;
}

// ── CE QUI COINCE ────────────────────────────────────────────────────

export type Genre = "casse" | "refus" | "sans-effet" | "grise" | "bref" | "lent";

export const PUCES: Readonly<Record<Genre, string>> = {
  "casse": "Cassé",
  "refus": "Refusé",
  "sans-effet": "Sans effet",
  "grise": "Grisé",
  "bref": "Quitté vite",
  "lent": "Lent",
};

export type Probleme = {
  readonly genre: Genre;
  readonly onglet: string;
  readonly titre: string;
  readonly detail: string;
  /** Ce qui le place dans la liste. */
  readonly poids: number;
};

/** On ne dit « quitté vite » que si c'est une habitude : passer par un
 *  onglet pour en rejoindre un autre n'est pas un défaut. */
const BREF_AU_MOINS = 3;
const BREF_PART = 0.4;

export type Vue = {
  readonly visites: number;
  readonly surTelephone: number;
  /** Arrivées qui se sont arrêtées avant le carnet. */
  readonly sansConnexion: number;
  /** Le chargement moyen, en ms ; `null` sans visite aboutie. */
  readonly chargement: number | null;
  readonly problemes: readonly Probleme[];
  readonly onglets: readonly {
    readonly nom: string;
    readonly ouvertures: number;
    /** Secondes par ouverture. */
    readonly temps: number;
  }[];
};

/** Tout ce que l'onglet « Le carnet » montre, pour un appareil ou tous. */
export function regarder(releve: Releve, appareil: Appareil | "tous"): Vue {
  const lignes = releve.lignes.filter((l) => appareil === "tous" || l.appareil === appareil);
  const total = (quoi: Mesure, onglet?: string, cle?: string) =>
    lignes.reduce(
      (t, l) =>
        l.quoi === quoi && (onglet === undefined || l.onglet === onglet) &&
          (cle === undefined || l.cle === cle)
          ? { n: t.n + l.n, somme: t.somme + l.somme }
          : t,
      { n: 0, somme: 0 },
    );

  /** « , surtout sur téléphone » quand un appareil porte presque tout. */
  const surtout = (quoi: Mesure, onglet: string, cle: string, n: number): string => {
    if (appareil !== "tous" || n < 3) return "";
    for (const a of Object.keys(APPAREILS) as Appareil[]) {
      const la = lignes.reduce(
        (t, l) =>
          l.quoi === quoi && l.onglet === onglet && l.cle === cle && l.appareil === a
            ? t + l.n
            : t,
        0,
      );
      if (la === n) return `, toujours sur ${APPAREILS[a]}`;
      if (la / n >= 0.7) return `, surtout sur ${APPAREILS[a]}`;
    }
    return "";
  };

  const visites = total("visite").n;
  const problemes: Probleme[] = [];
  const vus = new Set<string>();
  for (const { onglet, quoi, cle } of lignes) {
    const clef = `${onglet} ${quoi} ${cle}`;
    if (vus.has(clef)) continue;
    vus.add(clef);
    const { n, somme } = total(quoi, onglet, cle);
    if (n < 1) continue;
    const ou = surtout(quoi, onglet, cle, n);
    const dire = (genre: Genre, titre: string, detail: string, poids: number) =>
      problemes.push({ genre, onglet: nomDeLOnglet(onglet), titre, detail, poids });

    if (quoi === "visite" && cle === "panne") {
      dire(
        "casse",
        "Le carnet ne s'ouvre pas",
        `${pluriel(n, "visite")} sur ${visites}${ou}`,
        n * 5,
      );
    } else if (quoi === "erreur") {
      const m = cle.match(/^(.+)@(.+):(\d+)$/);
      dire(
        "casse",
        "Le script du carnet casse",
        `${fois(n)}, ` +
          (m !== null
            ? `${m[1]}, ${m[2]} ligne ${m[3]}`
            : cle === "erreur@masquee"
            ? "le navigateur cache où"
            : `« ${cle.replace(/@promesse$/, "")} » pendant un chargement`) +
          ou,
        n * 4,
      );
    } else if (quoi === "refus") {
      const [nom, code = ""] = cle.split(":");
      const coupe = code === "RESEAU";
      dire(
        "refus",
        coupe
          ? `Pas de réponse au moment ${de(demandeEnClair(nom))}`
          : `La base refuse ${de(demandeEnClair(nom))}`,
        `${fois(n)}, ${
          coupe ? "connexion coupée ou base injoignable" : codeEnClair(code)
        }${ou}`,
        n * 3,
      );
    } else if (quoi === "sans-effet") {
      const clics = Math.max(n, total("geste", onglet, cle).n);
      //  LA PART COMPTE AUTANT QUE LE NOMBRE : recliquer sur un filtre
      //  déjà choisi ne fait rien non plus, une fois sur vingt.
      dire(
        "sans-effet",
        `Cliquer sur ${nomDuBouton(cle)} ne fait rien`,
        `${fois(n)} sur ${pluriel(clics, "clic")}${ou}`,
        n * 3 * (n / clics),
      );
    } else if (quoi === "grise") {
      dire(
        "grise",
        `On appuie sur ${nomDuBouton(cle)} alors que c'est grisé`,
        `${fois(n)}${ou}`,
        n * 2,
      );
    } else if (quoi === "bref") {
      const ouvertures = Math.max(n, total("ouvert", onglet).n);
      if (n < BREF_AU_MOINS || n / ouvertures < BREF_PART) continue;
      dire(
        "bref",
        "On le quitte en moins de 5 secondes",
        `${pluriel(n, "ouverture")} sur ${ouvertures}${ou}`,
        n,
      );
    } else if (quoi === "lent") {
      dire(
        "lent",
        `Il faut plus de 3 secondes pour ${demandeEnClair(cle)}`,
        `${fois(n)}, ${secondes(somme / n)} en moyenne${ou}`,
        n,
      );
    }
  }
  problemes.sort((a, b) => b.poids - a.poids || a.titre.localeCompare(b.titre, "fr"));

  const ouverte = total("visite", PORTE, "ouvert");
  return {
    visites,
    surTelephone: lignes.reduce(
      (t, l) => l.quoi === "visite" && l.appareil === "telephone" ? t + l.n : t,
      0,
    ),
    sansConnexion: total("visite", PORTE, "connexion").n + total("visite", PORTE, "liaison").n,
    chargement: ouverte.n === 0 ? null : ouverte.somme / ouverte.n,
    problemes,
    onglets: ONGLETS
      .map(({ clef, titre }) => {
        const ouvertures = total("ouvert", clef).n;
        const temps = total("temps", clef).somme;
        return { nom: titre, ouvertures, temps: ouvertures === 0 ? 0 : temps / ouvertures };
      })
      .sort((a, b) => b.ouvertures - a.ouvertures),
  };
}

/** Le résumé, en phrases. */
export function resume(vue: Vue, appareil: Appareil | "tous"): string {
  const bouts = [
    pluriel(vue.visites, "visite") +
    (appareil === "tous" && vue.surTelephone > 0
      ? `, dont ${vue.surTelephone} sur téléphone.`
      : "."),
  ];
  if (vue.chargement !== null) {
    bouts.push(`Le carnet s'ouvre en ${secondes(vue.chargement)} en moyenne.`);
  }
  if (vue.sansConnexion > 0) {
    bouts.push(
      vue.sansConnexion === 1
        ? "1 visite s'est arrêtée à la connexion."
        : `${vue.sansConnexion} visites se sont arrêtées à la connexion.`,
    );
  }
  return bouts.join(" ");
}
