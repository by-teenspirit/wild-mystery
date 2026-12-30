/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  module-arbre-genealogique.ts — l'onglet « Famille » d'une fiche
//
//  COUVERT PAR : outils/fiche-de-liens.mjs (le bloc « l'arbre »)
//
//  « Ce serait cool de rajouter la possibilité de faire un arbre
//  généalogique dans la fiche de liens », 30 décembre 2026 ; un onglet à
//  lui, des ronds avec image, et une seconde vue reliée aux arbres des
//  autres membres.
//
//  ── LE MESSAGE PUBLIÉ NE LE PORTE PAS ──────────────────────────────
//
//  L'onglet s'ajoute ici, à la lecture, depuis `arbre_de` (0209). Une
//  fiche déjà postée le gagne sans être republiée, et l'arbre suit
//  chaque enregistrement du carnet sans repasser par l'éditeur du
//  forum. Sans réponse de la base, la fiche reste ce qu'elle était.
//
//  Ce module dessine ; les décisions — rangées, côtés, repli, liaisons,
//  places des ronds — sont dans `src/navigateur/arbre-genealogique.ts`.
// ════════════════════════════════════════════════════════════════════

import {
  type Arbre,
  arbreDepuis,
  cadreDuClan,
  type Famille,
  familleDepuis,
  initiales,
  liaisonsDe,
  lignesDuClan,
  motCourtDeLaLiaison,
  motDeLaLiaison,
  placesDuClan,
  rangeesDeLArbre,
  type Rond,
} from "../../navigateur/arbre-genealogique.ts";
import { reprendreLesOnglets } from "./fiche-en-onglets.ts";

/** Appelle une fonction de la base et rend sa réponse, ou `null`. */
export type LireLaBase = (fonction: string, p: Record<string, unknown>) => Promise<unknown>;

const SVG = "http://www.w3.org/2000/svg";

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  classe = "",
  texte = "",
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  if (classe !== "") e.className = classe;
  if (texte !== "") e.textContent = texte;
  return e;
}

function icone(doc: Document): HTMLElement {
  return el(doc, "span", "wm-fdl__ic wm-fdl__ic--feuille");
}

function bulle(doc: Document, n: number): HTMLElement {
  return el(doc, "span", "wm-fdl__bulle", String(n));
}

// ── un rond ─────────────────────────────────────────────────────────

function rond(
  doc: Document,
  p: Rond,
  voir: (forumUserId: number, nom: string) => void,
): HTMLElement {
  const li = el(doc, "li", "wm-arbre__personne");
  if (p.lui) li.classList.add("wm-arbre__personne--lui");
  if (p.parti) li.classList.add("wm-arbre__personne--parti");
  const cadre = el(doc, "span", "wm-arbre__rond");
  if (p.image !== "") {
    const img = el(doc, "img");
    img.src = p.image;
    img.alt = "";
    img.loading = "lazy";
    cadre.append(img);
  } else {
    cadre.append(el(doc, "span", "wm-arbre__initiales", initiales(p.nom)));
  }
  const nom = el(doc, "span", "wm-arbre__nom");
  if (p.cible !== null) {
    const a = el(doc, "a", "", p.nom);
    a.href = `/u${p.cible}`;
    nom.append(a);
  } else {
    nom.textContent = p.nom;
  }
  if (p.parti) nom.append(" †");
  li.append(cadre, nom, el(doc, "span", "wm-arbre__place", p.etiquette));
  //  SON ARBRE À LUI, quand il en a un : il s'ouvre ici même.
  if (p.cible !== null && p.aUnArbre) {
    const b = el(doc, "button", "wm-arbre__son-arbre", "son arbre");
    b.type = "button";
    const cible = p.cible;
    b.addEventListener("click", () => voir(cible, p.nom));
    li.append(b);
  }
  return li;
}

/** La vue « Son arbre » : une rangée par génération, rangée par côté. */
export function dessinerLArbre(
  doc: Document,
  a: Arbre,
  voir: (forumUserId: number, nom: string) => void,
): HTMLElement {
  const tout = el(doc, "div", "wm-arbre__arbre");
  for (const r of rangeesDeLArbre(a)) {
    const gen = el(doc, "div", "wm-arbre__generation");
    if (r.serree) gen.classList.add("wm-arbre__generation--serree");
    const cotes = el(doc, "div", "wm-arbre__cotes");
    for (const c of r.cotes) {
      const cote = el(doc, "div", "wm-arbre__cote");
      if (c.titre !== "") cote.append(el(doc, "div", "wm-arbre__cote-titre", c.titre));
      const rang = el(doc, "ul", "wm-arbre__rang");
      for (const p of c.visibles) rang.append(rond(doc, p, voir));
      if (c.replies.length > 0) {
        const caches = c.replies.map((p) => {
          const li = rond(doc, p, voir);
          li.hidden = true;
          return li;
        });
        const plus = el(doc, "li", "wm-arbre__personne");
        const b = el(doc, "button", "wm-arbre__plus", `+ ${c.replies.length}`);
        b.type = "button";
        b.setAttribute("aria-label", `Voir les ${c.replies.length} autres`);
        b.addEventListener("click", () => {
          for (const li of caches) li.hidden = false;
          plus.remove();
        });
        plus.append(b);
        rang.append(...caches, plus);
      }
      cote.append(rang);
      cotes.append(cote);
    }
    gen.append(el(doc, "div", "wm-fdl__groupe-titre", r.titre), cotes);
    tout.append(gen);
  }
  return tout;
}

/** La vue « Sa famille sur le forum » : les ronds reliés, et la même
 *  chose en lignes pour un petit écran. */
export function dessinerLaFamille(
  doc: Document,
  f: Famille,
  centre: number,
  voir: (forumUserId: number, nom: string) => void,
): HTMLElement {
  const tout = el(doc, "div", "wm-clan__vue");
  const places = placesDuClan(f, centre);
  const noms = new Map(f.noeuds.map((n) => [n.forumUserId, n.pseudo]));
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("class", "wm-clan");
  //  LA BOÎTE TIENT JUSTE LES RONDS, à leur taille : une famille de
  //  trois ne s'étale pas sur toute la fiche.
  const cadre = cadreDuClan(places);
  svg.setAttribute("viewBox", `${cadre.x} ${cadre.y} ${cadre.largeur} ${cadre.hauteur}`);
  svg.style.width = `${cadre.largeur}px`;
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `La famille de ${noms.get(centre) ?? ""} sur le forum`);
  const s = <K extends string>(tag: K, attrs: Record<string, string | number>, texte = "") => {
    const e = doc.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    if (texte !== "") e.textContent = texte;
    return e;
  };
  for (const l of liaisonsDe(f)) {
    const a = places.get(l.a);
    const b = places.get(l.b);
    if (a === undefined || b === undefined) continue;
    svg.append(s("line", {
      class: l.accord ? "wm-clan__trait" : "wm-clan__trait wm-clan__trait--doute",
      x1: a.x,
      y1: a.y,
      x2: b.x,
      y2: b.y,
    }));
    const depuis = l.a === centre || l.b === centre ? centre : l.mots[0].de;
    const mot = s("text", {
      class: "wm-clan__mot",
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2 - 6,
      "text-anchor": "middle",
    }, motCourtDeLaLiaison(l, depuis));
    //  QUI L'A DIT, au survol : le mot posé reste court.
    mot.append(s("title", {}, motDeLaLiaison(l, depuis, noms)));
    svg.append(mot);
  }
  for (const n of f.noeuds) {
    const p = places.get(n.forumUserId);
    if (p === undefined) continue;
    const lui = n.forumUserId === centre;
    const r = lui ? 30 : 24;
    const g = s("g", { class: lui ? "wm-clan__noeud wm-clan__noeud--lui" : "wm-clan__noeud" });
    g.append(s("circle", { cx: p.x, cy: p.y, r }));
    if (n.avatar !== "") {
      const id = `wm-clan-${centre}-${n.forumUserId}`;
      const clip = s("clipPath", { id });
      clip.append(s("circle", { cx: p.x, cy: p.y, r: r - 2 }));
      g.append(clip);
      g.append(s("image", {
        href: n.avatar,
        x: p.x - r,
        y: p.y - r,
        width: r * 2,
        height: r * 2,
        "clip-path": `url(#${id})`,
        preserveAspectRatio: "xMidYMin slice",
      }));
    } else {
      g.append(
        s(
          "text",
          { class: "wm-clan__init", x: p.x, y: p.y + 5, "text-anchor": "middle" },
          initiales(n.pseudo),
        ),
      );
    }
    g.append(
      s(
        "text",
        { class: "wm-clan__nom", x: p.x, y: p.y + r + 16, "text-anchor": "middle" },
        n.pseudo,
      ),
    );
    //  UN CLIC SUR UN PERSONNAGE QUI A SON ARBRE L'OUVRE ICI.
    if (!lui && n.aUnArbre) {
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", `Voir l'arbre de ${n.pseudo}`);
      g.classList.add("wm-clan__noeud--ouvrable");
      const ouvrir = () => voir(n.forumUserId, n.pseudo);
      g.addEventListener("click", ouvrir);
      g.addEventListener("keydown", (e) => {
        const k = (e as KeyboardEvent).key;
        if (k === "Enter" || k === " ") {
          e.preventDefault();
          ouvrir();
        }
      });
    }
    svg.append(g);
  }
  //  AU TÉLÉPHONE, LES MÊMES LIAISONS EN LIGNES : un dessin rétréci à
  //  la largeur d'un écran ne se lit plus.
  const lignes = lignesDuClan(f, centre);
  const liste = el(doc, "div", "wm-clan__lignes");
  const ul = el(doc, "ul", "wm-clan__liste");
  for (const l of lignes.directes) ul.append(el(doc, "li", "", l));
  liste.append(ul);
  if (lignes.autres.length > 0) {
    const ul2 = el(doc, "ul", "wm-clan__liste wm-clan__liste--autres");
    for (const l of lignes.autres) ul2.append(el(doc, "li", "", l));
    liste.append(ul2);
  }
  const legende = el(doc, "p", "wm-clan__legende");
  legende.append(
    el(doc, "span", "wm-clan__l1"),
    "dit des deux côtés",
    el(doc, "span", "wm-clan__l2"),
    "un seul l'a dit, ou les deux ne disent pas pareil",
  );
  tout.append(
    svg,
    liste,
    legende,
    el(doc, "p", "wm-clan__legende", "Seulement les personnages joués."),
  );
  return tout;
}

// ── l'onglet ────────────────────────────────────────────────────────

/** Ajoute l'onglet « Famille » à une fiche publiée, si son personnage
 *  a un arbre montré. Rend vrai s'il a été posé. */
export async function poserLaFamille(
  fiche: HTMLElement,
  forumUserId: number,
  lire: LireLaBase,
  ancre = "",
  suivreLAncre = false,
): Promise<boolean> {
  if (fiche.querySelector('[data-wm-panneau="famille"]') !== null) return false;
  const doc = fiche.ownerDocument;
  const [brutArbre, brutFamille] = await Promise.all([
    lire("arbre_de", { forumUserId }).catch(() => null),
    lire("famille_sur_le_forum", { forumUserId }).catch(() => null),
  ]);
  const arbre = arbreDepuis(brutArbre);
  if (arbre === null) return false;
  const famille = familleDepuis(brutFamille);
  if (fiche.querySelector('[data-wm-panneau="famille"]') !== null) return false;

  const panneau = el(doc, "div", "wm-fdl__panneau");
  panneau.dataset.wmPanneau = "famille";
  const bloc = el(doc, "div", "wm-fdl__bloc wm-arbre");
  const titre = el(doc, "div", "wm-fdl__titre");
  titre.append(
    icone(doc),
    el(doc, "span", "", "Mon arbre"),
    bulle(doc, arbre.personnes.length),
  );
  bloc.append(titre);

  const scene = el(doc, "div", "wm-arbre__scene");
  //  ── SAUTER À L'ARBRE D'UN AUTRE, ET REVENIR ─────────────────────
  const voir = async (autre: number, nom: string) => {
    const lu = arbreDepuis(await lire("arbre_de", { forumUserId: autre }).catch(() => null));
    if (lu === null) return;
    const retour = el(
      doc,
      "button",
      "wm-arbre__retour",
      `← Revenir à l'arbre de ${arbre.pseudo}`,
    );
    retour.type = "button";
    retour.addEventListener("click", () => montrer("arbre"));
    scene.replaceChildren(
      retour,
      el(doc, "p", "wm-arbre__chez", `L'arbre de ${lu.pseudo || nom}`),
      dessinerLArbre(doc, lu, voir),
    );
    vues?.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", "false"));
  };

  let vues: HTMLElement | null = null;
  const montrer = (vue: "arbre" | "famille") => {
    scene.replaceChildren(
      vue === "famille" && famille !== null
        ? dessinerLaFamille(doc, famille, forumUserId, voir)
        : dessinerLArbre(doc, arbre, voir),
    );
    vues?.querySelectorAll<HTMLElement>("button").forEach((b) =>
      b.setAttribute("aria-selected", String(b.dataset.wmVue === vue))
    );
  };

  //  LE BOUTON DES DEUX VUES n'est là que si la famille jouée existe :
  //  un arbre fait seulement de PNJ n'a pas de seconde vue.
  if (famille !== null) {
    vues = el(doc, "div", "wm-arbre__vues");
    vues.setAttribute("role", "group");
    vues.setAttribute("aria-label", "Vue de l'arbre");
    for (const [cle, mot] of [["arbre", "Son arbre"], ["famille", "Sa famille sur le forum"]]) {
      const b = el(doc, "button", "wm-arbre__vue", mot);
      b.type = "button";
      b.dataset.wmVue = cle;
      b.addEventListener("click", () => montrer(cle as "arbre" | "famille"));
      vues.append(b);
    }
    bloc.append(vues);
  }
  bloc.append(scene);
  panneau.append(bloc);
  montrer("arbre");

  const barre = fiche.querySelector<HTMLElement>(".wm-fdl__onglets");
  const corps = fiche.querySelector<HTMLElement>(".wm-fdl__corps") ?? fiche;
  const avantRp = corps.querySelector('[data-wm-panneau="rp"]');
  if (avantRp !== null) avantRp.before(panneau);
  else corps.append(panneau);
  //  UNE FICHE « À LA SUITE » n'a pas de barre : l'arbre se lit à la
  //  suite, avec son titre.
  if (barre === null) return true;
  const onglet = el(doc, "span", "wm-fdl__onglet");
  onglet.dataset.wmVers = "famille";
  onglet.append(icone(doc), el(doc, "span", "", "Famille"), bulle(doc, arbre.personnes.length));
  const ongletRp = barre.querySelector('[data-wm-vers="rp"]');
  if (ongletRp !== null) ongletRp.before(onglet);
  else barre.append(onglet);
  reprendreLesOnglets(fiche, ancre, suivreLAncre);
  return true;
}

/** Le numéro de membre de l'auteur du message qui porte la fiche. */
export function auteurDeLaFiche(fiche: HTMLElement): number | null {
  const post = fiche.closest(".post");
  const lien = post?.querySelector('.postprofile-name a[href*="/u"]')?.getAttribute("href") ??
    "";
  const n = Number(/\/u(\d+)/.exec(lien)?.[1] ?? NaN);
  return Number.isInteger(n) && n > 0 ? n : null;
}
