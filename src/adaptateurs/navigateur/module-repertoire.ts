/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  module-repertoire.ts — la barre de filtres du répertoire
//
//  COUVERT PAR : outils/repertoire.mjs
//
//  Les cartes sont déjà dans la page, écrites par
//  `outils/repertoire.py`. Ce module n'ajoute QUE la barre, et ce qui
//  décide est dans `src/navigateur/repertoire.ts`.
//
//  ── UN BOUTON NE CACHE QUE CE QU'IL PEUT REMONTRER ────────────────
//
//  Même règle que l'annexe 11 : sans JavaScript, tous les personnages
//  sont là, en vrai HTML. Si la barre était écrite dans la page, un
//  filtre posé masquerait des cartes que rien ne pourrait plus
//  rouvrir. Elle est donc posée par le script, et seulement par lui.
//
//  ── POURQUOI DES `select` ET PAS DES BOUTONS ──────────────────────
//
//  L'annexe 11 filtre trois statuts : trois boutons, tout se voit.
//  Ici, chaque menu peut compter dix-sept valeurs — les lieux de vie
//  suivent les zones de Rhode — et trois rangées de dix-sept boutons
//  prendraient plus de place que les cartes. Un `select` natif tient
//  en une ligne, se navigue au clavier sans rien écrire, et sur
//  téléphone ouvre la roue du système.
//
//  ── LES AVATARS MORTS ─────────────────────────────────────────────
//
//  Les images sont hébergées chez des tiers et meurent. Une image
//  cassée dans une grille est pire qu'un cadre vide : on retombe sur
//  le cadre au premier échec, comme l'annexe 11 le fait avec sa
//  silhouette. Le CSS ne peut pas le faire — il ne sait pas qu'une
//  image a échoué.
// ════════════════════════════════════════════════════════════════════
//  `presentationsParCompte` A DÉMÉNAGÉ, sous un nom plus juste : le
//  carnet s'en sert aussi, pour savoir si la Trainer Card est postée.
//  L'ancien nom reste exporté — c'est celui que `outils/repertoire.mjs`
//  et les tests appellent, et un renommage de confort n'est pas une
//  raison de les toucher.
export { sujetsParCompte as presentationsParCompte } from "./sujets-par-compte.ts";
import { sujetsParCompte } from "./sujets-par-compte.ts";
import {
  avatarsDepuisLignes,
  avecLesAvatarsPortes,
  type LigneDeMembre,
} from "../../navigateur/avatars-du-forum.ts";
import { poserLesBottins } from "./module-bottins.ts";
import { type Savoir, visageEnClair } from "../../navigateur/bottins.ts";

import {
  type Choix,
  type Colonne,
  compte,
  estUneColonne,
  faitsDuPersonnage,
  type Fiche,
  ficheDuPersonnage,
  menusAProposer,
  type PersonnageDuRepertoire,
  profilDe,
  retenue,
} from "../../navigateur/repertoire.ts";

const CACHEE = "wm-repertoire__carte--filtree";

/** Ce qu'une carte porte, relu dans ses attributs.
 *
 *  LE TEXTE CHERCHABLE EST PRÉPARÉ À LA GÉNÉRATION, pas recomposé à
 *  chaque frappe : sur cent cartes, refaire cent `textContent` à
 *  chaque touche se sent. */
function ficheDe(el: HTMLElement): Fiche {
  return {
    groupe: el.dataset.wmGroupe ?? "",
    lieu: el.dataset.wmLieu ?? "",
    origine: el.dataset.wmOrigine ?? "",
    statut: el.dataset.wmStatut ?? "",
    metier: el.dataset.wmMetier ?? "",
    age: el.dataset.wmAge ?? "",
    cherche: el.dataset.wmCherche ?? "",
  };
}

function elt(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/**
 * Remplace les cartes et les bottins collés par la version servie.
 *
 * ── POURQUOI LA PAGE NE SE RECOLLE PLUS ───────────────────────────
 *
 * « On pourrait avoir plusieurs personnes à valider par semaine »,
 * 13 novembre. Jusque-là, ajouter un personnage demandait de
 * régénérer la page et de la recoller dans le panneau — tenable pour
 * une annexe qu'on écrit une fois, intenable pour une liste qui
 * grandit toutes les semaines.
 *
 * `outils/repertoire.py` écrit donc, en plus de la page, le MÊME
 * contenu dans `data/repertoire-contenu.json`, servi par Pages. Un
 * `git push` suffit.
 *
 * CE N'EST PAS UNE SECONDE SOURCE : les deux sortent du même gabarit,
 * dans la même fonction, au même instant. Ce qui est collé est la
 * photo du jour du collage ; ce qui est servi est la version
 * d'aujourd'hui. Sans script, sans réseau, ou si Pages répond autre
 * chose que ce qu'on attend, on lit la photo — jamais une page
 * blanche, et c'est tout l'intérêt d'avoir gardé les cartes en dur.
 *
 * Rend vrai si quelque chose a été remplacé.
 */
export function remplacerLeRepertoire(doc: Document, contenu: unknown): boolean {
  const o = typeof contenu === "object" && contenu !== null
    ? contenu as Record<string, unknown>
    : null;
  if (o === null) return false;
  let change = false;
  //  ON NE REMPLACE QUE CE QU'ON RETROUVE, et seulement par du texte :
  //  un champ absent ou d'un autre type laisse la page tranquille
  //  plutôt que d'effacer une grille contre « undefined ».
  for (
    const [cle, ou] of [
      ["grille", "[data-wm-repertoire]"],
      ["bottins", ".wm-bottins"],
    ] as const
  ) {
    const neuf = o[cle];
    const vieux = doc.querySelector(ou);
    if (typeof neuf !== "string" || neuf === "" || vieux === null) continue;
    //  ── IDENTIQUE, ON NE TOUCHE À RIEN ──────────────────────────
    //
    //  Le cas courant est que la page collée soit déjà à jour, et
    //  remplacer ferait repartir le défilement et perdre le focus
    //  pour rien.
    //
    //  ON COMPARE DES EMPREINTES, PAS DES HTML. Comparer les deux
    //  textes ne marche pas : quand ce code tourne, le script a déjà
    //  travaillé la page — barre d'onglets posée dans la colonne,
    //  sections masquées, attributs `aria` ajoutés — donc son
    //  `outerHTML` ne ressemble plus à ce qui a été collé, et TOUT
    //  était remplacé à chaque chargement. Le générateur écrit la
    //  même empreinte des deux côtés, calculée sur le fragment tel
    //  qu'il sort de lui.
    const avant = vieux.getAttribute("data-wm-empreinte");
    const apres = neuf.match(/data-wm-empreinte="([a-f0-9]+)"/)?.[1] ?? null;
    if (avant !== null && apres !== null && avant === apres) continue;
    vieux.outerHTML = neuf;
    change = true;
  }
  return change;
}

/**
 * Pose la barre sur chaque `[data-wm-repertoire]` de la page. Rend le
 * nombre de barres posées — zéro partout ailleurs sur le forum.
 */
export function poserLeRepertoire(
  doc: Document,
  { groupes = new Map(), images = null }: {
    groupes?: ReadonlyMap<string, string>;
    images?: string | null;
  } = {},
): number {
  let poses = 0;

  for (
    const grille of Array.from(
      doc.querySelectorAll<HTMLElement>("[data-wm-repertoire]"),
    )
  ) {
    const cartes = Array.from(
      grille.querySelectorAll<HTMLElement>("[data-wm-cherche]"),
    );
    //  UNE GRILLE VIDE N'A RIEN À FILTRER. Le jour où le fichier est
    //  encore vide, la page dit déjà qu'elle attend des fiches : une
    //  barre au-dessus de rien serait du mobilier.
    if (cartes.length === 0) continue;
    const fiches = cartes.map(ficheDe);

    const barre = elt(doc, "form", "wm-repertoire__barre");
    //  UN `form` POUR LA TOUCHE ÉCHAP ET LE BOUTON « effacer » du
    //  champ `search`, que les navigateurs ne donnent qu'ici. Il ne
    //  part jamais : `submit` est retenu.
    barre.addEventListener("submit", (e) => e.preventDefault());
    barre.setAttribute("aria-label", "Filtrer les personnages");

    const annonce = elt(doc, "p", "wm-repertoire__compte");
    //  L'ANNONCE EST LUE, PAS SEULEMENT VUE : sans elle, filtrer au
    //  lecteur d'écran change la page en silence.
    annonce.setAttribute("role", "status");
    annonce.setAttribute("aria-live", "polite");

    const choix: { recherche: string; menus: Map<Colonne, string> } = {
      recherche: "",
      menus: new Map(),
    };

    //  Remplie plus bas, si les groupes sont connus.
    let rangerLesGroupes = (): void => {};
    const montrer = (): void => {
      let vues = 0;
      for (const [i, carte] of cartes.entries()) {
        const oui = retenue(fiches[i], choix as Choix);
        carte.classList.toggle(CACHEE, !oui);
        //  `hidden` ET LA CLASSE : la classe pour la feuille, et
        //  `hidden` pour que la carte sorte aussi de la tabulation et
        //  de la recherche du navigateur.
        carte.hidden = !oui;
        if (oui) vues += 1;
      }
      annonce.textContent = compte(vues, cartes.length);
      grille.classList.toggle("wm-repertoire__grille--vide", vues === 0);
      rangerLesGroupes();
    };

    // ── le champ de recherche ──────────────────────────────────────
    const champ = doc.createElement("label");
    champ.className = "wm-repertoire__champ";
    const etiquette = elt(doc, "span", "wm-repertoire__etiquette", "Rechercher");
    const saisie = doc.createElement("input");
    //  `type="search"`, pas `text` : la croix d'effacement et la
    //  touche Échap viennent avec, et on n'a rien à dessiner.
    saisie.type = "search";
    saisie.className = "wm-repertoire__saisie";
    saisie.placeholder = "un nom, un métier, un avatar…";
    saisie.autocomplete = "off";
    saisie.addEventListener("input", () => {
      choix.recherche = saisie.value;
      montrer();
    });
    champ.append(etiquette, saisie);
    barre.appendChild(champ);

    // ── les menus ──────────────────────────────────────────────────
    for (const menu of menusAProposer(fiches)) {
      const bloc = doc.createElement("label");
      bloc.className = "wm-repertoire__champ";
      bloc.appendChild(
        elt(doc, "span", "wm-repertoire__etiquette", menu.mot),
      );
      const select = doc.createElement("select");
      select.className = "wm-repertoire__menu";
      select.dataset.wmColonne = menu.colonne;

      //  « TOUS » EST UNE VALEUR VIDE, et c'est ce que `retenue`
      //  attend : un menu rendu à « Tous » ne filtre plus rien, il ne
      //  cherche pas les cartes dont le champ est vide.
      const tous = doc.createElement("option");
      tous.value = "";
      tous.textContent = "Tous";
      select.appendChild(tous);
      for (const c of menu.choix) {
        const o = doc.createElement("option");
        o.value = c;
        o.textContent = c;
        select.appendChild(o);
      }
      select.addEventListener("change", () => {
        const col = select.dataset.wmColonne ?? "";
        if (estUneColonne(col)) choix.menus.set(col, select.value);
        montrer();
      });
      bloc.append(select);
      barre.appendChild(bloc);

      //  ── LES SIX GROUPES EN IMAGES, 26 DÉCEMBRE ─────────────────
      //
      //  Six choix qu'on reconnaît à leur emblème et à leur couleur
      //  valent mieux qu'un menu à dérouler. LE MENU RESTE, caché :
      //  c'est lui qui filtre, les boutons ne font que le régler, et
      //  « Tout afficher » les remet à zéro ensemble.
      if (menu.colonne === "groupe" && groupes.size > 0) {
        bloc.classList.add("wm-repertoire__champ--groupe");
        const rang = elt(doc, "div", "wm-repertoire__groupes");
        rang.setAttribute("role", "group");
        rang.setAttribute("aria-label", "Choisir un groupe");
        const boutons = [...groupes].map(([cle, nom]) => {
          const combien = fiches.filter((f) => f.groupe === nom).length;
          const b = doc.createElement("button");
          b.type = "button";
          b.className = `wm-repertoire__choix wm-groupe--${cle}`;
          b.disabled = combien === 0;
          if (images !== null) {
            const i = doc.createElement("img");
            i.className = "wm-repertoire__embleme";
            i.src = `${images}groupes/${cle}.png`;
            i.alt = "";
            b.append(i);
          }
          b.append(
            elt(doc, "span", "wm-repertoire__choix-nom", nom),
            elt(doc, "span", "wm-repertoire__choix-n", String(combien)),
          );
          b.addEventListener("click", () => {
            select.value = select.value === nom ? "" : nom;
            choix.menus.set("groupe", select.value);
            montrer();
          });
          rang.append(b);
          return { b, nom };
        });
        rangerLesGroupes = () => {
          const pris = choix.menus.get("groupe") ?? "";
          for (const { b, nom } of boutons) {
            b.setAttribute("aria-pressed", String(nom === pris));
          }
        };
        barre.prepend(rang);
      }
    }

    // ── le bouton qui rend la page entière ─────────────────────────
    //
    //  TROIS MENUS ET UN CHAMP SE REMETTENT À ZÉRO EN QUATRE GESTES.
    //  Celui-ci le fait en un, et c'est le geste qu'on cherche quand
    //  un filtre ne rend rien.
    const vider = doc.createElement("button");
    vider.type = "reset";
    vider.className = "wm-repertoire__vider";
    vider.textContent = "Tout afficher";
    vider.addEventListener("click", () => {
      //  Le `reset` natif remet les champs APRÈS cet écouteur : on
      //  remet donc l'état nous-mêmes, et le navigateur remettra les
      //  valeurs visibles dans la foulée.
      choix.recherche = "";
      choix.menus.clear();
      queueMicrotask(montrer);
    });
    barre.appendChild(vider);

    grille.parentElement?.insertBefore(barre, grille);
    grille.parentElement?.insertBefore(annonce, grille);
    grille.classList.add("wm-repertoire__grille--filtrable");
    montrer();
    poses += 1;
  }

  rattraperLesPortraits(doc);
  return poses;
}

/**
 * Remplace par un cadre vide tout portrait qui n'a pas chargé. Rend le
 * nombre d'images surveillées.
 */
export function rattraperLesPortraits(doc: Document): number {
  const images = Array.from(
    doc.querySelectorAll<HTMLImageElement>("img.wm-repertoire__portrait"),
  );
  for (const img of images) {
    const retomber = (): void => {
      const vide = elt(doc, "span", "wm-repertoire__portrait wm-repertoire__portrait--vide");
      vide.setAttribute("aria-hidden", "true");
      img.replaceWith(vide);
    };
    //  DEUX CHEMINS : l'image peut avoir déjà échoué avant que ce
    //  script tourne — `complete` avec une largeur nulle — et aucun
    //  `error` ne viendra plus.
    if (img.complete && img.naturalWidth === 0) retomber();
    else img.addEventListener("error", retomber, { once: true });
  }
  return images.length;
}

// ════════════════════════════════════════════════════════════════════
//  LES CARTES VIENNENT DE LA BASE, 1er décembre
//
//  « Pourquoi quand j'ajoute un personnage dans "Valider un
//  personnage" dans la DB, le répertoire des personnages ne
//  s'actualise pas ? »
//
//  Parce que les cartes étaient écrites par `outils/repertoire.py` et
//  collées. La 0083 ouvre `repertoire()` ; ce qui suit construit les
//  cartes, et `poserLeRepertoire` pose ensuite sa barre dessus sans
//  savoir d'où elles viennent.
//
//  ── LA PAGE PART VIDE, ET C'EST UN CHOIX ───────────────────────────
//
//  Décision du 1er décembre : plus de cartes collées en repli. Le coût
//  est réel et il est accepté — sans JavaScript, ou si Supabase ne
//  répond pas, il n'y a pas de personnages à montrer.
//
//  CE QUI N'EST PAS ACCEPTABLE, EN REVANCHE, C'EST UNE PAGE BLANCHE
//  MUETTE. Une grille vide sans un mot se lit comme « il n'y a
//  personne sur ce forum », ce qui est faux et décourageant pour qui
//  arrive. La page dit donc toujours où elle en est : elle charge,
//  elle n'a pas pu charger, ou elle est vraiment vide.
// ════════════════════════════════════════════════════════════════════

/** Les trois mots que la grille peut dire d'elle-même. */
const MOTS_DE_LETAT = {
  charge: "Les personnages se chargent…",
  panne: "La liste des personnages n'a pas pu être chargée. " +
    "Recharge la page dans un moment.",
  vide: "Aucun personnage n'est encore validé.",
} as const;

export type EtatDuRepertoire = keyof typeof MOTS_DE_LETAT;

/** Les deux sections où les sujets d'un personnage vivent.
 *
 *  AUCUNE DES DEUX ADRESSES N'EST EN BASE, et ce n'est pas un oubli :
 *  `valider_le_personnage` ne les demande pas, et les écrire à la main
 *  ferait deux champs de plus par validation. Le script les apparie par
 *  le compte qui a ouvert le sujet. */
export const SECTION_DES_PRESENTATIONS = "/f49-presentations-validees";
export const SECTION_DES_PRE_LIENS = "/f6-pre-liens";

/** Dit où en est la grille, à la place des cartes.
 *
 *  LE MOT REMPLACE LES CARTES, il ne s'ajoute pas : une grille qui
 *  dirait « ça charge » au-dessus de cartes déjà là mentirait. */
export function direLEtat(doc: Document, etat: EtatDuRepertoire): number {
  let dits = 0;
  for (const grille of Array.from(doc.querySelectorAll("[data-wm-repertoire]"))) {
    const mot = elt(doc, "li", "wm-repertoire__etat", MOTS_DE_LETAT[etat]);
    mot.setAttribute("data-wm-repertoire-etat", etat);
    //  `polite` ET PAS `assertive` : c'est une information, pas une
    //  alerte. Un lecteur d'écran l'annonce quand il a fini sa phrase.
    mot.setAttribute("aria-live", "polite");
    grille.replaceChildren(mot);
    dits += 1;
  }
  return dits;
}

/** Une carte, dans la forme que `outils/repertoire.py` écrivait.
 *
 *  LES MÊMES CLASSES ET LES MÊMES ATTRIBUTS, au nom près : c'est ce qui
 *  fait que ni le CSS ni la barre de filtres n'ont bougé d'une ligne.
 *  `ficheDe` relit `data-wm-groupe`, `data-wm-lieu`, `data-wm-origine`,
 *  `data-wm-statut` et `data-wm-cherche` — ils sont tous là. */
export function carteDuPersonnage(
  doc: Document,
  p: PersonnageDuRepertoire,
  presentation: string | undefined,
  liens: string | undefined,
  groupes: ReadonlyMap<string, string> = new Map(),
  images: string | null = null,
): HTMLElement {
  const f = ficheDuPersonnage(p, groupes);
  const li = elt(doc, "li", "wm-repertoire__carte");
  //  LA CARTE PORTE SON GROUPE : sa couleur, et l'emblème qui remplit le
  //  cadre quand il n'y a pas de portrait.
  if (f.groupe !== "") {
    const cle = p.groupe.trim().toLowerCase();
    li.classList.add(`wm-groupe--${cle}`);
    if (images !== null) {
      li.style.setProperty("--embleme", `url("${images}groupes/${cle}.png")`);
    }
  }
  li.dataset.wmGroupe = f.groupe;
  li.dataset.wmLieu = f.lieu;
  li.dataset.wmOrigine = f.origine;
  li.dataset.wmStatut = f.statut;
  li.dataset.wmMetier = f.metier;
  //  LA TRANCHE, PAS LA DATE : c'est elle que le menu propose, et
  //  `ficheDe` la relit telle quelle. Écrire la date ici obligerait à
  //  recalculer la tranche à chaque frappe, sur chaque carte.
  li.dataset.wmAge = f.age;
  li.dataset.wmCherche = f.cherche;

  const cadre = elt(doc, "div", "wm-repertoire__cadre");
  //  LE PORTRAIT MANQUANT LAISSE UN CADRE VIDE, pas une silhouette
  //  inventée : on voit ce qui manque. `lazy` parce qu'un répertoire
  //  de cent personnages, c'est cent images.
  if (p.avatar !== "") {
    const img = doc.createElement("img");
    img.className = "wm-repertoire__portrait";
    img.src = p.avatar;
    img.alt = "";
    img.loading = "lazy";
    cadre.append(img);
  } else {
    const vide = elt(doc, "span", "wm-repertoire__portrait wm-repertoire__portrait--vide");
    vide.setAttribute("aria-hidden", "true");
    cadre.append(vide);
  }
  //  LA PASTILLE EST DANS LE CADRE, pas à côté : elle se pose en
  //  `absolute` et son coin est celui de l'IMAGE.
  //  LA CLASSE PORTE LA CLÉ, LE TEXTE PORTE LE NOM. `wm-groupe--doux`
  //  est ce que la charte colore ; « Doux » est ce qu'on lit. Les deux
  //  confondus donnaient `wm-groupe--Doux`, donc aucune couleur.
  if (f.groupe !== "") {
    const cle = p.groupe.trim().toLowerCase();
    cadre.append(
      elt(doc, "p", `wm-repertoire__groupe wm-groupe--${cle}`, f.groupe),
    );
  }
  li.append(cadre);

  const dedans = elt(doc, "div", "wm-repertoire__dedans");
  if (p.faceclaim !== "") {
    dedans.append(elt(doc, "p", "wm-repertoire__fc", visageEnClair(p.faceclaim)));
  }

  //  LE NOM MÈNE AU COMPTE — « si je clique sur le pseudo, je peux voir
  //  son compte », 13 novembre. LE TITRE RESTE UN TITRE quand l'adresse
  //  manque : un `h2` qui pointe nulle part promet un clic qui ne mène
  //  nulle part, et sur une carte c'est le mot qu'on vise en premier.
  const titre = elt(doc, "h2", "wm-repertoire__nom");
  const profil = profilDe(p);
  if (profil !== "") {
    const a = doc.createElement("a");
    a.className = "wm-repertoire__vers-compte";
    a.href = profil;
    a.textContent = p.nom;
    titre.append(a);
  } else {
    titre.textContent = p.nom;
  }
  dedans.append(titre);

  const faits = faitsDuPersonnage(p);
  if (faits.length > 0) {
    const liste = elt(doc, "ul", "wm-repertoire__faits");
    for (const { mot, valeur } of faits) {
      const ligne = elt(doc, "li", "wm-repertoire__fait");
      ligne.append(
        elt(doc, "span", "wm-repertoire__cle", mot),
        elt(doc, "span", "", valeur),
      );
      liste.append(ligne);
    }
    dedans.append(liste);
  } else {
    dedans.append(elt(doc, "p", "wm-repertoire__sans", "Sa fiche reste à compléter."));
  }

  //  LES DEUX BOUTONS DU PIED, dans l'ordre du générateur. Aucun des
  //  deux n'est en base : le script les apparie depuis les sections
  //  (`/f49` pour la présentation, `/f6` pour les liens), par le compte
  //  qui a ouvert le sujet.
  const boutons = ([
    ["Présentation", presentation],
    ["Liens", liens],
  ] as const).filter(([, adresse]) => adresse !== undefined && adresse !== "");
  if (boutons.length > 0) {
    const pied = elt(doc, "ul", "wm-repertoire__liens wm-repertoire__pied");
    for (const [mot, adresse] of boutons) {
      const item = doc.createElement("li");
      const a = doc.createElement("a");
      a.className = "wm-repertoire__lien";
      a.href = adresse as string;
      a.textContent = mot;
      item.append(a);
      pied.append(item);
    }
    dedans.append(pied);
  }

  li.append(dedans);
  return li;
}

/** Les lignes de la liste des membres : pour chaque lien de profil,
 *  l'image de sa ligne. */
function lignesDeLaListe(page: Document): LigneDeMembre[] {
  return Array.from(page.querySelectorAll<HTMLAnchorElement>('a[href^="/u"]')).map((a) => {
    const ligne = a.closest("li, tr");
    return {
      lien: a.getAttribute("href") ?? "",
      image: ligne?.querySelector("img")?.getAttribute("src") ?? null,
    };
  });
}

/** Remplit la grille depuis la base, puis pose la barre.
 *
 *  L'ORDRE COMPTE : `poserLeRepertoire` lit les cartes pour en déduire
 *  ses menus — « les valeurs présentes ». Posée avant, elle ferait ses
 *  menus sur une grille vide et n'aurait rien à filtrer.
 *
 *  RIEN À FAIRE HORS DE LA PAGE : pas de `[data-wm-repertoire]`, pas
 *  d'appel. Ce module tourne sur tout le forum. */
export async function poserLesPersonnages(
  { doc = document, lire, sujets, groupes, images = null }: {
    doc?: Document;
    /** Les personnages et tout ce que les bottins savent : UNE lecture,
     *  pour que la grille et les bottins ne puissent pas se contredire. */
    lire: () => Promise<Savoir>;
    /** Une section du forum, en page lue, ou `null`. Appelée pour les
     *  présentations validées et pour les pré-liens. */
    sujets: (chemin: string) => Promise<Document | null>;
    /** Les six groupes, clé → nom. Vide : pas de pastille, et la
     *  colonne « Groupe » reste hors des menus. */
    groupes?: ReadonlyMap<string, string>;
    /** L'adresse du dossier `assets/`, ou `null` : ni emblème ni photo. */
    images?: string | null;
  },
): Promise<number> {
  if (doc.querySelector("[data-wm-repertoire]") === null) return 0;

  direLEtat(doc, "charge");

  let savoir: Savoir;
  try {
    savoir = await lire();
  } catch {
    direLEtat(doc, "panne");
    return 0;
  }
  if (savoir.personnages.length === 0) {
    //  VIDE N'EST PAS UNE PANNE, et les deux ne se disent pas pareil :
    //  l'un invite à recharger, l'autre dit qu'il n'y a personne.
    direLEtat(doc, "vide");
    //  LES BOTTINS SE POSENT QUAND MÊME : personne n'est validé, mais
    //  des visages peuvent déjà être retenus.
    poserLesBottins(doc, savoir, groupes, images);
    return 0;
  }

  //  LES DEUX SECTIONS SONT UN BONUS, PAS UNE CONDITION. Si l'une ne
  //  répond pas, les cartes sortent sans ce bouton-là — on ne perd pas
  //  tout le répertoire pour un lien. ET LES DEUX SONT DEMANDÉES EN
  //  PARALLÈLE : l'une après l'autre ajouterait deux allers-retours au
  //  temps d'affichage de la page.
  const parCompte = async (chemin: string): Promise<Map<number, string>> => {
    try {
      const page = await sujets(chemin);
      return page === null ? new Map() : sujetsParCompte(page);
    } catch {
      return new Map();
    }
  };
  //  L'AVATAR PORTÉ AUJOURD'HUI, lu dans la liste des membres (deux
  //  pages au plus, 50 comptes chacune) : celui de la base date de la
  //  validation. Une liste qui ne répond pas laisse celui de la base.
  const avatarsPortes = async (): Promise<Map<number, string>> => {
    const tous = new Map<number, string>();
    for (const debut of [0, 50]) {
      try {
        const page = await sujets(`/memberlist?mode=joined&order=ASC&start=${debut}`);
        if (page === null) break;
        const lus = avatarsDepuisLignes(lignesDeLaListe(page));
        for (const [n, a] of lus) if (!tous.has(n)) tous.set(n, a);
        if (lus.size < 50) break;
      } catch {
        break;
      }
    }
    return tous;
  };
  const [presentations, fichesDeLiens, portes] = await Promise.all([
    parCompte(SECTION_DES_PRESENTATIONS),
    parCompte(SECTION_DES_PRE_LIENS),
    avatarsPortes(),
  ]);
  const liste = avecLesAvatarsPortes(savoir.personnages, portes);
  savoir = { ...savoir, personnages: liste };

  let posees = 0;
  for (const grille of Array.from(doc.querySelectorAll("[data-wm-repertoire]"))) {
    grille.replaceChildren(
      ...liste.map((p) =>
        carteDuPersonnage(
          doc,
          p,
          presentations.get(p.forumUserId),
          fichesDeLiens.get(p.forumUserId),
          groupes ?? new Map(),
          images,
        )
      ),
    );
    posees += liste.length;
  }
  poserLeRepertoire(doc, { groupes, images });
  poserLesBottins(doc, savoir, groupes, images);
  return posees;
}
