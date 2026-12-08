// ════════════════════════════════════════════════════════════════════
//  src/domaine/revente.ts
//
//  Ce qu'un joueur REVEND dans un message, et à quel prix.
//
//  « Tu pourrais ajouter l'action de "Vendre un objet du sac" dans la
//  boutique de Rhode ? » — 8 décembre 2026.
//
//  ── LA MOITIÉ DU PRIX D'ACHAT ───────────────────────────────────────
//
//  Choisi le 8 décembre, et c'est la règle des jeux Pokémon : une
//  Potion achetée 300 se revend 150. Rien à saisir, rien à tenir à
//  jour — le prix de revente SE CALCULE depuis le catalogue, donc il
//  ne peut pas diverger de lui.
//
//  ARRONDI VERS LE BAS. Un prix impair existe au catalogue, et un
//  demi-pokédollar n'existe pas. Vers le bas plutôt que vers le haut
//  parce que la boutique ne doit jamais payer plus que la moitié
//  annoncée.
//
//  ── CE QUI NE SE REVEND PAS, ET POURQUOI C'EST UNE SEULE RÈGLE ──────
//
//  Callista a écarté trois choses : les fossiles, les objets
//  d'événement, et les cinq bons du forum. Les trois ont le même point
//  commun, et c'est déjà écrit dans le catalogue : **ils n'ont pas de
//  prix d'achat**. `supabase/seeds/fossiles.sql` pose `prix` nul sur
//  les quinze fossiles, et `data/objets.json` refuse un prix à tout ce
//  qui est hors boutique — `outils/objets.py` lève si on en met un.
//
//  Donc : CE QUI N'A PAS DE PRIX D'ACHAT N'A PAS DE PRIX DE REVENTE.
//  Une liste d'exceptions tenue à la main aurait été une quatrième
//  source de vérité, et celle qui serait oubliée le jour où un objet
//  d'événement entre au catalogue.
//
//  ── LE BLOC NE PORTE PAS LE PRIX ────────────────────────────────────
//
//  Comme le panier, et pour la même raison : c'est le serveur qui
//  relit le catalogue, vérifie que le sac contient bien ce qu'on lui
//  vend, crédite et retire — en une transaction. Un bloc trafiqué à la
//  main ne fait pas gagner d'argent ; au mieux il vend autre chose, ce
//  que n'importe qui peut faire en cliquant.
// ════════════════════════════════════════════════════════════════════

import { ecrireUnBloc, type Ligne, lireUnBloc, sansLesBlocs } from "./lignes-commandees.ts";

/** Une ligne de vente. Pas de prix : voir l'en-tête. */
export type LigneDeVente = Ligne;

export type LectureDeVente =
  /** Ce message ne vend rien. Le cas courant. */
  | { readonly type: "aucune" }
  | { readonly type: "vente"; readonly lignes: readonly LigneDeVente[] }
  | { readonly type: "illisible"; readonly motif: string };

/** Ce que la boutique paie pour un objet, d'après son prix d'achat.
 *
 *  `null` quand l'objet ne se revend pas : pas de prix d'achat, ou un
 *  prix qui ne vaut même pas un pokédollar une fois divisé. Un objet
 *  « vendu » pour zéro serait un objet qu'on perd en croyant le
 *  vendre. */
export function prixDeRevente(prixDAchat: number | null): number | null {
  if (prixDAchat === null || !Number.isFinite(prixDAchat)) return null;
  const moitie = Math.floor(prixDAchat / 2);
  return moitie > 0 ? moitie : null;
}

/** `[[WM-REVENTE:990001x3;990020x1]]`, en texte brut. */
export function ecrireUneVente(lignes: readonly LigneDeVente[]): string {
  return ecrireUnBloc("REVENTE", lignes);
}

/** Ce que ce message met en vente. Le premier bloc l'emporte. */
export function venteDe(texte: string): LectureDeVente {
  const lu = lireUnBloc("REVENTE", "la vente", texte);
  if (lu.type === "lignes") return { type: "vente", lignes: lu.lignes };
  if (lu.type === "aucun") return { type: "aucune" };
  return lu;
}

/** Le texte sans aucun bloc de vente. */
export function sansVentes(texte: string): string {
  return sansLesBlocs("REVENTE", texte);
}

/** Ce que la boutique paiera, d'après le catalogue qu'on lui donne.
 *
 *  Une ligne dont l'objet n'est pas au catalogue, ou ne se revend pas,
 *  vaut ZÉRO ici — et pas une erreur : l'écran est indicatif, c'est le
 *  serveur qui tranche. Afficher une erreur à ce stade reviendrait à
 *  dire au joueur que son panier est faux alors qu'il n'a encore rien
 *  envoyé. */
export function totalDeLaVente(
  lignes: readonly LigneDeVente[],
  catalogue: ReadonlyMap<number, number | null>,
): number {
  let somme = 0;
  for (const { objetId, quantite } of lignes) {
    somme += (prixDeRevente(catalogue.get(objetId) ?? null) ?? 0) * quantite;
  }
  return somme;
}
