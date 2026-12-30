/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-navigation.ts
//
//  COUVERT PAR : outils/navigation.mjs — la barre, le panneau latéral et le menu du compte.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  La barre de navigation, le panneau latéral et le menu du compte.
//  Maquettes `390:3142`, `390:3676` et `390:3636`.
//
//  ── DEUX BARRES, TENUES SÉPARÉMENT ──────────────────────────────────
//
//  C'est la chose à savoir avant de lire ce fichier.
//
//  **La barre normale** est `ul#modernbb-nav-menu`, servie par
//  `overall_header`. Elle porte le logo et les cinq liens. On réécrit son
//  contenu — aucun template n'est touché.
//
//  **La barre Forumactif** est `#fa_toolbar`, injectée par Forumactif
//  lui-même, après nous. Elle porte le compte, les messages privés et les
//  notifications. On ne la reconstruit PAS : on l'habille, et on accroche
//  le menu du compte au lien qu'elle contient déjà.
//
//  **Et on ne fabrique aucune de ses adresses.** La déconnexion porte un
//  jeton de session ; un lien reconstruit mènerait à une erreur sous un
//  libellé qui promet de déconnecter. On réutilise son ancre telle
//  quelle.
//
//  ── ELLE ARRIVE APRÈS NOUS ──────────────────────────────────────────
//
//  `#fa_toolbar` est posée par un script tiers qui s'exécute plus tard.
//  On ne l'attend pas avec un délai au hasard : un `MutationObserver` la
//  prend dès qu'elle paraît, et s'arrête tout seul au bout de dix
//  secondes. Un observateur qui tourne toute la vie de la page pour un
//  nœud déjà trouvé est une fuite.
//
//  ── LES PERSONNAGES NE S'INVENTENT PAS ──────────────────────────────
//
//  « Mes personnages » est le **switcheroo** : les comptes que Forumactif
//  connaît. On les lit dans la page. **Si la page n'en porte aucun, la
//  section ne s'affiche pas** — un personnage inventé serait un bouton
//  qui ne mène nulle part sous un nom qui n'existe pas.
//
//  ── SANS JAVASCRIPT, LE FORUM RESTE ENTIER ──────────────────────────
//
//  La barre d'origine s'affiche, avec ses libellés de ModernBB. Le
//  panneau n'existe pas, le menu du compte non plus : ce sont des
//  raccourcis vers des pages qui restent toutes accessibles autrement.
// ════════════════════════════════════════════════════════════════════

import {
  adresseDeCompte,
  type BoutonDuCarnet,
  compteDeNotifications,
  lienCourant,
  type LienUtile,
  type Navigation,
  navigationDepuis,
  type Personnage,
  personnagesDepuis,
} from "../../navigateur/navigation.ts";

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Une icône Material Symbols. La police est déjà chargée par le forum ;
 *  on n'en ajoute aucune. `aria-hidden` parce que le libellé est à
 *  côté — annoncer « menu_book » après « Mon Carnet de Bord » ne sert
 *  personne. */
function icone(doc: Document, nom: string): HTMLElement | null {
  if (nom === "") return null;
  const i = element(doc, "span", "wm-nav__icone material-symbols-outlined", nom);
  i.setAttribute("aria-hidden", "true");
  return i;
}

// ── le switcheroo ───────────────────────────────────────────────────

/** Les personnages, lus dans le switcheroo.
 *
 *  ── LE BALISAGE EST CELUI DU VRAI SWITCHEROO ───────────────────────
 *
 *  Lu dans son code (`Lostmindy/switcheroo-fork`, le 6 octobre), pas
 *  deviné :
 *
 *      <nav id="switcheroo" class="switcheroo">
 *        <ul class="switcheroo__squircles">
 *          <li class="switcheroo__squircle active" data-id="12"
 *              data-action="switcheroo">
 *            <div class="switcheroo__avatar"><img …></div>
 *            <div class="switcheroo__popper">
 *              <span class="switcheroo__popper-text">Elijah</span></div>
 *            <div class="switcheroo__delete">…</div>
 *          </li>
 *
 *  **Un compte n'est PAS un lien.** Il n'a pas de `href` : la bascule se
 *  fait au clic, par le script du switcheroo. C'est pour ça qu'on garde
 *  son `data-id` et pas une adresse.
 *
 *  Le bouton « Associer un personnage » (`data-action="open-login"`) et
 *  le logo portent la même classe de pastille mais **pas de `data-id`** :
 *  c'est ce qui les écarte.
 *
 *  La porte `[data-wm-personnages]` reste la première : elle permet de
 *  décrire la liste dans un template sans dépendre d'un script tiers. */
export function personnagesDeLaPage(doc: Document): readonly Personnage[] {
  const aNous = [...doc.querySelectorAll<HTMLElement>("[data-wm-personnages] [data-wm-id]")];
  if (aNous.length > 0) {
    return personnagesDepuis(aNous.map((e) => ({
      nom: e.dataset.wmNom ?? e.textContent?.replace(/\s+/g, " ").trim() ?? "",
      identifiant: e.dataset.wmId ?? null,
      image: e.querySelector("img")?.getAttribute("src") ?? null,
      actif: e.dataset.wmActif === "true",
    })));
  }

  const pastilles = [...doc.querySelectorAll<HTMLElement>(
    '#switcheroo [data-action="switcheroo"][data-id], .switcheroo [data-action="switcheroo"][data-id]',
  )];
  return personnagesDepuis(pastilles.map((li) => ({
    //  Le nom vit dans l'infobulle : c'est le seul endroit où le
    //  switcheroo l'écrit.
    nom:
      (li.querySelector(".switcheroo__popper-text") ?? li.querySelector(".switcheroo__popper"))
        ?.textContent?.replace(/\s+/g, " ").trim() ?? "",
    identifiant: li.dataset.id ?? null,
    image: li.querySelector(".switcheroo__avatar img")?.getAttribute("src") ?? null,
    actif: li.classList.contains("active"),
  })));
}

/** La pastille du switcheroo qui porte cet identifiant, s'il y en a une. */
function pastilleDuSwitcheroo(doc: Document, identifiant: string): HTMLElement | null {
  return doc.querySelector<HTMLElement>(
    `[data-action="switcheroo"][data-id="${CSS.escape(identifiant)}"]`,
  );
}

// ── le panneau latéral ──────────────────────────────────────────────

function lienUtileEnDOM(doc: Document, u: LienUtile): HTMLElement {
  const li = element(doc, "li", "wm-panneau__entree");
  const cliquable = u.adresse !== null;
  if (!cliquable) li.classList.add("wm-panneau__entree--a-venir");

  const corps = doc.createElement(cliquable ? "a" : "span");
  corps.className = "wm-panneau__lien";
  if (cliquable) (corps as HTMLAnchorElement).href = u.adresse as string;

  const ico = icone(doc, u.icone);
  if (ico !== null) corps.appendChild(ico);
  corps.appendChild(element(doc, "span", "wm-panneau__titre", u.titre));
  //  « à venir » est écrit, pas seulement pâli : un gris ne se lit pas à
  //  haute voix et ne dit pas pourquoi l'entrée ne répond pas.
  if (!cliquable) corps.appendChild(element(doc, "span", "wm-panneau__a-venir", "à venir"));

  li.appendChild(corps);
  return li;
}

/** Le bouton qui RETIRE un personnage de ce navigateur.
 *
 *  ── POURQUOI IL MANQUAIT ───────────────────────────────────────────
 *
 *  « Je viens de voir aussi dans le switcheroo qu'on peut pas supprimer
 *  un personnage », 17 novembre. C'est exact, et c'est nous : le
 *  switcheroo EN A UN. Lu dans son code au commit épinglé, chaque
 *  pastille porte un `div.switcheroo__delete`, et un clic dessus appelle
 *  `deleteRecord(id)` — retrait du `localStorage`, puis rechargement.
 *
 *  Sauf que ce bouton vit dans son conteneur, que nous cachons en
 *  `clip-path` pour garder notre rendu. On lui avait donc pris sa
 *  bascule et oublié sa suppression. C'est le même oubli que le « + »
 *  d'association, au même endroit, pour la même raison.
 *
 *  ── ON DÉLÈGUE, ON NE RÉÉCRIT PAS ──────────────────────────────────
 *
 *  Notre bouton clique SA croix. On ne touche pas à son `localStorage` :
 *  son format est à lui, il est épinglé à un commit, et il y garde les
 *  mots de passe. Lui laisser la seule écriture, c'est la règle de ce
 *  fichier depuis le 6 octobre — et c'est aussi ce qui fait que le
 *  rechargement et le retrait restent cohérents, puisque c'est son code
 *  qui fait les deux.
 *
 *  Son propre gestionnaire vérifie `e.target.matches('.switcheroo__
 *  delete')` : il faut donc cliquer LA CROIX, pas la pastille — un clic
 *  sur la pastille basculerait de compte.
 *
 *  ── ET ON DEMANDE CONFIRMATION, LUI NE LE FAIT PAS ─────────────────
 *
 *  Il confirme la bascule et pas la suppression, alors que c'est
 *  l'inverse qui coûte : une bascule se refait d'un clic, un personnage
 *  retiré demande de retaper son mot de passe. On confirme donc avec le
 *  nom dedans, et en disant ce que ça coûtera. */
function boutonRetirer(doc: Document, p: Personnage): HTMLElement | null {
  if (p.identifiant === null) return null;
  const b = doc.createElement("button");
  b.type = "button";
  b.className = "wm-panneau__retirer";
  b.setAttribute("aria-label", `Retirer ${p.nom} de ce navigateur`);
  b.title = `Retirer ${p.nom} de ce navigateur`;
  const ico = icone(doc, "close");
  if (ico !== null) b.appendChild(ico);
  b.addEventListener("click", () => {
    const sur = doc.defaultView?.confirm(
      `Retirer ${p.nom} de ce navigateur ?\n\n` +
        `La liste des personnages est locale : il faudra retaper son mot de ` +
        `passe pour le réassocier. Le personnage lui-même n'est pas touché.`,
    );
    if (sur !== true) return;
    //  On relit la pastille au moment du clic, comme la bascule : le
    //  switcheroo redessine sa liste, et une référence gardée depuis
    //  l'ouverture du panneau pointerait sur un nœud retiré.
    pastilleDuSwitcheroo(doc, p.identifiant as string)
      ?.querySelector<HTMLElement>(".switcheroo__delete")
      ?.click();
  });
  return b;
}

/** Le bouton qui remet l'avatar à jour, quand il a changé.
 *
 *  ── CE QUI RÈGLE LA MOITIÉ DU PROBLÈME ─────────────────────────────
 *
 *  « Parfois je change de pseudo ou d'avatar et donc il faut le
 *  supprimer et le lier à nouveau. » Pour l'avatar, non : le switcheroo
 *  sait le relire, par un CLIC DROIT sur la pastille du personnage en
 *  jeu (`updateAvatar`, activé par défaut, et on ne le désactive pas).
 *  Un geste que rien n'annonce et que notre conteneur caché rend
 *  inatteignable — autant dire qu'il n'existe pas.
 *
 *  Pour le pseudo, il n'y a rien à déléguer : `update()` n'écrit que
 *  lorsque l'identifiant est absent, et `updateCredentials` n'est appelé
 *  qu'à l'association. **Le switcheroo ne relit jamais un pseudo.**
 *  C'est à notre rendu de ne pas afficher le sien, et c'est une autre
 *  affaire que celle-ci.
 *
 *  ── IL N'APPARAÎT QUE QUAND IL Y A QUELQUE CHOSE À FAIRE ───────────
 *
 *  `updateAvatar` compare avant d'écrire et ne recharge pas si c'est
 *  identique : un bouton toujours visible ne ferait donc rien, une fois
 *  sur deux, sans rien dire. On compare donc nous aussi — l'avatar rangé
 *  dans la pastille contre celui de la session — et le bouton n'est là
 *  que s'ils diffèrent.
 *
 *  SEUL LE PERSONNAGE EN JEU PEUT L'ÊTRE, et ce n'est pas un choix :
 *  `updateAvatar` lit `monomer.user().avatar()`, donc l'avatar de la
 *  session en cours. Pour les autres, il faudrait y basculer.
 *
 *  Les deux adresses viennent de la même source — `_userdata.avatar` —
 *  l'une rangée au moment de l'association, l'autre d'aujourd'hui. Une
 *  différence d'écriture ferait apparaître le bouton pour rien, et ça ne
 *  coûte qu'un clic sans effet : son propre code revérifie. */
function boutonAvatar(
  doc: Document,
  p: Personnage,
  avatarVivant: string | null,
): HTMLElement | null {
  if (!p.actif || p.identifiant === null) return null;
  if (avatarVivant === null || avatarVivant === "") return null;
  if (p.image === avatarVivant) return null;

  const b = doc.createElement("button");
  b.type = "button";
  b.className = "wm-panneau__rafraichir";
  b.setAttribute("aria-label", `Mettre à jour l'avatar de ${p.nom}`);
  b.title = `Mettre à jour l'avatar de ${p.nom}`;
  const ico = icone(doc, "refresh");
  if (ico !== null) b.appendChild(ico);
  b.addEventListener("click", () => {
    //  SON GESTE EST UN CLIC DROIT, et son écouteur est posé sur
    //  `document` : l'événement doit donc remonter. `bubbles` n'est pas
    //  un ornement ici, et `cancelable` non plus — son gestionnaire
    //  appelle `preventDefault()`.
    pastilleDuSwitcheroo(doc, p.identifiant as string)?.dispatchEvent(
      new doc.defaultView!.MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
    );
  });
  return b;
}

function personnageEnDOM(
  doc: Document,
  p: Personnage,
  avatarVivant: string | null = null,
): HTMLElement {
  const li = element(doc, "li", "wm-panneau__personnage");
  if (p.actif) li.classList.add("wm-panneau__personnage--actif");

  //  **Un bouton, pas un lien.** Le switcheroo n'a pas d'adresse de
  //  bascule : il bascule au clic. Notre carte relaie donc le clic à sa
  //  pastille, et quand il n'y en a pas — ou quand c'est déjà le
  //  personnage en jeu — ce n'est pas un bouton du tout.
  const relayable = !p.actif && p.identifiant !== null;
  const corps = doc.createElement(relayable ? "button" : "div");
  corps.className = "wm-panneau__carte";
  if (corps instanceof HTMLButtonElement) {
    corps.type = "button";
    corps.addEventListener("click", () => {
      //  On relit la pastille au moment du clic : le switcheroo redessine
      //  sa liste, et une référence gardée depuis l'ouverture du panneau
      //  pointerait sur un nœud retiré de la page.
      pastilleDuSwitcheroo(doc, p.identifiant as string)?.click();
    });
  }

  const vignette = element(doc, "span", "wm-panneau__vignette");
  if (p.image !== null) {
    const img = doc.createElement("img");
    img.src = p.image;
    img.alt = "";
    vignette.appendChild(img);
  }
  corps.appendChild(vignette);

  const texte = element(doc, "span", "wm-panneau__infos");
  texte.appendChild(element(doc, "span", "wm-panneau__nom", p.nom));
  corps.appendChild(texte);

  //  « en jeu » plutôt qu'un simple surlignage : c'est l'information la
  //  plus utile du panneau, et elle doit se lire à haute voix.
  if (p.actif) corps.appendChild(element(doc, "span", "wm-panneau__en-jeu", "en jeu"));

  li.appendChild(corps);
  //  LES DEUX BOUTONS SONT HORS DE LA CARTE, et c'est obligatoire : la
  //  carte EST un bouton quand elle bascule, et un bouton dans un bouton
  //  n'est pas du HTML — le navigateur le ressort, et le clic part au
  //  mauvais endroit.
  const avatar = boutonAvatar(doc, p, avatarVivant);
  if (avatar !== null) li.appendChild(avatar);
  const retirer = boutonRetirer(doc, p);
  if (retirer !== null) li.appendChild(retirer);
  return li;
}

function panneauEnDOM(doc: Document, nav: Navigation): HTMLElement {
  const panneau = element(doc, "div", "wm-panneau");
  panneau.id = "wm-panneau";

  //  AU TÉLÉPHONE, les liens de la barre du haut sont ici : ils n'y
  //  tenaient pas tous (« on voit pas tous les liens », 26 décembre).
  //  La feuille 58 cache ce bloc sur un grand écran, où ils se voient.
  if (nav.liens.length > 0) {
    const pages = element(doc, "div", "wm-panneau__forum");
    pages.appendChild(element(doc, "p", "wm-panneau__titre-section", "Le forum"));
    const rangee = element(doc, "div", "wm-panneau__pages");
    for (const l of nav.liens) {
      const a = doc.createElement("a");
      a.className = "wm-panneau__page";
      a.href = l.adresse;
      a.textContent = l.titre;
      rangee.appendChild(a);
    }
    pages.appendChild(rangee);
    panneau.appendChild(pages);
  }

  if (nav.utiles.length > 0) {
    panneau.appendChild(element(doc, "p", "wm-panneau__titre-section", "Mes liens utiles"));
    const liste = element(doc, "ul", "wm-panneau__liste");
    for (const u of nav.utiles) liste.appendChild(lienUtileEnDOM(doc, u));
    panneau.appendChild(liste);
  }

  //  La section des personnages est posée VIDE et remplie à chaque
  //  ouverture : le switcheroo arrive après nous, et sa liste se
  //  redessine quand il se recharge. Lue une fois au chargement, elle
  //  serait vide sur toutes les pages.
  panneau.appendChild(element(doc, "div", "wm-panneau__personnages"));
  return panneau;
}

/** Le bouton « Associer un personnage », ou `null` si le switcheroo n'est
 *  pas là.
 *
 *  ── POURQUOI IL EXISTE, ET POURQUOI IL MANQUAIT ─────────────────────
 *
 *  **Le switcheroo démarre VIDE.** Lu dans son code : il garde sa liste
 *  dans `localStorage`, et sur un navigateur qui ne l'a jamais vu il
 *  l'initialise à `[]`. Il ne dessine alors qu'une seule pastille — le
 *  « + » qui ouvre son formulaire de connexion. Même le compte déjà
 *  connecté n'y est pas tant qu'on ne l'a pas associé.
 *
 *  Or ce « + » vit dans son conteneur, que nous cachons. Résultat :
 *  **aucun personnage ne pouvait jamais être ajouté**, et « Mes
 *  personnages » restait vide pour l'éternité. C'est exactement ce que
 *  Callista a vu le 6 octobre.
 *
 *  On relaie donc son bouton, comme on relaie ses pastilles. Le
 *  formulaire qu'il ouvre est posé sur `body` par `monomer`, donc en
 *  dehors de notre conteneur caché : il s'affiche. */
function boutonAssocier(doc: Document): HTMLElement | null {
  if (doc.querySelector('[data-action="open-login"]') === null) return null;

  const li = element(doc, "li", "wm-panneau__personnage wm-panneau__personnage--ajout");
  const b = doc.createElement("button");
  b.type = "button";
  b.className = "wm-panneau__carte wm-panneau__carte--ajout";
  b.addEventListener("click", () => {
    //  Relu au clic, comme les pastilles : le switcheroo redessine sa
    //  liste à chaque bascule, et le bouton d'alors n'est plus dans la
    //  page.
    doc.querySelector<HTMLElement>('[data-action="open-login"]')?.click();
  });

  const vignette = element(doc, "span", "wm-panneau__vignette wm-panneau__vignette--plus", "+");
  vignette.setAttribute("aria-hidden", "true");
  b.appendChild(vignette);

  const texte = element(doc, "span", "wm-panneau__infos");
  texte.appendChild(element(doc, "span", "wm-panneau__nom", "Associer un personnage"));
  b.appendChild(texte);

  li.appendChild(b);
  return li;
}

/** Remplit « Mes personnages » depuis le switcheroo, maintenant.
 *
 *  Appelée à chaque ouverture du panneau — le switcheroo se charge après
 *  nous et redessine sa liste.
 *
 *  **La section s'affiche dès que le switcheroo est là**, même sans aucun
 *  personnage : c'est elle qui porte « Associer un personnage », et sans
 *  elle il n'y a aucun moyen d'en ajouter un. Elle ne disparaît que
 *  lorsqu'il n'y a rien du tout à montrer — switcheroo absent, donc ni
 *  liste ni bouton.
 *
 *  Rend le nombre de personnages lus, le bouton non compris. */
export function remplirLesPersonnages(
  doc: Document,
  panneau: Element,
  //  L'avatar de la SESSION, déjà extrait. Il sert à savoir si celui
  //  qui est rangé dans la pastille est en retard — et donc à n'offrir
  //  la mise à jour que quand elle changerait quelque chose.
  avatarVivant: string | null = null,
): number {
  const zone = panneau.querySelector(".wm-panneau__personnages");
  if (zone === null) return 0;
  zone.textContent = "";

  const personnages = personnagesDeLaPage(doc);
  const ajout = boutonAssocier(doc);
  if (personnages.length === 0 && ajout === null) return 0;

  zone.appendChild(element(doc, "p", "wm-panneau__titre-section", "Mes personnages"));

  //  Dit pourquoi la liste est vide, plutôt que de laisser un titre seul
  //  au-dessus d'un bouton. « Rien » n'explique rien.
  if (personnages.length === 0) {
    zone.appendChild(element(
      doc,
      "p",
      "wm-panneau__vide",
      "Aucun personnage associé sur ce navigateur.",
    ));
  }

  const liste = element(doc, "ul", "wm-panneau__liste");
  for (const p of personnages) liste.appendChild(personnageEnDOM(doc, p, avatarVivant));
  if (ajout !== null) liste.appendChild(ajout);
  zone.appendChild(liste);
  return personnages.length;
}

// ── la barre normale ────────────────────────────────────────────────

/** Pose NOTRE barre en haut du document, et masque celle de ModernBB.
 *
 *  ── POURQUOI ON NE RÉÉCRIT PLUS LA SIENNE ───────────────────────────
 *
 *  C'était la première version, et trois défauts en venaient tous :
 *
 *  · **elle ne prenait pas toute la largeur** — `ul#modernbb-nav-menu`
 *    vit dans un `.wrap` à `max-width: 1400px`, mesuré à 1182 px sur une
 *    fenêtre de 1280 ;
 *  · **elle partait avec la page** — statique dans l'en-tête, donc elle
 *    disparaissait au premier défilement ;
 *  · **sous 760 px, ModernBB la met en `position: fixed` avec une
 *    largeur de 0** : son propre menu repliable prenait la main, et il ne
 *    restait rien à l'écran.
 *
 *  On ne lutte pas contre cette mécanique : on pose la nôtre directement
 *  sur `body`, pleine largeur et collée en haut, et on masque la sienne.
 *  C'est ce que montre la maquette — une barre de 56 px bord à bord, au
 *  tout premier plan de la page.
 *
 *  **L'ancienne est masquée, pas retirée.** ModernBB et d'autres scripts
 *  gardent une référence dessus ; la retirer casserait ce qu'on ne voit
 *  pas. */
function poserLaBarre(
  doc: Document,
  nav: Navigation,
  messages: number,
): HTMLButtonElement | null {
  if (nav.liens.length === 0) return null;
  if (doc.querySelector(".wm-nav") !== null) return null;

  const ancienne = doc.querySelector<HTMLElement>("#modernbb-nav-menu");
  if (ancienne !== null) ancienne.classList.add("wm-nav-remplacee");

  const barre = doc.createElement("nav");
  barre.className = "wm-nav";
  barre.setAttribute("aria-label", "Navigation principale");

  //  Le logo ouvre le panneau, et devient une croix tant qu'il est
  //  ouvert (maquette 390:3676). C'est un `<button>` : il n'ouvre pas une
  //  page, il bascule un état.
  const bouton = doc.createElement("button");
  bouton.type = "button";
  bouton.className = "wm-nav__logo";
  bouton.setAttribute("aria-expanded", "false");
  bouton.setAttribute("aria-controls", "wm-panneau");
  bouton.setAttribute("aria-label", "Ouvrir le panneau");
  bouton.appendChild(element(doc, "span", "wm-nav__losange", "◈"));
  barre.appendChild(bouton);

  const courant = lienCourant(nav.liens, doc.location?.pathname ?? "");
  const liens = element(doc, "div", "wm-nav__liens");
  for (const l of nav.liens) {
    const a = doc.createElement("a");
    a.className = "wm-nav__lien";
    a.href = l.adresse;
    a.textContent = l.titre;
    if (courant !== null && courant.clef === l.clef) {
      a.classList.add("wm-nav__lien--courant");
      a.setAttribute("aria-current", "page");
    }
    //  « Messagerie 3 » : le compteur est DANS le lien, comme la
    //  maquette, et pas une pastille à côté. Il n'est écrit que s'il y a
    //  quelque chose à lire — « Messagerie 0 » n'est pas une
    //  information.
    if (l.clef === "messagerie" && messages > 0) {
      a.appendChild(
        element(doc, "span", "wm-nav__compteur", String(messages)),
      );
      a.setAttribute(
        "aria-label",
        `${l.titre} — ${messages} ${messages > 1 ? "messages non lus" : "message non lu"}`,
      );
    }
    liens.appendChild(a);
  }
  barre.appendChild(liens);

  //  Le groupe de droite, VIDE pour l'instant : il se remplit avec ce
  //  qu'on prend à la barre Forumactif, qui arrive après nous.
  barre.appendChild(element(doc, "div", "wm-nav__droite"));

  //  En PREMIER dans le corps : la barre est le haut de la page, et
  //  l'ordre du DOM doit le dire autant que le CSS — c'est lui que suit
  //  un lecteur d'écran, et la tabulation.
  doc.body?.insertBefore(barre, doc.body.firstChild);
  poserLeLienDEvitement(doc);
  return bouton;
}

/** La ligne du pied de page : « Une idée pour améliorer le forum ?
 *  Suggérer une amélioration ».
 *
 *  ── DANS LA LISTE DE FORUMACTIF, EN TÊTE ────────────────────────────
 *
 *  `#page-footer .footerbar-system` est la liste que Forumactif sert sur
 *  toutes les pages : l'accueil à gauche, ses mentions à droite. On y
 *  ajoute un élément EN PREMIER, qui prend toute la largeur : il passe
 *  au-dessus des deux autres sans les déplacer.
 *
 *  UNE SEULE FOIS. Un second passage du script ne double pas la ligne.
 *  Et sans la liste — une page qui n'a pas de pied —, rien. */
export function poserLaSuggestionAuPied(doc: Document, nav: Navigation): boolean {
  const s = nav.suggestion;
  if (s === null) return false;
  const liste = doc.querySelector<HTMLElement>("#page-footer .footerbar-system");
  if (liste === null) return false;
  if (liste.querySelector(".wm-pied-suggestion") !== null) return true;
  const li = element(doc, "li", "wm-pied-suggestion");
  const i = icone(doc, "lightbulb");
  if (i !== null) {
    i.className = "wm-pied-suggestion__icone material-symbols-outlined";
    li.appendChild(i);
  }
  li.appendChild(element(doc, "span", "wm-pied-suggestion__question", s.question));
  const a = doc.createElement("a");
  a.className = "wm-pied-suggestion__lien";
  a.href = s.adresse;
  a.textContent = s.lien;
  li.appendChild(a);
  liste.insertBefore(li, liste.firstChild);
  return true;
}

/** Le lien d'évitement, tout en haut.
 *
 *  ── CE QU'IL Y A À ÉVITER, ET COMBIEN ÇA COÛTE ──────────────────────
 *
 *  Avant le contenu d'une page du forum, au clavier : le logo, les cinq
 *  liens de la barre, les quatre de la barre Forumactif, la bannière et
 *  son image, le fil d'Ariane. Une vingtaine de tabulations à refaire À
 *  CHAQUE PAGE pour arriver au premier message. C'est le genre de coût
 *  qu'on ne voit jamais à la souris.
 *
 *  Le lien est le PREMIER nœud du corps, donc la première tabulation, et
 *  il ne se voit qu'au clavier : la feuille le sort de l'écran et l'y
 *  ramène au `:focus`. Invisible à la souris, inévitable au clavier —
 *  c'est exactement ce qu'on veut, et c'est pour ça qu'il ne se cache
 *  pas avec `display: none`, qui le retirerait aussi de la tabulation.
 *
 *  `tabindex="-1"` SUR LA CIBLE, et sans lui le lien ne fait rien de
 *  visible : un navigateur fait défiler jusqu'à une ancre, mais ne
 *  DONNE LE FOCUS qu'à un élément focalisable. Le coup de tabulation
 *  suivant repartait donc du haut de la page, et le lien n'avait rien
 *  évité du tout. */
export function poserLeLienDEvitement(doc: Document): boolean {
  if (doc.getElementById("wm-evitement") !== null) return false;
  //  Le premier qui existe : `#main-content` sur l'index et la liste
  //  des membres, `#page-body` sur un sujet. On ne vise pas un `<main>`,
  //  que les gabarits de ModernBB ne posent pas.
  //
  //  `wm-carnet-corps` A ÉTÉ AJOUTÉ LE 19 NOVEMBRE. La page du carnet
  //  n'est pas un gabarit ModernBB : elle ne porte aucun des trois
  //  autres identifiants, donc elle n'avait pas de lien d'évitement du
  //  tout. Le champ e-mail — seule action de la page quand le carnet
  //  n'est pas relié — était la seizième tabulation sur dix-huit.
  const cibles = ["main-content", "page-body", "content-main", "wm-carnet-corps"];
  const cible = cibles.map((id) => doc.getElementById(id)).find((e) => e !== null);
  if (cible === undefined || cible === null) return false;
  cible.setAttribute("tabindex", "-1");

  const lien = doc.createElement("a");
  lien.id = "wm-evitement";
  lien.className = "wm-evitement";
  lien.href = `#${cible.id}`;
  lien.textContent = "Aller au contenu";
  //  SOUS `#modernbb`, ET C'EST TOUTE LA DIFFÉRENCE. Notre feuille est
  //  cadrée là — `#modernbb .wm-evitement`, y compris la règle qui le
  //  tient hors de l'écran tant qu'on ne tabule pas dessus.
  //
  //  Sur le forum, `#modernbb` EST le `<body>` (planche 04) : poser le
  //  lien en tête de `body` le mettait donc bien dans le cadre. La page
  //  du carnet, elle, est une page autonome où `#modernbb` est un
  //  `<div>` À L'INTÉRIEUR du `<body>` — le lien atterrissait avant
  //  lui, aucune règle ne le visait, et « Aller au contenu » s'affichait
  //  en permanence tout en haut. Relevé par Callista le 19 novembre.
  //
  //  `getElementById` rend le `<body>` lui-même quand c'est lui qui
  //  porte l'identifiant : les deux cas passent par la même ligne.
  const hote = doc.getElementById("modernbb") ?? doc.body;
  if (hote === null || hote === undefined) return false;
  hote.insertBefore(lien, hote.firstChild);
  return true;
}

// ── la barre Forumactif ─────────────────────────────────────────────

/** Mesure `#fa_toolbar` et pose sa hauteur en jeton.
 *
 *  ── LE DÉFAUT QUE ÇA CORRIGE ────────────────────────────────────────
 *
 *  La toolbar Forumactif est `position: fixed` en haut, avec un
 *  `z-index: 20002` — relevé sur le forum. Notre barre collait à
 *  `top: 0` avec un z-index de 70 : au premier défilement elle passait
 *  DESSOUS, et on perdait les liens et le logo qui ouvre le panneau.
 *
 *  On ne lui dispute pas son plan : passer au-dessus recouvrirait la
 *  messagerie et le compte, qui sont à elle. On se cale juste en
 *  dessous, et le CSS additionne.
 *
 *  Déconnectée, la toolbar ne porte que deux liens et peut faire zéro de
 *  haut : le jeton vaut alors zéro et la barre colle bien au bord.
 *
 *  ET RANGÉE CHEZ NOUS, ELLE NE SURPLOMBE PLUS RIEN. Cette mesure est
 *  rejouée à chaque `resize` ; sans ce cas, elle relisait les 40 px de la
 *  toolbar déjà déménagée et descendait notre barre d'autant. Un téléphone
 *  envoie un `resize` dès que sa barre d'adresse se replie : relevé par
 *  Callista le 27 décembre, mesuré sur le forum (0 px, puis 40). */
function mesurerLaToolbar(doc: Document): void {
  const tb = doc.querySelector<HTMLElement>("#fa_toolbar");
  const chezNous = tb?.classList.contains("wm-toolbar-chez-nous") === true;
  const h = tb === null || chezNous ? 0 : Math.round(tb.getBoundingClientRect().height);
  //  Borné : une toolbar mesurée à 400 px (une image qui charge, un
  //  thème tiers) pousserait la barre hors de l'écran. Au-delà, on
  //  préfère ne pas décaler du tout.
  doc.documentElement.style.setProperty("--wm-haut-toolbar", `${h > 0 && h <= 96 ? h : 0}px`);
}

//  ── POURQUOI LA HAUTEUR DE NOTRE BARRE N'EST PAS MESURÉE, ELLE ──────
//
//  Les deux panneaux de bord — le latéral et le tiroir du tchat —
//  portent `56` écrit en dur dans leur `top`. J'ai voulu le mesurer
//  comme la toolbar, en croyant avoir trouvé un défaut : le harnais
//  relevait la barre à 236 de haut et le tiroir qui partait à 96.
//
//  C'ÉTAIT FAUX, DEUX FOIS. Le relevé venait d'une page restée à 390 de
//  large, et mesuré ensuite proprement, la barre fait **exactement 56 de
//  1 280 jusqu'à 600 px**. Elle ne passe à la ligne qu'en dessous de
//  500 — et là, la règle de `@media (max-width: 760px)` a déjà pris le
//  relais : les deux panneaux partent du bas de la TOOLBAR et prennent
//  toute la largeur. Il n'existe donc aucune largeur où `56` soit faux.
//
//  Et la mesure coûtait un vrai défaut : elle rangeait la SOMME
//  `toolbar + barre` dans un jeton, qui se périmait dès que la toolbar
//  changeait de hauteur sans nouvelle mesure. Deux contrôles du harnais
//  l'ont dit tout de suite — le panneau partait à 104 au lieu de 56, et
//  son contenu ne tenait plus dans la fenêtre.
//
//  LA LEÇON : mesurer vaut mieux que supposer, mais une mesure qu'on
//  range dans une variable devient une supposition à son tour, dès
//  qu'une des grandeurs qu'elle additionne bouge sans elle.

/** Une entrée du menu du compte : la pastille d'icône, puis le libellé.
 *
 *  La maquette `390:3636` en fait une gélule blanche à bord arrondi
 *  complet, avec l'icône dans un rond d'accent à gauche. */
function entreeDeCompteEnDOM(
  doc: Document,
  nomDIcone: string,
  titre: string,
  ou: string | null,
): HTMLElement {
  const li = element(doc, "li", "wm-compte__entree");
  const corps = doc.createElement(ou === null ? "span" : "a");
  corps.className = "wm-compte__lien";
  if (ou !== null) (corps as HTMLAnchorElement).href = ou;
  else li.classList.add("wm-compte__entree--a-venir");

  const pastille = element(doc, "span", "wm-compte__pastille");
  pastille.setAttribute("aria-hidden", "true");
  const ico = icone(doc, nomDIcone);
  if (ico !== null) pastille.appendChild(ico);
  corps.appendChild(pastille);

  corps.appendChild(element(doc, "span", "wm-compte__titre", titre));
  if (ou === null) corps.appendChild(element(doc, "span", "wm-panneau__a-venir", "à venir"));
  li.appendChild(corps);
  return li;
}

/** Le menu du compte, tel que la maquette `390:3636` le montre.
 *
 *  ── CE QU'ELLE MONTRE ───────────────────────────────────────────────
 *
 *  Un cadre de 347 × 240 à fond blanc translucide : à gauche l'avatar
 *  dans son cadre à filet, au format 200/320 comme partout ailleurs ; à
 *  droite une colonne de 181 px, six gélules blanches de 28 px espacées
 *  de 8, chacune avec son rond d'accent et son libellé en capitales.
 *
 *  ── L'AVATAR NE S'INJECTE PAS ───────────────────────────────────────
 *
 *  Forumactif met du HTML dans `_userdata.avatar`. On en tire la source
 *  et on fabrique notre `<img>` ; on n'écrit jamais ce fragment dans la
 *  page. Sans avatar, la colonne de droite prend tout — le menu n'a pas
 *  de trou.
 *
 *  ── LA DÉCONNEXION EST REPRISE, JAMAIS FABRIQUÉE ────────────────────
 *
 *  Son adresse porte un jeton de session. On cherche l'ancre existante et
 *  on recopie son `href` ; si on ne la trouve pas, le menu n'a pas
 *  d'entrée de déconnexion — ce qui vaut mieux qu'une qui ne marche pas. */
function menuDuCompte(
  doc: Document,
  nav: Navigation,
  identifiant: number | null,
  avatar: string | null,
): HTMLElement {
  const menu = element(doc, "div", "wm-compte__menu");
  menu.id = "wm-compte-menu";
  menu.setAttribute("hidden", "");

  if (avatar !== null) {
    const cadre = element(doc, "div", "wm-compte__avatar");
    const img = doc.createElement("img");
    img.src = avatar;
    //  Vide : le nom du compte est juste à côté, dans la barre. Le
    //  répéter ferait entendre deux fois la même chose.
    img.alt = "";
    img.loading = "lazy";
    cadre.appendChild(img);
    menu.appendChild(cadre);
  }

  const liste = element(doc, "ul", "wm-compte__liste");
  for (const e of nav.compte) {
    liste.appendChild(
      entreeDeCompteEnDOM(doc, e.icone, e.titre, adresseDeCompte(e, identifiant)),
    );
  }

  const sortie = doc.querySelector<HTMLAnchorElement>('a[href*="login"][href*="logout"]') ??
    doc.querySelector<HTMLAnchorElement>('a[href*="mode=logout"]');
  if (sortie !== null) {
    //  L'adresse est RECOPIÉE de l'ancre trouvée, jamais reconstruite.
    const li = entreeDeCompteEnDOM(
      doc,
      "logout",
      "Déconnexion",
      sortie.getAttribute("href") as string,
    );
    li.classList.add("wm-compte__entree--sortie");
    liste.appendChild(li);
  }

  menu.appendChild(liste);
  return menu;
}

/** Place le menu sous le lien du compte, en coordonnées d'écran.
 *
 *  ── POURQUOI PAS UN SIMPLE `position: absolute` DANS LA BARRE ───────
 *
 *  Parce que `#fa_toolbar` n'est pas à nous. Elle est posée par
 *  Forumactif avec ses propres `overflow`, ses propres contextes
 *  d'empilement et une hauteur de 2,3 em : un menu de 240 px calé dedans
 *  se fait rogner, et aucun `z-index` ne rattrape un `overflow: hidden`.
 *
 *  Le menu vit donc sur `body`, en `position: fixed`, et on le recale à
 *  chaque ouverture sur la position réelle du lien. */
function placerLeMenu(doc: Document, ancre: HTMLElement, menu: HTMLElement): void {
  const r = ancre.getBoundingClientRect();
  const largeur = doc.defaultView?.innerWidth ?? 0;
  menu.style.top = `${Math.round(r.bottom + 6)}px`;

  //  ── LES DEUX BORDS, PAS UN SEUL ───────────────────────────────────
  //
  //  Aligné à droite sur le lien du compte. Mais un menu de 347 px calé
  //  sur un lien situé à gauche sort par la GAUCHE de l'écran, et la
  //  première version ne bornait que le bord droit : mesuré à x = −272,
  //  l'avatar et la moitié des entrées hors champ.
  //
  //  On mesure donc le menu — il est déjà visible quand on arrive ici,
  //  sans quoi sa largeur vaudrait zéro — et on le borne des deux côtés.
  const sien = menu.offsetWidth;
  const maxi = Math.max(8, largeur - sien - 8);
  menu.style.right = `${Math.min(maxi, Math.max(8, Math.round(largeur - r.right)))}px`;
}

/** Prend à la barre Forumactif ce qui nous intéresse, le pose à droite
 *  de NOTRE barre, et range la sienne.
 *
 *  ── POURQUOI ON DÉMÉNAGE AU LIEU D'HABILLER ─────────────────────────
 *
 *  La maquette ne montre qu'une seule barre : le logo et les liens à
 *  gauche, l'avatar et le pseudo à droite. `#fa_toolbar` est une
 *  deuxième barre, posée par Forumactif par-dessus, avec son propre
 *  `z-index: 20002` et un `margin-top: 42px` qu'elle écrit **en style
 *  inline sur `body`** — mesuré le 7 octobre. Déconnectée, elle est même
 *  haute de zéro et ne laisse qu'une bande vide de 42 px.
 *
 *  On la range donc : on COPIE ses adresses, on bâtit notre groupe de
 *  droite, et on la masque. Elle reste dans la page et reste activée —
 *  le switcheroo en a besoin pour fonctionner, c'est écrit dans ses
 *  prérequis, et son propre mode d'emploi donne le CSS pour la cacher
 *  sans la désactiver.
 *
 *  ── LES ADRESSES SONT COPIÉES, JAMAIS FABRIQUÉES ────────────────────
 *
 *  Déconnexion comme connexion : ce sont les ancres de la page qu'on
 *  relit. La déconnexion porte un jeton de session ; une adresse
 *  reconstruite mènerait à une erreur sous un libellé qui promet de
 *  déconnecter.
 *
 *  Rend `true` quand elle a trouvé la barre. */
function rangerLaBarreForumactif(
  doc: Document,
  nav: Navigation,
  identifiant: number | null,
  avatar: string | null,
  pseudo: string | null,
  secours?: () => void,
): boolean {
  const droite = doc.querySelector<HTMLElement>("#fa_right");
  if (droite === null) return false;
  //  Mesurée AVANT d'être masquée : si elle a une hauteur, c'est
  //  maintenant qu'on peut la lire. Après, elle vaut zéro — ce qui est
  //  justement ce qu'on veut pour la barre collée.
  mesurerLaToolbar(doc);

  const notre = doc.querySelector<HTMLElement>(".wm-nav__droite");
  if (notre === null) return true;
  if (notre.childElementCount > 0) return true;

  if (identifiant === null) {
    //  Déconnectée : on reprend ses deux liens tels quels. Les perdre
    //  serait pire que tout — un visiteur ne pourrait plus se connecter.
    //
    //  **`:scope >` et pas `a[href]` tout court.** La première version
    //  ramassait TOUT ce que la barre contenait, y compris le « Voir
    //  toutes les notifications » d'une liste déroulante — le harnais
    //  l'a attrapé. On ne prend que ses enfants directs, et on écarte
    //  `#fa_hide`, qui est son bouton « masquer la barre » : il n'a rien
    //  à faire chez nous puisqu'on la masque déjà.
    for (const a of droite.querySelectorAll<HTMLAnchorElement>(":scope > a[href]")) {
      if (a.id === "fa_hide") continue;
      const titre = a.textContent?.replace(/\s+/g, " ").trim() ?? "";
      const ou = a.getAttribute("href");
      if (titre === "" || ou === null || ou === "") continue;
      const lien = doc.createElement("a");
      lien.className = "wm-nav__lien wm-nav__lien--compte";
      lien.href = ou;
      lien.textContent = titre;
      notre.appendChild(lien);
    }
    rangerLaToolbar(doc);
    return true;
  }

  //  Les notifications d'abord : la cloche se lit à gauche du compte,
  //  comme partout ailleurs sur le web.

  //  Connectée : l'avatar rond de 24 px et le pseudo, comme la maquette
  //  `141:3646`. C'est un bouton — il ouvre le menu, il ne mène pas au
  //  profil, lequel est la première entrée du menu.
  const b = doc.createElement("button");
  b.type = "button";
  b.className = "wm-nav__compte";
  b.setAttribute("aria-haspopup", "true");
  b.setAttribute("aria-expanded", "false");
  b.setAttribute("aria-controls", "wm-compte-menu");

  const vignette = element(doc, "span", "wm-nav__avatar");
  if (avatar !== null) {
    const img = doc.createElement("img");
    img.src = avatar;
    img.alt = "";
    img.loading = "lazy";
    vignette.appendChild(img);
  }
  b.appendChild(vignette);
  //  Le pseudo vient de `_userdata`, pas d'un libellé de la toolbar :
  //  celui-ci change avec la langue du forum.
  b.appendChild(element(doc, "span", "wm-nav__pseudo", pseudo ?? "Mon compte"));

  //  ── LE CARNET AVANT LE NOM (30 décembre) ───────────────────────────
  //
  //  « Je pense que le carnet de bord c'est pas assez clair et intuitif
  //  pour y accéder. » Il n'était que dans le panneau et dans le menu du
  //  nom. La pastille « à relier » ne dépend pas de ce bouton : elle
  //  s'allume par `html[data-wm-carnet="a-relier"]`, que pose
  //  `module-rappel-du-carnet.ts` dès qu'il sait.
  if (nav.carnet !== null) notre.appendChild(boutonDuCarnet(doc, nav.carnet));
  notre.appendChild(b);

  //  LES NOTIFICATIONS APRÈS LE COMPTE, donc à sa droite — demande de
  //  Callista du 7 octobre : « le placer à droite de notre bulle et du
  //  nom de notre perso ». L'ordre du DOM fait l'ordre à l'écran dans
  //  une rangée flex, et c'est le seul endroit où il se décide.
  const cloche = deplacerLaToolbar(doc, notre);

  const menu = menuDuCompte(doc, nav, identifiant, avatar);
  doc.body?.appendChild(menu);

  const basculer = (ouvrir: boolean): void => {
    //  ON LE MONTRE D'ABORD, ON LE PLACE ENSUITE : un élément `hidden`
    //  est en `display: none`, et sa largeur vaut zéro — la borne de
    //  l'écran serait calculée sur rien.
    menu.toggleAttribute("hidden", !ouvrir);
    if (ouvrir) placerLeMenu(doc, b, menu);
    b.setAttribute("aria-expanded", String(ouvrir));
  };

  b.addEventListener("click", (e) => {
    e.stopPropagation();
    basculer(menu.hasAttribute("hidden"));
  });

  //  Un menu flottant se ferme en cliquant à côté et à Échap. Sans ça il
  //  reste ouvert par-dessus la page qu'on essaie de lire.
  doc.addEventListener("click", (e) => {
    if (menu.hasAttribute("hidden")) return;
    if (e.target instanceof Node && menu.contains(e.target)) return;
    basculer(false);
  });
  doc.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hasAttribute("hidden")) basculer(false);
  });

  //  Le bloc flottant ne sert QUE de secours : deux endroits où lire ses
  //  notifications, c'est un de trop. Quand la cloche est là, elle gagne
  //  — c'est la vraie, celle que Forumactif met à jour tout seul.
  if (!cloche) secours?.();

  rangerLaToolbar(doc);
  return true;
}

const LIVRE =
  '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 2.5h11.5A2.5 2.5 0 0 1 20 5v14a2.5 2.5 0 0 1-2.5 2.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5Zm2 3v3.5h8V5.5H8Z"/></svg>';

/** Le bouton « Mon carnet » de la barre : l'icône, le mot, la pastille.
 *  Au téléphone, l'icône seule (voir css/55-au-telephone.css). */
export function boutonDuCarnet(doc: Document, c: BoutonDuCarnet): HTMLElement {
  const a = doc.createElement("a");
  a.className = "wm-nav__carnet";
  a.href = c.adresse;
  a.setAttribute("aria-label", c.titre);
  //  UN DESSIN, PAS LA POLICE D'ICÔNES : tant que Material Symbols n'est
  //  pas chargée, le mot « menu_book » s'écrirait en toutes lettres dans
  //  la barre. Le panneau et le menu, eux, ont leur libellé à côté.
  const i = element(doc, "span", "wm-nav__carnet-icone");
  i.innerHTML = LIVRE;
  a.appendChild(i);
  a.appendChild(element(doc, "span", "wm-nav__carnet-mot", c.titre));
  a.appendChild(element(doc, "span", "wm-nav__carnet-pastille", c.pastille));
  return a;
}

/** Déménage la barre Forumactif ENTIÈRE dans la nôtre, pour ses
 *  notifications.
 *
 *  ── POURQUOI LA BARRE ENTIÈRE, ET PAS LA CLOCHE ─────────────────────
 *
 *  Première version : on déplaçait les trois nœuds — la cloche,
 *  `#notif_list`, `#live_notif` — et on les recalait à la feuille.
 *  Résultat rapporté par Callista : « c'est censé afficher les
 *  notifications qu'on a reçues, et pas ouvrir la page des notifs ».
 *
 *  La raison est entièrement dans leur code, lu le 7 octobre dans
 *  `FAToolbar.js` et dans la feuille `8-ltr.css` du forum :
 *
 *      case NOTIFICATIONS:
 *        $('#'+RIGHT).toggleClass('notification')…
 *
 *      #fa_toolbar #fa_right #notif_list          { display: none }
 *      #fa_toolbar #fa_right.notification
 *                              #notif_list        { display: block }
 *
 *  Deux choses s'en déduisent, et aucune ne se devinait :
 *
 *  1. **L'état « ouvert » est une classe sur `#fa_right`**, pas sur la
 *     cloche. Et la règle qui montre la liste exige la CHAÎNE
 *     `#fa_toolbar #fa_right …`. Sortir la liste de cette chaîne, c'est
 *     garantir qu'aucun clic ne l'ouvrira jamais — ce qui laissait pour
 *     seul comportement visible le lien « Voir toutes les
 *     notifications » qu'elle contient, d'où la page des notifs.
 *  2. Leur écouteur est posé sur `document` et branche sur
 *     **`e.target.id`**. Donc déplacer ne casse pas l'écouteur — mais un
 *     clic qui atterrit sur un ENFANT de la cloche tombe dans le
 *     `default`, qui referme. C'est pour ça que `#notif_unread` est en
 *     `pointer-events: none` dans la feuille : le clic doit toujours
 *     arriver sur la cloche elle-même.
 *
 *  On emmène donc `#fa_toolbar` tel quel, avec tout ce qu'il contient.
 *  Leur mécanique ne s'aperçoit de rien, et on ne réécrit pas une
 *  logique de notifications qui marche déjà.
 *
 *  ── CE QU'ON FAIT, ALORS ────────────────────────────────────────────
 *
 *  Rien que de l'apparence, et la feuille s'en charge : la barre perd sa
 *  position fixe et son fond, tout ce qu'on remplace nous-mêmes est
 *  masqué, et la cloche devient un lien comme les autres — « affiche
 *  simplement Notifications sans en faire un gros bouton ».
 *
 *  Rend `true` si la cloche est bien là. */
/** Les seuls nœuds de la barre Forumactif qu'on garde. Tout le reste
 *  disparaît — « je ne veux rien voir », 7 octobre. */
const CE_QU_ON_GARDE = new Set(["fa_right", "fa_notifications", "notif_list", "live_notif"]);

/** Ce qu'on impose à la barre déménagée, EN STYLE INLINE.
 *
 *  ── POURQUOI PAS LA FEUILLE, COMME TOUT LE RESTE ────────────────────
 *
 *  Parce qu'elle perd. Mesuré sur le forum le 7 octobre, et vérifié
 *  trois fois : notre règle
 *
 *      #modernbb .wm-nav__droite #fa_toolbar #fa_right #fa_notifications
 *
 *  **correspond bien** au nœud — `element.matches()` le confirme —, elle
 *  est **bien servie** — le fichier la contient —, et pourtant son
 *  `display` ne s'applique pas. Recopiée dans une balise `<style>`
 *  injectée en dernier, elle perd encore. Quelque chose d'inatteignable
 *  depuis la page — une feuille d'origine croisée dont le CSSOM est
 *  fermé — la bat avec un `!important`.
 *
 *  On a passé assez de temps à chercher qui. Une déclaration inline
 *  `!important` ne se dispute avec personne : c'est la dernière marche
 *  de la cascade. On la réserve à CE cas, qui est le seul du projet où
 *  la feuille a échoué, et on garde la feuille pour tout le reste —
 *  couleurs, police, arrondis — où elle passe très bien.
 *
 *  Ce qui est posé ici est de la MISE EN PLACE, pas de l'apparence :
 *  ce qui disparaît, et où se place ce qui reste. */
/** Retire les parenthèses du compteur de notifications, et les y laisse
 *  retirées.
 *
 *  ── CE QUE LE CSS NE PEUT PAS FAIRE ───────────────────────────────
 *
 *  « Le petit (3) en haut, tu pourrais le rendre plus visible ? »,
 *  13 novembre. La pastille contient le texte `"(3)"`, parenthèses
 *  comprises, et une feuille ne coupe pas un nœud de texte. Dans un
 *  rond, elles prennent la moitié de la place du chiffre.
 *
 *  ── ET POURQUOI UN OBSERVATEUR ────────────────────────────────────
 *
 *  Leur script RÉÉCRIT ce compteur quand une notification arrive ou
 *  qu'on ouvre la liste. Écrit une fois au chargement, le chiffre
 *  reviendrait entre parenthèses à la première mise à jour — et celle
 *  qu'on verrait le plus est justement celle qui compte.
 *
 *  L'observateur ne peut pas boucler : il ne récrit que si le texte
 *  change vraiment, donc sa propre écriture ne déclenche rien de plus
 *  qu'un tour où il ne fait rien.
 *
 *  Rend vrai si un compteur a été trouvé. */
export function nettoyerLeCompteur(racine: ParentNode): boolean {
  const pastille = racine.querySelector<HTMLElement>("#notif_unread");
  if (pastille === null) return false;

  const ranger = (): void => {
    const n = compteDeNotifications(pastille.textContent);
    //  RIEN À LIRE, ON NE TOUCHE À RIEN. Un « 99+ » ou un libellé
    //  traduit reste tel quel : son texte dit toujours plus juste que
    //  ce qu'on en déduirait.
    if (n === null || pastille.textContent === n) return;
    pastille.textContent = n;
  };

  ranger();
  const vue = racine.ownerDocument?.defaultView ?? globalThis;
  //  `MutationObserver` manque dans un DOM minimal : on s'en passe
  //  plutôt que de tomber. Le chiffre sera propre au chargement, et
  //  c'est déjà l'essentiel.
  const Observateur = (vue as { MutationObserver?: typeof MutationObserver })
    .MutationObserver;
  if (typeof Observateur === "function") {
    new Observateur(ranger).observe(pastille, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }
  return true;
}

function habillerLaToolbar(toolbar: HTMLElement): void {
  const poser = (e: HTMLElement, p: readonly (readonly [string, string])[]): void => {
    for (const [nom, valeur] of p) e.style.setProperty(nom, valeur, "important");
  };

  //  ── ON COPIE LE VOISIN, ON N'HÉRITE PAS ────────────────────────────
  //
  //  La première version posait `font-size: inherit` sur la cloche, en
  //  se disant qu'elle prendrait celle de la barre. Mesuré le 7 octobre
  //  sur le forum : **13 px, contre 13,5 pour « Accueil »**.
  //
  //  Parce que la barre, elle, n'a pas de taille à elle : `.wm-nav` est
  //  à 10 px — ModernBB tient `body` à 10 px et tout son CSS enchaîne
  //  en `em` — et ce sont `.wm-nav__lien` et `.wm-nav__compte` qui
  //  déclarent chacun leurs 13,5. Hériter remontait donc jusqu'au 10 px
  //  de la barre, ou s'arrêtait au 13 px que Forumactif pose sur sa
  //  propre toolbar. Jamais 13,5.
  //
  //  **Donc on lit le bouton du compte et on recopie.** C'est le nœud
  //  d'à côté, celui dont Callista dit « ça doit s'afficher pareil que
  //  le reste » ; le mesurer vaut mieux que réécrire une valeur qui
  //  devra suivre la feuille à la main.
  const voisin = toolbar.ownerDocument.querySelector<HTMLElement>(".wm-nav__compte");
  const vu = voisin === null
    ? null
    : toolbar.ownerDocument.defaultView?.getComputedStyle(voisin);
  const commeLeVoisin: readonly (readonly [string, string])[] = vu === undefined || vu === null
    ? [["font-size", "inherit"], ["font-family", "inherit"], ["font-weight", "inherit"]]
    : [
      //  `--cloche-corps` : au téléphone, la feuille 55 la met à zéro et
      //  il ne reste que la cloche. Écrit en ligne, le corps n'obéirait
      //  à aucune règle.
      ["font-size", `var(--cloche-corps, ${vu.fontSize})`],
      ["font-family", vu.fontFamily],
      ["font-weight", vu.fontWeight],
    ];

  //  LA CLOCHE SE COMPORTE COMME « Accueil » OU « Rechercher ».
  //
  //  Même hauteur, même rembourrage, même arrondi, même police — elle
  //  hérite de la barre au lieu de redéclarer, pour qu'elle suive si la
  //  barre change.
  //
  //  **Et PAS DE TRAIT SOUS LE TEXTE**, qui est ce que Callista
  //  voyait : c'est le soulignement par défaut d'un `<a>`, et notre
  //  `text-decoration: none` perdait comme le reste de la feuille.
  //  `line-height: 1` en plus : Forumactif lui impose 30 px, ce qui la
  //  poussait vers le haut de la rangée.
  const bell = toolbar.querySelector<HTMLElement>("#fa_notifications");
  if (bell !== null) {
    poser(bell, [
      ["display", "inline-flex"],
      ["align-items", "center"],
      ["gap", "6px"],
      ["min-height", "40px"],
      ["height", "auto"],
      ["padding", "0 8px"],
      ["border-radius", "6px"],
      ["background", "transparent"],
      ["color", "inherit"],
      //  LA MARGE DE FORUMACTIF, QUI MANQUAIT. `margin: 3px 0 0 18px`
      //  sur la cloche : elle la posait **deux pixels plus bas** que
      //  « Accueil » et le bouton du compte, et faisait monter son
      //  enveloppe à 43 px là où toute la rangée est à 40. Mesuré sur
      //  le forum : cloche à y=53, ses deux voisins à y=51.
      //
      //  C'est ça, « les notifs sont encore trop hautes » : trois
      //  pixels de marge qu'on n'avait pas pensé à effacer, parce
      //  qu'on regardait la hauteur du bouton et pas celle de la
      //  rangée.
      ["margin", "0"],
      ["line-height", "1"],
      ["text-decoration", "none"],
      ["white-space", "nowrap"],
      ...commeLeVoisin,
    ]);
  }

  //  La barre et son conteneur se réduisent à leur contenu. Sans ça,
  //  `#fa_right` reste un bloc et prend toute la largeur : mesuré à
  //  681 px dans une barre de 1440, ce qui repoussait notre compte à
  //  l'autre bout.
  poser(toolbar, [
    ["display", "inline-flex"],
    ["align-items", "center"],
    ["width", "auto"],
    //  Elle ne porte plus sa propre hauteur : celle de la cloche suffit,
    //  et c'est ce qui la recale sur la rangée. « Les notifications sont
    //  trop hautes », 7 octobre.
    ["height", "auto"],
    ["min-height", "0"],
    ["line-height", "normal"],
    ["margin", "0"],
    //  `#fa_toolbar { padding: 3px 18px }` — ET C'EST LUI, LES 43 PX.
    //  On avait effacé sa hauteur sans effacer sa marge intérieure :
    //  3 + 37 + 3 font 43, dans une rangée où tout le reste est à 40.
    //  Relevé sur le forum le 7 octobre en lisant ses propres règles,
    //  après avoir cru deux fois que ça venait de la cloche.
    ["padding", "0"],
    ...commeLeVoisin,
  ]);

  nettoyerLeCompteur(toolbar);

  //  `#fa_right` EST LE MAILLON QU'ON AVAIT SAUTÉ. Il est entre la
  //  toolbar et la cloche, il portait ses propres 13 px et sa propre
  //  hauteur, et c'est par lui que la taille passait. Lui remettre les
  //  mêmes trois propriétés ferme la chaîne.
  const droite = toolbar.querySelector<HTMLElement>("#fa_right");
  if (droite !== null) {
    poser(droite, [
      ["display", "inline-flex"],
      ["align-items", "center"],
      ["width", "auto"],
      ["height", "auto"],
      ["min-height", "0"],
      ["margin", "0"],
      ["padding", "0"],
      ["float", "none"],
      ["position", "static"],
      ["line-height", "normal"],
      ...commeLeVoisin,
    ]);
  }

  //  TOUT LE RESTE DISPARAÎT. Une liste de ce qu'on garde, et pas une
  //  liste de ce qu'on masque : une barre future contiendra autre
  //  chose, et il vaut mieux qu'un inconnu soit caché que visible —
  //  c'est l'inverse du choix qu'on fait d'habitude, et c'est la
  //  demande : « je ne veux rien voir ».
  for (const e of toolbar.querySelectorAll<HTMLElement>("*")) {
    if (CE_QU_ON_GARDE.has(e.id)) continue;
    //  Ce qui vit DANS les notifications reste : la pastille du
    //  compteur, les lignes de la liste, leurs liens.
    if (e.closest("#notif_list") !== null || e.closest("#live_notif") !== null) continue;
    if (e.closest("#fa_notifications") !== null) continue;
    e.style.setProperty("display", "none", "important");
  }

  //  La liste déroulante se recale sur notre conteneur. Leur feuille la
  //  pose à `top: 42px; left: 41px`, ce qui visait le haut de l'écran :
  //  mesurée telle quelle chez nous, elle sortait de 109 px par la
  //  droite sur un écran de 1440.
  //
  //  NI `display` NI `visibility` : c'est leur interrupteur, et le lui
  //  prendre laisserait la liste ouverte en permanence.
  const liste = toolbar.querySelector<HTMLElement>("#notif_list");
  if (liste !== null) {
    poser(liste, [
      ["position", "absolute"],
      ["top", "calc(100% + 10px)"],
      ["right", "0"],
      ["left", "auto"],
      ["width", "320px"],
      ["max-width", "calc(100vw - 32px)"],
      ["max-height", "60vh"],
      ["overflow-y", "auto"],
    ]);
  }

  raccourcirLesNotifications(liste);

  const direct = toolbar.querySelector<HTMLElement>("#live_notif");
  if (direct !== null) {
    poser(direct, [
      ["top", "calc(100% + 10px)"],
      ["right", "0"],
      ["left", "auto"],
      ["max-width", "calc(100vw - 32px)"],
    ]);
  }
}

function deplacerLaToolbar(doc: Document, ou: HTMLElement): boolean {
  const toolbar = doc.querySelector<HTMLElement>("#fa_toolbar");
  if (toolbar === null) return false;

  //  LEUR ÉPINGLE, RETIRÉE. `fa_fix` est l'option « barre fixée en
  //  haut » de Forumactif, que leur script pose quand le membre l'a
  //  cochée dans son profil. Sa règle est
  //  `.fa_fix { position: fixed !important }` — un seul nom de classe,
  //  mais un `!important`, et un `!important` ne se bat qu'avec un
  //  autre. Mesuré sur le forum connecté le 7 octobre : la barre était
  //  bien déménagée dans la nôtre, et se peignait quand même en haut de
  //  l'écran, avec ses notifications dedans.
  //
  //  On la retire donc du nœud plutôt que de lui disputer sa règle :
  //  une barre rangée dans la nôtre n'a plus rien à épingler.
  toolbar.classList.remove("fa_fix");
  //  La classe, et pas des styles posés ici : la feuille est relue par
  //  le harnais de contraste, un style inline ne l'est pas.
  toolbar.classList.add("wm-toolbar-chez-nous");
  ou.appendChild(toolbar);

  const cloche = toolbar.querySelector<HTMLElement>("#fa_notifications");
  if (cloche === null) return false;

  habillerLaToolbar(toolbar);

  //  L'étiquette est un ATTRIBUT, donc elle survit à une réécriture du
  //  contenu par leur script — ce qui arrive à chaque notification.
  cloche.setAttribute("aria-label", "Notifications");
  return true;
}

/** Masque la barre Forumactif et annule la marge qu'elle impose.
 *
 *  **La marge est en STYLE INLINE sur `body`** — `margin-top: 42px`,
 *  écrit par son script, mesuré sur le forum. Une règle CSS ordinaire ne
 *  la bat pas : on pose donc une classe, et la feuille s'en sert avec un
 *  `!important`, le seul du projet et il est justifié ici.
 *
 *  On ne retire RIEN : la barre reste dans la page, vivante. C'est une
 *  exigence du switcheroo, pas une précaution. */
function rangerLaToolbar(doc: Document): void {
  doc.body?.classList.add("wm-toolbar-rangee");
  //  Le jeton repasse à zéro : plus rien ne surplombe la barre, elle
  //  colle au bord.
  doc.documentElement.style.setProperty("--wm-haut-toolbar", "0px");
}

/** La classe posée sur `<html>` le temps qu'on aille chercher la barre.
 *
 *  La feuille 11 s'en sert pour tenir `#fa_toolbar` invisible tant
 *  qu'elle n'est pas chez nous. */
export const CLASSE_ATTENTE = "wm-toolbar-attendue";

/** Dit à la feuille de retenir la barre Forumactif.
 *
 *  ── CE QUE ÇA RÉPARE ────────────────────────────────────────────────
 *
 *  Relevé par Callista le 8 octobre : « quand la page recharge, j'ai mon
 *  avatar qui s'affiche en haut puis qui disparaît ». Ce n'est pas le
 *  nôtre — mesuré, `.wm-nav__avatar` est bien là et le reste. C'est
 *  `#fa_avatar`, dans la barre Forumactif, qui se peint en haut de
 *  l'écran AVANT qu'on l'adopte. Entre les deux il y a un `fetch` de
 *  `navigation.json` : trois cents millisecondes de clignotement, et
 *  bien plus sur une mauvaise connexion.
 *
 *  ── POURQUOI UNE CLASSE SUR `<html>` ET PAS UNE RÈGLE SÈCHE ─────────
 *
 *  Une règle qui masque `#fa_toolbar` sans condition masquerait aussi
 *  chez le joueur dont le JavaScript ne tourne pas — paquet injoignable,
 *  extension qui bloque. Celui-là perdrait ses notifications ET sa
 *  déconnexion, et il n'aurait rien pour les retrouver. La barre reste
 *  donc visible par défaut ; c'est NOTRE PRÉSENCE qui la retient, et la
 *  présence se prouve en posant une classe.
 *
 *  `documentElement` et pas `body` : il existe dès que le script est
 *  analysé, et c'est tout l'intérêt — on retient la barre avant qu'elle
 *  n'existe.
 *
 *  **Et ça se libère toujours** : `libererLaToolbar` est appelée que la
 *  barre ait été adoptée ou non. Une classe d'attente qui survit à
 *  l'attente est une barre perdue. */
export function attendreLaToolbar(doc: Document): void {
  doc.documentElement.classList.add(CLASSE_ATTENTE);
}

/** Rend la barre Forumactif à elle-même.
 *
 *  Appelée dans les deux cas : quand on l'a rangée — elle porte alors
 *  `wm-toolbar-chez-nous` et c'est la nôtre qui la montre — et quand on
 *  a renoncé. Jamais de troisième cas : la classe ne doit pas pouvoir
 *  rester posée. */
export function libererLaToolbar(doc: Document): void {
  doc.documentElement.classList.remove(CLASSE_ATTENTE);
}

// ── l'assemblage ────────────────────────────────────────────────────

export type Dependances = {
  readonly doc: Document;
  /** Le contenu de `data/navigation.json`, déjà décodé. */
  readonly donnees: unknown;
  /** L'identifiant Forumactif du compte connecté, ou `null`. */
  readonly identifiant?: number | null;
  /** La source de l'avatar du compte, déjà extraite — pas le HTML brut
   *  que Forumactif met dans `_userdata.avatar`. */
  readonly avatar?: string | null;
  /** Le pseudo du compte connecté, lu dans `_userdata`. */
  readonly pseudo?: string | null;
  /** Vrai pour un administrateur (`_userdata.user_level` à 1) : le menu
   *  du compte montre alors ses entrées réservées au staff. */
  readonly staff?: boolean;
  /** Le nombre de messages non lus, relevé AVANT la réécriture de la
   *  barre — c'est Forumactif qui l'écrit dans le lien « Messagerie ». */
  readonly messages?: number;
  /** Ce qu'on fait si Forumactif n'a PAS de cloche de notifications —
   *  toolbar désactivée, par exemple. Appelé au plus une fois. */
  readonly secoursNotifications?: () => void;
};

/**
 * Pose la barre, le panneau et le menu. Rend `true` si la barre a été
 * trouvée et réécrite.
 */
export function poserLaNavigation(
  {
    doc,
    donnees,
    identifiant = null,
    avatar = null,
    pseudo = null,
    messages = 0,
    staff = false,
    secoursNotifications,
  }: Dependances,
): boolean {
  const lue = navigationDepuis(donnees);
  const nav = staff ? lue : { ...lue, compte: lue.compte.filter((e) => e.staff !== true) };
  //  LE PIED NE DÉPEND PAS DE LA BARRE : il est servi par Forumactif sur
  //  toutes les pages, et la ligne y a sa place même si notre barre ne
  //  se pose pas.
  poserLaSuggestionAuPied(doc, nav);
  const bouton = nav.liens.length === 0 ? null : poserLaBarre(doc, nav, messages);
  if (bouton === null) {
    //  PAS DE BARRE À NOUS : la barre Forumactif est la seule issue vers
    //  le compte, les messages privés et la déconnexion. On la rend tout
    //  de suite — la retenir en attendant une barre qui ne viendra pas
    //  la ferait disparaître pour de bon.
    libererLaToolbar(doc);
    return false;
  }

  const panneau = panneauEnDOM(doc, nav);
  doc.body?.appendChild(panneau);

  const basculer = (ouvrir: boolean): void => {
    //  **On ne touche plus à `hidden` pour ouvrir.** Il met l'élément en
    //  `display: none`, et `display` ne s'anime pas : le panneau
    //  apparaissait d'un coup, sans dire d'où il venait. L'état est donc
    //  une classe, et le CSS fait glisser la position.
    //  On relit les personnages À L'OUVERTURE, pas au chargement : le
    //  switcheroo se charge après nous et redessine sa liste.
    if (ouvrir) remplirLesPersonnages(doc, panneau, avatar);
    panneau.classList.toggle("wm-panneau--ouvert", ouvrir);
    bouton.setAttribute("aria-expanded", String(ouvrir));
    bouton.setAttribute("aria-label", ouvrir ? "Fermer le panneau" : "Ouvrir le panneau");
    bouton.classList.toggle("wm-nav__logo--ouvert", ouvrir);
    //  La maquette met une croix à la place du losange tant que le
    //  panneau est ouvert.
    const marque = bouton.querySelector(".wm-nav__losange");
    if (marque !== null) marque.textContent = ouvrir ? "✕" : "◈";
  };
  const ouvert = (): boolean => panneau.classList.contains("wm-panneau--ouvert");
  bouton.addEventListener("click", () => basculer(!ouvert()));
  //  Échap ferme, comme partout : un panneau qui couvre l'écran sans
  //  issue au clavier est un piège.
  doc.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && ouvert()) basculer(false);
  });

  //  Elle peut changer de hauteur quand la fenêtre change de largeur :
  //  ses liens passent à la ligne. Une barre calée sur l'ancienne mesure
  //  laisserait un trou ou se ferait recouvrir.
  doc.defaultView?.addEventListener("resize", () => mesurerLaToolbar(doc));

  //  `#fa_toolbar` est posée par un script tiers, après nous. On la
  //  guette, et on arrête de guetter — un observateur qui tourne pour
  //  rien est une fuite.
  //
  //  ET L'ATTENTE SE LIBÈRE DANS TOUS LES CAS. Rangée, elle porte
  //  `wm-toolbar-chez-nous` et c'est notre barre qui la montre ;
  //  abandonnée, elle redevient la barre d'en haut, ce qui est très bien
  //  ainsi. Le seul cas impossible est celui où la classe reste posée.
  if (rangerLaBarreForumactif(doc, nav, identifiant, avatar, pseudo, secoursNotifications)) {
    libererLaToolbar(doc);
  } else {
    const guetteur = new MutationObserver(() => {
      if (
        rangerLaBarreForumactif(doc, nav, identifiant, avatar, pseudo, secoursNotifications)
      ) {
        guetteur.disconnect();
        libererLaToolbar(doc);
      }
    });
    guetteur.observe(doc.documentElement, { childList: true, subtree: true });
    setTimeout(() => {
      guetteur.disconnect();
      libererLaToolbar(doc);
    }, 10_000);
  }
  return true;
}

/**
 * Enlève la phrase de liaison d'une notification, et rien d'autre.
 *
 * « La date, ne pas la mettre en vrai, ni le "a écrit un message" »,
 * 31 octobre. La date est partie en CSS ; la phrase, non : c'est un
 * NŒUD DE TEXTE NU, et aucune feuille ne sait en retirer un.
 *
 * ── POURQUOI ON NE CHERCHE PAS LA PHRASE ────────────────────────────
 *
 * Relevé sur le forum : une ligne de notification est faite de trois
 * nœuds — le lien de l'auteur, le texte « a écrit un message dans »,
 * le lien du sujet. Forumactif en sert d'autres selon l'évènement, et
 * dans la langue du forum. Écrire la liste des phrases à couper, ce
 * serait la même faute que les trois classes inventées : une
 * supposition qui marche le jour où on la pose.
 *
 * On ne regarde donc PAS ce que la phrase dit, on regarde la FORME :
 * lien, texte, lien. Dans ce cas et dans ce cas seulement, le texte du
 * milieu est enveloppé. Une notification d'une seule pièce —
 * « Félicitations, tu as gagné le badge de l'arène Feu ! » — n'a pas
 * cette forme et n'est pas touchée.
 *
 * ── ON L'ENVELOPPE, ON NE LA REMPLACE PLUS ──────────────────────────
 *
 * Premier jet : le texte devenait « · ». « Du coup la notification ne
 * veut plus rien dire » — « Compte de test · Boutique de Rhode » ne
 * dit pas ce qui s'est passé, et c'était juste. La demande visait le
 * bruit, pas le sens.
 *
 * La phrase reste donc, dans un étui que la feuille passe en teinte
 * pâle. Les deux noms sont les seules choses qui sautent aux yeux, et
 * la phrase se lit si on la cherche. Un étui plutôt qu'un
 * `::before` : on ne peut pas styler un nœud de texte, et c'est tout
 * le problème depuis le début.
 *
 * ── ET ELLES ARRIVENT APRÈS ─────────────────────────────────────────
 *
 * Forumactif recharge cette liste tout seul. Une passe unique ne
 * verrait que celles déjà là, et la phrase reviendrait à la première
 * notification reçue. L'observateur coûte un objet et règle ça.
 */
const CLASSE_LIAISON = "wm-notifs__liaison";

export function raccourcirLesNotifications(liste: HTMLElement | null): void {
  if (liste === null) return;

  const passer = () => {
    for (const texte of liste.querySelectorAll(".contentText")) {
      const noeuds = [...texte.childNodes].filter((n) =>
        n.nodeType !== Node.TEXT_NODE || (n.textContent ?? "").trim() !== ""
      );
      if (noeuds.length !== 3) continue;
      const [avant, milieu, apres] = noeuds;
      if (
        avant.nodeName !== "A" || apres.nodeName !== "A" ||
        milieu.nodeType !== Node.TEXT_NODE
      ) continue;
      //  Déjà passée : on ne refait pas le travail à chaque mutation.
      if (milieu.parentElement?.classList.contains(CLASSE_LIAISON)) continue;
      const etui = texte.ownerDocument.createElement("span");
      etui.className = CLASSE_LIAISON;
      milieu.replaceWith(etui);
      etui.appendChild(milieu);
    }
  };

  passer();
  new MutationObserver(passer).observe(liste, {
    childList: true,
    subtree: true,
  });
}
