import { assertEquals, assertThrows } from "@std/assert";
import { tableDesOeufs } from "../../domaine/breche.ts";
import { ButinEnFichiers } from "./butin.ts";
import { FauneEnFichiers } from "./fichiers.ts";
import { BrechesEnFichier, BrechesIllisibles, reglagesDepuis } from "./breches.ts";

const lire = (chemin: string) =>
  Deno.readTextFile(new URL(`../../../${chemin}`, import.meta.url));
const LIVRE = JSON.parse(await lire("data/breches.json"));
const HORS = JSON.parse(await lire("data/hors-nature.json"));

Deno.test("LES BRÈCHES SONT ÉTEINTES, jusqu'à la V2", () => {
  //  « tu peux donc les coder mais sans les rendre visibles/accessibles »
  //  — 27 décembre 2026. Ce test tombera le jour où on les allume, et
  //  c'est son travail : personne ne les allume par mégarde.
  assertEquals(reglagesDepuis(LIVRE, HORS).actives, false);
});

Deno.test("chaque forme d'ailleurs sort d'une région, et d'une seule", () => {
  const r = reglagesDepuis(LIVRE, HORS).regions;
  assertEquals(r.map((x) => [x.clef, x.formes.length]), [
    ["alola", 18],
    ["galar", 16],
    ["hisui", 16],
  ]);
  assertEquals(new Set(r.flatMap((x) => x.formes)).size, 50);
});

Deno.test("SEUL `true` ALLUME : un mot, un 1 ou une clef absente laissent éteint", () => {
  for (const actives of ["true", 1, null, undefined]) {
    assertEquals(reglagesDepuis({ ...LIVRE, actives }, HORS).actives, false);
  }
  assertEquals(reglagesDepuis({ ...LIVRE, actives: true }, HORS).actives, true);
});

Deno.test("un fichier mal écrit lève", () => {
  for (
    const faux of [
      null,
      { ...LIVRE, jours: 0 },
      { ...LIVRE, entrees: "3" },
      { ...LIVRE, oeuf: undefined },
      { ...LIVRE, regions: null },
      { ...LIVRE, regions: [{ clef: "kanto", nom: "Kanto", marque: "de Kanto" }] },
      { ...LIVRE, regions: [{ clef: "alola", nom: "Alola", marque: "d'Ailleurs" }] },
    ]
  ) assertThrows(() => reglagesDepuis(faux, HORS), BrechesIllisibles);
  assertThrows(() => reglagesDepuis(LIVRE, {}), BrechesIllisibles);
});

Deno.test("les stades viennent de la faune, et rien ne se relit", async () => {
  let lus = 0;
  const b = new BrechesEnFichier(
    (u) => {
      lus += 1;
      return lire(u);
    },
    "",
    { stadeDe: (id) => Promise.resolve(id === 10103 ? 1 : 2) },
  );
  const r = await b.reglages();
  await b.reglages();
  assertEquals(lus, 2);
  assertEquals(r.regions[0].formes.find((f) => f.especeId === 10103)?.stade, 1);
});

Deno.test("LES VRAIS ŒUFS : une forme régionale à chaque fois, et la part tient avec le butin", async () => {
  const vraie = new FauneEnFichiers(lire, "");
  const r = await new BrechesEnFichier(lire, "", vraie).reglages();
  assertEquals(r.oeuf, 25);
  for (const region of r.regions) {
    const table = tableDesOeufs(region.formes);
    assertEquals(table.length >= 5, true, region.nom);
    for (const e of table) assertEquals(await vraie.prevolutionDe(e.especeId), null);
  }
  //  Jovial double les fossiles : il doit encore rester des Pokédollars.
  const t = await new ButinEnFichiers(lire, "").taux();
  const total = t.bredouille + 2 * (t.fossileEntier + t.morceauDeFossile) + t.objet +
    (t.ct ?? 0) + r.oeuf;
  assertEquals(total < 100, true, `${total}`);
});
