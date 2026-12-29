import { assertEquals } from "@std/assert";

//  L'ANNEXE 01 EST UN PARCOURS : huit étapes, et le résumé des autres
//  annexes. Une annexe ajoutée au sommaire doit y entrer aussi.

const page = await Deno.readTextFile("pages/annexe-par-ou-commencer.html");
const sommaire = JSON.parse(await Deno.readTextFile("data/annexes.json"));
const tous = (r: RegExp) => [...page.matchAll(r)].map((m) => m[1] ?? "");

Deno.test("LES HUIT ARRÊTS mènent chacun à une étape de la page, dans l'ordre", () => {
  const arrets = tous(/class="wm-trajet__lien" href="#([\w-]+)"/g);
  assertEquals(arrets.length, 8);
  assertEquals(arrets, tous(/class="wm-annexe__carte wm-escale" id="([\w-]+)"/g));
});

Deno.test("LE RÉSUMÉ PARLE DE TOUTES LES AUTRES ANNEXES, à la bonne adresse", () => {
  const entrees = sommaire.sections.flatMap(
    (s: { entrees: { numero: string; adresse: string }[] }) => s.entrees,
  ).filter((e: { numero: string }) => e.numero !== "01");
  assertEquals(
    tous(/class="wm-resume__numero"[^>]*>(\d+)</g),
    entrees.map((e: { numero: string }) => e.numero),
  );
  //  La 12 n'est pas écrite : elle est annoncée, sans lien.
  assertEquals(
    tous(/class="wm-resume__nom" href="([^"]+)"/g),
    entrees.filter((e: { numero: string }) => e.numero !== "12")
      .map((e: { adresse: string }) => e.adresse),
  );
});

Deno.test("LE POKÉMON DE DÉPART EST ICI, ET PLUS DANS L'ANNEXE 11", async () => {
  const onze = await Deno.readTextFile("pages/annexe-trouver-et-capturer.html");
  for (const t of ["Ton pokémon de départ</h", "Les pokémon de ta vie d'avant</h"]) {
    assertEquals([page.includes(t), onze.includes(t)], [true, false]);
  }
  assertEquals(onze.includes("/h1-par-ou-commencer#pokemon"), true);
});

Deno.test("chaque capture existe dans le dépôt", async () => {
  for (const f of tous(/(assets\/annexes\/arrivee\/[\w-]+\.png)/g)) await Deno.stat(f);
});
