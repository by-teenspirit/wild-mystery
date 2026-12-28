import { assert, assertEquals } from "@std/assert";
import {
  estUneRegion,
  NOM_DE_REGION,
  tableDeLaBreche,
  tableDesOeufs,
  tempsQuiReste,
} from "./breche.ts";
import { tirerUneRencontre, verifieTable } from "./rencontre.ts";

const FORMES = Array.from({ length: 18 }, (_, i) => ({
  especeId: 10091 + i,
  stade: i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 3,
}));

Deno.test("LA TABLE D'UNE BRÈCHE EST UNE TABLE COMME LES AUTRES, à 100 % juste", () => {
  for (const n of [1, 2, 7, 16, 18]) verifieTable(tableDeLaBreche(FORMES.slice(0, n)));
});

Deno.test("une base est six fois plus fréquente qu'une évolution finale", () => {
  const t = tableDeLaBreche(FORMES);
  assert(Math.abs(t[0].pourcentage / t[2].pourcentage - 6) < 0.01);
  assertEquals(t.slice(0, 3).map((e) => e.rarete), ["commun", "peu commun", "rare"]);
});

Deno.test("les niveaux restent ceux d'une zone facile", () => {
  assert(tableDeLaBreche(FORMES).every((e) => e.niveauMin >= 1 && e.niveauMax <= 20));
  const r = tirerUneRencontre(tableDeLaBreche(FORMES), "15900");
  assertEquals(tirerUneRencontre(tableDeLaBreche(FORMES), "15900"), r);
});

Deno.test("un stade inconnu compte comme une base, un stade absurde comme un rare", () => {
  const t = tableDeLaBreche([{ especeId: 1, stade: null }, { especeId: 2, stade: 9 }]);
  assertEquals(t.map((e) => e.rarete), ["commun", "rare"]);
});

Deno.test("le temps qui reste se dit en jours, puis en heures", () => {
  const la = new Date("2027-01-01T12:00:00Z");
  const dans = (h: number) => tempsQuiReste(new Date(la.getTime() + h * 3_600_000), la);
  assertEquals(dans(24 * 5 + 3), "Encore 5 jours");
  assertEquals(dans(25), "Encore 1 jour");
  assertEquals(dans(3.5), "Encore 3 heures");
  assertEquals(dans(1), "Encore 1 heure");
  assertEquals(dans(0.5), "Elle se referme dans moins d'une heure");
});

Deno.test("UN ŒUF DE BRÈCHE NE PORTE QUE DES FORMES DE BASE, à parts égales", () => {
  const t = tableDesOeufs(FORMES);
  verifieTable(t);
  assertEquals(t.length, 6);
  assert(t.every((e) => FORMES.find((f) => f.especeId === e.especeId)?.stade === 1));
  assert(Math.abs(t[0].pourcentage - t[5].pourcentage) < 0.01);
  assertEquals(tableDesOeufs([{ especeId: 10100, stade: 2 }]), []);
});

Deno.test("une région se reconnaît, et rien d'autre", () => {
  assertEquals(["alola", "galar", "hisui", "kanto", null].map(estUneRegion), [
    true,
    true,
    true,
    false,
    false,
  ]);
  assertEquals(NOM_DE_REGION.hisui, "Hisui");
});
