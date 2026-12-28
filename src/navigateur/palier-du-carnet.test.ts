import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  compteDe,
  missionsDuPalier,
  motDuDelai,
  palierDepuis,
  type PalierSuivi,
  partDe,
} from "./palier-du-carnet.ts";

const o = (clef: string, vaut: number | null, seuil: number | null, fait = false) => ({
  clef,
  titre: clef,
  genre: seuil === null ? "mission" : "commun",
  vaut,
  seuil,
  fait,
});
const brut = (faits: number) => ({
  palier: 1,
  vers: 2,
  auPlusTot: "2026-04-01T10:00:00+00:00",
  coupDePouce: "2026-10-01T10:00:00+00:00",
  objectifs: Array.from({ length: 10 }, (_, i) => o(`x${i}`, 1, 4, i < faits)),
});
const lu = (faits: number): PalierSuivi => palierDepuis(brut(faits))!;

Deno.test("la réponse se lit, et compte ce qui est fait", () => {
  assertEquals(lu(3).faits, 3);
  assertEquals(lu(3).objectifs.length, 10);
});

Deno.test("rien à montrer au palier 3, ni pour une réponse illisible", () => {
  for (
    const x of [
      null,
      "x",
      { palier: 3, vers: null },
      { ...brut(0), auPlusTot: "bientôt" },
      { ...brut(0), objectifs: [{ clef: "a", titre: "a", genre: "autre" }] },
      { ...brut(0), objectifs: [null] },
    ]
  ) assertEquals(palierDepuis(x), null);
});

Deno.test("chaque objectif dit où il en est", () => {
  const p = palierDepuis({
    ...brut(0),
    objectifs: [o("a", 1200, 3000), o("b", null, null), o("c", 0, 3, true)],
  })!;
  assertEquals(p.objectifs.map(compteDe), ["1 200 / 3 000", "à faire", "fait"]);
  assertEquals(p.objectifs.map(partDe), [40, 0, 100]);
});

Deno.test("la phrase suit les deux délais", () => {
  const dit = (n: number, jour: string) => motDuDelai(lu(n), new Date(jour));
  assertStringIncludes(dit(3, "2026-02-01"), "au plus tôt le 1er avril 2026");
  assertStringIncludes(
    dit(10, "2026-02-01"),
    "Tout est fait. Le palier 2 s'ouvre le 1er avril",
  );
  assertStringIncludes(dit(3, "2026-05-01"), "À partir du 1er octobre 2026, 8 objectifs");
  assertStringIncludes(dit(10, "2026-05-01"), "au prochain passage");
  assertStringIncludes(dit(5, "2026-11-01"), "8 objectifs sur 10 suffisent");
  assertStringIncludes(dit(8, "2026-11-01"), "au prochain passage");
  assert(!dit(8, "2026-05-01").includes("prochain passage"));
});

Deno.test("UN SEUL BOUTON POUR LES MISSIONS : il coche la prochaine, on annule la dernière", () => {
  const avec = (a: boolean, b: boolean) =>
    palierDepuis({
      ...brut(0),
      objectifs: [
        o("x", 1, 4),
        o("mission-2-1", null, null, a),
        o("mission-2-2", null, null, b),
      ],
    })!;
  assertEquals(missionsDuPalier(avec(false, false)), {
    faites: 0,
    total: 2,
    prochaine: "mission-2-1",
    derniere: null,
  });
  assertEquals(missionsDuPalier(avec(true, false)), {
    faites: 1,
    total: 2,
    prochaine: "mission-2-2",
    derniere: "mission-2-1",
  });
  assertEquals(missionsDuPalier(avec(true, true)), {
    faites: 2,
    total: 2,
    prochaine: null,
    derniere: "mission-2-2",
  });
});
