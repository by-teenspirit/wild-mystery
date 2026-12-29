// ════════════════════════════════════════════════════════════════════
//  src/navigateur/carnet.ts — ce que le carnet AFFICHE, sans DOM
//
//  Le module d'interface (`module-carnet.ts`) pose des éléments ; ce
//  fichier-ci décide quoi poser. Il ne connaît ni `document`, ni
//  `fetch`, ni Supabase : il prend l'objet que `carnet()` a rendu et
//  rend des vues, qui se testent sans navigateur.
//
//  ── LA RÈGLE QUI TIENT L'ONGLET ─────────────────────────────────────
//
//  « Un seul appel au chargement, changer d'onglet ne déclenche aucune
//  requête » (Figma 371:688). Donc TOUTES les vues se calculent à
//  partir du même objet, et aucune ne peut avoir besoin d'une donnée
//  qui n'y est pas. Quand il en manque une — les huit arènes, par
//  exemple — la vue le dit en rendant moins, jamais en inventant.
// ════════════════════════════════════════════════════════════════════

/** Ce que `carnet()` rend. Les champs qu'on n'affiche pas sont absents
 *  d'ici exprès : une interface qui déclare plus que la page n'utilise
 *  finit par servir de documentation fausse. */
export interface Dresseur {
  joueurId: string;
  forumUserId: number;
  pseudo: string;
  groupe: string | null;
  /** L'adresse de l'image du personnage, celle du répertoire — PAS un
   *  nom de faceclaim (la 0082 a séparé les deux). Nulle tant que le
   *  staff ne l'a pas posée à la validation, et absente de la réponse
   *  tant que la 0084 n'est pas passée : le script traite les deux cas
   *  de la même façon, en ne montrant rien. */
  avatar: string | null;
  palier: number | null;
  pokedollars: number;
  /** Combien de boîtes il a — quinze depuis la `0119`.
   *
   *  ABSENT D'UN CARNET LU AVANT LA 0119, et le navigateur retombe
   *  alors sur une seule boîte plutôt que d'en dessiner quinze dont
   *  quatorze que `ranger()` refuserait. Même prudence que `reponses`
   *  et `avatar` : une clef qui manque n'est pas un zéro. */
  boites?: number;
  lieLe: string | null;
}

export interface PokemonDuCarnet {
  id: string;
  especeId: number;
  surnom: string | null;
  niveau: number;
  xp: number;
  sexe: string | null;
  obscur: boolean;
  etoiles: number | null;
  emplacement: string;
  /** 0 pour l'équipe, 1 à 3 pour les boîtes. */
  boite: number;
  place: number | null;
  captureLe: string | null;
  captureDans: number | null;
  /** Comment il est arrivé (0134). Absent d'un carnet lu avant. */
  origine?: string;
  enPension: boolean;
  /** Son annonce ouverte au marché (0153), brute : `annonceDuCarnet` la
   *  relit. Absente d'un carnet lu avant la 0153. */
  auMarche?: unknown;
  /** Les quatre cases, dans leur ordre. Vide tant que la 0091 n'est
   *  pas passée — le script n'affiche alors aucun bloc d'attaques,
   *  comme pour l'avatar de la 0084. */
  capacites?: CapaciteApprise[];
  /** Ce qui attend une place : la montée de niveau (0087) et les CT
   *  grillées sur quatre cases pleines (0090). */
  enAttente?: CapaciteEnAttente[];
  /** Les CT DU SAC que CE pokémon sait apprendre, moins ce qu'il
   *  connaît déjà. Chaque entrée est un geste qui marche. */
  ctPossibles?: CtPossible[];
}

/** Une capacité telle que le carnet la rend : son nom et ses chiffres
 *  voyagent avec, parce que `data/capacites.json` ne porte que les
 *  OFFENSIVES — une capacité de statut apprise par CT n'y serait pas,
 *  et la case resterait vide sans qu'on sache pourquoi. */
export interface CapaciteApprise {
  position: number;
  id: number;
  nom: string;
  type: string;
  /** Zéro veut dire « le combat ne sait pas la résoudre » (0090). */
  puissance: number;
  pp: number;
  precision: number;
  categorie: string;
}

export interface CapaciteEnAttente extends Omit<CapaciteApprise, "position"> {
  /** Le niveau auquel elle s'est présentée. 1 quand elle vient d'une
   *  CT : une machine n'a jamais demandé de niveau. */
  niveau: number;
  proposeLe: string;
}

export interface CtPossible {
  numero: number;
  capaciteId: number;
  nom: string;
  type: string;
  puissance: number;
}

export interface LigneDePension {
  id: string;
  pokemonId: string;
  gerantId: number | null;
  deposeLe: string;
  niveauAuDepot: number;
  tarif: number | null;
}

export interface Badge {
  arene: string;
  obtenuLe: string;
}

export interface LigneDeSac {
  objetId: number;
  quantite: number;
}

export interface LignePokedex {
  especeId: number;
  croiseLe: string | null;
  attrapeLe: string | null;
  fois: number;
}

export interface Jet {
  messageId: number;
  sujetId: number;
  type: string;
  charge: unknown;
  code: string;
  creeLe: string;
}

/** Un sujet qui a reçu une réponse, tel que la 0109 le rend.
 *
 *  C'EST UNE `LigneDeRp` AMPUTÉE, et exprès : le bloc du Dashboard a
 *  besoin du titre, du forum et du dernier message, pas de l'extrait
 *  ni du nombre de réponses. Déclarer ici le type entier obligerait la
 *  base à tout descendre pour un encadré de trois lignes. */
export interface SujetAvecReponse {
  sujetId: number;
  titre: string;
  forumId: number;
  dernierLe: string | null;
  dernierAuteur: string;
  dernierMessage: number | null;
  etat: string;
}

export interface Carnet {
  dresseur: Dresseur | null;
  pokemon: PokemonDuCarnet[];
  pension: LigneDePension[];
  badges: Badge[];
  sac: LigneDeSac[];
  pokedex: LignePokedex[];
  /** Ce que le Dashboard annonce. Absent d'un carnet lu avant la
   *  0109 : le bloc reste alors vide, ce qui est le bon défaut. */
  reponses?: SujetAvecReponse[];
  /** Ce que les sujets ouverts engagent du sac (0144), brut : c'est
   *  `engagementsDepuis` qui le lit. Absent d'un carnet d'avant la
   *  0144 : « Mon sac » se lit alors comme avant. */
  engagements?: unknown;
  dernierJet: Jet | null;
}

/** Le carnet, avec le pseudo que le forum donne AUJOURD'HUI.
 *
 *  ── POURQUOI IL FAUT LE RECOLLER ──────────────────────────────────
 *
 *  « J'ai changé mon pseudo mais il a pas changé dans le carnet de
 *  bord » · « "mes RP" en liste ne fonctionne pas », 13 novembre. Un
 *  seul défaut, deux symptômes.
 *
 *  `joueur.pseudo` est écrit UNE SEULE FOIS, par `lier_compte`, et
 *  plus jamais relu. Le nom de la barre latérale est donc celui du
 *  jour de la liaison.
 *
 *  Et `etatVu` compare `dernierAuteur` — relevé sur le forum, donc le
 *  pseudo D'AUJOURD'HUI — à ce nom figé. Après un changement de
 *  pseudo les deux ne correspondent plus jamais : tous les RP que la
 *  personne a écrits en dernier passent en « à moi d'écrire », et les
 *  filtres de la vue liste ne gardent plus rien. L'onglet a l'air
 *  cassé alors qu'il applique fidèlement une comparaison fausse.
 *
 *  La page sait pourtant le bon nom : elle demande
 *  `/profile?mode=editprofile` à chaque visite, et cette page-là ne se
 *  charge qu'avec la session de son propriétaire.
 *
 *  ── CE QU'ELLE REFUSE DE FAIRE ────────────────────────────────────
 *
 *  Elle ne touche à rien si le compte du forum n'est pas CELUI du
 *  personnage : une connexion peut porter plusieurs personnages
 *  (migration 0029), et recopier le pseudo de la session sur le
 *  mauvais carnet renommerait le second personnage avec le nom du
 *  premier.
 *
 *  Elle ne touche à rien non plus sur un nom vide : une page de profil
 *  qui n'a pas été comprise ne doit pas effacer un nom qui, lui, est
 *  juste. Perdre le nom est pire que l'avoir vieux d'un jour.
 *
 *  ── ET ELLE N'ÉCRIT PAS DANS LA BASE ──────────────────────────────
 *
 *  `joueur.pseudo` reste ce qu'il est : le reste du jeu — le journal,
 *  les bilans, la liste du staff — continue de le lire. Les y recoller
 *  demande une migration, et le journal, lui, garde son ancien nom
 *  EXPRÈS (migration 0014) : un évènement passé porte le nom qu'on
 *  avait ce jour-là. */
export function avecLePseudoDuForum(
  c: Carnet,
  compte: { id: number; pseudo: string } | null,
): Carnet {
  const d = c.dresseur;
  if (d === null || compte === null) return c;
  if (compte.id !== d.forumUserId) return c;
  const vivant = compte.pseudo.trim();
  if (vivant === "" || vivant === d.pseudo) return c;
  return { ...c, dresseur: { ...d, pseudo: vivant } };
}

/** Les onglets, dans l'ordre de la barre latérale.
 *
 *  ── LE DASHBOARD EST PREMIER ──────────────────────────────────────
 *
 *  « Affiche "mon jeu" comme premier onglet. On pourrait l'appeler
 *  Dashboard. » — 3 décembre. C'était déjà l'onglet par défaut : on
 *  arrivait donc sur une page qui se trouvait au milieu de la liste,
 *  sans rien pour dire qu'on y était chez soi.
 *
 *  SA CLEF NE CHANGE PAS. `#mon-jeu` est dans le registre des
 *  collages, dans la carte dresseur et dans les liens que les gens se
 *  sont envoyés. Renommer la clef casserait ces adresses pour
 *  renommer un mot de la barre. */
export const ONGLETS = [
  { clef: "mon-jeu", titre: "Dashboard" },
  { clef: "mes-rp", titre: "Mes RP" },
  { clef: "ecrire", titre: "Écrire" },
  { clef: "mes-liens", titre: "Ma fiche de liens" },
  { clef: "mes-boites", titre: "Mes boîtes" },
  { clef: "mon-sac", titre: "Mon sac" },
  { clef: "mon-pokedex", titre: "Mon Pokédex" },
  { clef: "mes-medailles", titre: "Mes médailles" },
] as const;

/** Les clefs qui ont disparu, et où elles mènent maintenant.
 *
 *  ── « MON HISTOIRE » A FUSIONNÉ ───────────────────────────────────
 *
 *  « Je pense que du coup, on peut peut-être fusionner les onglets
 *  liens & histoire : ma fiche de liens. » — 3 décembre. Elle avait
 *  raison, et la preuve était dans le chapô de « Mon histoire » : « ce
 *  qui est marqué affiché part dans la fiche de liens ». Les deux
 *  onglets remplissaient la même fiche.
 *
 *  LE FRAGMENT RESTE VALABLE. `#mon-histoire` est dans le registre des
 *  collages, dans l'aide, et dans les liens que les gens se sont
 *  envoyés depuis un mois. Le faire tomber sur le Dashboard ferait
 *  croire à une page disparue. */
export const ANCIENNES_CLEFS: Readonly<Record<string, ClefDOnglet>> = {
  "mon-histoire": "mes-liens",
};

export type ClefDOnglet = typeof ONGLETS[number]["clef"];

export const ONGLET_PAR_DEFAUT: ClefDOnglet = "mon-jeu";

/** L'onglet que l'adresse demande.
 *
 *  LE FILTRE DU POKÉDEX PARTAGE LE MÊME DIÈSE (`#zone-05`, note
 *  389:1143). Un fragment inconnu n'est donc PAS une erreur : il veut
 *  dire « un autre mécanisme s'en occupe », et on rend l'onglet par
 *  défaut plutôt que de voler le fragment à qui de droit. */
export function ongletDeLAdresse(fragment: string): ClefDOnglet {
  const propre = fragment.replace(/^#/, "").trim().toLowerCase();
  const trouve = ONGLETS.find((o) => o.clef === propre);
  if (trouve !== undefined) return trouve.clef;
  //  UNE CLEF D'HIER MÈNE OÙ SON CONTENU EST ALLÉ, et pas au
  //  Dashboard : « #mon-histoire » envoyé il y a trois semaines doit
  //  encore ouvrir l'histoire de la personne.
  return ANCIENNES_CLEFS[propre] ?? ONGLET_PAR_DEFAUT;
}

/** Les six places de l'équipe, trous compris.
 *
 *  LES TROUS SONT DES VUES, PAS DES ABSENCES. La maquette dessine
 *  « Place libre » : si on rendait seulement les pokémon présents, la
 *  grille se refermerait sur quatre cases et on ne verrait plus qu'il
 *  reste de la place. */
export const PLACES_DEQUIPE = 6;

export interface PlaceDEquipe {
  place: number;
  pokemon: PokemonDuCarnet | null;
}

export function equipeAffichee(pokemon: PokemonDuCarnet[]): PlaceDEquipe[] {
  const dansLEquipe = pokemon.filter((p) => p.emplacement === "equipe");
  const places: PlaceDEquipe[] = [];
  for (let i = 1; i <= PLACES_DEQUIPE; i += 1) {
    //  `place` peut être nul en base ; ces pokémon-là comblent les
    //  cases restantes dans l'ordre où ils viennent, plutôt que de
    //  disparaître de l'écran.
    places.push({ place: i, pokemon: dansLEquipe.find((p) => p.place === i) ?? null });
  }
  const sansPlace = dansLEquipe.filter((p) => p.place === null);
  for (const p of sansPlace) {
    const libre = places.find((c) => c.pokemon === null);
    if (libre !== undefined) libre.pokemon = p;
  }
  return places;
}

export interface Arene {
  nom: string;
  slug: string;
  type: string;
  ville: string;
  genre: "arene" | "colosseum";
  /** Le niveau de l'équipe du champion, et l'adresse de son forum. */
  niveau?: number;
  forum?: string;
}

export interface CaseDeBadge {
  arene: string;
  slug: string | null;
  type: string | null;
  obtenuLe: string | null;
}

/** Les cases de badges, d'un genre : les sept arènes, ou les quatre
 *  colosseums.
 *
 *  SANS LA LISTE, ON NE DESSINE QUE LES BADGES OBTENUS. Une liste vide
 *  veut dire qu'on ne sait pas ce qui existe ; dessiner des cases « à
 *  gagner » sans savoir lesquelles serait écrire le jeu à la place de
 *  Callista. */
export function badgesAffiches(
  badges: Badge[],
  arenes: Arene[],
  genre: "arene" | "colosseum" = "arene",
): CaseDeBadge[] {
  const liste = arenes.filter((a) => a.genre === genre);
  if (liste.length === 0) {
    const connus = new Set(arenes.map((a) => a.nom));
    return badges
      .filter((b) => arenes.length === 0 || !connus.has(b.arene))
      .map((b) => ({ arene: b.arene, slug: null, type: null, obtenuLe: b.obtenuLe }));
  }
  return liste.map((a) => ({
    arene: a.nom,
    slug: a.slug,
    type: a.type,
    obtenuLe: badges.find((b) => b.arene === a.nom)?.obtenuLe ?? null,
  }));
}

/** « 3 / 11 » — le compteur de la Ligue.
 *
 *  LES COLOSSEUMS COMPTENT COMME LES ARÈNES (27 décembre 2026 : « la
 *  Ligue : les 11 »). Il a compté sept pendant deux mois, sur une
 *  maquette qui disait le contraire de la planche 36. */
export function compteDeBadges(badges: Badge[], arenes: Arene[]): string {
  const noms = new Set(arenes.map((a) => a.nom));
  const obtenus = arenes.length === 0
    ? badges.length
    : badges.filter((b) => noms.has(b.arene)).length;
  return arenes.length === 0 ? `${obtenus}` : `${obtenus} / ${arenes.length}`;
}

/** Les familles du sac, dans l'ordre de la maquette, avec le titre
 *  qu'elle leur donne.
 *
 *  LES TITRES NE SONT PAS DANS `objets.json` : ce fichier porte des
 *  descriptions en phrases (« Les balls de capture. Vendues partout. »),
 *  qui ne tiennent pas en tête de section. Les voici, et ils sont ici
 *  plutôt que dans les données parce qu'ils appartiennent à cet écran. */
export const FAMILLES_DU_SAC: { famille: string; titre: string }[] = [
  { famille: "ball", titre: "Pour attraper" },
  { famille: "soin", titre: "Pour soigner" },
  { famille: "statut", titre: "Contre les statuts" },
  { famille: "rappel", titre: "Pour ranimer" },
  { famille: "evolution", titre: "Les cailloux étranges" },
  { famille: "tenu", titre: "À faire tenir" },
  //  LES CT ONT LEUR POCHE, comme dans les jeux. Elles sont cent et
  //  elles ne se mélangent à rien : les ranger avec les soins ferait
  //  une section de cent vingt cases où l'on ne trouve plus la Potion.
  { famille: "ct", titre: "Les CT" },
  { famille: "fossile", titre: "Les fossiles" },
];

export interface ObjetDuCatalogue {
  id: number;
  slug: string;
  nom: string;
  famille: string;
  /** Facultatif : la maquette montre une phrase à droite de chaque
   *  objet, et `objets.json` ne la porte pas encore. Quand elle est
   *  absente, la ligne se dessine sans — pas avec un texte inventé. */
  aQuoiCaSert?: string;
  /** Facultatif : le chemin d'une image DU DÉPÔT, relatif à sa racine
   *  — « img/fossiles/racine/entier.png ».
   *
   *  ── POURQUOI UN SECOND CHEMIN À CÔTÉ DU SLUG (14 décembre) ──────
   *
   *  « Dans les objets, les fossiles et morceaux de fossile
   *  s'affichent mal. »
   *
   *  Presque tous les objets prennent leur vignette chez PokéAPI, par
   *  leur slug — c'est ce que `Sprites.adresseDObjet` sait faire. LES
   *  TRENTE FOSSILES NE LE PEUVENT PAS : la carte des vignettes ne les
   *  connaît pas (elle est bâtie sur `data/objets.json`, où ils ne
   *  sont pas), et les quatre de Galar n'ont pas d'image au commit
   *  épinglé. Ils ont en revanche les dessins de Callista dans le
   *  dépôt, depuis le 7 décembre.
   *
   *  QUAND IL EST LÀ, IL GAGNE sur le slug : un objet qui porte une
   *  image de chez nous n'a aucune raison d'aller en chercher une
   *  ailleurs. Quand il manque, rien ne change pour les autres. */
  image?: string;
}

export interface SectionDuSac {
  famille: string;
  titre: string;
  lignes: { objet: ObjetDuCatalogue; quantite: number }[];
}

/** Le sac rangé par famille.
 *
 *  UNE FAMILLE VIDE NE SORT PAS : une section « Les fossiles » sans
 *  fossile dit au joueur qu'il lui en manque, ce qui n'est pas le
 *  propos d'un inventaire.
 *
 *  UN OBJET HORS CATALOGUE NE SE PERD PAS. Il irait dans aucune
 *  famille et disparaîtrait de l'écran alors qu'il est dans le sac :
 *  il tombe dans une dernière section, sous son identifiant. */
export function sacRange(
  sac: LigneDeSac[],
  catalogue: ObjetDuCatalogue[],
): SectionDuSac[] {
  const parId = new Map(catalogue.map((o) => [o.id, o]));
  const sections: SectionDuSac[] = [];

  for (const { famille, titre } of FAMILLES_DU_SAC) {
    const lignes = sac
      .map((l) => ({ objet: parId.get(l.objetId), quantite: l.quantite }))
      .filter((l): l is { objet: ObjetDuCatalogue; quantite: number } =>
        l.objet !== undefined && l.objet.famille === famille
      )
      .sort((a, b) => a.objet.nom.localeCompare(b.objet.nom, "fr"));
    if (lignes.length > 0) sections.push({ famille, titre, lignes });
  }

  const inconnus = sac.filter((l) => !parId.has(l.objetId));
  if (inconnus.length > 0) {
    sections.push({
      famille: "inconnu",
      titre: "Pas encore au catalogue",
      lignes: inconnus.map((l) => ({
        objet: {
          id: l.objetId,
          slug: "",
          nom: `Objet n° ${l.objetId}`,
          famille: "inconnu",
        },
        quantite: l.quantite,
      })),
    });
  }
  return sections;
}

/** Une espèce du Pokédex de Rhode.
 *
 *  LA ZONE EST FACULTATIVE DEPUIS LE 6 NOVEMBRE. Soixante-seize
 *  espèces sont au Pokédex sans vivre dans aucune zone : les onze
 *  lignées fossiles, qui sortent du laboratoire, et les cinquante-cinq
 *  formes régionales, qui passent par une brèche interdimensionnelle.
 *  Elles n'ont ni zone, ni fourchette de niveaux, ni moment — et c'est
 *  `origine` qui dit par où on les obtient.
 *
 *  Écrire `zone: 0` ou `min: 0` aurait évité ce `| null` et menti sur
 *  la page : « Niveaux 0 à 0 ». */
export interface EspeceDeRhode {
  no: number;
  id: number;
  nom: string;
  types: string[];
  zone: number | null;
  min: number | null;
  max: number | null;
  quand: string | null;
  /** Absente pour les espèces sauvages : leur zone le dit déjà. */
  origine?: "fossile" | "evolution" | "breche";
  /** La clé du fossile qui la ressuscite, quand `origine` vaut « fossile ». */
  fossile?: string;
  /** L'espèce dont elle évolue, quand on ne l'obtient que comme ça. */
  de?: number;
  /** Pour une forme (Rattata d'Alola), l'espèce qu'elle décline : son
   *  numéro est le sien depuis le 29 décembre. */
  espece?: number;
}

/** Par où l'on obtient une espèce qu'aucune zone ne porte.
 *
 *  ON NE NOMME PAS LE FOSSILE. Le décor du carnet ne porte pas les
 *  onze objets, et lui ajouter un champ pour une seule phrase ferait
 *  une deuxième liste des mêmes fossiles — qui finirait par ne plus
 *  dire la même chose que `data/fossiles.json`. « Au laboratoire, par
 *  un fossile » est vrai, et l'annexe des fossiles dit lequel. */
export function ouLaTrouver(espece: EspeceDeRhode): string {
  if (espece.origine === "fossile") return "au laboratoire, par un fossile";
  if (espece.origine === "breche") return "par une brèche interdimensionnelle";
  if (espece.origine === "evolution") return "en la faisant évoluer";
  //  Pas d'origine et pas de zone : on ne sait pas, et on le dit.
  return "on ne sait pas encore";
}

export type EtatDEspece = "inconnu" | "croise" | "attrape";

/** L'état que dit UNE ligne de pokédex, ou `inconnu` s'il n'y en a pas.
 *
 *  TROIS ÉTATS, PAS QUATRE, et `attrape_le` l'emporte sur `croise_le` :
 *  on n'attrape pas sans croiser, et montrer les deux ferait une
 *  quatrième case que la note interdit.
 *
 *  LA RÈGLE EST ICI, ET NULLE PART AILLEURS. Elle servait au seul
 *  Pokédex du carnet ; depuis le 5 novembre l'annexe des zones la
 *  demande aussi — « affiche le numéro du pokémon + une icône si on
 *  l'a déjà vu ou si on l'a dans notre pokédex ». Deux pages qui
 *  décident séparément de la même chose finissent par en décider
 *  deux. */
export function etatDeLaLigne(
  l: { croiseLe: string | null; attrapeLe: string | null } | undefined,
): EtatDEspece {
  if (l === undefined || (l.croiseLe === null && l.attrapeLe === null)) return "inconnu";
  return l.attrapeLe !== null ? "attrape" : "croise";
}

/** Les états du joueur, rangés par identifiant d'espèce.
 *
 *  ON NE REND QUE CE QUE LA BASE A DIT. Les espèces absentes du relevé
 *  n'entrent pas dans la table : l'appelant trouvera `undefined`, qui
 *  veut dire « jamais rencontrée » — et une table de 933 entrées dont
 *  900 disent `inconnu` serait la même information en vingt fois plus
 *  gros.
 *
 *  LES LIGNES À ZÉRO SONT ÉCARTÉES AUSSI : une ligne qui existe avec
 *  ses deux dates vides est une ligne qui ne dit rien, et la laisser
 *  entrer ferait porter une marque « inconnu » à une carte. */
export function etatsParEspece(
  lignes: readonly LignePokedex[],
): ReadonlyMap<number, EtatDEspece> {
  const table = new Map<number, EtatDEspece>();
  for (const l of lignes) {
    const etat = etatDeLaLigne(l);
    if (etat === "inconnu") continue;
    //  UNE ESPÈCE DEUX FOIS DANS LE RELEVÉ : la plus avancée gagne.
    //  La base a une clé unique dessus, donc ça ne doit pas arriver —
    //  mais si ça arrive, perdre une capture serait le pire des deux
    //  résultats possibles.
    if (table.get(l.especeId) === "attrape") continue;
    table.set(l.especeId, etat);
  }
  return table;
}

export interface CaseDePokedex {
  espece: EspeceDeRhode;
  etat: EtatDEspece;
  fois: number;
  croiseLe: string | null;
  attrapeLe: string | null;
}

/** Les 933 cases, toutes, dans l'ordre régional.
 *
 *  TOUTES, ET DÈS LE CHARGEMENT : « les filtres cachent et montrent,
 *  ils ne rechargent rien » (note 389:1143). La grille entière est donc
 *  construite une fois, et filtrer n'est plus qu'une affaire de classe
 *  CSS.
 *
 *  TROIS ÉTATS, PAS QUATRE. `attrape_le` l'emporte sur `croise_le` :
 *  on n'attrape pas sans croiser, et afficher les deux ferait une
 *  quatrième case que la note interdit. */
export function pokedexAffiche(
  catalogue: EspeceDeRhode[],
  lignes: LignePokedex[],
): CaseDePokedex[] {
  const parEspece = new Map(lignes.map((l) => [l.especeId, l]));
  return catalogue.map((espece) => {
    const l = parEspece.get(espece.id);
    const etat = etatDeLaLigne(l);
    return {
      espece,
      etat,
      fois: l?.fois ?? 0,
      croiseLe: l?.croiseLe ?? null,
      attrapeLe: l?.attrapeLe ?? null,
    };
  });
}

export interface CompteDuPokedex {
  attrapees: number;
  croisees: number;
  enTout: number;
}

/** Les trois chiffres du bandeau.
 *
 *  `croisees` COMPTE AUSSI LES ATTRAPÉES. La maquette montre 31 / 64 /
 *  120 et dit « la barre pleine, ce sont les captures ; la barre pâle,
 *  ce que tu as seulement croisé » : la seconde barre part de zéro, pas
 *  de la fin de la première. Compter les croisées sans les attrapées
 *  donnerait une barre pâle plus courte que la pleine. */
export function compteDuPokedex(cases: CaseDePokedex[]): CompteDuPokedex {
  return {
    attrapees: cases.filter((c) => c.etat === "attrape").length,
    croisees: cases.filter((c) => c.etat !== "inconnu").length,
    enTout: cases.length,
  };
}

/** Combien de zones sont complètes : TOUTES leurs espèces attrapées.
 *
 *  « Compléter une zone, c'est avoir croisé toutes ses espèces, ou les
 *  avoir toutes attrapées ? : attrapé » — 23 décembre. Une espèce sans
 *  zone (fossile, œuf, starter) ne compte pour aucune. */
export function zonesCompletes(cases: readonly CaseDePokedex[]): number {
  const entieres = new Map<number, boolean>();
  for (const { espece, etat } of cases) {
    if (espece.zone === null) continue;
    entieres.set(
      espece.zone,
      (entieres.get(espece.zone) ?? true) && etat === "attrape",
    );
  }
  return [...entieres.values()].filter(Boolean).length;
}

/** Le nom qu'on affiche pour un Pokémon : son surnom s'il en a un,
 *  sinon le nom de son espèce. */
export function nomAffiche(
  p: { surnom: string | null; especeId: number },
  especes: ReadonlyMap<number, string>,
): string {
  const surnom = p.surnom?.trim() ?? "";
  if (surnom !== "") return surnom;
  return especes.get(p.especeId) ?? `N° ${p.especeId}`;
}

/** « 7 440 / 12 000 XP » — jamais la barre seule.
 *
 *  « Une barre sans chiffre n'est lisible ni au lecteur d'écran ni à
 *  l'œil qui compare deux jours » (note 371:719). Cette fonction existe
 *  pour qu'aucune jauge de la page ne puisse être dessinée sans son
 *  texte : la barre et le texte sortent du même appel. */
export function jauge(fait: number, total: number): { part: number; texte: string } {
  const sur = total <= 0 ? 0 : Math.max(0, Math.min(1, fait / total));
  return { part: sur, texte: `${chiffre(fait)} / ${chiffre(total)}` };
}

/** Les milliers séparés par une espace fine insécable, le séparateur
 *  français.
 *
 *  PAS `toLocaleString("fr-FR")`, ET ÇA A COÛTÉ UN TEST. Il rend tantôt
 *  une espace insécable, tantôt une fine selon la version d'ICU du
 *  moteur : le même code donne deux chaînes différentes entre le Deno
 *  du CI et le Chromium du harnais. Un séparateur écrit ici est le même
 *  partout, et il est mesurable. */
export function chiffre(n: number): string {
  const signe = n < 0 ? "-" : "";
  const entier = Math.abs(Math.trunc(n)).toString();
  let sortie = "";
  for (let i = 0; i < entier.length; i += 1) {
    if (i > 0 && (entier.length - i) % 3 === 0) sortie += " ";
    sortie += entier[i];
  }
  return signe + sortie;
}

/* ── Le remplissage des boîtes ─────────────────────────────────────── */
/*
    « Fait une quinzaine de boîtes aussi, on risque d'avoir beaucoup de
    pokémons + le taux de remplissage de chaque boîte » — 14 décembre.

    QUINZE ONGLETS QUI SE RESSEMBLENT TOUS NE DISENT RIEN. Avec trois
    boîtes, on ouvrait les trois. Avec quinze, personne ne va cliquer
    quinze fois pour trouver où il reste de la place : le compte doit se
    lire sur l'onglet.

    CE CALCUL EST PUR, et c'est ce qui permet de le mesurer sans
    navigateur : il ne lit ni le DOM, ni l'horloge, ni le réseau.
*/

/** Trente cases par boîte — « partout et depuis toujours », annexe 17.
 *
 *  LE MÊME CHIFFRE QUE `cases_par_boite()` EN SQL. Il vit à deux
 *  endroits parce que les deux couches en ont besoin sans se parler, et
 *  `garanties-boites.sql` vérifie que la base refuse bien la case 31 :
 *  si l'un des deux bouge sans l'autre, un contrôle tombe. */
export const CASES_PAR_BOITE = 30;

/** Le nombre de boîtes à dessiner, quoi que le carnet ait rendu.
 *
 *  SANS LA CLEF, TROIS. Un carnet lu avant la `0119` vient d'une base
 *  dont la contrainte s'arrêtait à trois boîtes et dont le gabarit en
 *  dessinait trois : c'est l'état exact d'avant, et c'est celui qu'il
 *  faut rendre. J'avais mis UNE par prudence — et une prudence qui
 *  change le comportement d'avant n'est pas de la prudence, c'est une
 *  régression. Trois harnais l'ont dit en cherchant leur onglet 2.
 *
 *  ET ON NE DÉPASSE PAS CE QUE LA BASE ACCEPTE. `joueur.boites` est
 *  borné à 32 par la `0005` ; dessiner au-delà ferait des onglets que
 *  `ranger()` refuserait avec BOITE_INCONNUE, c'est-à-dire un écran qui
 *  ment. */
export const AVANT_LA_0119 = 3;

export function combienDeBoites(dresseur: Dresseur | null): number {
  const dit = dresseur?.boites;
  if (typeof dit !== "number" || !Number.isFinite(dit)) return AVANT_LA_0119;
  return Math.max(1, Math.min(32, Math.floor(dit)));
}

export interface RemplissageDeBoite {
  /** Son numéro, à partir de 1. */
  numero: number;
  /** Combien de pokémon elle contient. */
  pris: number;
  /** Combien elle peut en contenir. */
  places: number;
  /** `true` quand il n'y reste pas une case. */
  pleine: boolean;
}

/** Le remplissage de chaque boîte, dans l'ordre.
 *
 *  ON COMPTE LES POKÉMON, PAS LES CASES OCCUPÉES. Un pokémon dont la
 *  `place` est nulle — ça arrive, la colonne est nullable depuis la
 *  `0001` et `ranger()` s'en sert pour échanger — est bien dans la
 *  boîte, et il faut qu'il compte : sinon un joueur lirait « 29 / 30 »
 *  sur une boîte qu'il ne peut plus remplir.
 *
 *  UNE BOÎTE HORS BORNES EST IGNORÉE. Si la base portait un `boite_no`
 *  au-delà de ce que le joueur a — ça ne devrait pas arriver, mais la
 *  contrainte va jusqu'à 32 et `joueur.boites` peut baisser —, on ne
 *  dessine pas un onglet pour elle. Le pokémon n'est pas perdu : il est
 *  dans la base, et le compte des autres boîtes reste juste. */
export function remplissageDesBoites(
  pokemon: readonly PokemonDuCarnet[],
  combien: number,
  places = CASES_PAR_BOITE,
): RemplissageDeBoite[] {
  const comptes = new Map<number, number>();
  for (const p of pokemon) {
    if (p.emplacement !== "boite") continue;
    comptes.set(p.boite, (comptes.get(p.boite) ?? 0) + 1);
  }
  const sortie: RemplissageDeBoite[] = [];
  for (let numero = 1; numero <= combien; numero += 1) {
    const pris = comptes.get(numero) ?? 0;
    sortie.push({ numero, pris, places, pleine: pris >= places });
  }
  return sortie;
}

/** La première boîte où il reste de la place, ou `null` si toutes sont
 *  pleines.
 *
 *  UTILE AU DÉPÔT : quand on lâche un pokémon sur un onglet plein, on
 *  ne le laisse pas tomber dans le vide — on dit où il reste de la
 *  place. */
export function premiereBoiteAvecDeLaPlace(
  remplissage: readonly RemplissageDeBoite[],
): number | null {
  return remplissage.find((b) => !b.pleine)?.numero ?? null;
}
