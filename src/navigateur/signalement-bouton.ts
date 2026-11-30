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

/** La première ligne de tout message de signalement.
 *
 *  Elle vient de `messageDeSignalement`, et sert ici de SCEAU : c'est
 *  ce qui distingue notre message d'un texte quelconque glissé dans
 *  l'adresse. */
export const PREMIERE_LIGNE = "LIEN DE LA PRÉSENTATION :";

const MARQUE = "#wm-signalement=";

/** L'adresse du formulaire, avec le message en bagage.
 *
 *  LE FRAGMENT, ET PAS AUTRE CHOSE : il part avec la navigation, ne
 *  quitte jamais le navigateur, n'est pas envoyé au serveur, et se
 *  lit sans rien stocker. C'est le plus petit moyen qui marche entre
 *  deux pages. */
export function adresseDeLaReponse(message: string): string {
  return `/post?t=${SUJET_SIGNALEMENT}&mode=reply${MARQUE}${encodeURIComponent(message)}`;
}

/** Le message que le fragment transportait, ou `null`.
 *
 *  TOUT EST VÉRIFIÉ, parce que le fragment vient de la barre
 *  d'adresse : n'importe qui peut en fabriquer un, l'envoyer à
 *  quelqu'un, et ce qu'il contient finirait dans un message signé par
 *  cette personne. Trois gardes :
 *
 *  · le sceau — le message commence comme les nôtres commencent ;
 *  · pas de `<` — un message du forum n'en a pas besoin, et c'est la
 *    porte d'entrée de tout le reste ;
 *  · une longueur bornée — le nôtre fait huit lignes.
 *
 *  Aucune des trois ne remplace la dernière garde, qui est humaine :
 *  la personne relit et clique sur « Envoyer ». */
export function lireLeFragment(hash: string): string | null {
  if (!hash.startsWith(MARQUE)) return null;
  let message: string;
  try {
    message = decodeURIComponent(hash.slice(MARQUE.length));
  } catch {
    return null;
  }
  if (!message.startsWith(PREMIERE_LIGNE)) return null;
  if (message.includes("<")) return null;
  if (message.length > 1200) return null;
  return message;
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
