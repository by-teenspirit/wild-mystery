import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { miraclesDepuis, MiraclesEnFichier, MiraclesIllisibles } from "./miracles.ts";

Deno.test("LE VRAI FICHIER NOMME t93", async () => {
  const lire = (u: string) => Deno.readTextFile(new URL(`../../../${u}`, import.meta.url));
  assertEquals(await new MiraclesEnFichier(lire).sujets(), [93]);
});

Deno.test("la racine précède le chemin, et un sujet écrit deux fois n'est lu qu'une fois", async () => {
  const vus: string[] = [];
  const lire = (u: string) => {
    vus.push(u);
    return Promise.resolve('{"miracles":[{"sujetId":93},{"sujetId":93},{"sujetId":7}]}');
  };
  assertEquals(await new MiraclesEnFichier(lire, "https://exemple.test/").sujets(), [93, 7]);
  assertEquals(vus, ["https://exemple.test/data/miracles.json"]);
});

Deno.test("UN FICHIER MAL ÉCRIT LÈVE, il ne rend pas une liste vide", () => {
  for (const t of ["", "[]", "{}", '{"miracles":[{}]}', '{"miracles":[{"sujetId":"93"}]}']) {
    assertThrows(() => miraclesDepuis(t), MiraclesIllisibles);
  }
});

Deno.test("un fichier absent remonte", async () => {
  await assertRejects(() =>
    new MiraclesEnFichier(() => Promise.reject(new Error("404"))).sujets()
  );
});
