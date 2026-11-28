import { assert, assertEquals } from "@std/assert";
import { SuivreLeStaff, TACHE } from "./suivre-le-staff.ts";
import type {
  JournalDeReleve,
  LecteurDesAdministrateurs,
  Staff,
  StaffSynchronise,
} from "./ports.ts";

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

function groupeDouble(
  gens: ReadonlyMap<number, string> | Error,
): LecteurDesAdministrateurs {
  return {
    administrateursDuForum: () =>
      gens instanceof Error ? Promise.reject(gens) : Promise.resolve(gens),
  };
}

function staffDouble(
  rendu: StaffSynchronise = { entres: [], sortis: [], total: 0 },
): Staff & { recu: (ReadonlyMap<number, string>)[] } {
  const recu: (ReadonlyMap<number, string>)[] = [];
  return {
    recu,
    remplacer: (gens) => {
      recu.push(gens);
      return Promise.resolve(rendu);
    },
  };
}

const SIX = new Map([
  [1, "Arceus"],
  [3, "Maître du Jeu"],
  [4, "Jake Dalziel"],
  [5, "Erin Kavanagh"],
  [6, "Xaden Dalziel"],
  [7, "Winifred Sainclair"],
]);

Deno.test("le groupe du forum est recopié tel quel", () => {
  const staff = staffDouble();
  return new SuivreLeStaff(groupeDouble(SIX), staff, journalDouble())
    .executer()
    .then(() => assertEquals(staff.recu, [SIX]));
});

Deno.test("un passage sans changement note zéro", async () => {
  const journal = journalDouble();
  const passage = await new SuivreLeStaff(
    groupeDouble(SIX),
    staffDouble({ entres: [], sortis: [], total: 6 }),
    journal,
  ).executer();

  assertEquals(passage.total, 6);
  assertEquals(journal.lignes, [{ tache: TACHE, traites: 0, erreurs: [] }]);
});

Deno.test("une entrée et une sortie sont nommées au journal", async () => {
  //  Un droit qui apparaît ou disparaît sans trace est un droit qu'on
  //  ne peut pas auditer.
  const journal = journalDouble();
  await new SuivreLeStaff(
    groupeDouble(SIX),
    staffDouble({ entres: ["Ozias"], sortis: ["mangue."], total: 6 }),
    journal,
  ).executer();

  assertEquals(journal.lignes[0].traites, 2);
  assert(journal.lignes[0].erreurs.includes("entrée au staff : Ozias"));
  assert(journal.lignes[0].erreurs.includes("sortie du staff : mangue."));
});

Deno.test("un groupe vide n'est JAMAIS appliqué", async () => {
  //  Le forum tombe, le gabarit change, la page répond 200 avec un
  //  corps vide : on retirerait ses droits à tout le monde, en silence,
  //  à trois heures du matin.
  const staff = staffDouble();
  const journal = journalDouble();

  const passage = await new SuivreLeStaff(
    groupeDouble(new Map()),
    staff,
    journal,
  ).executer();

  assertEquals(staff.recu, []);
  assert(passage.erreurs.some((e) => e.includes("revenu vide")));
  assert(passage.erreurs.some((e) => e.includes("droits laissés en place")));
});

Deno.test("une page en panne laisse les droits en place", async () => {
  const staff = staffDouble();
  const passage = await new SuivreLeStaff(
    groupeDouble(new Error("HTTP 503")),
    staff,
    journalDouble(),
  ).executer();

  assertEquals(staff.recu, []);
  assertEquals(passage.total, 0);
  assert(passage.erreurs.some((e) => e.includes("503")));
});

Deno.test("le journal est écrit même quand la lecture a échoué", async () => {
  //  Un passage muet est pire qu'un passage en erreur : personne ne
  //  sait que la tâche a tourné.
  const journal = journalDouble();
  await new SuivreLeStaff(
    groupeDouble(new Error("boum")),
    staffDouble(),
    journal,
  ).executer();

  assertEquals(journal.lignes.length, 1);
  assertEquals(journal.lignes[0].tache, TACHE);
  assertEquals(journal.lignes[0].erreurs.length, 1);
});

Deno.test("une panne d'écriture ne fait pas échouer la relève", async () => {
  const casse: Staff = {
    remplacer: () => Promise.reject(new Error("LISTE_VIDE")),
  };
  const passage = await new SuivreLeStaff(
    groupeDouble(SIX),
    casse,
    journalDouble(),
  ).executer();

  assertEquals(passage.total, 0);
  assert(passage.erreurs.some((e) => e.includes("LISTE_VIDE")));
});
