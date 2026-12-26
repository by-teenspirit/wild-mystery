import { assertEquals } from "@std/assert";
import {
  ajouterLaCategorie,
  categoriesDansLOrdre,
  deplacerLaCategorie,
  nettoyerLaCategorie,
  retirerLaCategorie,
} from "./categories-des-liens.ts";

Deno.test("les rangées d'abord, puis celles des liens à leur premier lien", () => {
  assertEquals(
    categoriesDansLOrdre(["Les rivaux", " Les rivaux ", 7, ""], [
      { categorie: "La famille" },
      { categorie: "" },
      {},
      { categorie: "Les rivaux" },
      { categorie: "Les  proches" },
    ]),
    ["Les rivaux", "La famille", "Les proches"],
  );
  assertEquals(
    categoriesDansLOrdre(Array.from({ length: 40 }, (_, i) => `c${i}`), []).length,
    30,
  );
});

Deno.test("ajouter, retirer, ranger une catégorie", () => {
  assertEquals(nettoyerLaCategorie("  x ".repeat(30)).length, 40);
  let l = ajouterLaCategorie([], " La famille ");
  l = ajouterLaCategorie(l, "La famille");
  l = ajouterLaCategorie(l, "   ");
  l = ajouterLaCategorie(l, "Les proches");
  assertEquals(l, ["La famille", "Les proches"]);
  assertEquals(
    ajouterLaCategorie(Array.from({ length: 30 }, (_, i) => `c${i}`), "x").length,
    30,
  );
  assertEquals(deplacerLaCategorie(l, 1, -1), ["Les proches", "La famille"]);
  assertEquals(deplacerLaCategorie(l, 0, -1), l);
  assertEquals(deplacerLaCategorie(l, 1, 1), l);
  assertEquals(retirerLaCategorie(l, "La famille"), ["Les proches"]);
});
