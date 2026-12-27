// ════════════════════════════════════════════════════════════════════
//  src/application/message-de-refus.ts
//
//  Le message que le Maître du Jeu poste sous celui d'un joueur quand
//  son action a été refusée.
//
//  « Le refus existe déjà côté application, mais il part dans une
//  ligne d'erreur que personne ne lit — même famille que la fouille.
//  Il faudra qu'il se voie. » — 3 décembre.
//
//  ── CE QU'IL DIT, ET CE QU'IL NE DIT PAS ────────────────────────────
//
//  IL DIT POURQUOI, dans les mots de l'application : « tu n'as pas de
//  combat ouvert dans ce sujet », « tu n'as pas cet objet dans ton
//  sac », « ce n'est pas ton tour ». Ces phrases existaient déjà —
//  elles partaient au journal.
//
//  IL DIT AUSSI QUE RIEN N'A ÉTÉ DÉPENSÉ, et c'est la moitié qui
//  manquait le plus. « J'ai utilisé une potion dans ce sujet, c'est
//  marqué nulle part. Elle est toujours dans "mon sac" dans "où j'en
//  suis". » Le joueur ne savait pas si sa potion était perdue ou si
//  son clic n'avait rien fait — et les deux se ressemblent beaucoup
//  quand rien ne s'affiche.
//
//  IL NE GRONDE PAS. Un refus est presque toujours une méprise : le
//  mauvais compte, un tour d'avance, un objet déjà consommé. Le
//  message dit ce qui s'est passé et ce qu'on peut faire, et il
//  s'arrête là.
//
//  ── LE MARQUEUR N'EST PAS ICI ───────────────────────────────────────
//
//  L'adaptateur Forumactif le pose, comme pour les trois autres files.
//  Ce fichier ne connaît pas le forum, et c'est ce qui permet de
//  l'éprouver sans réseau.
// ════════════════════════════════════════════════════════════════════

import type { RefusEnAttente } from "./ports.ts";
import { echapper, enveloppe, joindre } from "./fiche-de-combat.ts";
import { annoncer } from "./annonce.ts";

/** Ce qu'on rassure, et c'est la question que le joueur se pose.
 *
 *  UNE ACTION REFUSÉE N'A RIEN CONSOMMÉ : la relève refuse AVANT
 *  d'écrire — l'objet n'est retiré du sac que par le tour, et le tour
 *  n'a pas été joué. Le dire ici évite la seule conclusion qu'on peut
 *  tirer du silence, qui est que la potion est partie en fumée. */
const RIEN_DE_PERDU = "Rien n'a été dépensé : ton sac et ton équipe n'ont pas bougé.";

/** Et ce qu'on propose, parce qu'un refus sans suite est une impasse. */
const A_REFAIRE = "Tu peux reposter ton action dans un nouveau message.";

/** Le message d'un refus.
 *
 *  `motif` NE SERT PAS AU TEXTE, et c'est volontaire : il porte le
 *  verbe demandé — « attaquer », « objet », « defier » — et le mettre
 *  dans la phrase ferait répéter au joueur ce qu'il vient d'écrire.
 *  Il reste dans la table, pour compter et pour retrouver. */
/** ── CE N'EST PAS TOUJOURS UN REFUS (0178) ────────────────────────
 *
 *  « X te défie », « X refuse le combat », « X propose d'arrêter » :
 *  des phrases courtes, à dire à l'autre dresseur sous le message qui
 *  les a causées. La file savait déjà tout faire — une ligne par
 *  message, reposter en cas de panne, se taire dans un sujet clos. */
export const MOTIF_ANNONCE = "annonce-de-combat";

export function redigerLeRefus(r: RefusEnAttente): string {
  if (r.motif === MOTIF_ANNONCE) return joindre([...annoncer("defi", echapper(r.phrase))]);
  return joindre([
    ...annoncer("refus", echapper(r.phrase)),
    enveloppe("fouille", [
      '<p class="wm-combat__surtitre">Rien ne s\'est passé</p>',
      `<p class="wm-combat__recit">${RIEN_DE_PERDU}</p>`,
      `<p class="wm-combat__appel">${A_REFAIRE}</p>`,
    ]),
  ]);
}
