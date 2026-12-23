import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import {
  especesDepuis,
  prixDepuis,
  RefugesEnFichier,
  RefugesIllisibles,
  sujetsDepuis,
} from "./refuges.ts";

const REFUGES = JSON.stringify({
  refuges: [{ sujetId: 215 }, { sujetId: 215 }],
  prix: { "1": 150, "2": 250, "3": 350 },
});
const STARTERS = JSON.stringify({ especes: [{ id: 4 }, { id: 7 }] });

Deno.test("LES SUJETS, LES PRIX ET LES ESPÈCES SE LISENT", async () => {
  const lus: string[] = [];
  const f = new RefugesEnFichier((url) => {
    lus.push(url);
    return Promise.resolve(url.endsWith("starters.json") ? STARTERS : REFUGES);
  }, "/r/");
  assertEquals(await f.sujets(), [215]);
  assertEquals(await f.prix(), { 1: 150, 2: 250, 3: 350 });
  assertEquals(await f.especes(), [4, 7]);
  assertEquals(lus, ["/r/data/refuges.json", "/r/data/refuges.json", "/r/data/starters.json"]);
});

Deno.test("UN FICHIER MAL ÉCRIT LÈVE, IL NE REND PAS UNE LISTE VIDE", async () => {
  for (const t of ["{", "[]", "null", "{}", '{"refuges":[{"sujetId":0}]}']) {
    assertThrows(() => sujetsDepuis(t), RefugesIllisibles, undefined, t);
  }
  for (const t of ["{}", '{"prix":{"1":150,"2":250}}', '{"prix":{"1":150,"2":-1,"3":3}}']) {
    assertThrows(() => prixDepuis(t), RefugesIllisibles, undefined, t);
  }
  for (const t of ["{}", '{"especes":[{"id":"4"}]}', '{"especes":[null]}']) {
    assertThrows(() => especesDepuis(t), RefugesIllisibles, undefined, t);
  }
  await assertRejects(
    () => new RefugesEnFichier(() => Promise.resolve("{")).sujets(),
    RefugesIllisibles,
  );
});

Deno.test("LE VRAI FICHIER DU DÉPÔT SE LIT", async () => {
  const f = new RefugesEnFichier((url) => Deno.readTextFile(url));
  assertEquals(await f.sujets(), [215]);
  assertEquals(Object.keys(await f.prix()), ["1", "2", "3"]);
  assertEquals((await f.especes()).length >= 24, true);
});
