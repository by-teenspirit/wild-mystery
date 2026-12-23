import { assertEquals } from "@std/assert";
import type { CaseDePokedex, EspeceDeRhode } from "./carnet.ts";
import {
  AILLEURS,
  filtrerLePokedex,
  ligneDesCaptures,
  niveauxDeLaZone,
  pageDuPokedex,
  pagesAMontrer,
  paliersDesTuiles,
  phraseDeLEtat,
  repondALaRecherche,
  resumeDeLaTuile,
  TOUTES,
  tuilesDesPaliers,
  tuilesDuPokedex,
} from "./pokedex-du-carnet.ts";

function espece(no: number, nom: string, zone: number | null, min = 1, max = 5): EspeceDeRhode {
  return { no, id: no + 1000, nom, types: ["normal"], zone, min, max, quand: "les deux" };
}

function k(e: EspeceDeRhode, etat: CaseDePokedex["etat"], fois = 0): CaseDePokedex {
  return { espece: e, etat, fois, croiseLe: null, attrapeLe: etat === "attrape" ? "x" : null };
}

const ZONES = [
  { forumId: 36, nom: "Steppes Arides", palier: 1 },
  { forumId: 37, nom: "Canyon Lekro", palier: 2 },
  { forumId: 99, nom: "Zone vide", palier: 3 },
];

const CASES = [
  k(espece(1, "Goupix", 36, 7, 12), "croise"),
  k(espece(2, "Évoli", 36, 2, 20), "attrape", 2),
  k(espece(3, "Absol", 37), "inconnu"),
  k(espece(40, "Kabuto", null, 0, 0), "attrape"),
];

Deno.test("les tuiles : Toutes, les zones habitées, puis Ailleurs", () => {
  const t = tuilesDuPokedex(CASES, ZONES);
  assertEquals(t.map((x) => x.clef), [TOUTES, "zone-36", "zone-37", AILLEURS]);
  assertEquals(t[0], {
    clef: TOUTES,
    nom: "Toutes",
    palier: null,
    especes: 4,
    croisees: 3,
    attrapees: 2,
  });
  assertEquals(resumeDeLaTuile(t[1]), "2 vus · 1 pris");
  assertEquals(resumeDeLaTuile(t[2]), "rien croisé");
});

Deno.test("les paliers cochés ne gardent que leurs zones, et Toutes", () => {
  const t = tuilesDuPokedex(CASES, ZONES);
  assertEquals(paliersDesTuiles(t), [1, 2, 0]);
  assertEquals(tuilesDesPaliers(t, new Set([1])).map((x) => x.clef), [TOUTES, "zone-36"]);
  assertEquals(tuilesDesPaliers(t, new Set([2, 0])).map((x) => x.clef), [
    TOUTES,
    "zone-37",
    AILLEURS,
  ]);
  assertEquals(tuilesDesPaliers(t, new Set()).length, 4);
});

Deno.test("un nom ne trouve que ce qu'on a vu, un numéro trouve tout", () => {
  assertEquals(repondALaRecherche(CASES[1], "evoli"), true);
  assertEquals(repondALaRecherche(CASES[2], "absol"), false);
  assertEquals(repondALaRecherche(CASES[2], "3"), true);
  assertEquals(repondALaRecherche(CASES[2], "N° 3"), true);
  assertEquals(repondALaRecherche(CASES[3], "4"), true);
  assertEquals(repondALaRecherche(CASES[0], "  "), true);
});

Deno.test("le filtre mêle zone, état et recherche", () => {
  const f = (zone: string, etat: "toutes" | "croise" | "attrape", recherche = "") =>
    filtrerLePokedex(CASES, { zone, etat, recherche }).map((x) => x.espece.no);
  assertEquals(f(TOUTES, "toutes"), [1, 2, 3, 40]);
  assertEquals(f("zone-36", "toutes"), [1, 2]);
  assertEquals(f(TOUTES, "croise"), [1, 2, 40]);
  assertEquals(f(TOUTES, "attrape"), [2, 40]);
  assertEquals(f(AILLEURS, "toutes"), [40]);
  assertEquals(f("zone-36", "toutes", "gou"), [1]);
});

Deno.test("la page est ramenée dans les bornes", () => {
  assertEquals(pageDuPokedex(955, 1), { page: 1, pages: 24, debut: 0, fin: 40 });
  assertEquals(pageDuPokedex(955, 99), { page: 24, pages: 24, debut: 920, fin: 955 });
  assertEquals(pageDuPokedex(0, 3), { page: 1, pages: 1, debut: 0, fin: 0 });
});

Deno.test("les boutons de page tiennent sur une ligne", () => {
  assertEquals(pagesAMontrer(1, 24), [1, 2, 3, 4, null, 24]);
  assertEquals(pagesAMontrer(10, 24), [1, null, 9, 10, 11, null, 24]);
  assertEquals(pagesAMontrer(24, 24), [1, null, 21, 22, 23, 24]);
  assertEquals(pagesAMontrer(4, 24), [1, 2, 3, 4, 5, null, 24]);
  assertEquals(pagesAMontrer(1, 2), [1, 2]);
});

Deno.test("les niveaux d'une zone", () => {
  assertEquals(niveauxDeLaZone(CASES, 36), { min: 2, max: 20 });
  assertEquals(niveauxDeLaZone(CASES, 5), null);
});

Deno.test("une case attrapée ne dit jamais « jamais »", () => {
  assertEquals(ligneDesCaptures(CASES[1]), "2 fois");
  assertEquals(ligneDesCaptures(CASES[3]), "oui");
  assertEquals(ligneDesCaptures(CASES[0]), "pas encore");
  assertEquals(phraseDeLEtat(CASES[0]), "Croisé, pas encore attrapé");
  assertEquals(phraseDeLEtat(CASES[3]), "Attrapé");
});
