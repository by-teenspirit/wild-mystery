// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/refus.test.ts
//
//  Ce que la file des refus relit, et ce qu'elle refuse de relire.
//
//  LA PHRASE EST LE MESSAGE. Sans elle, il ne resterait qu'un titre et
//  un encadré qui n'explique rien — posté sous le message du joueur,
//  lu, et marqué comme fait. Mieux vaut lever et laisser la ligne en
//  file.
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertStringIncludes } from "@std/assert";
import { refusDepuis, RefusSupabase } from "./refus.ts";

/** La forme que `refus_a_poster` rend vraiment, lue dans la 0099. */
const EN_FILE = {
  messageId: 15761,
  sujetId: 1020,
  essais: 0,
  refuseLe: "2026-12-03T18:04:00+00:00",
  mentionne: "Jake Dalziel",
  motif: "objet",
  phrase: "tu n'as pas cet objet (9901) dans ton sac",
};

function espion(
  reponse: (fonction: string) => unknown,
): { appeler: (f: string, p: unknown) => Promise<unknown>; vus: [string, unknown][] } {
  const vus: [string, unknown][] = [];
  return {
    vus,
    appeler: (fonction: string, params: unknown) => {
      vus.push([fonction, params]);
      return Promise.resolve(reponse(fonction));
    },
  };
}

Deno.test("UNE LIGNE DE LA FILE SE RELIT ENTIÈRE", () => {
  assertEquals(refusDepuis(EN_FILE), {
    messageId: 15761,
    sujetId: 1020,
    mentionne: "Jake Dalziel",
    essais: 0,
    motif: "objet",
    phrase: "tu n'as pas cet objet (9901) dans ton sac",
  });
});

Deno.test("SANS PHRASE, ON LÈVE PLUTÔT QUE DE POSTER UN MESSAGE VIDE", () => {
  let leve: unknown = null;
  try {
    refusDepuis({ ...EN_FILE, phrase: "" });
  } catch (e) {
    leve = e;
  }
  assertStringIncludes(String(leve), "phrase");
});

Deno.test("   ni sans mention : la phrase s'ouvrirait sur une virgule", () => {
  let leve: unknown = null;
  try {
    refusDepuis({ ...EN_FILE, mentionne: "" });
  } catch (e) {
    leve = e;
  }
  assertStringIncludes(String(leve), "mentionne");
});

Deno.test("LA FILE SE DEMANDE AVEC SON NOMBRE", async () => {
  const e = espion((f) => f === "refus_a_poster" ? [EN_FILE] : null);
  const lus = await new RefusSupabase(e.appeler).aPoster(10);
  assertEquals(lus.length, 1);
  assertEquals(e.vus[0], ["refus_a_poster", { combien: 10 }]);
});

Deno.test("CE QUI EST POSTÉ ET CE QUI A ÉCHOUÉ PORTENT LES BONS NOMS", async () => {
  const e = espion(() => 3);
  const a = new RefusSupabase(e.appeler);
  await a.postee(15761, 15799);
  assertEquals(e.vus[0], [
    "refus_poste",
    { refusMessageId: 15761, messageId: 15799 },
  ]);
  const essais = await a.echouee(15761, "verrouillé");
  assertEquals(e.vus[1], [
    "refus_a_echoue",
    { refusMessageId: 15761, erreur: "verrouillé" },
  ]);
  //  LE COMPTEUR REVIENT, et c'est lui qui décide si la tâche crie.
  assertEquals(essais, 3);
});

Deno.test("   et une base muette rend zéro, pas null", async () => {
  //  `null >= 10` est faux pour toujours : la tâche ne crierait jamais.
  const e = espion(() => null);
  assertEquals(await new RefusSupabase(e.appeler).echouee(15761, "x"), 0);
});

Deno.test("L'INSCRIPTION PORTE LES CINQ CHAMPS DE LA TABLE", async () => {
  const e = espion(() => null);
  await new RefusSupabase(e.appeler).inscrire({
    messageId: 15761,
    sujetId: 1020,
    joueurId: "abc",
    motif: "objet",
    phrase: "tu n'as pas cet objet dans ton sac",
  });
  assertEquals(e.vus[0], [
    "refus_inscrire",
    {
      messageId: 15761,
      sujetId: 1020,
      joueurId: "abc",
      motif: "objet",
      phrase: "tu n'as pas cet objet dans ton sac",
    },
  ]);
});
