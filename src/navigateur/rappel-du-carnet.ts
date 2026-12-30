// ════════════════════════════════════════════════════════════════════
//  src/navigateur/rappel-du-carnet.ts
//
//  COUVERT PAR : src/navigateur/rappel-du-carnet.test.ts, et
//  outils/navigation.mjs pour la page.
//
//  QUAND DIRE « RELIE TON CARNET » (30 décembre)
//
//  « Je pense que le carnet de bord c'est pas assez clair et intuitif
//  pour y accéder, il faudrait revoir tout ça. » Rien ne disait à un
//  membre validé qu'il lui restait une étape. Deux rappels désormais :
//  la pastille « à relier » du bouton de la barre, et un bandeau en haut
//  de l'accueil et de son profil.
//
//  ── LE COMPTE DE JEU, PAS LE GROUPE ─────────────────────────────────
//
//  Rappeler à quelqu'un une étape qu'il ne peut pas encore faire, c'est
//  l'envoyer se cogner à un formulaire muet. La liaison ne marche
//  qu'une fois la présentation validée : c'est la validation qui crée
//  le compte de jeu et enregistre l'adresse e-mail. On attend donc ce
//  compte, que `carte_dresseur` dit à tout le monde. (La clé de liaison
//  du profil ne sert pas : depuis la 0029, son champ est réservé au
//  staff et n'apparaît pas sur la page de son propriétaire.)
//
//  ── UNE QUESTION À LA BASE, RETENUE DOUZE HEURES ────────────────────
//
//  On ne la pose qu'aux deux endroits du bandeau. Ailleurs, la pastille
//  se fie à ce qu'on a retenu. Un carnet déjà relié sur ce navigateur
//  ne demande rien du tout.
// ════════════════════════════════════════════════════════════════════

/** Ce qu'on retient de la dernière réponse : `cle` vaut « a un compte
 *  de jeu », donc « peut relier son carnet ». */
export type CleVue = {
  readonly compte: number;
  readonly cle: boolean;
  readonly le: number;
};

export const CLEF_CLE_VUE = "wm.carnet.cle-vue";
export const CLEF_RAPPEL_FERME = "wm.carnet.rappel-ferme";

/** Douze heures : la validation crée le compte, et on ne veut pas
 *  attendre une journée pour le remarquer. */
export const DUREE_CLE_VUE = 12 * 60 * 60 * 1000;
/** « On peut le fermer : il revient au bout de trois jours. » */
export const DUREE_RAPPEL_FERME = 3 * 24 * 60 * 60 * 1000;

export function cleVueDepuis(
  brut: string | null,
  compte: number,
  maintenant: number,
): CleVue | null {
  if (brut === null) return null;
  try {
    const v = JSON.parse(brut) as Partial<CleVue>;
    if (v.compte !== compte || typeof v.cle !== "boolean" || typeof v.le !== "number") {
      return null;
    }
    if (maintenant - v.le > DUREE_CLE_VUE || v.le > maintenant) return null;
    return { compte, cle: v.cle, le: v.le };
  } catch {
    return null;
  }
}

/** Le bandeau se montre à l'accueil et sur SON profil, pas ailleurs :
 *  un bandeau sur chaque sujet se lirait comme une publicité. */
export function pageDuRappel(chemin: string, compte: number): boolean {
  if (chemin === "/" || chemin === "/forum" || chemin === "/index.htm") return true;
  return new RegExp(`^/u${compte}(?:[-/]|$)`).test(chemin);
}

export type Decision = {
  /** Faut-il demander à la base pour savoir ? */
  readonly lire: boolean;
  readonly pastille: boolean;
  readonly bandeau: boolean;
};

export function decider(e: {
  readonly relie: boolean;
  readonly cle: CleVue | null;
  readonly fermeLe: number | null;
  readonly maintenant: number;
  readonly icHaut: boolean;
}): Decision {
  if (e.relie) return { lire: false, pastille: false, bandeau: false };
  if (e.cle === null) return { lire: e.icHaut, pastille: false, bandeau: false };
  const ferme = e.fermeLe !== null && e.maintenant - e.fermeLe < DUREE_RAPPEL_FERME &&
    e.fermeLe <= e.maintenant;
  return { lire: false, pastille: e.cle.cle, bandeau: e.cle.cle && e.icHaut && !ferme };
}
