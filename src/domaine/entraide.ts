// ════════════════════════════════════════════════════════════════════
//  src/domaine/entraide.ts
//  Ce qui compte pour les médailles d'entraide (0179).
//
//  COUCHE DOMAINE : des fonctions pures.
//
//  « Je serais plutôt sur le fait de pousser les membres à être plus
//  investis dans le forum donc en postant dans les demandes ou en
//  proposant des suggestions, en souhaitant la bienvenue, en aidant un
//  joueur à lancer son personnage […] en lançant des rps libres. »
//  — Callista, 27 décembre 2026.
//
//  Les RP libres se comptent en base : `rp_demande` sait déjà quand
//  quelqu'un en rejoint un (0150).
// ════════════════════════════════════════════════════════════════════

/** Présentations (f7), et Présentations validées (f49) : la fiche
 *  change de forum à la validation, son numéro de sujet reste. */
export const FORUMS_DES_PRESENTATIONS: readonly number[] = [7, 49];

/** « Aide à la création de personnage », Zone invités. */
export const SUJET_D_AIDE = 999;

/** « Demandes » et « FAQ & suggestions ». */
export const SUJETS_DES_IDEES: readonly number[] = [995, 997];

/** En dessous, un message d'aide est un encouragement. */
export const LONGUEUR_D_UNE_AIDE = 100;

/** En dessous, un message n'est pas une demande qu'on peut suivre. */
export const LONGUEUR_D_UNE_IDEE = 30;

/** Les présentations des AUTRES parmi des sujets où l'on a écrit. Un
 *  sujet dont on ne sait pas qui l'a ouvert ne compte pas : ce pourrait
 *  être la sienne. */
export function bienvenuesParmi(
  moi: number,
  sujets: readonly {
    readonly sujetId: number;
    readonly forumId: number;
    readonly ouvertPar?: number | null;
  }[],
): number[] {
  return sujets
    .filter((s) =>
      FORUMS_DES_PRESENTATIONS.includes(s.forumId) &&
      s.ouvertPar !== null && s.ouvertPar !== undefined && s.ouvertPar !== moi
    )
    .map((s) => s.sujetId);
}

/** Le message porte le formulaire d'aide du forum. */
export function demandeDeLAide(corps: string): boolean {
  return /J(?:'|’|&#0?39;|&rsquo;)ai besoin d(?:'|’|&#0?39;|&rsquo;)aide pour lancer mon perso/i
    .test(corps);
}

/** Les pseudos des messages cités : « Noor a écrit: » dans un `<cite>`. */
export function pseudosCites(corps: string): string[] {
  return [
    ...new Set(
      [...corps.matchAll(/<cite[^>]*>([\s\S]*?)a écrit/gi)]
        .map((m) => m[1].replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim())
        .filter((p) => p !== ""),
    ),
  ];
}

/** Ce que la personne a tapé elle-même : le contenu du message, sans les
 *  citations, sans les balises. La signature et la colonne de profil
 *  sont hors de `div.content`. */
export function longueurDuTexte(corps: string): number {
  return texteDuMessage(corps).length;
}

/** Le texte lui-même, sur une ligne. */
export function texteDuMessage(corps: string): string {
  const debut = corps.search(/<div\b[^>]*\bclass="[^"]*\bcontent\b/i);
  let texte = debut < 0 ? corps : corps.slice(debut);
  const fin = texte.search(/<div\b[^>]*\bclass="[^"]*\b(?:signature|user_sig|post-footer)\b/i);
  if (fin >= 0) texte = texte.slice(0, fin);
  return texte
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}
