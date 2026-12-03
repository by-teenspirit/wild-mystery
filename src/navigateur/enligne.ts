// ════════════════════════════════════════════════════════════════════
//  src/navigateur/enligne.ts
//
//  « Qui est en ligne ? », maquette `390:3387`. Les RÈGLES, sans DOM.
//
//  ── CE QUE LE BLOC MONTRE, ET D'OÙ ÇA VIENT ─────────────────────────
//
//  Cinq choses, et elles n'ont pas la même source — c'est la seule
//  chose à savoir avant de lire ce fichier :
//
//    · le total de messages, le nombre de membres et le dernier
//      arrivé : ModernBB les écrit dans `.statistics`, en bas de
//      l'index. On les LIT, zéro requête ;
//    · qui est en ligne maintenant, et qui l'était dans les
//      vingt-quatre heures : Forumactif ne les sert QUE si l'option
//      est cochée dans le panneau d'administration. Relevé le
//      8 octobre sur Wild Mystery : elle ne l'est pas, et il n'y a
//      donc aucune liste dans la page ;
//    · le groupe du moment, sa description et son avantage : à nous,
//      dans `data/groupes.json`.
//
//  ── POURQUOI ON NE LIT PAS LES PHRASES ──────────────────────────────
//
//  ModernBB écrit « Nos membres ont posté un total de 436 messages ».
//  On pourrait y chercher un nombre à l'expression régulière. On ne le
//  fait pas : cette phrase change avec la LANGUE du forum, et avec les
//  réglages du panneau. Le jour où Callista passe le forum en anglais,
//  ou renomme ses libellés, une lecture par le texte rend zéro sans
//  rien dire.
//
//  Ce qui ne change pas, c'est la STRUCTURE : trois `.statistics-item`,
//  dans l'ordre, chacun avec son `<strong>`. On lit les positions.
// ════════════════════════════════════════════════════════════════════

/** Ce que l'index sait déjà dire du forum. */
export type Chiffres = {
  /** Le total de messages, ou `null` si la ligne manque. */
  readonly messages: number | null;
  readonly membres: number | null;
  /** Le dernier inscrit : son pseudo et l'adresse de son profil. */
  /** Le dernier membre enregistré. `couleur` est celle de son GROUPE,
   *  telle que Forumactif l'écrit — vide s'il n'en a pas, et c'est
   *  ainsi qu'on distingue une présentation validée d'une attente.
   *  Facultative : une page relevée avant le 3 décembre n'en a pas. */
  readonly dernierArrive:
    | { readonly pseudo: string; readonly url: string; readonly couleur?: string }
    | null;
};

/** Un groupe, tel que `data/groupes.json` le décrit. */
export type Groupe = {
  /** La clé qui donne ses deux jetons de couleur, `--wm-groupe-<clé>-…`. */
  readonly cle: string;
  readonly nom: string;
  readonly description: string;
  readonly avantage: string;
  /** Les numéros du Pokédex national de ses pokémons emblématiques. */
  readonly pokemons: readonly number[];
};

function texte(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

/** Lit un nombre écrit par Forumactif.
 *
 *  LES ESPACES DES MILLIERS COMPTENT : « 3 214 » porte une espace fine
 *  insécable qu'aucun `parseInt` ne franchit — il rend 3. La maquette
 *  montre justement « 3 214 messages », donc le cas n'est pas théorique.
 *  On les retire avant de lire, et on nomme les caractères plutôt que
 *  de faire confiance à `\s`. */
export function nombreEcrit(brut: string): number | null {
  const net = brut.replace(/[\s  ]/g, "");
  if (!/^\d+$/.test(net)) return null;
  const n = Number(net);
  return Number.isFinite(n) ? n : null;
}

/** Relit un groupe. Rend `null` dès qu'il lui manque de quoi s'afficher.
 *
 *  ── UN GROUPE SANS DESCRIPTION NE S'AFFICHE PAS ───────────────────────
 *
 *  `data/groupes.json` ne contient aujourd'hui qu'un groupe rempli — les
 *  cinq autres sont des trous, en attendant leurs textes. Un trou doit
 *  SE VOIR : une carte au nom d'un groupe et au corps vide ferait croire
 *  à une panne, et on chercherait le défaut dans le code. */
export function groupeDepuis(brut: unknown): Groupe | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const cle = texte(o.cle);
  const nom = texte(o.nom);
  const description = texte(o.description);
  if (cle === "" || nom === "" || description === "") return null;
  const pokemons = Array.isArray(o.pokemons)
    ? o.pokemons.filter((n): n is number =>
      typeof n === "number" && Number.isInteger(n) && n > 0
    )
    : [];
  return { cle, nom, description, avantage: texte(o.avantage), pokemons };
}

/** Un onglet de la bande des groupes.
 *
 *  ── POURQUOI IL N'EST PAS UN `Groupe` ─────────────────────────────────
 *
 *  La maquette `390:3387` dessine SIX icônes à gauche de la carte,
 *  une par groupe, et c'est la bande d'onglets. Elle en montre six même
 *  si un seul groupe a son texte — c'est la carte des groupes du forum,
 *  pas la liste de ceux qui sont prêts.
 *
 *  Or `groupeDepuis` refuse un groupe sans description, et il a raison :
 *  une carte vide ne vaut rien. Les deux besoins ne sont pas le même,
 *  donc l'onglet porte TOUJOURS sa clé et son nom, et son `groupe` vaut
 *  `null` tant que le texte n'est pas écrit. Le module affiche alors
 *  l'icône sans la rendre cliquable : la bande est complète, et rien
 *  d'ouvrable n'est vide.
 *
 *  Cinq des six le sont au 9 octobre, et ça se voit — c'est voulu. */
export type Onglet = {
  readonly cle: string;
  readonly nom: string;
  /** `null` tant que la description n'est pas écrite. */
  readonly groupe: Groupe | null;
};

/** La bande des groupes, dans l'ordre de `data/groupes.json`.
 *
 *  L'ORDRE EST CELUI DU FICHIER, et pas un tri : la maquette met
 *  Ho-Oh en haut, et c'est à Callista de décider de l'ordre en
 *  déplaçant les lignes. */
export function ongletsDesGroupes(brut: unknown): readonly Onglet[] {
  if (brut === null || typeof brut !== "object") return [];
  const liste = Array.isArray((brut as Record<string, unknown>).groupes)
    ? (brut as Record<string, unknown>).groupes as unknown[]
    : [];
  const sortie: Onglet[] = [];
  for (const c of liste) {
    if (c === null || typeof c !== "object") continue;
    const o = c as Record<string, unknown>;
    const cle = texte(o.cle);
    const nom = texte(o.nom);
    if (cle === "" || nom === "") continue;
    sortie.push({ cle, nom, groupe: groupeDepuis(c) });
  }
  return sortie;
}

/** Le groupe à montrer, d'après `data/groupes.json`.
 *
 *  `duMoment` nomme une clé ; changer de groupe, c'est changer ce mot.
 *  Si la clé ne désigne rien — un nom mal tapé, un groupe encore vide —
 *  on ne RETOMBE PAS sur le premier venu : afficher silencieusement un
 *  autre groupe que celui demandé est pire que de n'en afficher aucun,
 *  parce que personne ne s'aperçoit de l'erreur. */
export function groupeDuMoment(brut: unknown): Groupe | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const voulu = texte(o.duMoment);
  if (voulu === "") return null;
  const liste = Array.isArray(o.groupes) ? o.groupes : [];
  for (const c of liste) {
    const lu = groupeDepuis(c);
    if (lu !== null && lu.cle === voulu) return lu;
  }
  return null;
}

/** Vrai quand il n'y a rien du tout à montrer.
 *
 *  Le module s'arrête là : mieux vaut pas de bloc qu'un cadre avec
 *  trois tirets dedans. */
export function rienAMontrer(c: Chiffres, groupe: Groupe | null): boolean {
  return c.messages === null && c.membres === null && c.dernierArrive === null &&
    groupe === null;
}

// ── l'avatar du dernier arrivé ──────────────────────────────────────

/** Une image relevée sur une page de profil. */
export type ImageDeProfil = {
  /** Les classes de l'image et de ses parents, mises bout à bout. */
  readonly classes: string;
  readonly src: string;
  readonly largeur: number;
};

/** Choisit l'avatar parmi les images d'une page de profil.
 *
 *  ── POURQUOI IL FAUT CHOISIR ────────────────────────────────────────
 *
 *  « Pour le dernier arrivant, le rond à côté c'est pour afficher son
 *  avatar », 9 octobre. Forumactif ne sert cet avatar NULLE PART sur
 *  l'index : ni dans `.statistics`, ni dans les listes de connectés,
 *  ni dans aucune variable de `index_body`. Il faut aller le lire sur
 *  la page de profil, et une page de profil porte vingt images —
 *  drapeaux, rangs, boutons, pubs.
 *
 *  ── LA RÈGLE, DANS L'ORDRE ──────────────────────────────────────────
 *
 *  1. une image dont elle ou un parent porte « avatar » dans sa
 *     classe : c'est le nom que Forumactif donne à l'emplacement, et
 *     c'est le plus sûr ;
 *  2. sinon, une image servie depuis un dossier d'avatars — les deux
 *     hébergements de Forumactif écrivent le chemin en clair ;
 *  3. sinon rien. Un rond vide vaut mieux qu'un drapeau de pays à la
 *     place d'un visage.
 *
 *  LES TOUTES PETITES SONT ÉCARTÉES d'office : sous 40 px c'est une
 *  icône de rang ou un drapeau, jamais un avatar. */
export function avatarParmi(images: readonly ImageDeProfil[]): string | null {
  const assezGrande = images.filter((i) => i.largeur === 0 || i.largeur >= 40);
  const nommee = assezGrande.find((i) => /avatar/i.test(i.classes));
  if (nommee !== undefined) return nommee.src;
  const parLeChemin = assezGrande.find((i) => /\/avatars?\//i.test(i.src));
  return parLeChemin?.src ?? null;
}
