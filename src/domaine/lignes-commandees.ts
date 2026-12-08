// ════════════════════════════════════════════════════════════════════
//  src/domaine/lignes-commandees.ts
//
//  LA FORME COMMUNE À L'ACHAT ET À LA VENTE : « tel objet, tant de
//  fois », écrit dans un message sous la forme `[[WM-MOT:idxN;idxN]]`.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  « Tu pourrais ajouter l'action de "Vendre un objet du sac" dans la
//  boutique de Rhode ? » — 8 décembre 2026.
//
//  Vendre, c'est dire les mêmes choses qu'acheter : quels objets, et
//  combien de chacun. Les mêmes bornes s'appliquent, les mêmes doublons
//  doivent fusionner pour la même raison, et le même refus lisible doit
//  sortir quand le bloc ne se lit pas.
//
//  RECOPIER `panier.ts` AURAIT ÉTÉ DEUX CENTS LIGNES EN DOUBLE, et
//  surtout deux endroits à corriger le jour où une borne bouge. Le jour
//  où l'un des deux serait corrigé seul, c'est la vente qui accepterait
//  ce que l'achat refuse — et personne ne le verrait avant qu'un joueur
//  ne trouve la faille.
//
//  ── CE QUI RESTE CHEZ L'APPELANT ────────────────────────────────────
//
//  LE MOT DU BLOC, et le nom qu'on donne à la chose dans les refus :
//  « le panier est vide » et « la vente est vide » ne se disent pas de
//  la même façon, et un message d'erreur qui parle de panier à qui
//  vendait est un message qu'on relit trois fois.
//
//  LE SENS, surtout. Ce module ne sait pas ce qu'est un prix, ni dans
//  quel sens va l'argent. Il lit « quoi, combien » et rien d'autre.
// ════════════════════════════════════════════════════════════════════

/** Une ligne. Pas de prix : la vérité est côté serveur, pour la vente
 *  comme pour l'achat. Le bloc dit QUOI et COMBIEN, jamais À QUEL
 *  PRIX — sans quoi un bloc tapé à la main fixerait ses propres
 *  tarifs. */
export type Ligne = {
  readonly objetId: number;
  readonly quantite: number;
};

export type Lecture =
  /** Ce message ne demande rien. Le cas courant. */
  | { readonly type: "aucun" }
  | { readonly type: "lignes"; readonly lignes: readonly Ligne[] }
  /** Un bloc est là, mais on refuse de deviner ce qu'il veut dire. */
  | { readonly type: "illisible"; readonly motif: string };

/** Les bornes. Elles ne protègent pas d'un tricheur — le solde et le
 *  sac s'en chargent — mais d'un débordement : `quantite::int * prix`
 *  est un entier 32 bits côté PostgreSQL, et une quantité absurde le
 *  ferait déborder AVANT la vérification. Une erreur de base de
 *  données au lieu d'un refus lisible. */
export const QUANTITE_MAX = 99;
export const LIGNES_MAX = 20;

const LIGNE = /^(\d{1,9})x(\d{1,3})$/;

/** La forme d'un bloc, pour un mot donné.
 *
 *  CONSTRUITE À CHAQUE APPEL, et pas gardée dans une constante de
 *  module : une expression `g` porte son `lastIndex`, et deux lecteurs
 *  qui partagent la même instance se marchent dessus. `panier.ts`
 *  remettait `lastIndex` à zéro à la main pour cette raison ; ici il
 *  n'y a rien à remettre. */
function formeDe(mot: string): RegExp {
  return new RegExp(`\\[\\[WM-${mot}:([^\\]]*)\\]\\]`, "g");
}

/** `[[WM-PANIER:990001x3;990002x1]]`, en texte brut.
 *
 *  Les crochets doubles, comme les marqueurs et les actions :
 *  Forumactif ne connaît pas cette balise, donc elle traverse
 *  l'éditeur, le BBCode et le nettoyage sans être transformée. */
export function ecrireUnBloc(mot: string, lignes: readonly Ligne[]): string {
  const corps = fusionner(lignes)
    .map(({ objetId, quantite }) => `${objetId}x${quantite}`)
    .join(";");
  return `[[WM-${mot}:${corps}]]`;
}

/**
 * Les lignes demandées dans un message.
 *
 * **Le premier bloc l'emporte**, comme la première action et la
 * première demande de clôture. Sans cette règle, coller le bloc
 * cinquante fois demanderait cinquante fois — et la limite de vingt
 * lignes ne servirait à rien.
 *
 * `quoi` est le nom de la chose dans les refus : « panier », « vente ».
 */
export function lireUnBloc(mot: string, quoi: string, texte: string): Lecture {
  const trouve = formeDe(mot).exec(texte);
  if (trouve === null) return { type: "aucun" };

  const corps = trouve[1].trim();
  if (corps === "") return { type: "illisible", motif: `${quoi} est vide` };

  const morceaux = corps.split(";").map((m) => m.trim()).filter((m) => m !== "");
  if (morceaux.length > LIGNES_MAX) {
    return { type: "illisible", motif: `plus de ${LIGNES_MAX} articles dans ${quoi}` };
  }

  const lignes: Ligne[] = [];
  for (const morceau of morceaux) {
    const m = LIGNE.exec(morceau);
    if (m === null) return { type: "illisible", motif: `« ${morceau} » ne se lit pas` };
    const objetId = Number(m[1]);
    const quantite = Number(m[2]);
    if (objetId === 0) return { type: "illisible", motif: "un objet sans identifiant" };
    if (quantite === 0) return { type: "illisible", motif: "une quantité nulle" };
    if (quantite > QUANTITE_MAX) {
      return { type: "illisible", motif: `plus de ${QUANTITE_MAX} fois le même article` };
    }
    lignes.push({ objetId, quantite });
  }

  const fusionnees = fusionner(lignes);
  //  La fusion peut faire dépasser une ligne qui ne dépassait pas :
  //  `12x60;12x60` fait 120. On revérifie APRÈS, sans quoi la borne se
  //  contournerait en dédoublant la ligne.
  for (const { quantite } of fusionnees) {
    if (quantite > QUANTITE_MAX) {
      return { type: "illisible", motif: `plus de ${QUANTITE_MAX} fois le même article` };
    }
  }
  return { type: "lignes", lignes: fusionnees };
}

/** Le texte sans aucun bloc de ce mot. */
export function sansLesBlocs(mot: string, texte: string): string {
  return texte.replace(formeDe(mot), "");
}

/** Les lignes, doublons additionnés, dans l'ordre de première
 *  apparition.
 *
 *  POURQUOI FUSIONNER ICI. `boutique_servir` remplit le sac avec un
 *  seul `insert … on conflict (joueur_id, objet_id) do update`, et
 *  **PostgreSQL refuse qu'un même `insert` touche deux fois la même
 *  ligne** — « ON CONFLICT DO UPDATE command cannot affect row a
 *  second time ». Deux lignes pour le même objet feraient donc échouer
 *  la transaction entière, et le joueur ne saurait pas pourquoi.
 *
 *  L'ORDRE EST STABLE EXPRÈS : la réponse de la boutique les énumère,
 *  et une liste qui change d'ordre d'un passage à l'autre donne
 *  l'impression que le serveur hésite. */
export function fusionner(lignes: readonly Ligne[]): Ligne[] {
  const vus = new Map<number, number>();
  for (const { objetId, quantite } of lignes) {
    vus.set(objetId, (vus.get(objetId) ?? 0) + quantite);
  }
  return [...vus].map(([objetId, quantite]) => ({ objetId, quantite }));
}
