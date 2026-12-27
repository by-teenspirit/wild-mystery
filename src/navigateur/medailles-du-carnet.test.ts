import { assert, assertEquals } from "@std/assert";
import {
  avancementDepuis,
  catalogueDepuis,
  lesAutres,
  motDuPalier,
  motDuSuivi,
  parSeries,
  passe,
  presqueObtenues,
  suivre,
} from "./medailles-du-carnet.ts";

const C = catalogueDepuis(
  JSON.parse(await Deno.readTextFile(new URL("../../data/medailles.json", import.meta.url))),
)!;
const A = avancementDepuis({
  stats: { captures: 11, faux: "x" },
  mesures: { especes_attrapees: 11, rp_clotures: 8, messages_forum: 1143, badges: 3 },
  obtenues: [
    { slug: "petit-collectionneur", le: "2026-11-28" },
    { slug: "collectionneur-en-herbe", le: "2026-12-02" },
    { le: "sans clef" },
  ],
  lieux: [{ groupe: "ville", nom: "Pyrite", visite: true }, null],
  evenements: [{ nom: "Halloween", jour: "2026-10-31" }],
})!;
const de = (slug: string) => suivre(C.medailles.find((m) => m.slug === slug)!, A);

Deno.test("une réponse illisible n'est pas un avancement vide", () => {
  for (const x of [null, "x", {}, []]) assertEquals(avancementDepuis(x), null);
  assertEquals(catalogueDepuis(null), null);
  assertEquals(catalogueDepuis({ medailles: 3 }), null);
  const vide = avancementDepuis({ mesures: null })!;
  assertEquals([vide.obtenues.size, vide.lieux.length, vide.evenements.length], [0, 0, 0]);
});

Deno.test("ce qui se lit mal est absent, jamais à zéro", () => {
  assertEquals(A.stats, { captures: 11 });
  assertEquals(A.obtenues.size, 2);
  assertEquals(A.lieux, [{ groupe: "ville", nom: "Pyrite", visite: true }]);
});

Deno.test("CHAQUE MÉDAILLE EST QUELQUE PART, une seule fois", () => {
  const n = parSeries(C, A).reduce((t, s) => t + s.suivis.length, 0) + lesAutres(C, A).length;
  assertEquals(n, C.medailles.length);
});

Deno.test("la série dit combien sont tombées et vers laquelle on marche", () => {
  const s = parSeries(C, A).find((x) => x.serie.clef === "collection")!;
  assertEquals(s.obtenues, 2);
  assertEquals(s.prochaine?.medaille.slug, "dresseur-confirme");
  assertEquals(s.prochaine?.valeur, 11);
});

Deno.test("les plus proches d'abord, sans les obtenues ni celles à zéro", () => {
  const p = presqueObtenues(C, A);
  assertEquals(p.length, 3);
  assert(p.every((s) => s.obtenueLe === null && s.valeur! > 0));
  const parts = p.map((s) => s.valeur! / s.medaille.seuil!);
  assertEquals(parts, [...parts].sort((a, b) => b - a));
});

Deno.test("les filtres", () => {
  const n = (f: Parameters<typeof passe>[0]) =>
    C.medailles.filter((m) => passe(f, suivre(m, A))).length;
  assertEquals(n("toutes"), 110);
  assertEquals(n("obtenues"), 2);
  assertEquals(n("capture"), 41);
  assert(n("en-cours") > 0 && n("en-cours") < 110);
});

Deno.test("les mots : un palier, une progression, le staff", () => {
  assertEquals(motDuPalier(de("veteran-de-rhode").medaille), "1 000");
  assertEquals(motDuPalier(de("la-force-tranquille").medaille), "niv. 40");
  assertEquals(motDuPalier(de("champion-de-rhode").medaille), "staff");
  assertEquals(motDuSuivi(de("champion-de-rhode")), "Donnée par le staff");
  assertEquals(motDuSuivi(de("premiers-mots")), "8 sur 10");
  assertEquals(motDuSuivi(de("coup-de-main")), "Pas encore");
  assertEquals(
    motDuSuivi(de("veteran-de-rhode")),
    "C'est bon, elle arrive au prochain passage",
  );
});
