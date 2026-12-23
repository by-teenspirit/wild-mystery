import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { AppelEchoue } from "./appel.ts";
import { MiracleSupabase, verdictDuMiracleDepuis } from "./miracle.ts";
import { CompteNonLie } from "../../application/servir-une-commande.ts";
import type { PokemonDuMiracle } from "../../domaine/miracle.ts";

const A = "b1490000-0000-0000-0000-0000000000a1";
const CARTE = { especeId: 37, espece: "Goupix", surnom: "Braise", niveau: 14 };
const TIRE: PokemonDuMiracle = {
  especeId: 16,
  niveau: 4,
  rarete: "commun",
  sexe: "f",
  chromatique: false,
  talentId: 0,
  nature: "Jovial",
};
const DEMANDE = {
  sujetId: 93,
  messageId: 15900,
  forumUserId: 4,
  pokemonId: A,
  tirages: { 1: TIRE, 2: TIRE, 3: TIRE },
};

Deno.test("un échange et un refus se relisent", () => {
  assertEquals(
    verdictDuMiracleDepuis({
      etat: "echange",
      donne: CARTE,
      recu: { ...CARTE, especeId: 16, espece: "Roucool", surnom: "", chromatique: true },
      ou: { equipe: false, boite: 2 },
      prochain: "2027-01-07T15:00:00+00:00",
    }),
    {
      etat: "echange",
      donne: CARTE,
      recu: { ...CARTE, especeId: 16, espece: "Roucool", surnom: null, chromatique: true },
      ou: { equipe: false, boite: 2 },
      prochain: "2027-01-07T15:00:00+00:00",
    },
  );
  assertEquals(
    verdictDuMiracleDepuis({ etat: "refus", motif: "TROP_TOT", carte: CARTE, prochain: "x" }),
    { etat: "refus", motif: "TROP_TOT", carte: CARTE, prochain: "x" },
  );
  assertEquals(
    verdictDuMiracleDepuis({ etat: "refus", motif: "PAS_LE_TIEN" }),
    { etat: "refus", motif: "PAS_LE_TIEN", carte: null, prochain: null },
  );
});

Deno.test("UN VERDICT INCOMPLET LÈVE plutôt que d'écrire « undefined »", () => {
  for (
    const v of [
      null,
      [],
      {},
      { etat: "echange", donne: CARTE, recu: CARTE, ou: { equipe: true } },
      { etat: "echange", donne: CARTE, recu: { ...CARTE, niveau: "4" }, ou: {}, prochain: "x" },
      { etat: "echange", donne: CARTE, recu: CARTE, ou: { boite: 1 }, prochain: "" },
      { etat: "refus" },
      { etat: "refus", motif: "X", carte: { especeId: 1 } },
    ]
  ) assertThrows(() => verdictDuMiracleDepuis(v), AppelEchoue, undefined, JSON.stringify(v));
});

Deno.test("LA BASE REÇOIT LES TROIS TIRAGES, et rien de la carte écrite par la page", async () => {
  const vus: unknown[] = [];
  const m = new MiracleSupabase((f, a) => {
    vus.push([f, a]);
    return Promise.resolve({ etat: "refus", motif: "OBSCUR" });
  });
  await m.echanger(DEMANDE);
  assertEquals(vus, [["miracle_echanger", DEMANDE]]);
});

Deno.test("un compte sans fiche a son erreur à lui, une panne garde la sienne", async () => {
  const levant = (msg: string) =>
    new MiracleSupabase(() => Promise.reject(new AppelEchoue("miracle_echanger", msg)));
  await assertRejects(() => levant("COMPTE_NON_LIE").echanger(DEMANDE), CompteNonLie);
  await assertRejects(() => levant("HTTP 500").echanger(DEMANDE), AppelEchoue);
  await assertRejects(
    () => new MiracleSupabase(() => Promise.reject(new Error("réseau"))).echanger(DEMANDE),
    Error,
    "réseau",
  );
});
