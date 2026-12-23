import { assertEquals } from "@std/assert";
import { zonesDuTirage } from "./zones-du-tirage.ts";
import type { Faune, ZoneSauvage } from "./ports.ts";

Deno.test("UNE TABLE PAR ZONE QUI A UNE FAUNE, À SA PREMIÈRE CONDITION", async () => {
  const lues: string[] = [];
  const faune = {
    zonesSauvages: () =>
      Promise.resolve(
        [
          { forumId: 100, palier: 1, aUneFaune: true },
          { forumId: 101, palier: 2, aUneFaune: false },
          { forumId: 102, palier: 3, aUneFaune: true },
        ] as unknown as readonly ZoneSauvage[],
      ),
    conditionsDe: (id: number) => Promise.resolve(id === 102 ? [] : ["jour", "nuit"]),
    tableDe: (id: number, c: string) => {
      lues.push(`${id}:${c}`);
      return Promise.resolve([
        {
          especeId: id,
          pourcentage: 100,
          niveauMin: 1,
          niveauMax: 5,
          rarete: "commun" as const,
        },
      ]);
    },
  } as unknown as Faune;
  const z = await zonesDuTirage(faune);
  assertEquals(z.map((x) => [x.palier, x.table[0].especeId]), [[1, 100]]);
  assertEquals(lues, ["100:jour"]);
});
