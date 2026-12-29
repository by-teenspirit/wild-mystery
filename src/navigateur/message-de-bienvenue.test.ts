import { assertEquals, assertStringIncludes } from "@std/assert";
import type { Groupe } from "./coin-du-staff.ts";
import {
  ACCUEIL_DU_GROUPE,
  messageAPoster,
  messageDeBienvenue,
} from "./message-de-bienvenue.ts";

const CLES = Object.keys(ACCUEIL_DU_GROUPE) as Groupe[];

Deno.test("l'avantage affiché est celui de Callista, mot pour mot", () => {
  const { groupes } = JSON.parse(Deno.readTextFileSync("data/groupes.json")) as {
    groupes: { cle: Groupe; avantage: string }[];
  };
  assertEquals(groupes.map((g) => g.cle).sort(), [...CLES].sort());
  for (const g of groupes) assertEquals(ACCUEIL_DU_GROUPE[g.cle].avantage, g.avantage);
});

Deno.test("chaque groupe a sa couleur et sa mascotte, et la carte tient sur une ligne", () => {
  for (const groupe of CLES) {
    const m = messageDeBienvenue({ groupe, nom: "Freddie Halo", mot: "Un\n\ndeux\ntrois" });
    assertStringIncludes(m, `wm-bienvenue--${groupe}`);
    assertStringIncludes(m, `${ACCUEIL_DU_GROUPE[groupe].mascotte}.png`);
    assertStringIncludes(m, "Bienvenue à Rhode, Freddie !");
    assertStringIncludes(m, "<p>Un</p><p>deux<br>trois</p>");
    assertEquals(m.includes("\n"), false);
  }
});

Deno.test("sans mot, pas d'encart ; sans Pokémon, on n'en promet pas", () => {
  const m = messageDeBienvenue({ groupe: "doux", nom: "", mot: "  ", avecPokemon: false });
  assertEquals(m.includes('wm-bienvenue__mot"'), false);
  assertEquals(m.includes("Pokémon de départ"), false);
  assertEquals(m.includes("10 Poké Balls"), false);
  assertStringIncludes(m, "Bienvenue à Rhode !");
});

Deno.test("le mot et le nom ne passent pas en code", () => {
  const m = messageDeBienvenue({ groupe: "malin", nom: "<b>x", mot: "<img src=x>" });
  assertEquals(m.includes("<img src=x>"), false);
  assertEquals(m.includes("<b>x"), false);
});

Deno.test("le bloc de validation reste en clair et en dernier", () => {
  assertEquals(
    messageAPoster({ groupe: "brave", nom: "Jake" }).endsWith("\n[[WM-ACTION:valider]]"),
    true,
  );
});

Deno.test("les six messages à coller sont ceux que le code écrit", () => {
  for (const groupe of CLES) {
    assertEquals(
      Deno.readTextFileSync(`templates/messages-de-validation/${groupe}.html`),
      messageAPoster({ groupe, nom: "PRÉNOM", mot: "TON MOT ICI" }) + "\n",
    );
  }
});
