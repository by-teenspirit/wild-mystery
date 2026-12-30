/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  module-messages-pris.ts — un message rangé dans le précédent en ressort
//
//  COUVERT PAR : outils/sujet.mjs (« une signature mal fermée… »)
//
//  « Je crois que quand y'a une signature, ça casse tout » — 30
//  décembre 2026, avec une capture : le message d'après dessiné DANS le
//  précédent, son corps écrasé en une colonne.
//
//  La signature est du HTML de joueur, collé tel quel par Forumactif.
//  Un `<table>` ou un `<div>` laissé ouvert, et le navigateur range dans
//  ce tableau tout ce qui suit — les messages d'après compris. Le
//  gabarit n'y peut rien. On répare donc l'arbre une fois lu : chaque
//  message pris dans un autre en ressort, avec tout ce qui le suivait
//  dans sa prison, et se pose juste après celui qui l'avait avalé. Les
//  messages gardent leur ordre ; la signature reste mal fermée, mais
//  elle ne contient plus qu'elle-même.
// ════════════════════════════════════════════════════════════════════

/** Un message de sujet, et pas un bloc qui porterait la même classe :
 *  Forumactif donne `id="p<numéro>"` à chacun. */
const MESSAGE = '.post[id^="p"]';

/** Ressort chaque message pris dans un autre. Rend combien ont bougé. */
export function sortirLesMessagesPris(doc: Document): number {
  let n = 0;
  //  UNE BORNE, par prudence : chaque tour sort un message d'un niveau,
  //  et une page en a au plus quelques dizaines.
  for (let tour = 0; tour < 500; tour++) {
    const pris = doc.querySelector<HTMLElement>(`${MESSAGE} ${MESSAGE}`);
    if (pris === null) break;
    const hote = pris.parentElement?.closest<HTMLElement>(MESSAGE);
    if (hote === null || hote === undefined) break;
    //  CE QUI SUIVAIT LE MESSAGE DANS SA PRISON le suit dehors : les
    //  messages d'après, la pagination. Dans l'ordre où ils étaient.
    const sortants: Node[] = [];
    for (let e: Node | null = pris; e !== null; e = e.nextSibling) sortants.push(e);
    hote.after(...sortants);
    n++;
  }
  return n;
}
