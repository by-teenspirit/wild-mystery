// ════════════════════════════════════════════════════════════════════
//  src/application/annonce.ts
//
//  LA TÊTE D'UN MESSAGE DU MAÎTRE DU JEU : un titre, puis une phrase
//  qui nomme le joueur. L'encadré habituel vient dessous.
//
//  ── CE QUI A ÉTÉ DEMANDÉ, MOT POUR MOT ──────────────────────────────
//
//  « Quand le Maître du Jeu poste dans les zones sauvages, j'aime bien
//  un titre : Apparition d'un nouveau pokémon, combat avec un pokémon
//  sauvage. Fouille d'une zone. Et en dessous, un petit texte :
//  @Jake Dalziel, un nouveau pokémon est apparu. […] en dessous
//  encore, l'encadré que tu mets d'habitude. » — 3 décembre.
//
//  Elle a donné six phrases et trois titres, et ajouté : « si tu as
//  d'autres cas, tu peux faire les phrases ». Les six sont ici au mot
//  près ; les autres sont écrites sur le même patron — deuxième
//  personne, une seule information, pas de point d'exclamation sauf
//  quand il y a de quoi se réjouir.
//
//  ── POURQUOI LE TAG DEVIENT UNE PHRASE ──────────────────────────────
//
//  Le 18 novembre : « mieux afficher le tag, le styliser, le mettre en
//  titre ou en sous-titre ». Le nom seul est donc devenu le titre du
//  message. Le 3 décembre : « ne le mets pas en titre, laisse-le en
//  normal ».
//
//  Les deux demandes ne se contredisent pas, elles se suivent : un nom
//  propre tout seul faisait un mauvais titre, et maintenant qu'il y a
//  un vrai titre au-dessus, le nom peut redevenir ce qu'il est — le
//  début d'une phrase.
//
//  ── LA MENTION RESTE À L'ADAPTATEUR, ET C'EST VOULU ─────────────────
//
//  La forme `@"Pseudo"`, guillemets droits compris, est une convention
//  de Forumactif : c'est elle qui déclenche la notification, et un nom
//  en deux mots ne marche pas sans les guillemets. Elle n'a rien à
//  faire dans une règle du jeu.
//
//  `QUI` est donc un trou que ce fichier laisse dans la phrase, et que
//  `adaptateurs/forumactif/publication.ts` remplit. Si le message
//  n'est destiné à personne, le trou se referme proprement : la
//  phrase reprend une majuscule plutôt que de s'ouvrir sur une
//  virgule.
// ════════════════════════════════════════════════════════════════════

import { echapper, joindre } from "./fiche-de-combat.ts";

/** Le trou que l'adaptateur remplit avec `@"Pseudo"`.
 *
 *  Une balise inventée plutôt qu'un `{pseudo}` ou un `%s` : si jamais
 *  elle traversait sans être remplacée, le navigateur n'afficherait
 *  rien du tout au lieu d'accolades au milieu d'une phrase. */
export const QUI = "<wm-qui></wm-qui>";

/** Les titres, tels qu'elle les a écrits. */
export const TITRES = {
  rencontre: "Apparition d'un nouveau pokémon",
  combat: "Combat avec un pokémon sauvage",
  duel: "Duel entre deux dresseurs",
  double: "Combat en 2v2",
  defi: "Combat entre dresseurs",
  fouille: "Fouille d'une zone",
  recherche: "Recherche dans une zone",
  cloture: "Clôture du sujet",
  laboratoire: "Retour du laboratoire",
  boutique: "Commande à la boutique",
  //  « Si tu as d'autres cas, tu peux faire les phrases. » En voici
  //  un, et c'est le plus utile : jusqu'à la 0099, une action refusée
  //  ne disait rien du tout et le joueur voyait un clic sans effet.
  refus: "Action impossible",
  //  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste après
  //  le message d'un joueur simplement pour l'informer que sa demande a
  //  bien été prise en compte » — 7 décembre 2026. Un seul titre pour
  //  les quatre gestes : c'est la pension qui parle, et le geste se lit
  //  dans la phrase juste en dessous.
  pension: "Pension",
  marche: "Marché des dresseurs",
  //  Le nom du sujet t93, tel qu'il est sur le forum.
  miracle: "L'échange miracle",
  //  t311, depuis la 0154.
  partenaires: "Demander un RP",
  //  t215, depuis la 0155.
  refuge: "Le refuge de Rhode",
} as const;

export type Titre = keyof typeof TITRES;

/** La tête d'un message : le titre, puis la phrase.
 *
 *  `phrase` commence par la suite de la mention — « , un nouveau
 *  pokémon est apparu. » — et pas par une majuscule : c'est le nom du
 *  joueur qui ouvre la phrase. Ce fichier ajoute la virgule, pour
 *  qu'aucun appelant ne l'oublie. */
export function annoncer(titre: Titre, phrase: string): readonly string[] {
  return [
    `<p class="wm-mj__titre">${echapper(TITRES[titre])}</p>`,
    `<p class="wm-mj__dit">${QUI}, ${phrase}</p>`,
  ];
}

/** Est-ce qu'un corps porte déjà sa tête ?
 *
 *  L'adaptateur s'en sert pour savoir s'il doit encore poser l'ancien
 *  `<p class="wm-tag">` au-dessus. Tant que tous les messages du
 *  Maître du Jeu ne sont pas passés à l'annonce, les deux formes
 *  cohabitent — et il vaut mieux le dire ici que de le deviner là-bas. */
export function porteUneAnnonce(corps: string): boolean {
  return corps.includes('class="wm-mj__titre"');
}

/** Pose la tête au-dessus d'un encadré déjà écrit. */
export function avecAnnonce(titre: Titre, phrase: string, encadre: string): string {
  return joindre([...annoncer(titre, phrase), encadre]);
}
