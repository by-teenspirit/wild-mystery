// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/fouille.test.ts
//
//  Ce fichier tient UNE chose : une ligne de file mal formée ne
//  traverse pas l'adaptateur.
//
//  Ce qui la traverserait partirait dans un sujet, et un message posté
//  ne se retire pas. « Tu fouilles  et ne trouves rien » resterait là,
//  et le joueur viendrait demander ce qu'il a obtenu — c'est exactement
//  le signalement du 3 décembre, en pire : un bug qui parle.
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertRejects, assertThrows } from "@std/assert";
import { AppelEchoue, type AppelSql } from "./appel.ts";
import { fouilleDepuis, FouillesSupabase } from "./fouille.ts";

/** La forme que `fouilles_a_poster` rend vraiment, lue dans la 0095. */
const EN_FILE = {
  messageId: 15756,
  sujetId: 1020,
  essais: 0,
  trouveLe: "2026-12-03T10:21:00+00:00",
  mentionne: "Jake Dalziel",
  zone: "Steppes Arides",
  issue: "morceau",
  montant: null,
  objetId: 991108,
  objet: "Morceau de Fossile Plaque",
  espece: null,
};

function espion(): { appeler: AppelSql; vus: [string, unknown][] } {
  const vus: [string, unknown][] = [];
  return {
    vus,
    appeler: (fonction, argument) => {
      vus.push([fonction, argument]);
      return Promise.resolve(fonction === "fouilles_a_poster" ? [EN_FILE] : null);
    },
  };
}

Deno.test("UNE LIGNE DE FILE COMPLÈTE SE LIT", () => {
  const f = fouilleDepuis(EN_FILE);
  assertEquals(f.messageId, 15756);
  assertEquals(f.sujetId, 1020);
  assertEquals(f.mentionne, "Jake Dalziel");
  assertEquals(f.zone, "Steppes Arides");
  assertEquals(f.issue, "morceau");
  assertEquals(f.objet, "Morceau de Fossile Plaque");
  //  `null` ET PAS `undefined` : le rédacteur n'a qu'un cas à tester.
  assertEquals(f.montant, null);
  assertEquals(f.espece, null);
});

Deno.test("UNE BREDOUILLE N'A NI MONTANT NI OBJET, ET C'EST VALIDE", () => {
  const f = fouilleDepuis({
    ...EN_FILE,
    issue: "bredouille",
    objetId: null,
    objet: null,
  });
  assertEquals(f.issue, "bredouille");
  assertEquals(f.objet, null);
});

Deno.test("UNE ISSUE INCONNUE NE PASSE PAS", () => {
  //  La base ne peut pas en rendre une autre — la contrainte de la 0095
  //  le lui interdit —, donc si elle arrive ici, c'est la lecture qui
  //  est cassée. Un encadré vide posté dans un sujet serait pire.
  assertThrows(
    () => fouilleDepuis({ ...EN_FILE, issue: "tresor" }),
    AppelEchoue,
    "issue inattendue",
  );
  assertThrows(() => fouilleDepuis({ ...EN_FILE, issue: null }), AppelEchoue);
});

Deno.test("UNE ZONE SANS NOM NE PASSE PAS", () => {
  //  C'est le nom de la zone qui rattache la réponse au geste, dans un
  //  sujet qui contient dix messages.
  assertThrows(
    () => fouilleDepuis({ ...EN_FILE, zone: "" }),
    AppelEchoue,
    "zone",
  );
  assertThrows(() => fouilleDepuis({ ...EN_FILE, zone: null }), AppelEchoue);
});

Deno.test("UN MESSAGE OU UN SUJET MANQUANT NE PASSE PAS", () => {
  //  Sans eux, la réponse n'a nulle part où aller.
  assertThrows(() => fouilleDepuis({ ...EN_FILE, messageId: null }), AppelEchoue);
  assertThrows(() => fouilleDepuis({ ...EN_FILE, sujetId: "1020" }), AppelEchoue);
  assertThrows(() => fouilleDepuis({ ...EN_FILE, mentionne: "" }), AppelEchoue);
});

Deno.test("UNE ISSUE QUI DONNE QUELQUE CHOSE DOIT PORTER CE QUELQUE CHOSE", () => {
  //  « Tu trouves : un objet. » posté dans un sujet ne se retire plus.
  assertThrows(
    () => fouilleDepuis({ ...EN_FILE, issue: "pokedollars", montant: null }),
    AppelEchoue,
    "pokedollars sans montant",
  );
  assertThrows(
    () => fouilleDepuis({ ...EN_FILE, issue: "pokedollars", montant: 0 }),
    AppelEchoue,
  );
  for (const issue of ["objet", "morceau", "fossile"]) {
    assertThrows(
      () => fouilleDepuis({ ...EN_FILE, issue, objet: null, objetId: null }),
      AppelEchoue,
      `${issue} sans objet`,
    );
  }
});

Deno.test("CE QUI N'EST PAS UN OBJET NE PASSE PAS", () => {
  for (const brut of [null, 42, "fouille", ["fouille"]]) {
    assertThrows(() => fouilleDepuis(brut), AppelEchoue);
  }
});

Deno.test("LA FILE SE LIT, ET UNE RÉPONSE QUI N'EST PAS UN TABLEAU LÈVE", async () => {
  const e = espion();
  const file = new FouillesSupabase(e.appeler);

  assertEquals((await file.aPoster(10)).length, 1);
  assertEquals(e.vus[0], ["fouilles_a_poster", { combien: 10 }]);

  const casse = new FouillesSupabase(() => Promise.resolve({ messageId: 1 }));
  await assertRejects(() => casse.aPoster(10), AppelEchoue, "tableau attendu");
});

Deno.test("CE QUI EST POSTÉ ET CE QUI A ÉCHOUÉ PARTENT AVEC LES BONNES CLÉS", async () => {
  const e = espion();
  const file = new FouillesSupabase(e.appeler);

  await file.postee(15756, 15800);
  assertEquals(e.vus[0], [
    "fouille_postee",
    { fouilleMessageId: 15756, messageId: 15800 },
  ]);

  await file.echouee(15756, "sujet verrouillé");
  assertEquals(e.vus[1], [
    "fouille_a_echoue",
    { fouilleMessageId: 15756, erreur: "sujet verrouillé" },
  ]);
});

Deno.test("LE COMPTEUR D'ESSAIS REMONTE, ET VAUT ZÉRO SANS RÉPONSE", async () => {
  //  C'est lui qui fait crier la tâche au-delà de dix essais. Avant que
  //  `fouille_a_echoue` rende un entier, il lisait zéro à chaque fois et
  //  une fouille bloquée réessayait en silence pour l'éternité.
  const file = new FouillesSupabase(() => Promise.resolve(7));
  assertEquals(await file.echouee(15756, "non"), 7);

  const muette = new FouillesSupabase(() => Promise.resolve(null));
  assertEquals(await muette.echouee(15756, "non"), 0);
});

Deno.test("UNE FOUILLE RÉSOLUE S'INSCRIT AVEC SES CLÉS NULLES EXPLICITES", async () => {
  const e = espion();
  const file = new FouillesSupabase(e.appeler);

  await file.inscrire({
    messageId: 15756,
    sujetId: 1020,
    joueurId: "6f0b3b7e-1e4a-4a0e-9a2a-4b7c0d6e1f22",
    zoneId: 36,
    issue: "bredouille",
  });

  assertEquals(e.vus[0], [
    "fouille_inscrire",
    {
      messageId: 15756,
      sujetId: 1020,
      joueurId: "6f0b3b7e-1e4a-4a0e-9a2a-4b7c0d6e1f22",
      zoneId: 36,
      issue: "bredouille",
      //  EXPLICITES : une clé absente se lit comme un oubli quand on
      //  regarde la requête dans les journaux.
      montant: null,
      objetId: null,
    },
  ]);
});
