// ════════════════════════════════════════════════════════════════════
//  src/navigateur/repertoire.test.ts
//
//  CE QU'ON ÉPROUVE ICI : les écarts, et eux seuls. Qu'un menu listant
//  deux valeurs en liste bien deux n'apprend rien ; ce qui coûte, c'est
//  le filtre qui ment — un choix qui ne retient personne, un accent qui
//  fait rater une recherche, un menu qui propose une valeur qu'aucune
//  carte ne porte.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  bottinsDepuis,
  compte,
  faitsDuPersonnage,
  type Fiche,
  ficheDuPersonnage,
  filtrer,
  groupesDepuis,
  menusAProposer,
  nomDuGroupe,
  type PersonnageDuRepertoire,
  personnagesDepuis,
  profilDe,
  retenue,
  SANS_FILTRE,
  texteCherchable,
  trancheDAge,
  valeur,
  type VilleConnue,
  villesDepuis,
} from "./repertoire.ts";

function fiche(
  groupe: string,
  lieu: string,
  origine: string,
  cherche: string,
  statut = "Célibataire",
  metier = "",
  age = "",
): Fiche {
  return { groupe, lieu, origine, statut, metier, age, cherche };
}

const GENS: readonly Fiche[] = [
  fiche("Hardi", "Lumirandé", "Rhode", "Ana Vasquez Fleuriste douce Lumirandé Rhode"),
  fiche("Hardi", "Port-Varène", "Kanto", "Bo Ferrand Pêcheur bourru Port-Varène Kanto"),
  fiche("Doux", "Lumirandé", "Rhode", "Cy Nakamura Steven Yeun Lumirandé Rhode"),
];

// ── les menus ───────────────────────────────────────────────────────

Deno.test("les menus viennent des cartes, et pas d'une liste écrite", () => {
  const m = menusAProposer(GENS);
  //  Pas « statut » : les trois fiches d'essai sont célibataires, donc
  //  un seul choix, donc pas de menu — la règle d'en dessous.
  assertEquals(m.map((x) => x.colonne), ["groupe", "lieu", "origine"]);
  //  Rangés alphabétiquement, en français : « Doux » avant « Hardi ».
  assertEquals(m[0].choix, ["Doux", "Hardi"]);
  assertEquals(m[1].choix, ["Lumirandé", "Port-Varène"]);
  assertEquals(m[2].choix, ["Kanto", "Rhode"]);
});

Deno.test("le statut marital devient un menu dès qu'il y a deux réponses", () => {
  //  Ajouté le 12 novembre. C'est ce qu'on vient chercher dans un
  //  bottin, et ça ne prend que trois ou quatre valeurs — contrairement
  //  au métier, qui en prend autant qu'il y a de personnages.
  const meles = [
    fiche("Hardi", "Lumirandé", "Rhode", "Ana", "Célibataire"),
    fiche("Doux", "Lumirandé", "Rhode", "Bo", "Marié"),
    fiche("Doux", "Lumirandé", "Rhode", "Cy", "En couple"),
  ];
  const m = menusAProposer(meles);
  assertEquals(m.map((x) => x.colonne), ["groupe", "statut"]);
  assertEquals(m[1].choix, ["Célibataire", "En couple", "Marié"]);
  assertEquals(
    filtrer(meles, { recherche: "", menus: new Map([["statut", "Marié"]]) }),
    [false, true, false],
  );
});

Deno.test("une colonne où tout le monde répond pareil n'a pas de menu", () => {
  //  Un menu à un seul choix ne filtre rien : il ne s'affiche pas, et
  //  il reviendra le jour où quelqu'un déménagera.
  const memeLieu = [
    fiche("Hardi", "Lumirandé", "Rhode", "Ana"),
    fiche("Doux", "Lumirandé", "Rhode", "Bo"),
  ];
  assertEquals(menusAProposer(memeLieu).map((m) => m.colonne), ["groupe"]);
  assertEquals(menusAProposer([]).length, 0);
});

Deno.test("une valeur vide ne se retrouve pas dans un menu", () => {
  //  Un répertoire se remplit peu à peu : une carte sans lieu de vie
  //  ne doit pas poser un choix vide, qu'on cliquerait sans savoir ce
  //  qu'il retient.
  const incomplets = [
    fiche("Hardi", "", "Rhode", "Ana"),
    fiche("Doux", "Lumirandé", "Rhode", "Bo"),
    fiche("Doux", "Port-Varène", "Rhode", "Cy"),
  ];
  assertEquals(menusAProposer(incomplets)[1].choix, ["Lumirandé", "Port-Varène"]);
});

Deno.test("un menu ne propose que des valeurs qu'une carte porte vraiment", () => {
  //  Si `valeur` et les menus divergeaient, un choix du menu ne
  //  retiendrait personne : le défaut ne se verrait qu'au clic.
  for (const m of menusAProposer(GENS)) {
    for (const c of m.choix) {
      assertEquals(
        GENS.some((f) => valeur(f, m.colonne) === c),
        true,
        `${m.colonne} · ${c}`,
      );
    }
  }
});

// ── le filtrage ─────────────────────────────────────────────────────

Deno.test("sans filtre, tout le monde est là", () => {
  assertEquals(filtrer(GENS, SANS_FILTRE), [true, true, true]);
});

Deno.test("un menu choisi ne garde que sa valeur, et deux menus se cumulent", () => {
  assertEquals(
    filtrer(GENS, { recherche: "", menus: new Map([["groupe", "Hardi"]]) }),
    [true, true, false],
  );
  assertEquals(
    filtrer(GENS, {
      recherche: "",
      menus: new Map([["groupe", "Hardi"], ["lieu", "Lumirandé"]]),
    }),
    [true, false, false],
  );
});

Deno.test("une valeur vide dans un menu veut dire « tous »", () => {
  //  C'est l'option « Tous » du `select`, et elle doit rendre la page
  //  entière — pas la vider parce qu'aucune carte n'a un groupe vide.
  assertEquals(
    filtrer(GENS, { recherche: "", menus: new Map([["groupe", ""]]) }),
    [true, true, true],
  );
});

Deno.test("la recherche ignore les accents et la casse", () => {
  //  « lumirande » doit trouver « Lumirandé » : personne ne tape les
  //  accents dans un champ de recherche.
  assertEquals(
    filtrer(GENS, { ...SANS_FILTRE, recherche: "LUMIRANDE" }),
    [true, false, true],
  );
});

Deno.test("la recherche veut TOUS les mots, pas n'importe lequel", () => {
  //  « ana fleur » trouve la fleuriste qui s'appelle Ana, et pas tous
  //  les fleuristes ni toutes les Ana.
  assertEquals(
    filtrer(GENS, { ...SANS_FILTRE, recherche: "ana fleur" }),
    [true, false, false],
  );
  assertEquals(
    filtrer(GENS, { ...SANS_FILTRE, recherche: "ana pecheur" }),
    [false, false, false],
  );
});

Deno.test("la recherche trouve aussi par faceclaim", () => {
  //  C'est ce que le bottin ne dit pas, et c'est une question qu'on
  //  pose souvent : qui joue avec cet avatar ?
  assertEquals(
    filtrer(GENS, { ...SANS_FILTRE, recherche: "yeun" }),
    [false, false, true],
  );
});

Deno.test("des espaces seuls ne filtrent rien", () => {
  //  Un champ vidé à coups de barre d'espace laissait une recherche
  //  d'un mot vide, que `includes` trouve partout — vrai ici, mais
  //  faux le jour où on comparerait autrement.
  assertEquals(retenue(GENS[0], { ...SANS_FILTRE, recherche: "   " }), true);
});

// ── le compte ───────────────────────────────────────────────────────

Deno.test("le compte se lit, singulier compris", () => {
  assertEquals(compte(12, 12), "12 personnages");
  assertEquals(compte(1, 12), "1 personnage sur 12");
  assertEquals(compte(3, 12), "3 personnages sur 12");
  //  Filtrer et ne rien voir doit se distinguer d'une page qui n'a
  //  pas compris la demande.
  assertEquals(compte(0, 12), "Aucun personnage ne correspond");
});

// ── le répertoire vivant, 1er décembre ──────────────────────────────

const JAKE: PersonnageDuRepertoire = {
  forumUserId: 4,
  nom: "Jake Dalziel",
  groupe: "hardi",
  avatar: "https://exemple.test/jake.jpg",
  faceclaim: "Boyd Holbrook",
  metier: "ranger",
  statut: "célibataire",
  lieuDeVie: "Samaragd",
  origine: "Rhode",
  naissance: "12 mars 1986 (40 ans)",
  lieuDuMetier: "Le Club Krabby",
  villeDuMetier: "Port-Amarée",
  pseudoDeLaJoueuse: "teenspirit",
};

const BRUT_JAKE = {
  forumUserId: 4,
  nom: "Jake Dalziel",
  groupe: "hardi",
  avatar: "https://exemple.test/jake.jpg",
  faceclaim: "Boyd Holbrook",
  metier: "ranger",
  statut: "célibataire",
  lieuDeVie: "Samaragd",
  origine: "Rhode",
  naissance: "12 mars 1986 (40 ans)",
  lieuDuMetier: "Le Club Krabby",
  villeDuMetier: "Port-Amarée",
  pseudoDeLaJoueuse: "teenspirit",
};

Deno.test("LA RÉPONSE DE repertoire() SE LIT, ET SE MÉFIE DE SA FORME", () => {
  assertEquals(personnagesDepuis([BRUT_JAKE]), [JAKE]);
  //  LES CHAMPS ABSENTS DEVIENNENT DES CHAÎNES VIDES, pas `undefined` :
  //  « tous les autres peuvent manquer, et la carte tient quand même ».
  assertEquals(personnagesDepuis([{ forumUserId: 5, nom: "Erin" }]), [{
    forumUserId: 5,
    nom: "Erin",
    groupe: "",
    avatar: "",
    faceclaim: "",
    metier: "",
    statut: "",
    lieuDeVie: "",
    origine: "",
    naissance: "",
    lieuDuMetier: "",
    villeDuMetier: "",
    pseudoDeLaJoueuse: "",
  }]);
});

Deno.test("UN PERSONNAGE SANS NOM NE S'AFFICHE PAS", () => {
  //  « Il n'y a rien à montrer » — `data/repertoire.json`. La 0083
  //  l'écarte déjà en SQL ; on ne s'en remet pas à elle, parce que
  //  c'est la seule absence qui donnerait une carte vide au milieu de
  //  la grille.
  assertEquals(
    personnagesDepuis([{ nom: "" }, { nom: "   " }, {}, { nom: 42 }, null, "x"]),
    [],
  );
});

Deno.test("UNE RÉPONSE QUI N'EST PAS UNE LISTE NE CASSE RIEN", () => {
  //  Il n'y a plus de cartes collées derrière pour amortir : une page
  //  qui planterait ici perdrait TOUT le répertoire.
  for (const faux of [null, undefined, "", 0, {}, { personnages: [] }]) {
    assertEquals(personnagesDepuis(faux), [], JSON.stringify(faux));
  }
});

Deno.test("LE TEXTE CHERCHABLE EST SANS ACCENT, et porte les six champs", () => {
  //  « Lumirande » doit trouver « Lumirandé » : personne ne tape les
  //  accents dans un champ de recherche.
  const t = texteCherchable(JAKE);
  assertEquals(t, t.toLowerCase());
  for (const mot of ["jake", "ranger", "boyd", "samaragd", "rhode", "celibataire"]) {
    assertEquals(t.includes(mot), true, `« ${mot} » manque dans « ${t} »`);
  }
  //  ET L'ACCENT EST BIEN TOMBÉ : « célibataire » s'y cherche sans.
  assertEquals(t.includes("célibataire"), false, t);
});

//  LES SIX GROUPES, comme `data/groupes.json` les porte : une CLÉ, et
//  un NOM. Le menu affiche le nom ; la classe de la pastille prend la
//  clé.
const GROUPES = new Map([
  ["hardi", "Hardi"],
  ["serieux", "Sérieux"],
  ["malin", "Malin"],
  ["doux", "Doux"],
  ["brave", "Brave"],
  ["jovial", "Jovial"],
]);

Deno.test("LE MENU AFFICHE LE NOM DU GROUPE, PAS SA CLÉ", () => {
  //  Ma première version mettait la clé des deux côtés : le menu
  //  « Groupe » listait « serieux », sans accent et sans majuscule, et
  //  la pastille prenait la classe `wm-groupe--Sérieux`, donc aucune
  //  couleur. Attrapé par `outils/repertoire.mjs`, qui compare les deux
  //  cartes.
  assertEquals(nomDuGroupe("serieux", GROUPES), "Sérieux");
  //  LA CLÉ EST NETTOYÉE : la base peut porter « Hardi » ou « hardi ».
  assertEquals(nomDuGroupe("  HARDI ", GROUPES), "Hardi");
  //  UNE CLÉ INCONNUE NE DONNE PAS DE PASTILLE, et la carte reste
  //  affichée — la règle du générateur. `valider_le_personnage` refuse
  //  déjà tout groupe hors des six, mais une ligne écrite avant cette
  //  règle peut encore être en base.
  assertEquals(nomDuGroupe("fantaisiste", GROUPES), "");
  assertEquals(nomDuGroupe("", GROUPES), "");
});

Deno.test("LES SIX GROUPES SE LISENT, ET SE MÉFIENT DE LEUR FORME", () => {
  assertEquals(groupesDepuis({ groupes: [{ cle: "doux", nom: "Doux" }] }).get("doux"), "Doux");
  //  Un fichier illisible rend une table vide : pas de pastille, et la
  //  colonne « Groupe » reste hors des menus. Pas de carte perdue.
  for (
    const faux of [null, "", 42, {}, { groupes: "x" }, { groupes: [null, {}, { cle: "a" }] }]
  ) {
    assertEquals(groupesDepuis(faux).size, 0, JSON.stringify(faux));
  }
});

Deno.test("LES QUATRE CLÉS DU FILTRE SONT DANS LE BON SENS", () => {
  //  `lieu` EST LE LIEU DE VIE, pas l'origine. Les inverser aurait
  //  donné deux menus qui marchent et deux qui filtrent de travers, ce
  //  qui ne se voit qu'en essayant.
  const f = ficheDuPersonnage(JAKE, GROUPES);
  assertEquals(f.groupe, "Hardi");
  assertEquals(f.lieu, "Samaragd");
  assertEquals(f.origine, "Rhode");
  assertEquals(f.statut, "célibataire");
  //  ET ELLE SE FILTRE VRAIMENT, par la fonction qui filtre déjà les
  //  cartes collées : c'est tout l'objet de passer par `Fiche`.
  const surLeLieu = (v: string) => ({ ...SANS_FILTRE, menus: new Map([["lieu", v]] as const) });
  assertEquals(retenue(f, surLeLieu("Samaragd")), true);
  //  « Rhode » EST SON ORIGINE, PAS SON LIEU DE VIE : le menu du lieu
  //  ne doit donc pas la retenir. C'est précisément ce que deux clés
  //  inversées auraient laissé passer.
  assertEquals(retenue(f, surLeLieu("Rhode")), false);
  assertEquals(retenue(f, { ...SANS_FILTRE, recherche: "lumirande" }), false);
  assertEquals(retenue(f, { ...SANS_FILTRE, recherche: "boyd" }), true);
});

Deno.test("LE NOM MÈNE AU COMPTE, et reste un titre sans numéro", () => {
  assertEquals(profilDe(JAKE), "/u4");
  //  « Un lien qui ne mène nulle part est pire que pas de lien » —
  //  13 novembre.
  assertEquals(profilDe({ ...JAKE, forumUserId: 0 }), "");
});

Deno.test("LES FAITS DE LA CARTE, DANS L'ORDRE, ET SANS LES VIDES", () => {
  assertEquals(faitsDuPersonnage(JAKE).map((f) => f.mot), [
    "Métier",
    "Âge",
    "Statut",
    "Vit à",
    "De",
  ]);
  //  `naissance` PREND LA PLACE DE `age` : la base porte le texte
  //  entier, et l'étiquette reste « Âge » parce que c'est ce qu'on
  //  vient y lire.
  assertEquals(
    faitsDuPersonnage(JAKE).find((f) => f.mot === "Âge")?.valeur,
    "12 mars 1986 (40 ans)",
  );
  //  UN RÉPERTOIRE QU'ON REMPLIT PEU À PEU : une carte presque vide
  //  tient, et n'affiche pas cinq étiquettes sans valeur.
  assertEquals(
    faitsDuPersonnage({ ...JAKE, metier: "", naissance: "", statut: "", origine: "" })
      .map((f) => f.mot),
    ["Vit à"],
  );
});

// ── LES BOTTINS, DÉDUITS DE LA MÊME LISTE QUE LES CARTES ────────────

const VILLES: VilleConnue[] = [
  {
    nom: "Port-Amarée",
    lieux: [
      { nom: "Le Club Krabby", genre: "Bar" },
      { nom: "Le Phare", genre: "grand phare touristique" },
    ],
  },
  { nom: "Samaragd", lieux: [{ nom: "Le Pain Doré", genre: "boulangerie-pâtisserie" }] },
];

const TROIS: PersonnageDuRepertoire[] = [
  {
    ...JAKE,
    metier: "barman",
    lieuDuMetier: "Le Club Krabby",
    pseudoDeLaJoueuse: "teenspirit",
  },
  {
    ...JAKE,
    forumUserId: 5,
    nom: "Erin Kavanagh",
    faceclaim: "Elizabeth Olsen",
    metier: "libraire",
    lieuDeVie: "Lumirandé",
    lieuDuMetier: "Le Pain Doré",
    villeDuMetier: "Samaragd",
    pseudoDeLaJoueuse: "Plumyts",
  },
  //  UN SEUL MOT : pas de nom de famille, et pas de faceclaim non plus.
  {
    ...JAKE,
    forumUserId: 1,
    nom: "Arceus",
    faceclaim: "",
    metier: "",
    lieuDeVie: "",
    lieuDuMetier: "",
    villeDuMetier: "",
    pseudoDeLaJoueuse: "",
  },
];

Deno.test("LES BOTTINS VIENNENT DES MÊMES PERSONNAGES QUE LES CARTES", () => {
  const b = bottinsDepuis(TROIS, VILLES);
  //  LE PREMIER MOT EST LE PRÉNOM, et tout le monde en a un.
  assertEquals(b.prenoms.map((l) => l.quoi), ["Arceus", "Erin", "Jake"]);
  assertEquals(b.prenoms.map((l) => l.qui), ["Arceus", "Erin Kavanagh", "Jake Dalziel"]);
  //  UN PERSONNAGE QUI N'A QU'UN MOT N'INVENTE PAS DE NOM DE FAMILLE.
  assertEquals(b.noms.map((l) => l.quoi), ["Dalziel", "Kavanagh"]);
  //  SANS FACECLAIM, PAS DE LIGNE : un bottin des avatars pris ne
  //  compte pas les avatars libres.
  assertEquals(b.faceclaims.map((l) => l.quoi), ["Boyd Holbrook", "Elizabeth Olsen"]);
});

Deno.test("LE BOTTIN DES MÉTIERS MONTRE AUSSI LES PLACES LIBRES", () => {
  const b = bottinsDepuis(TROIS, VILLES);
  //  LES VILLES DANS L'ORDRE DU FICHIER, qui est celui des sujets du
  //  forum — et pas un ordre alphabétique inventé ici.
  assertEquals(b.villes.map((v) => v.nom), ["Port-Amarée", "Samaragd"]);
  //  LES TROIS LIEUX SONT LÀ, Y COMPRIS CELUI OÙ PERSONNE NE
  //  TRAVAILLE : c'est la place libre qu'on vient chercher.
  assertEquals(b.villes[0].lieux.map((l) => l.nom), ["Le Club Krabby", "Le Phare"]);
  assertEquals(b.villes[0].lieux[0].lignes, [{ quoi: "barman", qui: "Jake Dalziel" }]);
  assertEquals(b.villes[0].lieux[1].lignes, []);
  assertEquals(b.villes[1].lieux[0].lignes, [{ quoi: "libraire", qui: "Erin Kavanagh" }]);
  //  LE GENRE DU LIEU SUIT, parce que « Le Phare » seul ne dit pas ce
  //  qu'on y ferait.
  assertEquals(b.villes[0].lieux[1].genre, "grand phare touristique");
});

Deno.test("UN LIEU DE MÉTIER HORS DES SUJETS NE DISPARAÎT PAS", () => {
  //  Une fiche validée avant la 0101, ou une boutique ouverte dans un
  //  sujet qu'on n'a pas relevé : la faire disparaître serait pire que
  //  la montrer. Elle se range à part, et ce bloc dit de lui-même
  //  qu'il y a à corriger.
  const b = bottinsDepuis(
    [{ ...JAKE, metier: "garde", lieuDuMetier: "La Vieille Tour", villeDuMetier: "Pyrite" }],
    VILLES,
  );
  assertEquals(b.villes.at(-1)?.nom, "Hors des sujets de ville");
  //  LE COUPLE SE LIT DANS LE NOM, pour qu'on sache quoi corriger.
  assertEquals(b.villes.at(-1)?.lieux[0].nom, "Pyrite — La Vieille Tour");
  assertEquals(b.villes.at(-1)?.lieux[0].lignes, [{ quoi: "garde", qui: "Jake Dalziel" }]);
  //  ET IL N'APPARAÎT PAS QUAND TOUT TOMBE JUSTE.
  assertEquals(
    bottinsDepuis(TROIS, VILLES).villes.map((v) => v.nom),
    ["Port-Amarée", "Samaragd"],
  );
});

Deno.test("SANS data/lieux.json, LE BOTTIN DES MÉTIERS N'EXISTE PAS", () => {
  //  Et les quatre autres tiennent : une panne de fichier ne doit pas
  //  emporter la colonne entière.
  const b = bottinsDepuis(TROIS);
  assertEquals(b.villes.map((v) => v.nom), ["Hors des sujets de ville"]);
  assertEquals(b.prenoms.length, 3);
});

Deno.test("LE BOTTIN DES MULTI-COMPTES NE PUBLIE QUE CE QUI EST DÉCLARÉ", () => {
  const liste: PersonnageDuRepertoire[] = [
    { ...JAKE, nom: "Erin Kavanagh", pseudoDeLaJoueuse: "Plumyts" },
    { ...JAKE, nom: "Ozias Abernathy", pseudoDeLaJoueuse: "Plumyts" },
    //  UNE JOUEUSE À UN SEUL PERSONNAGE N'EST PAS UN MULTI-COMPTE.
    { ...JAKE, nom: "Jake Dalziel", pseudoDeLaJoueuse: "teenspirit" },
    //  ET SANS PSEUDO DÉCLARÉ, ON N'EST NULLE PART : c'est le silence
    //  qu'on a demandé, pas un trou.
    { ...JAKE, nom: "Winnifred Sainclair", pseudoDeLaJoueuse: "" },
  ];
  const b = bottinsDepuis(liste, VILLES);
  assertEquals(b.multicomptes.length, 1);
  assertEquals(b.multicomptes[0].joueuse, "Plumyts");
  assertEquals(b.multicomptes[0].personnages, ["Erin Kavanagh", "Ozias Abernathy"]);
});

Deno.test("LES BOTTINS SE RANGENT SANS TENIR COMPTE DES ACCENTS", () => {
  const b = bottinsDepuis([
    { ...JAKE, nom: "Zoé Abernathy", faceclaim: "Zoe Saldana" },
    { ...JAKE, nom: "Élia Barrow", faceclaim: "Émilie Dequenne" },
    { ...JAKE, nom: "Adam Crane", faceclaim: "Adam Driver" },
  ], VILLES);
  //  « Élia » SE RANGE ENTRE « Adam » ET « Zoé », et pas après eux :
  //  un tri brut sur les codes met les majuscules accentuées en
  //  dernier, et un bottin où É vient après Z ne se parcourt pas.
  assertEquals(b.prenoms.map((l) => l.quoi), ["Adam", "Élia", "Zoé"]);
  assertEquals(b.faceclaims.map((l) => l.quoi), [
    "Adam Driver",
    "Émilie Dequenne",
    "Zoe Saldana",
  ]);
});

Deno.test("UN RÉPERTOIRE VIDE NE DONNE QUE DES PLACES LIBRES, PAS UNE PANNE", () => {
  const b = bottinsDepuis([], VILLES);
  assertEquals(b.prenoms, []);
  assertEquals(b.noms, []);
  assertEquals(b.faceclaims, []);
  assertEquals(b.multicomptes, []);
  //  LES TROIS LIEUX RESTENT, tous libres : c'est exactement ce que
  //  dit un forum où personne n'a encore de métier.
  assertEquals(b.villes.flatMap((v) => v.lieux).length, 3);
  assertEquals(b.villes.flatMap((v) => v.lieux).every((l) => l.lignes.length === 0), true);
});

Deno.test("LES LIEUX SE LISENT, ET UNE FORME ABÎMÉE NE PLANTE PAS", () => {
  assertEquals(villesDepuis({ villes: VILLES }).length, 2);
  assertEquals(villesDepuis(null), []);
  assertEquals(villesDepuis({ villes: "pas une liste" }), []);
  //  UNE VILLE SANS NOM N'EST PAS UNE VILLE, et un lieu sans nom non
  //  plus : on les écarte au lieu d'afficher des cases vides.
  assertEquals(
    villesDepuis({ villes: [{ nom: "", lieux: [] }, { nom: "Pyrite", lieux: [{ nom: "" }] }] }),
    [{ nom: "Pyrite", lieux: [] }],
  );
});

Deno.test("la tranche d'âge lit l'âge, pas le jour de la date", () => {
  //  LE DÉFAUT DU 3 DÉCEMBRE, pris sur la fiche d'Erin : le premier
  //  nombre à deux chiffres de « 13 novembre 1988 (38 ans) » est le
  //  JOUR, et il la rangeait chez les mineurs.
  assertEquals(trancheDAge("13 novembre 1988 (38 ans)"), "35 à 49 ans");
  assertEquals(trancheDAge("12 mars 1986 (40 ans)"), "35 à 49 ans");
  //  LA FORME DEMANDÉE DEPUIS LE 3 DÉCEMBRE.
  assertEquals(trancheDAge("22 ans"), "18 à 24 ans");
  assertEquals(trancheDAge("22"), "18 à 24 ans");
  assertEquals(trancheDAge("7 ans"), "Moins de 18 ans");
  assertEquals(trancheDAge("51 ans"), "50 ans et plus");
  //  UN CHAMP VIDE OU SANS CHIFFRE NE RANGE RIEN : mieux vaut taire
  //  la tranche que l'inventer.
  assertEquals(trancheDAge(""), "");
  assertEquals(trancheDAge("âge inconnu"), "");
});
