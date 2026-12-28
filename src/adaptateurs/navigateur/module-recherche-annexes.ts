/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-recherche-annexes.ts
//
//  COUVERT PAR : outils/sommaire.mjs — la recherche ouverte, filtrée, et suivie jusqu'au paragraphe.
//
//  La recherche dans les annexes : un bouton en tête du sommaire, une
//  grande barre sous l'introduction, la touche « / », une fenêtre, et
//  l'arrivée au bon paragraphe.
//
//  ── ON NE LA VOYAIT PAS ─────────────────────────────────────────────
//
//  « Rend la recherche plus visible dans les annexes », 28 décembre.
//  Le bouton du sommaire se lisait comme une entrée de plus, et au
//  téléphone il dormait dans le tiroir. La barre sous le chapô se voit
//  en arrivant, sur tous les écrans ; le bouton du sommaire a pris la
//  forme d'un champ.
//
//  ── ELLE LIT LE FORUM, PAS LE DÉPÔT ─────────────────────────────────
//
//  Une annexe se corrige aussi directement dans le panneau : relevé le
//  28 décembre, la 01 en ligne est écrite quand celle du dépôt est
//  encore le remplissage. Un index construit ici enverrait vers des
//  phrases que personne n'a publiées. Les quinze pages sont donc
//  demandées au forum, ensemble, À LA PREMIÈRE OUVERTURE : 0,7 seconde
//  mesurée, et rien du tout pour qui ne cherche pas.
// ════════════════════════════════════════════════════════════════════

import { type Sommaire, sommaireDepuis } from "../../navigateur/annexes.ts";
import {
  ancreDe,
  type Arrivee,
  arriveeDepuis,
  type Bloc,
  chercher,
  clefDuTitre,
  type Groupe,
  type Mode,
  type Morceau,
  type PageLue,
  placesDans,
  type Requete,
  type Resultat,
} from "../../navigateur/recherche-annexes.ts";
import { ouvrirLesReplisAutour } from "./module-telephone.ts";

const TITRES = "h1, h2, h3, h4";
const MUETS =
  "script, style, svg, template, nav, noscript, button, [hidden], .wm-suivante, .wm-annexe__surtitre, .wm-rech-barre";

/** Les exemples sous la barre : chacun trouve quelque chose, le banc
 *  (`outils/sommaire.mjs`) le vérifie. */
export const EXEMPLES: readonly string[] = ["Poké Ball", "palier 2", "pension", "chromatique"];

/** La loupe, dessinée : une police d'icônes n'est pas chargée sur
 *  les pages d'annexes. */
function loupe(doc: Document, taille: number): SVGSVGElement {
  const ns = "http://www.w3.org/2000/svg";
  const svg = doc.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(taille));
  svg.setAttribute("height", String(taille));
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2.4");
  svg.setAttribute("stroke-linecap", "round");
  const rond = doc.createElementNS(ns, "circle");
  rond.setAttribute("cx", "11");
  rond.setAttribute("cy", "11");
  rond.setAttribute("r", "7");
  const manche = doc.createElementNS(ns, "path");
  manche.setAttribute("d", "m20 20-3.5-3.5");
  svg.append(rond, manche);
  return svg;
}
const EN_LIGNE = new Set(["A", "EM", "STRONG", "B", "I", "U", "S", "SUP", "SUB", "SMALL"]);

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Le texte de la page, un bloc par titre. */
export function lireLesBlocs(page: Document): readonly Bloc[] {
  const corps = page.querySelector(".wm-annexe__corps");
  if (corps === null) return [];
  const blocs: { titre: string; chemin: string[]; texte: string; rang: number }[] = [];
  const parents: { niveau: number; titre: string }[] = [];
  const rangs = new Map<string, number>();

  const visiter = (n: Node): void => {
    if (n.nodeType === Node.TEXT_NODE) {
      if (blocs.length > 0) blocs[blocs.length - 1].texte += n.textContent ?? "";
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const e = n as Element;
    if (e.matches(MUETS)) return;
    if (e.matches(TITRES)) {
      const titre = (e.textContent ?? "").replace(/\s+/g, " ").trim();
      if (titre === "") return;
      const niveau = Number(e.tagName[1]);
      while (parents.length > 0 && parents[parents.length - 1].niveau >= niveau) parents.pop();
      const clef = clefDuTitre(titre);
      const rang = rangs.get(clef) ?? 0;
      rangs.set(clef, rang + 1);
      blocs.push({
        titre,
        //  Le titre de la page est déjà celui du groupe de résultats.
        chemin: parents.filter((p) => p.niveau > 1).map((p) => p.titre),
        texte: "",
        rang,
      });
      parents.push({ niveau, titre });
      return;
    }
    //  DEUX CASES VOISINES SONT DEUX MOTS : « Eau » et « Combat » collés
    //  dans le HTML donneraient « EauCombat », introuvable.
    const bord = EN_LIGNE.has(e.tagName) ? "" : " ";
    if (blocs.length > 0) blocs[blocs.length - 1].texte += bord;
    for (const enfant of Array.from(e.childNodes)) visiter(enfant);
    if (blocs.length > 0) blocs[blocs.length - 1].texte += bord;
  };
  for (const enfant of Array.from(corps.childNodes)) visiter(enfant);
  return blocs.map((b) => ({
    ...b,
    texte: b.texte.replace(/\s+/g, " ").replace(/ ([.,)])/g, "$1").trim(),
  }));
}

type Lecture = { readonly pages: readonly PageLue[]; readonly manquantes: number };

async function lireLesAnnexes(
  sommaire: Sommaire,
  lire: (adresse: string) => Promise<string>,
): Promise<Lecture> {
  const entrees = sommaire.sections.flatMap((s) => s.entrees);
  let manquantes = 0;
  const pages = await Promise.all(entrees.map(async (e): Promise<PageLue> => {
    if (e.adresse === null) return { slug: e.slug, blocs: [] };
    try {
      const page = new DOMParser().parseFromString(await lire(e.adresse), "text/html");
      const blocs = lireLesBlocs(page);
      if (blocs.length === 0) manquantes++;
      return { slug: e.slug, blocs };
    } catch {
      manquantes++;
      return { slug: e.slug, blocs: [] };
    }
  }));
  return { pages, manquantes };
}

// ── l'arrivée ───────────────────────────────────────────────────────

const NOM = "wm-trouve";

/** Surligne sans toucher à la page : envelopper les mots dans une balise
 *  casserait les cases en flexbox. Un navigateur qui ne connaît pas
 *  `CSS.highlights` arrive au bon endroit, sans la couleur. */
function surligner(doc: Document, titre: Element, a: Arrivee): void {
  const fenetre = doc.defaultView as (Window & typeof globalThis) | null;
  if (fenetre?.CSS?.highlights === undefined || fenetre.Highlight === undefined) return;
  fenetre.CSS.highlights.delete(NOM);
  const corps = titre.closest(".wm-annexe__corps");
  if (corps === null || a.mots === "") return;
  const portees: Range[] = [];
  let dedans = false;
  const marche = doc.createTreeWalker(corps, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = marche.nextNode(); n !== null; n = marche.nextNode()) {
    if (n.nodeType === Node.ELEMENT_NODE) {
      if (!(n as Element).matches(TITRES)) continue;
      if (dedans) break;
      dedans = n === titre;
      continue;
    }
    if (!dedans || n.parentElement?.closest("script, style, svg, button") !== null) continue;
    for (const [debut, fin] of placesDans(n.textContent ?? "", a.mots, a.mode)) {
      const portee = doc.createRange();
      portee.setStart(n, debut);
      portee.setEnd(n, fin);
      portees.push(portee);
      //  Le mot peut être dans un bloc replié plus bas que son titre :
      //  un type de « La maîtrise des types », au téléphone.
      ouvrirLesReplisAutour(n.parentElement);
    }
  }
  if (portees.length > 0) fenetre.CSS.highlights.set(NOM, new fenetre.Highlight(...portees));
}

/** Mène au bloc que l'adresse demande : ouvre l'onglet et le repli qui le
 *  cachent, y descend, et surligne. */
export function allerAuPassage(doc: Document, ancre: string): boolean {
  const a = arriveeDepuis(ancre);
  if (a === null) return false;
  const memes = [...doc.querySelectorAll<HTMLElement>(".wm-annexe__corps :is(h1, h2, h3, h4)")]
    .filter((t) => clefDuTitre(t.textContent ?? "") === a.clef);
  const titre = memes[a.rang] ?? memes[0];
  if (titre === undefined) return false;

  //  DU DEHORS VERS LE DEDANS : un onglet peut en contenir un autre.
  const onglets: HTMLElement[] = [];
  for (let n: HTMLElement | null = titre; n !== null; n = n.parentElement) {
    if (n.hidden && n.dataset.wmSousOnglet !== undefined) onglets.unshift(n);
  }
  for (const o of onglets) {
    doc.getElementById(o.getAttribute("aria-labelledby") ?? "")?.click();
  }
  ouvrirLesReplisAutour(titre);
  surligner(doc, titre, a);
  //  LE TITRE D'UN ONGLET EST MASQUÉ, son bouton le dit déjà : on
  //  descend alors à la section.
  const cible = titre.getClientRects().length > 0
    ? titre
    : titre.closest<HTMLElement>("[data-wm-sous-onglet]") ?? titre;
  cible.classList.add("wm-passage");
  cible.tabIndex = -1;
  cible.focus({ preventScroll: true });
  cible.scrollIntoView({ block: "start" });
  return true;
}

// ── la fenêtre ──────────────────────────────────────────────────────

const VUS = 4;

function morceaux(doc: Document, hote: HTMLElement, ms: readonly Morceau[]): void {
  for (const m of ms) {
    hote.appendChild(
      m.trouve ? element(doc, "mark", "wm-rech__mot", m.texte) : doc.createTextNode(m.texte),
    );
  }
}

function resultatEnDOM(doc: Document, g: Groupe, r: Resultat, q: Requete): HTMLElement {
  const li = element(doc, "li", "wm-rech__resultat");
  const a = element(doc, "a", "wm-rech__lien") as HTMLAnchorElement;
  a.href = g.adresse + ancreDe(r.bloc, q);
  if (r.bloc.chemin.length > 0) {
    a.appendChild(element(doc, "span", "wm-rech__chemin", r.bloc.chemin.join(" › ")));
  }
  const titre = element(doc, "span", "wm-rech__titre");
  morceaux(doc, titre, r.titre);
  a.appendChild(titre);
  if (r.extrait.length > 0) {
    const extrait = element(doc, "span", "wm-rech__extrait");
    morceaux(doc, extrait, r.extrait);
    a.appendChild(extrait);
  }
  li.appendChild(a);
  return li;
}

function groupeEnDOM(doc: Document, g: Groupe, q: Requete): HTMLElement {
  const bloc = element(doc, "section", "wm-rech__groupe");
  const tete = element(doc, "h3", "wm-rech__annexe", `${g.numero} · ${g.titre}`);
  tete.appendChild(element(doc, "span", "wm-rech__nombre", String(g.resultats.length)));
  bloc.appendChild(tete);
  const liste = element(doc, "ul", "wm-rech__liste");
  for (const r of g.resultats.slice(0, VUS)) liste.appendChild(resultatEnDOM(doc, g, r, q));
  bloc.appendChild(liste);
  const reste = g.resultats.slice(VUS);
  if (reste.length > 0) {
    const mot = reste.length === 1
      ? "Voir l'autre passage"
      : `Voir les ${reste.length} autres passages`;
    const plus = element(doc, "button", "wm-rech__plus", mot) as HTMLButtonElement;
    plus.type = "button";
    plus.addEventListener("click", () => {
      const lignes = reste.map((r) => resultatEnDOM(doc, g, r, q));
      liste.append(...lignes);
      plus.remove();
      lignes[0].querySelector("a")?.focus();
    });
    bloc.appendChild(plus);
  }
  return bloc;
}

function choix(
  doc: Document,
  options: readonly (readonly [string, string])[],
): HTMLOptionElement[] {
  return options.map(([valeur, texte]) => {
    const o = doc.createElement("option");
    o.value = valeur;
    o.textContent = texte;
    return o;
  });
}

function champ(doc: Document, nom: string, controle: HTMLElement): HTMLElement {
  const l = element(doc, "label", "wm-rech__champ");
  l.appendChild(element(doc, "span", "wm-rech__etiquette", nom));
  controle.classList.add("wm-rech__controle");
  l.appendChild(controle);
  return l;
}

export type Dependances = {
  readonly doc: Document;
  /** Le contenu de `data/annexes.json`, déjà décodé. */
  readonly donnees: unknown;
  /** Une page du forum, en texte. Lève si elle ne répond pas. */
  readonly lire: (adresse: string) => Promise<string>;
};

/** Pose le bouton dans le sommaire, la barre sous le chapô et la
 *  touche « / ». La fenêtre se construit à la première ouverture. */
export function poserLaRechercheDesAnnexes({ doc, donnees, lire }: Dependances): boolean {
  const entete = doc.querySelector("[data-wm-sommaire] .wm-annexe__entete");
  if (entete === null || doc.querySelector(".wm-rech-ouvrir") !== null) return false;
  const sommaire = sommaireDepuis(donnees);

  let ouvrirLaFenetre: ((texte?: string) => void) | null = null;
  const ouvrir = (texte?: string): void => {
    ouvrirLaFenetre ??= construire(doc, sommaire, lire);
    ouvrirLaFenetre(texte);
  };

  //  ── 1 · LE BOUTON DU SOMMAIRE, en forme de champ ──────────────────
  const bouton = element(doc, "button", "wm-rech-ouvrir") as HTMLButtonElement;
  bouton.type = "button";
  bouton.setAttribute("aria-haspopup", "dialog");
  bouton.setAttribute("aria-label", "Rechercher dans les annexes");
  const touche = element(doc, "kbd", "wm-rech-ouvrir__touche", "/");
  touche.setAttribute("aria-hidden", "true");
  bouton.append(
    loupe(doc, 16),
    element(doc, "span", "wm-rech-ouvrir__texte", "Rechercher…"),
    touche,
  );
  bouton.addEventListener("click", () => ouvrir());
  entete.after(bouton);

  //  ── 2 · LA BARRE SOUS L'INTRODUCTION ──────────────────────────────
  //
  //  APRÈS LE CHAPÔ, ou après le titre quand l'annexe n'en a pas (deux
  //  sur vingt-trois). C'est l'endroit où l'œil arrive, et le seul qui
  //  existe aussi au téléphone sans ouvrir le tiroir.
  const ancre = doc.querySelector(".wm-annexe__corps .wm-annexe__chapo") ??
    doc.querySelector(".wm-annexe__corps .wm-annexe__titre");
  if (ancre !== null) {
    const bloc = element(doc, "div", "wm-rech-barre");
    const barre = element(doc, "button", "wm-rech-barre__champ") as HTMLButtonElement;
    barre.type = "button";
    barre.setAttribute("aria-haspopup", "dialog");
    barre.setAttribute("aria-label", "Rechercher dans les annexes");
    const invite = element(
      doc,
      "span",
      "wm-rech-barre__invite",
      "Une règle, un objet, un lieu, un pokémon…",
    );
    invite.setAttribute("aria-hidden", "true");
    const go = element(doc, "span", "wm-rech-barre__go", "Rechercher");
    go.setAttribute("aria-hidden", "true");
    barre.append(loupe(doc, 20), invite, go);
    barre.addEventListener("click", () => ouvrir());

    const exemples = element(doc, "div", "wm-rech-barre__exemples");
    exemples.setAttribute("role", "group");
    exemples.setAttribute("aria-label", "Exemples de recherche");
    exemples.appendChild(element(doc, "span", "wm-rech-barre__essaie", "Essaie :"));
    for (const mot of EXEMPLES) {
      const puce = element(doc, "button", "wm-rech-barre__exemple", mot) as HTMLButtonElement;
      puce.type = "button";
      puce.addEventListener("click", () => ouvrir(mot));
      exemples.appendChild(puce);
    }
    bloc.append(barre, exemples);
    ancre.after(bloc);
  }

  //  ── 3 · LA TOUCHE « / » ───────────────────────────────────────────
  //
  //  JAMAIS PENDANT QU'ON ÉCRIT : un « / » tapé dans un champ reste un
  //  « / ». Ni avec Ctrl, Alt ou Cmd, qui sont à quelqu'un d'autre.
  doc.addEventListener("keydown", (e) => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const cible = e.target as HTMLElement | null;
    if (
      cible !== null &&
      (cible.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName))
    ) return;
    if (doc.querySelector("dialog[open]") !== null) return;
    e.preventDefault();
    ouvrir();
  });
  return true;
}

function construire(
  doc: Document,
  sommaire: Sommaire,
  lire: (adresse: string) => Promise<string>,
): (texte?: string) => void {
  const fenetre = element(doc, "dialog", "wm-rech") as HTMLDialogElement;
  fenetre.setAttribute("aria-labelledby", "wm-rech-titre");

  const tete = element(doc, "div", "wm-rech__tete");
  const titre = element(doc, "h2", "wm-rech__enseigne", "Rechercher dans les annexes");
  titre.id = "wm-rech-titre";
  const fermer = element(doc, "button", "wm-rech__fermer", "✕") as HTMLButtonElement;
  fermer.type = "button";
  fermer.setAttribute("aria-label", "Fermer la recherche");
  fermer.addEventListener("click", () => fenetre.close());
  tete.append(titre, fermer);

  const form = element(doc, "form", "wm-rech__form") as HTMLFormElement;
  const mots = doc.createElement("input");
  //  PAS `type="search"` : la touche Échap y vide le champ au lieu de
  //  fermer la fenêtre.
  mots.type = "text";
  mots.enterKeyHint = "search";
  mots.placeholder = "œuf, pension, palier 2…";
  mots.autocomplete = "off";
  mots.setAttribute("aria-label", "Mots à chercher");
  mots.className = "wm-rech__controle wm-rech__mots";

  const mode = doc.createElement("select");
  mode.append(...choix(doc, [
    ["tous", "Tous les mots"],
    ["un", "Au moins un mot"],
    ["phrase", "L'expression exacte"],
  ]));
  const ou = doc.createElement("select");
  ou.append(...choix(doc, [["", "Titres et textes"], ["titres", "Titres seulement"]]));
  const dans = doc.createElement("select");
  dans.append(...choix(doc, [["", "Toutes"]]));
  for (const s of sommaire.sections) {
    const g = doc.createElement("optgroup");
    g.label = s.titre;
    g.append(...choix(doc, [
      [`section:${s.titre}`, `Toute la partie « ${s.titre} »`],
      ...s.entrees.filter((e) => e.adresse !== null).map((e) =>
        [`page:${e.slug}`, `${e.numero} · ${e.titre}`] as const
      ),
    ]));
    dans.append(g);
  }
  const sans = doc.createElement("input");
  sans.type = "text";
  sans.autocomplete = "off";

  const filtres = element(doc, "div", "wm-rech__filtres");
  filtres.append(
    champ(doc, "Trouver", mode),
    champ(doc, "Chercher dans", ou),
    champ(doc, "Annexe", dans),
    champ(doc, "Sans ces mots", sans),
  );
  form.append(mots, filtres);

  const etat = element(doc, "p", "wm-rech__etat");
  etat.setAttribute("role", "status");
  const sortie = element(doc, "div", "wm-rech__resultats");
  fenetre.append(tete, form, etat, sortie);
  (doc.querySelector("#modernbb") ?? doc.body).appendChild(fenetre);

  let lecture: Lecture | null = null;
  let enCours = false;
  const lancer = (): void => {
    if (enCours) return;
    enCours = true;
    lireLesAnnexes(sommaire, lire).then((l) => {
      lecture = l;
      enCours = false;
      montrer();
    });
  };

  const montrer = (): void => {
    sortie.textContent = "";
    const q: Requete = {
      mots: mots.value,
      mode: mode.value as Mode,
      sans: sans.value,
      titresSeuls: ou.value === "titres",
      dans: dans.value,
    };
    if (q.mots.trim() === "") {
      etat.textContent =
        "Tape un ou plusieurs mots. Les accents et les pluriels ne comptent pas.";
      return;
    }
    if (lecture === null) {
      etat.textContent = "Lecture des annexes…";
      return;
    }
    const groupes = chercher(lecture.pages, sommaire, q);
    const total = groupes.reduce((n, g) => n + g.resultats.length, 0);
    const manque = lecture.manquantes === 0
      ? ""
      : lecture.manquantes === 1
      ? " Une annexe n'a pas pu être lue."
      : ` ${lecture.manquantes} annexes n'ont pas pu être lues.`;
    etat.textContent =
      (total === 0
        ? "Aucun passage trouvé. Essaie avec moins de mots, ou enlève un filtre."
        : `${total} passage${total > 1 ? "s" : ""} dans ${groupes.length} annexe${
          groupes.length > 1 ? "s" : ""
        }.`) + manque;
    for (const g of groupes) sortie.appendChild(groupeEnDOM(doc, g, q));
    sortie.scrollTop = 0;
  };

  form.addEventListener("input", montrer);
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    montrer();
  });
  //  Un clic sur le voile vise le `dialog` lui-même.
  fenetre.addEventListener("click", (e) => {
    if (e.target === fenetre) fenetre.close();
  });
  sortie.addEventListener("click", (e) => {
    const lien = (e.target as Element).closest<HTMLAnchorElement>("a.wm-rech__lien");
    const souris = e as MouseEvent;
    if (lien === null || souris.ctrlKey || souris.metaKey || souris.shiftKey) return;
    //  DANS LA PAGE QU'ON LIT, l'adresse ne change que d'ancre : le
    //  navigateur ne recharge rien, on y va donc soi-même.
    if (lien.pathname !== doc.location.pathname) return;
    e.preventDefault();
    fenetre.close();
    const racine = doc.querySelector("#modernbb");
    if (racine?.classList.contains("wm-tiroir-ouvert")) {
      doc.querySelector<HTMLElement>('[data-wm-bas="sommaire"]')?.click();
    }
    allerAuPassage(doc, lien.hash);
    doc.defaultView?.history.replaceState(null, "", lien.hash);
  });

  return (texte?: string) => {
    //  UN EXEMPLE CLIQUÉ arrive déjà tapé.
    if (texte !== undefined) mots.value = texte;
    //  UNE LECTURE RATÉE SE RETENTE à l'ouverture suivante.
    if (lecture === null || lecture.manquantes > 0) lancer();
    montrer();
    fenetre.showModal();
    mots.focus();
    mots.select();
  };
}
