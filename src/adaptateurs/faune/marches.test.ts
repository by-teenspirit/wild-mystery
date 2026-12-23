import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { marchesDepuis, MarchesEnFichier, MarchesIllisibles } from "./marches.ts";

Deno.test("LE VRAI FICHIER NOMME t92", async () => {
  const lire = (u: string) => Deno.readTextFile(new URL(`../../../${u}`, import.meta.url));
  assertEquals(await new MarchesEnFichier(lire).sujets(), [92]);
});

Deno.test("un sujet écrit deux fois n'est lu qu'une fois", () => {
  assertEquals(marchesDepuis('{"marches":[{"sujetId":92},{"sujetId":92},{"sujetId":7}]}'), [
    92,
    7,
  ]);
});

Deno.test("UN FICHIER MAL ÉCRIT LÈVE, il ne rend pas une liste vide", () => {
  for (const t of ["", "[]", "{}", '{"marches":[{}]}', '{"marches":[{"sujetId":"92"}]}']) {
    assertThrows(() => marchesDepuis(t), MarchesIllisibles);
  }
});

Deno.test("un fichier absent remonte", async () => {
  await assertRejects(() =>
    new MarchesEnFichier(() => Promise.reject(new Error("404"))).sujets()
  );
});
