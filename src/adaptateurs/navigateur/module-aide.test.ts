import { assertEquals } from "@std/assert";
import { aidesDepuis, enTete } from "./module-aide.ts";

Deno.test("enTete : la tête avant les deux-points, si elle est courte", () => {
  assertEquals(enTete("Sans RP à clore : ton starter s'inscrit."), [
    "Sans RP à clore",
    "ton starter s'inscrit.",
  ]);
  assertEquals(enTete("Pas de deux-points ici."), [null, "Pas de deux-points ici."]);
  const longue = "Une phrase bien trop longue pour être une tête de point : la suite.";
  assertEquals(enTete(longue), [null, longue]);
});

Deno.test("aidesDepuis : une étape sans point tombe, les autres restent dans l'ordre", () => {
  const aides = aidesDepuis({
    pages: {
      p: {
        titre: "T",
        aQuoi: "Q",
        gestes: ["g"],
        etapes: [
          { titre: "Un", capture: "img/a.png", points: ["a", "b"] },
          { titre: "Vide", capture: "img/b.png", points: [] },
          { titre: "Deux", points: ["c"] },
        ],
      },
    },
  });
  const p = aides.get("p");
  assertEquals(p?.etapes.map((e) => e.titre), ["Un", "Deux"]);
  assertEquals(p?.etapes[1].capture, null);
});
