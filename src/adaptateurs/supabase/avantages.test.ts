import { assertEquals, assertRejects } from "@std/assert";
import { AvantagesSupabase } from "./avantages.ts";
import { AppelEchoue } from "./appel.ts";

const rend = (v: unknown) => new AvantagesSupabase(() => Promise.resolve(v));
const Q = { sujetId: 1, joueurId: "j", messageId: 7, nature: "hardi" as const };

Deno.test("ce que la base rend se lit", async () => {
  assertEquals(await rend({ nature: "hardi" }).natureDe("j"), "hardi");
  assertEquals(await rend({ nature: null }).natureDe("j"), null);
  assertEquals(await rend({ disponible: false }).disponible(Q), false);
  assertEquals(await rend([{ nature: "brave", detail: { pokemon: "Onix" } }]).duMessage(7), [
    { nature: "brave", detail: { pokemon: "Onix" } },
  ]);
  assertEquals(
    await rend([{ joueurId: "j", pseudo: "Jake", nature: null, types: ["feu"] }]).duSujet(1),
    [{ joueurId: "j", pseudo: "Jake", nature: null, types: ["feu"] }],
  );
});

Deno.test("noter envoie la prise et le détail", async () => {
  const vus: unknown[] = [];
  await new AvantagesSupabase((nom, p) => {
    vus.push([nom, p]);
    return Promise.resolve({ note: true });
  }).noter(Q, { trouve: true });
  assertEquals(vus, [["noter_un_avantage", { ...Q, detail: { trouve: true } }]]);
});

Deno.test("une forme inattendue lève", async () => {
  await assertRejects(() => rend({ nature: "ho-oh" }).natureDe("j"), AppelEchoue);
  await assertRejects(() => rend({}).disponible(Q), AppelEchoue);
  await assertRejects(() => rend({}).duMessage(7), AppelEchoue);
});
