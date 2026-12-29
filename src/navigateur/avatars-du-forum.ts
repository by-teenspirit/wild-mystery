// ════════════════════════════════════════════════════════════════════
//  src/navigateur/avatars-du-forum.ts
//
//  « On peut pas juste prendre l'avatar qu'ils portent actuellement ? »
//  — 29 décembre 2026.
//
//  L'AVATAR DE LA BASE VIEILLIT : il est noté une fois, à la validation,
//  et Jake en avait changé depuis. Celui que le membre porte AUJOURD'HUI
//  est dans la liste des membres du forum, une ligne par compte, avec
//  son image. Le répertoire et les bottins prennent celui-là, et ne
//  retombent sur la base que pour un compte que la liste ne montre pas.
//
//  Pur : on reçoit les lignes déjà lues (le lien du profil et l'adresse
//  de l'image), on rend la carte compte → avatar.
// ════════════════════════════════════════════════════════════════════

/** Une ligne de la liste des membres : le lien du profil, l'image. */
export type LigneDeMembre = {
  readonly lien: string;
  readonly image: string | null;
};

/** Le numéro de compte d'un lien de profil, `/u12` → 12 ; 0 sinon. */
export function compteDuLien(lien: string): number {
  const m = /^(?:https?:\/\/[^/]+)?\/u(\d+)$/.exec(lien.trim());
  return m === null ? 0 : Number(m[1]);
}

/** Les avatars portés, par compte.
 *
 *  ON N'ACCEPTE QUE DES ADRESSES HTTPS : une image en http serait
 *  bloquée sur une page https, et une adresse relative serait l'icône
 *  par défaut du forum, pas un visage. LE PREMIER VU GAGNE : une ligne
 *  ne se lit qu'une fois, et deux images pour un compte serait une
 *  liste mal lue — on ne choisit pas au hasard. */
export function avatarsDepuisLignes(lignes: readonly LigneDeMembre[]): Map<number, string> {
  const sortie = new Map<number, string>();
  for (const l of lignes) {
    const n = compteDuLien(l.lien);
    if (n <= 0 || sortie.has(n)) continue;
    const image = (l.image ?? "").trim();
    if (!/^https:\/\/\S+$/.test(image)) continue;
    sortie.set(n, image);
  }
  return sortie;
}

/** Les personnages, chacun avec l'avatar qu'il porte : celui du forum
 *  quand la liste le connaît, sinon celui de la base. */
export function avecLesAvatarsPortes<
  T extends { readonly forumUserId: number; readonly avatar: string },
>(
  personnages: readonly T[],
  portes: ReadonlyMap<number, string>,
): T[] {
  return personnages.map((p) => {
    const a = portes.get(p.forumUserId);
    return a === undefined || a === p.avatar ? p : { ...p, avatar: a };
  });
}
