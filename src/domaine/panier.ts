// ════════════════════════════════════════════════════════════════════
//  src/domaine/panier.ts
//
//  Ce qu'un joueur COMMANDE dans un message, et la forme que ça prend
//  dans le texte. Le pendant de `action.ts` pour la boutique.
//
//  Même décision qu'au 2 octobre : le joueur ne tape pas de syntaxe, il
//  clique dans le premier message du sujet de boutique, et c'est notre
//  JavaScript qui écrit le bloc. Le format peut donc être strict et laid.
//
//  ── LE BLOC NE PORTE AUCUN PRIX, ET C'EST LA RÈGLE QUI COMPTE ────────
//
//  La planche 30 : « La vérité est côté serveur. Le panier ne débite
//  rien : c'est `commander()` qui relit les prix dans sa propre table,
//  vérifie l'argent, débite et remplit l'inventaire, en une
//  transaction. » Le bloc dit donc QUOI et COMBIEN, jamais À QUEL PRIX.
//
//  Conséquence : un bloc trafiqué à la main ne fait pas gagner d'argent.
//  Au mieux il commande autre chose — ce que n'importe qui peut faire en
//  cliquant —, et le solde est vérifié de toute façon. Il n'y a donc
//  rien à signer ici, contrairement au bilan de clôture.
//
//  ── POURQUOI LES DOUBLONS SONT FUSIONNÉS ICI ─────────────────────────
//
//  `boutique_servir` remplit le sac avec un seul `insert … select …
//  on conflict (joueur_id, objet_id) do update`. **PostgreSQL refuse
//  qu'un même `insert` touche deux fois la même ligne** — « ON CONFLICT
//  DO UPDATE command cannot affect row a second time ». Deux lignes pour
//  le même objet dans un panier feraient donc échouer la transaction
//  entière, et le joueur ne saurait pas pourquoi.
//
//  On additionne donc avant d'écrire, et c'est le bon endroit : la
//  lecture du bloc est la frontière, et une règle appliquée à la
//  frontière ne se contourne pas.
//
//  LA BASE LE FAIT AUSSI, depuis la migration 0011, et ce n'est pas une
//  redondance : un bloc écrit à la main ne passe jamais par ici. Le
//  défaut a été relevé en vrai le 5 octobre contre un PostgreSQL 16, et
//  `src/contrat/boutique.supabase.test.ts` le garde fermé des deux
//  côtés.
//
//  ── UN PANIER ILLISIBLE N'EST PAS UN MESSAGE SANS PANIER ─────────────
//
//  `actionDe` ignore un verbe inconnu : rater une fouille coûte un tour.
//  Rater une commande, c'est un joueur qui attend des objets qui
//  n'arriveront jamais. On distingue donc les trois cas, et la relève
//  peut répondre « je n'ai pas compris, voilà pourquoi » — la table
//  `commande` a un état `refusee` et une colonne `motif` pour ça.
// ════════════════════════════════════════════════════════════════════

//  ── CE FICHIER NE PORTE PLUS LA MÉCANIQUE, 8 DÉCEMBRE ──────────────
//
//  Elle est dans `lignes-commandees.ts`, parce que la VENTE dit les
//  mêmes choses que l'achat — quels objets, combien de chacun — avec
//  les mêmes bornes et la même fusion des doublons. Deux copies,
//  c'étaient deux endroits à corriger le jour où une borne bouge, et
//  le jour où l'un des deux serait corrigé seul, la vente accepterait
//  ce que l'achat refuse.
//
//  CE FICHIER GARDE SON NOM ET SON API : il dit ce qu'est un PANIER,
//  et c'est tout ce que ses appelants ont jamais eu besoin de savoir.

import {
  ecrireUnBloc,
  type Ligne,
  LIGNES_MAX as LIGNES,
  lireUnBloc,
  QUANTITE_MAX as QUANTITE,
  sansLesBlocs,
} from "./lignes-commandees.ts";

/** Une ligne de panier. Pas de prix : voir l'en-tête. */
export type LignePanier = Ligne;

export type LecturePanier =
  /** Ce message ne commande rien. Le cas courant. */
  | { readonly type: "aucun" }
  | { readonly type: "panier"; readonly lignes: readonly LignePanier[] }
  /** Un bloc est là, mais on refuse de deviner ce qu'il veut dire. */
  | { readonly type: "illisible"; readonly motif: string };

export const QUANTITE_MAX = QUANTITE;
export const LIGNES_MAX = LIGNES;

/** `[[WM-PANIER:990001x3;990002x1]]`, en texte brut. */
export function ecrireUnPanier(lignes: readonly LignePanier[]): string {
  return ecrireUnBloc("PANIER", lignes);
}

/** Le panier commandé dans un message. Le premier bloc l'emporte. */
export function panierDe(texte: string): LecturePanier {
  const lu = lireUnBloc("PANIER", "le panier", texte);
  return lu.type === "lignes" ? { type: "panier", lignes: lu.lignes } : lu;
}

/** Le texte sans aucun bloc de panier. */
export function sansPaniers(texte: string): string {
  return sansLesBlocs("PANIER", texte);
}
