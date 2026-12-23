import { assertEquals, assertStringIncludes } from "@std/assert";
import { RepondreAuxDemandesDeRp, TACHE } from "./repondre-aux-demandes-de-rp.ts";
import type { DemandeADire } from "./ports.ts";

const JAKE: DemandeADire = {
  messageId: 15880,
  sujetId: 311,
  pseudo: "Jake",
  quoi: "partenaire",
  type: "capture",
  rpTitre: "",
  quand: "depot",
};

type Poste = { sujet: number; pseudo: string; texte: string; code: string };
type Monte = {
  readonly tache: RepondreAuxDemandesDeRp;
  readonly postes: Poste[];
  readonly dites: string[];
  readonly notes: { tache: string; traites: number; erreurs: readonly string[] }[];
};

function monter(o: {
  aDire?: readonly DemandeADire[];
  lectureEchoue?: boolean;
  posteEchoue?: (code: string) => boolean;
} = {}): Monte {
  const postes: Poste[] = [];
  const dites: string[] = [];
  const notes: { tache: string; traites: number; erreurs: readonly string[] }[] = [];
  const tache = new RepondreAuxDemandesDeRp(
    {
      aDire: () =>
        o.lectureEchoue
          ? Promise.reject(new Error("base tombée"))
          : Promise.resolve(o.aDire ?? []),
      dite: (m, q) => {
        dites.push(`${m}:${q}`);
        return Promise.resolve();
      },
    },
    {
      repondre: (sujet: number, pseudo: string, texte: string, code: string) => {
        if (o.posteEchoue?.(code)) return Promise.reject(new Error("forum muet"));
        postes.push({ sujet, pseudo, texte, code });
        return Promise.resolve(90000 + postes.length);
      },
    },
    //  Une empreinte de 32 octets tirée du texte : deux textes, deux codes.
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
  );
  return { tache, postes, dites, notes };
}

Deno.test("UNE DEMANDE DÉPOSÉE REÇOIT SA RÉPONSE DANS SON SUJET, PUIS EST NOTÉE DITE", async () => {
  const m = monter({ aDire: [JAKE] });
  const r = await m.tache.executer();
  assertEquals(r, { dites: 1, erreurs: [] });
  assertEquals(m.postes.length, 1);
  assertEquals([m.postes[0].sujet, m.postes[0].pseudo], [311, "Jake"]);
  assertStringIncludes(m.postes[0].texte, "est au tableau");
  assertEquals(m.dites, ["15880:depot"]);
  assertEquals(m.notes, [{ tache: TACHE, traites: 1, erreurs: [] }]);
});

Deno.test("LE CODE VIENT DE LA DEMANDE ET DU MOMENT : DÉPÔT ET RETRAIT N'ONT PAS LE MÊME", async () => {
  const m = monter({ aDire: [JAKE, { ...JAKE, quand: "retrait" }] });
  await m.tache.executer();
  assertEquals(m.postes.length, 2);
  const [a, b] = m.postes.map((p) => p.code);
  assertEquals(a === b, false);
  assertStringIncludes(m.postes[1].texte, "bien été retirée");
  //  Une reprise porte le même code : l'adaptateur ne postera pas deux fois.
  const n = monter({ aDire: [JAKE] });
  await n.tache.executer();
  assertEquals(n.postes[0].code, a);
});

Deno.test("UNE RÉPONSE QUI NE PART PAS N'EST PAS NOTÉE, ET N'EMPÊCHE PAS LES AUTRES", async () => {
  const premier = monter({ aDire: [JAKE] });
  await premier.tache.executer();
  const codeDeJake = premier.postes[0].code;
  const m = monter({
    aDire: [JAKE, { ...JAKE, messageId: 15900, pseudo: "Erin" }],
    posteEchoue: (c) => c === codeDeJake,
  });
  const r = await m.tache.executer();
  assertEquals(r.dites, 1);
  assertEquals(m.dites, ["15900:depot"]);
  assertEquals(r.erreurs.length, 1);
  assertStringIncludes(r.erreurs[0], "t311, demande 15880 (depot) : forum muet");
});

Deno.test("SI LA BASE NE RÉPOND PAS, RIEN NE SE POSTE ET LE JOURNAL LE DIT", async () => {
  const m = monter({ lectureEchoue: true });
  const r = await m.tache.executer();
  assertEquals(r, { dites: 0, erreurs: ["ce qui reste à dire : base tombée"] });
  assertEquals(m.postes, []);
  assertEquals(m.notes.length, 1);
});

Deno.test("UNE ERREUR QUI N'EST PAS UNE Error EST DITE TELLE QUELLE", async () => {
  const notes: (readonly string[])[] = [];
  const tache = new RepondreAuxDemandesDeRp(
    { aDire: () => Promise.reject("rien"), dite: () => Promise.resolve() },
    { repondre: () => Promise.resolve(1) },
    { empreinte: () => Promise.resolve(new Uint8Array(32)) },
    {
      dernierPassage: () => Promise.resolve(null),
      noter: (_t, _n, erreurs) => {
        notes.push(erreurs);
        return Promise.resolve();
      },
    },
  );
  const r = await tache.executer();
  assertEquals(r.erreurs, ["ce qui reste à dire : rien"]);
  assertEquals(notes, [["ce qui reste à dire : rien"]]);
});
