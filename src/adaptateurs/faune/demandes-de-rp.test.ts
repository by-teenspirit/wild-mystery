import { assertEquals, assertThrows } from "@std/assert";
import {
  sujetsDeDemandesDepuis,
  SujetsDeDemandesEnFichier,
  SujetsDeDemandesIllisibles,
} from "./demandes-de-rp.ts";

Deno.test("LE FICHIER DU DÉPÔT DONNE t311", async () => {
  const texte = await Deno.readTextFile(
    new URL("../../../data/demandes-de-rp.json", import.meta.url),
  );
  assertEquals(sujetsDeDemandesDepuis(texte), [311]);
});

Deno.test("UN SUJET EN DOUBLE N'EST LU QU'UNE FOIS, ET UN NUMÉRO ABÎMÉ LÈVE", () => {
  assertEquals(sujetsDeDemandesDepuis('{"sujets":[{"sujetId":311},{"sujetId":311}]}'), [311]);
  assertThrows(
    () => sujetsDeDemandesDepuis('{"sujets":[{"sujetId":"311"}]}'),
    SujetsDeDemandesIllisibles,
  );
  assertThrows(() => sujetsDeDemandesDepuis("pas du json"), SujetsDeDemandesIllisibles);
});

Deno.test("IL LIT À LA RACINE QU'ON LUI DONNE", async () => {
  const lus: string[] = [];
  const f = new SujetsDeDemandesEnFichier((u) => {
    lus.push(u);
    return Promise.resolve('{"sujets":[{"sujetId":311}]}');
  }, "https://exemple.test/");
  assertEquals(await f.sujets(), [311]);
  assertEquals(lus, ["https://exemple.test/data/demandes-de-rp.json"]);
});
