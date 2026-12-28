// ════════════════════════════════════════════════════════════════════
//  src/domaine/reponse-de-rp.ts
//  Ce qui fait une réponse de RP pour les paliers (0185).
//
//  COUCHE DOMAINE : des fonctions pures.
//
//  « 15 puis 75 réponses de RP de 300 mots » — 27 décembre 2026. On
//  compte sur le message PUBLIÉ, sans les citations ni les marqueurs du
//  jeu. Mesuré sur deux forums : neuf réponses sur dix font au moins
//  trois cents mots.
// ════════════════════════════════════════════════════════════════════
import { texteDuMessage } from "./entraide.ts";

export const MOTS_D_UNE_REPONSE = 300;

/** « Cent mots minimum pour déclencher une rencontre. En dessous, tu
 *  écris quand même, tu ne croises simplement personne. » — le règlement,
 *  porté au jeu le 27 décembre 2026. */
export const MOTS_POUR_UNE_RENCONTRE = 100;

/** Les mots d'un message du forum, lus dans son HTML. */
export function motsDuMessage(corps: string): number {
  const texte = texteDuMessage(corps).replace(/\[\[WM-[^\]]*\]\]/g, " ");
  //  UN MOT PORTE UNE LETTRE OU UN CHIFFRE : un tiret de dialogue n'en
  //  est pas un, et un RP en est plein.
  return texte.split(/\s+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;
}
