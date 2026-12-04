// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-messenger.ts
//
//  COUVERT PAR : outils/messenger.mjs — le tiroir du greffon FAM, servi dans l'ordre réel de la cascade.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Habille le bouton du tchat : une bulle ronde en bas à GAUCHE.
//
//  ── CE QUE CE MODULE FAISAIT AVANT, ET POURQUOI IL NE LE FAIT PLUS ──
//
//  Il DÉPLAÇAIT le bouton dans le coin d'outils, et lui collait une
//  étiquette « Tchat » pour qu'il ressemble à ses trois voisins. C'était
//  une réponse au vrai défaut du 8 octobre : FAM pose son bouton en bas
//  à droite, c'est-à-dire PILE sur le coin — relevé à (1380, 840) sur un
//  écran de 1440, par-dessus « CONFORT », qui va jusqu'à (1424, 884).
//
//  « Mets-le plutôt en bas à gauche aussi, tu fais juste une jolie bulle
//  sans le texte, en rond. » Le chevauchement se règle alors par la
//  DISTANCE et non par le rangement : l'autre coin de l'écran est vide,
//  et un lanceur de tchat en bulle ronde est ce que tout le monde
//  reconnaît sans étiquette.
//
//  Il reste quand même du travail pour un module, et c'est le seul qui
//  compte : une bulle sans texte n'a PAS DE NOM. FAM sert
//
//      <a id="FAM-button" title="Forumactif Messenger"><i class="fa fa-comment"></i></a>
//
//  — un `<a>` sans `href`, donc hors du parcours clavier, et dont le
//  seul nom est un `title` qu'il faut survoler pour entendre. Le CSS ne
//  sait ni nommer ni rendre atteignable. Nous, oui.
//
//  ── POURQUOI UN OBSERVATEUR ET PAS UN DÉLAI ─────────────────────────
//
//  FAM se charge depuis jsDelivr, après nous, et pose son bouton quand
//  il a fini. Un `setTimeout` de deux secondes marche sur une bonne
//  connexion et rate sur une mauvaise — et il tourne pour rien sur les
//  pages où le tchat n'a pas le droit de s'afficher. L'observateur
//  attend le nœud, l'habille, et S'ARRÊTE : un observateur qui tourne
//  pour rien est une fuite, c'est la leçon de la barre Forumactif.
//
//  Au bout de trente secondes il s'arrête aussi. Si FAM n'est pas là
//  à ce moment, il ne viendra pas : le script est absent, ou le membre
//  n'a pas la permission.
// ════════════════════════════════════════════════════════════════════

/** La classe que le bouton reçoit une fois habillé. La feuille 15 s'en
 *  sert pour dessiner la bulle, et le harnais pour vérifier qu'elle a
 *  bien été posée.
 *
 *  Elle double le sélecteur d'identifiant de la feuille 15 au lieu de le
 *  remplacer : `#FAM-button` est le nom d'aujourd'hui, la classe est le
 *  nom qu'on maîtrise. Les deux portent les MÊMES déclarations, donc
 *  aucune des deux ne peut battre l'autre — c'est la correction d'un bug
 *  qui a tenu une demi-heure du temps où le bouton avait deux vies, l'une
 *  flottante et l'autre rangée, et où la règle de la première battait
 *  celle de la seconde. Un seul état, une seule allure, plus de duel. */
export const CLASSE_BULLE = "wm-messenger-bulle";

/** Le nom du bouton. Il n'est plus écrit à l'écran — c'est une bulle
 *  ronde et muette —, mais il est ANNONCÉ : `aria-label` le donne au
 *  lecteur d'écran, et `title` l'affiche au survol à la place de
 *  « Forumactif Messenger », qui est le nom du greffon et pas celui de
 *  la chose. */
export const ETIQUETTE = "Tchat";

/** Les identifiants sous lesquels FAM a servi son bouton.
 *
 *  ── POURQUOI DEUX, ET POURQUOI ÇA A RATÉ PENDANT UN JOUR ────────────
 *
 *  Le module cherchait `#FAM-button-open`. Ce nœud N'EXISTE PAS :
 *  relevé sur le forum, FAM sert `#FAM-button`. L'habillage ne partait
 *  donc jamais, l'observateur tournait ses trente secondes pour rien,
 *  et le bouton restait tel quel, en bas à droite, par-dessus le coin
 *  d'outils. C'est le chevauchement que Callista voyait.
 *
 *  On garde les deux noms : `-open` est celui de la documentation du
 *  greffon, et une version plus récente pourrait y revenir. Chercher
 *  deux sélecteurs ne coûte rien ; se tromper d'un seul coûte une
 *  journée. */
export const SELECTEURS_BOUTON = "#FAM-button, #FAM-button-open";

/** Habille le bouton s'il est là. Rend `true` s'il l'a fait. */
export function habillerLeBouton(doc: Document): boolean {
  const bouton = doc.querySelector<HTMLElement>(SELECTEURS_BOUTON);
  if (bouton === null) return false;
  if (bouton.classList.contains(CLASSE_BULLE)) return false;
  bouton.classList.add(CLASSE_BULLE);

  //  ── LE TEXTE S'EN VA, LE NOM RESTE ──────────────────────────────
  //
  //  La version précédente ajoutait un `<span>` « Tchat » dans le
  //  bouton. On l'enlève s'il traîne — un paquet servi en cache peut
  //  très bien être l'ancien pendant dix minutes, c'est la durée de
  //  cache de GitHub Pages — et le nom passe dans `aria-label`.
  //
  //  POURQUOI PAS SE CONTENTER DU `title` DE FAM. Un `title` n'est lu
  //  qu'au survol : au clavier, on tabule sur la bulle et on n'entend
  //  rien. Et il dit « Forumactif Messenger », qui nomme le greffon.
  bouton.querySelector(`.${CLASSE_BULLE}__texte, .wm-messenger-range__texte`)?.remove();
  bouton.setAttribute("aria-label", ETIQUETTE);
  bouton.setAttribute("title", ETIQUETTE);

  //  `<a>` sans `href` : il n'est pas atteignable au clavier tant
  //  qu'on ne lui donne pas de rôle et de rang. FAM écoute le clic,
  //  donc le rôle est bien celui d'un bouton.
  bouton.setAttribute("role", "button");
  if (!bouton.hasAttribute("tabindex")) bouton.setAttribute("tabindex", "0");
  return true;
}

// ════════════════════════════════════════════════════════════════════
//  DEUX PANNEAUX SUR LE MÊME BORD, JAMAIS LES DEUX À LA FOIS
//
//  « Si on ouvre la barre latérale de la barre de navigation, messenger
//  se ferme, et inversement. »
//
//  Le tchat et le panneau latéral sortent tous les deux du bord gauche,
//  sous la barre, au même rang. Ouverts ensemble, le plus large recouvre
//  l'autre et on ne sait plus lequel on lit.
//
//  ── POURQUOI ON CLIQUE SUR LEUR BOUTON AU LIEU DE FERMER NOUS-MÊMES ─
//
//  Chacun des deux a DÉJÀ un propriétaire de son état, et ce
//  propriétaire fait plus que poser une classe :
//
//    · le panneau latéral vit dans `module-navigation.ts`. L'ouvrir ou
//      le fermer bascule la classe, met `aria-expanded`, change
//      `aria-label`, et remplace le losange par une croix. Quatre
//      choses, et une cinquième le jour où la maquette en demande une ;
//    · le tiroir du tchat vit dans FAM. `FAM.toggle()` bascule
//      `data-hidden`, restaure l'historique à l'ouverture et rend le
//      défilement du corps en plein écran.
//
//  Réécrire une fermeture ici, c'est reprendre ces listes — et les
//  laisser diverger au premier changement de l'un des deux. On déclenche
//  donc LEUR propre commande, celle que la personne aurait cliquée.
//
//  ── ET POURQUOI ÇA NE BOUCLE PAS ────────────────────────────────────
//
//  C'est la seule vraie difficulté. Fermer A en cliquant le bouton de A
//  rejoue l'écouteur ci-dessous, qui pourrait fermer B, qui est en train
//  de s'ouvrir.
//
//  La garde n'est pas un drapeau, c'est la CONDITION ELLE-MÊME : on ne
//  ferme l'autre que si celui qu'on vient de cliquer était FERMÉ, donc
//  s'il est en train de s'ouvrir. Le clic qu'on déclenche, lui, porte
//  toujours sur un panneau OUVERT — il ne remplit donc jamais la
//  condition, et la chaîne s'arrête d'elle-même, sans état à tenir.
//
//  ── POURQUOI EN CAPTURE SUR LE DOCUMENT ─────────────────────────────
//
//  Il faut lire l'état AVANT que le propriétaire ne le change. Sur
//  l'élément lui-même, l'ordre entre deux écouteurs de la phase cible
//  est l'ordre d'inscription — et FAM s'inscrit quand il veut, puisqu'il
//  se charge après nous. En capture sur le document, on passe avant
//  tout écouteur posé sur les boutons, quel qu'il soit et quand qu'il
//  soit venu.
// ════════════════════════════════════════════════════════════════════

/** Le bouton qui ouvre et ferme le panneau latéral de la barre. */
export const SELECTEUR_LOGO = ".wm-nav__logo";

/** Vrai si le tiroir du tchat est ouvert. L'état est `data-hidden` sur
 *  `#FAM`, relevé dans le `fam.js` du fork : `"false"` veut dire
 *  ouvert. Absent — pas de tiroir sur la page —, c'est fermé. */
export function messengerOuvert(doc: Document): boolean {
  return doc.querySelector("#FAM")?.getAttribute("data-hidden") === "false";
}

/** Vrai si le panneau latéral est ouvert. On lit `aria-expanded` sur son
 *  bouton plutôt que la classe du panneau : c'est l'état que
 *  `module-navigation.ts` publie, et celui qu'un lecteur d'écran lit. */
export function panneauOuvert(doc: Document): boolean {
  return doc.querySelector(SELECTEUR_LOGO)?.getAttribute("aria-expanded") === "true";
}

/** Rend les deux panneaux exclusifs. À appeler une fois par page. */
export function exclureLesDeuxPanneaux(doc: Document): void {
  doc.addEventListener("click", (e) => {
    const cible = e.target;
    if (!(cible instanceof Element)) return;
    //  On clique le bouton du tchat, et le tchat est FERMÉ : il s'ouvre.
    if (cible.closest(SELECTEURS_BOUTON) !== null && !messengerOuvert(doc)) {
      if (panneauOuvert(doc)) doc.querySelector<HTMLElement>(SELECTEUR_LOGO)?.click();
      return;
    }
    //  On clique le logo, et le panneau est FERMÉ : il s'ouvre.
    if (cible.closest(SELECTEUR_LOGO) !== null && !panneauOuvert(doc)) {
      if (messengerOuvert(doc)) {
        doc.querySelector<HTMLElement>(SELECTEURS_BOUTON)?.click();
      }
    }
  }, true);
}

/*  ── MES MESSAGES, ET COMMENT ON LES RECONNAÎT ─────────────────────

    « Est-ce qu'on peut mettre la réponse de l'autre personne à gauche
    et mes réponses à droite ? » — 3 décembre.

    LA FEUILLE SAVAIT DÉJÀ RANGER `.FAM-my-msg` à droite, et ça n'a
    jamais rien donné : relevé dans le vrai tiroir, un message à moi
    dans un SUJET s'écrit `FAM-msg FAM-msg-online post--15775`, comme
    celui d'Arceus à l'identifiant près. FAM ne pose `FAM-my-msg` que
    dans la vue « chat ». Le harnais, lui, fabriquait la classe — il
    confirmait une feuille que le forum n'appliquait pas.

    ON RECONNAÎT LES SIENS PAR L'ADRESSE DE L'AUTEUR. Chaque message
    porte un lien vers le profil de qui l'a écrit, et `_userdata` dit
    quel numéro on est. C'est la seule chose vraie dans les deux vues.

    `data-wm-mien` ET PAS UNE CLASSE : l'attribut dit un état, et il
    ne risque pas d'être effacé par FAM qui réécrit `className` quand
    un message passe en ligne ou hors ligne. */
export const MARQUE_MIEN = "data-wm-mien";

/** Pose la marque sur les messages du compte donné. Rend combien. */
export function marquerMesMessages(doc: Document, numero: number | null): number {
  if (numero === null) return 0;
  const fin = new RegExp(`/u${numero}(?:[^0-9]|$)`);
  let poses = 0;
  for (const msg of doc.querySelectorAll(".FAM-msg")) {
    const lien = msg.querySelector(".FAM-msg-avatar a[href]");
    const ou = lien?.getAttribute("href") ?? "";
    //  UN LIEN ABSENT N'EST PAS UN MESSAGE DES AUTRES : c'est un
    //  message dont on ne sait rien. On ne marque pas, et il reste à
    //  gauche — le défaut le moins coûteux.
    if (ou === "" || !fin.test(ou)) {
      msg.removeAttribute(MARQUE_MIEN);
      continue;
    }
    msg.setAttribute(MARQUE_MIEN, "");
    poses += 1;
  }
  return poses;
}

/** Marque mes messages, maintenant et à chaque fois que FAM en ajoute. */
export function suivreMesMessages(doc: Document, numero: number | null): void {
  if (numero === null) return;
  marquerMesMessages(doc, numero);
  const guetteur = new MutationObserver(() => {
    marquerMesMessages(doc, numero);
  });
  //  ON GUETTE LE DOCUMENT, pas `#FAM-content` : le tiroir n'existe
  //  pas encore au chargement, et il est recréé à chaque changement
  //  d'onglet. Un observateur posé sur un noeud qui disparaît ne
  //  guette plus rien, en silence.
  const corps = doc.body;
  if (corps !== null) guetteur.observe(corps, { childList: true, subtree: true });
}

/*  ── LE BOUTON DEVIENT UNE CROIX QUAND LE TIROIR EST OUVERT ────────

    « Le bouton reste où il est et il passe par dessus les infos donc
    certaines infos ne sont pas lisibles. Quand le messenger est
    ouvert, changer l'icône par une croix pour fermer. » — 3 décembre.

    L'ICÔNE SUIT L'ÉTAT, et l'état est déjà publié : `data-hidden` sur
    `#FAM`. On le recopie sur le bouton — `data-wm-ouvert` — pour que
    la feuille puisse changer le glyphe sans JavaScript de dessin, et
    l'étiquette suit pour qui écoute la page.

    CE QUI RESTE À LA FEUILLE : le bouton par-dessus les infos. Un
    bouton flottant qui masque du texte se déplace en CSS, pas ici. */

/*  ── ET LE COMPTEUR DE PIÈCES JOINTES, QUAND IL DIT ZÉRO ───────────

    FAM écrit le nombre de pièces jointes dans `#FAM-attachment-total`
    et le laisse à « 0 » tant qu'on n'a rien joint. Relevé sur la
    photo du tiroir : une pastille brune portant un zéro, dans le coin
    bas-gauche de la barre. Un compteur à zéro ne compte rien — il
    ressemble à une panne.

    LE CSS NE SAIT PAS LIRE UN TEXTE, donc c'est ici, et nulle part
    ailleurs : on pose `data-wm-vide`, la feuille le cache. Aucun
    observateur de plus — c'est celui de l'état du tiroir qui repasse,
    puisqu'un changement de texte est une mutation de ses enfants. */
export function marquerLesPiecesJointes(doc: Document): void {
  const compteur = doc.querySelector("#FAM-attachment-total");
  if (compteur === null) return;
  const n = (compteur.textContent ?? "").trim();
  compteur.setAttribute("data-wm-vide", n === "" || n === "0" ? "oui" : "non");
}

export function suivreLEtatDuBouton(doc: Document): void {
  const poser = (): void => {
    const ouvert = messengerOuvert(doc);
    for (const b of doc.querySelectorAll(SELECTEURS_BOUTON)) {
      b.setAttribute("data-wm-ouvert", ouvert ? "oui" : "non");
      b.setAttribute("aria-label", ouvert ? "Fermer le tchat" : ETIQUETTE);
      b.setAttribute("title", ouvert ? "Fermer le tchat" : ETIQUETTE);
    }
    marquerLesPiecesJointes(doc);
  };
  poser();
  const corps = doc.body;
  if (corps === null) return;
  new MutationObserver(poser).observe(corps, {
    attributes: true,
    attributeFilter: ["data-hidden"],
    childList: true,
    subtree: true,
  });
}

/*  ── LE CROCHET DU « NOUVEAU SUJET » ───────────────────────────────

    « Ce serait bien de pouvoir créer un nouveau sujet directement dans
    le messenger. » FAM sait déjà le faire : `FAM.topic.create` monte le
    formulaire, `FAM.topic.publish` l'envoie. Ce qui manquait, c'est
    l'entrée.

    FAM construit son bouton flottant à une condition — trouver, dans la
    page du forum qu'il vient de lire, le lien que décrit
    `FAM.select.new_topic`, soit par défaut :

        a.ion-edit[href$="mode=newtopic"]

    La classe `ion-edit` est celle du gabarit d'origine. Le nôtre écrit
    `button1 wm-forum__nouveau` : le lien est là, l'adresse est la même,
    et le crochet est tombé avec la classe. Relevé le 3 décembre sur
    /f1-messenger — un seul lien `mode=newtopic`, aucune classe `ion-`.

    ON VISE L'ADRESSE, PAS L'HABILLAGE. Un sélecteur de classe lie le
    greffon à notre feuille de style ; l'adresse, elle, est ce que le
    lien EST. C'est la même leçon que les titres de bande : nommer le
    rôle, pas la décoration.

    POURQUOI UN RENDEZ-VOUS ET PAS UNE AFFECTATION SÈCHE : FAM se charge
    depuis jsDelivr, après nous. S'il n'est pas encore là, on repasse —
    jusqu'à la même limite que le bouton, puis on s'arrête. FAM relit ce
    sélecteur à chaque page qu'il ouvre, donc le poser une fois suffit. */
const SELECTEUR_NOUVEAU_SUJET = 'a[href$="mode=newtopic"]';

interface FenetreFam {
  FAM?: { select?: Record<string, string> };
  setInterval(f: () => void, ms: number): number;
  clearInterval(id: number): void;
}

export function brancherLeNouveauSujet(
  fenetre: FenetreFam | null,
  limiteMs = 30_000,
  pasMs = 250,
): boolean {
  if (fenetre === null) return false;
  const poser = (): boolean => {
    const select = fenetre.FAM?.select;
    if (select === undefined) return false;
    select.new_topic = SELECTEUR_NOUVEAU_SUJET;
    return true;
  };
  if (poser()) return true;
  let restant = Math.ceil(limiteMs / pasMs);
  const minuteur = fenetre.setInterval(() => {
    restant -= 1;
    if (poser() || restant <= 0) fenetre.clearInterval(minuteur);
  }, pasMs);
  return false;
}

/** Guette le bouton de FAM et l'habille dès qu'il paraît.
 *
 *  `numeroDuCompte` est l'identifiant Forumactif du lecteur, ou `null`
 *  quand il est déconnecté. Il ne sert qu'à ranger ses messages à
 *  droite.
 *
 *  ── POURQUOI CE PARAMÈTRE EXISTE ───────────────────────────────────
 *
 *  « Messenger : ce que j'écris ne s'affiche pas à droite. »
 *  — 4 décembre.
 *
 *  `suivreMesMessages` était écrite, exportée, couverte par la feuille
 *  15 et montée par `outils/messenger.mjs`. Elle n'était appelée NULLE
 *  PART sur une vraie page : cette fonction-ci, la seule porte du
 *  module, ne la connaissait pas. Un harnais qui appelle directement
 *  une fonction que la page n'appelle jamais la déclare bonne et ne
 *  dit rien du chemin qui y mène — c'est la troisième fois en deux
 *  jours que ce piège se referme, après le tiroir et la planche des
 *  fossiles. */
export function habillerLeMessenger(
  doc: Document,
  numeroDuCompte: number | null = null,
  limiteMs = 30_000,
): void {
  brancherLeNouveauSujet(doc.defaultView as unknown as FenetreFam | null, limiteMs);
  suivreMesMessages(doc, numeroDuCompte);
  //  L'EXCLUSION SE POSE TOUT DE SUITE, et pas quand le bouton paraît :
  //  l'écouteur est sur le document, il n'a besoin d'aucun des deux
  //  panneaux pour exister, et le panneau latéral, lui, est déjà là. Un
  //  seul écouteur, posé une fois, qui ne cherche rien tant qu'on ne
  //  clique pas.
  exclureLesDeuxPanneaux(doc);
  suivreLEtatDuBouton(doc);
  if (habillerLeBouton(doc)) return;
  const corps = doc.body;
  if (corps === null) return;
  const guetteur = new MutationObserver(() => {
    if (habillerLeBouton(doc)) guetteur.disconnect();
  });
  guetteur.observe(corps, { childList: true, subtree: true });
  doc.defaultView?.setTimeout(() => guetteur.disconnect(), limiteMs);
}
