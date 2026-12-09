// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fossiles.test.ts
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  adresseDuFormulaire,
  cequOnADeLaCase,
  compteDeLaCase,
  especeDeLaPaire,
  lireLeFragment,
  lireLesFossiles,
  marqueurDeFossile,
  messageDuFormulaire,
  pairesDesFossiles,
  plancheDesFossiles,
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
  assertEquals(vide.map((c) => compteDeLaCase(c)), ["×0", "×0"]);
  assertEquals(vide.map((c) => cequOnADeLaCase(c)), ["rien", "rien"]);
  assertEquals(vide.map((c) => c.avecQuoi), [null, null]);
});

Deno.test("LE COMPTE EST CELUI DES MORCEAUX, ET L'ENTIER L'EMPORTE", () => {
  const p = plancheDesFossiles(LUS, [
    { objetId: 991105, quantite: 2 },
    { objetId: 991001, quantite: 1 },
  ]);
  //  DEUX MORCEAUX D'AMBRE : « ×2 », en couleur, et pas encore
  //  réveillable — il en faut trois.
  assertEquals(compteDeLaCase(p[1]), "×2");
  assertEquals(cequOnADeLaCase(p[1]), "morceaux");
  assertEquals(p[1].avecQuoi, null);
  //  UN FOSSILE RACINE ENTIER : « ×1 », et réveillable tout de suite.
  assertEquals(compteDeLaCase(p[0]), "×1");
  assertEquals(cequOnADeLaCase(p[0]), "entier");
  assertEquals(p[0].avecQuoi, "entier");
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
  //  ET LE COMPTE MONTRE L'ENTIER : afficher « ×3 » à côté d'un
  //  fossile entier qu'on possède serait faux.
  assertEquals(compteDeLaCase(deux[1]), "×1");
});

Deno.test("UNE LIGNE DE SAC À ZÉRO OU ABÎMÉE NE COMPTE PAS", () => {
  const p = plancheDesFossiles(LUS, [
    { objetId: 991105, quantite: 0 },
    { objetId: 991105, quantite: -4 },
  ]);
  assertEquals(compteDeLaCase(p[1]), "×0");
});

Deno.test("LE FRAGMENT SE RELIT, ET IL SE MÉFIE", () => {
  const a = adresseDuFormulaire("ambre", "morceaux");
  const lu = lireLeFragment(a.slice(a.indexOf("#")), LUS);
  assertEquals(lu?.fossile.objet, "Vieil Ambre");
  assertEquals(lu?.avecQuoi, "morceaux");
  //  UNE CLEF INCONNUE NE DONNE RIEN : n'importe qui peut fabriquer un
  //  fragment et l'envoyer à quelqu'un d'autre.
  assertEquals(lireLeFragment('#wm-fossile={"f":"licorne","q":"entier"}', LUS), null);
  assertEquals(lireLeFragment('#wm-fossile={"f":"ambre","q":"magie"}', LUS), null);
  assertEquals(lireLeFragment("#wm-fossile=pas-du-json", LUS), null);
  assertEquals(lireLeFragment("#autre-chose", LUS), null);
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
  const m = messageDuFormulaire(LUS.fossiles[1], "morceaux", 3);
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
  const m = messageDuFormulaire(LUS.fossiles[1], "entier", 3);
  assertEquals(
    m.split("\n")[0],
    "Je souhaite ramener Ptéra à la vie avec mon Vieil Ambre.",
  );
});

Deno.test("UN SEUL MORCEAU NE PREND PAS DE S", () => {
  //  Un joueur qui lit « mes 1 morceaux » voit tout de suite que
  //  personne n'a relu. Le jeu n'en demande que trois aujourd'hui,
  //  mais `morceauxParFossile` est un réglage.
  const m = messageDuFormulaire(LUS.fossiles[1], "morceaux", 1);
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
  const m = messageDuFormulaire(LUS.fossiles[1], "morceaux", 3);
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
  const lien = adresseDuFormulaire("oiseau", "entier", {
    clef: "dragon",
    avecQuoi: "morceaux",
  });
  const lu = lireLeFragment(lien.slice(lien.indexOf("#")), AVEC_PAIRES);
  assertEquals(lu?.fossile.clef, "oiseau");
  assertEquals(lu?.seconde?.fossile.clef, "dragon");
  assertEquals(lu?.seconde?.avecQuoi, "morceaux");

  //  DEUX CLEFS QUI NE FONT PAS UNE PAIRE NE DONNENT RIEN. Le fragment
  //  vient de la barre d'adresse : n'importe qui peut en fabriquer un
  //  et l'envoyer à quelqu'un d'autre.
  assertEquals(
    lireLeFragment(
      '#wm-fossile={"f":"oiseau","q":"entier","g":"ambre","r":"entier"}',
      AVEC_PAIRES,
    ),
    null,
  );
  //  ET UNE SECONDE MOITIÉ SANS SON « avec quoi » NON PLUS.
  assertEquals(
    lireLeFragment('#wm-fossile={"f":"oiseau","q":"entier","g":"dragon"}', AVEC_PAIRES),
    null,
  );
});

Deno.test("LE FORMULAIRE D'UNE PAIRE DIT LES DEUX FOSSILES ET CE QU'ILS DONNENT", () => {
  const oiseau = AVEC_PAIRES.fossiles.find((f) => f.clef === "oiseau");
  const dragon = AVEC_PAIRES.fossiles.find((f) => f.clef === "dragon");
  const m = messageDuFormulaire(oiseau!, "entier", 3, {
    fossile: dragon!,
    avecQuoi: "morceaux",
    espece: especeDeLaPaire(AVEC_PAIRES, "oiseau", "dragon"),
  });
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
