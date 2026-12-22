// ════════════════════════════════════════════════════════════════════
//  src/navigateur/raccourcis.ts
//
//  Les quatre raccourcis de recherche d'une page de forum, repliés
//  derrière un seul bouton « Raccourcis ». Piste C, choisie le 22
//  décembre.
//
//  Ici, ce que le menu sait de chaque lien : la ligne qui l'explique
//  sous son nom. Le module de la page s'occupe des nœuds.
//
//  ── LA CLÉ EST L'ADRESSE, PAS LE TEXTE ──────────────────────────────
//
//  Le gabarit écrit « Nouveaux messages », mais c'est un texte qu'on
//  peut retoucher dans le panneau. `search_id` est ce que Forumactif
//  lit : c'est lui qui dit vraiment où mène le lien.
// ════════════════════════════════════════════════════════════════════

const AIDES: Readonly<Record<string, string>> = {
  newposts: "depuis ta dernière visite",
  egosearch: "tout ce que tu as posté",
  unanswered: "les sujets qui attendent quelqu'un",
  activetopics: "ce qui a bougé aujourd'hui",
};

//  ── LES ICÔNES ─────────────────────────────────────────────────────
//
//  « Pourquoi y'a pas les icônes ? » — 22 décembre. La maquette les
//  prenait dans une police d'icônes que le forum ne charge pas. Elles
//  sont dessinées ici, au trait, dans une grille de 24 : rien à charger,
//  et elles prennent la couleur du texte qui les porte.
//
//  Chaque icône est une liste de tracés SVG (`d`).
const ICONES: Readonly<Record<string, readonly string[]>> = {
  //  une étincelle : ce qui est neuf
  newposts: ["M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"],
  //  une silhouette : les miens
  egosearch: ["M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8z", "M4 21c0-4 3.6-7 8-7s8 3 8 7"],
  //  une bulle et son point d'interrogation : personne n'a répondu
  unanswered: [
    "M4 5h16v11h-9l-5 4v-4H4z",
    "M10 9a2 2 0 1 1 3 1.7c-.7.4-1 .8-1 1.5",
    "M12 14.5v.01",
  ],
  //  une flamme : ce qui brûle aujourd'hui
  activetopics: [
    "M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4.5 3-6.5c0 2 1 3.5 2.5 3.5c0-3-1-5 .5-8z",
  ],
};

/** L'éclair du bouton « Raccourcis ». */
export const ICONE_DU_BOUTON: readonly string[] = ["M13 3L5 14h6l-1 7 8-11h-6z"];

function idDe(adresse: string): string | null {
  return /[?&]search_id=([a-z]+)\b/i.exec(adresse)?.[1]?.toLowerCase() ?? null;
}

/** La ligne d'aide d'un raccourci, d'après son adresse, ou `null`
 *  pour une adresse qu'on ne connaît pas : le lien reste, sans aide. */
export function aideDuRaccourci(adresse: string): string | null {
  const id = idDe(adresse);
  if (id === null || !Object.hasOwn(AIDES, id)) return null;
  return AIDES[id];
}

/** Les tracés de l'icône d'un raccourci, ou `null` : sans icône, le
 *  lien garde sa place, aligné sur les autres. */
export function iconeDuRaccourci(adresse: string): readonly string[] | null {
  const id = idDe(adresse);
  if (id === null || !Object.hasOwn(ICONES, id)) return null;
  return ICONES[id];
}

/** Le nom du bouton qui replie les raccourcis. */
export const NOM_DU_BOUTON = "Raccourcis";
