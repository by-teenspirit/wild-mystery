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

/** Le corps, sans les citations des autres, mais avec les `<blockquote>`
 *  de mise en page.
 *
 *  « J'avais mis le blockquote dans ma réponse au rp, et le maître du jeu
 *  m'a dit que mon rp comportait 0 mot » — 31 décembre. La citation du
 *  forum porte un `<cite>` (« Noor a écrit : ») ; celle de la barre
 *  d'écriture n'en a pas, et ce qu'elle entoure est de la joueuse. De
 *  l'intérieur vers l'extérieur, pour les citations imbriquées. */
function sansLesMotsDesAutres(corps: string): string {
  const dedans = /<blockquote\b[^>]*>((?:(?!<\/?blockquote\b)[\s\S])*)<\/blockquote>/gi;
  let ici = corps;
  for (let i = 0; i < 20; i++) {
    const apres = ici.replace(
      dedans,
      (_, texte: string) => /<cite\b/i.test(texte) ? " " : ` ${texte} `,
    );
    if (apres === ici) break;
    ici = apres;
  }
  return ici;
}

/** Les mots d'un message du forum, lus dans son HTML. */
export function motsDuMessage(corps: string): number {
  const texte = texteDuMessage(sansLesMotsDesAutres(corps)).replace(/\[\[WM-[^\]]*\]\]/g, " ");
  //  UN MOT PORTE UNE LETTRE OU UN CHIFFRE : un tiret de dialogue n'en
  //  est pas un, et un RP en est plein.
  return texte.split(/\s+/).filter((m) => /[\p{L}\p{N}]/u.test(m)).length;
}
