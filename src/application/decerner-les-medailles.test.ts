// ════════════════════════════════════════════════════════════════════
//  Tâche 10. Ce qui se teste sans base : ce que la tâche fait de ce que
//  la fonction SQL lui rend, et ce qu'elle écrit au journal.
//
//  Le comptage, lui, est en SQL (migration 0073). Le doubler ici en
//  TypeScript serait écrire les dix-neuf mesures une seconde fois, et
//  c'est exactement ce que la 0073 évite.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { DecernerLesMedailles, TACHE } from "./decerner-les-medailles.ts";
import type { JournalDeReleve, MedailleDecernee, Medailles } from "./ports.ts";

type LigneDeJournal = {
  tache: string;
  traites: number;
  erreurs: readonly string[];
};

function journalDouble(): JournalDeReleve & { lignes: LigneDeJournal[] } {
  const lignes: LigneDeJournal[] = [];
  return {
    lignes,
    dernierPassage: () => Promise.resolve(null),
    noter: (tache, traites, erreurs) => {
      lignes.push({ tache, traites, erreurs });
      return Promise.resolve();
    },
  };
}

function medaillesDouble(p: Partial<Medailles> = {}): Medailles {
  return {
    balayer: () => Promise.resolve([]),
    sansCompteur: () => Promise.resolve([]),
    ...p,
  };
}

const ALIX: MedailleDecernee = {
  joueurId: "aaaa0000-0000-0000-0000-000000000002",
  medaille: "petit-collectionneur",
};
const MINA: MedailleDecernee = {
  joueurId: "aaaa0000-0000-0000-0000-000000000003",
  medaille: "premiers-mots",
};

Deno.test("rien à décerner : la liste est vide et le journal note zéro", async () => {
  const journal = journalDouble();

  const passage = await new DecernerLesMedailles(medaillesDouble(), journal)
    .executer();

  assertEquals(passage.decernees, []);
  assertEquals(passage.erreurs, []);
  assertEquals(journal.lignes, [{ tache: TACHE, traites: 0, erreurs: [] }]);
});

Deno.test("ce qui tombe est rendu nominativement et compté au journal", async () => {
  const journal = journalDouble();
  const medailles = medaillesDouble({
    balayer: () => Promise.resolve([ALIX, MINA]),
  });

  const passage = await new DecernerLesMedailles(medailles, journal).executer();

  assertEquals(passage.decernees, [ALIX, MINA]);
  assertEquals(journal.lignes[0].traites, 2);
});

Deno.test("une mesure sans compteur se dit, et ne bloque pas le balayage", async () => {
  //  LA PANNE QUI NE FAIT PAS DE BRUIT. Une médaille dont la mesure
  //  n'existe nulle part ne tombe jamais, en silence. Mais elle ne doit
  //  pas priver les cinquante autres de leur chute.
  const journal = journalDouble();
  const medailles = medaillesDouble({
    sansCompteur: () => Promise.resolve(["zones_visitees"]),
    balayer: () => Promise.resolve([ALIX]),
  });

  const passage = await new DecernerLesMedailles(medailles, journal).executer();

  assertEquals(passage.decernees, [ALIX]);
  assert(passage.erreurs.some((e) => e.includes("zones_visitees")));
  assert(passage.erreurs.some((e) => e.includes("ne tomberont jamais")));
  assertEquals(journal.lignes[0].traites, 1);
});

Deno.test("un balayage en panne ne fait pas échouer la relève", async () => {
  //  `decerner()` est idempotente : le prochain passage rattrape
  //  exactement ce qui manque. Lever ici coûterait les neuf autres
  //  tâches pour une médaille en retard de cinq minutes.
  const journal = journalDouble();
  const medailles = medaillesDouble({
    balayer: () => Promise.reject(new Error("timeout")),
  });

  const passage = await new DecernerLesMedailles(medailles, journal).executer();

  assertEquals(passage.decernees, []);
  assert(passage.erreurs.some((e) => e.includes("balayage")));
  assertEquals(journal.lignes, [{
    tache: TACHE,
    traites: 0,
    erreurs: passage.erreurs,
  }]);
});

Deno.test("un contrôle en panne ne fait pas échouer le balayage", async () => {
  const journal = journalDouble();
  const medailles = medaillesDouble({
    sansCompteur: () => Promise.reject(new Error("timeout")),
    balayer: () => Promise.resolve([MINA]),
  });

  const passage = await new DecernerLesMedailles(medailles, journal).executer();

  assertEquals(passage.decernees, [MINA]);
  assert(passage.erreurs.some((e) => e.includes("contrôle des compteurs")));
});

Deno.test("le journal est écrit même quand tout a échoué", async () => {
  //  Un passage muet est pire qu'un passage en erreur : personne ne
  //  sait que la tâche a tourné.
  const journal = journalDouble();
  const medailles = medaillesDouble({
    sansCompteur: () => Promise.reject(new Error("a")),
    balayer: () => Promise.reject(new Error("b")),
  });

  await new DecernerLesMedailles(medailles, journal).executer();

  assertEquals(journal.lignes.length, 1);
  assertEquals(journal.lignes[0].erreurs.length, 2);
});
