import { assertEquals, assertStringIncludes } from "@std/assert";
import { CompterLesReponses, DECALAGE_DES_REPONSES } from "./compter-les-reponses.ts";
import type { RpACompter } from "./ports.ts";

const long = "mot ".repeat(300);

function monter(
  sujets: readonly RpACompter[],
  messages: Record<number, { id: number; auteurId: number; corps: string }[] | Error>,
  journalMuet = false,
): {
  tache: CompterLesReponses;
  notes: { sujetId: number; ids: number[] }[];
  curseurs: Map<number, number>;
  journal: [string, number, readonly string[]][];
} {
  const notes: { sujetId: number; ids: number[] }[] = [];
  const curseurs = new Map<number, number>();
  const journal: [string, number, readonly string[]][] = [];
  const tache = new CompterLesReponses(
    {
      messagesDuSujet: (id) => {
        const m = messages[id];
        return m instanceof Error ? Promise.reject(m) : Promise.resolve(
          (m ?? []).map((x) => ({ ...x, auteurPseudo: "x", sujetId: id })) as never,
        );
      },
    },
    {
      aCompter: () => Promise.resolve(sujets),
      noter: (sujetId, m) => {
        notes.push({ sujetId, ids: m.map((x) => x.id) });
        return Promise.resolve(m.length);
      },
    },
    {
      ou: (k: number) => Promise.resolve(curseurs.get(k) ?? 0),
      avance: (k: number, v: number) => {
        curseurs.set(k, v);
        return Promise.resolve();
      },
    } as never,
    {
      dernierPassage: () => Promise.resolve(null),
      noter: (t, n, e) => {
        if (journalMuet) return Promise.reject(new Error("muet"));
        journal.push([t, n, e]);
        return Promise.resolve();
      },
    },
  );
  return { tache, notes, curseurs, journal };
}

Deno.test("seules les réponses de trois cents mots sont notées", async () => {
  const d = monter([{ sujetId: 7, depuis: 0, dernier: 12 }], {
    7: [{ id: 10, auteurId: 4, corps: long }, { id: 12, auteurId: 5, corps: "Court." }],
  });
  assertEquals(await d.tache.executer(), { sujets: 1, comptees: 1, erreurs: [] });
  assertEquals(d.notes, [{ sujetId: 7, ids: [10] }]);
  assertEquals(d.curseurs.get(DECALAGE_DES_REPONSES + 7), 12);
  assertEquals(d.journal, [["reponses", 1, []]]);
});

Deno.test("un dernier message supprimé n'arrête pas le curseur", async () => {
  const d = monter([{ sujetId: 7, depuis: 10, dernier: 20 }], {});
  await d.tache.executer();
  assertEquals(d.notes, []);
  assertEquals(d.curseurs.get(DECALAGE_DES_REPONSES + 7), 20);
});

Deno.test("un sujet illisible n'emporte pas les autres, et sera relu", async () => {
  const d = monter(
    [{ sujetId: 7, depuis: 0, dernier: 9 }, { sujetId: 8, depuis: 0, dernier: 11 }],
    { 7: new Error("403"), 8: [{ id: 11, auteurId: 4, corps: long }] },
  );
  const r = await d.tache.executer();
  assertEquals([r.sujets, r.comptees], [1, 1]);
  assertStringIncludes(r.erreurs[0], "t7");
  assertEquals(d.curseurs.has(DECALAGE_DES_REPONSES + 7), false);
});

Deno.test("une base ou un journal muets se disent, et rien ne lève", async () => {
  const d = monter([], {}, true);
  assertStringIncludes((await d.tache.executer()).erreurs[0], "non journalisé");
  const casse = new CompterLesReponses(
    { messagesDuSujet: () => Promise.resolve([]) },
    { aCompter: () => Promise.reject(new Error("base")), noter: () => Promise.resolve(0) },
    {} as never,
    { dernierPassage: () => Promise.resolve(null), noter: () => Promise.resolve() },
  );
  assertStringIncludes((await casse.executer()).erreurs[0], "base");
});
