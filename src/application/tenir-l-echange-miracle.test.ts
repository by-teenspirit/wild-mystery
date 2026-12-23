// ════════════════════════════════════════════════════════════════════
//  src/application/tenir-l-echange-miracle.test.ts
//
//  Ce que ces essais tiennent : une réponse à chaque demande, le tirage
//  des trois paliers figé au message, le curseur qui n'avance qu'après
//  la réponse, et l'arrêt au premier incident.
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertStringIncludes } from "@std/assert";
import { tirerLeMiracle } from "../domaine/miracle.ts";
import type { EntreeDeTable } from "../domaine/rencontre.ts";
import type {
  DemandeDeMiracleLue,
  Faune,
  Miracle,
  VerdictDuMiracle,
  ZoneSauvage,
} from "./ports.ts";
import { CompteNonLie } from "./servir-une-commande.ts";
import { TenirLEchangeMiracle } from "./tenir-l-echange-miracle.ts";

const A = "b1490000-0000-0000-0000-0000000000a1";
const lu = (messageId: number, auteurPseudo = "Jake"): DemandeDeMiracleLue => ({
  messageId,
  auteurId: 4,
  auteurPseudo,
  demande: { pokemonId: A, carte: { especeId: 37, niveau: 14, sexe: "f", surnom: null } },
});

const ECHANGE: VerdictDuMiracle = {
  etat: "echange",
  donne: { especeId: 37, espece: "Goupix", surnom: "Braise", niveau: 14 },
  recu: { especeId: 16, espece: "Roucool", surnom: null, niveau: 4, chromatique: false },
  ou: { equipe: true, boite: 0 },
  prochain: "2027-01-07T15:00:00Z",
};

const entree = (especeId: number, niveau: number): EntreeDeTable => ({
  especeId,
  pourcentage: 100,
  niveauMin: niveau,
  niveauMax: niveau,
  rarete: "commun",
});

const ZONES: readonly ZoneSauvage[] = [
  { forumId: 31, nom: "Forêt", palier: 1, parentId: 1, aUneFaune: true },
  { forumId: 32, nom: "Canyon", palier: 2, parentId: 2, aUneFaune: true },
  { forumId: 33, nom: "Volcan", palier: 3, parentId: 3, aUneFaune: true },
  //  SANS FAUNE : elle n'est même pas lue.
  { forumId: 34, nom: "Vide", palier: 3, parentId: 3, aUneFaune: false },
];
const TABLES: Record<number, readonly EntreeDeTable[]> = {
  31: [entree(16, 4)],
  32: [entree(25, 27)],
  33: [entree(248, 55)],
};

type Vus = {
  appels: Parameters<Miracle["echanger"]>[0][];
  postes: { a: string; corps: string; code: string }[];
  curseur: number;
  journal: (readonly [string, number, readonly string[]])[];
  tablesLues: number;
};

function monter(o: {
  demandes: readonly DemandeDeMiracleLue[];
  verdict?: (messageId: number) => VerdictDuMiracle | Error;
  envoi?: (n: number) => Error | null;
  sujets?: () => Promise<readonly number[]>;
  faune?: Partial<Faune>;
}): { tache: TenirLEchangeMiracle; vus: Vus } {
  const vus: Vus = { appels: [], postes: [], curseur: 100, journal: [], tablesLues: 0 };
  const faune: Faune = {
    zonesSauvages: () => Promise.resolve(ZONES),
    conditionsDe: () => Promise.resolve(["jour", "nuit"]),
    tableDe: (id, condition) => {
      vus.tablesLues += 1;
      assertEquals(condition, "jour");
      return Promise.resolve(TABLES[id]);
    },
    prevolutionDe: () => Promise.resolve(null),
    stadeDe: () => Promise.resolve(null),
    ...o.faune,
  };
  const tache = new TenirLEchangeMiracle(
    { sujets: o.sujets ?? (() => Promise.resolve([93])) },
    {
      demandesDeMiracle: (_s, depuis) =>
        Promise.resolve(o.demandes.filter((d) => d.messageId > depuis)),
    },
    faune,
    {
      pourLeTirage: () => Promise.resolve(() => ({ tauxDeGenre: 8, talents: [] })),
      nomDuTalent: () => Promise.resolve(""),
      typesDe: () => Promise.resolve([]),
    },
    {
      echanger: (p) => {
        vus.appels.push(p);
        const v = o.verdict?.(p.messageId) ?? ECHANGE;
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
    "https://exemple.test/",
  );
  return { tache, vus };
}

Deno.test("LE MAÎTRE DU JEU RÉPOND À LA DEMANDE, et le curseur avance après", async () => {
  const { tache, vus } = monter({ demandes: [lu(101)] });
  const r = await tache.executer();
  assertEquals([r.traites, r.echanges, r.refuses, r.erreurs], [1, 1, 0, []]);
  assertEquals(vus.postes.length, 1);
  assertEquals(vus.postes[0].a, "Jake");
  assertStringIncludes(vus.postes[0].corps, "Braise est parti");
  assertStringIncludes(vus.postes[0].corps, "Roucool");
  assertEquals(vus.curseur, 101);
  assertEquals(vus.journal, [["miracle", 1, []]]);
});

Deno.test("UN TIRAGE PAR PALIER, figé au message, le sexe tiré des traits", async () => {
  const { tache, vus } = monter({ demandes: [lu(101)] });
  await tache.executer();
  const t = vus.appels[0].tirages;
  assertEquals([t[1].especeId, t[1].niveau], [16, 4]);
  assertEquals([t[2].especeId, t[2].niveau], [25, 27]);
  assertEquals([t[3].especeId, t[3].niveau, t[3].sexe], [248, 55, "f"]);
  assertEquals(
    t[1],
    tirerLeMiracle(101, 1, TABLES[31], () => ({ tauxDeGenre: 8, talents: [] })),
  );
  assertEquals(vus.appels[0].pokemonId, A);
  assertEquals([vus.appels[0].sujetId, vus.appels[0].forumUserId], [93, 4]);
});

Deno.test("LA FAUNE N'EST LUE QU'UNE FOIS PAR PASSAGE, et pas du tout sans demande", async () => {
  const deux = monter({ demandes: [lu(101), lu(102)] });
  await deux.tache.executer();
  assertEquals(deux.vus.tablesLues, 3);
  const aucune = monter({ demandes: [] });
  await aucune.tache.executer();
  assertEquals(aucune.vus.tablesLues, 0);
});

Deno.test("UN REFUS A SA RÉPONSE AUSSI : le joueur sait qu'on l'a lu", async () => {
  const { tache, vus } = monter({
    demandes: [lu(101)],
    verdict: () => ({
      etat: "refus",
      motif: "TROP_TOT",
      carte: null,
      prochain: "2027-01-07T15:00:00Z",
    }),
  });
  const r = await tache.executer();
  assertEquals([r.echanges, r.refuses], [0, 1]);
  assertStringIncludes(vus.postes[0].corps, "reviens le 7 janvier");
  assertStringIncludes(vus.postes[0].corps, "Rien n'a bougé");
});

Deno.test("UN MARQUEUR ABÎMÉ : pas d'appel à la base, une réponse quand même", async () => {
  const { tache, vus } = monter({ demandes: [{ ...lu(101), demande: "illisible" }] });
  await tache.executer();
  assertEquals(vus.appels.length, 0);
  assertStringIncludes(vus.postes[0].corps, "abîmé");
  assertEquals(vus.curseur, 101);
});

Deno.test("UN COMPTE SANS FICHE EST UN REFUS, pas une panne", async () => {
  const { tache, vus } = monter({ demandes: [lu(101)], verdict: () => new CompteNonLie(4) });
  const r = await tache.executer();
  assertEquals(r.erreurs, []);
  assertStringIncludes(vus.postes[0].corps, "rattaché à aucun personnage");
});

Deno.test("UN ENVOI RATÉ ARRÊTE LE SUJET : le curseur ne bouge pas, la suite attend", async () => {
  const { tache, vus } = monter({
    demandes: [lu(101), lu(102)],
    envoi: () => new Error("forum injoignable"),
  });
  const r = await tache.executer();
  assertEquals(vus.curseur, 100);
  assertEquals(vus.appels.map((a) => a.messageId), [101]);
  assertEquals(r.erreurs.length, 1);
  assertStringIncludes(r.erreurs[0], "message 101 (Jake)");
});

Deno.test("RELU, UN MESSAGE PORTE LE MÊME CODE : l'adaptateur ne repostera pas", async () => {
  const une = monter({ demandes: [lu(101)] });
  await une.tache.executer();
  const deux = monter({ demandes: [lu(101)] });
  await deux.tache.executer();
  assertEquals(une.vus.postes[0].code, deux.vus.postes[0].code);
});

Deno.test("dans l'ordre des messages, même rendus en désordre", async () => {
  const { tache, vus } = monter({ demandes: [lu(103), lu(101), lu(102)] });
  await tache.executer();
  assertEquals(vus.appels.map((a) => a.messageId), [101, 102, 103]);
  assertEquals(vus.curseur, 103);
});

Deno.test("UNE FAUNE ILLISIBLE N'ÉCHANGE RIEN, et le prochain passage réessaie", async () => {
  let rate = true;
  const { tache, vus } = monter({
    demandes: [lu(101)],
    faune: {
      zonesSauvages: () =>
        rate ? Promise.reject(new Error("zones.json : 404")) : Promise.resolve(ZONES),
    },
  });
  const r = await tache.executer();
  assertStringIncludes(r.erreurs[0], "404");
  assertEquals([vus.appels.length, vus.postes.length, vus.curseur], [0, 0, 100]);
  rate = false;
  await tache.executer();
  assertEquals(vus.curseur, 101);
});

Deno.test("UN PALIER SANS FAUNE EST UNE PANNE, pas un échange au hasard", async () => {
  const { tache, vus } = monter({
    demandes: [lu(101)],
    faune: { zonesSauvages: () => Promise.resolve(ZONES.slice(0, 2)) },
  });
  const r = await tache.executer();
  assertStringIncludes(r.erreurs[0], "palier 3");
  assertEquals(vus.appels.length, 0);
});

Deno.test("UNE LISTE DE SUJETS ILLISIBLE SE NOTE, et ne lève pas", async () => {
  const { tache, vus } = monter({
    demandes: [lu(101)],
    sujets: () => Promise.reject(new Error("miracles.json : 404")),
  });
  const r = await tache.executer();
  assertStringIncludes(r.erreurs[0], "liste des échanges miracle");
  assertEquals(vus.journal[0][2].length, 1);
});

Deno.test("SANS TRAITS, LE TIRAGE SE FAIT QUAND MÊME : sexe inconnu", async () => {
  const { vus } = monter({ demandes: [] });
  const sans = new TenirLEchangeMiracle(
    { sujets: () => Promise.resolve([93]) },
    { demandesDeMiracle: () => Promise.resolve([lu(101)]) },
    {
      zonesSauvages: () => Promise.resolve(ZONES),
      conditionsDe: () => Promise.resolve(["jour"]),
      tableDe: (id) => Promise.resolve(TABLES[id]),
      prevolutionDe: () => Promise.resolve(null),
      stadeDe: () => Promise.resolve(null),
    },
    null,
    {
      echanger: (p) => {
        vus.appels.push(p);
        return Promise.resolve(ECHANGE);
      },
    },
    { repondre: () => Promise.resolve(1) },
    { ou: () => Promise.resolve(0), avance: () => Promise.resolve() },
    { empreinte: () => Promise.resolve(new Uint8Array(32)) },
    { dernierPassage: () => Promise.resolve(null), noter: () => Promise.resolve() },
    "",
  );
  await sans.executer();
  assertEquals(vus.appels[0].tirages[1].sexe, "inconnu");
});
