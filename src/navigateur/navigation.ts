// ════════════════════════════════════════════════════════════════════
//  src/navigateur/navigation.ts
//
//  Ce que la barre et le panneau latéral affichent. Pur — aucun DOM,
//  aucun réseau.
//
//  ── DEUX BARRES, ET ON NE LES MÉLANGE PAS ───────────────────────────
//
//  La **barre normale** (`ul#modernbb-nav-menu`) porte le logo et les
//  cinq liens. La **barre Forumactif** (`#fa_toolbar`) porte le profil et
//  les notifications. Ce fichier décrit les deux, mais ce qui les
//  distingue tient à une règle :
//
//  **Les adresses de la barre Forumactif ne se fabriquent jamais.** La
//  déconnexion porte un jeton de session ; un lien reconstruit serait
//  faux, et le joueur verrait une page d'erreur au lieu de se
//  déconnecter. On réutilise l'ancre que la page contient déjà.
//
//  Les adresses de la barre normale, elles, sont des routes stables de
//  Forumactif (`/search`, `/groups`, `/privmsg`) : celles-là se posent
//  dans `data/navigation.json`.
//
//  ── ET LES PERSONNAGES NE S'INVENTENT PAS ───────────────────────────
//
//  La liste « Mes personnages » est le **switcheroo** : les comptes que
//  Forumactif connaît. Elle n'est donc pas dans un fichier de données et
//  ne peut pas l'être — elle se lit dans la page, et si la page n'en
//  porte aucun, la section ne s'affiche pas. Un personnage inventé dans
//  un panneau de changement de compte serait un bouton qui ne mène nulle
//  part, sous un nom qui n'existe pas.
// ════════════════════════════════════════════════════════════════════

export type Lien = {
  readonly clef: string;
  readonly titre: string;
  readonly adresse: string;
};

export type LienUtile = {
  readonly icone: string;
  readonly titre: string;
  /** `null` quand la page n'existe pas encore : affichée, pas cliquable. */
  readonly adresse: string | null;
};

export type EntreeDeCompte = {
  readonly icone: string;
  readonly titre: string;
  /** `{id}` y est remplacé par l'identifiant du compte. `null` = pas de page. */
  readonly modele: string | null;
  /** Réservée au staff : le coin du staff (28 décembre 2026). Les autres
   *  ne la voient pas — ce qui protège reste `est_staff()`, côté base. */
  readonly staff?: true;
};

/** Le renvoi vers « FAQ & suggestions » (24 décembre) : la ligne du
 *  pied de page. La pastille de la barre du haut a été retirée le 25.
 *
 *  TOUT OU RIEN. Une ligne de pied sans son lien serait une question
 *  posée dans le vide, et un lien sans adresse ne mènerait nulle part :
 *  s'il manque un morceau, la ligne ne s'affiche pas. */
export type Suggestion = {
  readonly adresse: string;
  readonly question: string;
  readonly lien: string;
};

/** Le bouton « Mon carnet » de la barre du haut (30 décembre).
 *
 *  « Je pense que le carnet de bord c'est pas assez clair et intuitif
 *  pour y accéder » : il n'était que dans le panneau latéral et dans le
 *  menu du nom. Il a maintenant sa place à côté du nom, sur chaque
 *  page, avec une pastille tant qu'il reste à relier (voir
 *  `rappel-du-carnet.ts`). TOUT OU RIEN, comme la suggestion. */
export type BoutonDuCarnet = {
  readonly adresse: string;
  readonly titre: string;
  /** Le mot de la pastille, « à relier ». */
  readonly pastille: string;
};

export type Navigation = {
  readonly liens: readonly Lien[];
  readonly utiles: readonly LienUtile[];
  readonly compte: readonly EntreeDeCompte[];
  readonly suggestion: Suggestion | null;
  readonly carnet: BoutonDuCarnet | null;
};

const VIDE: Navigation = { liens: [], utiles: [], compte: [], suggestion: null, carnet: null };

function carnetDepuis(v: unknown): BoutonDuCarnet | null {
  if (typeof v !== "object" || v === null) return null;
  const c = v as Record<string, unknown>;
  const ou = adresse(c.adresse);
  const titre = texte(c.titre);
  const pastille = texte(c.pastille);
  return ou === null || titre === "" || pastille === ""
    ? null
    : { adresse: ou, titre, pastille };
}

function texte(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

/** Une adresse interne au forum, ou null.
 *
 *  `//ailleurs.example` est refusé comme au sommaire des annexes : une
 *  adresse à double barre est protocole-relative, donc elle sort du
 *  forum tout en commençant par une barre. */
function adresse(v: unknown): string | null {
  const a = texte(v);
  return /^\/(?!\/)[^\s]*$/.test(a) ? a : null;
}

/** Un nom d'icône Material Symbols : des minuscules et des soulignés.
 *
 *  Borné parce qu'il entre dans le DOM comme contenu textuel : la police
 *  lit le mot, et un mot inattendu s'afficherait en toutes lettres au
 *  milieu de la barre. */
function icone(v: unknown): string {
  const i = texte(v);
  return /^[a-z][a-z0-9_]{0,31}$/.test(i) ? i : "";
}

export function navigationDepuis(donnees: unknown): Navigation {
  if (typeof donnees !== "object" || donnees === null) return VIDE;
  const d = donnees as Record<string, unknown>;

  const liens: Lien[] = [];
  if (Array.isArray(d.liens)) {
    for (const brut of d.liens) {
      if (typeof brut !== "object" || brut === null) continue;
      const l = brut as Record<string, unknown>;
      const titre = texte(l.titre);
      const clef = texte(l.clef);
      const ou = adresse(l.adresse);
      //  Un lien de la barre SANS adresse n'a pas de sens : la barre
      //  n'affiche que des destinations. C'est le panneau latéral qui
      //  montre ce qui n'existe pas encore.
      if (titre !== "" && clef !== "" && ou !== null) liens.push({ clef, titre, adresse: ou });
    }
  }

  const utiles: LienUtile[] = [];
  if (Array.isArray(d.utiles)) {
    for (const brut of d.utiles) {
      if (typeof brut !== "object" || brut === null) continue;
      const u = brut as Record<string, unknown>;
      const titre = texte(u.titre);
      if (titre === "") continue;
      utiles.push({ icone: icone(u.icone), titre, adresse: adresse(u.adresse) });
    }
  }

  const compte: EntreeDeCompte[] = [];
  if (Array.isArray(d.compte)) {
    for (const brut of d.compte) {
      if (typeof brut !== "object" || brut === null) continue;
      const c = brut as Record<string, unknown>;
      const titre = texte(c.titre);
      if (titre === "") continue;
      const m = texte(c.modele);
      compte.push({
        icone: icone(c.icone),
        titre,
        //  Le modèle garde son `{id}` : il n'est pas une adresse tant
        //  qu'on n'a pas l'identifiant, donc il ne passe pas par
        //  `adresse()`, qui le refuserait sur le `{`.
        modele: /^\/(?!\/)\S*$/.test(m) ? m : null,
        ...(c.staff === true ? { staff: true as const } : {}),
      });
    }
  }

  return {
    liens,
    utiles,
    compte,
    suggestion: suggestionDepuis(d.suggestion),
    carnet: carnetDepuis(d.carnet),
  };
}

function suggestionDepuis(brut: unknown): Suggestion | null {
  if (typeof brut !== "object" || brut === null) return null;
  const s = brut as Record<string, unknown>;
  const ou = adresse(s.adresse);
  const question = texte(s.question);
  const lien = texte(s.lien);
  if (ou === null || question === "" || lien === "") return null;
  return { adresse: ou, question, lien };
}

/** L'adresse d'une entrée de compte, pour un identifiant donné.
 *
 *  Rend `null` quand l'entrée n'a pas de page, ou quand on ne connaît pas
 *  l'identifiant alors que le modèle en demande un — plutôt qu'un lien
 *  vers `/u{id}` écrit en toutes lettres. */
export function adresseDeCompte(
  entree: EntreeDeCompte,
  identifiant: number | null,
): string | null {
  if (entree.modele === null) return null;
  if (!entree.modele.includes("{id}")) return entree.modele;
  if (identifiant === null || !Number.isInteger(identifiant) || identifiant <= 0) return null;
  return entree.modele.replace("{id}", String(identifiant));
}

/** Le lien de la barre qui correspond à la page courante, ou null.
 *
 *  La comparaison est sur le DÉBUT du chemin, et `/` est traité à part :
 *  sans ça, l'accueil serait actif sur toutes les pages du forum. */
export function lienCourant(liens: readonly Lien[], chemin: string): Lien | null {
  const c = chemin === "" ? "/" : chemin;
  //  Le plus long d'abord : `/search` avant `/`, sinon l'accueil gagne.
  const tries = [...liens].sort((a, b) => b.adresse.length - a.adresse.length);
  for (const l of tries) {
    if (l.adresse === "/") {
      if (c === "/" || /^\/(forum)?$/.test(c)) return l;
      continue;
    }
    if (c === l.adresse || c.startsWith(l.adresse + "/") || c.startsWith(l.adresse + "?")) {
      return l;
    }
  }
  return null;
}

/** La source de l'avatar, extraite de ce que Forumactif met dans
 *  `_userdata.avatar`.
 *
 *  **Ce n'est pas une adresse, c'est un fragment de HTML** : Forumactif y
 *  écrit `<img src="…" alt="" />`, parfois avec des guillemets échappés.
 *  C'est le même constat que fait le switcheroo, qui le lit à l'expression
 *  régulière plutôt qu'au DOM.
 *
 *  On ne l'injecte donc JAMAIS en `innerHTML` : on en tire la seule chose
 *  dont on a besoin — la source — et on fabrique notre propre `<img>`. Du
 *  HTML venu d'un champ de profil posé dans la page serait une porte
 *  ouverte, et une porte qu'on n'a aucune raison d'ouvrir.
 *
 *  Rend `null` quand il n'y a pas d'image : un compte sans avatar est un
 *  cas courant, et le menu s'affiche très bien sans. */
export function sourceDAvatar(brut: unknown): string | null {
  if (typeof brut !== "string") return null;
  //  Déjà une adresse nue, ce que certains thèmes posent.
  const nu = brut.trim();
  if (/^(https?:\/\/|\/)[^\s"'<>]+$/.test(nu)) return nu;
  const trouve = /<img[^>]*\ssrc\s*=\s*\\?["']([^"'\\]+)/i.exec(brut);
  if (trouve === null) return null;
  const src = trouve[1].trim();
  return /^(https?:\/\/|\/)[^\s"'<>]+$/.test(src) ? src : null;
}

export type Personnage = {
  readonly nom: string;
  /** L'identifiant que le switcheroo porte sur sa pastille (`data-id`).
   *
   *  **Ce n'est pas une adresse, et il n'y en a pas.** Relevé dans le
   *  code du switcheroo (`Lostmindy/switcheroo-fork`, lu le 6 octobre) :
   *  chaque compte est un `<li data-action="switcheroo">` **sans
   *  `href`**, et la bascule se fait au clic, par son propre script.
   *
   *  On garde donc l'identifiant pour retrouver la pastille et lui
   *  **déléguer le clic**. Fabriquer une adresse de bascule reviendrait à
   *  inventer une connexion — et une connexion inventée est au mieux un
   *  lien mort, au pire une page qui déconnecte. */
  readonly identifiant: string | null;
  readonly image: string | null;
  readonly actif: boolean;
};

/**
 * Les personnages lus dans la page, nettoyés.
 *
 * **Rien n'est complété.** Un personnage sans nom disparaît ; un
 * personnage sans adresse reste affiché mais ne bascule pas. On ne
 * devine ni le niveau, ni le groupe, ni l'image : ce que le switcheroo
 * ne donne pas ne s'affiche pas.
 */
export function personnagesDepuis(
  brut: readonly {
    nom: string;
    identifiant?: string | null;
    image?: string | null;
    actif?: boolean;
  }[],
): readonly Personnage[] {
  const vus = new Set<string>();
  const sortie: Personnage[] = [];
  for (const p of brut) {
    const nom = texte(p.nom);
    if (nom === "" || vus.has(nom)) continue;
    vus.add(nom);
    sortie.push({
      nom,
      //  Un identifiant est un nombre chez Forumactif. On le garde en
      //  texte — c'est ce que `data-id` rend — mais on refuse ce qui n'en
      //  est pas un : il sert à retrouver une pastille par sélecteur.
      identifiant: /^[0-9]{1,12}$/.test(texte(p.identifiant)) ? texte(p.identifiant) : null,
      image: typeof p.image === "string" && /^https?:\/\/|^\//.test(p.image) ? p.image : null,
      actif: p.actif === true,
    });
  }
  return sortie;
}

// ── le compteur de notifications ────────────────────────────────────

/**
 * Le nombre de notifications, tiré de ce que Forumactif écrit dans la
 * pastille.
 *
 * ── POURQUOI UNE FONCTION POUR TROIS CARACTÈRES ────────────────────
 *
 * « Le petit (3) en haut, tu pourrais le rendre plus visible ? »,
 * 13 novembre. Relevé : la pastille contient le texte `"(3)"` —
 * PARENTHÈSES COMPRISES. Elles viennent de la barre Forumactif, et
 * aucune feuille ne peut les retirer : le CSS ne coupe pas un nœud de
 * texte. Dans une pastille ronde, elles prennent la moitié de la place
 * et rapetissent le chiffre qu'on veut justement voir.
 *
 * ── ET RIEN D'AUTRE QUE DES CHIFFRES ───────────────────────────────
 *
 * Forumactif peut y écrire autre chose — un `99+` sur certains thèmes,
 * un libellé traduit, ou rien du tout. On ne rend donc un nombre que si
 * on en lit un, et `null` dans tous les autres cas : la pastille garde
 * alors son texte d'origine, qui est toujours plus juste qu'un chiffre
 * inventé.
 *
 * `null` aussi pour zéro : une pastille à zéro est un mensonge visuel,
 * et la feuille cache déjà le cas vide.
 */
export function compteDeNotifications(brut: string | null | undefined): string | null {
  if (typeof brut !== "string") return null;
  //  ON N'ACCEPTE QUE DES PARENTHÈSES AUTOUR, pas n'importe quoi qui
  //  ne soit pas un chiffre. Un `\D*` complaisant lisait « 99+ »
  //  comme « 99 » — et « 99+ » veut dire PLUS de 99 : on aurait
  //  annoncé moins de notifications qu'il n'y en a, en croyant
  //  nettoyer. Attrapé par son test.
  const chiffres = brut.trim().match(/^[\s([]*(\d{1,4})[\s)\]]*$/);
  if (chiffres === null) return null;
  const n = Number(chiffres[1]);
  return n > 0 ? String(n) : null;
}
