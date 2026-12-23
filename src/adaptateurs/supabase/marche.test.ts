import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { AppelEchoue } from "./appel.ts";
import { argumentsDuGeste, MarcheSupabase, verdictDuMarcheDepuis } from "./marche.ts";
import { CompteNonLie } from "../../application/servir-une-commande.ts";
import type { Geste } from "../../domaine/marche.ts";

const A = "b1400000-0000-0000-0000-0000000000a1";
const CARTE = { especeId: 37, espece: "Goupix", surnom: "Braise", niveau: 14 };
const ANNONCE: Geste = {
  quoi: "annonce",
  sorte: "vente",
  pokemonId: A,
  carte: { especeId: 999, niveau: 100, sexe: "f", surnom: "Faux" },
  voeu: { quoi: "tout" },
  prix: 300,
  mot: "",
};

Deno.test("LA CARTE ÉCRITE PAR LA PAGE N'ATTEINT PAS LA BASE", () => {
  const envoye = argumentsDuGeste(ANNONCE);
  assertEquals("carte" in envoye, false);
  assertEquals(envoye.prix, 300);
});

Deno.test("un échange, une vente, un refus se relisent", () => {
  assertEquals(
    verdictDuMarcheDepuis({
      etat: "echange",
      de: "Erin",
      a: "Jake",
      carte: CARTE,
      ou: { equipe: true, boite: 1 },
      carteRecue: { ...CARTE, surnom: null },
      ouRecue: { equipe: false, boite: 3 },
      deja: false,
    }).etat,
    "echange",
  );
  assertEquals(
    verdictDuMarcheDepuis({ etat: "refus", motif: "DERNIER", carte: CARTE }),
    { etat: "refus", motif: "DERNIER", carte: CARTE, prix: null, solde: null },
  );
});

Deno.test("UN VERDICT INCOMPLET LÈVE plutôt que d'écrire « undefined »", () => {
  for (
    const v of [
      null,
      {},
      { etat: "vendu", carte: CARTE, prix: 300, boite: 1, de: "Erin" },
      { etat: "echange", de: "Erin", a: "Jake", carte: CARTE },
      { etat: "refus" },
    ]
  ) assertThrows(() => verdictDuMarcheDepuis(v), AppelEchoue);
});

Deno.test("un compte sans fiche a son erreur à lui, une panne garde la sienne", async () => {
  const p = { sujetId: 92, messageId: 1, rang: 1, forumUserId: 4, geste: ANNONCE };
  const levant = (m: string) =>
    new MarcheSupabase(() => Promise.reject(new AppelEchoue("marche_traiter", m)));
  await assertRejects(() => levant("COMPTE_NON_LIE 4").traiter(p), CompteNonLie);
  await assertRejects(() => levant("HTTP 500").traiter(p), AppelEchoue);
});
