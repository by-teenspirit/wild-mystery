import { assertEquals } from "@std/assert";
import { CompterLEntraide, DECALAGE_DE_L_ENTRAIDE } from "./compter-l-entraide.ts";
import type { JournalDeReleve, MessageDAide, RegistreDEntraide } from "./ports.ts";

const LONG = "Commence par le groupe, puis choisis ton Pokémon : ".repeat(3);
type Brut = { id: number; auteurId: number; auteurPseudo: string; corps: string };
const m = (id: number, auteurId: number, corps: string): Brut => ({
  id,
  auteurId,
  auteurPseudo: `u${auteurId}`,
  corps,
});

// deno-lint-ignore explicit-function-return-type
function banc(sujets: Record<number, Brut[]>, p: { dernier?: Date; muette?: boolean } = {}) {
  const curseurs = new Map<number, number>();
  const aides: MessageDAide[][] = [];
  const idees: { auteurId: number; jour: string }[][] = [];
  const notes: number[] = [];
  const registre: RegistreDEntraide = {
    noterLesMessages: () => Promise.resolve(0),
    noterLesBienvenues: () => Promise.resolve(0),
    noterLAide: (x) => {
      if (p.muette) return Promise.reject(new Error("base muette"));
      aides.push([...x]);
      return Promise.resolve(1);
    },
    noterLesIdees: (x) => {
      idees.push([...x]);
      return Promise.resolve(x.length);
    },
  };
  const journal: JournalDeReleve = {
    dernierPassage: () => Promise.resolve(p.dernier ?? null),
    noter: (_t, n) => {
      notes.push(n);
      return Promise.resolve();
    },
  };
  const tache = new CompterLEntraide(
    {
      messagesDuSujet: (s, d) =>
        Promise.resolve((sujets[s] ?? []).filter((x) => x.id > d) as never),
    },
    registre,
    {
      ou: (s) => Promise.resolve(curseurs.get(s) ?? 0),
      avance: (s, d) => {
        curseurs.set(s, d);
        return Promise.resolve();
      },
    },
    journal,
    { maintenant: () => new Date("2026-12-27T23:30:00Z") },
  );
  return { tache, curseurs, aides, idees, notes };
}

const DEMANDE = "J'ai besoin d'aide pour lancer mon perso";

Deno.test("LE MODE D'EMPLOI DU SUJET N'EST PAS UNE DEMANDE D'AIDE", async () => {
  const b = banc({ 999: [m(1, 1, DEMANDE), m(2, 5, DEMANDE), m(3, 4, LONG)] });
  const p = await b.tache.executer();
  assertEquals(p.erreurs, []);
  assertEquals(b.aides[0].map((x) => [x.id, x.demande, x.assezLong]), [
    [2, true, false],
    [3, false, true],
  ]);
  assertEquals(b.curseurs.get(DECALAGE_DE_L_ENTRAIDE + 999), 3);
});

Deno.test("au passage suivant, seul le neuf est lu, et tout le neuf", async () => {
  const sujets = { 999: [m(1, 1, DEMANDE)] };
  const b = banc(sujets);
  await b.tache.executer();
  assertEquals(b.aides.length, 0);
  sujets[999].push(m(8, 5, DEMANDE));
  await b.tache.executer();
  assertEquals(b.aides[0].map((x) => x.id), [8]);
});

Deno.test("les idées viennent des deux sujets, au jour de Paris", async () => {
  const b = banc({
    995: [m(1, 1, "mode d'emploi"), m(2, 4, LONG), m(3, 5, "merci")],
    997: [m(4, 1, "mode d'emploi"), m(5, 5, LONG)],
  });
  const p = await b.tache.executer();
  assertEquals(b.idees, [
    [{ auteurId: 4, jour: "2026-12-28" }],
    [{ auteurId: 5, jour: "2026-12-28" }],
  ]);
  assertEquals([p.idees, b.notes], [2, [2]]);
});

Deno.test("UNE BASE MUETTE NE FAIT PAS AVANCER LE CURSEUR", async () => {
  const b = banc({ 999: [m(1, 1, DEMANDE), m(2, 5, DEMANDE)] }, { muette: true });
  const p = await b.tache.executer();
  assertEquals(p.erreurs.length, 1);
  assertEquals(b.curseurs.has(DECALAGE_DE_L_ENTRAIDE + 999), false);
});

Deno.test("elle ne tourne qu'une fois par heure", async () => {
  const b = banc({ 999: [m(1, 1, DEMANDE), m(2, 5, LONG)] }, {
    dernier: new Date("2026-12-27T23:00:00Z"),
  });
  assertEquals((await b.tache.executer()).tourne, false);
  assertEquals(b.aides.length, 0);
});
