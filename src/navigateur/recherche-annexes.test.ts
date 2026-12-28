import { assertEquals } from "@std/assert";
import { sommaireDepuis } from "./annexes.ts";
import {
  ancreDe,
  arriveeDepuis,
  type Bloc,
  chercher,
  clefDuTitre,
  type Morceau,
  type PageLue,
  placesDans,
  type Requete,
} from "./recherche-annexes.ts";

const SOMMAIRE = sommaireDepuis({
  sections: [
    {
      titre: "Le monde",
      entrees: [{
        numero: "05",
        slug: "groupes",
        titre: "Les groupes",
        adresse: "/h5-les-groupes",
      }],
    },
    {
      titre: "Jouer",
      entrees: [
        {
          numero: "11",
          slug: "capturer",
          titre: "Capturer",
          adresse: "/h11-trouver-et-capturer-des-pokemons",
        },
        {
          numero: "13",
          slug: "arenes",
          titre: "Arènes",
          adresse: "/h13-arenes-colosseums-ligue",
        },
        { numero: "99", slug: "absente", titre: "Pas créée", adresse: null },
      ],
    },
  ],
});

const bloc = (titre: string, texte: string, chemin: string[] = [], rang = 0): Bloc => ({
  titre,
  texte,
  chemin,
  rang,
});

const PAGES: PageLue[] = [
  {
    slug: "groupes",
    blocs: [bloc("Sérieux", "Un scientifique garde ses œufs au chaud à la pension.")],
  },
  {
    slug: "capturer",
    blocs: [
      bloc("Œuf trouvé en fouillant", "Une fouille peut rendre un œuf. Il éclot en 15 jours."),
      bloc("Au refuge", "On y adopte un pokémon, 1 par mois."),
    ],
  },
  {
    slug: "arenes",
    blocs: [
      bloc("L'équipe du défi", "Tarpaud niv. 8", ["Arènes", "Arène Eau"], 0),
      bloc("L'équipe du défi", "Magmar niv. 9", ["Arènes", "Arène Feu"], 1),
    ],
  },
  { slug: "absente", blocs: [bloc("Œuf", "œuf")] },
];

const r = (mots: string, plus: Partial<Requete> = {}): Requete => ({
  mots,
  mode: "tous",
  sans: "",
  titresSeuls: false,
  dans: "",
  ...plus,
});

const titres = (q: Requete) =>
  chercher(PAGES, SOMMAIRE, q).flatMap((g) => g.resultats.map((x) => x.bloc.titre));
const surlignes = (ms: readonly Morceau[]) => ms.filter((m) => m.trouve).map((m) => m.texte);

Deno.test("accents, casse, ligatures et pluriel ne comptent pas", () => {
  assertEquals(titres(r("OEUFS")), ["Œuf trouvé en fouillant", "Sérieux"]);
  assertEquals(titres(r("oeuf")), titres(r("œufs")));
});

Deno.test("tous les mots, ou un seul", () => {
  assertEquals(titres(r("œuf pension")), ["Sérieux"]);
  assertEquals(titres(r("œuf pension", { mode: "un" })).length, 2);
});

Deno.test("les petits mots ne bloquent pas une recherche", () => {
  assertEquals(titres(r("les œufs de ta pension")), ["Sérieux"]);
});

Deno.test("l'expression exacte suit l'ordre des mots", () => {
  assertEquals(titres(r("rendre un œuf", { mode: "phrase" })), ["Œuf trouvé en fouillant"]);
  assertEquals(titres(r("œuf un rendre", { mode: "phrase" })), []);
});

Deno.test("sans ces mots, titres seuls, une section, une annexe", () => {
  assertEquals(titres(r("œuf", { sans: "pension" })), ["Œuf trouvé en fouillant"]);
  assertEquals(titres(r("œuf", { titresSeuls: true })), ["Œuf trouvé en fouillant"]);
  assertEquals(titres(r("œuf", { dans: "section:Le monde" })), ["Sérieux"]);
  assertEquals(titres(r("œuf", { dans: "page:capturer" })), ["Œuf trouvé en fouillant"]);
});

Deno.test("un nombre est entier : « 1 » ne trouve pas « 15 »", () => {
  assertEquals(titres(r("1")), ["Au refuge"]);
});

Deno.test("le chemin aide à trouver, mais ne suffit pas", () => {
  assertEquals(chercher(PAGES, SOMMAIRE, r("arène magmar"))[0].resultats[0].bloc.rang, 1);
  assertEquals(titres(r("arène feu")), []);
});

Deno.test("rien à chercher, une page pas créée : rien ne sort", () => {
  assertEquals(chercher(PAGES, SOMMAIRE, r("  ?! ")), []);
  assertEquals(chercher(PAGES, SOMMAIRE, r("œuf")).some((g) => g.slug === "absente"), false);
});

Deno.test("le surlignage tombe sur le mot, même après une ligature", () => {
  const [g] = chercher(PAGES, SOMMAIRE, r("pension"));
  assertEquals(surlignes(g.resultats[0].extrait), ["pension"]);
  assertEquals(placesDans("Cœur, œufs !", "oeuf", "tous"), [[6, 10]]);
});

Deno.test("un long texte est coupé autour du mot, entre deux mots", () => {
  const long = "avant ".repeat(60) + "trésor " + "après ".repeat(60);
  const pages = [{ slug: "groupes", blocs: [bloc("Long", long.trim())] }];
  const e = chercher(pages, SOMMAIRE, r("tresor"))[0].resultats[0].extrait;
  const texte = e.map((m) => m.texte).join("");
  assertEquals(surlignes(e), ["trésor"]);
  assertEquals(/^… avant .* après …$/.test(texte), true);
  assertEquals(texte.length < 210, true);
});

Deno.test("l'adresse d'un résultat se relit, une ancre ordinaire non", () => {
  const b = PAGES[2].blocs[1];
  assertEquals(arriveeDepuis(ancreDe(b, r("défi & 100 %", { mode: "un" }))), {
    clef: "lequipedudefi",
    rang: 1,
    mots: "défi & 100 %",
    mode: "un",
  });
  assertEquals(arriveeDepuis("#la-meteo"), null);
  assertEquals(arriveeDepuis(""), null);
  assertEquals(clefDuTitre(" L’équipe  du défi "), "lequipedudefi");
});

Deno.test("l'annexe dont c'est le sujet passe devant celle qui le cite", () => {
  const pages = [
    { slug: "groupes", blocs: [bloc("Une arène, deux arènes", "arène arène arène")] },
    { slug: "arenes", blocs: [bloc("Arène Eau", "Une arène.")] },
  ];
  assertEquals(chercher(pages, SOMMAIRE, r("arène")).map((g) => g.slug), ["arenes", "groupes"]);
});
