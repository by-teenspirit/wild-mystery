/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/plis.ts
//
//  COUVERT PAR : outils/accueil.mjs — un bloc replié le reste au
//  rechargement.
//
//  Un bloc qu'on replie reste replié d'une visite à l'autre. C'est un
//  confort d'affichage : il vit dans le navigateur, et une panne du
//  stockage rend le défaut.
// ════════════════════════════════════════════════════════════════════

import { StockageLocal } from "./stockage.ts";

const stockage = new StockageLocal();

export function estOuvert(cle: string, defaut: boolean): boolean {
  try {
    const v = stockage.lire(`wm.pli.${cle}`);
    return v === null ? defaut : v === "ouvert";
  } catch {
    return defaut;
  }
}

export function retenirLePli(cle: string, ouvert: boolean): void {
  try {
    stockage.ecrire(`wm.pli.${cle}`, ouvert ? "ouvert" : "replie");
  } catch { /* navigation privée : le pli ne tiendra pas, et c'est tout */ }
}
