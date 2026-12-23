// ════════════════════════════════════════════════════════════════════
//  src/application/tenir-le-marche.test.ts
//
//  Ce que ces essais tiennent : l'ordre des messages, le curseur qui
//  n'avance qu'après la réponse, et le silence quand il n'y a rien à
//  dire.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import type { GesteLu, VerdictDuMarche } from "./ports.ts";
import { CompteNonLie } from "./servir-une-commande.ts";
import { TenirLeMarche } from "./tenir-le-marche.ts";

const A = "b1400000-0000-0000-0000-0000000000a1";
const CARTE = { especeId: 37, niveau: 14, sexe: "f", surnom: null } as const;
const lu = (messageId: number, auteurPseudo = "Jake", rang = 1): GesteLu => ({
  messageId,
  rang,
  auteurId: 4,
  auteurPseudo,
  geste: { quoi: "prend", annonceId: A, carte: CARTE, prix: 300, pseudo: "Erin" },
});
const VENDU: VerdictDuMarche = {
  etat: "vendu",
  carte: { especeId: 37, espece: "Goupix", surnom: null, niveau: 14 },
  prix: 300,
  boite: 1,
  de: "Erin",
  a: "Jake",
};

type Vus = {
  traites: number[];
  postes: { a: string; corps: string; code: string }[];
  curseur: number;
  journal: (readonly [string, number, readonly string[]])[];
};

function monter(o: {
  gestes: readonly GesteLu[];
  verdict?: (messageId: number, rang: number) => VerdictDuMarche | Error;
  envoi?: (n: number) => Error | null;
  sujets?: () => Promise<readonly number[]>;
}): { tache: TenirLeMarche; vus: Vus } {
  const vus: Vus = { traites: [], postes: [], curseur: 100, journal: [] };
  const tache = new TenirLeMarche(
    { sujets: o.sujets ?? (() => Promise.resolve([92])) },
    {
      gestesDuMarche: (_s, depuis) =>
        Promise.resolve(o.gestes.filter((g) => g.messageId > depuis)),
    },
    {
      traiter: (p) => {
        vus.traites.push(p.messageId);
        const v = o.verdict?.(p.messageId, p.rang) ?? VENDU;
        return v instanceof Error ? Promise.reject(v) : Promise.resolve(v);
      },
    },
    {
      repondre: (_s, a, corps, code) => {
        const rate = o.envoi?.(vus.postes.length) ?? null;
        if (rate !== null) return Promise.reject(rate);
        vus.postes.push({ a, corps, code });
        return Promise.resolve(1);
      },
    },
    {
      ou: () => Promise.resolve(vus.curseur),
      avance: (_s, m) => {
        vus.curseur = m;
        return Promise.resolve();
      },
    },
    { empreinte: (t) => Promise.resolve(new TextEncoder().encode([...t].reverse().join(""))) },
    {
      dernierPassage: () => Promise.resolve(null),
      noter: (t, n, e) => {
        vus.journal.push([t, n, e]);
        return Promise.resolve();
      },
    },
    "https://exemple.fr/",
  );
  return { tache, vus };
}

Deno.test("une vente conclue prévient le vendeur et avance", async () => {
  const { tache, vus } = monter({ gestes: [lu(101)] });
  assertEquals(await tache.executer(), { traites: 1, conclus: 1, refuses: 0, erreurs: [] });
  assertEquals(vus.postes[0].a, "Erin");
  assertEquals(vus.curseur, 101);
  assertEquals(vus.journal, [["marche", 1, []]]);
});

Deno.test("UNE ANNONCE OU UNE PROPOSITION NE FAIT PAS PARLER LE MAÎTRE DU JEU", async () => {
  for (const etat of ["annoncee", "proposee", "refusee", "retiree"] as const) {
    const { tache, vus } = monter({ gestes: [lu(101)], verdict: () => ({ etat }) });
    await tache.executer();
    assertEquals(vus.postes, []);
    assertEquals(vus.curseur, 101, "et le message est quand même lu");
  }
});

Deno.test("un refus répond à celui qui a posté", async () => {
  const { tache, vus } = monter({
    gestes: [lu(101)],
    verdict: () => ({
      etat: "refus",
      motif: "ANNONCE_CLOSE",
      carte: null,
      prix: null,
      solde: null,
    }),
  });
  assertEquals((await tache.executer()).refuses, 1);
  assertEquals(vus.postes[0].a, "Jake");
  assertStringIncludes(vus.postes[0].corps, "n'est plus ouverte");
});

Deno.test("LE REÇU NE PART PAS : ON S'ARRÊTE LÀ, et le passage suivant reprend", async () => {
  let panne = true;
  const { tache, vus } = monter({
    gestes: [lu(101), lu(102)],
    envoi: () => panne ? new Error("forum injoignable") : null,
  });
  const un = await tache.executer();
  assertEquals([vus.traites, vus.curseur, un.traites], [[101], 100, 0]);
  assertStringIncludes(un.erreurs[0], "message 101 (Jake)");
  panne = false;
  await tache.executer();
  assertEquals([vus.traites, vus.curseur], [[101, 101, 102], 102]);
  assert(vus.postes[0].code !== vus.postes[1].code, "chaque message a son code");
});

Deno.test("un compte sans fiche a sa réponse, et ne bloque pas le sujet", async () => {
  const { tache, vus } = monter({
    gestes: [lu(101), lu(102)],
    verdict: (m) => m === 101 ? new CompteNonLie(4) : VENDU,
  });
  assertEquals((await tache.executer()).erreurs, []);
  assertEquals(vus.curseur, 102);
  assertStringIncludes(vus.postes[0].corps, "rattaché à aucun personnage");
});

Deno.test("UN MARQUEUR ABÎMÉ N'ATTEINT PAS LA BASE, mais le joueur a sa réponse", async () => {
  const { tache, vus } = monter({ gestes: [{ ...lu(101), geste: "illisible" }] });
  await tache.executer();
  assertEquals(vus.traites, []);
  assertStringIncludes(vus.postes[0].corps, "abîmé");
});

Deno.test("la liste illisible ne lève pas : le reste du passage continue", async () => {
  const { tache } = monter({ gestes: [], sujets: () => Promise.reject(new Error("404")) });
  assertStringIncludes((await tache.executer()).erreurs[0], "404");
});

Deno.test("PLUSIEURS GESTES : un message par personne, et le curseur une fois à la fin", async () => {
  const { tache, vus } = monter({
    gestes: [lu(101), lu(101, "Jake", 2), lu(101, "Jake", 3), lu(101, "Jake", 4)],
    verdict: (_m, rang) =>
      rang === 1 || rang === 3
        ? VENDU
        : rang === 2
        ? { etat: "annoncee" }
        : { etat: "refus", motif: "DERNIER", carte: null, prix: null, solde: null },
  });
  assertEquals(await tache.executer(), { traites: 4, conclus: 2, refuses: 1, erreurs: [] });
  assertEquals(vus.postes.map((p) => p.a), ["Erin", "Jake"]);
  assert(vus.postes[0].code !== vus.postes[1].code, "deux messages, deux codes");
  assertEquals(vus.curseur, 101);
});

Deno.test("LE SECOND MESSAGE NE PART PAS : tout le message d'origine se relit", async () => {
  let panne = true;
  const { tache, vus } = monter({
    gestes: [lu(101), lu(101, "Jake", 2)],
    verdict: (_m, rang) =>
      rang === 1
        ? VENDU
        : { etat: "refus", motif: "DERNIER", carte: null, prix: null, solde: null },
    envoi: (n) => panne && n === 1 ? new Error("coupé") : null,
  });
  await tache.executer();
  assertEquals(vus.curseur, 100);
  panne = false;
  await tache.executer();
  assertEquals(vus.curseur, 101);
  assertEquals(
    vus.postes[1].code,
    vus.postes[0].code,
    "le premier garde son code : pas de doublon",
  );
});

Deno.test("au-delà de dix, on le dit", async () => {
  const { tache, vus } = monter({
    gestes: Array.from({ length: 12 }, (_, i) => lu(101, "Jake", i + 1)),
    verdict: () => ({ etat: "annoncee" }),
  });
  await tache.executer();
  assertEquals(vus.traites.length, 10);
  assertStringIncludes(vus.postes[0].corps, "dix demandes au plus");
});
