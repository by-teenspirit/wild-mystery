//  faits-de-ct.test.ts — les pastilles d'une CT s'expliquent.

import { assertEquals } from "@std/assert";
import { faitDeLaPastille } from "./faits-de-ct.ts";

Deno.test("CHAQUE PASTILLE DE LA BOUTIQUE A SON EXPLICATION", async () => {
  //  Lues dans le message servi au forum : une pastille ajoutée au
  //  générateur sans phrase ici serait muette au survol.
  const message = await Deno.readTextFile(
    new URL("../../templates/boutique-speciale.a-coller.html", import.meta.url),
  );
  const vues = new Map(
    [...message.matchAll(/class="(wm-(?:cat--[a-z]+|pu|pr|pp))">([^<]*)</g)]
      .map((m) => [m[1], m[2]] as const),
  );
  assertEquals(vues.size, 6);
  for (const [classe, valeur] of vues) {
    assertEquals(faitDeLaPastille([classe], valeur) !== null, true, classe);
  }
});

Deno.test("un chiffre se dit avec son nom et sa valeur", () => {
  assertEquals(faitDeLaPastille(["wm-pu"], " 40 ")?.nom, "Puissance : 40");
  assertEquals(
    faitDeLaPastille(["wm-pr"], "85")?.dit,
    "Elle a 85 chances sur 100 de toucher.",
  );
  assertEquals(faitDeLaPastille(["wm-pr"], "100")?.dit, "Elle touche à tous les coups.");
});

Deno.test("le type et le reste n'en ont pas", () => {
  assertEquals(faitDeLaPastille(["wm-type", "wm-type--feu"], "Feu"), null);
  assertEquals(faitDeLaPastille(["wm-boutique__avoir"], "×3"), null);
});
