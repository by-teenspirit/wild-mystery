// ════════════════════════════════════════════════════════════════════
//  src/navigateur/notifications.test.ts
//
//  **Le bloc ne doit annoncer que ce qui demande quelque chose.** Un
//  carnet qui annonce ses propres messages, ou un RP mis en pause
//  exprès, apprend à ne plus être lu — et c'est alors la vraie
//  nouvelle qu'on rate.
//
//  **Écarter range un MESSAGE, pas un sujet.** C'est la différence
//  entre « j'ai vu » et « ne me parle plus de ce RP », et seul le
//  premier est ce qu'on demande à une croix.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  CLE_ECARTEES,
  clefDeLaNouvelle,
  ECARTEES_GARDEES,
  ecarteesDepuis,
  FORUM_DES_FICHES,
  lesNouvelles,
  phraseDesNouvelles,
  texteDesEcartees,
} from "./notifications.ts";
import type { LigneDeRp } from "./tableau-des-rp.ts";

const MOI = "Jake Dalziel";

function ligne(p: Partial<LigneDeRp> & { sujetId: number }): LigneDeRp {
  return {
    titre: `Sujet ${p.sujetId}`,
    forumId: 12,
    forumNom: "Route 1",
    reponses: 3,
    dernierLe: "2026-12-07T10:00:00Z",
    dernierAuteur: "Erin Kavanagh",
    dernierMessage: 15900 + p.sujetId,
    extrait: "",
    etat: "",
    ordre: 0,
    description: "",
    ...p,
  };
}

Deno.test("ON ANNONCE CE QU'ON N'A PAS ÉCRIT SOI-MÊME", () => {
  const n = lesNouvelles([
    ligne({ sujetId: 1 }),
    ligne({ sujetId: 2, dernierAuteur: MOI }),
  ], MOI);
  assertEquals(n.map((x) => x.sujetId), [1]);
  assertEquals(n[0].qui, "Erin Kavanagh");
  assertEquals(n[0].quoi, "rp");
});

Deno.test("UN RP RANGÉ EXPRÈS NE SE RAPPELLE PAS À NOUS", () => {
  //  C'est la règle de `etatVu`, et elle vaut ici pour la même raison :
  //  mettre un RP en pause est un geste, l'annoncer le défait.
  for (const etat of ["prevu", "en-pause", "cloture", "solo"]) {
    assertEquals(lesNouvelles([ligne({ sujetId: 1, etat })], MOI), []);
  }
});

Deno.test("LA FICHE DE LIENS N'OBÉIT PAS AUX ÉTATS DES RP", () => {
  //  Personne n'écrit dans sa propre fiche de liens : `etatVu` la voit
  //  « solo », et une réponse y serait passée sous silence.
  const n = lesNouvelles([
    ligne({ sujetId: 9, forumId: FORUM_DES_FICHES, etat: "solo" }),
  ], MOI);
  assertEquals(n.length, 1);
  assertEquals(n[0].quoi, "fiche");
});

Deno.test("UNE LIGNE SANS AUTEUR N'EST PAS UNE RÉPONSE", () => {
  assertEquals(lesNouvelles([ligne({ sujetId: 1, dernierAuteur: "" })], MOI), []);
  //  Et un sujet de fiche que personne n'a encore lu non plus.
  assertEquals(
    lesNouvelles([ligne({ sujetId: 2, forumId: FORUM_DES_FICHES, dernierAuteur: "" })], MOI),
    [],
  );
});

Deno.test("LE PLUS RÉCENT EN HAUT, ET LES SANS-DATE À LA FIN", () => {
  const n = lesNouvelles([
    ligne({ sujetId: 1, dernierLe: "2026-12-01T10:00:00Z" }),
    ligne({ sujetId: 2, dernierLe: null }),
    ligne({ sujetId: 3, dernierLe: "2026-12-07T10:00:00Z" }),
  ], MOI);
  assertEquals(n.map((x) => x.sujetId), [3, 1, 2]);
});

Deno.test("ÉCARTER RANGE LE MESSAGE, ET LA RÉPONSE SUIVANTE REVIENT", () => {
  const avant = ligne({ sujetId: 1028, dernierMessage: 15900 });
  const clef = clefDeLaNouvelle(avant);
  assertEquals(clef, "t1028#15900");
  assertEquals(lesNouvelles([avant], MOI, new Set([clef])), []);

  //  QUELQU'UN RÉPOND ENCORE : nouveau numéro, nouvelle clef, la
  //  nouvelle est de retour sans qu'on ait rien à déranger.
  const apres = ligne({ sujetId: 1028, dernierMessage: 15901 });
  assertEquals(lesNouvelles([apres], MOI, new Set([clef])).length, 1);
});

Deno.test("UNE LIGNE SANS NUMÉRO DE MESSAGE S'ÉCARTE QUAND MÊME", () => {
  //  La table d'avant la 0059 n'a pas `dernierMessage`. La clef tombe
  //  sur le sujet : on tait une fois, et une seule — c'est mieux que
  //  de ne pas pouvoir écarter du tout.
  const l = ligne({ sujetId: 77, dernierMessage: null });
  assertEquals(clefDeLaNouvelle(l), "t77");
  assertEquals(lesNouvelles([l], MOI, new Set(["t77"])), []);
});

Deno.test("L'ADRESSE MÈNE AU MESSAGE, PAS EN HAUT DU SUJET", () => {
  const n = lesNouvelles([ligne({ sujetId: 1028, dernierMessage: 15900 })], MOI);
  assertEquals(n[0].adresse.includes("15900"), true, n[0].adresse);
});

Deno.test("LA PHRASE COMPTE, ET DISTINGUE LES DEUX SORTES", () => {
  const rien = lesNouvelles([], MOI);
  assertEquals(phraseDesNouvelles(rien), "");

  const un = lesNouvelles([ligne({ sujetId: 1 })], MOI);
  assertEquals(phraseDesNouvelles(un), "On t'a répondu : 1 RP.");

  const deux = lesNouvelles([
    ligne({ sujetId: 1 }),
    ligne({ sujetId: 2 }),
    ligne({ sujetId: 3, forumId: FORUM_DES_FICHES }),
  ], MOI);
  assertEquals(phraseDesNouvelles(deux), "On t'a répondu : 2 RP et ta fiche de liens.");
});

Deno.test("CE QU'ON RANGE SE RELIT, ET UNE VALEUR ABÎMÉE NE CASSE RIEN", () => {
  assertEquals([...ecarteesDepuis("t1#2 t3#4")], ["t1#2", "t3#4"]);
  assertEquals(ecarteesDepuis(null).size, 0);
  assertEquals(ecarteesDepuis("   ").size, 0);
  assertEquals([...ecarteesDepuis("t1#2   t3#4  ")], ["t1#2", "t3#4"]);

  //  ET LA LISTE NE GROSSIT PAS SANS FIN : une clef porte un numéro de
  //  message qui ne reviendra jamais.
  const beaucoup = Array.from({ length: ECARTEES_GARDEES + 30 }, (_, i) => `t${i}#${i}`);
  const garde = ecarteesDepuis(texteDesEcartees(beaucoup));
  assertEquals(garde.size, ECARTEES_GARDEES);
  assertEquals(garde.has("t0#0"), false, "les plus anciennes partent");
  assertEquals(garde.has(`t${ECARTEES_GARDEES + 29}#${ECARTEES_GARDEES + 29}`), true);
});

Deno.test("LA CLEF DE RANGEMENT PORTE LE PRÉFIXE DU PROJET", () => {
  //  `localStorage` est partagé avec le forum entier : une clef nue
  //  comme « ecartees » appartiendrait au premier script qui la prend.
  assertEquals(CLE_ECARTEES.startsWith("wm."), true);
});
