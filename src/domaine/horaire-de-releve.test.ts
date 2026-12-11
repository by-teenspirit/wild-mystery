// ════════════════════════════════════════════════════════════════════
//  src/domaine/horaire-de-releve.test.ts
//
//  Trois choses à tenir, et une seule est évidente :
//
//  1 · le prochain passage est la prochaine minute multiple de cinq ;
//  2 · UN PASSAGE PILE À L'HEURE COMPTE POUR LE SUIVANT — c'est le cas
//      qui fait la différence entre une promesse tenue et un joueur qui
//      attend cinq minutes de plus sans comprendre ;
//  3 · le compte à rebours ne remonte jamais.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { direLeRestant, prochaineReleve, restantAvantLaReleve } from "./horaire-de-releve.ts";

/** Une heure UTC, en millisecondes depuis l'époque, écrite lisiblement.
 *  UTC et non locale : c'est l'heure du cron, et c'est celle sur
 *  laquelle le calcul s'aligne. */
function a(heures: number, minutes: number, secondes = 0, ms = 0): number {
  return Date.UTC(2026, 11, 11, heures, minutes, secondes, ms);
}

Deno.test("le prochain passage est la prochaine minute multiple de cinq", () => {
  assertEquals(prochaineReleve(a(9, 1)), a(9, 5));
  assertEquals(prochaineReleve(a(9, 4, 59)), a(9, 5));
  assertEquals(prochaineReleve(a(9, 6)), a(9, 10));
  assertEquals(prochaineReleve(a(9, 58)), a(10, 0));
});

Deno.test("UN PASSAGE PILE À L'HEURE COMPTE POUR LE SUIVANT", () => {
  //  À 09:05:00 le passage de 09:05 a déjà relevé le dernier identifiant
  //  avant de commencer : il ne verra pas un message posté à cette
  //  seconde-là. Annoncer « maintenant » promettrait une réponse qui
  //  n'arrive qu'au tour d'après.
  assertEquals(prochaineReleve(a(9, 5, 0)), a(9, 10));
  assertEquals(prochaineReleve(a(9, 0, 0)), a(9, 5));
});

Deno.test("et il passe minuit sans se tromper de jour", () => {
  assertEquals(prochaineReleve(a(23, 58, 30)), Date.UTC(2026, 11, 12, 0, 0));
});

Deno.test("LE FUSEAU DU LECTEUR N'ENTRE PAS DANS LE CALCUL", () => {
  //  Le calcul se fait sur l'époque, qui commence à une minute ronde :
  //  tout multiple de cinq minutes depuis l'époque est une minute
  //  multiple de cinq en UTC, où que soit le lecteur. Un quart d'heure
  //  de décalage — Katmandou, Chatham — ne déplace donc rien.
  const t = a(9, 2);
  assertEquals(prochaineReleve(t) % (5 * 60_000), 0);
  assertEquals(new Date(prochaineReleve(t)).getUTCMinutes() % 5, 0);
  assertEquals(new Date(prochaineReleve(t)).getUTCSeconds(), 0);
});

Deno.test("le restant se compte en millisecondes, et jamais à l'envers", () => {
  assertEquals(restantAvantLaReleve(a(9, 2, 0)), 3 * 60_000);
  assertEquals(restantAvantLaReleve(a(9, 4, 59, 500)), 500);
  assertEquals(restantAvantLaReleve(a(9, 5, 0)) >= 0, true);
});

Deno.test("ET IL SE DIT COMME UNE ATTENTE, PAS COMME UN CHRONOMÈTRE", () => {
  assertEquals(direLeRestant(3 * 60_000 + 12_000), "3 min 12 s");
  assertEquals(direLeRestant(47_000), "47 s");
  assertEquals(direLeRestant(5 * 60_000), "5 min");
  assertEquals(direLeRestant(0), "0 s");
});

Deno.test("et une fraction de seconde compte pour une seconde entière", () => {
  //  `Math.ceil` et non `round` : annoncer « 2 s » quand il en reste 2,4
  //  fait disparaître le compteur avant la fin. Mieux vaut une seconde
  //  de trop qu'un compteur qui saute.
  assertEquals(direLeRestant(2_400), "3 s");
  assertEquals(direLeRestant(1), "1 s");
});
