import { assertEquals } from "@std/assert";
import { etatDuSprint, fondre, lireLAtelier, ranger, sprintsOuverts } from "./atelier-chat.ts";

const M = (
  id: number,
  auteur: string,
  minute: number,
  extra: Record<string, unknown> = {},
) => ({
  id,
  auteur,
  pseudo: auteur === "a" ? "Jake" : auteur === "b" ? "Noor" : "Erin",
  genre: "mot",
  texte: `message ${id}`,
  sprintId: null,
  mots: null,
  le: new Date(Date.UTC(2026, 11, 28, 15, minute)).toISOString(),
  ...extra,
});

Deno.test("chat — ce que la base rend est remis d'aplomb", () => {
  const a = lireLAtelier({
    salon: "general",
    mots: [M(1, "a", 0), { id: "x" }],
    sprints: [{
      id: 3,
      pseudo: "Noor",
      debut: "2026-12-28T15:00:00Z",
      fin: "2026-12-28T15:30:00Z",
      minutes: 30,
      sprinteurs: [{ joueurId: "b", pseudo: "Noor", mots: null }],
    }],
    salons: [],
    trouves: [],
  });
  assertEquals(a?.mots.length, 1);
  assertEquals(a!.sprints[0].fin - a!.sprints[0].debut, 30 * 60_000);
  assertEquals(lireLAtelier({ erreur: "pas-de-personnage" }), null);
});

Deno.test("chat — les nouveaux messages s'ajoutent sans doublon, et le vieux s'oublie", () => {
  const maintenant = Date.UTC(2026, 11, 28, 16, 0);
  const vieux = {
    ...lireLAtelier({ mots: [M(1, "a", 0)] })!.mots[0],
    le: new Date(maintenant - 25 * 3600_000).toISOString(),
  };
  const deux = lireLAtelier({ mots: [M(2, "b", 1), M(3, "a", 2)] })!.mots;
  assertEquals(fondre([vieux, deux[0]], deux, maintenant).map((m) => m.id), [2, 3]);
});

Deno.test("chat — un message qui suit le même auteur ne répète pas le nom", () => {
  const l = ranger(
    lireLAtelier({ mots: [M(1, "a", 0), M(2, "a", 2), M(3, "b", 3), M(4, "a", 30)] })!.mots,
  );
  assertEquals(l.map((x) => x.genre === "mot" ? x.suite : null), [false, true, false, false]);
});

Deno.test("chat — les mots de fin d'un sprint deviennent un classement, du plus au moins", () => {
  const l = ranger(
    lireLAtelier({
      mots: [
        M(1, "b", 0, { genre: "sprint", sprintId: 7, texte: "Noor lance un sprint" }),
        M(2, "a", 31, { genre: "sprint", sprintId: 7, mots: 312 }),
        M(3, "c", 31, { texte: "bravo" }),
        M(4, "b", 32, { genre: "sprint", sprintId: 7, mots: 486 }),
      ],
    })!.mots,
  );
  assertEquals(l.map((x) => x.genre), ["lancement", "classement", "mot"]);
  const c = l[1];
  assertEquals(c.genre === "classement" ? c.resultats.map((r) => [r.pseudo, r.mots]) : [], [[
    "Noor",
    486,
  ], ["Jake", 312]]);
});

Deno.test("chat — un sprint : à venir, en cours, fini ; les ouverts du plus proche au plus loin", () => {
  const s = (id: number, debut: number, fin: number) => ({
    id,
    lancePar: "",
    pseudo: "",
    debut,
    fin,
    minutes: 0,
    sprinteurs: [],
  });
  assertEquals(etatDuSprint(s(1, 100, 200), 50), "a-venir");
  assertEquals(etatDuSprint(s(1, 100, 200), 150), "en-cours");
  assertEquals(etatDuSprint(s(1, 100, 200), 200), "fini");
  assertEquals(
    sprintsOuverts([s(1, 300, 400), s(2, 100, 200), s(3, 0, 50)], 60).map((x) => x.id),
    [2, 1],
  );
});
