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
    (s: { entrees: { numero: string; adresse: string | null }[] }) => s.entrees,
    //  UNE PAGE PAS ENCORE CRÉÉE n'a pas d'adresse : le résumé l'attend.
  ).filter((e: { numero: string; adresse: string | null }) =>
    e.numero !== "01" && e.adresse !== null
  );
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
  for (const t of ["Ton Pokémon de départ</h", "Les Pokémon de ta vie d'avant</h"]) {
    assertEquals([page.includes(t), onze.includes(t)], [true, false]);
  }
  assertEquals(onze.includes("/h1-par-ou-commencer#pokemon"), true);
});

Deno.test("CHAQUE CAPTURE EST DEUX FOIS PLUS GRANDE QUE SA PLACE, pour les écrans fins", async () => {
  const vues = [...page.matchAll(
    /(?:srcset|src)="[^"]*(assets\/annexes\/arrivee\/[\w-]+\.png)"[^>]*? width="(\d+)"/g,
  )];
  //  24 depuis le 30 décembre : l'étape 7 dessine la barre au lieu de
  //  capturer la page « Relier ton carnet » (quatre vues de moins).
  assertEquals(vues.length, 24);
  for (const [, fichier = "", large] of vues) {
    const octets = await Deno.readFile(fichier);
    //  La largeur d'un PNG : quatre octets, à partir du seizième.
    const vraie = new DataView(octets.buffer).getUint32(16);
    assertEquals([fichier, vraie], [fichier, 2 * Number(large)]);
  }
});

Deno.test("les bandeaux existent dans le dépôt", async () => {
  const bandeaux = tous(/(assets\/annexes\/arrivee\/bandeau-[\w-]+\.jpg)/g);
  assertEquals(bandeaux.length, 3);
  for (const f of bandeaux) await Deno.stat(f);
});
