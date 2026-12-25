/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-vie.ts
//
//  COUVERT PAR : outils/accueil.mjs
//
//  L'encart « La vie de Rhode », sur l'accueil : la dernière activité
//  sur une photo, et les autres du jour ou de la veille en liste à côté.
//
//  ── LE POKÉMON EST DANS UNE BULLE ───────────────────────────────────
//
//  « Essaye de mettre le pokémon dans une bulle pour le rendre plus
//  visible » — 25 décembre. Un sprite de cinquante pixels se perdait sur
//  la photo. Sans Pokémon, c'est la personne qui est dans la bulle.
//
//  ── TROIS TAILLES, SELON LA JOURNÉE ─────────────────────────────────
//
//  À partir de trois activités, la grande photo et la liste. En dessous,
//  des lignes seulement : une grande carte pour une seule nouvelle
//  « c'est très gros ».
//
//  ── AVANT LES FORUMS, DEPUIS LE 24 DÉCEMBRE ─────────────────────────
//
//  « Je me demande si c'est pas un peu bas pour le forum. » Il suivait la
//  dernière catégorie, archives comprises : personne ne descendait
//  jusque-là. Il précède maintenant la première, et il se replie en une
//  ligne pour qui vient d'abord chercher un forum.
//
//  ── IL NE SE POSE PAS S'IL N'Y A JAMAIS RIEN EU ─────────────────────
//
//  Et un jour calme ne ment pas : on ouvre sur hier, ou on montre la
//  dernière activité avec sa date. Jamais « aujourd'hui » sur une ligne
//  d'il y a seize jours.
//
//  **Tout passe par `textContent`.** Un pseudo vient d'un joueur.
// ════════════════════════════════════════════════════════════════════

import {
  groupeAccueillant,
  heureDite,
  initiales,
  type Jour,
  type LigneDeVie,
  paysage,
  phraseDeVie,
  quandDit,
  resteDit,
  type VieDuJour,
  vieDuJour,
} from "../../navigateur/vie.ts";
import { estOuvert, retenirLePli } from "./plis.ts";

/** Les chemins de l'index, et eux seuls.
 *
 *  Une liste de sujets et un sujet portent des blocs qui ressemblent à
 *  ceux de l'index : on reconnaît la page à son adresse. */
export function estLIndex(chemin: string): boolean {
  return /^\/(forum)?$/.test(chemin) || /^\/index\.(htm|php)$/.test(chemin);
}

/** Le point d'insertion : la première catégorie. */
export function ancreDeLIndex(doc: Document): Element | null {
  return doc.querySelector(".forabg, .forumbg");
}

/** Au-delà, un bouton montre le reste : un jour chargé ne doit pas
 *  repousser les forums de trois écrans. */
const AU_PLUS = 4;

/** À partir de combien d'activités la dernière se montre en grand. */
const EN_GRAND = 3;

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  balise: K,
  classe: string,
  texte?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

export type Dependances = {
  readonly doc: Document;
  readonly lire: () => Promise<unknown>;
  readonly spriteDe: (especeId: number, chromatique: boolean) => string | null;
  /** La photo d'un lieu, et le Pokémon d'un groupe ; `null` sans dépôt. */
  readonly photoDe: (lieu: string) => string | null;
  readonly groupeDe: (groupe: string) => string | null;
  readonly maintenant?: () => Date;
};

/** L'image du personnage, ou ses initiales — aussi quand l'adresse de
 *  l'image ne répond plus. */
function visage(doc: Document, l: LigneDeVie, classe: string): HTMLElement {
  const rond = el(doc, "span", classe);
  rond.setAttribute("aria-hidden", "true");
  const lettres = () => rond.replaceChildren(doc.createTextNode(initiales(l.pseudo)));
  if (l.avatar === null) {
    lettres();
    return rond;
  }
  const img = el(doc, "img", "wm-vie__avatar");
  img.alt = "";
  img.loading = "lazy";
  img.referrerPolicy = "no-referrer";
  img.addEventListener("error", lettres);
  img.src = l.avatar;
  rond.append(img);
  return rond;
}

function image(doc: Document, classe: string, src: string): HTMLImageElement {
  const img = el(doc, "img", classe);
  img.alt = "";
  img.loading = "lazy";
  img.addEventListener("error", () => img.remove());
  img.src = src;
  return img;
}

function instant(doc: Document, l: LigneDeVie, classe: string, dit: string): HTMLElement {
  const t = el(doc, "time", classe, dit);
  t.dateTime = l.quand.toISOString();
  t.title = l.quand.toLocaleString("fr-FR");
  return t;
}

function lien(doc: Document, l: LigneDeVie, classe: string): HTMLAnchorElement | null {
  const p = phraseDeVie(l);
  if (p.lien === null) return null;
  const a = el(doc, "a", classe, p.lien.mot);
  a.href = p.lien.adresse;
  return a;
}

/** La photo du lieu, la bulle posée dessus, et qui, en petit. Décorative :
 *  la phrase à côté dit tout. */
function scene(d: Dependances, l: LigneDeVie): HTMLElement {
  const { doc } = d;
  const boite = el(doc, "span", "wm-vie__scene");
  boite.setAttribute("aria-hidden", "true");
  const photo = d.photoDe(paysage(l));
  if (photo !== null) boite.append(image(doc, "wm-vie__photo", photo));
  const groupe = groupeAccueillant(l);
  const [classe, src] = l.especeId !== null
    ? ["wm-vie__sprite", d.spriteDe(l.especeId, l.chromatique)]
    : ["wm-vie__groupe", groupe === null ? null : d.groupeDe(groupe)];
  if (src === null) {
    boite.append(visage(doc, l, "wm-vie__bulle"));
    return boite;
  }
  const bulle = el(doc, "span", "wm-vie__bulle");
  bulle.append(image(doc, classe, src));
  boite.append(bulle, visage(doc, l, "wm-vie__visage"));
  return boite;
}

/** Le lieu fait partie de la phrase quand le lien, lui, dit le geste. */
const phraseEntiere = (l: LigneDeVie): string => {
  const { dit } = phraseDeVie(l);
  return / :$/.test(dit) && l.lieu !== null ? `${dit} ${l.lieu}.` : dit;
};

function geste(doc: Document, l: LigneDeVie): HTMLAnchorElement | null {
  const a = lien(doc, l, "wm-vie__lien");
  if (a !== null) a.textContent = phraseDeVie(l).geste;
  return a;
}

function enLigne(d: Dependances, l: LigneDeVie): HTMLElement {
  const { doc } = d;
  const li = el(doc, "li", "wm-vie__ligne");
  const phrase = el(doc, "span", "wm-vie__phrase");
  phrase.append(el(doc, "b", "wm-vie__qui", l.pseudo), ` ${phraseDeVie(l).dit} `);
  const a = lien(doc, l, "wm-vie__lien");
  if (a !== null) phrase.append(a);
  li.append(scene(d, l), phrase, instant(doc, l, "wm-vie__heure", heureDite(l.quand)));
  return li;
}

/** Une activité d'un jour calme : une ligne, un peu plus haute, avec sa
 *  date et son geste au bout. */
function auCalme(d: Dependances, l: LigneDeVie, maintenant: Date): HTMLElement {
  const { doc } = d;
  const li = el(doc, "li", "wm-vie__ligne wm-vie__ligne--calme");
  const phrase = el(doc, "span", "wm-vie__phrase");
  phrase.append(
    el(doc, "b", "wm-vie__qui", l.pseudo),
    ` ${phraseEntiere(l)}`,
    instant(doc, l, "wm-vie__quand", quandDit(l.quand, maintenant)),
  );
  li.append(scene(d, l), phrase);
  const a = geste(doc, l);
  if (a !== null) li.append(a);
  return li;
}

function laUne(d: Dependances, l: LigneDeVie, maintenant: Date): HTMLElement {
  const { doc } = d;
  const carte = el(doc, "article", "wm-vie__une");
  const phrase = el(doc, "p", "wm-vie__une-phrase", `${l.pseudo} ${phraseEntiere(l)}`);
  const bas = el(doc, "p", "wm-vie__quand");
  bas.append(instant(doc, l, "wm-vie__date", quandDit(l.quand, maintenant)));
  const a = geste(doc, l);
  if (a !== null) bas.append(a);
  carte.append(scene(d, l), phrase, bas);
  return carte;
}

function liste(doc: Document, lignes: readonly HTMLElement[]): HTMLElement {
  const ul = el(doc, "ul", "wm-vie__lignes");
  ul.append(...lignes);
  return ul;
}

const SVG = "http://www.w3.org/2000/svg";

function chevron(doc: Document): SVGSVGElement {
  const s = doc.createElementNS(SVG, "svg");
  s.setAttribute("viewBox", "0 0 16 16");
  s.setAttribute("aria-hidden", "true");
  const p = doc.createElementNS(SVG, "path");
  p.setAttribute("d", "M3 10l5-5 5 5");
  p.setAttribute("fill", "none");
  p.setAttribute("stroke", "currentColor");
  p.setAttribute("stroke-width", "1.7");
  p.setAttribute("stroke-linecap", "round");
  p.setAttribute("stroke-linejoin", "round");
  s.append(p);
  return s;
}

function dessiner(d: Dependances, vie: VieDuJour, maintenant: Date): HTMLElement {
  const { doc } = d;
  let ouvert = estOuvert("vie", true);
  let jour: Jour | null = vie.ouvre;

  const encart = el(doc, "section", "wm-vie");
  encart.setAttribute("aria-label", "La vie de Rhode");
  const tete = el(doc, "div", "wm-vie__tete");
  const mots = el(doc, "div", "wm-vie__mots");
  const dit = el(doc, "p", "wm-vie__dit");
  mots.append(el(doc, "h2", "wm-vie__titre", "La vie de Rhode"), dit);
  const onglets = el(doc, "div", "wm-vie__onglets");
  onglets.setAttribute("role", "group");
  onglets.setAttribute("aria-label", "Choisir le jour");
  const plier = el(doc, "button", "wm-vie__plier");
  plier.type = "button";
  plier.setAttribute("aria-controls", "wm-vie-corps");
  plier.append(chevron(doc));
  const corps = el(doc, "div", "wm-vie__corps");
  corps.id = "wm-vie-corps";
  tete.append(mots, onglets, plier);
  encart.append(tete, corps);

  const boutons = (["aujourdhui", "hier"] as const).map((j) => {
    const b = el(doc, "button", "wm-vie__onglet");
    b.type = "button";
    b.textContent = `${j === "hier" ? "Hier" : "Aujourd'hui"} · ${vie[j].length}`;
    b.addEventListener("click", () => {
      jour = j;
      peindre();
    });
    onglets.append(b);
    return [j, b] as const;
  });

  const peindreLeCorps = (): void => {
    const lignes = jour === null ? [] : vie[jour];
    if (lignes.length === 0) {
      //  RIEN CE JOUR-LÀ : la dernière activité, avec sa vraie date.
      corps.replaceChildren(
        ...(jour === null ? [liste(doc, [auCalme(d, vie.derniere, maintenant)])] : [
          el(
            doc,
            "p",
            "wm-vie__rien",
            jour === "hier"
              ? "Il ne s'est rien passé hier."
              : "Rien encore aujourd'hui. La prochaine activité s'affichera ici.",
          ),
        ]),
      );
      return;
    }
    if (lignes.length < EN_GRAND) {
      corps.replaceChildren(liste(doc, lignes.map((l) => auCalme(d, l, maintenant))));
      return;
    }
    const suite = lignes.slice(1);
    const colonne = el(doc, "div", "wm-vie__fil");
    const poserLeFil = (combien: number): void => {
      colonne.replaceChildren(liste(doc, suite.slice(0, combien).map((l) => enLigne(d, l))));
      const reste = suite.length - combien;
      if (reste > 0) {
        const b = el(doc, "button", "wm-vie__suite");
        b.type = "button";
        b.textContent = reste === 1 ? "Voir la dernière" : `Voir les ${reste} autres`;
        b.addEventListener("click", () => poserLeFil(suite.length));
        colonne.append(b);
      }
    };
    poserLeFil(AU_PLUS);
    corps.replaceChildren(laUne(d, lignes[0], maintenant), colonne);
  };

  const peindre = (): void => {
    encart.classList.toggle("wm-vie--replie", !ouvert);
    corps.hidden = !ouvert;
    onglets.hidden = !ouvert || vie.ouvre === null;
    plier.title = ouvert ? "Replier" : "Déplier";
    plier.setAttribute("aria-label", `${plier.title} la vie de Rhode`);
    plier.setAttribute("aria-expanded", String(ouvert));
    for (const [j, b] of boutons) b.setAttribute("aria-pressed", String(j === jour));
    if (ouvert) {
      dit.hidden = jour !== null;
      dit.textContent = "C'est calme depuis hier. Voici la dernière activité.";
      peindreLeCorps();
      return;
    }
    const l = vie.derniere;
    dit.hidden = false;
    dit.replaceChildren(
      el(doc, "b", "wm-vie__qui", l.pseudo),
      ` ${phraseEntiere(l)} ${quandDit(l.quand, maintenant)}. ${resteDit(vie)}`.trimEnd(),
    );
  };
  plier.addEventListener("click", () => {
    ouvert = !ouvert;
    retenirLePli("vie", ouvert);
    peindre();
  });
  peindre();
  return encart;
}

/** Pose l'encart avant la première catégorie, et rend `true` s'il l'a
 *  été. */
export async function poserLaVieDeRhode(d: Dependances): Promise<boolean> {
  if (!estLIndex(d.doc.location?.pathname ?? "")) return false;
  if (ancreDeLIndex(d.doc) === null) return false;
  const brut = await d.lire();
  const maintenant = (d.maintenant ?? (() => new Date()))();
  const vie = vieDuJour(brut, maintenant);
  const ancre = ancreDeLIndex(d.doc);
  if (vie === null || ancre === null) return false;
  ancre.parentNode?.insertBefore(dessiner(d, vie, maintenant), ancre);
  return true;
}
