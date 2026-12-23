// ════════════════════════════════════════════════════════════════════
//  points-du-forum.ts — reconnaître le compteur de points de Forumactif
//
//  Forumactif tient ses propres points, un par message ou presque, et le
//  panneau les a renommés « ₽okédollars ». Ce n'est PAS l'argent du jeu,
//  que la base tient : le 23 décembre, Jake lisait 832 sur son profil et
//  en avait 30 à dépenser.
//
//  On le reconnaît à son LIBELLÉ. Son numéro de champ (`field_id-13`)
//  n'est écrit que sur la page de profil, pas à côté des messages.
// ════════════════════════════════════════════════════════════════════

/** Ce libellé est-il celui des points de Forumactif ? */
export function estLeCompteurDePoints(libelle: string): boolean {
  const mot = libelle.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  //  SANS LA PREMIÈRE LETTRE : c'est « ₽ » dans le panneau, et ce serait
  //  un « P » le jour où quelqu'un le réécrit.
  return /^\s*[p₽]?okedollars?\s*:?\s*$/.test(mot);
}
