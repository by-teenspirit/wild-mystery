import { assert, assertEquals, assertFalse } from "@std/assert";
import { COMPTES_DU_JEU, estUnCompteDuJeu, motDuCompteDuJeu } from "./comptes-du-jeu.ts";
import { COMPTES_QUI_PARLENT_EN_PNJ } from "./pnj.ts";

Deno.test("Arceus (u1) et le Maître du Jeu (u3) sont les comptes du jeu", () => {
  assertEquals(COMPTES_DU_JEU, [1, 3]);
  assert(estUnCompteDuJeu(1));
  assert(estUnCompteDuJeu(3));
});

Deno.test("un joueur, un invité ou un compte inconnu ne sont pas des comptes du jeu", () => {
  assertFalse(estUnCompteDuJeu(2));
  assertFalse(estUnCompteDuJeu(42));
  assertFalse(estUnCompteDuJeu(-1));
  assertFalse(estUnCompteDuJeu(null));
});

Deno.test("le mot nomme le compte et dit de changer de compte", () => {
  const mot = motDuCompteDuJeu("Maître du Jeu");
  assert(mot.includes("« Maître du Jeu »"));
  assert(/déconnecte-toi/i.test(mot));
  assert(/ton compte à toi/.test(mot));
  assert(motDuCompteDuJeu("  ").includes("« un compte du jeu »"));
});

Deno.test("les PNJ parlent depuis les mêmes comptes", () => {
  assertEquals([...COMPTES_QUI_PARLENT_EN_PNJ], [...COMPTES_DU_JEU]);
});
