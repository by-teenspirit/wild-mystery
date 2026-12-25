/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/fiche-ecrite.ts
//
//  COUVERT PAR : outils/carnet.mjs — « l'aperçu suit tout ce qu'on
//  écrit ailleurs dans l'onglet ».
//
//  « on doit pouvoir voir tout ce qu'on actualise, qu'on remplit,
//  corrige » — 25 décembre 2026.
//
//  Quatre modules écrivent la fiche de liens : la forme, les blocs, les
//  liens, l'histoire. L'aperçu doit se repeindre après CHACUNE de leurs
//  écritures, et seulement une fois la base d'accord — un aperçu demandé
//  pendant que l'écriture voyage encore montrerait l'état d'avant.
//
//  Le 24 décembre, l'aperçu écoutait les clics de l'onglet et attendait
//  900 ms au jugé : une écriture lente arrivait après. Le signal part
//  maintenant de l'écriture elle-même, réussie.
// ════════════════════════════════════════════════════════════════════

const SIGNAL = "wm:fiche-ecrite";

/** Ce qui écrit dans la fiche le dit, une fois la base d'accord. */
export function signalerLaFicheEcrite(methode: string | undefined): void {
  const m = (methode ?? "GET").toUpperCase();
  if (m === "GET" || m === "HEAD") return;
  globalThis.document?.dispatchEvent(new CustomEvent(SIGNAL));
}

/** L'aperçu s'abonne. */
export function ecouterLaFicheEcrite(doc: Document, faire: () => void): void {
  doc.addEventListener(SIGNAL, faire);
}
