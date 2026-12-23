import { assertEquals } from "@std/assert";
import { LIBRES_PAR_PASSAGE, TenirLesDemandesDeRp } from "./tenir-les-demandes-de-rp.ts";
import type { DemandeDeRpLue, RpLibreOuvert } from "./ports.ts";

type Monte = {
  readonly tache: TenirLesDemandesDeRp;
  readonly deposees: number[];
  readonly rejointes: number[];
  readonly avances: number[];
  readonly notes: { traites: number; erreurs: readonly string[] }[];
  readonly vus: number[];
};

const CAPTURE: DemandeDeRpLue = {
  messageId: 20,
  auteurId: 4,
  auteurPseudo: "Jake",
  demande: { quoi: "partenaire", type: "capture", contexte: false, idee: "", avatar: null },
};

function monter(o: {
  demandes?: readonly DemandeDeRpLue[];
  dernier?: number | null;
  libres?: readonly RpLibreOuvert[];
  auteurs?: Record<number, readonly number[]>;
  depotEchoue?: boolean;
  sujetsEchoue?: boolean;
} = {}): Monte {
  const deposees: number[] = [];
  const rejointes: number[] = [];
  const avances: number[] = [];
  const notes: { traites: number; erreurs: readonly string[] }[] = [];
  const vus: number[] = [];
  const tache = new TenirLesDemandesDeRp(
    {
      sujets: () =>
        o.sujetsEchoue ? Promise.reject(new Error("illisible")) : Promise.resolve([311]),
    },
    {
      demandesDeRp: () =>
        Promise.resolve({ demandes: o.demandes ?? [], dernier: o.dernier ?? null }),
      auteursDuSujet: (id) => {
        vus.push(id);
        const a = o.auteurs?.[id];
        return a === undefined ? Promise.reject(new Error("sujet absent")) : Promise.resolve(a);
      },
    },
    {
      deposer: (_s, l) => {
        if (o.depotEchoue) return Promise.reject(new Error("base tombée"));
        deposees.push(l.messageId);
        return Promise.resolve(true);
      },
      libresOuverts: () => Promise.resolve(o.libres ?? []),
      rejointe: (m) => {
        rejointes.push(m);
        return Promise.resolve();
      },
    },
    {
      ou: () => Promise.resolve(10),
      avance: (_s, d) => {
        avances.push(d);
        return Promise.resolve();
      },
    },
    {
      dernierPassage: () => Promise.resolve(null),
      noter: (_t, traites, erreurs) => {
        notes.push({ traites, erreurs });
        return Promise.resolve();
      },
    },
  );
  return { tache, deposees, rejointes, avances, notes, vus };
}

Deno.test("UNE DEMANDE POSTÉE ENTRE AU TABLEAU, ET LE CURSEUR AVANCE AU DERNIER MESSAGE LU", async () => {
  const m = monter({ demandes: [{ ...CAPTURE, messageId: 22 }, CAPTURE], dernier: 25 });
  const r = await m.tache.executer();
  assertEquals(m.deposees, [20, 22]);
  assertEquals(m.avances, [25]);
  assertEquals(r.deposees, 2);
});

Deno.test("UN MARQUEUR ILLISIBLE EST COMPTÉ, PAS DÉPOSÉ", async () => {
  const m = monter({ demandes: [{ ...CAPTURE, demande: "illisible" }], dernier: 20 });
  const r = await m.tache.executer();
  assertEquals(m.deposees, []);
  assertEquals(r.illisibles, 1);
  assertEquals(m.avances, [20]);
});

Deno.test("SI LE DÉPÔT TOMBE, LE CURSEUR N'AVANCE PAS, et l'erreur est notée", async () => {
  const m = monter({ demandes: [CAPTURE], dernier: 20, depotEchoue: true });
  const r = await m.tache.executer();
  assertEquals(m.avances, []);
  assertEquals(r.erreurs.length, 1);
  assertEquals(m.notes[0].erreurs.length, 1);
});

Deno.test("UN RP LIBRE OÙ QUELQU'UN D'AUTRE A ÉCRIT EST REJOINT, PAS CELUI OÙ SEUL SON AUTEUR ÉCRIT", async () => {
  const m = monter({
    libres: [
      { messageId: 30, rpSujetId: 1050, forumUserId: 4 },
      { messageId: 31, rpSujetId: 1051, forumUserId: 4 },
    ],
    auteurs: { 1050: [4, 5], 1051: [4, 4] },
  });
  const r = await m.tache.executer();
  assertEquals(m.rejointes, [30]);
  assertEquals(r.rejointes, 1);
});

Deno.test("UN SUJET ILLISIBLE N'ARRÊTE PAS LES AUTRES RP LIBRES", async () => {
  const m = monter({
    libres: [
      { messageId: 30, rpSujetId: 999, forumUserId: 4 },
      { messageId: 31, rpSujetId: 1051, forumUserId: 4 },
    ],
    auteurs: { 1051: [4, 6] },
  });
  const r = await m.tache.executer();
  assertEquals(m.rejointes, [31]);
  assertEquals(r.erreurs.length, 1);
});

Deno.test("ON NE VA PAS VOIR PLUS DE RP LIBRES QUE LA LIMITE PAR PASSAGE", async () => {
  const libres = Array.from({ length: LIBRES_PAR_PASSAGE + 5 }, (_, i) => ({
    messageId: 100 + i,
    rpSujetId: 2000 + i,
    forumUserId: 4,
  }));
  const auteurs = Object.fromEntries(libres.map((l) => [l.rpSujetId, [4]]));
  const m = monter({ libres, auteurs });
  await m.tache.executer();
  assertEquals(m.vus.length, LIBRES_PAR_PASSAGE);
});

Deno.test("UNE LISTE DE SUJETS ILLISIBLE N'EMPÊCHE PAS DE VOIR LES RP LIBRES", async () => {
  const m = monter({
    sujetsEchoue: true,
    libres: [{ messageId: 30, rpSujetId: 1050, forumUserId: 4 }],
    auteurs: { 1050: [5] },
  });
  const r = await m.tache.executer();
  assertEquals(m.rejointes, [30]);
  assertEquals(r.erreurs.length, 1);
});
