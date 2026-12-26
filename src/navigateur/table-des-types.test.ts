import { assert, assertEquals } from "@std/assert";
import { libelleDe, lireLaTableDesTypes, marqueDe } from "./table-des-types.ts";

//  Le fichier réel, pour les épreuves qui veulent la vraie matrice.
const VRAI = JSON.parse(await Deno.readTextFile("data/types.json"));

Deno.test("LA PAIRE ABSENTE VAUT 1 — c'est la convention du fichier, pas un trou", () => {
  const t = lireLaTableDesTypes({
    types: ["feu", "eau"],
    //  `feu` contre `eau` est rangé, `eau` contre `feu` ne l'est pas.
    efficacite: { feu: { eau: 0.5 } },
  });
  assert(t !== null);
  assertEquals(t.rangees[0].cases[1].multiplicateur, 0.5);
  assertEquals(t.rangees[1].cases[0].multiplicateur, 1);
  assertEquals(t.rangees[1].cases[0].marque, "", "le neutre ne s'écrit pas");
});

Deno.test("CHAQUE CASE DIT SA PHRASE — la grille en flexbox n'en dit aucune", () => {
  assertEquals(libelleDe("feu", "plante", 2), "Feu contre Plante : ×2");
  assertEquals(libelleDe("eau", "feu", 0.5), "Eau contre Feu : ×½");
  assertEquals(libelleDe("sol", "vol", 0), "Sol contre Vol : ×0");
  assertEquals(
    libelleDe("normal", "normal", 1),
    "Normal contre Normal : neutre",
    "le neutre se dit aussi : une case muette laisserait un trou à l'oreille",
  );
  //  Le nom accentué vient de `marche.ts`, pas d'une deuxième table.
  assertEquals(libelleDe("electrik", "eau", 2), "Électrik contre Eau : ×2");
});

Deno.test("les quatre marques, et rien d'autre", () => {
  assertEquals(marqueDe(0), "×0");
  assertEquals(marqueDe(0.5), "×½");
  assertEquals(marqueDe(2), "×2");
  assertEquals(marqueDe(1), "");
});

Deno.test("UNE VALEUR QUI N'EST PAS UN NOMBRE SE LIT NEUTRE, sans casser la table", () => {
  const t = lireLaTableDesTypes({
    types: ["feu", "eau"],
    efficacite: { feu: { eau: "beaucoup" }, eau: null },
  });
  assert(t !== null, "la table tient debout");
  assertEquals(t.rangees[0].cases[1].multiplicateur, 1);
  assertEquals(t.rangees[1].cases[0].multiplicateur, 1);
});

Deno.test("UN FICHIER QUI N'EST PAS CELUI-LÀ SE REFUSE — l'annexe garde son texte", () => {
  assertEquals(lireLaTableDesTypes(null), null);
  assertEquals(lireLaTableDesTypes("types.json"), null);
  assertEquals(lireLaTableDesTypes({ types: ["feu"] }), null, "sans efficacite");
  assertEquals(lireLaTableDesTypes({ efficacite: {} }), null, "sans types");
  assertEquals(lireLaTableDesTypes({ types: [], efficacite: {} }), null);
  assertEquals(
    lireLaTableDesTypes({ types: [1, 2], efficacite: {} }),
    null,
    "des types qui ne sont pas des noms ne font pas une table",
  );
});

Deno.test("LA VRAIE MATRICE EST CARRÉE — dix-huit sur dix-huit", () => {
  const t = lireLaTableDesTypes(VRAI);
  assert(t !== null);
  assertEquals(t.types.length, 18);
  assertEquals(t.rangees.length, 18);
  for (const r of t.rangees) {
    assertEquals(r.cases.length, 18, `la ligne ${r.attaque} a dix-huit cases`);
  }
  //  Les dix-huit noms sont accentués à l'affichage.
  assert(t.noms.includes("Électrik"));
  assert(t.noms.includes("Ténèbres"));
});

Deno.test("LA VRAIE MATRICE DIT CE QUE DIT LE FICHIER, aux endroits qu'on connaît", () => {
  const t = lireLaTableDesTypes(VRAI);
  assert(t !== null);
  const lire = (attaque: string, defenseur: string) => {
    const r = t.rangees.find((r) => r.attaque === attaque);
    assert(r !== undefined, `la ligne ${attaque} existe`);
    const c = r.cases.find((c) => c.defenseur === defenseur);
    assert(c !== undefined, `la case ${attaque}/${defenseur} existe`);
    return c.multiplicateur;
  };
  assertEquals(lire("feu", "plante"), 2);
  assertEquals(lire("feu", "eau"), 0.5);
  assertEquals(lire("sol", "vol"), 0);
  assertEquals(lire("normal", "eau"), 1, "une paire neutre, donc absente");
});

Deno.test("AUCUN MULTIPLICATEUR INATTENDU dans les 324 cases", () => {
  const t = lireLaTableDesTypes(VRAI);
  assert(t !== null);
  const vus = new Set<number>();
  for (const r of t.rangees) for (const c of r.cases) vus.add(c.multiplicateur);
  assertEquals(
    [...vus].sort((a, b) => a - b),
    [0, 0.5, 1, 2],
    "le jeu ne connaît que ces quatre-là",
  );
});

Deno.test("DEUX TYPES SE MULTIPLIENT, le même deux fois n'en fait qu'un", async () => {
  const { contreCesTypes } = await import("./table-des-types.ts");
  const table = lireLaTableDesTypes(
    JSON.parse(await Deno.readTextFile(new URL("../../data/types.json", import.meta.url))),
  )!;
  const lire = (a: string, b: string | null) =>
    Object.fromEntries(
      contreCesTypes(table, a as never, b as never)
        .map((r) => [r.marque, r.types.map((t) => t.type as string)]),
    );
  assertEquals(lire("roche", "sol")["×4"], ["eau", "plante"]);
  assertEquals(lire("roche", "sol")["×0"], ["electrik"]);
  assertEquals(lire("acier", "plante")["×¼"], ["plante"]);
  assertEquals(lire("eau", "eau"), lire("eau", null));
  assertEquals(lire("eau", null)["×4"], []);
});
