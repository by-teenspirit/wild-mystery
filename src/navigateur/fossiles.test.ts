// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fossiles.test.ts
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  adresseDesDemandes,
  cequOnADeLaCase,
  compteDeLaCase,
  type Demande,
  DEMANDES_MAX,
  especeDeLaPaire,
  lireLesDemandes,
  lireLesFossiles,
  marqueurDeFossile,
  messageDesDemandes,
  pairesDesFossiles,
  plancheDesFossiles,
  texteDuCompte,
} from "./fossiles.ts";

//  LE DÉCOR PREND SES NUMÉROS DANS LE VRAI `data/fossiles.json` : le
//  Vieil Ambre est 991005, son morceau 991105, et il rend Ptéra. Un
//  décor aux numéros inventés passerait contre un fichier qui dit
//  autre chose — c'est la leçon du harnais du répertoire.
const BRUT = {
  morceauxParFossile: 3,
  fossiles: [
    {
      clef: "racine",
      id: 991001,
      slug: "root-fossil",
      objet: "Fossile Racine",
      morceauId: 991101,
      especeId: 345,
      espece: "Lilia",
    },
    {
      clef: "ambre",
      id: 991005,
      slug: "old-amber",
      objet: "Vieil Ambre",
      morceauId: 991105,
      especeId: 142,
      espece: "Ptéra",
    },
  ],
};

const LUS = lireLesFossiles(BRUT);

Deno.test("LE FICHIER SE LIT, ET UNE FORME ABÎMÉE NE PLANTE PAS", () => {
  assertEquals(LUS.fossiles.length, 2);
  assertEquals(LUS.morceauxParFossile, 3);
  assertEquals(lireLesFossiles(null).fossiles, []);
  //  TROIS PAR DÉFAUT, même quand le fichier ne le dit pas : c'est la
  //  règle du sujet depuis toujours, pas une valeur à deviner.
  assertEquals(lireLesFossiles({ fossiles: [] }).morceauxParFossile, 3);
  //  UNE ENTRÉE SANS OBJET OU SANS MORCEAU N'EST PAS UN FOSSILE.
  assertEquals(
    lireLesFossiles({ fossiles: [{ id: 1, objet: "X" }, { id: 0, morceauId: 2, objet: "Y" }] })
      .fossiles,
    [],
  );
});

Deno.test("LA PLANCHE MONTRE LES ONZE, QU'ON LES AIT OU NON", () => {
  //  « afficher tous les fossiles » : la planche sert d'abord à savoir
  //  ce qui EXISTE et ce qu'on cherche.
  const vide = plancheDesFossiles(LUS, []);
  assertEquals(vide.length, 2);
  assertEquals(vide.map((c) => texteDuCompte(compteDeLaCase(c))), ["0/3", "0/3"]);
  assertEquals(vide.map((c) => cequOnADeLaCase(c)), ["rien", "rien"]);
  assertEquals(vide.map((c) => c.avecQuoi), [null, null]);
});

Deno.test("UNE FRACTION POUR LES MORCEAUX, UN « × » POUR LES ENTIERS", () => {
  //  ── LE DÉFAUT QUE CES DEUX LIGNES MESURENT ────────────────────
  //
  //  « C'est pas clair entre le nombre de morceaux que j'ai et le
  //  nombre de fossiles complets que j'ai. » — 16 décembre. Les deux
  //  rendaient « ×2 » : le même signe pour deux morceaux sur trois et
  //  pour deux fossiles entiers.
  const p = plancheDesFossiles(LUS, [
    { objetId: 991105, quantite: 2 },
    { objetId: 991001, quantite: 1 },
  ]);
  //  DEUX MORCEAUX D'AMBRE : la fraction dit le compte ET le but.
  assertEquals(texteDuCompte(compteDeLaCase(p[1])), "2/3");
  assertEquals(cequOnADeLaCase(p[1]), "morceaux");
  assertEquals(p[1].avecQuoi, null);
  //  UN FOSSILE RACINE ENTIER : « ×1 », et réveillable tout de suite.
  assertEquals(texteDuCompte(compteDeLaCase(p[0])), "×1");
  assertEquals(cequOnADeLaCase(p[0]), "entier");
  assertEquals(p[0].avecQuoi, "entier");
});

Deno.test("LES DEUX ENSEMBLE S'ÉCRIVENT ENSEMBLE", () => {
  //  ── LE CAS QUI ÉTAIT MUET ─────────────────────────────────────
  //
  //  L'ancien compte rendait les entiers DÈS QU'IL Y EN AVAIT. Un
  //  joueur avec un fossile entier et deux morceaux voyait « ×1 » et
  //  rien d'autre : ses deux morceaux disparaissaient du tableau de
  //  bord, alors qu'ils sont à un morceau d'un second fossile.
  const p = plancheDesFossiles(LUS, [
    { objetId: 991005, quantite: 1 },
    { objetId: 991105, quantite: 2 },
  ]);
  const n = compteDeLaCase(p[1]);
  assertEquals(n.entiers, 1);
  assertEquals(n.morceaux, { a: 2, requis: 3 });
  assertEquals(texteDuCompte(n), "2/3 + ×1");
});

Deno.test("UN ENTIER SANS MORCEAU N'AFFICHE PAS DE FRACTION", () => {
  //  « 0/3 » à côté de « ×2 » ferait croire à un manque alors qu'il
  //  n'y a rien à compléter : on a le fossile.
  const p = plancheDesFossiles(LUS, [{ objetId: 991001, quantite: 2 }]);
  const n = compteDeLaCase(p[0]);
  assertEquals(n.morceaux, null);
  assertEquals(texteDuCompte(n), "×2");
});

Deno.test("TROIS MORCEAUX SUFFISENT, ET L'ENTIER PASSE AVANT", () => {
  assertEquals(
    plancheDesFossiles(LUS, [{ objetId: 991105, quantite: 3 }])[1].avecQuoi,
    "morceaux",
  );
  //  LES DEUX EN MAIN : on consomme l'entier, pas trois morceaux. Le
  //  sujet le dit — « si vous possédez un fossile, il ne vous faudra
  //  qu'un seul morceau ».
  const deux = plancheDesFossiles(LUS, [
    { objetId: 991005, quantite: 1 },
    { objetId: 991105, quantite: 3 },
  ]);
  assertEquals(deux[1].avecQuoi, "entier");
  //  ET LE COMPTE MONTRE LES DEUX : l'entier qu'on possède, ET les
  //  trois morceaux qui en feraient un second. Afficher « ×1 » seul
  //  effaçait trois morceaux du tableau de bord.
  assertEquals(texteDuCompte(compteDeLaCase(deux[1])), "3/3 + ×1");
});

Deno.test("UNE LIGNE DE SAC À ZÉRO OU ABÎMÉE NE COMPTE PAS", () => {
  const p = plancheDesFossiles(LUS, [
    { objetId: 991105, quantite: 0 },
    { objetId: 991105, quantite: -4 },
  ]);
  assertEquals(texteDuCompte(compteDeLaCase(p[1])), "0/3");
});

//  ── UN PANIER, 9 DÉCEMBRE 2026 ────────────────────────────────────
//
//  « Fossile : comment on en ramène plusieurs à la vie en même
//  temps ? » On ne pouvait pas : un clic, un fossile, un message.
//  Les fonctions ci-dessous prennent toutes une LISTE, et une liste
//  d'un seul élément écrit exactement la phrase d'hier.

const une = (
  f: typeof LUS.fossiles[number],
  avecQuoi: "entier" | "morceaux",
  espece?: string,
): Demande => ({ fossile: f, avecQuoi, seconde: null, espece: espece ?? f.espece });

Deno.test("LE FRAGMENT SE RELIT, ET IL SE MÉFIE", () => {
  const a = adresseDesDemandes([{ clef: "ambre", avecQuoi: "morceaux" }]);
  const lu = lireLesDemandes(a.slice(a.indexOf("#")), LUS);
  assertEquals(lu?.length, 1);
  assertEquals(lu?.[0].fossile.objet, "Vieil Ambre");
  assertEquals(lu?.[0].avecQuoi, "morceaux");
  //  UNE CLEF INCONNUE NE DONNE RIEN : n'importe qui peut fabriquer un
  //  fragment et l'envoyer à quelqu'un d'autre.
  assertEquals(lireLesDemandes('#wm-fossile={"f":"licorne","q":"entier"}', LUS), null);
  assertEquals(lireLesDemandes('#wm-fossile={"f":"ambre","q":"magie"}', LUS), null);
  assertEquals(lireLesDemandes("#wm-fossile=pas-du-json", LUS), null);
  assertEquals(lireLesDemandes("#autre-chose", LUS), null);
});

//  ── UNE PHRASE, ET UN MARQUEUR, 8 DÉCEMBRE 2026 ───────────────────
//
//  « ça génère une réponse avec un joli code : Je souhaite ramener
//  "tel" pokémon à la vie avec : soit mes 3 morceaux de fossile "X",
//  soit mon fossile "X". Et on met un marqueur sur le message, le
//  maître du jeu passe derrière ? »
//
//  CE QU'IL Y AVAIT : les trois lignes du formulaire de t99, que le
//  bouton remplissait à la place du joueur. Il n'y a plus de
//  formulaire à remplir — il y a une demande à faire.

Deno.test("LE MESSAGE EST UNE PHRASE, ET IL DIT L'ESPÈCE", () => {
  const m = messageDesDemandes([une(LUS.fossiles[1], "morceaux")], 3);
  //  L'ESPÈCE EST CE QUE LE JOUEUR VEUT et ce que le staff vérifie :
  //  « Je souhaite ramener tel pokémon à la vie ».
  assertEquals(
    m.split("\n")[0],
    "Je souhaite ramener Ptéra à la vie avec mes 3 Morceaux de Vieil Ambre.",
  );
  //  PLUS RIEN DU VIEUX FORMULAIRE.
  assertEquals(m.includes("Lien vers la carte dresseur"), false);
  assertEquals(m.includes("Nombre de morceaux de fossile"), false);
  assertEquals(m.includes("Ce que je sors de mon sac"), false);
});

Deno.test("AVEC UN FOSSILE ENTIER, LA PHRASE CHANGE DE MAIN", () => {
  const m = messageDesDemandes([une(LUS.fossiles[1], "entier")], 3);
  assertEquals(
    m.split("\n")[0],
    "Je souhaite ramener Ptéra à la vie avec mon Vieil Ambre.",
  );
});

Deno.test("UN SEUL MORCEAU NE PREND PAS DE S", () => {
  //  Un joueur qui lit « mes 1 morceaux » voit tout de suite que
  //  personne n'a relu. Le jeu n'en demande que trois aujourd'hui,
  //  mais `morceauxParFossile` est un réglage.
  const m = messageDesDemandes([une(LUS.fossiles[1], "morceaux")], 1);
  assertEquals(m.includes("mes 1 Morceau de Vieil Ambre"), true);
  assertEquals(m.includes("Morceaux"), false);
});

Deno.test("LE MARQUEUR PORTE LA CLEF ET CE QU'ON SORT DU SAC", () => {
  //  ET RIEN DE PLUS : l'espèce et le nombre de morceaux vivent dans
  //  `data/fossiles.json`, et les écrire ici aurait été une deuxième
  //  vérité à tenir d'accord.
  assertEquals(
    marqueurDeFossile(LUS.fossiles[1], "morceaux"),
    "[[WM-FOSSILE:ambre:morceaux]]",
  );
  assertEquals(
    marqueurDeFossile(LUS.fossiles[1], "entier"),
    "[[WM-FOSSILE:ambre:entier]]",
  );
});

Deno.test("LE MARQUEUR EST DANS LE MESSAGE, SUR SA PROPRE LIGNE", () => {
  //  SUR SA PROPRE LIGNE parce que `marqueurs.ts` le masque : collé à
  //  la phrase, il laisserait un trou au milieu du texte.
  const m = messageDesDemandes([une(LUS.fossiles[1], "morceaux")], 3);
  assertEquals(m.split("\n").at(-1), "[[WM-FOSSILE:ambre:morceaux]]");
});

// ── CEUX QUI VONT PAR DEUX, 7 DÉCEMBRE 2026 ─────────────────────────
//
//  « Certains fonctionnent à 2 pour faire arriver un pokémon
//  différent. » Les numéros sont ceux du vrai `data/fossiles.json` :
//  Oiseau 991012, Dragon 991014, et Galvagon 880.

const AVEC_PAIRES = lireLesFossiles({
  morceauxParFossile: 3,
  fossiles: [
    ...BRUT.fossiles,
    {
      clef: "oiseau",
      id: 991012,
      slug: "fossilized-bird",
      objet: "Fossile Oiseau",
      morceauId: 991112,
      especeId: null,
      espece: null,
      moitie: "haut",
    },
    {
      clef: "dragon",
      id: 991014,
      slug: "fossilized-drake",
      objet: "Fossile Dragon",
      morceauId: 991114,
      especeId: null,
      espece: null,
      moitie: "bas",
    },
  ],
  paires: [{ haut: "oiseau", bas: "dragon", especeId: 880, espece: "Galvagon" }],
});

Deno.test("UNE MOITIÉ SE LIT COMME UNE MOITIÉ, ET LES ONZE AUTRES COMME AVANT", () => {
  const oiseau = AVEC_PAIRES.fossiles.find((f) => f.clef === "oiseau");
  assertEquals(oiseau?.moitie, "haut");
  assertEquals(oiseau?.espece, "", "une moitié ne rend aucune espèce seule");
  //  LES ANCIENS N'ONT PAS DE MOITIÉ, et c'est ce qui leur garde leur
  //  bouton : `null`, pas `"haut"` par défaut.
  assertEquals(AVEC_PAIRES.fossiles.find((f) => f.clef === "ambre")?.moitie, null);
});

Deno.test("UNE PAIRE DONT UN CÔTÉ N'EXISTE PAS N'EST PAS UNE PAIRE", () => {
  const lus = lireLesFossiles({
    fossiles: BRUT.fossiles,
    paires: [
      { haut: "oiseau", bas: "dragon", especeId: 880, espece: "Galvagon" },
      { haut: "ambre", bas: "racine", especeId: 1, espece: "" },
    ],
  });
  //  LA PREMIÈRE N'A AUCUN DE SES DEUX CÔTÉS, la seconde n'a pas
  //  d'espèce : ni l'une ni l'autre ne se dessine à moitié.
  assertEquals(lus.paires.length, 0);
});

Deno.test("UNE PAIRE EST PRÊTE QUAND LES DEUX MOITIÉS LE SONT, ET PAS AVANT", () => {
  const sans = pairesDesFossiles(AVEC_PAIRES, []);
  assertEquals(sans.length, 1);
  assertEquals(sans[0].prete, false);

  //  UNE SEULE MOITIÉ, ENTIÈRE : toujours pas. C'est toute la règle.
  const demi = pairesDesFossiles(AVEC_PAIRES, [{ objetId: 991012, quantite: 1 }]);
  assertEquals(demi[0].haut.avecQuoi, "entier");
  assertEquals(demi[0].bas.avecQuoi, null);
  assertEquals(demi[0].prete, false);

  //  LES DEUX, DONT UNE EN TROIS MORCEAUX : trois morceaux valent un
  //  entier, ici comme ailleurs.
  const deux = pairesDesFossiles(AVEC_PAIRES, [
    { objetId: 991012, quantite: 1 },
    { objetId: 991114, quantite: 3 },
  ]);
  assertEquals(deux[0].bas.avecQuoi, "morceaux");
  assertEquals(deux[0].prete, true);
  assertEquals(deux[0].paire.espece, "Galvagon");
});

Deno.test("LE FRAGMENT D'UNE PAIRE PORTE LES DEUX CLEFS, ET SE VÉRIFIE", () => {
  const lien = adresseDesDemandes([{
    clef: "oiseau",
    avecQuoi: "entier",
    seconde: { clef: "dragon", avecQuoi: "morceaux" },
  }]);
  const lu = lireLesDemandes(lien.slice(lien.indexOf("#")), AVEC_PAIRES)?.[0];
  assertEquals(lu?.fossile.clef, "oiseau");
  assertEquals(lu?.seconde?.fossile.clef, "dragon");
  assertEquals(lu?.seconde?.avecQuoi, "morceaux");

  //  DEUX CLEFS QUI NE FONT PAS UNE PAIRE NE DONNENT RIEN. Le fragment
  //  vient de la barre d'adresse : n'importe qui peut en fabriquer un
  //  et l'envoyer à quelqu'un d'autre.
  assertEquals(
    lireLesDemandes(
      '#wm-fossile={"f":"oiseau","q":"entier","g":"ambre","r":"entier"}',
      AVEC_PAIRES,
    ),
    null,
  );
  //  ET UNE SECONDE MOITIÉ SANS SON « avec quoi » NON PLUS.
  assertEquals(
    lireLesDemandes('#wm-fossile={"f":"oiseau","q":"entier","g":"dragon"}', AVEC_PAIRES),
    null,
  );
});

Deno.test("LE FORMULAIRE D'UNE PAIRE DIT LES DEUX FOSSILES ET CE QU'ILS DONNENT", () => {
  const oiseau = AVEC_PAIRES.fossiles.find((f) => f.clef === "oiseau");
  const dragon = AVEC_PAIRES.fossiles.find((f) => f.clef === "dragon");
  const m = messageDesDemandes([{
    fossile: oiseau!,
    avecQuoi: "entier",
    seconde: { fossile: dragon!, avecQuoi: "morceaux" },
    espece: especeDeLaPaire(AVEC_PAIRES, "oiseau", "dragon"),
  }], 3);
  //  UNE SEULE PHRASE POUR LES DEUX MOITIÉS, et c'est l'espèce de la
  //  PAIRE qu'elle nomme — ni l'une ni l'autre ne la rend seule.
  assertEquals(
    m.split("\n")[0],
    "Je souhaite ramener Galvagon à la vie avec mon Fossile Oiseau " +
      "et mes 3 Morceaux de Fossile Dragon.",
  );
  //  LE MARQUEUR PORTE LES DEUX, séparés par un point-virgule : le
  //  staff doit retirer deux objets du sac, pas un.
  assertEquals(
    m.split("\n").at(-1),
    "[[WM-FOSSILE:oiseau:entier;dragon:morceaux]]",
  );
});

Deno.test("L'ESPÈCE D'UNE PAIRE SE TROUVE DANS LES DEUX SENS", () => {
  assertEquals(especeDeLaPaire(AVEC_PAIRES, "oiseau", "dragon"), "Galvagon");
  assertEquals(especeDeLaPaire(AVEC_PAIRES, "dragon", "oiseau"), "Galvagon");
  assertEquals(especeDeLaPaire(AVEC_PAIRES, "oiseau", "ambre"), "");
});

//  ── PLUSIEURS À LA FOIS, 9 DÉCEMBRE 2026 ──────────────────────────
//
//  « Fossile : comment on en ramène plusieurs à la vie en même
//  temps ? » Avant ce jour : un clic, un fossile, un message. Le
//  staff recevait trois demandes pour trois fossiles sortis du même
//  sac le même soir.

Deno.test("UNE SEULE DEMANDE GARDE LA PHRASE D'HIER", () => {
  //  LA RÉGRESSION DE LANGUE SE TESTE : « Je souhaite ramener 1
  //  pokémon à la vie : — Ptéra, avec… » aurait été un recul pour
  //  tous ceux qui n'en réveillent qu'un, c'est-à-dire presque tous.
  const m = messageDesDemandes([une(LUS.fossiles[1], "morceaux")], 3);
  assertEquals(
    m.split("\n")[0],
    "Je souhaite ramener Ptéra à la vie avec mes 3 Morceaux de Vieil Ambre.",
  );
  assertEquals(m.includes("pokémons à la vie"), false);
});

Deno.test("PLUSIEURS DEMANDES DONNENT UNE LISTE, ET LE NOMBRE EN TÊTE", () => {
  const m = messageDesDemandes(
    [une(LUS.fossiles[1], "morceaux"), une(LUS.fossiles[0], "entier")],
    3,
  );
  const lignes = m.split("\n");
  assertEquals(lignes[0], "Je souhaite ramener 2 pokémons à la vie :");
  assertEquals(lignes[1].startsWith("— Ptéra, avec mes 3 Morceaux de Vieil Ambre."), true);
  assertEquals(lignes[2].startsWith("— "), true);
});

Deno.test("UN SEUL MARQUEUR POUR TOUT LE PANIER, SÉPARÉ PAR DES BARRES", () => {
  //  UN MARQUEUR PAR LIGNE AURAIT MARCHÉ AUSSI, mais `marqueurs.ts`
  //  en masque un par message : les suivants seraient restés en
  //  clair au milieu du texte.
  const m = messageDesDemandes(
    [une(LUS.fossiles[1], "morceaux"), une(LUS.fossiles[0], "entier")],
    3,
  );
  assertEquals(m.split("[[WM-FOSSILE").length - 1, 1);
  assertEquals(
    m.split("\n").at(-1),
    `[[WM-FOSSILE:ambre:morceaux|${LUS.fossiles[0].clef}:entier]]`,
  );
});

Deno.test("LES DEUX SÉPARATEURS NE SE MÉLANGENT PAS", () => {
  //  `;` joint deux moitiés d'une MÊME espèce, `|` sépare deux
  //  demandes sans rapport. Un panier qui contient une paire porte
  //  les deux, et le marqueur reste lisible.
  const oiseau = AVEC_PAIRES.fossiles.find((f) => f.clef === "oiseau")!;
  const dragon = AVEC_PAIRES.fossiles.find((f) => f.clef === "dragon")!;
  const ambre = AVEC_PAIRES.fossiles.find((f) => f.clef === "ambre");
  const paire: Demande = {
    fossile: oiseau,
    avecQuoi: "entier",
    seconde: { fossile: dragon, avecQuoi: "morceaux" },
    espece: "Galvagon",
  };
  const liste: Demande[] = ambre === undefined ? [paire] : [une(ambre, "entier"), paire];
  const m = messageDesDemandes(liste, 3);
  assertEquals(m.split("\n").at(-1)!.includes("oiseau:entier;dragon:morceaux"), true);
  if (ambre !== undefined) {
    assertEquals(m.split("\n").at(-1)!.includes("|oiseau"), true);
  }
});

Deno.test("LE FRAGMENT EMPORTE TOUT LE PANIER, ET SE MÉFIE DE CHAQUE LIGNE", () => {
  const a = adresseDesDemandes([
    { clef: "ambre", avecQuoi: "morceaux" },
    { clef: "licorne", avecQuoi: "entier" },
  ]);
  const lu = lireLesDemandes(a.slice(a.indexOf("#")), LUS);
  //  UNE LIGNE FAUSSE N'EMPORTE PAS LA BONNE : cinq fossiles dont une
  //  clef mal recopiée ne doivent pas rendre la page muette.
  assertEquals(lu?.length, 1);
  assertEquals(lu?.[0].fossile.clef, "ambre");
});

Deno.test("LE PANIER EST BORNÉ PAR LA TABLE ELLE-MÊME", () => {
  //  On ne peut pas demander plus de fossiles qu'il n'en existe, et
  //  un fragment fabriqué à la main ne fera pas écrire un roman.
  const trop = Array.from({ length: DEMANDES_MAX + 7 }, () => ({
    clef: "ambre",
    avecQuoi: "morceaux" as const,
  }));
  const a = adresseDesDemandes(trop);
  assertEquals(lireLesDemandes(a.slice(a.indexOf("#")), LUS)?.length, DEMANDES_MAX);
});
