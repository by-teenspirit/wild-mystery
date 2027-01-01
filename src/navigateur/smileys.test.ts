import { assertEquals } from "@std/assert";
import { SMILEYS } from "./smileys.ts";

Deno.test("LES SMILEYS SONT DES EMOJI, chacun une seule fois, et jamais une balise", () => {
  assertEquals(SMILEYS.length, new Set(SMILEYS).size);
  for (const s of SMILEYS) {
    assertEquals(/^[\p{Extended_Pictographic}\uFE0F]+$/u.test(s), true, s);
  }
});
