// ════════════════════════════════════════════════════════════════════
//  src/navigateur/infobulle.ts
//
//  Ce que l'infobulle de profil DIT. Pas comment elle s'ouvre, pas où
//  elle se pose : seulement la phrase et les numéros à demander.
//
//  Maquette `346:297`, note de code `346:475` : « elle est sans doute
//  l'élément le plus vu du forum après la barre de navigation ».
//
//  ── POURQUOI CE FICHIER EST SÉPARÉ DU MODULE ───────────────────────
//
//  Parce que la partie qui peut mentir est ici. Le module pose un
//  observateur et écrit dans un nœud ; ce fichier décide s'il faut
//  écrire « 2 badges » ou « aucun badge », et ce qu'on affiche d'un
//  joueur que la base ne connaît pas. Ça s'éprouve sans navigateur, et
//  ça doit l'être : une infobulle fausse se lit cent fois par jour.
//
//  ── LE PALIER, ET PAS UN NIVEAU ────────────────────────────────────
//
//  La maquette écrivait « niveau 14 ». Un dresseur n'a pas de niveau —
//  il a un PALIER, de 1 à 3, et c'est lui qui ouvre les zones. Tranché
//  le 3 décembre : « le palier, écrit en toutes lettres ».
// ════════════════════════════════════════════════════════════════════

/** Ce que la base sait d'un joueur, et qui ne vient pas du forum. */
export type FaitDeJeu = {
  readonly forumUserId: number;
  readonly palier: number;
  readonly badges: number;
};

/** Les numéros `/uN` d'une page, sans doublon et dans l'ordre d'arrivée.
 *
 *  UNE PAGE DE SUJET PORTE UNE CINQUANTAINE DE LIENS pour quatre ou
 *  cinq joueurs : relevé le 3 décembre sur `/t1020`, 49 liens. C'est
 *  tout l'intérêt de dédoublonner ici plutôt que d'envoyer la liste
 *  telle quelle.
 *
 *  ON ACCEPTE CE QUI SUIT LE NUMÉRO : `/u4`, mais aussi `/u4rpgsheet`
 *  et `/u4friends`, qui sont des liens de profil comme les autres.
 *  Ce qu'on refuse, c'est `/users` ou `/unanswered` — d'où le chiffre
 *  obligatoire juste après le `u`. */
export function comptesDeLaPage(hrefs: Iterable<string>): readonly number[] {
  const vus = new Set<number>();
  for (const href of hrefs) {
    const m = /^\/u(\d{1,9})(?:[a-z].*)?$/.exec(href);
    if (m === null) continue;
    const n = Number(m[1]);
    if (n > 0) vus.add(n);
  }
  return [...vus];
}

/** Les faits rendus par `infobulles(p)`, rangés par numéro de compte.
 *
 *  UNE LIGNE MALFORMÉE EST IGNORÉE, pas une erreur : l'infobulle garde
 *  alors ce que le forum en dit, ce qui est exactement le repli prévu
 *  pour un compte sans fiche validée. Lever ici viderait toutes les
 *  infobulles de la page pour un seul joueur de travers. */
export function faitsDepuis(brut: unknown): ReadonlyMap<number, FaitDeJeu> {
  const par = new Map<number, FaitDeJeu>();
  if (!Array.isArray(brut)) return par;
  for (const ligne of brut) {
    if (typeof ligne !== "object" || ligne === null) continue;
    const o = ligne as Record<string, unknown>;
    const id = o.forumUserId;
    const palier = o.palier;
    const badges = o.badges;
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) continue;
    if (typeof palier !== "number" || !Number.isInteger(palier)) continue;
    if (typeof badges !== "number" || !Number.isInteger(badges) || badges < 0) continue;
    par.set(id, { forumUserId: id, palier, badges });
  }
  return par;
}

/** « 2 badges », « 1 badge », « aucun badge ».
 *
 *  LE CSS NE SAIT PAS ACCORDER, et « 0 badges » dans l'élément le plus
 *  vu du forum se remarque. */
function badges(n: number): string {
  if (n <= 0) return "aucun badge";
  return n === 1 ? "1 badge" : `${n} badges`;
}

function messages(n: number): string {
  if (n <= 0) return "aucun message";
  return n === 1 ? "1 message" : `${n} messages`;
}

/** La ligne de chiffres de l'infobulle.
 *
 *  ── CE QU'ELLE DIT QUAND ON NE SAIT PAS ────────────────────────────
 *
 *  Sans fait de jeu — compte sans fiche validée, ou base injoignable —
 *  il reste le nombre de messages, qui vient du gabarit et non de nous.
 *  La phrase se raccourcit ; elle ne porte pas de trou, et surtout pas
 *  un « palier ? » qui ferait croire à une panne.
 *
 *  Sans rien du tout, on rend la chaîne vide : le module n'écrit alors
 *  pas la ligne, plutôt que d'en poser une vide qui prendrait sa place
 *  dans la mise en page. */
export function ligneDuJeu(fait: FaitDeJeu | undefined, nbMessages: number | null): string {
  const bouts: string[] = [];
  if (fait !== undefined) {
    bouts.push(`palier ${fait.palier}`, badges(fait.badges));
  }
  if (nbMessages !== null && Number.isFinite(nbMessages)) {
    bouts.push(messages(nbMessages));
  }
  return bouts.join(" · ");
}

/** Le nombre de messages, tiré du texte que le gabarit rend.
 *
 *  `{POSTS}` arrive dans une phrase — « Messages: 12 » — parce que
 *  c'est ainsi que ModernBB l'écrit, et que notre gabarit garde la
 *  variable telle quelle. On en relit le nombre plutôt que de
 *  demander au forum une seconde fois ce qu'il a déjà dit.
 *
 *  LES ESPACES DE MILLIERS COMPTENT : « 1 248 » est un nombre, pas
 *  deux. L'espace insécable aussi — Forumactif en met. */
export function messagesDepuis(texte: string | null | undefined): number | null {
  if (typeof texte !== "string") return null;
  const m = /(\d[\d   ]*)/.exec(texte);
  if (m === null) return null;
  const n = Number(m[1].replace(/[  \s]/g, ""));
  return Number.isFinite(n) ? n : null;
}
