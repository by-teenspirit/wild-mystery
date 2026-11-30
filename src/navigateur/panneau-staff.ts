// ════════════════════════════════════════════════════════════════════
//  src/navigateur/panneau-staff.ts
//  Ce que le panneau du staff affiche, sans toucher au DOM.
//
//  « Le panneau, faut le mettre dans la zone staff. » — 28 novembre.
//  Il vit donc dans un sujet de `/f106-gestion`, que les invités ne
//  voient pas. CE N'EST PAS LA SÉCURITÉ : la section cachée évite de
//  montrer le panneau à tout le monde, et c'est tout. Ce qui protège
//  vraiment est `est_staff()` côté base, qui refuse l'appel quelle que
//  soit la page d'où il part.
//
//  ── POURQUOI UN MODULE SANS DOM ─────────────────────────────────────
//
//  Trois choses se décident ici et n'ont rien à voir avec l'affichage :
//  ce que l'écran doit montrer selon l'état de la session, comment on
//  lit un numéro de membre tapé à la main, et ce qu'un refus de la base
//  veut dire pour la personne. Les trois se testent sans navigateur ;
//  le reste est du balisage.
// ════════════════════════════════════════════════════════════════════

/** Dans quel état le panneau se trouve. */
export type Etat =
  /** Pas de laissez-passer : le carnet n'est pas ouvert. */
  | { readonly quoi: "deconnecte" }
  /** Connectée, mais pas dans le groupe Administrateurs. */
  | { readonly quoi: "pas-staff" }
  /** Prêt, personne n'est encore cherchée. */
  | { readonly quoi: "vide" }
  /** Une recherche est en cours. */
  | { readonly quoi: "cherche" }
  | { readonly quoi: "joueur"; readonly vu: JoueurVu }
  | { readonly quoi: "refus"; readonly dit: string };

export type MedailleACocher = {
  readonly slug: string;
  readonly nom: string;
  readonly categorie: string;
  readonly exigence: string;
  readonly recompense: string;
};

export type MedailleObtenue = {
  readonly slug: string;
  readonly nom: string;
  readonly obtenueLe: string;
  readonly par: string;
};

export type JoueurVu = {
  readonly forumUserId: number;
  readonly pseudo: string;
  readonly obtenues: number;
  readonly total: number;
  readonly aDecerner: readonly MedailleACocher[];
  readonly obtenuesListe: readonly MedailleObtenue[];
};

/** Un numéro de membre, lu de ce que le staff a tapé.
 *
 *  ON ACCEPTE CE QU'ON COPIE VRAIMENT : un numéro, `/u4`, `u4`, une
 *  adresse entière de profil. Le staff a le profil sous les yeux, et
 *  lui demander d'extraire le nombre à la main est une occasion de se
 *  tromper d'un chiffre — sur une page qui décerne. */
export function numeroDeMembre(saisi: string): number | null {
  const trouve = saisi.trim().match(/(?:^|\/)u(\d+)|^(\d+)$/i);
  if (trouve === null) return null;
  const n = Number(trouve[1] ?? trouve[2]);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Ce qu'on dit à la personne quand la base refuse.
 *
 *  LES CODES DE LA BASE NE SONT PAS DES PHRASES. `PAS_STAFF` affiché
 *  tel quel laisse croire à une panne ; et un refus qu'on ne comprend
 *  pas se retente, ce qui est exactement ce qu'il ne faut pas faire
 *  avec un bouton qui verse de l'argent. */
export function enClair(code: string): string {
  switch (code) {
    case "PAS_STAFF":
      //  DEUX CAUSES, ET LA SECONDE EST LA PLUS FRÉQUENTE AU DÉBUT.
      //  Vu le 30 novembre : le panneau refusait un compte qui EST
      //  dans le groupe Administrateurs, parce que la relève n'avait
      //  pas encore recopié le groupe dans la base. La phrase
      //  n'accusait que la première cause, et envoyait chercher la
      //  panne du mauvais côté.
      return "Ce compte n'est pas reconnu comme staff. Soit il n'est pas " +
        "dans le groupe Administrateurs du forum, soit la relève n'a pas " +
        "encore recopié le groupe — elle le fait chaque nuit.";
    case "JOUEUR_INCONNU":
      return "Aucun personnage validé ne porte ce numéro de membre.";
    case "FORUM_USER_ID_MANQUANT":
      return "Il faut un numéro de membre.";
    case "MEDAILLE_INCONNUE":
      return "Cette médaille n'existe pas au catalogue.";
    case "MEDAILLE_AUTOMATIQUE":
      return "La relève décerne celle-là toute seule : elle tombera à la " +
        "date où la condition a été remplie, pas à celle du clic.";
    case "OBJET_INCONNU":
      return "Une récompense nomme un objet absent du catalogue. " +
        "Rien n'a été versé.";
    default:
      return `La base a refusé (${code}).`;
  }
}

/** Les médailles à cocher, rangées par catégorie et dans l'ordre reçu.
 *
 *  L'ordre vient de `rang`, celui du sujet t1012 : un panneau qui les
 *  listerait autrement que l'annexe obligerait à chercher deux fois. */
export function parCategorie(
  liste: readonly MedailleACocher[],
): { categorie: string; medailles: MedailleACocher[] }[] {
  const rangs: { categorie: string; medailles: MedailleACocher[] }[] = [];
  for (const m of liste) {
    const vu = rangs.find((r) => r.categorie === m.categorie);
    if (vu === undefined) rangs.push({ categorie: m.categorie, medailles: [m] });
    else vu.medailles.push(m);
  }
  return rangs;
}

/** La date du jour, au format que la base attend.
 *
 *  `YYYY-MM-DD` et pas un horodatage : le staff coche « c'était le
 *  24 », pas « c'était le 24 à 18 h 03 ». La base complète à minuit. */
export function dateDuJour(maintenant: Date): string {
  const d = (n: number) => String(n).padStart(2, "0");
  return `${maintenant.getFullYear()}-${d(maintenant.getMonth() + 1)}-${
    d(maintenant.getDate())
  }`;
}

/** Une date tapée par le staff est-elle acceptable ?
 *
 *  PAS DE DATE DANS L'AVENIR. Une médaille décernée demain ne se verra
 *  pas dans le relevé d'aujourd'hui, et personne ne comprendra pourquoi
 *  elle manque. Un champ `type="date"` ne l'empêche pas tout seul. */
export function dateAcceptable(saisie: string, maintenant: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saisie)) return false;
  return saisie <= dateDuJour(maintenant);
}
