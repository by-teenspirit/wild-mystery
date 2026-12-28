// ════════════════════════════════════════════════════════════════════
//  LA MAÎTRISE DES TYPES, DANS L'ANNEXE 10 — ce que la page doit porter.
//
//  Texte de Callista du 28 décembre 2026, d'après t1043, posé mot pour
//  mot dans `pages/annexe-combat-et-progression.html`. Ces essais ne
//  relisent pas le texte : ils vérifient que rien n'en manque à la
//  structure — un type oublié, une faculté sans son désavantage, l'Aura
//  ou le récapitulatif tombés à la mise en page.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";

const PAGE = await Deno.readTextFile("pages/annexe-combat-et-progression.html");
const TYPES: string[] = JSON.parse(await Deno.readTextFile("data/types.json")).types;

const section = (() => {
  const debut = PAGE.indexOf('data-wm-sous-onglet="maitrise"');
  const fin = PAGE.indexOf('class="wm-suivante"', debut);
  return PAGE.slice(debut, fin);
})();

Deno.test("la maîtrise des types a sa partie dans l'annexe 10", () => {
  assertEquals(section.length > 0, true);
  assertEquals(section.includes("La maîtrise des types</h2>"), true);
});

Deno.test("UNE CARTE PAR TYPE, les dix-huit, chacune une fois", () => {
  const vus = [...section.matchAll(
    /<li class="wm-maitrise">\s*<div class="wm-maitrise__tete"><span class="wm-type wm-type--([a-z]+)"/g,
  )].map((m) => m[1]);
  assertEquals([...vus].sort(), [...TYPES].sort());
});

Deno.test("CHAQUE FACULTÉ VA AVEC SON DÉSAVANTAGE — « il n'est pas possible de choisir uniquement le bénéfice »", () => {
  const facultes = section.match(/wm-maitrise__ligne--faculte/g)?.length ?? 0;
  const desavantages = section.match(/wm-maitrise__ligne--desavantage/g)?.length ?? 0;
  //  Dix-huit types, plus l'Aura.
  assertEquals(facultes, 19);
  assertEquals(desavantages, 19);
});

Deno.test("l'Aura et le récapitulatif sont là", () => {
  assertEquals(section.includes("wm-maitrise-aura"), true);
  assertEquals(
    section.includes("Riolu, Lucario, Charmina, Bombydou, Amphinobi et Nymphali"),
    true,
  );
  const recap = section.slice(section.indexOf("wm-maitrise-recap"));
  assertEquals(recap.match(/<li>/g)?.length, 5);
});
