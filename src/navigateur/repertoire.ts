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
  readonly cherche: string;
};

/** Les quatre colonnes filtrables, dans l'ordre des menus.
 *
 *  PAS LE MÉTIER NI L'ÂGE : un métier est un texte libre, et autant de
 *  valeurs que de personnages ne font pas un menu — c'est la recherche
 *  qui s'en charge. Le statut marital, lui, prend trois ou quatre
 *  valeurs et c'est exactement ce qu'on vient chercher dans un bottin.
 *
 *  LE FACECLAIM N'EST PAS UN MENU NON PLUS, et pour la même raison :
 *  un par personnage. Il a sa place dans la recherche et dans le
 *  bottin de la colonne de gauche, qui répond à la vraie question —
 *  « est-ce que celui-là est pris ? ». */
export const COLONNES = ["groupe", "lieu", "origine", "statut"] as const;
export type Colonne = typeof COLONNES[number];

const MOTS: Record<Colonne, string> = {
  groupe: "Groupe",
  lieu: "Lieu de vie",
  origine: "Région d'origine",
  statut: "Statut",
};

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

export type BottinDeLieu = {
  readonly lieu: string;
  readonly lignes: readonly LigneDeBottin[];
};

export type Bottins = {
  readonly prenoms: readonly LigneDeBottin[];
  readonly noms: readonly LigneDeBottin[];
  readonly faceclaims: readonly LigneDeBottin[];
  readonly metiers: readonly BottinDeLieu[];
};

function parQuoi(a: LigneDeBottin, b: LigneDeBottin): number {
  return sansAccent(a.quoi).localeCompare(sansAccent(b.quoi), "fr");
}

/** Les quatre listes de la colonne de gauche, déduites des mêmes
 *  personnages que les cartes.
 *
 *  LE PREMIER MOT EST LE PRÉNOM, LE RESTE LE NOM. C'est faux pour qui
 *  en porte deux, et ça se corrige à la lecture — une règle plus
 *  savante se tromperait autrement, sans qu'on sache comment. Un
 *  personnage qui n'a qu'un mot n'a pas de nom de famille : il n'entre
 *  que dans la première liste, il n'invente pas la seconde.
 *
 *  LES PERSONNAGES SANS LIEU NE TOMBENT PAS DANS UN « AILLEURS »
 *  INVENTÉ : ils ne sont simplement pas dans le bottin des métiers,
 *  qui parle de lieux. */
export function bottinsDepuis(
  liste: readonly PersonnageDuRepertoire[],
): Bottins {
  const prenoms: LigneDeBottin[] = [];
  const noms: LigneDeBottin[] = [];
  const faceclaims: LigneDeBottin[] = [];
  const parLieu = new Map<string, LigneDeBottin[]>();

  for (const p of liste) {
    const nom = p.nom.trim();
    if (nom === "") continue;
    const mots = nom.split(/\s+/);
    prenoms.push({ quoi: mots[0], qui: nom });
    if (mots.length > 1) noms.push({ quoi: mots.slice(1).join(" "), qui: nom });
    if (p.faceclaim.trim() !== "") {
      faceclaims.push({ quoi: p.faceclaim.trim(), qui: nom });
    }
    const lieu = p.lieuDeVie.trim();
    const metier = p.metier.trim();
    if (lieu !== "" && metier !== "") {
      const dedans = parLieu.get(lieu) ?? [];
      dedans.push({ quoi: metier, qui: nom });
      parLieu.set(lieu, dedans);
    }
  }

  prenoms.sort(parQuoi);
  noms.sort(parQuoi);
  faceclaims.sort(parQuoi);

  const metiers = [...parLieu.keys()]
    .sort((a, b) => sansAccent(a).localeCompare(sansAccent(b), "fr"))
    .map((lieu) => ({
      lieu,
      lignes: [...(parLieu.get(lieu) ?? [])].sort(parQuoi),
    }));

  return { prenoms, noms, faceclaims, metiers };
}
