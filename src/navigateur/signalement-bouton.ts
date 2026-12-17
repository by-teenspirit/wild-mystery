// ════════════════════════════════════════════════════════════════════
//  src/navigateur/signalement-bouton.ts
//  OÙ le bouton « signaler sa présentation » apparaît, et COMMENT le
//  message voyage jusqu'au formulaire.
//
//  CE QUE LE MESSAGE DIT est dans `signalement.ts`, écrit le 25
//  novembre et inchangé : lien de la présentation, prénom, nom de
//  famille, région d'origine, statut marital, lieu de vie, poste
//  vacant, autres comptes. Ce fichier-ci ne s'occupe que du trajet.
//
//  « Tu as rajouté le bouton ? » — 30 novembre. Non : le message
//  existait depuis cinq jours, et rien ne l'appelait. Le texte de t50
//  nommait un bouton qui n'était nulle part.
//
//  ── LE SUJET A CHANGÉ : t53 → t50 ───────────────────────────────────
//
//  `signalement.ts` parle de t53, le sujet du 25 novembre. Il ne
//  répond plus ; « ça permet d'écrire une réponse pré-remplie ici »
//  pointait le 30 novembre sur t50, « Informations sur les
//  présentations », qui est bien dans la section des Présentations.
//
//  ── POURQUOI LE MESSAGE EST CONSTRUIT AVANT LE VOYAGE ───────────────
//
//  La fiche n'existe que sur la page de la présentation. Le
//  formulaire est sur une autre page, après un chargement complet :
//  il n'a plus rien à lire. On écrit donc le message là où la fiche
//  est, et on l'emporte.
// ════════════════════════════════════════════════════════════════════

/** La section des présentations. Pas celle des validées : la fiche y
 *  est déplacée APRÈS validation, et la signaler deux fois n'a pas de
 *  sens. */
export const FORUM_PRESENTATIONS = 7;

/** Le sujet où l'on signale. */
export const SUJET_SIGNALEMENT = 50;

const MARQUE = "#wm-signalement=";

/** Ce que le bouton emporte d'une page à l'autre. */
export type Bagage = {
  /** Le chemin du sujet de présentation. */
  readonly fiche: string;
  /** Le nom du personnage, tel que la fiche le porte. */
  readonly nom: string;
};

/** L'adresse du formulaire, avec de quoi réécrire le message.
 *
 *  ── ON N'EMPORTE PAS LE MESSAGE, MAIS SA MATIÈRE ────────────────────
 *
 *  Première écriture : le message entier voyageait dans le fragment.
 *  Ça marchait tant qu'il était en texte brut ; mis en forme, il
 *  emporte des balises, et le fragment devient un endroit d'où l'on
 *  peut faire écrire du HTML dans un message signé par quelqu'un
 *  d'autre. Deux lignes suffisent à le reconstruire à l'arrivée — un
 *  chemin de sujet et un nom — et ces deux-là se vérifient.
 *
 *  LE FRAGMENT, ET PAS AUTRE CHOSE : il part avec la navigation, ne
 *  quitte jamais le navigateur, n'est pas envoyé au serveur, et se
 *  lit sans rien stocker. */
export function adresseDeLaReponse(b: Bagage): string {
  const charge = JSON.stringify({ f: b.fiche, n: b.nom });
  return `/post?t=${SUJET_SIGNALEMENT}&mode=reply${MARQUE}${encodeURIComponent(charge)}`;
}

/** Ce que le fragment transportait, ou `null`.
 *
 *  TOUT EST VÉRIFIÉ, parce que le fragment vient de la barre
 *  d'adresse : n'importe qui peut en fabriquer un, l'envoyer à
 *  quelqu'un, et ce qu'il contient finirait dans un message signé par
 *  cette personne.
 *
 *  · le chemin doit être un SUJET du forum — pas une adresse absolue,
 *    pas un `javascript:`, pas un `//autre-site` ;
 *  · le nom est du texte court, sans `<` : il est posé dans du HTML,
 *    et l'échappement à l'écriture ne dispense pas de le borner ici.
 *
 *  Aucune des deux ne remplace la dernière garde, qui est humaine :
 *  la personne relit et clique sur « Envoyer ». */
export function lireLeFragment(hash: string): Bagage | null {
  if (!hash.startsWith(MARQUE)) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(decodeURIComponent(hash.slice(MARQUE.length)));
  } catch {
    return null;
  }
  if (typeof brut !== "object" || brut === null) return null;
  const d = brut as { f?: unknown; n?: unknown };
  if (typeof d.f !== "string" || typeof d.n !== "string") return null;
  //  `pNN` TOLÉRÉ (17 décembre). Une fiche vit sur la première page de
  //  son sujet, donc son chemin ne devrait jamais porter `pNN` — mais
  //  c'est le genre de « ne devrait jamais » qui a coûté six lectures
  //  muettes le 19 novembre. Le motif reste aussi strict : il accepte
  //  une forme d'adresse de plus, pas n'importe quoi.
  if (!/^\/t\d+(?:p\d+)?-[\w-]*$/.test(d.f)) return null;
  if (d.n.includes("<") || d.n.length > 80) return null;
  return { fiche: d.f, nom: d.n };
}

/** Le numéro de section d'un chemin de forum, ou `null`. */
export function numeroDeSection(chemin: string): number | null {
  const t = chemin.trim().match(/^\/f(\d+)-/);
  if (t === null) return null;
  const n = Number(t[1]);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Le bouton doit-il apparaître sur cette page ?
 *
 *  « Le bouton ne doit s'appliquer que si tu es auteur du sujet que
 *  tu as fait dans la catégorie Présentation. » — 30 novembre.
 *
 *  TROIS CONDITIONS, ET LES TROIS COMPTENT :
 *
 *  · le sujet est dans la section des présentations — ailleurs, le
 *    bouton signalerait n'importe quel sujet ;
 *  · le premier message est le nôtre — sinon on signalerait la fiche
 *    de quelqu'un d'autre, et le staff irait valider une personne qui
 *    n'a rien demandé ;
 *  · on est connecté. Un invité n'a pas de fiche.
 *
 *  ── `ariane`, ET PAS « LES LIENS DE LA PAGE » ───────────────────────
 *
 *  Premier jet : je cherchais un `/f7-` parmi TOUS les liens de la
 *  page. Le menu latéral liste les sections sur chaque page, donc la
 *  condition était vraie partout, y compris sur un RP. Seul le fil
 *  d'Ariane du sujet dit dans quelle section il est ; c'est lui, et
 *  rien d'autre, qu'on lit. Sans fil d'Ariane, pas de bouton : on ne
 *  devine pas. */
export function doitMontrerLeBouton(
  { moi, auteurDuPremierMessage, ariane }: {
    moi: number | null;
    auteurDuPremierMessage: number | null;
    ariane: readonly string[];
  },
): boolean {
  if (moi === null || moi <= 0) return false;
  if (auteurDuPremierMessage !== moi) return false;
  return ariane.some((c) => numeroDeSection(c) === FORUM_PRESENTATIONS);
}

/** La fiche ouvre-t-elle ce message ?
 *
 *  ── POURQUOI PAS `estUneFicheEntiere` ──────────────────────────────
 *
 *  Parce qu'elle répond NON sur toutes les fiches en ligne, et j'ai
 *  mis une journée à le voir : elle exige que le message COMMENCE par
 *  `<div class="wmf">`, ce qui est vrai dans l'éditeur — sceditor
 *  rend le HTML au caractère près — et faux une fois posté. Mesuré
 *  sur t1017 le 30 novembre : Forumactif enveloppe le message rendu
 *  dans un `<div>` de plus. Le bouton ne pouvait donc apparaître
 *  nulle part, sans la moindre erreur. `estUneFicheEntiere` reste
 *  juste pour ce qu'elle garde — la page d'édition.
 *
 *  ── ET POURQUOI PAS SIMPLEMENT CHERCHER `<wmf-nom>` ─────────────────
 *
 *  Parce qu'un message qui CITE une présentation en contient un. Le
 *  bouton lirait alors la fiche de quelqu'un d'autre et signalerait
 *  son personnage. On exige donc que la fiche soit la première chose
 *  du message, et on ne traverse que les `<div>` NUS : une citation
 *  de Forumactif est un `<blockquote>` ou un `<div class="quote">`,
 *  qui portent tous deux quelque chose et ne passent pas. */
export function ficheOuvreLeMessage(html: string): boolean {
  const sansEnveloppe = html.trim().replace(/^(?:<div>\s*)*/i, "");
  return /^<div class="wmf"[\s>]/i.test(sansEnveloppe);
}

/** Le titre et le sous-titre du message, dictés le 30 novembre :
 *  « Titre : ma présentation est terminée. Sous-titre : informations
 *  importantes sur mon personnage & moi. » */
export const TITRE_DU_MESSAGE = "Ma présentation est terminée";
export const SOUSTITRE_DU_MESSAGE = "Informations importantes sur mon personnage & moi.";

/** Le message, mis en forme avec le code des fiches.
 *
 *  « Est-ce que tu peux utiliser le code des fiches pour mettre en
 *  forme, et que ce soit joli quand je poste ? » — 30 novembre, puis
 *  « le lien = fait en un bouton joli ; ajoute un titre, sous-titre et
 *  un contour/fond. »
 *
 *  ── RIEN DE NOUVEAU N'EST DESSINÉ ───────────────────────────────────
 *
 *  `.wmf` est la carte d'une fiche — fond terre, cadre fin, rayon —,
 *  `.wmf__tete` la tête titre + sous-titre, `.wmf__champ` une ligne
 *  étiquette/valeur, `<y>` l'étiquette en petites capitales à l'accent,
 *  et `.wm-btn` le bouton du forum. Tous sont déjà dans la feuille,
 *  déjà testés, déjà vus par les joueuses. Un signalement qui
 *  s'habille autrement aurait l'air d'un message d'un autre forum.
 *
 *  `wmf--signalement` ne redessine rien non plus : elle réaffirme le
 *  cadre et le fond de `.wmf` avec un sélecteur plus fort, parce que
 *  le message est le seul endroit où la carte est posée dans un
 *  `.postbody`, dont les règles du socle sont à (1,1,1).
 *
 *  ── LE LIEN EST UN BOUTON, ET SON TEXTE EST L'ÉTIQUETTE ─────────────
 *
 *  Pas une étiquette inventée : celle de `champsDuSignalement`. Si
 *  elle change là-bas, le bouton suit, et il n'y a pas deux endroits
 *  où lire le même mot. Le bouton reste en tête, à la place que la
 *  liste donne au lien : c'est la seule chose sur quoi le staff
 *  clique.
 *
 *  ── POURQUOI UN `<span>` AUTOUR DE LA VALEUR ────────────────────────
 *
 *  La règle de la feuille est `.wmf__champ > y + *` : elle vise
 *  l'ÉLÉMENT qui suit l'étiquette. Une valeur posée en texte nu n'est
 *  pas un élément, la règle ne s'applique pas, et la valeur se colle
 *  à son étiquette sur la même ligne. Sur la fiche, c'est
 *  `<wmf-nom>` qui joue ce rôle.
 *
 *  ── ET L'ÉCHAPPEMENT ────────────────────────────────────────────────
 *
 *  Le nom vient de la fiche, donc d'une joueuse. Il est posé dans du
 *  HTML qui part dans un message : il s'échappe, même après la garde
 *  de `lireLeFragment`. Deux filets valent mieux qu'un quand le coût
 *  du second est quatre remplacements. */
export function messageEnForme(champs: readonly ChampPret[]): string {
  const morceaux = champs.map((c) => {
    if (c.lien === true) {
      return `<div class="wm-signaler__lien"><a class="wm-btn" href="${echapper(c.valeur)}">${
        echapper(c.etiquette)
      }</a></div>`;
    }
    //  ── LA VALEUR PART DANS UNE BALISE QUI PORTE SA CLÉ ───────────
    //
    //  `<wmf-v-metier>` plutôt que `<span>`, et la seconde raison est
    //  celle qui compte :
    //
    //  · la règle de la feuille est `.wmf__champ > y + *` — elle vise
    //    l'ÉLÉMENT qui suit l'étiquette, quel qu'il soit. Une balise
    //    propre y répond exactement comme un `<span>` ;
    //  · LA RELÈVE DOIT RETROUVER CHAQUE CHAMP dans un message posté.
    //    Chercher « MÉTIER : » dans du texte tient jusqu'au jour où
    //    l'on corrige un accent. Mesuré le 30 novembre sur t1016 :
    //    Forumactif CONSERVE les noms de balises propres — c'est
    //    exactement comme ça que la fiche se relit elle-même.
    const balise = `wmf-v-${c.clef}`;
    return `<div class="wmf__champ"><y>${echapper(c.etiquette)} ${
      echapper(c.fin)
    }</y><${balise}>${echapper(c.valeur)}</${balise}></div>`;
  });
  const tete = `<div class="wmf__tete"><div class="wmf__titre">${
    echapper(TITRE_DU_MESSAGE)
  }</div><div class="wmf__soustitre">${echapper(SOUSTITRE_DU_MESSAGE)}</div></div>`;
  return `<div class="wmf wmf--signalement">${tete}${morceaux.join("")}</div>`;
}

/** Une ligne prête à mettre en forme. La même forme que
 *  `ChampDuSignalement`, recopiée pour que ce fichier ne dépende pas
 *  de `fiche.ts` — il est chargé sur toutes les pages. */
export type ChampPret = {
  readonly clef: string;
  readonly etiquette: string;
  readonly fin: string;
  readonly valeur: string;
  readonly lien?: true;
};

function echapper(t: string): string {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
