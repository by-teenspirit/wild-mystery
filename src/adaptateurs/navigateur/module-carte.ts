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
  ranger,
  type Vue,
  ZOOM_MAX,
  ZOOM_MIN,
} from "../../navigateur/carte.ts";
import {
  chaleur,
  compteParFiltre,
  estAccessible,
  estNonLu,
  type Filtre,
  garde,
  ilYA,
  initiales,
  JOURS_ACTIFS,
  joursDepuis,
  motDuFiltre,
  type Option,
  OPTIONS,
  parActivite,
  REGLAGES_PAR_DEFAUT,
  type ReglagesDeCarte,
  sujetsMax,
  type VueDeColonne,
} from "../../navigateur/carte-reglages.ts";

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
    //  ── NOUVEAUX MESSAGES, LUS SUR L'ICÔNE DE LA LIGNE ───────────────
    //
    //  Forumactif le dit par l'image de statut : son texte de
    //  remplacement, son adresse, ou le fond en ligne du `<dl>` avant
    //  que `module-categories` ne la sorte dans une pastille.
    const statut = [
      ...Array.from(ligne.querySelectorAll<HTMLImageElement>("dl.icon img"))
        .filter((i) => i.closest("dd.lastpost") === null)
        .map((i) => `${i.alt} ${i.getAttribute("src") ?? ""}`),
      ligne.querySelector("dl.icon")?.getAttribute("style") ?? "",
    ].join(" ");
    const nonLu = estNonLu(statut, "");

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
      ...(nonLu ? { nonLu } : {}),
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
  /** Les réglages du joueur : où les lire, où les retenir. Leur
   *  présence ouvre les outils de l'index — les options de la carte,
   *  l'onglet Activité et le tri. L'annexe n'en a pas. */
  readonly reglages?: {
    readonly lire: () => ReglagesDeCarte;
    readonly poser: (r: ReglagesDeCarte) => void;
  };
  /** Le palier du compte connecté, demandé la première fois qu'on
   *  allume « Mon palier ». `null` hors connexion. */
  readonly palierDuJoueur?: () => Promise<number | null>;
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
  racine.setAttribute("aria-label", "La carte de Rhode");
  const avecOutils = options.reglages !== undefined;
  let reglages: ReglagesDeCarte = options.reglages?.lire() ?? REGLAGES_PAR_DEFAUT;
  const retenir = (): void => options.reglages?.poser(reglages);

  // ── le titre et les filtres ──────────────────────────────────────
  //
  //  « il faut un titre à cette map ». Les filtres sont à côté, et ils
  //  remplacent la légende : chaque bouton porte la couleur ET le mot
  //  de sa famille, et le nombre de lieux qu'il garde.
  const tete = el(doc, "header", "wm-carte__tete");
  const titres = el(doc, "div", "wm-carte__titres");
  titres.appendChild(el(doc, "p", "wm-carte__surtitre", "Les territoires"));
  titres.appendChild(el(doc, "h2", "wm-carte__titre", "La carte de Rhode"));
  titres.appendChild(
    el(
      doc,
      "p",
      "wm-carte__chapo",
      "Choisissez un lieu sur la carte pour le détail, ou entrez directement " +
        "depuis la liste.",
    ),
  );
  tete.appendChild(titres);

  //  CE QU'ON PEUT CHOISIR. Avec `sansVilles`, une ville est dessinée
  //  mais inerte : ni tabulation, ni rôle de bouton, ni clic.
  const choisissable = (lieu: Lieu): boolean =>
    options.sansVilles !== true || lieu.type !== "ville";
  const listes = carte.lieux.filter(choisissable);

  const filtres = el(doc, "div", "wm-carte__filtres");
  filtres.setAttribute("role", "group");
  filtres.setAttribute("aria-label", "Filtrer les territoires");
  const boutonsDeFiltre = new Map<Filtre, HTMLButtonElement>();
  for (const [filtre, n] of compteParFiltre(listes)) {
    const b = el(doc, "button", "wm-carte__filtre");
    b.type = "button";
    b.dataset.wmFiltre = filtre;
    if (filtre !== "tout") {
      const p = el(doc, "span", "wm-carte__pastille");
      p.setAttribute("aria-hidden", "true");
      b.dataset.wmFamille = filtre;
      b.appendChild(p);
    }
    b.appendChild(el(doc, "span", "wm-carte__filtre-mot", motDuFiltre(filtre)));
    b.appendChild(el(doc, "span", "wm-carte__filtre-compte", String(n)));
    b.addEventListener("click", () => {
      reglages = { ...reglages, filtre };
      retenir();
      appliquer();
    });
    filtres.appendChild(b);
    boutonsDeFiltre.set(filtre, b);
  }
  //  UN FILTRE ENREGISTRÉ QUI N'EXISTE PLUS ICI — « Villes » sur
  //  l'annexe, qui n'en liste pas — retombe sur « Tout ».
  if (!boutonsDeFiltre.has(reglages.filtre)) reglages = { ...reglages, filtre: "tout" };
  tete.appendChild(filtres);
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
    role: "application",
    "aria-label": "Carte de Rhode. Les mêmes lieux sont listés à droite.",
  });
  const defs = svg(doc, "defs", {});
  //  LES HACHURES D'UNE ZONE FERMÉE. Pas un voile sombre : grisée, une
  //  zone se lisait comme « la mienne » — l'inverse de ce qu'elle dit.
  const hachures = svg(doc, "pattern", {
    id: "wm-carte-hachures",
    width: "14",
    height: "14",
    patternUnits: "userSpaceOnUse",
    patternTransform: "rotate(45)",
  });
  hachures.appendChild(
    svg(doc, "rect", { class: "wm-carte__hachures-fond", width: "14", height: "14" }),
  );
  hachures.appendChild(
    svg(doc, "line", {
      class: "wm-carte__hachures-trait",
      x1: "0",
      y1: "0",
      x2: "0",
      y2: "14",
    }),
  );
  defs.appendChild(hachures);
  dessin.appendChild(defs);

  //  ── LA MER, AVANT TOUT LE RESTE ───────────────────────────────────
  //
  //  Dans le SVG : elle se déplace et se zoome avec la carte, et elle a
  //  un thème sombre. Les bandes sont emboîtées, donc peintes de la
  //  plus lointaine à la plus proche.
  if (carte.mer !== undefined) {
    const mer = svg(doc, "g", { class: "wm-carte__mer", "aria-hidden": "true" });
    mer.appendChild(
      svg(doc, "rect", {
        class: "wm-carte__mer-fond",
        x: "0",
        y: "0",
        width: String(carte.repere.largeur),
        height: String(carte.repere.hauteur),
      }),
    );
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

  for (const d of [carte.terre, ...carte.iles]) {
    if (d !== "") dessin.appendChild(svg(doc, "path", { class: "wm-carte__terre", d }));
  }
  //  ── LA CARTE PEINTE, PAR-DESSUS LE DESSIN ─────────────────────
  //
  //  Le vectoriel reste dessous : si l'image ne vient pas, on retire
  //  `--peinte` et la carte dessinée repasse devant.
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
    image.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", carte.fond);
    image.addEventListener("error", () => {
      racine.classList.remove("wm-carte--peinte");
      image.remove();
    });
    dessin.appendChild(image);
    racine.classList.add("wm-carte--peinte");
  }
  //  LE VOILE DES FILTRES : il assombrit la peinture, et seuls les
  //  lieux gardés passent devant.
  dessin.appendChild(
    svg(doc, "rect", {
      class: "wm-carte__voile",
      x: "0",
      y: "0",
      width: String(carte.repere.largeur),
      height: String(carte.repere.hauteur),
      "aria-hidden": "true",
    }),
  );

  const formes = new Map<number, SVGElement>();
  //  « Certains noms passent sous les territoires. » Une étiquette
  //  posée dans le groupe de son lieu est recouverte par tous les lieux
  //  dessinés après lui. Les noms vivent donc dans un calque à part,
  //  au-dessus de toutes les formes, chacun dans un JUMEAU du groupe de
  //  son lieu : mêmes classes, mêmes attributs, pour que les règles
  //  `.wm-carte__lieu[…] .wm-carte__pastille-nom` tiennent toujours.
  const noms = new Map<number, SVGElement>();
  const calqueDesNoms = svg(doc, "g", { class: "wm-carte__noms" });
  const territoires = new Map<number, SVGPathElement>();
  const etiquettes = new Map<number, Etiquette>();
  const entrees = new Map<number, HTMLElement>();
  const parId = new Map(carte.lieux.map((l) => [l.forumId, l]));

  for (const lieu of ordreDeDessin(carte.lieux)) {
    const vif = choisissable(lieu);
    const g = svg(doc, "g", {
      class: "wm-carte__lieu",
      "data-wm-forum": String(lieu.forumId),
      "data-wm-famille": cleDeFamille(lieu),
      ...(vif ? { tabindex: "0", role: "button" } : { "data-wm-inerte": "1" }),
      //  LE PALIER EST DANS LE NOM ACCESSIBLE, pas seulement dans la
      //  couleur.
      "aria-label": `${lieu.nom}, ${familleDe(lieu).toLowerCase()}`,
    });
    if (lieu.forme !== undefined) {
      //  ── UN TERRITOIRE : SON APLAT, SON TRAIT, SES HACHURES ────────
      //
      //  « Tu peux éviter que les territoires se chevauchent ? » Le
      //  tracé est le sien et ne bouge pas : c'est le DESSIN qui se
      //  retient. Le trait est posé à l'intérieur de la forme (coupé
      //  par elle-même), et le masque retire une bande au bord et la
      //  place des zones plus petites posées dessus. Deux voisines ne
      //  se touchent plus, et Relique Sacrée n'est plus recouverte par
      //  Monts Enneigés.
      const id = lieu.forumId;
      const coupe = svg(doc, "clipPath", { id: `wm-carte-coupe-${id}` });
      coupe.appendChild(svg(doc, "path", { d: lieu.forme }));
      defs.appendChild(coupe);
      const terr = svg(doc, "g", {
        class: "wm-carte__territoire",
        mask: `url(#wm-carte-masque-${id})`,
      });
      const fond = svg(doc, "path", { class: "wm-carte__forme", d: lieu.forme });
      terr.appendChild(fond);
      terr.appendChild(
        svg(doc, "path", {
          class: "wm-carte__verrou",
          d: lieu.forme,
          fill: "url(#wm-carte-hachures)",
        }),
      );
      terr.appendChild(
        svg(doc, "path", {
          class: "wm-carte__trait",
          d: lieu.forme,
          "clip-path": `url(#wm-carte-coupe-${id})`,
        }),
      );
      g.appendChild(terr);
      territoires.set(id, fond as SVGPathElement);
    } else {
      g.appendChild(
        svg(doc, "circle", {
          class: "wm-carte__epingle",
          cx: String(lieu.ancre.x),
          cy: String(lieu.ancre.y),
          r: String(RAYON_EPINGLE),
        }),
      );
      //  La maison : une ville est un endroit où l'on habite.
      const m = svg(doc, "path", {
        class: "wm-carte__maison",
        d: "M-6 0.5 L0 -5 L6 0.5 M-4.2 -0.8 V5.5 H4.2 V-0.8",
        transform: `translate(${lieu.ancre.x} ${lieu.ancre.y})`,
        "aria-hidden": "true",
      });
      g.appendChild(m);
    }
    const jumeau = svg(doc, "g", {
      class: "wm-carte__lieu wm-carte__lieu--nom",
      "data-wm-forum": String(lieu.forumId),
      "data-wm-famille": cleDeFamille(lieu),
      "aria-hidden": "true",
      ...(vif ? {} : { "data-wm-inerte": "1" }),
    });
    const etiquette = poserLEtiquette(doc, defs, lieu);
    jumeau.appendChild(etiquette.groupe);
    calqueDesNoms.appendChild(jumeau);
    etiquettes.set(lieu.forumId, etiquette);
    dessin.appendChild(g);
    formes.set(lieu.forumId, g);
    noms.set(lieu.forumId, jumeau);
  }
  dessin.appendChild(calqueDesNoms);
  cadre.appendChild(dessin);

  /** Le groupe d'un lieu et le jumeau qui porte son nom : tout ce qui
   *  change l'un change l'autre. */
  const lesDeux = (id: number): SVGElement[] =>
    [formes.get(id), noms.get(id)].filter((x): x is SVGElement => x !== undefined);

  // ── ce que la carte montre ───────────────────────────────────────
  const boutonsDOption = new Map<Option, HTMLButtonElement>();
  const echelle = el(doc, "div", "wm-carte__echelle");
  const noteDuPalier = el(doc, "p", "wm-carte__palier-note");
  if (avecOutils) {
    const barreDOptions = el(doc, "div", "wm-carte__options");
    barreDOptions.setAttribute("role", "group");
    barreDOptions.setAttribute("aria-label", "Ce que la carte montre");
    for (const option of OPTIONS) {
      const b = el(doc, "button", "wm-carte__option");
      b.type = "button";
      b.dataset.wmOption = option;
      const t = el(doc, "span", "wm-carte__temoin");
      t.setAttribute("aria-hidden", "true");
      b.appendChild(t);
      b.appendChild(el(doc, "span", "wm-carte__option-mot", MOT_D_OPTION[option]));
      b.addEventListener("click", () => {
        reglages = { ...reglages, [option]: !reglages[option] };
        retenir();
        appliquer();
      });
      barreDOptions.appendChild(b);
      boutonsDOption.set(option, b);
    }
    cadre.appendChild(barreDOptions);

    //  L'ÉCHELLE DE L'ACTIVITÉ : quatre teintes, du plus calme au plus
    //  animé, et le nombre de sujets du lieu le plus actif.
    echelle.appendChild(el(doc, "span", "wm-carte__echelle-titre", "Sujets par lieu"));
    const teintes = el(doc, "span", "wm-carte__echelle-teintes");
    teintes.setAttribute("aria-hidden", "true");
    for (const n of [1, 2, 3, 4]) {
      const s = el(doc, "span", "wm-carte__echelle-teinte");
      s.dataset.wmChaleur = String(n);
      teintes.appendChild(s);
    }
    echelle.appendChild(teintes);
    const bornes = el(doc, "span", "wm-carte__echelle-bornes");
    bornes.appendChild(el(doc, "span", "", "peu"));
    bornes.appendChild(el(doc, "span", "wm-carte__echelle-max", ""));
    echelle.appendChild(bornes);
    cadre.appendChild(echelle);
    noteDuPalier.setAttribute("aria-live", "polite");
    cadre.appendChild(noteDuPalier);
  }

  // ── la colonne de droite, sur toute la hauteur ───────────────────
  const colonne = el(doc, "div", "wm-carte__colonne");
  const panneau = options.sansPanneau === true ? null : el(doc, "div", "wm-carte__panneau");
  if (panneau !== null) {
    panneau.setAttribute("aria-live", "polite");
    colonne.appendChild(panneau);
  }

  //  ── LIEUX OU ACTIVITÉ, ET LE TRI ──────────────────────────────────
  const onglets = el(doc, "div", "wm-carte__onglets");
  const choixDeVue = el(doc, "div", "wm-carte__vues");
  choixDeVue.setAttribute("role", "tablist");
  choixDeVue.setAttribute("aria-label", "La colonne");
  const boutonsDeVue = new Map<VueDeColonne, HTMLButtonElement>();
  for (const [vue, mot] of [["lieux", "Lieux"], ["activite", "Activité"]] as const) {
    const b = el(doc, "button", "wm-carte__vue", mot);
    b.type = "button";
    b.id = `wm-carte-onglet-${vue}`;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-controls", `wm-carte-vue-${vue}`);
    b.addEventListener("click", () => {
      reglages = { ...reglages, vue };
      retenir();
      appliquer();
    });
    choixDeVue.appendChild(b);
    boutonsDeVue.set(vue, b);
  }
  onglets.appendChild(choixDeVue);
  const tri = el(doc, "button", "wm-carte__tri");
  tri.type = "button";
  tri.addEventListener("click", () => {
    reglages = { ...reglages, tri: reglages.tri === "actifs" ? "famille" : "actifs" };
    retenir();
    appliquer();
  });
  onglets.appendChild(tri);
  if (avecOutils) colonne.appendChild(onglets);

  // ── la liste : chaque entrée entre dans le forum ─────────────────
  const bloc = el(doc, "div", "wm-carte__liste-cadre");
  bloc.id = "wm-carte-vue-lieux";
  if (avecOutils) {
    bloc.setAttribute("role", "tabpanel");
    bloc.setAttribute("aria-labelledby", "wm-carte-onglet-lieux");
  }
  const items = new Map<number, HTMLLIElement>();
  const parties = new Map<number, PartiesDEntree>();

  for (const lieu of ranger(listes)) {
    const item = el(doc, "li", "wm-carte__item");
    //  UN LIEN, PAS UN BOUTON : c'est une navigation, qui s'ouvre dans
    //  un onglet au clic du milieu et marche sans JavaScript.
    const entree = doc.createElement("a");
    entree.className = "wm-carte__entree";
    entree.href = adresseDuForum(lieu.forumId);
    entree.dataset.wmForum = String(lieu.forumId);
    entree.dataset.wmFamille = cleDeFamille(lieu);
    if (lieu.image !== undefined && lieu.image !== "") {
      const fond = el(doc, "span", "wm-carte__entree-fond");
      fond.style.backgroundImage = `url("${lieu.image}")`;
      fond.setAttribute("aria-hidden", "true");
      entree.appendChild(fond);
    }

    const corpsDEntree = el(doc, "span", "wm-carte__entree-corps");
    const haut = el(doc, "span", "wm-carte__entree-tete");
    const tag = el(doc, "span", "wm-carte__tag", familleDe(lieu));
    tag.dataset.wmFamille = cleDeFamille(lieu);
    haut.appendChild(tag);
    haut.appendChild(el(doc, "span", "wm-carte__entree-nom", lieu.nom));
    const nouveau = el(doc, "span", "wm-carte__tag wm-carte__tag--nouveau", "Nouveau");
    nouveau.hidden = true;
    haut.appendChild(nouveau);
    const cadenas = cadenasHtml(doc);
    cadenas.hidden = true;
    haut.appendChild(cadenas);
    corpsDEntree.appendChild(haut);

    const bas = el(doc, "span", "wm-carte__entree-bas");
    const avatar = el(doc, "span", "wm-carte__avatar");
    avatar.setAttribute("aria-hidden", "true");
    avatar.hidden = true;
    bas.appendChild(avatar);
    const textes = el(doc, "span", "wm-carte__entree-textes");
    //  LA DERNIÈRE RÉPONSE, SOUS LE NOM : « on a l'habitude de voir les
    //  dernières catégories où y'a eu une réponse ». Remplie par
    //  `enrichir`.
    const dernier = el(doc, "span", "wm-carte__entree-dernier");
    textes.appendChild(dernier);
    const chiffres = el(
      doc,
      "span",
      "wm-carte__entree-chiffres",
      options.chiffreDe?.(lieu.forumId) ?? "—",
    );
    textes.appendChild(chiffres);
    bas.appendChild(textes);
    corpsDEntree.appendChild(bas);
    entree.appendChild(corpsDEntree);
    const fleche = el(doc, "span", "wm-carte__entree-fleche", "→");
    fleche.setAttribute("aria-hidden", "true");
    entree.appendChild(fleche);
    entree.setAttribute(
      "aria-label",
      `${lieu.nom}, ${familleDe(lieu).toLowerCase()} — voir le détail`,
    );
    entree.addEventListener("pointerenter", () => allumer(lieu.forumId, true));
    entree.addEventListener("pointerleave", () => allumer(lieu.forumId, false));
    item.appendChild(entree);
    items.set(lieu.forumId, item);
    entrees.set(lieu.forumId, entree);
    parties.set(lieu.forumId, { nouveau, cadenas, avatar, dernier, chiffres });
  }
  colonne.appendChild(bloc);

  //  ── LE GRAPHIQUE DE L'ACTIVITÉ ────────────────────────────────────
  //
  //  « Un petit graphique du nombre de sujets dans chaque territoire,
  //  pour voir rapidement les territoires où y'a le plus de RP. »
  const activite = el(doc, "div", "wm-carte__activite");
  activite.id = "wm-carte-vue-activite";
  activite.setAttribute("role", "tabpanel");
  activite.setAttribute("aria-labelledby", "wm-carte-onglet-activite");
  if (avecOutils) colonne.appendChild(activite);

  corps.appendChild(cadre);
  corps.appendChild(colonne);
  racine.appendChild(corps);
  hote.replaceChildren(racine);

  // ── l'état ───────────────────────────────────────────────────────
  const comptages = new Map<number, Comptage>();
  let vue: Vue = { x: 0, y: 0, largeur: carte.repere.largeur, hauteur: carte.repere.hauteur };
  let choisi: number | null = null;
  let survole: number | null = null;
  let palier: number | null | undefined = undefined;
  let palierDemande = false;

  const poserLaVue = (): void => {
    dessin.setAttribute("viewBox", `${vue.x} ${vue.y} ${vue.largeur} ${vue.hauteur}`);
  };

  const dit = (n: number | null, un: string, plusieurs: string): string =>
    n === null ? `— ${plusieurs}` : `${n} ${n === 1 ? un : plusieurs}`;

  const verrouille = (lieu: Lieu): boolean =>
    avecOutils && reglages.monPalier && typeof palier === "number" &&
    !estAccessible(lieu, palier);

  const allumer = (forumId: number, oui: boolean): void => {
    survole = oui ? forumId : (survole === forumId ? null : survole);
    for (const id of formes.keys()) {
      for (const g of lesDeux(id)) {
        g.classList.toggle("wm-carte__lieu--survole", id === survole);
      }
    }
    //  Noms cachés : le lieu survolé dans la liste montre le sien.
    if (avecOutils && !reglages.noms) agencerLesEtiquettes();
  };

  // ── les masques des territoires ──────────────────────────────────
  //
  //  Ils se calculent UNE FOIS, sur les boîtes réelles des formes : une
  //  zone ne se fait masquer que par les zones plus petites qui la
  //  touchent. Le SVG doit être dans le document — `getBBox` rend zéro
  //  sur un nœud détaché, et c'est le cas ici.
  const poserLesMasques = (): void => {
    const boites = new Map<
      number,
      DOMRect | { x: number; y: number; width: number; height: number }
    >();
    for (const [id, p] of territoires) {
      try {
        boites.set(id, p.getBBox());
      } catch {
        boites.set(id, { x: 0, y: 0, width: 0, height: 0 });
      }
    }
    const touche = (
      a: { x: number; y: number; width: number; height: number },
      b: { x: number; y: number; width: number; height: number },
    ): boolean =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height &&
      b.y < a.y + a.height;
    for (const [id, p] of territoires) {
      const masque = svg(doc, "mask", {
        id: `wm-carte-masque-${id}`,
        maskUnits: "userSpaceOnUse",
        x: "0",
        y: "0",
        width: String(carte.repere.largeur),
        height: String(carte.repere.hauteur),
      });
      masque.appendChild(
        svg(doc, "rect", {
          x: "0",
          y: "0",
          width: String(carte.repere.largeur),
          height: String(carte.repere.hauteur),
          fill: "#fff",
        }),
      );
      const d = p.getAttribute("d") ?? "";
      masque.appendChild(svg(doc, "path", { class: "wm-carte__marge", d }));
      const a = boites.get(id);
      for (const [autre, q] of territoires) {
        const b = boites.get(autre);
        if (autre === id || a === undefined || b === undefined) continue;
        if (b.width * b.height >= a.width * a.height || !touche(a, b)) continue;
        const dq = q.getAttribute("d") ?? "";
        masque.appendChild(svg(doc, "path", { class: "wm-carte__retrait", d: dq }));
      }
      defs.appendChild(masque);
    }
  };

  // ── les étiquettes ───────────────────────────────────────────────
  /** Quelqu'un a-t-il écrit ici dans le mois ? C'est ce qui donne un
   *  avatar au lieu quand « Qui écrit » est allumé. */
  const aEcritDansLeMois = (c: Comptage | undefined): boolean => {
    const jours = joursDepuis(c?.quand, new Date());
    return (c?.qui ?? "") !== "" && jours !== null && jours <= JOURS_ACTIFS;
  };

  const agencerLesEtiquettes = (): void => {
    const max = sujetsMax(comptages.values());
    const boites = [];
    for (const lieu of carte.lieux) {
      const e = etiquettes.get(lieu.forumId);
      if (e === undefined) continue;
      const c = comptages.get(lieu.forumId);
      const montre = {
        compte: avecOutils && reglages.activite,
        cadenas: verrouille(lieu),
        nom: !avecOutils || reglages.noms || survole === lieu.forumId,
        qui: avecOutils && reglages.qui && garde(lieu, reglages.filtre) && aEcritDansLeMois(c),
      };
      e.agencer(montre, c?.sujets ?? 0, chaleur(c?.sujets, max));
      boites.push({ cle: lieu.forumId, ...e.boite() });
    }
    //  LES PASTILLES QUI SE MARCHERAIENT DESSUS s'écartent en hauteur.
    //  Les étiquettes de `data/carte.json` sont déjà placées pour ne pas
    //  se toucher : ceci ne rattrape que ce qu'ajoutent les compteurs et
    //  les cadenas.
    for (const [id, dy] of ecarterLesEtiquettes(boites)) etiquettes.get(id)?.decaler(dy);
  };

  // ── appliquer les réglages ───────────────────────────────────────
  const appliquer = (): void => {
    const max = sujetsMax(comptages.values());
    racine.dataset.wmFiltre = reglages.filtre;
    for (const [f, b] of boutonsDeFiltre) {
      b.setAttribute("aria-pressed", String(f === reglages.filtre));
    }
    for (const [o, b] of boutonsDOption) b.setAttribute("aria-pressed", String(reglages[o]));
    racine.classList.toggle("wm-carte--sans-noms", avecOutils && !reglages.noms);
    racine.classList.toggle("wm-carte--activite", avecOutils && reglages.activite);
    racine.classList.toggle("wm-carte--nouveaux", !avecOutils || reglages.nouveaux);
    racine.classList.toggle("wm-carte--qui", avecOutils && reglages.qui);
    racine.classList.toggle("wm-carte--mon-palier", avecOutils && reglages.monPalier);

    for (const lieu of carte.lieux) {
      const c = comptages.get(lieu.forumId);
      for (const g of lesDeux(lieu.forumId)) {
        g.classList.toggle("wm-carte__lieu--hors-filtre", !garde(lieu, reglages.filtre));
        g.dataset.wmChaleur = String(chaleur(c?.sujets, max));
        g.toggleAttribute("data-wm-verrouille", verrouille(lieu));
        g.toggleAttribute("data-wm-non-lu", c?.nonLu === true);
        //  « Qui écrit » : les lieux où quelqu'un a écrit dans le mois.
        //  Aujourd'hui et hier seulement, la carte restait vide dès que
        //  le forum se taisait deux jours ; sans limite, elle portait
        //  dix-sept bulles et un message de 2020.
        g.toggleAttribute("data-wm-ecrit", aEcritDansLeMois(c));
      }
    }
    agencerLesEtiquettes();

    // la liste
    for (const lieu of listes) {
      const item = items.get(lieu.forumId);
      const p = parties.get(lieu.forumId);
      if (item === undefined || p === undefined) continue;
      item.hidden = !garde(lieu, reglages.filtre);
      const c = comptages.get(lieu.forumId);
      p.nouveau.hidden = !(c?.nonLu === true && (!avecOutils || reglages.nouveaux));
      p.cadenas.hidden = !verrouille(lieu);
    }
    rangerLaListe();

    // la colonne
    const vueActive: VueDeColonne = avecOutils ? reglages.vue : "lieux";
    for (const [v, b] of boutonsDeVue) {
      b.setAttribute("aria-selected", String(v === vueActive));
      b.tabIndex = v === vueActive ? 0 : -1;
    }
    bloc.hidden = vueActive !== "lieux";
    activite.hidden = vueActive !== "activite";
    tri.hidden = vueActive !== "lieux";
    tri.textContent = reglages.tri === "actifs" ? "Les plus actifs" : "Par famille";
    tri.setAttribute(
      "aria-label",
      `Trier la liste — ${
        reglages.tri === "actifs" ? "les plus actifs d'abord" : "par famille"
      }`,
    );
    dessinerLActivite(max);

    // l'échelle et le palier
    const borne = echelle.querySelector(".wm-carte__echelle-max");
    if (borne !== null) borne.textContent = `${max} ${max === 1 ? "sujet" : "sujets"}`;
    if (avecOutils && reglages.monPalier) {
      if (!palierDemande && options.palierDuJoueur !== undefined) {
        palierDemande = true;
        options.palierDuJoueur().then((p) => {
          palier = p;
          appliquer();
        }).catch(() => {
          palier = null;
          appliquer();
        });
      }
      noteDuPalier.replaceChildren();
      if (typeof palier === "number") {
        noteDuPalier.appendChild(el(doc, "span", "", `Ton palier : ${palier}`));
        noteDuPalier.appendChild(cadenasHtml(doc));
        noteDuPalier.appendChild(el(doc, "span", "", "pas encore accessible"));
      } else if (palier === null || options.palierDuJoueur === undefined) {
        noteDuPalier.textContent = "Connecte-toi pour voir ton palier.";
      } else {
        noteDuPalier.textContent = "Ton palier…";
      }
    }
  };

  /** Range les entrées de la liste : par famille, ou des plus actives
   *  aux moins actives. Ce sont les MÊMES nœuds qu'on déplace, pas des
   *  copies : leur état et leurs écouteurs suivent. */
  const rangerLaListe = (): void => {
    const sections: HTMLElement[] = [];
    const section = (cle: string, titre: string, lieux: readonly Lieu[]): void => {
      const visibles = lieux.filter((l) => items.get(l.forumId)?.hidden === false);
      if (visibles.length === 0) return;
      const s = el(doc, "section", "wm-carte__groupe");
      s.dataset.wmFamille = cle;
      const t = el(doc, "h3", "wm-carte__groupe-titre");
      if (cle !== "actifs") t.appendChild(el(doc, "span", "wm-carte__puce"));
      t.appendChild(el(doc, "span", "wm-carte__groupe-mot", titre));
      t.appendChild(el(doc, "span", "wm-carte__groupe-compte", String(visibles.length)));
      s.appendChild(t);
      const ul = el(doc, "ul", "wm-carte__liste");
      for (const l of lieux) {
        const it = items.get(l.forumId);
        if (it !== undefined) ul.appendChild(it);
      }
      s.appendChild(ul);
      sections.push(s);
    };
    if (avecOutils && reglages.tri === "actifs") {
      const n = (l: Lieu): number => comptages.get(l.forumId)?.sujets ?? 0;
      section("actifs", "Les plus actifs", [...ranger(listes)].sort((a, b) => n(b) - n(a)));
    } else {
      for (const g of grouper(listes)) section(g.cle, g.titre, g.lieux);
    }
    bloc.replaceChildren(...sections);
    if (sections.length === 0) {
      bloc.appendChild(el(doc, "p", "wm-carte__vide", "Aucun lieu dans ce filtre."));
    }
  };

  const dessinerLActivite = (max: number): void => {
    if (!avecOutils) return;
    activite.replaceChildren();
    activite.appendChild(el(doc, "h3", "wm-carte__activite-titre", "Sujets par lieu"));
    const gardes = listes.filter((l) => garde(l, reglages.filtre));
    const actifs = parActivite(gardes, comptages);
    const liste = el(doc, "ol", "wm-carte__barres");
    for (const lieu of actifs) {
      const n = comptages.get(lieu.forumId)?.sujets ?? 0;
      const li = el(doc, "li", "wm-carte__barre");
      const a = doc.createElement("a");
      a.className = "wm-carte__barre-lien";
      a.href = adresseDuForum(lieu.forumId);
      a.dataset.wmForum = String(lieu.forumId);
      a.setAttribute(
        "aria-label",
        `${lieu.nom}, ${familleDe(lieu).toLowerCase()} — ${n} ${n === 1 ? "sujet" : "sujets"}`,
      );
      const rond = el(doc, "span", "wm-carte__rond", MARQUE[cleDeFamille(lieu)] ?? "");
      rond.dataset.wmFamille = cleDeFamille(lieu);
      rond.setAttribute("aria-hidden", "true");
      a.appendChild(rond);
      const nom = el(doc, "span", "wm-carte__barre-nom");
      nom.appendChild(el(doc, "span", "wm-carte__barre-mot", lieu.nom));
      if (verrouille(lieu)) nom.appendChild(cadenasHtml(doc));
      a.appendChild(nom);
      const piste = el(doc, "span", "wm-carte__barre-piste");
      piste.setAttribute("aria-hidden", "true");
      const plein = el(doc, "span", "wm-carte__barre-plein");
      plein.dataset.wmChaleur = String(chaleur(n, max));
      plein.style.width = `${Math.max(4, Math.round((n / Math.max(1, max)) * 100))}%`;
      piste.appendChild(plein);
      a.appendChild(piste);
      a.appendChild(el(doc, "span", "wm-carte__barre-chiffre", String(n)));
      a.addEventListener("pointerenter", () => allumer(lieu.forumId, true));
      a.addEventListener("pointerleave", () => allumer(lieu.forumId, false));
      li.appendChild(a);
      liste.appendChild(li);
    }
    activite.appendChild(liste);
    const calmes = gardes.length - actifs.length;
    if (calmes > 0) {
      activite.appendChild(
        el(
          doc,
          "p",
          "wm-carte__activite-calmes",
          `${calmes} ${calmes === 1 ? "lieu" : "lieux"} sans sujet pour l'instant.`,
        ),
      );
    }
  };

  /** Ce que le panneau montre avant le premier clic. */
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
    for (const id of formes.keys()) {
      for (const g of lesDeux(id)) g.classList.toggle("wm-carte__lieu--choisi", id === forumId);
    }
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

  //  Le nom est dans un autre calque que sa forme : survoler l'un
  //  allume l'autre, comme quand ils étaient dans le même groupe.
  for (const [id, jumeau] of noms) {
    jumeau.addEventListener("pointerenter", () => allumer(id, true));
    jumeau.addEventListener("pointerleave", () => allumer(id, false));
  }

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
    //  Même chose pour les interrupteurs et les encarts posés sur la
    //  carte : ce sont des boutons, pas de la carte à traîner.
    if (
      (ev.target as Element | null)?.closest?.(
        ".wm-carte__zoom, .wm-carte__options, .wm-carte__echelle, .wm-carte__palier-note",
      ) !== null
    ) return;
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
  //  Retiré le 9 octobre : « enlève le zoom à la souris sur la carte,
  //  c'est infernal ». Les deux boutons suffisent, et ils s'atteignent
  //  au clavier.

  poserLaVue();
  poserLesMasques();
  appliquer();
  inviterLePanneau();

  const enrichir = (nouveaux: Map<number, Comptage>): void => {
    for (const [id, c] of nouveaux) comptages.set(id, c);
    for (const [id, p] of parties) {
      //  LE CHIFFRE DONNÉ PAR L'APPELANT L'EMPORTE : il sait quelque
      //  chose que les comptages ne disent pas.
      const sien = options.chiffreDe?.(id);
      const c = comptages.get(id);
      p.chiffres.textContent = sien !== undefined && sien !== null
        ? sien
        : chiffresEnClair(c) ?? "—";
      //  Un lieu sans réponse n'écrit RIEN sous son nom.
      //  La date courte, comme sur la carte : « Mar 17 Nov 2026 - 10:41 »
      //  se coupait en « Mar 17 Nov 20… » dans la tuile.
      const jours = joursDepuis(c?.quand, new Date());
      p.dernier.textContent = derniereReponse(
        c === undefined || jours === null ? c : { ...c, quand: ilYA(jours) },
      ) ?? "";
      poserLAvatar(doc, p.avatar, c);
    }
    for (const [id, e] of etiquettes) e.qui(comptages.get(id));
    appliquer();
    if (choisi !== null) {
      const l = parId.get(choisi);
      if (l !== undefined) remplirLePanneau(l);
    }
  };

  return { racine, choisir, enrichir };
}

// ── les morceaux ────────────────────────────────────────────────────

const RAYON_EPINGLE = 13;

const MOT_D_OPTION: Readonly<Record<Option, string>> = {
  noms: "Noms",
  nouveaux: "Nouveaux messages",
  activite: "Activité",
  qui: "Qui écrit",
  monPalier: "Mon palier",
};

/** Ce qu'on écrit dans le rond d'une zone : son palier, ou L pour la Ligue. */
const MARQUE: Readonly<Record<string, string>> = {
  ville: "V",
  palier1: "1",
  palier2: "2",
  palier3: "3",
  ligue: "L",
};

type PartiesDEntree = {
  readonly nouveau: HTMLElement;
  readonly cadenas: HTMLElement;
  readonly avatar: HTMLElement;
  readonly dernier: HTMLElement;
  readonly chiffres: HTMLElement;
};

const CADENAS = "M-3.6 -0.6 h7.2 v5.6 h-7.2 z M-2.2 -0.6 v-2 a2.2 2.2 0 0 1 4.4 0 v2";

/** Le cadenas d'un lieu pas encore ouvert, en HTML. */
function cadenasHtml(doc: Document): HTMLElement {
  const c = el(doc, "span", "wm-carte__cadenas");
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", "Pas encore accessible");
  const s = svg(doc, "svg", { viewBox: "-6 -6 12 12", "aria-hidden": "true" });
  s.appendChild(svg(doc, "path", { d: CADENAS }));
  c.appendChild(s);
  return c;
}

/** L'avatar du dernier posteur dans une tuile : son image, ou ses
 *  initiales si le forum n'en donne pas. */
function poserLAvatar(doc: Document, ou: HTMLElement, c: Comptage | undefined): void {
  ou.replaceChildren();
  const qui = (c?.qui ?? "").trim();
  if (qui === "") {
    ou.hidden = true;
    return;
  }
  ou.hidden = false;
  ou.title = qui;
  if (c?.avatar !== undefined && c.avatar !== "") {
    const img = doc.createElement("img");
    img.src = c.avatar;
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => {
      img.remove();
      ou.textContent = initiales(qui);
    });
    ou.appendChild(img);
  } else {
    ou.textContent = initiales(qui);
  }
}

/** Une étiquette de la carte : la pastille du nom, et ce qui s'y
 *  accroche. Elle se dessine en SVG pour suivre le zoom et le
 *  déplacement sans rien recalculer. */
type Etiquette = {
  readonly groupe: SVGElement;
  /** Replace les morceaux selon ce qui est montré. */
  readonly agencer: (
    montre: { compte: boolean; cadenas: boolean; nom: boolean; qui: boolean },
    sujets: number,
    chaleur: number,
  ) => void;
  /** La boîte de la pastille, pour l'écartement. */
  readonly boite: () => { x: number; y: number; largeur: number; hauteur: number };
  readonly decaler: (dy: number) => void;
  /** Pose le dernier posteur dans sa bulle. */
  readonly qui: (c: Comptage | undefined) => void;
};

/** Largeur d'un texte SVG mesurée, ou estimée s'il n'est pas rendu. */
function largeurDe(t: SVGTextElement, repli: number): number {
  try {
    const w = t.getBBox().width;
    return w > 0 ? w : repli;
  } catch {
    return repli;
  }
}

function poserLEtiquette(doc: Document, defs: SVGElement, lieu: Lieu): Etiquette {
  const ville = lieu.forme === undefined;
  const groupe = svg(doc, "g", { class: "wm-carte__etiquette" });
  const fond = svg(doc, "rect", { class: "wm-carte__pastille-nom", rx: "12" });
  groupe.appendChild(fond);
  const rond = svg(doc, "circle", { class: "wm-carte__rond-carte", r: "10" });
  const rondMot = svg(doc, "text", { class: "wm-carte__rond-mot", "text-anchor": "middle" });
  rondMot.textContent = MARQUE[cleDeFamille(lieu)] ?? "";
  if (!ville) {
    groupe.appendChild(rond);
    groupe.appendChild(rondMot);
  }
  const nom = svg(doc, "text", { class: "wm-carte__nom" }) as SVGTextElement;
  nom.textContent = lieu.nom;
  groupe.appendChild(nom);

  const compte = svg(doc, "g", { class: "wm-carte__compte" });
  const compteFond = svg(doc, "rect", { rx: "8", height: "16" });
  const compteMot = svg(doc, "text", { "text-anchor": "middle" }) as SVGTextElement;
  compte.append(compteFond, compteMot);
  groupe.appendChild(compte);

  const cadenas = svg(doc, "g", { class: "wm-carte__cadenas-carte" });
  cadenas.appendChild(svg(doc, "circle", { r: "9" }));
  cadenas.appendChild(svg(doc, "path", { d: CADENAS }));
  groupe.appendChild(cadenas);

  //  LA PASTILLE DES NOUVEAUX MESSAGES, sur le coin de l'étiquette — ou
  //  sur l'épingle d'une ville. L'onde est une seconde pastille qui
  //  grandit et s'efface ; la feuille l'arrête pour qui réduit les
  //  animations.
  const nouveau = svg(doc, "g", { class: "wm-carte__nouveau", "aria-hidden": "true" });
  nouveau.appendChild(svg(doc, "circle", { class: "wm-carte__onde", r: "6" }));
  nouveau.appendChild(svg(doc, "circle", { class: "wm-carte__point", r: "6" }));
  groupe.appendChild(nouveau);

  //  « QUI ÉCRIT » : l'avatar rond DANS la pastille du nom, au bout,
  //  et au survol du lieu une bulle au-dessus de lui, « Jake Dalziel ·
  //  il y a 4 j ». Posé à côté, il flottait : « ça donne pas
  //  l'impression que ça aille ensemble » (22 décembre).
  const RAYON_AVATAR = ville ? 8 : 9;
  const bulle = svg(doc, "g", { class: "wm-carte__qui" });
  const avatar = svg(doc, "g", { class: "wm-carte__qui-avatar" });
  const bulleTexte = svg(doc, "g", { class: "wm-carte__qui-bulle" });
  const bulleFond = svg(doc, "rect", { class: "wm-carte__qui-fond", rx: "8", height: "34" });
  const coupe = svg(doc, "clipPath", { id: `wm-carte-avatar-${lieu.forumId}` });
  const coupeRond = svg(doc, "circle", { r: String(RAYON_AVATAR) });
  coupe.appendChild(coupeRond);
  defs.appendChild(coupe);
  const pastilleAvatar = svg(doc, "circle", {
    class: "wm-carte__qui-rond",
    r: String(RAYON_AVATAR),
  });
  const initialesMot = svg(doc, "text", {
    class: "wm-carte__qui-initiales",
    "text-anchor": "middle",
  });
  const image = svg(doc, "image", {
    class: "wm-carte__qui-image",
    width: String(RAYON_AVATAR * 2),
    height: String(RAYON_AVATAR * 2),
    preserveAspectRatio: "xMidYMid slice",
    "clip-path": `url(#wm-carte-avatar-${lieu.forumId})`,
  });
  const quiNom = svg(doc, "text", {
    class: "wm-carte__qui-nom",
    "text-anchor": "middle",
  }) as SVGTextElement;
  const quiQuand = svg(doc, "text", {
    class: "wm-carte__qui-quand",
    "text-anchor": "middle",
  }) as SVGTextElement;
  const anneau = svg(doc, "circle", {
    class: "wm-carte__qui-anneau",
    r: String(RAYON_AVATAR),
  });
  avatar.append(pastilleAvatar, initialesMot, image, anneau);
  bulleTexte.append(bulleFond, quiNom, quiQuand);
  bulle.append(avatar, bulleTexte);
  groupe.appendChild(bulle);

  const a = lieu.ancre;
  const posee = lieu.etiquette;
  const cx = ville ? (posee?.x ?? a.x + 17) : (posee ?? a).x;
  let cy = ville ? (posee?.y ?? a.y) : (posee ?? a).y;
  let gauche = 0;
  let large = 0;
  let avatarX = 0;
  const HAUT = ville ? 22 : 24;

  const placerLaBulle = (): void => {
    //  L'avatar se colle à droite de la pastille, un peu plus loin que
    //  le point des nouveaux messages qui mord sur son coin.
    const ax = avatarX;
    const ay = cy;
    for (const n of [pastilleAvatar, coupeRond, anneau]) {
      n.setAttribute("cx", String(ax));
      n.setAttribute("cy", String(ay));
    }
    initialesMot.setAttribute("x", String(ax));
    initialesMot.setAttribute("y", String(ay + 3.5));
    image.setAttribute("x", String(ax - RAYON_AVATAR));
    image.setAttribute("y", String(ay - RAYON_AVATAR));

    const w = 10 + Math.max(largeurDe(quiNom, 70), largeurDe(quiQuand, 50)) + 10;
    const x = ax - w / 2;
    const y = ay - RAYON_AVATAR - 6 - 34;
    bulleFond.setAttribute("x", String(x));
    bulleFond.setAttribute("y", String(y));
    bulleFond.setAttribute("width", String(w));
    for (const t of [quiNom, quiQuand]) t.setAttribute("x", String(ax));
    quiNom.setAttribute("y", String(y + 15));
    quiQuand.setAttribute("y", String(y + 28));
  };

  let dernier: Parameters<Etiquette["agencer"]> | null = null;
  const agencer: Etiquette["agencer"] = (montre, sujets, chaleurDuLieu) => {
    dernier = [montre, sujets, chaleurDuLieu];
    nom.style.display = montre.nom ? "" : "none";
    const wNom = montre.nom ? largeurDe(nom, lieu.nom.length * 7.3) : 0;
    compteMot.textContent = String(sujets);
    const wCompte = montre.compte ? Math.max(18, largeurDe(compteMot, 8) + 10) : 0;
    compte.style.display = montre.compte ? "" : "none";
    compte.setAttribute("data-wm-chaleur", String(chaleurDuLieu));
    cadenas.style.display = montre.cadenas ? "" : "none";

    const morceaux: number[] = [];
    if (!ville) morceaux.push(20);
    if (montre.nom) morceaux.push(wNom);
    if (montre.compte) morceaux.push(wCompte);
    if (montre.cadenas) morceaux.push(18);
    if (montre.qui) morceaux.push(RAYON_AVATAR * 2);
    const ecarts = Math.max(0, morceaux.length - 1) * 5;
    const bordG = ville ? 9 : 3;
    const bordD = montre.qui ? 3 : montre.nom || montre.compte ? (ville ? 9 : 8) : 3;
    large = bordG + morceaux.reduce((s, m) => s + m, 0) + ecarts + bordD;
    if (ville && !montre.nom && !montre.compte && !montre.cadenas && !montre.qui) large = 0;
    gauche = ville ? cx : cx - large / 2;

    fond.setAttribute("x", String(gauche));
    fond.setAttribute("y", String(cy - HAUT / 2));
    fond.setAttribute("width", String(large));
    fond.setAttribute("height", String(HAUT));
    fond.setAttribute("rx", String(HAUT / 2));
    fond.style.display = large === 0 ? "none" : "";

    let x = gauche + bordG;
    if (!ville) {
      rond.setAttribute("cx", String(x + 10));
      rond.setAttribute("cy", String(cy));
      rondMot.setAttribute("x", String(x + 10));
      rondMot.setAttribute("y", String(cy + 4));
      x += 20 + 5;
    }
    if (montre.nom) {
      nom.setAttribute("x", String(x));
      nom.setAttribute("y", String(cy + 4.5));
      x += wNom + 5;
    }
    if (montre.compte) {
      compteFond.setAttribute("x", String(x));
      compteFond.setAttribute("y", String(cy - 8));
      compteFond.setAttribute("width", String(wCompte));
      compteMot.setAttribute("x", String(x + wCompte / 2));
      compteMot.setAttribute("y", String(cy + 4));
      x += wCompte + 5;
    }
    if (montre.cadenas) {
      cadenas.setAttribute("transform", `translate(${x + 9} ${cy})`);
      x += 18 + 5;
    }
    if (montre.qui) avatarX = x + RAYON_AVATAR;

    const px = ville ? a.x + 9 : gauche + large - 4;
    const py = ville ? a.y - 9 : cy - HAUT / 2 + 3;
    nouveau.setAttribute("transform", `translate(${px} ${py})`);
    placerLaBulle();
  };

  return {
    groupe,
    agencer,
    boite: () => ({ x: gauche, y: cy - HAUT / 2, largeur: large, hauteur: HAUT }),
    decaler: (dy) => {
      if (dy === 0 || dernier === null) return;
      cy += dy;
      groupe.dataset.wmEcarte = String(Math.round(dy));
      nom.dataset.wmEcarte = String(Math.round(dy));
      agencer(...dernier);
    },
    qui: (c) => {
      const qui = (c?.qui ?? "").trim();
      quiNom.textContent = qui;
      const jours = joursDepuis(c?.quand, new Date());
      quiQuand.textContent = jours === null ? "" : ilYA(jours);
      initialesMot.textContent = initiales(qui);
      if (c?.avatar !== undefined && c.avatar !== "") {
        image.setAttribute("href", c.avatar);
        image.style.display = "";
      } else {
        image.removeAttribute("href");
        image.style.display = "none";
      }
      placerLaBulle();
    },
  };
}
