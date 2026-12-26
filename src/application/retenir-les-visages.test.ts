import { assertEquals } from "@std/assert";
import { RetenirLesVisages, TACHE } from "./retenir-les-visages.ts";
import type {
  JournalDeReleve,
  LecteurDesPresentations,
  PresentationsDuForum,
  RegistreDesVisages,
  VisagesSuivis,
} from "./ports.ts";

type LigneDeJournal = { tache: string; traites: number; erreurs: readonly string[] };

function journalDouble(): { journal: JournalDeReleve; lignes: LigneDeJournal[] } {
  const lignes: LigneDeJournal[] = [];
  const journal: JournalDeReleve = {
    dernierPassage: () => Promise.resolve(null),
    noter: (tache, traites, erreurs) => {
      lignes.push({ tache, traites, erreurs });
      return Promise.resolve();
    },
  };
  return { journal, lignes };
}

const forum = (rendu: PresentationsDuForum | Error): LecteurDesPresentations => ({
  presentationsDuForum: () =>
    rendu instanceof Error ? Promise.reject(rendu) : Promise.resolve(rendu),
});

function registreDouble(
  rendu: VisagesSuivis | Error,
): { registre: RegistreDesVisages; recu: PresentationsDuForum[] } {
  const recu: PresentationsDuForum[] = [];
  const registre: RegistreDesVisages = {
    suivre: (p) => {
      recu.push(p);
      return rendu instanceof Error ? Promise.reject(rendu) : Promise.resolve(rendu);
    },
  };
  return { registre, recu };
}

const LUES: PresentationsDuForum = {
  enCours: [{
    sujetId: 1040,
    forumUserId: 12,
    personnage: "Lou Ferreri",
    faceclaim: "Ruaridh Mollica",
    ville: "Port-Amarée",
    typeDeLogement: "Maison",
    numeroDeLogement: 7,
  }],
  validees: [1015],
  auteursDesValidees: [{ sujetId: 1015, forumUserId: 4 }],
  illisibles: [1041],
};
const RIEN: VisagesSuivis = { retenus: [], liberes: [], refuses: [] };

Deno.test("tout ce qui a été lu part au registre, tel quel", async () => {
  const { registre, recu } = registreDouble(RIEN);
  const passage = await new RetenirLesVisages(forum(LUES), registre, journalDouble().journal)
    .executer();
  assertEquals(recu, [LUES]);
  assertEquals(passage.presentations, 1);
});

Deno.test("le journal nomme les visages, et compte ce qui a bougé", async () => {
  const { journal, lignes } = journalDouble();
  const { registre } = registreDouble({
    retenus: ["Barry Keoghan"],
    liberes: ["Ruaridh Mollica"],
    refuses: ["Finn Cole"],
  });
  await new RetenirLesVisages(forum({ ...LUES, illisibles: [] }), registre, journal).executer();
  assertEquals(lignes, [{
    tache: TACHE,
    traites: 2,
    erreurs: [
      "visage retenu : Barry Keoghan",
      "visage libéré : Ruaridh Mollica",
      "visage déjà pris : Finn Cole",
    ],
  }]);
});

Deno.test("UNE SECTION ILLISIBLE NE TOUCHE PAS AU REGISTRE", async () => {
  const { registre, recu } = registreDouble(RIEN);
  const passage = await new RetenirLesVisages(
    forum(new Error("/f7- fermée")),
    registre,
    journalDouble().journal,
  ).executer();
  assertEquals(recu, []);
  assertEquals(passage.erreurs, ["présentations : /f7- fermée"]);
});

Deno.test("un sujet illisible se dit, et n'arrête pas les autres", async () => {
  const { registre, recu } = registreDouble(RIEN);
  const passage = await new RetenirLesVisages(forum(LUES), registre, journalDouble().journal)
    .executer();
  assertEquals(recu.length, 1);
  assertEquals(passage.erreurs, ["présentation t1041 illisible"]);
});

Deno.test("une base qui refuse n'arrête pas la relève", async () => {
  const { registre } = registreDouble(new Error("LISTE_ABSENTE"));
  const { journal, lignes } = journalDouble();
  const passage = await new RetenirLesVisages(forum(LUES), registre, journal).executer();
  assertEquals(passage.retenus, []);
  assertEquals(lignes[0].traites, 0);
  assertEquals(lignes[0].erreurs, ["présentations : LISTE_ABSENTE"]);
});
