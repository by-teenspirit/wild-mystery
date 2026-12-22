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

/** La ligne d'aide d'un raccourci, d'après son adresse, ou `null`
 *  pour une adresse qu'on ne connaît pas : le lien reste, sans aide. */
export function aideDuRaccourci(adresse: string): string | null {
  const id = /[?&]search_id=([a-z]+)\b/i.exec(adresse)?.[1]?.toLowerCase();
  if (id === undefined || !Object.hasOwn(AIDES, id)) return null;
  return AIDES[id];
}

/** Le nom du bouton qui replie les raccourcis. */
export const NOM_DU_BOUTON = "Raccourcis";
