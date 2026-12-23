import { assertEquals } from "@std/assert";
import type {
  JournalDeReleve,
  ModerateurSurForum,
  SujetAVerrouiller,
  VerrousEnAttente,
} from "./ports.ts";
import {
  MARQUE_DE_CLOTURE,
  titreMarque,
  VerrouillerLesSujets,
} from "./verrouiller-les-sujets.ts";

class File implements VerrousEnAttente {
  verrouilles: number[] = [];
  echecs = new Map<number, number>();
  constructor(public sujets: SujetAVerrouiller[]) {}
  aVerrouiller(combien: number): Promise<readonly SujetAVerrouiller[]> {
    return Promise.resolve(this.sujets.slice(0, combien));
  }
  verrouille(sujetId: number): Promise<void> {
    this.verrouilles.push(sujetId);
    return Promise.resolve();
  }
  echoue(sujetId: number): Promise<number> {
    const n = (this.echecs.get(sujetId) ?? 0) + 1;
    this.echecs.set(sujetId, n);
    return Promise.resolve(n);
  }
}

class Forum implements ModerateurSurForum {
  gestes: string[] = [];
  constructor(private readonly refuse: ReadonlySet<string> = new Set()) {}
  marquerLeTitre(sujetId: number, messageId: number, marque: string): Promise<void> {
    if (this.refuse.has(`titre ${sujetId}`)) return Promise.reject(new Error("formulaire"));
    this.gestes.push(`titre ${sujetId} par ${messageId} ${marque}`);
    return Promise.resolve();
  }
  verrouiller(sujetId: number): Promise<void> {
    if (this.refuse.has(`verrou ${sujetId}`)) return Promise.reject(new Error("pas le droit"));
    this.gestes.push(`verrou ${sujetId}`);
    return Promise.resolve();
  }
}

class Journal implements JournalDeReleve {
  notes: [string, number, readonly string[]][] = [];
  dernierPassage(): Promise<Date | null> {
    return Promise.resolve(null);
  }
  noter(tache: string, traites: number, erreurs: readonly string[]): Promise<void> {
    this.notes.push([tache, traites, erreurs]);
    return Promise.resolve();
  }
}

Deno.test("LE TITRE D'ABORD, PUIS LE VERROU, puis la base le note", async () => {
  const file = new File([{ sujetId: 1033, messageId: 15869, essais: 0 }]);
  const forum = new Forum();
  const journal = new Journal();
  const r = await new VerrouillerLesSujets(file, forum, journal).executer();
  assertEquals(forum.gestes, [`titre 1033 par 15869 ${MARQUE_DE_CLOTURE}`, "verrou 1033"]);
  assertEquals(file.verrouilles, [1033]);
  assertEquals(r, { verrouilles: [1033], erreurs: [] });
  assertEquals(journal.notes, [["verrous", 1, []]]);
});

Deno.test("UN VERROU REFUSÉ SE COMPTE, le sujet reste en file, les autres passent", async () => {
  const file = new File([
    { sujetId: 1, messageId: 11, essais: 0 },
    { sujetId: 2, messageId: 22, essais: 0 },
  ]);
  const forum = new Forum(new Set(["verrou 1"]));
  const r = await new VerrouillerLesSujets(file, forum, new Journal()).executer();
  assertEquals(file.verrouilles, [2]);
  assertEquals(file.echecs.get(1), 1);
  assertEquals(r.verrouilles, [2]);
  assertEquals(r.erreurs.length, 1);
  assertEquals(
    r.erreurs[0].startsWith("verrou du sujet 1 (essai 1) : Error : pas le droit"),
    true,
  );
});

Deno.test("UN TITRE QUI NE SE CHANGE PAS NE LAISSE PAS VERROUILLER : le staff garderait un sujet sans tag", async () => {
  const file = new File([{ sujetId: 3, messageId: 33, essais: 0 }]);
  const forum = new Forum(new Set(["titre 3"]));
  await new VerrouillerLesSujets(file, forum, new Journal()).executer();
  assertEquals(forum.gestes, []);
  assertEquals(file.verrouilles, []);
});

Deno.test("la file est bornée", async () => {
  const sujets = Array.from(
    { length: 5 },
    (_, k) => ({ sujetId: k + 1, messageId: k, essais: 0 }),
  );
  const file = new File(sujets);
  await new VerrouillerLesSujets(file, new Forum(), new Journal(), 2).executer();
  assertEquals(file.verrouilles, [1, 2]);
});

Deno.test("LA MARQUE NE SE POSE QU'UNE FOIS, même tapée à la main sans accent", () => {
  assertEquals(titreMarque("test fouille new"), "[Clôturé] test fouille new");
  assertEquals(titreMarque("[Clôturé] test"), "[Clôturé] test");
  assertEquals(titreMarque("[cloture] test"), "[cloture] test");
  assertEquals(titreMarque("  [CLÔTURÉ]  test "), "[CLÔTURÉ]  test");
  assertEquals(titreMarque("La forêt", "[Fini]"), "[Fini] La forêt");
});
