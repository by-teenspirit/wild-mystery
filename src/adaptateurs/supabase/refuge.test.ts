import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { AppelEchoue } from "./appel.ts";
import { CompteNonLie } from "../../application/servir-une-commande.ts";
import { etatDuRefugeDepuis, RefugeSupabase, verdictDuRefugeDepuis } from "./refuge.ts";

const OFFRE = {
  id: "o1",
  palier: 1 as const,
  rang: 1,
  especeId: 4,
  espece: "Salamèche",
  niveau: 7,
  prix: 150,
};

Deno.test("L'ÉTAT DU MOIS SE RELIT", () => {
  assertEquals(
    etatDuRefugeDepuis({ mois: "2026-12-01", garni: true, annonce: false, offres: [OFFRE] }),
    { mois: "2026-12-01", garni: true, annonce: false, offres: [OFFRE] },
  );
});

Deno.test("UN ÉTAT ABÎMÉ LÈVE", () => {
  for (
    const v of [
      null,
      [],
      { mois: "2026-12-01" },
      { mois: "", offres: [] },
      { mois: "2026-12-01", offres: [{ ...OFFRE, palier: 4 }] },
      { mois: "2026-12-01", offres: [{ ...OFFRE, niveau: "7" }] },
      { mois: "2026-12-01", offres: ["x"] },
    ]
  ) assertThrows(() => etatDuRefugeDepuis(v), AppelEchoue, undefined, JSON.stringify(v));
});

const RECU = { especeId: 4, espece: "Salamèche", surnom: "", niveau: 7, chromatique: true };

Deno.test("UNE ADOPTION SE RELIT", () => {
  assertEquals(
    verdictDuRefugeDepuis({
      etat: "adoption",
      recu: RECU,
      prix: 150,
      solde: 85,
      ou: { equipe: true, boite: 0 },
    }),
    {
      etat: "adoption",
      recu: { ...RECU, surnom: null },
      prix: 150,
      solde: 85,
      ou: { equipe: true, boite: 0 },
    },
  );
});

Deno.test("UN REFUS SE RELIT, AVEC OU SANS SA CARTE", () => {
  assertEquals(
    verdictDuRefugeDepuis({
      etat: "refus",
      motif: "DEJA_ADOPTE",
      carte: { especeId: 4, espece: "Salamèche", niveau: 7, prix: 150, palier: 1 },
      par: "Anna",
    }),
    {
      etat: "refus",
      motif: "DEJA_ADOPTE",
      carte: { especeId: 4, espece: "Salamèche", niveau: 7, prix: 150, palier: 1 },
      par: "Anna",
      palier: null,
      solde: null,
    },
  );
  assertEquals(
    verdictDuRefugeDepuis({ etat: "refus", motif: "PAS_ASSEZ", solde: 50, palier: 2 }),
    {
      etat: "refus",
      motif: "PAS_ASSEZ",
      carte: null,
      par: null,
      palier: 2,
      solde: 50,
    },
  );
});

Deno.test("UN VERDICT ABÎMÉ LÈVE", () => {
  for (
    const v of [
      { etat: "peut-être" },
      { etat: "refus" },
      { etat: "refus", motif: "X", carte: { especeId: 4 } },
      { etat: "adoption", recu: RECU, prix: 150, solde: 85 },
      { etat: "adoption", recu: { ...RECU, espece: 4 }, prix: 1, solde: 1, ou: { boite: 0 } },
    ]
  ) assertThrows(() => verdictDuRefugeDepuis(v), AppelEchoue, undefined, JSON.stringify(v));
});

Deno.test("L'ADAPTATEUR APPELLE SES QUATRE FONCTIONS AVEC CE QU'IL FAUT", async () => {
  const appels: [string, unknown][] = [];
  const base = new RefugeSupabase((nom, args) => {
    appels.push([nom, args]);
    switch (nom) {
      case "refuge_etat":
        return Promise.resolve({
          mois: "2026-12-01",
          garni: false,
          annonce: false,
          offres: [],
        });
      case "refuge_garnir":
        return Promise.resolve({ garni: true });
      case "refuge_adopter":
        return Promise.resolve({ etat: "refus", motif: "DEJA_CE_MOIS" });
      default:
        return Promise.resolve({ ok: true });
    }
  });
  assertEquals((await base.etat()).garni, false);
  const offres = [{ palier: 1 as const, rang: 1, especeId: 4, niveau: 7, prix: 150 }];
  assertEquals(await base.garnir("2026-12-01", offres), true);
  await base.annonce("2026-12-01");
  const d = {
    sujetId: 215,
    messageId: 30,
    forumUserId: 4,
    offreId: "o1",
    especeId: 4,
    tirage: { sexe: "f", chromatique: false, talentId: 0, nature: "Calme" },
  };
  assertEquals((await base.adopter(d)).etat, "refus");
  assertEquals(appels, [
    ["refuge_etat", {}],
    ["refuge_garnir", { mois: "2026-12-01", offres }],
    ["refuge_annonce", { mois: "2026-12-01" }],
    ["refuge_adopter", d],
  ]);
});

Deno.test("UN COMPTE NON LIÉ DEVIENT CompteNonLie ; UNE AUTRE PANNE PASSE TELLE QUELLE", async () => {
  const d = {
    sujetId: 215,
    messageId: 30,
    forumUserId: 4,
    offreId: "o1",
    especeId: 4,
    tirage: { sexe: "f", chromatique: false, talentId: 0, nature: "Calme" },
  };
  await assertRejects(
    () =>
      new RefugeSupabase(() =>
        Promise.reject(new AppelEchoue("refuge_adopter", "COMPTE_NON_LIE"))
      )
        .adopter(d),
    CompteNonLie,
  );
  await assertRejects(
    () => new RefugeSupabase(() => Promise.reject(new Error("coupure"))).adopter(d),
    Error,
    "coupure",
  );
});
