// ════════════════════════════════════════════════════════════════════
//  src/application/message-des-demandes-de-rp.ts
//
//  « il faut un retour à la personne (son rp a été ajouté là haut) et
//  quand il retire, le MJ passe aussi pour dire que ça a bien été
//  retiré » — 23 décembre 2026.
//
//  Deux réponses, courtes : la demande est au tableau, ou elle a bien
//  été retirée. Le tableau dit tout le reste.
// ════════════════════════════════════════════════════════════════════

import { annoncer } from "./annonce.ts";
import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import type { DemandeADire } from "./ports.ts";

const TYPES: Readonly<Record<DemandeADire["type"], string>> = {
  capture: "capture",
  combat: "combat",
  normal: "normal",
};

/** « ta demande de RP capture », « ton RP libre « Au sommet » ». */
function laDemande(d: DemandeADire): string {
  if (d.quoi === "libre") {
    const titre = d.rpTitre.trim();
    return titre === "" ? "ton RP libre" : `ton RP libre « ${titre} »`;
  }
  return `ta demande de RP ${TYPES[d.type]}`;
}

export function redigerLaReponseALaDemande(d: DemandeADire): string {
  if (d.quand === "retrait") {
    return joindre([
      ...annoncer(
        "partenaires",
        echapper(
          `${laDemande(d)} a bien été retiré${d.quoi === "libre" ? "" : "e"} du tableau.`,
        ),
      ),
      enveloppe("partenaires", [
        '<p class="wm-combat__recit">Tu peux en poster une nouvelle quand tu veux.</p>',
      ]),
    ]);
  }
  const suite = d.quoi === "libre"
    ? "Il en partira dès que quelqu'un y aura répondu, ou à sa clôture."
    : "Quand tu as trouvé, clique « J'ai trouvé » sur ta carte ; « Retirer » l'enlève.";
  return joindre([
    ...annoncer(
      "partenaires",
      echapper(`${laDemande(d)} est au tableau, en haut du sujet.`),
    ),
    enveloppe("partenaires", [
      `<p class="wm-combat__appel">${echapper(suite)}</p>`,
    ]),
  ]);
}
