import { assertEquals } from "@std/assert";
import { STYLES_DE_SPRITE } from "./sprites.ts";
import { JEU_DU_STYLE, jeuDesTypes, JEUX_DES_TYPES } from "./types-du-style.ts";

const TYPES = [
  "normal",
  "feu",
  "eau",
  "plante",
  "electrik",
  "glace",
  "combat",
  "poison",
  "sol",
  "vol",
  "psy",
  "insecte",
  "roche",
  "spectre",
  "dragon",
  "tenebres",
  "acier",
  "fee",
];

Deno.test("CHAQUE STYLE A SES ÉTIQUETTES, et un jeu qu'on a", () => {
  for (const s of STYLES_DE_SPRITE) {
    assertEquals(JEUX_DES_TYPES.includes(JEU_DU_STYLE[s]), true, s);
  }
});

Deno.test("LES CHOIX DU 29 DÉCEMBRE : gen 2 en Rubis/Saphir, gen 4 en Noir/Blanc", () => {
  assertEquals(jeuDesTypes("gen2"), "rs");
  assertEquals(jeuDesTypes("gen4"), "nb");
  assertEquals(jeuDesTypes("forum"), "sl");
  assertEquals(jeuDesTypes("gen9"), "ev");
});

Deno.test("UN STYLE INCONNU PREND LES ÉTIQUETTES DU FORUM", () => {
  assertEquals(jeuDesTypes("gen12"), "sl");
  assertEquals(jeuDesTypes(""), "sl");
});

Deno.test("LES DIX-HUIT ÉTIQUETTES DE CHAQUE JEU SONT LÀ, la Fée comprise", async () => {
  for (const jeu of JEUX_DES_TYPES) {
    for (const t of TYPES) {
      const fichier = new URL(`../../img/types-fr/${jeu}/${t}.png`, import.meta.url);
      //  LA FÉE DES JEUX D'AVANT LA SIXIÈME GÉNÉRATION est celle de X/Y.
      const present = await Deno.stat(fichier).then(() => true, () => false);
      const avant6 = ["rfvf", "rs", "nb"].includes(jeu) && t === "fee";
      assertEquals(present, !avant6, `${jeu}/${t}`);
    }
  }
});
