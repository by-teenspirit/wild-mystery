// ════════════════════════════════════════════════════════════════════
//  Ce que ces tests protègent.
//
//  **Qu'un réglage retenu revienne.** C'est tout l'intérêt : un joueur
//  qui recoche « grossir le texte » à chaque page ne le recochera pas
//  longtemps. L'aller-retour chaîne → réglages → chaîne doit être exact.
//
//  **Qu'un encart vide ne s'affiche pas.** « 0 message non lu » n'est pas
//  une notification, et un bloc flottant qui n'apprend rien coûte un coin
//  d'écran à tout le monde.
//
//  **Et que le pluriel soit juste.** « 1 messages » dans un coin d'écran
//  est le genre de détail qu'on ne corrige jamais.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  basculerConfort,
  CLASSE_DE_CONFORT,
  type Confort,
  CONFORTS,
  confortsDepuis,
  DETAIL_DE_CONFORT,
  encartDepuis,
  GROUPES_DE_CONFORTS,
  LIBELLE_DE_CONFORT,
  nomDeTaille,
  phraseDeCompteur,
  tailleAgrandie,
  tailleDepuis,
  TAILLES,
  texteDeLaTaille,
  texteDesConforts,
} from "./confort.ts";

// ── les réglages ────────────────────────────────────────────────────

Deno.test("UN RÉGLAGE RETENU REVIENT : l'aller-retour est exact", () => {
  const cas: readonly (readonly Confort[])[] = [
    [],
    ["animations"],
    ["gauche"],
    ["liens", "animations"],
    ["espacement", "contraste", "focus", "animations"],
    [...CONFORTS],
  ];
  for (const actifs of cas) {
    assertEquals(confortsDepuis(texteDesConforts(actifs)), actifs, JSON.stringify(actifs));
  }
});

Deno.test("une chaîne abîmée ne fait pas tout perdre", () => {
  //  Le pire cas acceptable est un réglage oublié, jamais une page
  //  cassée.
  assertEquals(confortsDepuis(" liens , inconnu ,, animations "), ["liens", "animations"]);
  assertEquals(confortsDepuis("liens,liens"), ["liens"]);
  //  « texte » était l'ancien « grossir le texte » : il n'est plus un
  //  confort, c'est une taille — il ne fait rien perdre d'autre.
  assertEquals(confortsDepuis("texte,dyslexie"), ["dyslexie"]);
  for (const brut of ["", "rien", null, undefined, 3, [], {}]) {
    assertEquals(confortsDepuis(brut), [], JSON.stringify(brut ?? null));
  }
});

Deno.test("l'ordre des boutons ne dépend pas de l'ordre où on les a cochés", () => {
  assertEquals(confortsDepuis("animations,liens"), ["liens", "animations"]);
  assertEquals(texteDesConforts(["animations", "liens"]), "liens,animations");
});

Deno.test("basculer coche puis décoche, sans toucher aux autres", () => {
  let actifs: readonly Confort[] = [];
  actifs = basculerConfort(actifs, "gauche");
  assertEquals(actifs, ["gauche"]);
  actifs = basculerConfort(actifs, "espacement");
  assertEquals(actifs, ["espacement", "gauche"]);
  actifs = basculerConfort(actifs, "gauche");
  assertEquals(actifs, ["espacement"]);
  actifs = basculerConfort(actifs, "espacement");
  actifs = basculerConfort(actifs, "animations");
  actifs = basculerConfort(actifs, "animations");
  assertEquals(actifs, []);
});

Deno.test("chaque réglage a sa classe, son libellé, sa ligne d'explication, et un seul groupe", () => {
  const classes = new Set<string>();
  for (const c of CONFORTS) {
    assertEquals(CLASSE_DE_CONFORT[c].startsWith("wm-"), true, c);
    classes.add(CLASSE_DE_CONFORT[c]);
    assertEquals(LIBELLE_DE_CONFORT[c].length > 0, true, c);
    assertEquals(DETAIL_DE_CONFORT[c].endsWith("."), true, c);
    assertEquals(GROUPES_DE_CONFORTS.filter((g) => g.conforts.includes(c)).length, 1, c);
  }
  assertEquals(classes.size, CONFORTS.length, "deux réglages ne partagent pas une classe");
});

// ── la taille du texte ──────────────────────────────────────────────

Deno.test("LA TAILLE RETENUE REVIENT, et une valeur abîmée rend 100 %", () => {
  for (const t of TAILLES) assertEquals(tailleDepuis(texteDeLaTaille(t)), t);
  for (const brut of ["", "1.2", "2", "abc", null, undefined, 3, "-1"]) {
    assertEquals(tailleDepuis(brut), 1, JSON.stringify(brut ?? null));
  }
});

Deno.test("QUI AVAIT COCHÉ « GROSSIR LE TEXTE » LE RETROUVE au premier palier", () => {
  assertEquals(tailleDepuis(null, "animations,texte"), 1.15);
  assertEquals(tailleDepuis(null, "animations"), 1);
  //  Une taille choisie depuis gagne sur l'ancien réglage.
  assertEquals(tailleDepuis("1.5", "texte"), 1.5);
  assertEquals(tailleDepuis("1", "texte"), 1);
});

Deno.test("les paliers se nomment en pour cent, et agrandissent sans dériver", () => {
  assertEquals(TAILLES.map(nomDeTaille), ["100 %", "115 %", "130 %", "150 %"]);
  assertEquals(tailleAgrandie(13.5, 1.15), 15.5);
  assertEquals(tailleAgrandie(10, 1.5), 15);
  assertEquals(tailleAgrandie(12, 1), 12);
  assertEquals(tailleAgrandie(0, 1.5), 0);
});

// ── l'encart ────────────────────────────────────────────────────────

const RACCOURCIS = [
  { titre: "Nouveaux messages", adresse: "/search?search_id=newposts" },
  { titre: "Sujets sans réponse", adresse: "/search?search_id=unanswered" },
];

Deno.test("un encart sans compteur est VIDE, raccourcis compris", () => {
  //  Les raccourcis accompagnent une nouvelle, ils ne la remplacent pas.
  const e = encartDepuis([], RACCOURCIS);
  assertEquals(e.compteurs.length, 0);
  assertEquals(e.raccourcis.length, 0, "rien à annoncer : rien ne flotte");
});

Deno.test("UN COMPTEUR À ZÉRO N'EST PAS UNE NOTIFICATION", () => {
  const e = encartDepuis(
    [{ titre: "message non lu", pluriel: "messages non lus", nombre: 0, adresse: "/privmsg" }],
    RACCOURCIS,
  );
  assertEquals(e.compteurs.length, 0);
  assertEquals(e.raccourcis.length, 0);
});

Deno.test("un compteur illisible disparaît, les bons restent", () => {
  const e = encartDepuis([
    { titre: "message non lu", pluriel: "messages non lus", nombre: 3, adresse: "/privmsg" },
    { titre: "sans nombre", pluriel: "sans nombres", nombre: "trois", adresse: "/x" },
    { titre: "négatif", pluriel: "négatifs", nombre: -2, adresse: "/x" },
    { titre: "décimal", pluriel: "décimaux", nombre: 1.5, adresse: "/x" },
    { titre: "", pluriel: "vides", nombre: 4, adresse: "/x" },
    { titre: "sans pluriel", pluriel: "", nombre: 4, adresse: "/x" },
    { titre: "sortant", pluriel: "sortants", nombre: 4, adresse: "https://ailleurs.example" },
    {
      titre: "double barre",
      pluriel: "doubles barres",
      nombre: 4,
      adresse: "//ailleurs.example",
    },
  ], RACCOURCIS);
  assertEquals(e.compteurs.map((c) => c.titre), ["message non lu"]);
  assertEquals(e.raccourcis.length, 2, "un compteur suffit à faire exister l'encart");
});

Deno.test("un raccourci bancal ne passe pas", () => {
  const e = encartDepuis(
    [{ titre: "message non lu", pluriel: "messages non lus", nombre: 1, adresse: "/privmsg" }],
    [
      { titre: "Bon", adresse: "/search" },
      { titre: "", adresse: "/x" },
      { titre: "Sortant", adresse: "https://ailleurs.example" },
      { titre: "Sans adresse", adresse: null },
    ],
  );
  assertEquals(e.raccourcis.map((r) => r.titre), ["Bon"]);
});

Deno.test("LE PLURIEL EST JUSTE", () => {
  //  LE PIÈGE : « message non lu » + « s » donne « message non lus ».
  //  Un pluriel français porte DEUX accords, pas un `s` au bout de la
  //  phrase. Les deux formes sont donc données par l'appelant.
  const faire = (n: number): string =>
    phraseDeCompteur({
      titre: "message non lu",
      pluriel: "messages non lus",
      nombre: n,
      adresse: "/privmsg",
    });
  assertEquals(faire(1), "1 message non lu");
  assertEquals(faire(2), "2 messages non lus");
  assertEquals(faire(12), "12 messages non lus");
});
