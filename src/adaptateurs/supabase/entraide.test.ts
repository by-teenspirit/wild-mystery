import { assertEquals, assertRejects } from "@std/assert";
import { EntraideSupabase } from "./entraide.ts";

Deno.test("chaque compte part dans sa fonction, avec la forme que la base lit", async () => {
  const vus: [string, unknown][] = [];
  const e = new EntraideSupabase((nom, p) => {
    vus.push([nom, p]);
    return Promise.resolve(1);
  });
  const aide = {
    id: 1,
    auteurId: 4,
    pseudo: "Noor",
    demande: false,
    assezLong: true,
    cite: [],
  };
  await e.noterLesMessages(new Map([[4, 320]]));
  await e.noterLesBienvenues("j1", [8]);
  await e.noterLAide([aide]);
  await e.noterLesIdees([{ auteurId: 4, jour: "2026-12-27" }]);
  assertEquals(vus, [
    ["noter_les_messages", { membres: [{ forumUserId: 4, messages: 320 }] }],
    ["noter_les_bienvenues", { joueurId: "j1", sujets: [8] }],
    ["noter_l_aide", { messages: [aide] }],
    ["noter_les_idees", { messages: [{ auteurId: 4, jour: "2026-12-27" }] }],
  ]);
});

Deno.test("une réponse qui n'est pas un compte se dit", async () => {
  for (const faux of [null, "1", -1, 1.5]) {
    const e = new EntraideSupabase(() => Promise.resolve(faux));
    await assertRejects(() => e.noterLesIdees([]));
  }
});
