//  points-du-forum.test.ts — « ₽okédollars » n'est pas l'argent du jeu.

import { assertEquals } from "@std/assert";
import { estLeCompteurDePoints } from "./points-du-forum.ts";

Deno.test("LE LIBELLÉ DU PANNEAU EST RECONNU, tel que le forum le sert", () => {
  for (const l of ["₽OKÉDOLLARS : ", "₽okédollars\u00a0:", "Pokédollars", "pokedollar :"]) {
    assertEquals(estLeCompteurDePoints(l), true, l);
  }
});

Deno.test("AUCUN AUTRE CHAMP NE PART AVEC LUI", () => {
  for (
    const l of ["Pseudo :", "Crédits * :", "Messages postés :", "", "Ses pokédollars dépensés"]
  ) {
    assertEquals(estLeCompteurDePoints(l), false, l);
  }
});
