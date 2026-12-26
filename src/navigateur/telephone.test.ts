import { assertEquals } from "@std/assert";
import { barreDuBas, correspond, naitFerme, REPLIS } from "./telephone.ts";

Deno.test("le forum a cinq entrées, dont le menu en dernier", () => {
  const b = barreDuBas("forum");
  assertEquals(b.map((e) => e.clef), ["accueil", "carnet", "messages", "outils", "menu"]);
  assertEquals(b.at(-1)?.geste, "menu");
});

Deno.test("une annexe et le carnet finissent par leur tiroir", () => {
  assertEquals(barreDuBas("annexe").at(-1)?.titre, "Sommaire");
  assertEquals(barreDuBas("carnet").at(-1)?.titre, "Onglets");
  assertEquals(barreDuBas("annexe").at(-1)?.geste, "tiroir");
  assertEquals(barreDuBas("carnet").at(-1)?.geste, "tiroir");
});

Deno.test("chaque entrée est un lien OU un geste, jamais les deux ni aucun", () => {
  for (const lieu of ["forum", "annexe", "carnet"] as const) {
    for (const e of barreDuBas(lieu)) {
      assertEquals((e.adresse === null) !== (e.geste === null), true, `${lieu} ${e.clef}`);
    }
  }
});

Deno.test("la messagerie demande toujours son dossier", () => {
  const m = barreDuBas("annexe").find((e) => e.clef === "messages");
  assertEquals(m?.adresse, "/privmsg?folder=inbox");
});

Deno.test("le premier bloc reste ouvert, les suivants naissent fermés", () => {
  const annonce = REPLIS[0];
  assertEquals([0, 1, 2].map((r) => naitFerme(annonce, r, 3)), [false, true, true]);
});

Deno.test("sous le seuil, rien ne se replie", () => {
  for (const r of REPLIS) assertEquals(naitFerme(r, r.des - 2, r.des - 1), false, r.bloc);
});

Deno.test("les étapes numérotées naissent toutes fermées", () => {
  const etape = REPLIS.find((r) => r.bloc === ".wm-annonce__bloc")!;
  assertEquals([0, 1, 2, 3].every((r) => naitFerme(etape, r, 4)), true);
});

Deno.test("la recherche ignore accents, casse et ordre des mots", () => {
  assertEquals(correspond("eclair", "CT05 — Poing Éclair Électrik"), true);
  assertEquals(correspond("feu poing", "CT03 — Poing Feu"), true);
  assertEquals(correspond("feu vol", "CT03 — Poing Feu"), false);
  assertEquals(correspond("", "tout"), true);
});
