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

Deno.test("LE FORMULAIRE GARDE LES LIGNES DU SUJET, ET EN AJOUTE UNE", () => {
  const m = messageDuFormulaire(LUS.fossiles[1], "morceaux", 3);
  //  LES LIGNES DE t99, mot pour mot : le staff les lit depuis des
  //  mois, et on n'invente pas un formulaire à côté d'un formulaire
  //  qui existe.
  //
  //  DEUX, ET PLUS TROIS, DEPUIS LE 7 DÉCEMBRE. « enlève ces deux
  //  infos pour le moment » a retiré le scientifique du sujet ; la
  //  ligne « Scientifique aidant à la démarche » demandait ce qui
  //  n'est plus demandé.
  assertEquals(m.split("\n").length, 3);
  assertEquals(m.startsWith("Lien vers la carte dresseur : réponse ici."), true);
  assertEquals(m.includes("Scientifique"), false, "le scientifique est parti avec le sujet");
  assertEquals(m.includes("Nombre de morceaux de fossile : 3"), true);
  //  LA DERNIÈRE EST TOUT CE QUE LE BOUTON APPORTE : elle dit ce
  //  qu'on sort du sac, que le staff devait deviner jusque-là.
  assertEquals(m.includes("Ce que je sors de mon sac : 3 Morceaux de Vieil Ambre"), true);
});

Deno.test("AVEC UN FOSSILE ENTIER, LE FORMULAIRE NE RÉCLAME PAS DE MORCEAUX", () => {
  const m = messageDuFormulaire(LUS.fossiles[1], "entier", 3);
  assertEquals(m.includes("Nombre de morceaux de fossile : 0 (fossile entier)"), true);
  assertEquals(m.includes("Ce que je sors de mon sac : 1 Vieil Ambre"), true);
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
  assertEquals(m.split("\n").length, 4);
  assertEquals(
    m.includes("Ce que je sors de mon sac : 1 Fossile Oiseau et 3 Morceaux de Fossile Dragon"),
    true,
  );
  //  L'ESPÈCE EXPLIQUE AU STAFF pourquoi deux fossiles partent d'un
  //  coup : sans elle, la ligne se lirait comme deux demandes.
  assertEquals(m.includes("Ce que les deux donnent : Galvagon"), true);
});

Deno.test("L'ESPÈCE D'UNE PAIRE SE TROUVE DANS LES DEUX SENS", () => {
  assertEquals(especeDeLaPaire(AVEC_PAIRES, "oiseau", "dragon"), "Galvagon");
  assertEquals(especeDeLaPaire(AVEC_PAIRES, "dragon", "oiseau"), "Galvagon");
  assertEquals(especeDeLaPaire(AVEC_PAIRES, "oiseau", "ambre"), "");
});
