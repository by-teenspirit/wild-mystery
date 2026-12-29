import { assertEquals } from "@std/assert";
import {
  clefDeForme,
  compteDeLEspece,
  compteDesFormes,
  lireLeCatalogueDesFormes,
  lireLesFormesEues,
  ongletsDeLEspece,
  pokedexParEspece,
} from "./pokedex-des-formes.ts";
import type { EspeceDeRhode } from "./carnet.ts";

const CATALOGUE = lireLeCatalogueDesFormes({
  images: "https://exemple/sprites/pokemon",
  especes: {
    "58": {
      sexes: "mf",
      formes: [
        { nom: "Normale", id: 58, forme: "", image: "58" },
        { nom: "Forme de Hisui", id: 10229, forme: "", image: "10229" },
      ],
    },
    "25": { sexes: "mf", femelle: "female/25" },
    "201": {
      sexes: "",
      formes: [
        { nom: "A", id: 201, forme: "a", image: "201" },
        { nom: "B", id: 201, forme: "b", image: "201-b" },
      ],
    },
    "abc": { sexes: "mf" },
    "132": { sexes: "" },
  },
});

Deno.test("LE CATALOGUE DES FORMES se lit, et une clé bancale disparaît", () => {
  assertEquals([...CATALOGUE.especes.keys()].sort((a, b) => a - b), [25, 58, 132, 201]);
  assertEquals(CATALOGUE.especes.get(25)?.formes.length, 1);
  assertEquals(CATALOGUE.especes.get(132)?.sexes, [""]);
});

Deno.test("UN CANINOS MÂLE N'ALLUME PAS LA FEMELLE", () => {
  const eues = lireLesFormesEues([{
    especeId: 58,
    forme: "",
    sexe: "m",
    obtenuLe: "2026-11-12",
  }]);
  const o = ongletsDeLEspece(58, CATALOGUE, eues);
  assertEquals(o.map((x) => x.nom), ["Normale", "Forme de Hisui"]);
  assertEquals(o[0].cases.map((c) => [c.sexe, c.obtenue]), [["m", true], ["f", false]]);
  assertEquals(o[1].cases.every((c) => !c.obtenue), true);
  assertEquals(compteDeLEspece(58, CATALOGUE, eues), { eues: 1, enTout: 4 });
});

Deno.test("LA FEMELLE A SON IMAGE quand elle diffère", () => {
  const o = ongletsDeLEspece(25, CATALOGUE, new Map());
  assertEquals(o[0].cases.map((c) => c.image), ["25", "female/25"]);
});

Deno.test("UNE APPARENCE SE COMPTE À PART, sans sexe pour Zarbi", () => {
  const eues = lireLesFormesEues([{ especeId: 201, forme: "b", sexe: "inconnu" }]);
  assertEquals(eues.has(clefDeForme(201, "b", "")), true);
  assertEquals(compteDeLEspece(201, CATALOGUE, eues), { eues: 1, enTout: 2 });
  assertEquals(compteDesFormes([58, 201, 999], CATALOGUE, eues), { eues: 1, enTout: 7 });
});

const ESPECE = (e: Partial<EspeceDeRhode> & { id: number }): EspeceDeRhode => ({
  no: 1,
  nom: `n° ${e.id}`,
  types: [],
  zone: null,
  min: null,
  max: null,
  quand: null,
  ...e,
});

Deno.test("LE CLASSIQUE COMPTE DES ESPÈCES : un Rattata d'Alola coche Rattata", () => {
  const cases = pokedexParEspece([
    ESPECE({ id: 19, nom: "Rattata", zone: 38, min: 4, max: 9, quand: "les deux" }),
    ESPECE({ id: 10091, nom: "Rattata d'Alola", espece: 19, origine: "breche" }),
    ESPECE({ id: 20, nom: "Rattatac", zone: 31 }),
  ], [
    { especeId: 10091, croiseLe: "2026-10-01", attrapeLe: "2026-10-02", fois: 2 },
    { especeId: 19, croiseLe: "2026-09-01", attrapeLe: null, fois: 0 },
  ]);
  assertEquals(cases.length, 2);
  assertEquals(cases[0].espece.id, 19);
  assertEquals(cases[0].espece.nom, "Rattata");
  assertEquals(cases[0].etat, "attrape");
  assertEquals(cases[0].fois, 2);
  assertEquals(cases[0].croiseLe, "2026-09-01");
  assertEquals(cases[0].espece.zone, 38);
  assertEquals(cases[1].etat, "inconnu");
});

Deno.test("LE VRAI FICHIER DES FORMES : Caninos a deux formes, Zarbi vingt-huit lettres", async () => {
  const vrai = lireLeCatalogueDesFormes(
    JSON.parse(await Deno.readTextFile("data/formes.json")),
  );
  assertEquals(vrai.especes.size, 900);
  assertEquals(ongletsDeLEspece(58, vrai, new Map()).length, 2);
  assertEquals(ongletsDeLEspece(201, vrai, new Map()).length, 28);
  //  Mistigrix femelle est une image, pas une forme.
  assertEquals(ongletsDeLEspece(678, vrai, new Map())[0].cases.map((c) => c.image), [
    "678",
    "10025",
  ]);
  assertEquals(
    vrai.images?.startsWith("https://raw.githubusercontent.com/PokeAPI/sprites/"),
    true,
  );
});
