import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import type { Effets } from "../domaine/cloture.ts";
import type { PresentAuSujet } from "./ports.ts";
import { AvantagesEnMemoire } from "../adaptateurs/en-memoire/avantages.ts";
import { avecBadges, avecLesAvantages, badgeDe, gainsAvecAvantages } from "./avantages.ts";

const EFFETS: Effets = {
  especesCroisees: [],
  captures: [],
  xpParPokemon: new Map([["p-1", 105], ["p-2", 50]]),
  objetsConsommes: new Map(),
  objetsAjoutes: new Map(),
  pokedollars: 100,
  oeufs: [],
};
const SIX = ["feu", "eau", "plante", "vol", "roche", "acier"];
const la = (
  joueurId: string,
  nature: PresentAuSujet["nature"],
  types: readonly string[] = [],
): PresentAuSujet => ({ joueurId, pseudo: joueurId.toUpperCase(), nature, types });

Deno.test("MALIN : +10 % d'expérience avec six types, et son badge", () => {
  const g = gainsAvecAvantages(EFFETS, "a", [la("a", "malin", SIX)]);
  assertEquals([...g.effets.xpParPokemon.values()], [116, 55]);
  assertEquals(g.effets.pokedollars, 100);
  assertStringIncludes(g.badges[0].mot, "+10 % d'expérience");
  //  CINQ TYPES NE SUFFISENT PAS, et le badge ne ment pas.
  const cinq = gainsAvecAvantages(EFFETS, "a", [la("a", "malin", SIX.slice(1))]);
  assertEquals([cinq.effets, cinq.badges], [EFFETS, []]);
});

Deno.test("DOUX : +15 % pour TOUT LE MONDE, à plusieurs, sans cumul", () => {
  const deux = [la("a", "hardi"), la("b", "doux"), la("c", "doux")];
  for (const qui of ["a", "b"]) {
    const g = gainsAvecAvantages(EFFETS, qui, deux);
    assertEquals(g.effets.pokedollars, 115);
    assertStringIncludes(g.badges[0].mot, "grâce à B");
  }
  assertEquals(gainsAvecAvantages(EFFETS, "b", [la("b", "doux")]).effets.pokedollars, 100);
  //  RIEN GAGNÉ, RIEN À MULTIPLIER, donc pas de badge.
  assertEquals(
    gainsAvecAvantages({ ...EFFETS, pokedollars: 0 }, "a", deux).badges,
    [],
  );
});

Deno.test("les autres groupes ne changent rien à la clôture", () => {
  for (const n of ["hardi", "serieux", "brave", "jovial", null] as const) {
    assertEquals(gainsAvecAvantages(EFFETS, "a", [la("a", n, SIX)]).effets, EFFETS);
  }
  assertEquals(gainsAvecAvantages(EFFETS, "a", []).badges, []);
});

Deno.test("chaque avantage d'un tirage a sa phrase", () => {
  const mot = (nature: Parameters<typeof badgeDe>[0]["nature"], detail = {}) =>
    badgeDe({ nature, detail })?.mot ?? null;
  assertStringIncludes(mot("hardi", { trouve: true })!, "deuxième fois");
  assertStringIncludes(mot("hardi", { trouve: false })!, "sans plus de chance");
  assertStringIncludes(mot("serieux", { second: true })!, "le second");
  assertStringIncludes(mot("serieux")!, "le plus rare gardé");
  assertStringIncludes(mot("jovial")!, "doublées");
  assertStringIncludes(mot("brave", { pokemon: "Onix" })!, "Onix aurait dû être K.O.");
  assertEquals([mot("brave"), mot("malin"), mot("doux")], [null, null, null]);
});

Deno.test("LE BADGE EST DANS L'ENCADRÉ, nommé, et rien n'est interprété", () => {
  const corps = avecBadges("<p>tête</p><div>dedans</div>", [
    { nature: "malin", mot: "<b>x</b>" },
  ]);
  assertStringIncludes(corps, "Groupe Malin · Hoopa");
  assertStringIncludes(corps, "&lt;b&gt;x");
  assert(corps.endsWith("</p></div>"), corps);
  assertEquals(avecBadges("a", []), "a");
});

Deno.test("UN JOURNAL MUET NE RETIENT PAS LE MESSAGE", async () => {
  const a = new AvantagesEnMemoire();
  await a.noter({ sujetId: 1, joueurId: "j", messageId: 7, nature: "jovial" }, {});
  assertStringIncludes(await avecLesAvantages("<div></div>", 7, a), "Groupe Jovial");
  assertEquals(await avecLesAvantages("<div></div>", 8, a), "<div></div>");
  assertEquals(await avecLesAvantages("x", 7, null), "x");
  a.duMessage = () => Promise.reject(new Error("panne"));
  assertEquals(await avecLesAvantages("x", 7, a), "x");
});
