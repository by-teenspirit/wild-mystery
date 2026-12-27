import { assertEquals, assertRejects } from "@std/assert";
import { AppelEchoue } from "./appel.ts";
import { ReponsesDeRpSupabase } from "./reponses-de-rp.ts";

const avec = (r: unknown) => new ReponsesDeRpSupabase(() => Promise.resolve(r));

Deno.test("les sujets à compter se lisent", async () => {
  const s = { sujetId: 7, depuis: 0, dernier: 12 };
  assertEquals(await avec([s]).aCompter(10), [s]);
  assertEquals(await avec(3).noter(7, []), 3);
});

Deno.test("une réponse illisible lève", async () => {
  for (const r of [null, [null], [{ sujetId: "7", depuis: 0, dernier: 1 }]]) {
    await assertRejects(() => avec(r).aCompter(10), AppelEchoue);
  }
  await assertRejects(() => avec("3").noter(7, []), AppelEchoue);
});
