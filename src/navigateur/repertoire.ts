// ════════════════════════════════════════════════════════════════════
//  src/navigateur/repertoire.ts — filtrer le répertoire des personnages
//
//  « Il faudrait faire une page sur laquelle on a tous les personnages
//  validés avec quelques infos : leur avatar (en image) & leur avatar
//  (le faceclaim), leur nom, leur métier, leur groupe, leur caractère
//  en quelques mots, leur lieu de vie, leur âge, leur région d'origine,
//  le lien vers la fiche de liens et vers la présentation (ce serait
//  des cards, on en affiche 3 ou 4 par colonne). On pourrait filtrer
//  cette page. » — 10 novembre 2026.
//
//  AUCUN DOM ICI. Ce fichier décide quels menus existent et qui reste
//  visible ; `module-repertoire.ts` pose et montre. La séparation
//  permet d'éprouver les filtres sans navigateur — et c'est là que
//  sont les pièges, pas dans le dessin.
//
//  ── LES CARTES SONT DANS LA PAGE, PAS CONSTRUITES PAR CE SCRIPT ────
//
//  Même règle que la barre de filtres de l'annexe 11 : sans
//  JavaScript, tous les personnages sont là, en vrai HTML, écrits par
//  `outils/repertoire.py` depuis `data/repertoire.json`. Le script
//  n'ajoute QUE la barre, et un bouton n'a le droit de cacher que ce
//  qu'il peut remontrer.
//
//  Une page dont le contenu EST la liste ne peut pas se permettre
//  d'être blanche sans script — c'est ce qui la distingue du bloc
//  d'accueil, qui remplace un repli déjà lisible.
//
//  ── POURQUOI UN FICHIER DU DÉPÔT, ET PAS LE FORUM NI SUPABASE ──────
//
//  1. LES CHAMPS DE PROFIL DU FORUM demandent une session connectée et
//     le panneau d'administration. Ce n'est pas ce que fait ce projet.
//  2. SUPABASE a les tables (`joueur`, `fiche_champ`), mais elles se
//     remplissent une fiche à la fois, par les joueurs, et personne
//     n'en a encore rempli une : la page serait vide longtemps.
//  3. LE FICHIER DU DÉPÔT est l'arbitrage du 7 octobre pour l'accueil
//     — « tout vient d'ici, et pas du forum » — et le seul des trois
//     qui affiche quelque chose le jour où on pousse.
//
//  Le jour où les fiches Supabase se rempliront, c'est le GÉNÉRATEUR
//  qui changera de source ; ni cette logique ni le CSS ne bougeront.
// ════════════════════════════════════════════════════════════════════

/** Ce qu'une carte porte pour être filtrée.
 *
 *  LE GÉNÉRATEUR L'ÉCRIT DANS DES ATTRIBUTS, le module le relit. On ne
 *  refait pas la lecture du fichier de données ici : elle est déjà
 *  faite en Python, et deux lectures de la même source finissent par
 *  ne plus dire la même chose.
 *
 *  `cherche` est le texte aplati — nom, métier, caractère, faceclaim,
 *  lieu, origine — préparé une fois à la génération plutôt qu'à chaque
 *  frappe. */
export type Fiche = {
  readonly groupe: string;
  readonly lieu: string;
  readonly origine: string;
  readonly statut: string;
  readonly metier: string;
  readonly age: string;
  readonly cherche: string;
};

/** Les six colonnes filtrables, dans l'ordre des menus.
 *
 *  « On doit pouvoir filtrer les statuts, âge, lieu de vie, lieu
 *  d'origine, métier. » — 3 décembre. Le métier et l'âge entrent, et
 *  ce commentaire disait jusque-là pourquoi ils n'y étaient pas :
 *  « un métier est un texte libre, et autant de valeurs que de
 *  personnages ne font pas un menu ». L'objection tenait, et elle est
 *  levée des deux côtés :
 *
 *  LE MÉTIER se répète dès qu'il y a deux serveurs ou deux pêcheurs,
 *  et un menu à une seule valeur ne s'affiche pas (`menusAProposer`).
 *  Sur un forum de quarante personnages il montrera donc les métiers
 *  partagés, et taira les uniques — exactement ce qu'on veut.
 *
 *  L'ÂGE NE SE FILTRE PAS AU CHIFFRE PRÈS. La base porte un TEXTE —
 *  « 12 mars 1986 (40 ans) », « la trentaine passée » — et un menu de
 *  quarante dates ne filtre rien. Il se range en tranches, et une
 *  fiche dont on ne peut pas tirer d'âge n'entre dans aucune : elle
 *  n'invente pas une tranche « inconnu » qu'on cliquerait par erreur.
 *
 *  LE FACECLAIM N'EST TOUJOURS PAS UN MENU : un par personnage, par
 *  construction, et aucun ne se répète jamais — c'est même la raison
 *  d'être du bottin des avatars. Il a sa place dans la recherche. */
export const COLONNES = [
  "groupe",
  "lieu",
  "origine",
  "statut",
  "metier",
  "age",
] as const;
export type Colonne = typeof COLONNES[number];

const MOTS: Record<Colonne, string> = {
  groupe: "Groupe",
  lieu: "Lieu de vie",
  origine: "Région d'origine",
  statut: "Statut",
  metier: "Métier",
  age: "Âge",
};

/*  ── LES TRANCHES D'ÂGE ────────────────────────────────────────────
 *
 *  On lit le PREMIER nombre de deux à trois chiffres du texte, et on
 *  le range. « 12 mars 1986 (40 ans) » donne 40 : le jour (12) est à
 *  un chiffre, l'année (1986) à quatre, et seul « 40 » en a deux. Ce
 *  n'est pas une règle générale, c'est une règle qui tient sur CE
 *  champ — et on la dit plutôt que de la croire universelle.
 *
 *  UNE DATE SANS ÂGE ÉCRIT NE DONNE RIEN, et c'est voulu : calculer
 *  un âge depuis « 12 mars 1986 » demanderait de savoir quel jour on
 *  est dans l'univers du forum, ce que personne ne nous a dit. Mieux
 *  vaut taire l'âge que l'inventer d'un an. */
const TRANCHES: readonly (readonly [number, number, string])[] = [
  [0, 17, "Moins de 18 ans"],
  [18, 24, "18 à 24 ans"],
  [25, 34, "25 à 34 ans"],
  [35, 49, "35 à 49 ans"],
  [50, 999, "50 ans et plus"],
];

/*  ── « 38 ANS », PAS « 13 NOVEMBRE 1988 (38 ANS) » ────────────────
 *
 *  Le champ demande l'ÂGE depuis le 3 décembre 2026, et c'est ce qui
 *  répare cette fonction. Elle lisait le premier nombre de deux ou
 *  trois chiffres du texte, en se fiant à une règle écrite ici même :
 *  « le jour (12) est à un chiffre, l'année (1986) à quatre, et seul
 *  40 en a deux ». La règle tenait sur l'exemple, pas sur les fiches :
 *  sur celle d'Erin, « 13 novembre 1988 (38 ans) » donnait 13, et la
 *  rangeait chez les moins de dix-huit ans.
 *
 *  ON PREND LE NOMBRE COLLÉ À « AN », quand il y en a un : c'est ce
 *  qui distingue un âge d'une date, et ça marche encore sur les
 *  anciennes fiches qui portent la date complète. À défaut, le
 *  premier nombre — sur « 22 » tout seul, c'est le bon. */
export function trancheDAge(naissance: string): string {
  const avecAn = /(\d{1,3})\s*ans?\b/i.exec(naissance);
  const n = avecAn ?? /\b(\d{1,3})\b/.exec(naissance);
  if (n === null) return "";
  const a = Number(n[1]);
  return TRANCHES.find(([bas, haut]) => a >= bas && a <= haut)?.[2] ?? "";
}

export function motDeLaColonne(c: Colonne): string {
  return MOTS[c];
}

export function estUneColonne(x: string): x is Colonne {
  return (COLONNES as readonly string[]).includes(x);
}

export function valeur(f: Fiche, c: Colonne): string {
  return f[c];
}

export type Menu = {
  readonly colonne: Colonne;
  readonly mot: string;
  /** Les valeurs présentes, rangées par ordre alphabétique français. */
  readonly choix: readonly string[];
};

/**
 * Les menus à poser.
 *
 * LES CHOIX VIENNENT DES CARTES, PAS D'UNE LISTE À TENIR. Un menu
 * « Lieu de vie » écrit à la main vieillirait au premier personnage
 * qui habite ailleurs ; dérivé, il ne peut pas mentir.
 *
 * UNE SEULE VALEUR, PAS DE MENU : si tout le monde vit à Lumirandé, le
 * menu ne propose qu'un choix, et un menu à un choix ne filtre rien.
 * Il reviendra tout seul le jour où quelqu'un déménagera.
 */
export function menusAProposer(fiches: readonly Fiche[]): readonly Menu[] {
  return COLONNES.flatMap((colonne) => {
    const choix = [
      ...new Set(fiches.map((f) => valeur(f, colonne)).filter((v) => v !== "")),
    ].sort((a, b) => a.localeCompare(b, "fr"));
    return choix.length < 2 ? [] : [{ colonne, mot: MOTS[colonne], choix }];
  });
}

/** Les accents ne doivent pas faire rater une recherche : « lumirande »
 *  trouve « Lumirandé ». Personne ne tape les accents dans un champ. */
export function sansAccent(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

export type Choix = {
  readonly recherche: string;
  /** Une valeur choisie par colonne. Une colonne absente, ou une
   *  valeur vide, ne filtre rien — c'est l'état « Tous ». */
  readonly menus: ReadonlyMap<Colonne, string>;
};

export const SANS_FILTRE: Choix = { recherche: "", menus: new Map() };

/** Vrai si cette carte reste visible. */
export function retenue(f: Fiche, choix: Choix): boolean {
  for (const [colonne, attendu] of choix.menus) {
    if (attendu !== "" && valeur(f, colonne) !== attendu) return false;
  }
  //  TOUS LES MOTS, PAS N'IMPORTE LEQUEL. « ana fleur » doit trouver
  //  la fleuriste qui s'appelle Ana, et pas tous les fleuristes.
  const mots = sansAccent(choix.recherche).split(/\s+/).filter((m) => m !== "");
  const dans = sansAccent(f.cherche);
  return mots.every((m) => dans.includes(m));
}

export function filtrer(
  fiches: readonly Fiche[],
  choix: Choix,
): readonly boolean[] {
  return fiches.map((f) => retenue(f, choix));
}

/** Ce que la page annonce sous la barre.
 *
 *  LE COMPTE EST UNE RÉPONSE, PAS UNE DÉCORATION : filtrer et ne rien
 *  voir doit se distinguer d'une page qui n'a pas compris la demande.
 *  Et « 1 personnage » ne s'écrit pas comme « 12 personnages ».
 */
export function compte(visibles: number, total: number): string {
  if (visibles === 0) return "Aucun personnage ne correspond";
  const n = visibles === 1 ? "1 personnage" : `${visibles} personnages`;
  return visibles === total ? n : `${n} sur ${total}`;
}

// ════════════════════════════════════════════════════════════════════
//  LE RÉPERTOIRE VIVANT, 1er décembre
//
//  « Pourquoi quand j'ajoute un personnage dans "Valider un
//  personnage" dans la DB, le répertoire des personnages ne
//  s'actualise pas ? »
//
//  Parce que la moitié qui LIT n'existait pas. `valider_le_personnage`
//  remplissait sept colonnes, et la page était du HTML statique écrit
//  par `outils/repertoire.py`. Depuis la 0083, la fonction publique
//  `repertoire()` les rend, et le module construit les cartes.
//
//  ── LE COMMENTAIRE DU HAUT DE CE FICHIER DISAIT VRAI ──────────────
//
//  « Le jour où les fiches Supabase se rempliront, c'est le GÉNÉRATEUR
//  qui changera de source ; ni cette logique ni le CSS ne bougeront. »
//
//  C'est presque ce qui arrive : ce n'est pas le générateur qui change
//  de source, c'est le MODULE qui devient la source. Mais la promesse
//  tient — `Fiche`, les quatre menus, la recherche, le compte : rien
//  de tout ça ne bouge. Ce qui suit ne fait que fabriquer des `Fiche`
//  à partir de la base au lieu de les relire dans des attributs.
// ════════════════════════════════════════════════════════════════════

/** Un personnage tel que `repertoire()` le rend. */
export type PersonnageDuRepertoire = {
  readonly forumUserId: number;
  readonly nom: string;
  readonly groupe: string;
  readonly avatar: string;
  readonly faceclaim: string;
  readonly metier: string;
  readonly statut: string;
  readonly lieuDeVie: string;
  readonly origine: string;
  readonly naissance: string;
  /** Le lieu où il exerce son métier — PAS son lieu de vie. On peut
   *  habiter Samaragd et tenir un bar à Port-Amarée (0101). */
  readonly lieuDuMetier: string;
  /** La ville de ce lieu. Elle va avec, parce que trois enseignes sont
   *  des CHAÎNES : « Les Galeries Leuphorie » existe dans quatre
   *  villes, et le nom seul ne désigne donc pas une place (0101). */
  readonly villeDuMetier: string;
  /** Le pseudo DÉCLARÉ de la joueuse, écrit par le staff à la
   *  validation. Jamais déduit d'`auth_id` : un compte secondaire ne
   *  se publie que si on a choisi de le dire (0101). */
  readonly pseudoDeLaJoueuse: string;
};

/** La liste rendue par `repertoire()`, vérifiée.
 *
 *  ON NE FAIT PAS CONFIANCE À LA FORME : la réponse traverse PostgREST
 *  et un `JSON.parse`, et une page qui planterait sur un champ
 *  manquant perdrait TOUT le répertoire — il n'y a plus de cartes
 *  collées derrière pour amortir.
 *
 *  UN PERSONNAGE SANS NOM EST ÉCARTÉ, comme le générateur l'écartait :
 *  « il n'y a rien à montrer ». La 0083 le fait déjà en SQL ; on ne
 *  s'en remet pas à elle, parce que c'est la seule chose qui, absente,
 *  donnerait une carte vide au milieu de la grille. */
export function personnagesDepuis(brut: unknown): PersonnageDuRepertoire[] {
  if (!Array.isArray(brut)) return [];
  const mot = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
  const sortie: PersonnageDuRepertoire[] = [];
  for (const p of brut) {
    if (typeof p !== "object" || p === null) continue;
    const o = p as Record<string, unknown>;
    const nom = mot(o.nom);
    if (nom === "") continue;
    const id = typeof o.forumUserId === "number" && Number.isInteger(o.forumUserId)
      ? o.forumUserId
      : 0;
    sortie.push({
      forumUserId: id > 0 ? id : 0,
      nom,
      groupe: mot(o.groupe),
      avatar: mot(o.avatar),
      faceclaim: mot(o.faceclaim),
      metier: mot(o.metier),
      statut: mot(o.statut),
      lieuDeVie: mot(o.lieuDeVie),
      origine: mot(o.origine),
      naissance: mot(o.naissance),
      lieuDuMetier: mot(o.lieuDuMetier),
      villeDuMetier: mot(o.villeDuMetier),
      pseudoDeLaJoueuse: mot(o.pseudoDeLaJoueuse),
    });
  }
  return sortie;
}

/** Le texte cherchable d'un personnage.
 *
 *  JUMEAU DE `sans_accent` + de la liste de `outils/repertoire.py` :
 *  nom, métier, faceclaim, lieu, origine, statut. Le caractère n'y est
 *  pas, parce que la base ne le porte pas — et il n'était affiché
 *  nulle part depuis le 13 novembre.
 *
 *  PRÉPARÉ UNE FOIS, pas à chaque frappe : sur cent cartes, le
 *  recomposer à chaque lettre se sent. */
export function texteCherchable(p: PersonnageDuRepertoire): string {
  return sansAccent(
    [p.nom, p.metier, p.faceclaim, p.lieuDeVie, p.origine, p.statut]
      .filter((x) => x !== "")
      .join(" "),
  );
}

/** Le NOM d'un groupe depuis sa clé, ou `""` si la clé est inconnue.
 *
 *  ── LE MENU AFFICHE « Sérieux », PAS « serieux » ───────────────────
 *
 *  Le générateur met le NOM du groupe dans `data-wm-groupe` et la CLÉ
 *  dans la classe `wm-groupe--…`. Ma première version du module mettait
 *  la clé des deux côtés : le menu « Groupe » listait alors « serieux »
 *  sans accent et sans majuscule. Attrapé par `outils/repertoire.mjs`,
 *  qui compare les deux cartes.
 *
 *  UNE CLÉ INCONNUE NE DONNE PAS DE PASTILLE, et la carte reste
 *  affichée : c'est la règle du générateur, et elle a du sens même si
 *  `valider_le_personnage` refuse déjà tout groupe hors des six — une
 *  ligne écrite avant cette règle peut encore être en base. */
export function nomDuGroupe(
  cle: string,
  groupes: ReadonlyMap<string, string>,
): string {
  return groupes.get(cle.trim().toLowerCase()) ?? "";
}

/** Les six groupes, depuis `data/groupes.json`.
 *
 *  JUMEAU DE `lire_les_groupes()` en Python, et pour la même raison :
 *  « pas une table écrite ici — une seconde liste finirait par ne plus
 *  dire Sérieux de la même façon ». */
export function groupesDepuis(donnees: unknown): Map<string, string> {
  const sortie = new Map<string, string>();
  if (typeof donnees !== "object" || donnees === null) return sortie;
  const liste = (donnees as { groupes?: unknown }).groupes;
  if (!Array.isArray(liste)) return sortie;
  for (const g of liste) {
    if (typeof g !== "object" || g === null) continue;
    const o = g as Record<string, unknown>;
    if (typeof o.cle !== "string" || typeof o.nom !== "string") continue;
    if (o.cle === "" || o.nom === "") continue;
    sortie.set(o.cle, o.nom);
  }
  return sortie;
}

/** Ce qu'une carte vivante porte pour être filtrée.
 *
 *  LES MÊMES QUATRE CLÉS QUE LES ATTRIBUTS DU GÉNÉRATEUR, et dans le
 *  même sens : `lieu` est le lieu de VIE, pas l'origine. L'inverse
 *  aurait donné deux menus qui marchent et deux qui filtrent de
 *  travers, ce qui ne se voit qu'en essayant. */
export function ficheDuPersonnage(
  p: PersonnageDuRepertoire,
  groupes: ReadonlyMap<string, string> = new Map(),
): Fiche {
  return {
    groupe: nomDuGroupe(p.groupe, groupes),
    lieu: p.lieuDeVie,
    origine: p.origine,
    statut: p.statut,
    metier: p.metier,
    age: trancheDAge(p.naissance),
    cherche: texteCherchable(p),
  };
}

/** L'adresse du compte de forum d'un personnage, ou `""`.
 *
 *  LE NOM DE LA CARTE Y MÈNE — « si je clique sur le pseudo, je peux
 *  voir son compte », 13 novembre. Sans numéro, le titre reste un
 *  titre : « un lien qui ne mène nulle part est pire que pas de
 *  lien ». */
export function profilDe(p: PersonnageDuRepertoire): string {
  return p.forumUserId > 0 ? `/u${p.forumUserId}` : "";
}

/** Les faits affichés sur la carte, dans l'ordre du générateur.
 *
 *  `naissance` PREND LA PLACE DE `age` : la base porte « 12 mars 1986
 *  (40 ans) » et la carte l'affiche tel quel. L'étiquette reste
 *  « Âge », parce que c'est ce qu'on vient y lire. */
export function faitsDuPersonnage(
  p: PersonnageDuRepertoire,
): readonly { readonly mot: string; readonly valeur: string }[] {
  return ([
    ["Métier", p.metier],
    ["Âge", p.naissance],
    ["Statut", p.statut],
    ["Vit à", p.lieuDeVie],
    ["De", p.origine],
  ] as const)
    .filter(([, v]) => v !== "")
    .map(([mot, valeur]) => ({ mot, valeur }));
}

// ════════════════════════════════════════════════════════════════════
//  LES BOTTINS
// ════════════════════════════════════════════════════════════════════

/*  ── POURQUOI ILS SONT ICI, ET PLUS DANS LE GÉNÉRATEUR ─────────────
 *
 *  « les bottins prénoms, noms, avatars doivent se baser sur le
 *  répertoire des personnages correctement. Pas autre chose. »
 *  — 3 décembre.
 *
 *  LA PAGE AVAIT DEUX SOURCES. Depuis le 1er décembre, les cartes
 *  viennent de la base ; les bottins, eux, étaient encore écrits en
 *  dur par `outils/repertoire.py` depuis `data/repertoire.json`. Le
 *  générateur le disait lui-même à chaque passage : « les cartes
 *  viennent de la base (0083) ; 3 personnage(s) dans data/ ne servent
 *  plus qu'aux bottins ». Deux listes qui prétendent dire la même
 *  chose finissent toujours par ne plus la dire : relevé en ligne le
 *  3 décembre, la colonne annonçait trois prénoms pendant que la
 *  grille comptait deux personnages.
 *
 *  LES RÈGLES NE CHANGENT PAS, elles déménagent. Ce sont celles que
 *  `bottins()` appliquait en Python, reprises telles quelles : c'est
 *  le comportement que Callista a validé le 12 novembre, et le
 *  déménagement n'est pas le moment de le discuter. */

export type LigneDeBottin = {
  /** Ce qui est pris : un prénom, un nom, un faceclaim, un métier. */
  readonly quoi: string;
  /** Qui le tient. */
  readonly qui: string;
};

/*  ── LE BOTTIN DES MÉTIERS : VILLE, PUIS LIEU, PUIS QUI ────────────
 *
 *  « on va faire un bottin des métiers aussi avec la liste de tous les
 *  lieux sur le forum & les métiers qui sont liés à chaque lieu. [...]
 *  Tu mets tous les lieux par ville, et toutes les villes dedans. »
 *  — 3 décembre. Arbitrage du même jour : « ville → lieu → qui y
 *  travaille », et un lieu où personne ne travaille RESTE AFFICHÉ.
 *
 *  C'EST LA PLACE LIBRE QU'ON VIENT CHERCHER. Un bottin qui ne
 *  montrerait que les lieux occupés répondrait à « qui tient le
 *  Krabby ? » et pas à « où est-ce que je peux faire travailler mon
 *  personnage ? » — qui est la question qu'on se pose AVANT d'écrire
 *  une fiche, comme pour les faceclaims.
 *
 *  LES VILLES ET LES LIEUX VIENNENT DU FORUM, pas de la base : ce sont
 *  les quarante-huit lieux des six sujets « Liste des commerces et
 *  lieux », relevés dans `data/lieux.json`. La base ne porte que le
 *  NOM du lieu où chacun travaille.
 */
export type LieuDuBottin = {
  readonly nom: string;
  readonly genre: string;
  /** Ceux qui y exercent. Vide : la place est libre, et ça se dit. */
  readonly lignes: readonly LigneDeBottin[];
};

export type VilleDuBottin = {
  readonly nom: string;
  readonly lieux: readonly LieuDuBottin[];
};

/** Une ville et ses lieux, tels que `data/lieux.json` les porte. */
export type VilleConnue = {
  readonly nom: string;
  readonly lieux: readonly { readonly nom: string; readonly genre: string }[];
};

/** Lit `data/lieux.json`. Une forme inattendue rend une liste vide —
 *  le bottin des métiers disparaît alors, il ne plante pas. */
export function villesDepuis(brut: unknown): VilleConnue[] {
  const o = typeof brut === "object" && brut !== null
    ? (brut as Record<string, unknown>).villes
    : null;
  if (!Array.isArray(o)) return [];
  const mot = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
  const sortie: VilleConnue[] = [];
  for (const v of o) {
    if (typeof v !== "object" || v === null) continue;
    const r = v as Record<string, unknown>;
    const nom = mot(r.nom);
    if (nom === "") continue;
    const lieux = Array.isArray(r.lieux)
      ? r.lieux
        .filter((l): l is Record<string, unknown> => typeof l === "object" && l !== null)
        .map((l) => ({ nom: mot(l.nom), genre: mot(l.genre) }))
        .filter((l) => l.nom !== "")
      : [];
    sortie.push({ nom, lieux });
  }
  return sortie;
}

/*  ── LE BOTTIN DES MULTI-COMPTES ───────────────────────────────────
 *
 *  « Il manque un bottin des multi-comptes. » — 3 décembre.
 *
 *  IL SE FONDE SUR CE QUI EST DÉCLARÉ, jamais sur ce que la base
 *  devine. Deux personnages se retrouvent ensemble parce qu'on a écrit
 *  le même pseudo de joueuse dans les deux fiches à la validation —
 *  et pas parce qu'ils partagent une connexion. Arbitrage de Callista
 *  le 3 décembre, et c'est le seul qui ne publie personne contre son
 *  gré.
 *
 *  UNE JOUEUSE À UN SEUL PERSONNAGE N'EST PAS UN MULTI-COMPTE : elle
 *  n'entre pas dans ce bottin, qui répond à « qui est aussi qui ? ».
 */
export type GroupeDeComptes = {
  readonly joueuse: string;
  readonly personnages: readonly string[];
};

export type Bottins = {
  readonly prenoms: readonly LigneDeBottin[];
  readonly noms: readonly LigneDeBottin[];
  readonly faceclaims: readonly LigneDeBottin[];
  /** Les six villes et leurs lieux, ceux où personne ne travaille
   *  compris. Vide si `data/lieux.json` n'a pas été lu. */
  readonly villes: readonly VilleDuBottin[];
  /** Les joueuses qui tiennent au moins deux personnages. */
  readonly multicomptes: readonly GroupeDeComptes[];
};

function parQuoi(a: LigneDeBottin, b: LigneDeBottin): number {
  return sansAccent(a.quoi).localeCompare(sansAccent(b.quoi), "fr");
}

/** Les cinq listes de la colonne de gauche, déduites des mêmes
 *  personnages que les cartes.
 *
 *  LE PREMIER MOT EST LE PRÉNOM, LE RESTE LE NOM. C'est faux pour qui
 *  en porte deux, et ça se corrige à la lecture — une règle plus
 *  savante se tromperait autrement, sans qu'on sache comment. Un
 *  personnage qui n'a qu'un mot n'a pas de nom de famille : il n'entre
 *  que dans la première liste, il n'invente pas la seconde.
 *
 *  `villesConnues` VIENT DE `data/lieux.json`, pas de la base : ce
 *  sont les lieux des six sujets du forum, et c'est eux qui décident
 *  de ce que la liste MONTRE — y compris les places vides. Sans ce
 *  fichier, le bottin des métiers n'existe pas, et les quatre autres
 *  tiennent. */
export function bottinsDepuis(
  liste: readonly PersonnageDuRepertoire[],
  villesConnues: readonly VilleConnue[] = [],
): Bottins {
  const prenoms: LigneDeBottin[] = [];
  const noms: LigneDeBottin[] = [];
  const faceclaims: LigneDeBottin[] = [];
  const parLieu = new Map<string, LigneDeBottin[]>();
  const parJoueuse = new Map<string, string[]>();

  for (const p of liste) {
    const nom = p.nom.trim();
    if (nom === "") continue;
    const mots = nom.split(/\s+/);
    prenoms.push({ quoi: mots[0], qui: nom });
    if (mots.length > 1) noms.push({ quoi: mots.slice(1).join(" "), qui: nom });
    if (p.faceclaim.trim() !== "") {
      faceclaims.push({ quoi: p.faceclaim.trim(), qui: nom });
    }
    //  LE LIEU DU MÉTIER, ET PLUS LE LIEU DE VIE. Avant la 0101 la
    //  base ne portait que le second, et le bottin rangeait les gens
    //  là où ils DORMENT — ce qui ne dit rien de qui tient le bar.
    //  LA CLÉ EST LE COUPLE VILLE + LIEU, et pas le lieu seul : trois
    //  enseignes sont des chaînes, et « Le Ronflex Resort » sans sa
    //  ville montrait le même barman sous Pyrite, Phenacit ET
    //  Samaragd. Vu le 3 décembre, dans le harnais.
    const ou = p.lieuDuMetier.trim();
    const ville = p.villeDuMetier.trim();
    const metier = p.metier.trim();
    if (ou !== "" && metier !== "") {
      const cle = `${ville}\u0000${ou}`;
      const dedans = parLieu.get(cle) ?? [];
      dedans.push({ quoi: metier, qui: nom });
      parLieu.set(cle, dedans);
    }
    const joueuse = p.pseudoDeLaJoueuse.trim();
    if (joueuse !== "") {
      const siens = parJoueuse.get(joueuse) ?? [];
      siens.push(nom);
      parJoueuse.set(joueuse, siens);
    }
  }

  prenoms.sort(parQuoi);
  noms.sort(parQuoi);
  faceclaims.sort(parQuoi);

  //  ── LES VILLES, DANS L'ORDRE DU FICHIER ──────────────────────────
  //
  //  Et pas par ordre alphabétique : `data/lieux.json` suit l'ordre
  //  des sujets du forum, qui est celui de la carte. Réordonner ici
  //  ferait une troisième façon de ranger les villes, après la carte
  //  et le forum.
  const villes: VilleDuBottin[] = villesConnues.map((v) => ({
    nom: v.nom,
    lieux: v.lieux.map((l) => ({
      nom: l.nom,
      genre: l.genre,
      lignes: [...(parLieu.get(`${v.nom}\u0000${l.nom}`) ?? [])].sort(parQuoi),
    })),
  }));

  //  ── CE QUI NE TOMBE DANS AUCUNE VILLE ────────────────────────────
  //
  //  Un lieu de métier écrit à la main avant la 0101, ou une boutique
  //  ouverte dans un sujet qu'on n'a pas encore relevé : la fiche
  //  existe, et la faire disparaître serait pire que la montrer. Elle
  //  se range dans un dernier bloc, qui n'apparaît que s'il a quelque
  //  chose dedans — et qui dit, de lui-même, qu'il y a à corriger.
  const connus = new Set(
    villesConnues.flatMap((v) => v.lieux.map((l) => `${v.nom}\u0000${l.nom}`)),
  );
  const orphelins = [...parLieu.keys()].filter((c) => !connus.has(c));
  if (orphelins.length > 0) {
    villes.push({
      nom: "Hors des sujets de ville",
      lieux: orphelins
        .map((c) => ({ cle: c, nom: c.split("\u0000").filter((x) => x !== "").join(" — ") }))
        .sort((a, b) => sansAccent(a.nom).localeCompare(sansAccent(b.nom), "fr"))
        .map(({ cle, nom }) => ({
          nom,
          genre: "",
          lignes: [...(parLieu.get(cle) ?? [])].sort(parQuoi),
        })),
    });
  }

  //  ── ET LES JOUEUSES QUI EN TIENNENT PLUSIEURS ────────────────────
  //
  //  Une joueuse à un seul personnage n'est pas un multi-compte : elle
  //  n'a rien à faire dans un bottin qui répond à « qui est aussi
  //  qui ? ».
  const multicomptes: GroupeDeComptes[] = [...parJoueuse.entries()]
    .filter(([, siens]) => siens.length > 1)
    .map(([joueuse, siens]) => ({
      joueuse,
      personnages: [...siens].sort((a, b) => sansAccent(a).localeCompare(sansAccent(b), "fr")),
    }))
    .sort((a, b) => sansAccent(a.joueuse).localeCompare(sansAccent(b.joueuse), "fr"));

  return { prenoms, noms, faceclaims, villes, multicomptes };
}
