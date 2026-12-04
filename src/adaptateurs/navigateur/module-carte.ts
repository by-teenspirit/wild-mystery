/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-carte.ts
//
//  COUVERT PAR : outils/carte.mjs — la carte, ses formes, ses comptages et ses deux fonds.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  La carte interactive des territoires de Rhode.
//
//  Demandée le 8 octobre : « une carte interactive avec toutes les
//  villes et toutes les zones. Je veux faire en sorte que ce soit
//  compréhensible facilement pour chaque personne. »
//
//  ── CE QU'ELLE MONTRE ───────────────────────────────────────────────
//
//  Vingt-six lieux : les huit villes, les dix-sept zones en trois
//  paliers, et le Mont Bataille. Au clic : le nom, le palier, les
//  niveaux recommandés, la description, le nombre de sujets, le nombre
//  de messages, et le dernier sujet avec l'avatar de son auteur.
//
//  ── LA GÉOGRAPHIE EST INVENTÉE, PAS LES DONNÉES ─────────────────────
//
//  « Pour le moment, tu inventes la carte, je t'en ferai une plus
//  tard. » Les contours viennent donc de `data/carte.json`, que j'ai
//  dessiné. Les NOMS, les identifiants de forum, les paliers et les
//  niveaux recommandés, eux, sont ceux du forum. Le jour où la vraie
//  carte arrive, c'est ce fichier de données qui change, pas ce
//  module.
//
//  ── D'OÙ VIENNENT LES COMPTAGES ─────────────────────────────────────
//
//  Deux sources, et c'est la partie à comprendre avant de toucher à
//  quoi que ce soit ici.
//
//  **Les villes sont DANS la page.** Elles sont des forums directs de
//  « Les Villes de Rhode » : leurs lignes sont sur l'index, avec leurs
//  compteurs, leur description et leur dernier message. On les lit,
//  zéro requête.
//
//  **Les zones n'y sont pas.** Ce sont des SOUS-forums de `f96`, `f97`
//  et `f98` : l'index n'en donne que le nom et le lien, dans la liste
//  de sous-forums de la ligne du palier. Pour avoir leurs chiffres il
//  faut les trois pages de palier — TROIS requêtes, pas dix-sept, et
//  c'est tout l'intérêt de passer par les parents.
//
//  Ces trois requêtes partent APRÈS le premier dessin et en parallèle.
//  La carte s'affiche tout de suite avec ce qu'elle a ; les chiffres
//  arrivent dedans. Une page de palier injoignable ne coûte que ses
//  chiffres : le lieu garde son nom, sa description et son lien.
//
//  ── LA COULEUR NE DIT JAMAIS RIEN TOUTE SEULE ───────────────────────
//
//  Un joueur sur douze ne distingue pas les trois paliers à la teinte.
//  Le palier est donc ÉCRIT partout où la couleur le dit : dans la
//  légende, sur chaque entrée de la liste, dans le panneau, et dans le
//  nom accessible de chaque forme. La couleur confirme, elle
//  n'informe pas seule.
// ════════════════════════════════════════════════════════════════════

import {
  CLASSE_DESCRIPTION,
  lireLeDernierMessage,
  morceauxDuDernierMessage,
} from "./module-categories.ts";
import {
  adresseDuForum,
  type Carte,
  carteDepuis,
  chiffresEnClair,
  cleDeFamille,
  type Comptage,
  conditionDEntree,
  deplacer,
  derniereReponse,
  difficulteDe,
  ecarterLesEtiquettes,
  familleDe,
  forumDeLAdresse,
  grouper,
  type Lieu,
  nombreDans,
  ordreDeDessin,
  type Vue,
  ZOOM_MAX,
  ZOOM_MIN,
} from "../../navigateur/carte.ts";

const SVG = "http://www.w3.org/2000/svg";

/** L'hôte que le module remplace. Posé dans le gabarit, ou par le
 *  module lui-même avant la première catégorie. */
export const ANCRE = "wm-carte";

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  nom: K,
  classe: string,
  texte?: string,
): HTMLElementTagNameMap[K] {
  const n = doc.createElement(nom);
  n.className = classe;
  if (texte !== undefined) n.textContent = texte;
  return n;
}

function svg(doc: Document, nom: string, attrs: Record<string, string>): SVGElement {
  const n = doc.createElementNS(SVG, nom) as SVGElement;
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}

// ── ce que la page sait déjà ────────────────────────────────────────

/** Relève les comptages de toutes les lignes de forum d'un document.
 *
 *  Marche sur l'index comme sur une page de palier : c'est le même
 *  gabarit `index_box`, donc le même balisage. C'est pour ça qu'on
 *  peut lire les zones dans la page de leur palier sans écrire un
 *  second analyseur.
 *
 *  ON LIT LE DOM, PAS DU TEXTE. `DOMParser` fait le travail, et une
 *  expression régulière sur du HTML est une faute qu'on paie plus
 *  tard. */
export function comptagesDe(doc: Document | DocumentFragment): Map<number, Comptage> {
  const sortie = new Map<number, Comptage>();
  for (const ligne of Array.from(doc.querySelectorAll("li.row"))) {
    const titre = ligne.querySelector<HTMLAnchorElement>("a.forumtitle");
    const id = titre === null ? null : forumDeLAdresse(titre.getAttribute("href") ?? "");
    if (id === null) continue;

    const lire = (sel: string): number | null => {
      const n = ligne.querySelector(sel);
      return n === null ? null : nombreDans(n.textContent ?? "");
    };
    const dernierLien = ligne.querySelector<HTMLAnchorElement>(
      "dd.lastpost a:not(.last-post-icon)",
    );
    const avatar = ligne.querySelector<HTMLImageElement>("dd.lastpost img");

    //  ── LE DERNIER MESSAGE SE LIT DANS LES DEUX FORMES ──────────────
    //
    //  Sur l'index, `module-categories.ts` est déjà passé : la date et
    //  l'auteur sont dans `.wm-dernier__date` et `.wm-dernier__qui`.
    //  Sur une page de palier, qu'on va chercher et qu'on analyse hors
    //  de la page, il n'est PAS passé : les deux sont encore des nœuds
    //  de texte nus entre deux `<br>`.
    //
    //  On essaie les classes, puis le découpage brut. Ne lire qu'une
    //  des deux formes voudrait dire faire tourner le module sur un
    //  document détaché — plus cher, et pour rien.
    const infos = ligne.querySelector("dd.lastpost .lastpost-infos");
    const net = (n: Element | null) => (n?.textContent ?? "").replace(/\s+/g, " ").trim();
    let quand = net(ligne.querySelector(".wm-dernier__date"));
    let qui = net(ligne.querySelector(".wm-dernier__qui"));
    if ((quand === "" || qui === "") && infos !== null) {
      const lu = lireLeDernierMessage(morceauxDuDernierMessage(infos));
      if (lu !== null) {
        quand = lu.quand;
        qui = lu.qui;
      }
    }

    //  ── LA DESCRIPTION ET LES SOUS-FORUMS ───────────────────────────
    //
    //  Le gabarit de ModernBB met la description en texte NU dans le
    //  même `<div>` que le titre et les liens de sous-forum. On prend
    //  donc le texte du conteneur et on en retire celui de ses
    //  enfants : ce qui reste est la description, et elle seule.
    const corps = ligne.querySelector("dd.dterm > div");
    let description = "";
    const sousForums: { titre: string; url: string }[] = [];
    if (corps !== null) {
      for (const a of Array.from(corps.querySelectorAll<HTMLAnchorElement>("a.gensmall"))) {
        const u = a.getAttribute("href") ?? "";
        const t = net(a);
        if (u !== "" && t !== "") sousForums.push({ titre: t, url: u });
      }
      //  ── ET DEPUIS LE 9 OCTOBRE ELLE A UNE BOÎTE ────────────────
      //
      //  `envelopperLesDescriptions` l'enferme dans un `<span>` pour
      //  qu'elle soit la seule à défiler. Conséquence immédiate : il
      //  n'y a plus de nœud de texte nu dans le conteneur, et la
      //  lecture ci-dessous rendait une chaîne VIDE. Le panneau de la
      //  carte retombait alors sur la description de
      //  `data/carte.json`, qui est de moi et pas d'elle.
      //
      //  C'est le harnais `outils/carte.mjs` qui l'a vu, à la ligne
      //  « LA DESCRIPTION EST CELLE DU FORUM » — écrite exprès pour
      //  ce défaut-là, quand on avait décidé que le forum fait foi.
      //
      //  On lit donc la boîte quand elle est là, et les nœuds nus
      //  sinon : le module de la carte ne doit pas dépendre de
      //  l'ordre dans lequel les deux tournent.
      const boite = corps.querySelector(`.${CLASSE_DESCRIPTION}`);
      if (boite !== null) {
        description = (boite.textContent ?? "").replace(/\s+/g, " ").trim();
      } else {
        const morceaux: string[] = [];
        for (const n of Array.from(corps.childNodes)) {
          if (n.nodeType === 3) morceaux.push(n.textContent ?? "");
        }
        description = morceaux.join(" ").replace(/\s+/g, " ").trim();
      }
    }

    sortie.set(id, {
      sujets: lire("dd.topics"),
      messages: lire("dd.posts"),
      ...(dernierLien === null ? {} : {
        dernier: {
          titre: net(dernierLien),
          url: dernierLien.getAttribute("href") ?? "",
        },
      }),
      ...(avatar === null ? {} : { avatar: avatar.getAttribute("src") ?? "" }),
      ...(qui === "" ? {} : { qui }),
      ...(quand === "" ? {} : { quand }),
      ...(description === "" ? {} : { description }),
      ...(sousForums.length === 0 ? {} : { sousForums }),
    });
  }
  return sortie;
}

/** Les trois pages de palier, lues en parallèle.
 *
 *  `credentials: "same-origin"` et pas `omit` : une zone peut être
 *  réservée à un groupe, et un visiteur déconnecté ne doit pas voir
 *  des chiffres qu'un membre connecté verrait différents. On demande
 *  la page AVEC la session, comme le navigateur le ferait.
 *
 *  Chaque page qui tombe ne coûte que ses chiffres. On ne retente
 *  pas : si `f97` répond mal, elle répondra mal au rechargement
 *  aussi, et une seconde requête ne fait que doubler l'attente. */
export async function comptagesDesPaliers(
  doc: Document,
  adresses: readonly string[],
): Promise<Map<number, Comptage>> {
  const tout = new Map<number, Comptage>();
  const pages = await Promise.all(
    adresses.map((u) =>
      fetch(u, { credentials: "same-origin" })
        .then((r) => (r.ok ? r.text() : null))
        .catch(() => null)
    ),
  );
  for (const html of pages) {
    if (html === null) continue;
    const lu = new DOMParser().parseFromString(html, "text/html");
    for (const [id, c] of comptagesDe(lu)) tout.set(id, c);
  }
  void doc;
  return tout;
}

// ── le dessin ───────────────────────────────────────────────────────

/** Ce que le module rend, pour que le harnais puisse le piloter. */
export type Pose = {
  readonly racine: HTMLElement;
  /** Montre un lieu : la forme s'allume, la liste suit, le panneau se
   *  remplit, et la vue vient dessus. */
  readonly choisir: (forumId: number) => void;
  /** Pose les comptages arrivés après coup. */
  readonly enrichir: (comptages: Map<number, Comptage>) => void;
};

function legende(doc: Document, carte: Carte): HTMLElement {
  //  LA LÉGENDE N'EST PAS DÉCORATIVE. C'est elle qui apprend le code
  //  couleur ; sans elle, les quatre teintes sont quatre teintes.
  const bloc = el(doc, "ul", "wm-carte__legende");
  const vues = new Map<string, Lieu>();
  for (const l of carte.lieux) if (!vues.has(cleDeFamille(l))) vues.set(cleDeFamille(l), l);
  for (const [cle, lieu] of vues) {
    const item = el(doc, "li", "wm-carte__legende-item");
    item.dataset.wmFamille = cle;
    item.appendChild(el(doc, "span", "wm-carte__pastille"));
    item.appendChild(el(doc, "span", "wm-carte__legende-mot", familleDe(lieu)));
    bloc.appendChild(item);
  }
  return bloc;
}

/** Pose l'hôte de la carte au bon endroit de l'index, s'il n'y est pas.
 *
 *  ── POURQUOI ON NE LE MET PAS DANS LE GABARIT ───────────────────────
 *
 *  `index_body` est partagé par l'index et par les pages de forum. Un
 *  conteneur écrit dedans apparaîtrait aussi sur les secondes, où la
 *  carte n'a rien à faire.
 *
 *  ── COMMENT ON TROUVE LA PLACE ──────────────────────────────────────
 *
 *  Pas par le titre — « Les Villes de Rhode » peut être renommé demain
 *  et le code tomberait en silence. On cherche le PREMIER bloc de
 *  catégorie qui contient un lien vers un forum de la carte, et on se
 *  pose juste avant. La règle suit les données : ajouter un lieu à
 *  `data/carte.json` suffit, et renommer une catégorie ne casse rien.
 *
 *  ── LES DEUX CATÉGORIES DISPARAISSENT, MAIS PAS DU HTML ─────────────
 *
 *  Demandé le 8 octobre : « les catégories en dessous ne doivent donc
 *  plus se voir en toute logique ». Elles portent exactement ce que la
 *  carte montre, en double.
 *
 *  ON LES CACHE EN JAVASCRIPT, PAS DANS LA FEUILLE. Une règle écrite
 *  dans la feuille les ferait disparaître même quand le module tombe —
 *  et on se retrouverait avec une page sans carte ET sans liste, c'est
 *  à dire sans territoires du tout. En posant la classe ici, la
 *  disparition est la CONSÉQUENCE de la carte posée : pas de carte,
 *  pas de classe, les lignes restent. */
export const CLASSE_REMPLACE = "wm-carte-remplacee";

export function ancrerLaCarte(doc: Document, carte: Carte): HTMLElement | null {
  const ids = new Set(carte.lieux.map((l) => l.forumId));
  const porte = (bloc: HTMLElement): boolean =>
    Array.from(bloc.querySelectorAll<HTMLAnchorElement>("a[href]")).some((a) => {
      const f = forumDeLAdresse(a.getAttribute("href") ?? "");
      return f !== null && ids.has(f);
    });

  const blocs = Array.from(doc.querySelectorAll<HTMLElement>(".forabg, .forumbg"))
    .filter(porte);
  //  Chaque bloc qui porte un lieu de la carte est maintenant redit par
  //  elle. Un bloc imbriqué dans un autre ne compte qu'une fois — la
  //  classe est idempotente.
  for (const bloc of blocs) bloc.classList.add(CLASSE_REMPLACE);

  const deja = doc.querySelector<HTMLElement>(`#${ANCRE}`);
  if (deja !== null) return deja;
  const premier = blocs[0];
  if (premier === undefined) return null;
  const hote = doc.createElement("div");
  hote.id = ANCRE;
  premier.parentElement?.insertBefore(hote, premier);
  return hote;
}

/** Pose la carte dans son hôte. Rend `null` si l'hôte ou la carte
 *  manquent — la page reste alors celle de ModernBB, entière. */
export type OptionsDeCarte = {
  /** Prévenu après chaque choix, le panneau déjà rempli. */
  readonly surChoix?: (forumId: number) => void;
  /** Ce qu'on écrit à droite de chaque entrée de la liste, à la place
   *  du nombre de sujets.
   *
   *  LES COMPTAGES SE LISENT SUR LES LIGNES DE L'INDEX, qui n'existent
   *  que là. Sur une page d'annexe la colonne restait à « — » sur les
   *  vingt-six entrées, ce qui ressemble à une panne et n'apprend
   *  rien. L'annexe de la carte y met le nombre d'espèces, qu'elle est
   *  seule à connaître. */
  readonly chiffreDe?: (forumId: number) => string | null;
  /** La phrase du panneau avant le premier clic. Celle de l'index
   *  promet « son dernier sujet », qu'une annexe ne sait pas lire. */
  readonly invite?: string;
  /** Pas de panneau de détail au clic : la colonne ne porte que la
   *  liste des lieux.
   *
   *  ── POURQUOI UNE OPTION, ET PAS UNE RÈGLE CSS ─────────────────────
   *
   *  « Au clic, tu n'affiches plus le gros bloc : celui-ci est
   *  inutile » (5 novembre). Il l'est sur l'annexe, et il ne l'est pas
   *  sur l'index : là, c'est lui qui porte les sous-forums, le nombre
   *  de sujets et le dernier message — tout ce qu'on vient chercher en
   *  cliquant une catégorie.
   *
   *  Le cacher en CSS l'aurait laissé se remplir à chaque clic : vingt
   *  nœuds construits, un relevé de comptages parcouru, pour un bloc
   *  que personne ne voit. Ici il n'est pas créé du tout, et les deux
   *  fonctions qui l'écrivent rendent la main tout de suite.
   *
   *  CE QUI PRENAIT SA PLACE EST ARRIVÉ ENSUITE : l'annexe montre sous
   *  la carte une carte de visite de la zone — son image, son nom, son
   *  compte d'espèces et sa description. Voir `module-faune.ts`. */
  readonly sansPanneau?: boolean;
  /** Les villes restent dessinées, mais ne sont ni cliquables ni
   *  listées.
   *
   *  « Ne rends pas les villes cliquables, on en a pas besoin. » Sur
   *  l'annexe, cliquer sert à voir la faune d'une zone ; une ville n'en
   *  a pas, et son clic ne pouvait répondre que « aucune faune sauvage
   *  ici ». Elles restent sur le dessin parce qu'elles situent les
   *  zones les unes par rapport aux autres. */
  readonly sansVilles?: boolean;
};

export function poserLaCarte(
  doc: Document,
  donnees: unknown,
  options: OptionsDeCarte = {},
): Pose | null {
  const carte = carteDepuis(donnees);
  if (carte === null) return null;
  const hote = ancrerLaCarte(doc, carte);
  if (hote === null) return null;
  return dessinerLaCarte(doc, hote, carte, options);
}

/**
 * La même carte, dans un hôte qu'on lui donne.
 *
 * **L'INDEX ET L'ANNEXE DOIVENT MONTRER LA MÊME CARTE**, et le seul
 * moyen d'en être sûr est que ce soit le même code. Ce qui les
 * distingue n'est pas le dessin, c'est l'ancrage : sur l'index la carte
 * va chercher les blocs de catégorie qu'elle remplace, et sur une page
 * HTML du portail il n'y en a aucun — `ancrerLaCarte` y rendrait `null`
 * et la page resterait vide.
 *
 * Les comptages, eux, ne suivent pas : ils se lisent sur les lignes de
 * l'index, qui n'existent pas non plus ici. Le panneau garde donc ses
 * tirets, et c'est à l'appelant de dire autre chose s'il a mieux.
 */
export function poserLaCarteDans(
  doc: Document,
  hote: HTMLElement,
  donnees: unknown,
  options: OptionsDeCarte = {},
): Pose | null {
  const carte = carteDepuis(donnees);
  if (carte === null) return null;
  return dessinerLaCarte(doc, hote, carte, options);
}

function dessinerLaCarte(
  doc: Document,
  hote: HTMLElement,
  carte: Carte,
  options: OptionsDeCarte,
): Pose {
  const racine = el(doc, "section", "wm-carte");
  //  ── IL N'Y A PLUS DE « CARTE EN LARGE » ─────────────────────────
  //
  //  Elle a vécu une journée. Le 4 novembre, « je trouve la carte
  //  petite » : on avait répondu en couchant la colonne sous le dessin,
  //  pour que le cadre prenne les 880 pixels entiers. Le 5, « garde-la
  //  à gauche et pas au centre comme avant, ne réduis pas sa taille,
  //  remets la liste des lieux à droite ».
  //
  //  Les deux demandes ne se contredisent pas, et c'est la leçon : la
  //  carte n'était pas petite parce que la colonne était à côté, elle
  //  était petite parce que la PAGE faisait 880. L'annexe est passée en
  //  pleine largeur depuis, et le panneau a disparu — le cadre a donc
  //  gagné trois cents pixels sans qu'on touche à la disposition, qui
  //  est redevenue celle de l'index. Une classe de moins à tenir.
  racine.setAttribute("aria-label", "La carte de Rhode");

  // ── le titre ─────────────────────────────────────────────────────
  //
  //  « il faut un titre à cette map ». Un `h2` : la carte remplace deux
  //  catégories, qui en portaient chacune un, et un bloc sans titre
  //  dans le plan du document est un bloc qu'un lecteur d'écran ne sait
  //  pas annoncer.
  const tete = el(doc, "header", "wm-carte__tete");
  tete.appendChild(el(doc, "p", "wm-carte__surtitre", "Les territoires"));
  tete.appendChild(el(doc, "h2", "wm-carte__titre", "La carte de Rhode"));
  tete.appendChild(
    el(
      doc,
      "p",
      "wm-carte__chapo",
      "Choisissez un lieu sur la carte pour le détail, ou entrez directement " +
        "depuis la liste.",
    ),
  );
  racine.appendChild(tete);

  const corps = el(doc, "div", "wm-carte__corps");

  // ── le cadre et son dessin ───────────────────────────────────────
  const cadre = el(doc, "div", "wm-carte__cadre");
  const dessin = svg(doc, "svg", {
    class: "wm-carte__dessin",
    viewBox: `0 0 ${carte.repere.largeur} ${carte.repere.hauteur}`,
    //  Le repère, lisible depuis le dehors : le harnais en a besoin
    //  pour vérifier les bornes sans les réciter.
    "data-wm-repere": `${carte.repere.largeur} ${carte.repere.hauteur}`,
    //  Le dessin est décoratif en lui-même : tout ce qu'il dit est
    //  repris en texte dans la liste à droite. Le groupe des formes,
    //  lui, est bien exposé — ce sont des boutons.
    role: "application",
    "aria-label": "Carte de Rhode. Les mêmes lieux sont listés à droite.",
  });
  //  ── LA MER, AVANT TOUT LE RESTE ───────────────────────────────────
  //
  //  Elle est DANS le SVG, pas en image de fond sur le cadre : elle se
  //  déplace et se zoome avec la carte, elle est calée sur la côte par
  //  construction, et elle prend ses couleurs des jetons — donc elle a
  //  un thème sombre. Voir `Mer` dans `carte.ts`.
  //
  //  L'ORDRE EST CELUI D'UN EMPILEMENT, PAS D'UNE LISTE. Les bandes
  //  sont emboîtées : la plus lointaine contient toutes les autres. On
  //  les peint donc de la plus lointaine à la plus proche, chacune
  //  recouvrant le centre de la précédente. Peintes dans l'autre sens,
  //  on ne verrait que la plus lointaine.
  if (carte.mer !== undefined) {
    const mer = svg(doc, "g", { class: "wm-carte__mer", "aria-hidden": "true" });
    //  Le fond couvre tout le repère : au zoom maximum la vue reste
    //  dedans (`borner` s'en assure), donc il n'y a jamais de trou.
    mer.appendChild(
      svg(doc, "rect", {
        class: "wm-carte__mer-fond",
        x: "0",
        y: "0",
        width: String(carte.repere.largeur),
        height: String(carte.repere.hauteur),
      }),
    );
    //  ── LE DÉGRADÉ EST CALCULÉ ICI, PAS ÉNUMÉRÉ DANS LA FEUILLE ───
    //
    //  Neuf bandes, donc neuf teintes. Les écrire une par une dans la
    //  feuille voudrait dire la rouvrir à chaque fois qu'on change le
    //  nombre de paliers — et se tromper d'un cran sans que rien ne
    //  crie. On pose le TAUX DE MÉLANGE sur chaque bande, la feuille
    //  n'a plus qu'une règle, et le nombre de paliers vit dans
    //  `outils/carte-mer.py`, là où il est décidé.
    const bandes = [...carte.mer.bandes].reverse();
    const PROFOND = 58;
    const SURFACE = 17;
    for (const [i, d] of bandes.entries()) {
      const t = bandes.length === 1 ? 0 : i / (bandes.length - 1);
      const noeud = svg(doc, "path", { class: "wm-carte__mer-bande", d });
      noeud.setAttribute(
        "style",
        `--wm-mer-melange: ${Math.round(PROFOND + (SURFACE - PROFOND) * t)}%`,
      );
      mer.appendChild(noeud);
    }
    for (const ride of carte.mer.rides) {
      mer.appendChild(
        svg(doc, "circle", {
          class: "wm-carte__ride",
          cx: String(ride.x),
          cy: String(ride.y),
          r: String(ride.r),
        }),
      );
      mer.appendChild(
        svg(doc, "circle", {
          class: "wm-carte__ride wm-carte__ride--dedans",
          cx: String(ride.x),
          cy: String(ride.y),
          r: String(Math.round(ride.r * 0.55 * 10) / 10),
        }),
      );
    }
    dessin.appendChild(mer);
  }

  //  LA TERRE, PUIS LES ÎLES. Même classe, donc même teinte et même
  //  trait de côte : une île est du continent détaché, pas autre
  //  chose. Sans elles, l'Île Ténèbra serait une épingle posée sur
  //  l'eau.
  for (const d of [carte.terre, ...carte.iles]) {
    if (d !== "") dessin.appendChild(svg(doc, "path", { class: "wm-carte__terre", d }));
  }
  //  ── LA CARTE PEINTE, PAR-DESSUS LE DESSIN ─────────────────────
  //
  //  Elle est DANS le SVG, pas en fond du cadre : elle se déplace et
  //  se zoome avec la carte, et elle est calée au repère près. Posée
  //  en fond CSS, elle aurait dérivé du dessin à chaque largeur
  //  d'écran — le SVG s'échelonne en `meet`, un fond en `cover`.
  //
  //  LE VECTORIEL RESTE DESSOUS. L'image se pose au-dessus de la mer
  //  et de la terre, pas à leur place : le jour où l'adresse tombe,
  //  on retrouve la carte dessinée au lieu d'un trou.
  if (carte.fond !== "") {
    const image = svg(doc, "image", {
      class: "wm-carte__peinte",
      href: carte.fond,
      x: "0",
      y: "0",
      width: String(carte.repere.largeur),
      height: String(carte.repere.hauteur),
      preserveAspectRatio: "none",
    });
    //  `xlink:href` en plus de `href` : Safari a longtemps ignoré le
    //  second dans un SVG en ligne, et un fond qui manque sur un
    //  navigateur entier se remarque.
    image.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", carte.fond);
    //  ── SI LA PEINTURE NE VIENT PAS, LE DESSIN REVIENT ───────────
    //
    //  Sous `--peinte`, la feuille cache la mer vectorielle et vide
    //  les territoires : la peinture porte son propre océan, et deux
    //  fonds l'un sur l'autre ne se fondent pas — c'est le défaut du
    //  9 octobre.
    //
    //  Mais une image qui ne charge pas laisserait alors un cadre
    //  bleu uni. On retire donc la classe, et toute la carte dessinée
    //  repasse devant : mer, bandes, rides, terre et aplats de
    //  palier. C'est exactement la version d'avant la peinture, et
    //  elle marche.
    image.addEventListener("error", () => {
      racine.classList.remove("wm-carte--peinte");
      image.remove();
    });
    dessin.appendChild(image);
    racine.classList.add("wm-carte--peinte");
  }

  const formes = new Map<number, SVGElement>();
  const entrees = new Map<number, HTMLElement>();

  //  LES TERRITOIRES D'ABORD, LES ÉPINGLES ENSUITE. Dans un SVG, c'est
  //  l'ordre du document qui fait l'empilement, et `ordreDeDessin` est
  //  la seule chose qui empêche une tache de recouvrir le nom d'un
  //  point — c'est arrivé à « Mont Bataille », voir la fonction.
  //  CE QU'ON PEUT CHOISIR. Avec `sansVilles`, une ville est dessinée
  //  mais inerte : ni tabulation, ni rôle de bouton, ni clic. Un
  //  élément qui s'annonce « bouton » et ne fait rien est pire qu'un
  //  élément muet.
  const choisissable = (lieu: Lieu): boolean =>
    options.sansVilles !== true || lieu.type !== "ville";

  for (const lieu of ordreDeDessin(carte.lieux)) {
    const vif = choisissable(lieu);
    const g = svg(doc, "g", {
      class: "wm-carte__lieu",
      "data-wm-forum": String(lieu.forumId),
      "data-wm-famille": cleDeFamille(lieu),
      ...(vif ? { tabindex: "0", role: "button" } : { "data-wm-inerte": "1" }),
      //  LE PALIER EST DANS LE NOM ACCESSIBLE, pas seulement dans la
      //  couleur. « Canyon Lekro, palier 2 » se lit ; une tache ocre,
      //  non.
      "aria-label": `${lieu.nom}, ${familleDe(lieu).toLowerCase()}`,
    });
    if (lieu.forme !== undefined) {
      g.appendChild(svg(doc, "path", { class: "wm-carte__forme", d: lieu.forme }));
    } else {
      g.appendChild(
        svg(doc, "circle", {
          class: "wm-carte__epingle",
          cx: String(lieu.ancre.x),
          cy: String(lieu.ancre.y),
          r: "9",
        }),
      );
    }
    //  LE NOM N'EST PAS FORCÉMENT SUR LE LIEU. Vingt-six étiquettes
    //  sur 1000 × 640 se chevauchent ; `data/carte.json` porte une
    //  position écartée pour chacune, calculée une fois. Sans elle,
    //  on retombe sur l'ancre.
    const ou = lieu.etiquette ?? lieu.ancre;
    const mot = svg(doc, "text", {
      class: "wm-carte__nom",
      x: String(ou.x),
      y: String(ou.y + (lieu.forme === undefined ? 26 : 4)),
      "text-anchor": "middle",
    });
    mot.textContent = lieu.nom;
    g.appendChild(mot);
    dessin.appendChild(g);
    formes.set(lieu.forumId, g);
  }
  cadre.appendChild(dessin);

  // ── la colonne de droite, sur toute la hauteur ───────────────────
  //
  //  « le panneau de droite doit prendre toute la hauteur ». Le panneau
  //  ne flotte plus SUR la carte : il tient le haut d'une colonne qui
  //  monte du bord haut au bord bas du cadre, et la liste occupe ce qui
  //  reste en défilant.
  const colonne = el(doc, "div", "wm-carte__colonne");

  //  `null` SUR L'ANNEXE, et il n'est alors pas construit du tout :
  //  voir `sansPanneau`. Les deux fonctions qui l'écrivent rendent la
  //  main sur ce `null`, plus bas.
  const panneau = options.sansPanneau === true ? null : el(doc, "div", "wm-carte__panneau");
  if (panneau !== null) {
    //  `polite` et pas `assertive` : le panneau se remplit au clic, donc
    //  l'utilisateur sait déjà qu'il vient de se passer quelque chose.
    panneau.setAttribute("aria-live", "polite");
    colonne.appendChild(panneau);
  }

  // ── la liste : groupée, et chaque entrée entre dans le forum ─────
  const bloc = el(doc, "div", "wm-carte__liste-cadre");
  bloc.appendChild(legende(doc, { ...carte, lieux: carte.lieux.filter(choisissable) }));
  const chiffresDesEntrees = new Map<number, HTMLElement>();
  const derniersDesEntrees = new Map<number, HTMLElement>();

  //  LA LISTE NE REPREND QUE CE QU'ON PEUT CHOISIR. Avec `sansVilles`,
  //  les huit villes restent sur le dessin et sortent de la liste :
  //  « une liste des zones, en fonction des paliers et le nombre
  //  d'espèce » — une ville n'est pas une zone et n'a pas d'espèce.
  for (const groupe of grouper(carte.lieux.filter(choisissable))) {
    const section = el(doc, "section", "wm-carte__groupe");
    section.dataset.wmFamille = groupe.cle;
    const titre = el(doc, "h3", "wm-carte__groupe-titre");
    titre.appendChild(el(doc, "span", "wm-carte__puce"));
    titre.appendChild(el(doc, "span", "wm-carte__groupe-mot", groupe.titre));
    titre.appendChild(
      el(doc, "span", "wm-carte__groupe-compte", String(groupe.lieux.length)),
    );
    section.appendChild(titre);

    const liste = el(doc, "ul", "wm-carte__liste");
    for (const lieu of groupe.lieux) {
      const item = el(doc, "li", "wm-carte__item");
      //  UN LIEN, PAS UN BOUTON. « Cliquer sur la catégorie à droite
      //  nous fait rentrer dans la catégorie » : c'est une navigation,
      //  donc un `a[href]` — qui s'ouvre dans un onglet au clic du
      //  milieu, se copie, et s'annonce comme un lien. Le panneau, lui,
      //  se remplit depuis la carte et au survol d'une entrée.
      const entree = doc.createElement("a");
      entree.className = "wm-carte__entree";
      entree.href = adresseDuForum(lieu.forumId);
      entree.dataset.wmForum = String(lieu.forumId);
      entree.dataset.wmFamille = cleDeFamille(lieu);

      //  ── L'IMAGE DE FOND ────────────────────────────────────────
      //
      //  « Peut-être afficher la liste des territoires, avec une image
      //  de fond » — 4 décembre. Les images existent depuis le
      //  8 octobre dans `data/carte.json` ; seul le panneau les
      //  montrait, c'est-à-dire après un clic.
      //
      //  UN NŒUD À PART, ET PAS UN `background-image` SUR L'ENTRÉE :
      //  le texte doit rester lisible par-dessus, donc l'image a son
      //  voile, et un voile se pose sur un élément qu'on peut
      //  empiler. Huit des vingt-six lieux n'ont pas d'image — les
      //  villes — et leur entrée se dessine simplement sans.
      if (lieu.image !== undefined && lieu.image !== "") {
        const fond = el(doc, "span", "wm-carte__entree-fond");
        fond.style.backgroundImage = `url("${lieu.image}")`;
        fond.setAttribute("aria-hidden", "true");
        entree.appendChild(fond);
      }

      const corps = el(doc, "span", "wm-carte__entree-corps");
      const nom = el(doc, "span", "wm-carte__entree-nom", lieu.nom);
      corps.appendChild(nom);
      //  ── LA DERNIÈRE RÉPONSE, SOUS LE NOM ───────────────────────
      //
      //  C'est la demande elle-même : « on a l'habitude de voir les
      //  dernières catégories où y'a eu une réponse ». Vide au
      //  premier rendu — le relevé de l'index arrive après — et
      //  rempli par `enrichir`.
      const dernier = el(doc, "span", "wm-carte__entree-dernier");
      corps.appendChild(dernier);
      const chiffres = el(
        doc,
        "span",
        "wm-carte__entree-chiffres",
        options.chiffreDe?.(lieu.forumId) ?? "—",
      );
      corps.appendChild(chiffres);
      entree.appendChild(corps);
      const fleche = el(doc, "span", "wm-carte__entree-fleche", "→");
      fleche.setAttribute("aria-hidden", "true");
      entree.appendChild(fleche);
      //  Le palier est déjà dans le titre du groupe juste au-dessus ;
      //  ici il repart dans le nom accessible, parce qu'une entrée
      //  atteinte à la tabulation s'annonce seule.
      //  CE QUE FAIT LE PROCHAIN CLIC, ÉCRIT. À la souris, la flèche
      //  qui apparaît sur l'entrée choisie dit « maintenant j'entre » ;
      //  au clavier, rien ne le dirait. `choisir` réécrit cette
      //  étiquette.
      entree.setAttribute(
        "aria-label",
        `${lieu.nom}, ${familleDe(lieu).toLowerCase()} — voir le détail`,
      );
      item.appendChild(entree);
      liste.appendChild(item);
      entrees.set(lieu.forumId, entree);
      chiffresDesEntrees.set(lieu.forumId, chiffres);
      derniersDesEntrees.set(lieu.forumId, dernier);
    }
    section.appendChild(liste);
    bloc.appendChild(section);
  }
  colonne.appendChild(bloc);

  corps.appendChild(cadre);
  corps.appendChild(colonne);
  racine.appendChild(corps);
  hote.replaceChildren(racine);

  // ── l'état ───────────────────────────────────────────────────────
  const comptages = new Map<number, Comptage>();
  let vue: Vue = { x: 0, y: 0, largeur: carte.repere.largeur, hauteur: carte.repere.hauteur };
  let choisi: number | null = null;

  const poserLaVue = (): void => {
    dessin.setAttribute("viewBox", `${vue.x} ${vue.y} ${vue.largeur} ${vue.hauteur}`);
  };

  const parId = new Map(carte.lieux.map((l) => [l.forumId, l]));

  //  ZÉRO N'EST PAS « JE NE SAIS PAS ». Un forum vide dit « 0 sujets »,
  //  un relevé qui n'est pas arrivé dit qu'il n'est pas arrivé. Les
  //  confondre ferait croire le forum vide pendant une panne réseau.
  const dit = (n: number | null, un: string, plusieurs: string): string =>
    n === null ? `— ${plusieurs}` : `${n} ${n === 1 ? un : plusieurs}`;

  /** Ce que le panneau montre avant le premier clic. Il occupe toute la
   *  hauteur de la colonne : le laisser vide ferait un trou, et un trou
   *  ne dit pas quoi faire. */
  const inviterLePanneau = (): void => {
    if (panneau === null) return;
    panneau.replaceChildren();
    panneau.classList.add("wm-carte__panneau--vide");
    panneau.appendChild(
      el(
        doc,
        "p",
        "wm-carte__invite",
        options.invite ??
          "Cliquez un lieu sur la carte : son palier, ses niveaux, sa description " +
            "et son dernier sujet s'affichent ici.",
      ),
    );
  };

  const remplirLePanneau = (lieu: Lieu): void => {
    //  RIEN À REMPLIR, ET RIEN À CALCULER NON PLUS. L'ancien bloc se
    //  construisait puis se cachait en CSS : vingt nœuds et un relevé
    //  de comptages par clic, pour personne.
    if (panneau === null) return;
    const c = comptages.get(lieu.forumId);
    panneau.replaceChildren();
    panneau.classList.remove("wm-carte__panneau--vide");
    panneau.dataset.wmFamille = cleDeFamille(lieu);

    //  ── L'IMAGE D'EN-TÊTE ─────────────────────────────────────────
    //
    //  « on doit avoir une image ou un fond (en se basant sur le
    //  figma) pour chaque catégorie ». Aucun lieu n'a la sienne pour
    //  l'instant : la variable reste vide et la feuille retombe sur
    //  `--wm-bandeau-categorie`, le bandeau des en-têtes de catégorie.
    //  Le jour où les images arrivent, c'est `data/carte.json` qui
    //  change, pas ce module.
    const banniere = el(doc, "div", "wm-carte__banniere");
    if (lieu.image !== undefined && lieu.image !== "") {
      banniere.style.setProperty("--wm-carte-image", `url("${lieu.image}")`);
    }
    banniere.appendChild(el(doc, "p", "wm-carte__panneau-famille", familleDe(lieu)));
    //  ── LA DIFFICULTÉ, EN TOUTES LETTRES ──────────────────────────
    //
    //  « Une indication du niveau de difficulté dans le panneau
    //  latéral ? » La carte dit le palier par sa couleur ; le panneau
    //  le dit par un mot. Un joueur sur douze ne distingue pas le vert
    //  du rouge, et une pastille ne se lit pas à voix haute.
    //
    //  `data-wm-famille` est déjà sur le panneau : la pastille y prend
    //  la couleur du palier sans qu'on l'écrive ici.
    const mot = difficulteDe(lieu);
    if (mot !== "") {
      const d = el(doc, "p", "wm-carte__difficulte");
      const point = el(doc, "span", "wm-carte__difficulte-puce");
      point.setAttribute("aria-hidden", "true");
      d.appendChild(point);
      d.appendChild(el(doc, "span", "wm-carte__difficulte-mot", mot));
      banniere.appendChild(d);
    }
    if (lieu.niveau !== "") {
      banniere.appendChild(el(doc, "p", "wm-carte__panneau-niveau", lieu.niveau));
    }
    //  ── CE QU'IL FAUT POUR ENTRER ─────────────────────────────────
    //
    //  « Mont Bataille : il faut valider le palier 3 pour y accéder.
    //  Mais ça ne change rien. » — 3 décembre. Ça ne changeait rien
    //  parce qu'aucun écran ne l'écrivait : la couleur disait le
    //  palier, personne ne disait que c'était une CONDITION.
    const condition = conditionDEntree(lieu);
    if (condition !== "") {
      banniere.appendChild(el(doc, "p", "wm-carte__condition", condition));
    }
    panneau.appendChild(banniere);

    //  ── LE NOM, QUI EST LA PORTE ──────────────────────────────────
    //
    //  « il faut une flèche dans l'infobulle pour indiquer pour entrer
    //  dans la catégorie ». La flèche est décorative : c'est le nom qui
    //  porte le lien, et le nom est déjà le nom du forum.
    const titre = el(doc, "h3", "wm-carte__panneau-nom");
    const lien = doc.createElement("a");
    lien.className = "wm-carte__panneau-lien";
    lien.href = adresseDuForum(lieu.forumId);
    lien.appendChild(el(doc, "span", "wm-carte__panneau-mot", lieu.nom));
    const fleche = el(doc, "span", "wm-carte__fleche", "→");
    fleche.setAttribute("aria-hidden", "true");
    lien.appendChild(fleche);
    titre.appendChild(lien);
    panneau.appendChild(titre);

    //  ── LA DESCRIPTION ────────────────────────────────────────────
    //
    //  « La description doit s'appuyer sur celle qui est indiquée et
    //  qu'on a écrit dans les catégories » : celle du FORUM d'abord,
    //  relevée sur la ligne ; celle de `data/carte.json` seulement en
    //  dernier recours, parce qu'elle est de moi.
    const texte = c?.description !== undefined && c.description !== ""
      ? c.description
      : lieu.description;
    if (texte !== "") {
      panneau.appendChild(el(doc, "p", "wm-carte__panneau-texte", texte));
    }

    //  ── LES SOUS-FORUMS ───────────────────────────────────────────
    //
    //  « on doit voir les sous-forums ». Une zone de palier en a
    //  rarement ; une ville en a souvent trois ou quatre, et ce sont
    //  eux qu'on cherche quand on clique.
    if (c?.sousForums !== undefined && c.sousForums.length > 0) {
      const liste = el(doc, "ul", "wm-carte__sous-forums");
      liste.setAttribute("aria-label", `Les sous-forums de ${lieu.nom}`);
      for (const sf of c.sousForums) {
        const item = el(doc, "li", "wm-carte__sous-forum");
        const a = doc.createElement("a");
        a.href = sf.url;
        a.textContent = sf.titre;
        item.appendChild(a);
        liste.appendChild(item);
      }
      panneau.appendChild(liste);
    }

    const chiffres = el(doc, "p", "wm-carte__chiffres");
    chiffres.appendChild(
      el(doc, "span", "wm-carte__chiffre", dit(c?.sujets ?? null, "sujet", "sujets")),
    );
    chiffres.appendChild(
      el(doc, "span", "wm-carte__chiffre", dit(c?.messages ?? null, "message", "messages")),
    );
    panneau.appendChild(chiffres);

    //  ── LE DERNIER MESSAGE ────────────────────────────────────────
    //
    //  « on doit pouvoir cliquer sur le dernier message posté », « une
    //  flèche pour voir le dernier post », « ainsi que la date du
    //  post ». Le bloc entier est le lien : une cible de 68 px de haut
    //  se clique, un titre de 11 px sur une ligne, moins bien.
    if (c?.dernier !== undefined && c.dernier.titre !== "") {
      const a = doc.createElement("a");
      a.className = "wm-carte__dernier";
      a.href = c.dernier.url;
      if (c.avatar !== undefined && c.avatar !== "") {
        const img = doc.createElement("img");
        img.className = "wm-carte__dernier-avatar";
        img.src = c.avatar;
        img.alt = "";
        img.loading = "lazy";
        a.appendChild(img);
      }
      const bloc = el(doc, "span", "wm-carte__dernier-corps");
      bloc.appendChild(el(doc, "span", "wm-carte__dernier-sur", "Dernier message"));
      bloc.appendChild(el(doc, "span", "wm-carte__dernier-titre", c.dernier.titre));
      const bas = el(doc, "span", "wm-carte__dernier-bas");
      if (c.quand !== undefined && c.quand !== "") {
        bas.appendChild(el(doc, "span", "wm-carte__dernier-date", c.quand));
      }
      if (c.qui !== undefined && c.qui !== "") {
        bas.appendChild(el(doc, "span", "wm-carte__dernier-qui", c.qui));
      }
      bloc.appendChild(bas);
      a.appendChild(bloc);
      const f = el(doc, "span", "wm-carte__fleche", "→");
      f.setAttribute("aria-hidden", "true");
      a.appendChild(f);
      panneau.appendChild(a);
    }
  };

  const choisir = (forumId: number): void => {
    const lieu = parId.get(forumId);
    if (lieu === undefined) return;
    choisi = forumId;
    for (const [id, g] of formes) g.classList.toggle("wm-carte__lieu--choisi", id === forumId);
    for (const [id, b] of entrees) {
      const sienne = id === forumId;
      b.classList.toggle("wm-carte__entree--choisie", sienne);
      const l = parId.get(id);
      if (l !== undefined) {
        b.setAttribute(
          "aria-label",
          `${l.nom}, ${familleDe(l).toLowerCase()} — ${
            sienne ? "entrer dans le forum" : "voir le détail"
          }`,
        );
      }
    }
    remplirLePanneau(lieu);
    //  L'APPELANT EST PRÉVENU EN DERNIER, et jamais avant que le
    //  panneau soit à jour : l'annexe s'en sert pour aller chercher la
    //  faune de la zone, et une erreur de réseau ne doit pas laisser la
    //  carte à moitié allumée.
    options.surChoix?.(forumId);
  };

  //  LE CLAVIER OUVRE LA FORME. Le clic à la souris, lui, ne passe
  //  PAS par ici : voir le pointeur capturé, plus bas.
  for (const [id, g] of formes) {
    g.addEventListener("keydown", (e) => {
      const k = (e as KeyboardEvent).key;
      if (k === "Enter" || k === " ") {
        e.preventDefault();
        choisir(id);
      }
    });
  }

  //  ── DEUX CLICS : LE PREMIER MONTRE, LE SECOND EMMÈNE ──────────────
  //
  //  Relevé par Callista le 8 octobre : « quand je survole les noms, ça
  //  saute et c'est trop rapide, je préfère que ce soit au clic », et
  //  « pour entrer dans la catégorie, il faut un 2e clic ».
  //
  //  LE SURVOL ÉTAIT UNE MAUVAISE IDÉE, et pour une raison qu'on ne
  //  voit qu'à l'usage : en descendant la liste de la souris, on
  //  traverse huit entrées avant d'arriver à la sienne, et le panneau
  //  se redessine huit fois. Ce qui était censé aider donne un bloc
  //  qui clignote.
  //
  //  L'entrée reste un LIEN — elle s'ouvre dans un onglet au clic du
  //  milieu, se copie, et marche sans JavaScript. On intercepte
  //  seulement le premier clic : il choisit. Le second, sur une entrée
  //  déjà choisie, laisse le lien partir.
  for (const [id, b] of entrees) {
    b.addEventListener("click", (e) => {
      //  Clic du milieu, Ctrl, Cmd, Maj : la personne demande un
      //  onglet, pas une sélection. On ne touche à rien.
      const ev = e as MouseEvent;
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button !== 0) return;
      if (choisi === id) return;
      e.preventDefault();
      choisir(id);
    });
  }

  // ── se déplacer à la souris, comme sur une vraie carte ───────────
  //
  //  LE POINTEUR EST CAPTURÉ. Sans `setPointerCapture`, la carte
  //  s'arrête de suivre dès que le curseur sort du cadre — et on sort
  //  du cadre tout le temps, puisqu'on traîne vers les bords. Le
  //  pointeur capturé continue d'envoyer ses événements au nœud qui
  //  l'a pris, où qu'il aille.
  //  ── POURQUOI LE CLIC SUR UNE FORME NE MARCHAIT PAS ───────────────
  //
  //  « Quand je clique sur la map, ça n'affiche pas la zone à droite. »
  //
  //  `setPointerCapture` REDIRIGE TOUS LES ÉVÉNEMENTS SUIVANTS vers le
  //  nœud qui a capturé — le `click` compris. Le cadre capturait au
  //  `pointerdown`, donc le `click` arrivait sur le cadre et jamais sur
  //  la tache qu'on venait de viser. Les écouteurs posés sur les formes
  //  ne se déclenchaient tout simplement pas.
  //
  //  ET LE HARNAIS NE LE VOYAIT PAS, parce qu'il envoyait un
  //  `MouseEvent` synthétique directement sur la forme : un événement
  //  fabriqué ne passe pas par la capture. Il testait le code, pas le
  //  geste. Il clique maintenant pour de vrai.
  //
  //  On retient donc la forme visée au `pointerdown`, et on décide au
  //  `pointerup` : si le pointeur n'a pas bougé de plus de quatre
  //  pixels, c'était un clic ; au-delà, c'était un glissement, et on ne
  //  choisit rien — sinon traîner la carte changerait de zone à
  //  l'arrivée.
  const SEUIL_CLIC = 4;
  let attrape: { x: number; y: number } | null = null;
  let vise: number | null = null;
  let depart: { x: number; y: number } | null = null;
  cadre.addEventListener("pointerdown", (e) => {
    const ev = e as PointerEvent;
    if (ev.button !== 0) return;
    //  ── ON NE S'EMPARE PAS DU POINTEUR SUR UN BOUTON ────────────
    //
    //  « Le + − en bas à gauche ne fonctionne pas », 9 octobre, et
    //  c'était vrai : `setPointerCapture` sur le cadre redirige TOUS
    //  les événements de pointeur qui suivent vers le cadre. Le
    //  bouton ne recevait donc jamais son `pointerup`, donc jamais
    //  son `click`, et il ne se passait rien.
    //
    //  MON HARNAIS NE POUVAIT PAS LE VOIR : il cliquait le bouton en
    //  JavaScript, ce qui saute tout le trajet du pointeur. C'est un
    //  test qui contourne le code, et il a laissé passer une panne
    //  complète. Il clique à la souris maintenant.
    if ((ev.target as Element | null)?.closest?.(".wm-carte__zoom") !== null) return;
    attrape = { x: ev.clientX, y: ev.clientY };
    depart = { x: ev.clientX, y: ev.clientY };
    vise = null;
    const cible = ev.target as Element | null;
    const forme = cible?.closest?.(".wm-carte__lieu") ?? null;
    //  UNE FORME INERTE NE SE VISE PAS. Sans ce test, la ville restait
    //  cliquable à la souris malgré son absence de rôle : le clic est
    //  décidé ici, sur l'attribut, pas sur un écouteur posé par forme.
    if (forme?.getAttribute("data-wm-inerte") === "1") return;
    const f = forme?.getAttribute("data-wm-forum");
    if (f !== null && f !== undefined) vise = Number(f);
    cadre.setPointerCapture(ev.pointerId);
    cadre.classList.add("wm-carte__cadre--attrape");
  });
  const relacher = (e: Event): void => {
    const ev = e as PointerEvent;
    if (
      vise !== null && depart !== null && ev.type === "pointerup" &&
      Math.abs(ev.clientX - depart.x) <= SEUIL_CLIC &&
      Math.abs(ev.clientY - depart.y) <= SEUIL_CLIC
    ) {
      choisir(vise);
    }
    attrape = null;
    vise = null;
    depart = null;
    cadre.classList.remove("wm-carte__cadre--attrape");
    if (cadre.hasPointerCapture?.(ev.pointerId)) cadre.releasePointerCapture(ev.pointerId);
  };
  cadre.addEventListener("pointerup", relacher);
  cadre.addEventListener("pointercancel", relacher);
  cadre.addEventListener("pointermove", (e) => {
    if (attrape === null) return;
    const ev = e as PointerEvent;
    const boite = cadre.getBoundingClientRect();
    if (boite.width === 0 || boite.height === 0) return;
    //  DES PIXELS D'ÉCRAN VERS DES UNITÉS DE CARTE. C'est le seul
    //  endroit où la conversion a lieu, et c'est pour ça que
    //  `deplacer` ne connaît que la carte.
    const dx = (ev.clientX - attrape.x) * (vue.largeur / boite.width);
    const dy = (ev.clientY - attrape.y) * (vue.hauteur / boite.height);
    attrape = { x: ev.clientX, y: ev.clientY };
    vue = deplacer(vue, dx, dy, carte.repere);
    poserLaVue();
  });

  const barre = el(doc, "div", "wm-carte__zoom");
  const zoomer = (vers: number): void => {
    const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, carte.repere.largeur / vue.largeur * vers));
    const cx = vue.x + vue.largeur / 2;
    const cy = vue.y + vue.hauteur / 2;
    const largeur = carte.repere.largeur / z;
    const hauteur = carte.repere.hauteur / z;
    vue = deplacer(
      { x: cx - largeur / 2, y: cy - hauteur / 2, largeur, hauteur },
      0,
      0,
      carte.repere,
    );
    poserLaVue();
  };
  for (
    const [signe, mot, vers] of [["+", "Zoomer", 1.4], ["−", "Dézoomer", 1 / 1.4]] as const
  ) {
    const b = el(doc, "button", "wm-carte__zoom-bouton", signe);
    b.type = "button";
    b.setAttribute("aria-label", mot);
    b.addEventListener("click", () => zoomer(vers));
    barre.appendChild(b);
  }
  cadre.appendChild(barre);

  //  ── PAS DE ZOOM À LA MOLETTE ──────────────────────────────────
  //
  //  Essayé le 9 octobre, retiré le jour même : « enlève le zoom à la
  //  souris sur la carte, c'est infernal. »
  //
  //  Je l'avais écarté au départ en disant qu'une carte qui avale le
  //  défilement enferme le lecteur, puis je me suis convaincu qu'en
  //  rendant la main au bout de la course ça passerait. Non : avant
  //  d'arriver au bout, chaque coup de molette sur la carte zoome au
  //  lieu de descendre la page, et on ne veut presque jamais ça. Les
  //  deux boutons suffisent, et ils s'atteignent au clavier.

  //  ── LES ÉTIQUETTES QUI SE MARCHAIENT DESSUS ───────────────────
  //
  //  « Le titre "Samaragd" et "Fleuve Paisible" se chevauchent. »
  //
  //  ON MESURE, ON NE DEVINE PAS. `getBBox` rend la boîte réelle du
  //  texte en unités de carte — police, graisse et contour compris.
  //  C'est la seule façon d'attraper un chevauchement qui dépend d'une
  //  police qu'on ne contrôle pas entièrement ; une cote écrite à la
  //  main dans `data/carte.json` serait juste aujourd'hui et fausse au
  //  prochain nom un peu long.
  //
  //  Il faut que le SVG soit DANS le document — `getBBox` rend zéro
  //  sur un nœud détaché. C'est le cas ici : `hote.replaceChildren`
  //  est passé bien avant.
  //
  //  La règle, elle, est dans `carte.ts` et se teste sans navigateur.
  const ecarterLesNoms = (): void => {
    const noms = Array.from(dessin.querySelectorAll<SVGTextElement>(".wm-carte__nom"));
    const boites = [];
    for (let i = 0; i < noms.length; i += 1) {
      let b;
      try {
        b = noms[i].getBBox();
      } catch {
        //  Un SVG caché n'a pas de boîte. On ne décale rien plutôt
        //  que de décaler au hasard.
        return;
      }
      if (b.width === 0) return;
      boites.push({ cle: i, x: b.x, y: b.y, largeur: b.width, hauteur: b.height });
    }
    for (const [i, dy] of ecarterLesEtiquettes(boites)) {
      const n = noms[i];
      const y = Number(n.getAttribute("y") ?? "0");
      n.setAttribute("y", String(y + dy));
      //  Le déplacement se voit : sans ça on chercherait pourquoi un
      //  nom n'est pas tout à fait où `data/carte.json` le met.
      n.dataset.wmEcarte = String(Math.round(dy));
    }
  };

  poserLaVue();
  ecarterLesNoms();
  inviterLePanneau();

  const enrichir = (nouveaux: Map<number, Comptage>): void => {
    for (const [id, c] of nouveaux) comptages.set(id, c);
    //  Les chiffres de la liste, posés au passage : c'est ce qui donne
    //  sa hiérarchie à la colonne. Un lieu sans relevé garde son tiret.
    for (const [id, n] of chiffresDesEntrees) {
      //  LE CHIFFRE DONNÉ PAR L'APPELANT L'EMPORTE : il sait quelque
      //  chose que les comptages ne disent pas, et il ne doit pas se
      //  faire écraser par un relevé qui arrive après lui.
      const sien = options.chiffreDe?.(id);
      if (sien !== undefined && sien !== null) {
        n.textContent = sien;
        continue;
      }
      const c = comptages.get(id);
      n.textContent = chiffresEnClair(c) ?? "—";
    }
    //  ── ET LA DERNIÈRE RÉPONSE SOUS CHAQUE NOM ──────────────────
    //
    //  Elle ne se lit que sur l'index : c'est pour ça qu'elle arrive
    //  ici et pas au dessin. Un lieu sans réponse — ou dont le relevé
    //  n'est pas venu — n'écrit RIEN : vingt-six tirets ne disent
    //  rien de plus que vingt-six vides, et font du bruit.
    for (const [id, n] of derniersDesEntrees) {
      n.textContent = derniereReponse(comptages.get(id)) ?? "";
    }
    //  Le panneau ouvert se redessine : sinon il garde ses tirets
    //  alors que les chiffres viennent d'arriver.
    if (choisi !== null) {
      const l = parId.get(choisi);
      if (l !== undefined) remplirLePanneau(l);
    }
  };

  return { racine, choisir, enrichir };
}
