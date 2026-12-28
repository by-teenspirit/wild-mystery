import { assertEquals } from "@std/assert";
import { TenirLesBreches } from "./tenir-les-breches.ts";
import type { ReglagesDesBreches, ZoneSauvage } from "./ports.ts";

const zone = (forumId: number, palier: 1 | 2 | 3, aUneFaune = true) =>
  ({ forumId, nom: `z${forumId}`, palier, aUneFaune }) as ZoneSauvage;

// deno-lint-ignore explicit-function-return-type
function banc(actives: boolean, tombe = false) {
  const demandes: unknown[] = [];
  const notes: string[] = [];
  const tache = new TenirLesBreches(
    {
      reglages: () =>
        Promise.resolve(
          {
            actives,
            jours: 7,
            intervalle: 14,
            entrees: 3,
            oeuf: 25,
            regions: [],
          } as ReglagesDesBreches,
        ),
    },
    {
      zonesSauvages: () =>
        Promise.resolve([zone(9, 1), zone(33, 1), zone(50, 2), zone(51, 1, false)]),
    },
    {
      tenir: (q) => {
        demandes.push(q);
        return tombe ? Promise.reject(new Error("base muette")) : Promise.resolve("alola");
      },
      entrer: () => Promise.reject(new Error("personne n'entre ici")),
    },
    {
      dernierPassage: () => Promise.resolve(null),
      noter: (t) => {
        notes.push(t);
        return Promise.resolve();
      },
    },
  );
  return { tache, demandes, notes };
}

Deno.test("ÉTEINTES, LA RELÈVE NE DEMANDE RIEN", async () => {
  const b = banc(false);
  assertEquals(await b.tache.executer(), { ouverte: null, erreurs: [] });
  assertEquals([b.demandes.length, b.notes.length], [0, 0]);
});

Deno.test("allumées, elle ne propose que les zones faciles", async () => {
  const b = banc(true);
  assertEquals((await b.tache.executer()).ouverte, "alola");
  assertEquals(b.demandes, [{ zones: [9, 33], jours: 7, intervalle: 14 }]);
  assertEquals(b.notes, ["breches"]);
});

Deno.test("elle ne lève jamais", async () => {
  assertEquals((await banc(true, true).tache.executer()).erreurs, ["brèches : base muette"]);
});
