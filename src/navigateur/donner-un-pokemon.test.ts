import { assertEquals } from "@std/assert";
import {
  donArrive,
  especeEcrite,
  especeTapee,
  preparerLeDon,
  sexesDe,
  talentsDe,
} from "./donner-un-pokemon.ts";

const TALENTS = {
  talents: {
    "25": [{ id: 9, nom: "Statik" }, { id: 31, nom: "Paratonnerre", cache: true }],
    "26": "illisible",
  },
};
const GENRES = { genres: { "25": 4, "32": 0, "29": 8, "81": -1 } };
const ESPECES = new Map([[25, "Pikachu"], [29, "Nidoran♀"], [151, "Mew"], [134, "Aquali"]]);

Deno.test("LES TALENTS DE L'ESPÈCE, le caché marqué", () => {
  assertEquals(talentsDe(TALENTS, 25), [
    { id: 9, nom: "Statik", cache: false },
    { id: 31, nom: "Paratonnerre", cache: true },
  ]);
  assertEquals(talentsDe(TALENTS, 26), []);
  assertEquals(talentsDe(null, 25), []);
});

Deno.test("LES SEXES POSSIBLES suivent le taux de genre", () => {
  assertEquals(sexesDe(GENRES, 25), ["m", "f"]);
  assertEquals(sexesDe(GENRES, 32), ["m"]);
  assertEquals(sexesDe(GENRES, 29), ["f"]);
  assertEquals(sexesDe(GENRES, 81), ["inconnu"]);
  assertEquals(sexesDe(GENRES, 999), ["m", "f", "inconnu"]);
});

Deno.test("L'ESPÈCE SE TAPE PAR NUMÉRO OU PAR NOM, sans accent ni casse", () => {
  assertEquals(especeTapee("25", ESPECES), 25);
  assertEquals(especeTapee("#151", ESPECES), 151);
  assertEquals(especeTapee("aquali", ESPECES), 134);
  assertEquals(especeTapee("AQUALI ", ESPECES), 134);
  assertEquals(especeTapee("Pika", ESPECES), null);
  assertEquals(especeTapee("9999", ESPECES), null);
});

const BASE = {
  forumUserId: 4,
  especeId: 25,
  niveau: "12",
  sexe: "f" as const,
  nature: "Timide",
  talentId: 9,
  chromatique: false,
  ancienneEquipe: true,
  motif: " ancienne équipe ",
};

Deno.test("LE DON PRÊT porte tout ce que le staff a choisi", () => {
  assertEquals(preparerLeDon(BASE, ["m", "f"]), {
    ok: true,
    appel: {
      forumUserId: 4,
      especeId: 25,
      niveau: 12,
      sexe: "f",
      nature: "Timide",
      talentId: 9,
      chromatique: false,
      ancienneEquipe: true,
      motif: "ancienne équipe",
    },
  });
});

Deno.test("CE QUI MANQUE SE DIT avant l'envoi", () => {
  const manque = (d: Partial<Omit<typeof BASE, "especeId">> & { especeId?: number | null }) => {
    const r = preparerLeDon({ ...BASE, ...d }, ["m", "f"]);
    return r.ok ? "" : r.manque;
  };
  assertEquals(manque({ especeId: null }), "Choisis une espèce dans la liste.");
  assertEquals(manque({ niveau: "0" }), "Le niveau va de 1 à 100.");
  assertEquals(manque({ niveau: "101" }), "Le niveau va de 1 à 100.");
  assertEquals(manque({ niveau: "4,5" }), "Le niveau va de 1 à 100.");
  assertEquals(manque({ nature: "Grincheux" }), "Choisis une nature dans la liste.");
  assertEquals(manque({ motif: "  " }), "Dis pourquoi : le motif reste au registre.");
  assertEquals(
    preparerLeDon({ ...BASE, sexe: "f" }, ["m"]).ok,
    false,
  );
  //  LE NIVEAU VIDE VAUT 5, comme dans la base.
  const r = preparerLeDon({ ...BASE, niveau: "" }, ["m", "f"]);
  assertEquals(r.ok && r.appel.niveau, 5);
});

Deno.test("LA RÉPONSE EN UNE PHRASE", () => {
  assertEquals(
    donArrive({
      donne: true,
      espece: "Pikachu",
      niveau: 12,
      attaques: 4,
      ou: { equipe: true, position: 3 },
    }),
    "Pikachu niveau 12 est arrivé dans son équipe, en 3ᵉ place, avec 4 attaques.",
  );
  assertEquals(
    donArrive({
      donne: true,
      espece: "Mew",
      niveau: 1,
      attaques: 1,
      ou: { equipe: false, boite: 2 },
    }),
    "Mew niveau 1 est arrivé dans sa boîte 2, avec 1 attaque.",
  );
  assertEquals(donArrive({}), null);
});

Deno.test("UN NOM ÉCRIT À LA MAIN est reconnu, et deux noms ne se devinent pas", () => {
  const e = new Map([
    [446, "Goinfrex"],
    [143, "Ronflex"],
    [570, "Zorua"],
    [
      10238,
      "Zorua de Hisui",
    ],
    [122, "M. Mime"],
    [151, "Mew"],
    [150, "Mewtwo"],
    [29, "Nidoran♀"],
    [32, "Nidoran♂"],
  ]);
  for (
    const [ecrit, attendu] of [
      ["goinfrex", 446],
      ["Goinfrex.", 446],
      ["un Goinfrex shiny !", 446],
      ["Goinfrex (#446)", 446],
      ["Zorua de Hisui, femelle", 10238],
      ["M Mime", 122],
      ["mewtwo !", 150],
      ["Nidoran♀ timide", 29],
      ["Goinfrex ou Ronflex", null],
      ["je ne sais pas", null],
      ["", null],
    ] as const
  ) assertEquals([ecrit, especeEcrite(ecrit, e)], [ecrit, attendu]);
});
