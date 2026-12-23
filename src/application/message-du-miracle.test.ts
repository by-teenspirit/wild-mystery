// ════════════════════════════════════════════════════════════════════
//  src/application/message-du-miracle.test.ts
//
//  Ce que le Maître du Jeu répond : qui part, qui arrive et où, s'il
//  brille, quand revenir — et une phrase pour chaque refus.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { jourDit, phraseDuRefus, redigerLaReponseDuMiracle } from "./message-du-miracle.ts";
import type { VerdictDuMiracle } from "./ports.ts";

const ECHANGE: VerdictDuMiracle = {
  etat: "echange",
  donne: { especeId: 37, espece: "Goupix", surnom: "Braise", niveau: 14 },
  recu: { especeId: 16, espece: "Roucool", surnom: null, niveau: 4, chromatique: false },
  ou: { equipe: true, boite: 0 },
  prochain: "2027-01-07T15:00:00Z",
};

Deno.test("LE MESSAGE DIT OÙ IL ARRIVE, s'il brille, et quand revenir", () => {
  const corps = redigerLaReponseDuMiracle({
    ...ECHANGE,
    recu: { ...ECHANGE.recu, chromatique: true },
    ou: { equipe: false, boite: 3 },
  }, "https://exemple.test/");
  assertStringIncludes(corps, "boîte 3");
  assertStringIncludes(corps, "chromatique");
  assertStringIncludes(corps, "Prochain échange miracle possible le 7 janvier");
  assertStringIncludes(corps, '<p class="wm-mj__titre">L\'échange miracle</p>');
  assert(!redigerLaReponseDuMiracle(ECHANGE, "").includes("chromatique"));
  assertStringIncludes(redigerLaReponseDuMiracle(ECHANGE, ""), "dans ton équipe");
});

Deno.test("UN REFUS DIT QUE RIEN N'A BOUGÉ", () => {
  const corps = redigerLaReponseDuMiracle(
    { etat: "refus", motif: "OBSCUR", carte: null, prochain: null },
    "",
  );
  assertStringIncludes(corps, "ce Pokémon est un Pokémon Obscur");
  assertStringIncludes(corps, "Rien n'a bougé");
});

Deno.test("sans racine, pas de sprite, et le message tient", () => {
  assert(!redigerLaReponseDuMiracle(ECHANGE, "").includes("<img"));
});

Deno.test("chaque refus a sa phrase, et un motif inconnu renvoie au staff", () => {
  const carte = { especeId: 37, espece: "Goupix", surnom: null, niveau: 14 };
  const dit = (motif: string, prochain: string | null = null) =>
    phraseDuRefus({ etat: "refus", motif, carte, prochain });
  assertStringIncludes(dit("DERNIER"), "Goupix est ton dernier");
  assertStringIncludes(dit("OBSCUR"), "Obscur");
  assertStringIncludes(dit("EN_PENSION"), "pension");
  assertStringIncludes(dit("EN_COMBAT"), "combat");
  assertStringIncludes(dit("AU_MARCHE"), "marché");
  assertStringIncludes(dit("PAS_LE_TIEN"), "pas à toi");
  assertStringIncludes(dit("TROP_TOT"), "reviens plus tard");
  assertStringIncludes(dit("BIZARRE"), "BIZARRE");
  assertStringIncludes(
    phraseDuRefus({ etat: "refus", motif: "OBSCUR", carte: null, prochain: null }),
    "ce Pokémon",
  );
});

Deno.test("le jour se dit à l'heure de Rhode, et une date abîmée ne casse rien", () => {
  //  23 h 30 à Paris le 6, c'est déjà le 7 : on dit le 7.
  assertEquals(jourDit("2027-01-06T23:30:00Z"), "le 7 janvier");
  assertEquals(jourDit("pas une date"), "dans quinze jours");
});
