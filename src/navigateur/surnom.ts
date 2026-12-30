// ════════════════════════════════════════════════════════════════════
//  src/navigateur/surnom.ts
//
//  Ce que l'écran sait d'un surnom avant que la base en entende parler.
//
//  « Permet aussi l'édition du surnom » — Callista, 14 décembre.
//
//  ── POURQUOI BORNER DEUX FOIS ───────────────────────────────────────
//
//  La `0121` refuse déjà un surnom trop long, et son refus est le seul
//  qui compte : personne ne peut le contourner. Ce fichier ne le
//  remplace pas, il le DOUBLE — et c'est une décision, pas un oubli.
//
//  Un joueur qui tape trente-deux caractères et apprend au relâchement
//  que c'est trop long a écrit pour rien. Un compteur qui descend sous
//  ses doigts lui dit la règle AVANT. Le refus de la base reste le
//  filet ; celui-ci est la rampe.
//
//  LES DEUX NOMBRES DOIVENT ÊTRE LE MÊME, et `surnom.test.ts` ouvre
//  `supabase/migrations/0121_le_surnom_s_ecrit.sql` pour le vérifier.
//  C'est la méthode de `fossiles-du-sac.ts`, qui relit le seed : une
//  seule vérité, contrôlée à la construction et pas à l'exécution.
//
//  ── LE MÉNAGE EST CELUI DE LA BASE, DANS L'AUTRE LANGAGE ────────────
//
//  Mêmes règles, à la lettre : les caractères de contrôle et les
//  espaces exotiques deviennent des espaces ordinaires, une suite
//  d'espaces vaut une espace, les bords sautent, le vide vaut « pas de
//  surnom ».
//
//  ON NE TRONQUE PAS. La longueur est un refus, pas une correction
//  silencieuse — couper à trente sans le dire laisserait le joueur
//  croire que tout a été enregistré. `trop()` dit non, l'écran montre
//  le compteur en rouge, et le bouton ne part pas.
//
//  ── ET APRÈS, C'EST CE QUE LA BASE REND QUI S'AFFICHE ───────────────
//
//  `renommer_un_pokemon` rend le surnom TEL QU'IL A ÉTÉ ENREGISTRÉ.
//  L'écran réaffiche donc la réponse, pas la saisie : si le ménage d'ici
//  et celui de là divergeaient un jour, c'est la base qu'on verrait, et
//  le joueur ne garderait pas un surnom que personne d'autre ne voit.
// ════════════════════════════════════════════════════════════════════

/** La longueur maximale d'un surnom, en caractères.
 *
 *  TRENTE, comme dans les jeux — et surtout comme la largeur d'une
 *  case de boîte : au-delà, le nom déborde ou se coupe partout où il
 *  s'affiche, la grille, la fiche, les messages du Maître du Jeu.
 *
 *  LE MÊME NOMBRE QUE `surnom_maximum()` DANS LA 0121, et l'essai le
 *  vérifie en ouvrant la migration. */
export const SURNOM_MAXIMUM = 30;

/*  LES CARACTÈRES QUI DEVIENNENT UNE ESPACE.

    DEUX FAMILLES, et il faut les deux :

    · LES CONTRÔLES — sauts de ligne, tabulations, retours chariot. Un
      surnom sur deux lignes casserait toutes les mises en page d'un
      coup.
    · LES ESPACES EXOTIQUES — insécable, cadratins, largeur nulle,
      séparateurs de ligne, idéographique, BOM. Celui de largeur nulle
      est le piège du lot : un surnom qui n'en contiendrait QUE
      s'afficherait comme vide tout en comptant comme un vrai surnom,
      et le nom d'espèce ne reviendrait jamais.

    ILS DEVIENNENT UNE ESPACE, ILS NE S'EFFACENT PAS : « Li\nlia » doit
    donner « Li lia », et pas « Lilia » — un mot que le joueur n'a pas
    écrit. */
/*  CONSTRUITE DEPUIS UNE CHAÎNE, ET PAS ÉCRITE EN LITTÉRAL.

    C'est un défaut payé, pas une préférence : U+2028 et U+2029 sont des
    SÉPARATEURS DE LIGNE pour JavaScript. Écrits dans un littéral
    `/.../`, ils y coupent la ligne pour de bon — « Unterminated regexp
    literal », et le module entier refuse de se charger. Le formateur
    les recopie tels quels, donc le problème revient à chaque
    `deno fmt` — qui vient d'ailleurs de transformer la séquence
    d'échappement écrite dans ce commentaire en vrai séparateur, et de
    faire crier le linter. Dans une CHAÎNE, l'échappement tient. */
const A_REMPLACER = new RegExp(
  "[\\u0000-\\u001F\\u007F\\u00A0\\u2000-\\u200F" +
    "\\u2028\\u2029\\u202F\\u205F\\u3000\\uFEFF]",
  "g",
);

/** Le surnom nettoyé, ou `null` s'il n'en reste rien.
 *
 *  `null` ET PAS `""` : c'est ce que la colonne porte quand il n'y a
 *  pas de surnom, et c'est `nomAffiche()` qui reprend alors le nom
 *  d'espèce tout seul. Une chaîne vide ferait un troisième état à
 *  gérer partout. */
export function surnomPropre(brut: string | null | undefined): string | null {
  if (typeof brut !== "string") return null;
  const propre = brut.replace(A_REMPLACER, " ").replace(/\s+/g, " ").trim();
  return propre === "" ? null : propre;
}

/** Combien de caractères il reste à écrire.
 *
 *  SUR LE TEXTE NETTOYÉ, et c'est tout l'intérêt : « Lilia » suivi de
 *  cinq espaces n'a pas consommé cinq caractères, et un compteur qui
 *  les décompterait ferait paniquer pour rien.
 *
 *  IL PEUT ÊTRE NÉGATIF. Un compteur bloqué à zéro ne dit pas de
 *  combien on dépasse, et c'est précisément ce qu'on veut lire quand on
 *  vient de coller un nom trop long. */
export function restant(brut: string | null | undefined): number {
  return SURNOM_MAXIMUM - (surnomPropre(brut) ?? "").length;
}

/** Trop long ? — la même borne que la base, du bon côté de l'écran. */
export function trop(brut: string | null | undefined): boolean {
  return restant(brut) < 0;
}

/** Y a-t-il quelque chose à envoyer ?
 *
 *  ── POURQUOI CETTE FONCTION EXISTE ────────────────────────────────
 *
 *  Pour ne PAS appeler la base quand rien n'a changé. `ranger` a la
 *  même précaution côté serveur — « on ne touche pas la base pour un
 *  déplacement nul » —, et `renommer_un_pokemon` aussi. La refaire ici
 *  évite l'aller-retour entier.
 *
 *  LE CAS QUI COMPTE : on ouvre le champ, on ne tape rien, on referme.
 *  Sans ce contrôle, chaque ouverture écrirait. */
export function aChange(
  brut: string | null | undefined,
  actuel: string | null | undefined,
): boolean {
  return surnomPropre(brut) !== surnomPropre(actuel);
}

/** Ce qu'on envoie à `renommer_un_pokemon`.
 *
 *  LE TEXTE BRUT, PAS LE NETTOYÉ. La base refait le ménage de toute
 *  façon, et lui envoyer notre version la priverait de ce que le joueur
 *  a réellement tapé — c'est elle qui tranche, pas nous. On envoie donc
 *  la saisie et on affiche la réponse.
 *
 *  `null` POUR EFFACER, et pas `""` : la colonne est nullable, et
 *  `surnom_propre` rend `null` pour une chaîne vide de toute façon. */
export function demandeDeRenommage(
  pokemonId: string,
  brut: string | null | undefined,
): { pokemonId: string; surnom: string | null } {
  return {
    pokemonId,
    surnom: typeof brut === "string" && brut.trim() !== "" ? brut : null,
  };
}

/** Ce qu'on dit au joueur une fois la base revenue.
 *
 *  ELLE NOMME LE RÉSULTAT, pas le geste : « Il s'appelle Lili. » et pas
 *  « Enregistré. » — on relit alors ce qui a été gardé, ce qui est la
 *  seule façon de voir qu'un surnom a été nettoyé.
 *
 *  C'EST LA MÊME RÈGLE QUE L'ACCUSÉ DES BOÎTES, qui nomme le pokémon et
 *  sa destination plutôt que de dire « fait ». */
export function motDuRenommage(
  espece: string,
  surnom: string | null,
): string {
  return surnom === null
    ? `Le surnom est retiré : c'est de nouveau ${espece}. Enregistré.`
    : `Il s'appelle ${surnom}. Enregistré.`;
}

/** Le surnom tel qu'on l'AFFICHE : une majuscule au début, pas de point
 *  au bout.
 *
 *  « Mettre automatiquement la majuscule au début, enlever le "." au
 *  cas où à la fin » — 30 décembre. La base garde ce que le joueur a
 *  écrit ; seul l'affichage est repris. DES POINTS DE SUSPENSION RESTENT :
 *  ils sont voulus, un point seul est une fin de phrase. */
export function surnomAffiche(brut: string | null | undefined): string {
  const propre = (surnomPropre(brut) ?? "").replace(/(?<!\.)\.$/, "").trim();
  const [premiere = "", ...reste] = [...propre];
  return premiere.toLocaleUpperCase("fr") + reste.join("");
}
