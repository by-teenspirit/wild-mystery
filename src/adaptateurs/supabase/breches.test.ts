import { assertEquals, assertRejects } from "@std/assert";
import { BrechesSupabase } from "./breches.ts";
import { AppelEchoue } from "./appel.ts";

const rend = (v: unknown) => new BrechesSupabase(() => Promise.resolve(v));
const T = { zones: [33], jours: 7, intervalle: 14 };
const E = { messageId: 1, sujetId: 2, joueurId: "j", zoneId: 33, entrees: 3 };

Deno.test("ce que la base rend se lit", async () => {
  assertEquals(await rend({ ouverte: true, region: "alola" }).tenir(T), "alola");
  assertEquals(await rend({ ouverte: false }).tenir(T), null);
  assertEquals(await rend({ entre: true, region: "hisui" }).entrer(E), {
    entre: true,
    region: "hisui",
  });
  assertEquals(await rend({ entre: false, raison: "PLUS_D_ENTREE" }).entrer(E), {
    entre: false,
    raison: "PLUS_D_ENTREE",
  });
});

Deno.test("une forme inattendue lève", async () => {
  for (const v of [null, {}, { ouverte: true, region: "kanto" }]) {
    await assertRejects(() => rend(v).tenir(T), AppelEchoue);
  }
  for (const v of [null, {}, { entre: true }]) {
    await assertRejects(() => rend(v).entrer(E), AppelEchoue);
  }
});
