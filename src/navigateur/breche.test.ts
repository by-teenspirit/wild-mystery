import { assertEquals } from "@std/assert";
import { brecheDepuis, motDesEntrees, reglagesDuForum, sontAllumees } from "./breche.ts";

const lire = async (nom: string) =>
  JSON.parse(await Deno.readTextFile(new URL(`../../data/${nom}`, import.meta.url)));
const LIVRE = await lire("breches.json");
const HORS = await lire("hors-nature.json");
const ALLUME = reglagesDuForum({ ...LIVRE, actives: true }, HORS)!;

Deno.test("TEL QUE LIVRÉ, LE FORUM NE SAIT PAS QU'ELLES EXISTENT", () => {
  assertEquals(sontAllumees(LIVRE), false);
  assertEquals(reglagesDuForum(LIVRE, HORS), null);
  for (const x of [null, "x", {}, { actives: "true" }]) assertEquals(sontAllumees(x), false);
});

Deno.test("allumées, chaque région a ses formes, sans son nom répété", () => {
  assertEquals(ALLUME.regions.map((r) => r.formes.length), [18, 16, 16]);
  assertEquals(ALLUME.regions[0].formes.find((f) => f.id === 10103)?.nom, "Goupix");
  assertEquals(reglagesDuForum({ ...LIVRE, actives: true }, null), null);
});

Deno.test("la brèche ouverte se lit, ou n'est pas", () => {
  const b = { region: "alola", zoneId: 33, fermeLe: "2027-01-03T00:05:00Z" };
  const vue = brecheDepuis({ ...b, prises: 1, attrapees: [10103, "x"] }, ALLUME)!;
  assertEquals([vue.region.nom, vue.prises, [...vue.attrapees]], ["Alola", 1, [10103]]);
  assertEquals(brecheDepuis(b, ALLUME)?.prises, null);
  for (
    const x of [null, 3, { ...b, region: "kanto" }, { ...b, fermeLe: "?" }, { region: "alola" }]
  ) {
    assertEquals(brecheDepuis(x, ALLUME), null);
  }
});

Deno.test("les entrées qui restent", () => {
  assertEquals(motDesEntrees(null, 3), { mot: "3 entrées par personnage", ouvert: true });
  assertEquals(motDesEntrees(1, 3).mot, "Il te reste 2 entrées sur 3");
  assertEquals(motDesEntrees(2, 3).mot, "Il te reste 1 entrée sur 3");
  assertEquals(motDesEntrees(3, 3).ouvert, false);
});
