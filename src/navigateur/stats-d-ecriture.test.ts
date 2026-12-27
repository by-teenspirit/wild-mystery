import { assertEquals } from "@std/assert";
import {
  barres,
  direCeQuiReste,
  jourLong,
  lireLesStats,
  lundiDe,
  nombre,
  part,
  septJours,
} from "./stats-d-ecriture.ts";

const BRUT = {
  aujourdhui: "2026-12-27",
  jours: [
    { jour: "2026-12-20", mots: 100, envois: 1 },
    { jour: "2026-12-21", mots: 400, envois: 2 },
    { jour: "2026-12-27", mots: 200, envois: 1 },
    { jour: "pas une date", mots: 9 },
  ],
  mois: [{ mois: "2026-11", mots: 900 }, { mois: "2026-12", mots: 700 }],
  serie: 3,
  semaine: ["2026-12-21", "2026-12-27"],
  total: { mots: 1600, envois: 4, sprints: 2, meilleur: { mots: 420, minutes: 30 } },
};

Deno.test("stats — ce que la base rend est remis d'aplomb", () => {
  const s = lireLesStats(BRUT);
  assertEquals(s?.jours.length, 3);
  assertEquals(s?.total.meilleur, { mots: 420, minutes: 30 });
  assertEquals(lireLesStats(null), null);
  assertEquals(lireLesStats({})?.total.mots, 0);
});

Deno.test("stats — la semaine commence le lundi", () => {
  assertEquals(lundiDe("2026-12-27"), "2026-12-21");
  assertEquals(lundiDe("2026-12-21"), "2026-12-21");
});

Deno.test("stats — les barres des jours : la plus haute à 100, la semaine en cours foncée", () => {
  const b = barres(lireLesStats(BRUT)!, "jours");
  assertEquals(b.map((x) => x.part), [25, 100, 50]);
  assertEquals(b.map((x) => x.enCours), [false, true, true]);
  assertEquals(b[1].bulle, "lundi 21 décembre : 400 mots, 2 envois");
});

Deno.test("stats — les barres des mois : le dernier est en cours", () => {
  const b = barres(lireLesStats(BRUT)!, "mois");
  assertEquals(b.map((x) => [x.axe, x.part, x.enCours]), [["nov.", 100, false], [
    "déc.",
    78,
    true,
  ]]);
});

Deno.test("stats — les objectifs", () => {
  assertEquals(part(486, 500), 97);
  assertEquals(part(900, 500), 100);
  assertEquals(part(10, undefined), 0);
  assertEquals(direCeQuiReste(486, 500, "mot"), "Encore 14 mots.");
  assertEquals(direCeQuiReste(2, 3, "réponse"), "Encore 1 réponse.");
  assertEquals(direCeQuiReste(3, 3, "réponse"), "Objectif atteint.");
  assertEquals(direCeQuiReste(3, undefined, "mot"), "Pas d'objectif posé.");
});

Deno.test("stats — les sept derniers jours, écrits ou non", () => {
  const sept = septJours(lireLesStats(BRUT)!);
  assertEquals(sept.length, 7);
  assertEquals(sept[0], { jour: "2026-12-21", ecrit: true });
  assertEquals(sept[6], { jour: "2026-12-27", ecrit: true });
  assertEquals(sept.filter((x) => x.ecrit).length, 2);
});

Deno.test("stats — les nombres et les jours se disent en français", () => {
  assertEquals(nombre(41280), "41\u202f280");
  assertEquals(jourLong("2026-12-27"), "dimanche 27 décembre");
});
