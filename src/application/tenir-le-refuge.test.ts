import { assertEquals, assertStringIncludes } from "@std/assert";
import { TACHE, TenirLeRefuge } from "./tenir-le-refuge.ts";
import { CompteNonLie } from "./servir-une-commande.ts";
import type {
  AdoptionDemandee,
  DemandeDuRefugeLue,
  EtatDuRefuge,
  OffreAGarnir,
  VerdictDuRefuge,
  ZoneSauvage,
} from "./ports.ts";

const OFFRE = "0c1f5ab2-1d2e-4f3a-8b9c-0d1e2f3a4b5c";
const DEMANDE: DemandeDuRefugeLue = {
  messageId: 30,
  auteurId: 4,
  auteurPseudo: "Jake",
  demande: { offreId: OFFRE, especeId: 4, palier: 1 },
};
const ADOPTE: VerdictDuRefuge = {
  etat: "adoption",
  recu: { especeId: 4, espece: "Salamèche", surnom: null, niveau: 7, chromatique: false },
  prix: 150,
  solde: 185,
  ou: { equipe: true, boite: 0 },
};

type Poste = { sujet: number; qui: string; texte: string; code: string };
type Monte = {
  readonly tache: TenirLeRefuge;
  readonly postes: Poste[];
  readonly garnis: (readonly OffreAGarnir[])[];
  readonly annonces: string[];
  readonly adoptions: AdoptionDemandee[];
  readonly avances: number[];
  readonly notes: { tache: string; traites: number; erreurs: readonly string[] }[];
};

function monter(o: {
  etat?: EtatDuRefuge;
  demandes?: readonly DemandeDuRefugeLue[];
  verdict?: (d: AdoptionDemandee) => Promise<VerdictDuRefuge>;
  sujetsEchoue?: boolean;
  posteEchoue?: (texte: string) => boolean;
  especes?: number;
} = {}): Monte {
  const postes: Poste[] = [];
  const garnis: (readonly OffreAGarnir[])[] = [];
  const annonces: string[] = [];
  const adoptions: AdoptionDemandee[] = [];
  const avances: number[] = [];
  const notes: Monte["notes"] = [];
  let etat: EtatDuRefuge = o.etat ??
    { mois: "2026-12-01", garni: false, annonce: false, offres: [] };
  const zones: ZoneSauvage[] = [];
  const tache = new TenirLeRefuge(
    {
      sujets: () =>
        o.sujetsEchoue ? Promise.reject(new Error("illisible")) : Promise.resolve([215]),
      prix: () => Promise.resolve({ 1: 150, 2: 250, 3: 350 }),
      especes: () => Promise.resolve(Array.from({ length: o.especes ?? 40 }, (_, i) => i + 1)),
    },
    {
      demandesDuRefuge: () => Promise.resolve(o.demandes ?? []),
    },
    {
      zonesSauvages: () => Promise.resolve(zones),
      conditionsDe: () => Promise.resolve([]),
      tableDe: () => Promise.resolve([]),
    } as unknown as ConstructorParameters<typeof TenirLeRefuge>[2],
    null,
    {
      etat: () => Promise.resolve(etat),
      garnir: (mois, offres) => {
        garnis.push(offres);
        etat = {
          mois,
          garni: true,
          annonce: false,
          offres: offres.map((x, i) => ({ ...x, id: `o${i}`, espece: `E${x.especeId}` })),
        };
        return Promise.resolve(true);
      },
      annonce: (mois) => {
        annonces.push(mois);
        etat = { ...etat, annonce: true };
        return Promise.resolve();
      },
      adopter: (d) => {
        adoptions.push(d);
        return o.verdict?.(d) ?? Promise.resolve(ADOPTE);
      },
    },
    {
      repondre: (sujet: number, qui: string, texte: string, code: string) => {
        if (o.posteEchoue?.(texte)) return Promise.reject(new Error("forum muet"));
        postes.push({ sujet, qui, texte, code });
        return Promise.resolve(1);
      },
    },
    {
      ou: () => Promise.resolve(10),
      avance: (_s, m) => {
        avances.push(m);
        return Promise.resolve();
      },
    },
    {
      empreinte: async (t: string) =>
        new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))),
    },
    {
      dernierPassage: () => Promise.resolve(null),
      noter: (tache, traites, erreurs) => {
        notes.push({ tache, traites, erreurs });
        return Promise.resolve();
      },
    },
    "/r/",
  );
  return { tache, postes, garnis, annonces, adoptions, avances, notes };
}

Deno.test("UN MOIS NEUF SE GARNIT DE HUIT PAR PALIER, ET LE MJ LES ANNONCE SANS MENTIONNER PERSONNE", async () => {
  const m = monter();
  const r = await m.tache.executer();
  assertEquals([r.garni, r.annonce, r.erreurs], [true, true, []]);
  assertEquals(m.garnis[0].length, 24);
  assertEquals(m.annonces, ["2026-12-01"]);
  assertEquals(m.postes.length, 1);
  assertEquals([m.postes[0].sujet, m.postes[0].qui], [215, ""]);
  assertStringIncludes(m.postes[0].texte, "les pensionnaires de décembre sont arrivés");
});

Deno.test("UN MOIS DÉJÀ GARNI ET ANNONCÉ NE BOUGE PAS", async () => {
  const m = monter({
    etat: { mois: "2026-12-01", garni: true, annonce: true, offres: [] },
  });
  const r = await m.tache.executer();
  assertEquals([r.garni, r.annonce, m.garnis.length, m.postes.length], [false, false, 0, 0]);
});

Deno.test("UNE ANNONCE QUI NE PART PAS N'EST PAS NOTÉE, ET LES DEMANDES PASSENT QUAND MÊME", async () => {
  const m = monter({
    demandes: [DEMANDE],
    posteEchoue: (t) => t.includes("pensionnaires"),
  });
  const r = await m.tache.executer();
  assertEquals(m.annonces, []);
  assertEquals(r.adoptions, 1);
  assertEquals(r.erreurs, ["les pensionnaires du mois : forum muet"]);
});

Deno.test("TROP PEU D'ESPÈCES : LE MOIS N'EST PAS GARNI, ET LE JOURNAL LE DIT", async () => {
  const m = monter({ especes: 5 });
  const r = await m.tache.executer();
  assertEquals(m.garnis, []);
  assertStringIncludes(r.erreurs[0], "le refuge a besoin de 24 espèces");
});

Deno.test("UNE DEMANDE EST ADOPTÉE AVEC SON TIRAGE, LE MJ RÉPOND, LE CURSEUR AVANCE", async () => {
  const m = monter({
    etat: { mois: "2026-12-01", garni: true, annonce: true, offres: [] },
    demandes: [{ ...DEMANDE, messageId: 31 }, DEMANDE],
  });
  const r = await m.tache.executer();
  assertEquals([r.traites, r.adoptions, r.refuses], [2, 2, 0]);
  assertEquals(m.adoptions.map((a) => a.messageId), [30, 31]);
  assertEquals(m.adoptions[0].offreId, OFFRE);
  assertEquals(typeof m.adoptions[0].tirage.nature, "string");
  assertEquals(m.avances, [30, 31]);
  assertStringIncludes(m.postes[0].texte, "Salamèche part avec toi");
  assertEquals(m.postes[0].qui, "Jake");
  assertEquals(m.notes, [{ tache: TACHE, traites: 2, erreurs: [] }]);
});

Deno.test("ILLISIBLE ET COMPTE NON LIÉ SONT DES REFUS, PAS DES PANNES", async () => {
  const m = monter({
    etat: { mois: "2026-12-01", garni: true, annonce: true, offres: [] },
    demandes: [{ ...DEMANDE, messageId: 29, demande: "illisible" }, DEMANDE],
    verdict: () => Promise.reject(new CompteNonLie(4)),
  });
  const r = await m.tache.executer();
  assertEquals([r.refuses, r.erreurs], [2, []]);
  assertStringIncludes(m.postes[0].texte, "je n'arrive pas à le lire");
  assertStringIncludes(m.postes[1].texte, "rattaché à aucun personnage");
});

Deno.test("UNE PANNE DE LA BASE ARRÊTE LE SUJET SANS AVANCER LE CURSEUR", async () => {
  const m = monter({
    etat: { mois: "2026-12-01", garni: true, annonce: true, offres: [] },
    demandes: [DEMANDE],
    verdict: () => Promise.reject("coupure"),
  });
  const r = await m.tache.executer();
  assertEquals(m.avances, []);
  assertEquals(r.erreurs, ["t215, message 30 (Jake) : coupure"]);
});

Deno.test("SANS LISTE DE REFUGES, RIEN NE SE FAIT ET LE JOURNAL LE DIT", async () => {
  const m = monter({ sujetsEchoue: true });
  const r = await m.tache.executer();
  assertEquals([m.garnis.length, r.erreurs], [0, ["liste des refuges : illisible"]]);
});
