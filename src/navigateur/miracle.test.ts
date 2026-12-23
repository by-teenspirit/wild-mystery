import { assertEquals, assertStringIncludes } from "@std/assert";
import {
  avecLaDemande,
  erreurPour,
  jourDit,
  lireMonMiracle,
  pokemonDeLaReponse,
  pourquoiPas,
  sansLaDemande,
} from "./miracle.ts";
import type { MonPokemon } from "./marche.ts";

const A = "b1490000-0000-0000-0000-0000000000a1";
const B = "b1490000-0000-0000-0000-0000000000a2";
const GOUPIX = { especeId: 37, niveau: 14, sexe: "f", surnom: "Braise" } as const;

Deno.test("mon_miracle se relit, la date du prochain comprise", () => {
  const lu = lireMonMiracle({
    forumUserId: 4,
    prochain: "2027-01-07T15:00:00+00:00",
    pokemon: [
      { id: A, especeId: 37, espece: "Goupix", niveau: 14, surnom: "Braise", ou: "equipe" },
      {
        id: B,
        especeId: 129,
        espece: "Magicarpe",
        niveau: 8,
        ou: "boite",
        boite: 2,
        empeche: "OBSCUR",
      },
      { especeId: 1, espece: "abîmé" },
    ],
  });
  assertEquals(lu?.prochain, "2027-01-07T15:00:00+00:00");
  assertEquals(lu?.pokemon.map((p) => [p.espece, p.rang, p.empeche]), [
    ["Goupix", "Équipe", null],
    ["Magicarpe", "Boîte 2", "OBSCUR"],
  ]);
  assertEquals(lireMonMiracle({ pokemon: [], prochain: null })?.prochain, null);
  assertEquals(lireMonMiracle(null), null);
  assertEquals(lireMonMiracle({}), null);
});

Deno.test("le jour se dit à l'heure de Rhode, et une date abîmée ne casse rien", () => {
  assertEquals(jourDit("2027-01-06T23:30:00Z"), "le 7 janvier");
  assertEquals(jourDit("n'importe quoi"), "dans quinze jours");
});

Deno.test("chaque empêchement a son mot et sa phrase", () => {
  const p = (empeche: string | null): MonPokemon => ({
    id: A,
    especeId: 37,
    espece: "Goupix",
    niveau: 14,
    sexe: "f",
    surnom: null,
    types: [],
    chromatique: false,
    rang: "Équipe",
    empeche,
  });
  for (
    const [code, mot, phrase] of [
      ["DERNIER", "ton dernier Pokémon", "ton dernier Pokémon"],
      ["OBSCUR", "Obscur", "Obscur"],
      ["EN_PENSION", "en pension", "reprends-le"],
      ["EN_COMBAT", "au combat", "attends la fin"],
      ["AU_MARCHE", "annoncé au marché", "retire son annonce"],
      ["AUTRE", "indisponible", "pas disponible"],
    ]
  ) {
    assertEquals(pourquoiPas(code), mot);
    assertStringIncludes(erreurPour(p(code)), phrase);
  }
});

Deno.test("LA DEMANDE S'AJOUTE À CE QUE LE JOUEUR A ÉCRIT", () => {
  const t = avecLaDemande("Bonne chance à lui !", A, GOUPIX, "Braise");
  assertEquals(t.split("\n")[0], "Bonne chance à lui !");
  assertStringIncludes(t, "J'envoie Braise à l'échange miracle.\n[[WM-MIRACLE:");
  assertEquals(pokemonDeLaReponse(t), A);
});

Deno.test("CHOISIR UN AUTRE POKÉMON REMPLACE LE PREMIER, phrase comprise", () => {
  const une = avecLaDemande("Coucou", A, GOUPIX, "Braise");
  const deux = avecLaDemande(une, B, { ...GOUPIX, surnom: null }, "Goupix");
  assertEquals(deux.match(/\[\[WM-MIRACLE:/g)?.length, 1);
  assertEquals(pokemonDeLaReponse(deux), B);
  assertEquals(deux.includes("Braise"), false);
  assertEquals(deux.startsWith("Coucou"), true);
});

Deno.test("sur une réponse vide, il n'y a que la demande", () => {
  const t = avecLaDemande("", A, GOUPIX, "Braise");
  assertEquals(t.startsWith("J'envoie Braise"), true);
  assertEquals(sansLaDemande(t), "");
  assertEquals(pokemonDeLaReponse("rien"), null);
  assertEquals(pokemonDeLaReponse("[[WM-MIRACLE:abîmé]]"), null);
});
