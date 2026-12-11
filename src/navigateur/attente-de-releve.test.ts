// ════════════════════════════════════════════════════════════════════
//  src/navigateur/attente-de-releve.test.ts
//
//  Les quatre conditions, une par une, et le piège qui les justifie :
//  un bilan de la relève porte `[[WM:…]]`, qui commence comme
//  `[[WM-ACTION:…]]`. Sans le quatrième essai, le compteur se
//  rallumerait sous chaque réponse pour annoncer une réponse à une
//  réponse.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { attendUneReaction, messageQuiAttend, type MessageVu } from "./attente-de-releve.ts";

const MOI = 4;
const UN_AUTRE = 5;

function m(id: number, auteurId: number, corps: string): MessageVu {
  return { id, auteurId, corps };
}

Deno.test("un message de moi qui porte une action attend", () => {
  assertEquals(
    messageQuiAttend([m(15803, MOI, "<p>test</p>[[WM-ACTION:fouiller]]")], MOI),
    15803,
  );
});

Deno.test("et les trois marqueurs comptent", () => {
  assertEquals(attendUneReaction("[[WM-ACTION:fouiller]]"), true);
  assertEquals(attendUneReaction("[[WM-FOSSILE:ambre:entier]]"), true);
  assertEquals(attendUneReaction("[[WM-PANIER:990001x3]]"), true);
  //  LE COMPTOIR DE RACHAT EST L'AUTRE RAYON DE LA BOUTIQUE.
  //  `commandesDuSujet` lit les deux pour `ServirUneCommande` ; ne
  //  compter que les achats aurait laissé sans compteur la moitié
  //  des commandes, celle qu'on remarque le moins.
  assertEquals(attendUneReaction("[[WM-REVENTE:990020x2]]"), true);
});

Deno.test("UN BILAN DE LA RELÈVE N'ATTEND RIEN, et c'est le piège", () => {
  //  `[[WM:` commence comme `[[WM-ACTION:`. Sans ce contrôle, le
  //  compteur se rallumerait sous chaque réponse.
  assertEquals(attendUneReaction("[[WM:eyJzIjoxMDM2fQ:WM-NKRL-MV6]]"), false);
  assertEquals(
    messageQuiAttend([m(15804, MOI, "FOUILLE … [[WM:eyJzIjoxMDM2fQ:WM-NKRL-MV6]]")], MOI),
    null,
  );
});

Deno.test("un message de RP ordinaire n'attend rien", () => {
  assertEquals(
    messageQuiAttend([m(15800, MOI, "<p>Il marche sur la plage.</p>")], MOI),
    null,
  );
});

Deno.test("LE MESSAGE D'UN AUTRE N'AFFICHE PAS DE COMPTEUR", () => {
  assertEquals(
    messageQuiAttend([m(15803, UN_AUTRE, "[[WM-ACTION:fouiller]]")], MOI),
    null,
  );
});

Deno.test("SEUL LE DERNIER COMPTE : une réponse arrivée éteint le compteur", () => {
  const sujet = [
    m(15803, MOI, "[[WM-ACTION:fouiller]]"),
    m(15804, 3, "FOUILLE … [[WM:eyJzIjoxMDM2fQ:WM-NKRL-MV6]]"),
  ];
  assertEquals(messageQuiAttend(sujet, MOI), null);
});

Deno.test("et une nouvelle demande après une réponse rallume le compteur", () => {
  const sujet = [
    m(15803, MOI, "[[WM-ACTION:fouiller]]"),
    m(15804, 3, "[[WM:eyJzIjoxMDM2fQ:WM-NKRL-MV6]]"),
    m(15805, MOI, "[[WM-ACTION:fouiller]]"),
  ];
  assertEquals(messageQuiAttend(sujet, MOI), 15805);
});

Deno.test("un visiteur sans compte ne voit jamais de compteur", () => {
  assertEquals(messageQuiAttend([m(15803, MOI, "[[WM-ACTION:fouiller]]")], null), null);
});

Deno.test("et un sujet vide ne casse rien", () => {
  assertEquals(messageQuiAttend([], MOI), null);
});
