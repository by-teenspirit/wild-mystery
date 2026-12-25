/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-vie.ts
//
//  COUVERT PAR : outils/accueil.mjs
//
//  L'encart « La vie de Rhode », sur l'accueil : la dernière activité en
//  grand, puis celles du jour ou de la veille, heure par heure.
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
  etiquette,
  heureDite,
  initiales,
  type Jour,
  type LigneDeVie,
  parMoment,
  phraseDeVie,
  quandDit,
  resteDit,
  resumeDuJour,
  teinte,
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
const AU_PLUS = 8;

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

function sprite(doc: Document, src: string): HTMLImageElement {
  const img = el(doc, "img", "wm-vie__sprite");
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

function enLigne(d: Dependances, l: LigneDeVie): HTMLElement {
  const { doc } = d;
  const li = el(doc, "li", "wm-vie__ligne");
  li.dataset.wmTeinte = teinte(l.quoi);
  const src = l.especeId === null ? null : d.spriteDe(l.especeId, l.chromatique);
  let vignette: HTMLElement;
  if (src === null) {
    vignette = visage(doc, l, "wm-vie__vignette");
  } else {
    vignette = el(doc, "span", "wm-vie__vignette");
    vignette.setAttribute("aria-hidden", "true");
    vignette.append(sprite(doc, src));
    //  QUI, EN PETIT, SUR LE POKÉMON : « si on a un avatar, ça affiche
    //  bien notre avatar ? » — 24 décembre.
    if (l.avatar !== null) vignette.append(visage(doc, l, "wm-vie__qui-petit"));
  }
  const phrase = el(doc, "span", "wm-vie__phrase");
  phrase.append(el(doc, "b", "wm-vie__qui", l.pseudo), ` ${phraseDeVie(l).dit} `);
  const a = lien(doc, l, "wm-vie__lien");
  if (a !== null) phrase.append(a);
  li.append(
    instant(doc, l, "wm-vie__heure", heureDite(l.quand)),
    vignette,
    phrase,
    el(doc, "span", "wm-vie__sorte", etiquette(l.quoi)),
  );
  return li;
}

function laUne(d: Dependances, l: LigneDeVie, maintenant: Date): HTMLElement {
  const { doc } = d;
  const carte = el(doc, "article", "wm-vie__une");
  carte.dataset.wmTeinte = teinte(l.quoi);
  const image = el(doc, "div", "wm-vie__une-image");
  const src = l.especeId === null ? null : d.spriteDe(l.especeId, l.chromatique);
  image.append(src === null ? visage(doc, l, "wm-vie__visage") : sprite(doc, src));
  const p = phraseDeVie(l);
  const phrase = el(doc, "p", "wm-vie__une-phrase");
  if (src !== null && l.avatar !== null) phrase.append(visage(doc, l, "wm-vie__qui-petit"));
  phrase.append(
    el(doc, "b", "wm-vie__qui", l.pseudo),
    //  Le lieu fait partie de la phrase ici : le bouton, lui, dit le geste.
    ` ${/ :$/.test(p.dit) && l.lieu !== null ? `${p.dit} ${l.lieu}.` : p.dit}`,
  );
  carte.append(
    el(doc, "p", "wm-vie__une-sorte", etiquette(l.quoi)),
    image,
    phrase,
    instant(doc, l, "wm-vie__une-quand", quandDit(l.quand, maintenant)),
  );
  const a = lien(doc, l, "wm-vie__geste");
  if (a !== null) {
    a.textContent = p.geste;
    carte.append(a);
  }
  return carte;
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
        ...(jour === null ? [laUne(d, vie.derniere, maintenant)] : [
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
    const suite = lignes.slice(1);
    const colonne = el(doc, "div", "wm-vie__fil");
    const poserLeFil = (combien: number): void => {
      colonne.replaceChildren(
        ...parMoment(suite.slice(0, combien), jour!).map((m) => {
          const bloc = el(doc, "div", "wm-vie__moment");
          const liste = el(doc, "ul", "wm-vie__lignes");
          liste.append(...m.lignes.map((l) => enLigne(d, l)));
          bloc.append(el(doc, "h3", "wm-vie__moment-nom", m.nom), liste);
          return bloc;
        }),
      );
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
    corps.replaceChildren(
      laUne(d, lignes[0], maintenant),
      ...(suite.length > 0 ? [colonne] : []),
    );
  };

  const peindre = (): void => {
    encart.classList.toggle("wm-vie--replie", !ouvert);
    corps.hidden = !ouvert;
    onglets.hidden = !ouvert || vie.ouvre === null;
    plier.textContent = ouvert ? "Replier" : "Déplier";
    plier.setAttribute("aria-expanded", String(ouvert));
    for (const [j, b] of boutons) b.setAttribute("aria-pressed", String(j === jour));
    if (ouvert) {
      dit.textContent = jour === null
        ? "C'est calme depuis hier. Voici la dernière activité."
        : resumeDuJour(vie[jour], jour);
      peindreLeCorps();
      return;
    }
    const l = vie.derniere;
    const p = phraseDeVie(l);
    dit.replaceChildren(
      el(doc, "b", "wm-vie__qui", l.pseudo),
      ` ${/ :$/.test(p.dit) && l.lieu !== null ? `${p.dit} ${l.lieu}.` : p.dit} ` +
        `${quandDit(l.quand, maintenant)}. ${resteDit(vie)}`.trimEnd(),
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
