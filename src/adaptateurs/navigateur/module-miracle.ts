/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-miracle.ts
//
//  COUVERT PAR : outils/miracle.mjs
//
//  L'échange miracle, dans le sujet t93 : le choix d'un Pokémon dans le
//  premier message, et la carte de chaque demande postée.
//
//  ── ON RECONNAÎT LE SUJET À `[data-wm-miracle]`, jamais à `t93`, et
//  les demandes à leur marqueur.
//
//  ── RIEN NE PART SANS LE JOUEUR ─────────────────────────────────────
//
//  Choisir un Pokémon ÉCRIT la demande dans la réponse rapide. C'est le
//  joueur qui envoie, et la relève qui fait l'échange.
//
//  ── LE LOOK EST CELUI DU MARCHÉ ─────────────────────────────────────
//
//  Mêmes cartes à choisir, même carte de message : un Pokémon qui change
//  de mains se montre de la même façon aux deux guichets. Seuls la
//  couleur du bandeau et le rond « ? » sont à lui.
// ════════════════════════════════════════════════════════════════════

import { type DemandeDeMiracle, lireLaDemande } from "../../domaine/miracle.ts";
import { faitsDe, type MonPokemon, nomDe } from "../../navigateur/marche.ts";
import {
  avecLaDemande,
  erreurPour,
  jourDit,
  type MonMiracle,
  phraseDeLaDemande,
  pokemonDeLaReponse,
  pourquoiPas,
} from "../../navigateur/miracle.ts";
import type { Brouillon } from "./editeur.ts";

export const GUICHET = "[data-wm-miracle]";
const CORPS = ".postbody .content";

export type Dependances = {
  readonly doc: Document;
  /** Mes Pokémon, ou `null` sans carnet connecté. */
  readonly mien: MonMiracle | null;
  /** Mon compte du forum, ou `null` pour un invité. */
  readonly moi: number | null;
  /** Absent : visiteur, ou sujet verrouillé. On lit, on n'agit pas. */
  readonly brouillon: Brouillon | null;
  readonly especes: ReadonlyMap<number, string>;
  readonly spriteDe: (especeId: number) => string | null;
};

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  nom: K,
  classe = "",
  texte?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(nom);
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function sprite(d: Dependances, especeId: number): HTMLElement {
  const cadre = el(d.doc, "span", "wm-marche__cadre");
  const adresse = d.spriteDe(especeId);
  if (adresse !== null) {
    const img = el(d.doc, "img", "wm-marche__sprite");
    img.src = adresse;
    //  LE NOM EST ÉCRIT À CÔTÉ : un `alt` le ferait dire deux fois.
    img.alt = "";
    img.loading = "lazy";
    cadre.append(img);
  }
  return cadre;
}

function amenerALaReponse(doc: Document): void {
  const cible = doc.querySelector<HTMLElement>("#quick_reply") ??
    doc.querySelector<HTMLElement>("#text_editor_textarea");
  cible?.scrollIntoView?.({ block: "center" });
  doc.querySelector<HTMLTextAreaElement>("#text_editor_textarea")?.focus?.();
}

/** Le mot, quand il n'y a rien à choisir. */
function mot(doc: Document, texte: string): HTMLElement {
  return el(doc, "p", "wm-marche__mot", texte);
}

/** Les cartes de mes Pokémon. UN POKÉMON QUI NE PEUT PAS PARTIR RESTE
 *  LÀ, grisé, avec sa raison ; le cliquer dit la phrase entière. */
function choisir(d: Dependances, mien: MonMiracle, b: Brouillon): HTMLElement {
  const { doc } = d;
  const bloc = el(doc, "div", "wm-marche__choix");
  const grille = el(doc, "div", "wm-marche__grille");
  const dit = el(doc, "p", "wm-marche__avis", "");
  dit.setAttribute("role", "status");
  const aller = el(
    doc,
    "button",
    "wm-marche__bouton wm-marche__bouton--plein",
    "Aller à ma réponse",
  );
  aller.type = "button";
  aller.hidden = true;
  aller.addEventListener("click", () => amenerALaReponse(doc));

  const cartes = mien.pokemon.map((p) => {
    const c = el(doc, "button", "wm-marche__carte");
    c.type = "button";
    //  `aria-disabled` ET PAS `disabled` : il doit rester cliquable pour
    //  dire pourquoi.
    if (p.empeche !== null) c.setAttribute("aria-disabled", "true");
    c.append(
      sprite(d, p.especeId),
      el(doc, "b", "wm-marche__carte-nom", nomDe(p)),
      el(
        doc,
        "span",
        "wm-marche__carte-dit",
        p.empeche === null ? `niv. ${p.niveau} · ${p.rang}` : pourquoiPas(p.empeche),
      ),
    );
    c.addEventListener("click", () => {
      if (p.empeche !== null) {
        dit.textContent = erreurPour(p);
        aller.hidden = true;
        return;
      }
      b.ecrire(avecLaDemande(b.lire(), p.id, carteDe(p), nomDe(p)));
      dit.textContent = `${nomDe(p)} partira quand tu enverras ta réponse.`;
      aller.hidden = false;
      montrer();
    });
    grille.append(c);
    return { p, c };
  });

  //  LA RÉPONSE EST LA SEULE VÉRITÉ : effacer la demande à la main
  //  désélectionne la carte.
  function montrer(): void {
    const choisi = pokemonDeLaReponse(b.lire());
    for (const { p, c } of cartes) {
      c.setAttribute("aria-pressed", p.id === choisi ? "true" : "false");
    }
  }
  b.surChangement(montrer);
  montrer();

  const pied = el(doc, "div", "wm-marche__pied");
  pied.append(dit, aller);
  bloc.append(grille, pied);
  return bloc;
}

const carteDe = (p: MonPokemon) => ({
  especeId: p.especeId,
  niveau: p.niveau,
  sexe: p.sexe,
  surnom: p.surnom,
});

/** Le guichet du premier message. Rend `false` hors du sujet. */
export function poserLeGuichetDuMiracle(d: Dependances): boolean {
  const { doc } = d;
  const cible = doc.querySelector<HTMLElement>(GUICHET);
  if (cible === null) return false;
  cible.replaceChildren();
  cible.classList.add("wm-marche", "wm-miracle");

  const titre = el(doc, "p", "wm-miracle__titre", "Choisis le Pokémon à envoyer");
  cible.append(titre);

  if (d.brouillon === null || d.moi === null) {
    cible.append(mot(doc, "Connecte-toi pour envoyer un de tes Pokémon à l'échange miracle."));
    return true;
  }
  if (d.mien === null) {
    cible.append(
      mot(doc, "Connecte ton carnet de bord sur ce navigateur pour voir tes Pokémon ici."),
    );
    return true;
  }
  if (d.mien.prochain !== null) {
    //  LES QUINZE JOURS : on le dit avant de laisser choisir. Une demande
    //  envoyée quand même serait refusée, et le joueur aurait attendu
    //  la relève pour l'apprendre.
    const quand = el(
      doc,
      "p",
      "wm-miracle__attente",
      `Ton prochain échange miracle sera possible ${jourDit(d.mien.prochain)}.`,
    );
    quand.setAttribute("role", "status");
    cible.append(quand);
    return true;
  }
  if (d.mien.pokemon.length === 0) {
    cible.append(mot(doc, "Tu n'as aucun Pokémon à envoyer pour l'instant."));
    return true;
  }
  cible.append(choisir(d, d.mien, d.brouillon));
  return true;
}

// ── les messages ────────────────────────────────────────────────────

type DemandeDeLaPage = {
  readonly corps: Element;
  readonly demande: DemandeDeMiracle;
  readonly marqueur: Element;
};

/** Les demandes de la page. CE QUI EST CITÉ NE COMPTE PAS, et une
 *  demande abîmée n'a pas de carte : le Maître du Jeu lui répondra. */
function demandesDeLaPage(doc: Document): readonly DemandeDeLaPage[] {
  return [...doc.querySelectorAll(CORPS)].flatMap((corps) => {
    const marqueur = [...corps.querySelectorAll(".wm-marqueur")]
      .find((m) =>
        m.closest("blockquote") === null && (m.textContent ?? "").includes("[[WM-MIRACLE:")
      );
    if (marqueur === undefined) return [];
    const demande = lireLaDemande(marqueur.textContent ?? "");
    return demande === null || demande === "illisible" ? [] : [{ corps, demande, marqueur }];
  });
}

const seul = (t: string): string => t.replace(/\s+/g, " ").trim();

/** La phrase écrite par le bouton s'efface derrière la carte, et rien
 *  d'autre : ce que le joueur a écrit lui-même reste. */
function cacherLaPhrase(doc: Document, marqueur: Element, nom: string): void {
  let n: ChildNode | null = marqueur.previousSibling;
  const vide = (x: ChildNode): boolean =>
    x.nodeName === "BR" || (x.nodeType === 3 && seul(x.textContent ?? "") === "");
  while (n !== null && vide(n)) {
    const avant: ChildNode | null = n.previousSibling;
    const cache = el(doc, "span", "wm-troc__cache");
    n.replaceWith(cache);
    cache.append(n);
    n = avant;
  }
  if (n === null || n.nodeType !== 3) return;
  const brut = n.textContent ?? "";
  const ou = brut.lastIndexOf(phraseDeLaDemande(nom));
  if (ou < 0 || seul(brut.slice(ou + phraseDeLaDemande(nom).length)) !== "") return;
  const avant = brut.slice(0, ou);
  const cache = el(doc, "span", "wm-troc__cache", brut.slice(ou));
  (n as ChildNode).replaceWith(
    ...(seul(avant) === "" ? [] : [doc.createTextNode(avant)]),
    cache,
  );
}

/** Dessine la carte de chaque demande. Rend leur nombre. */
export function dessinerLesDemandesDeMiracle(d: Dependances): number {
  const { doc } = d;
  let posees = 0;
  for (const { corps, demande, marqueur } of demandesDeLaPage(doc)) {
    if (corps.querySelector(".wm-troc--miracle") !== null) continue;
    const c = demande.carte;
    const espece = d.especes.get(c.especeId) ?? "Pokémon";
    const nom = c.surnom ?? espece;

    const carte = el(doc, "div", "wm-troc wm-troc--miracle");
    const tete = el(doc, "div", "wm-troc__tete");
    tete.append(el(doc, "p", "wm-troc__titre", "À l'échange miracle"));
    const face = el(doc, "div", "wm-troc__face");
    const cote = (rond: HTMLElement, titre: string, sous: string): HTMLElement => {
      const bloc = el(doc, "div", "wm-troc__cote");
      const dit = el(doc, "div", "wm-troc__dit");
      dit.append(el(doc, "p", "wm-marche__nom", titre));
      if (sous !== "") dit.append(el(doc, "p", "wm-marche__faits", sous));
      bloc.append(rond, dit);
      return bloc;
    };
    const signe = el(doc, "span", "wm-marche__signe", "→");
    signe.setAttribute("aria-hidden", "true");
    const mystere = el(doc, "span", "wm-marche__cadre wm-marche__cadre--creux", "?");
    mystere.setAttribute("aria-hidden", "true");
    face.append(
      cote(
        sprite(d, c.especeId),
        nom,
        faitsDe({ ...c, espece, types: [], chromatique: false }),
      ),
      signe,
      cote(mystere, "Un Pokémon au hasard", "de ton palier"),
    );
    carte.append(tete, face);

    cacherLaPhrase(doc, marqueur, c.surnom ?? espece);
    const rangee = el(doc, "div", "wm-trocs");
    rangee.append(carte);
    marqueur.after(rangee);
    posees += 1;
  }
  return posees;
}
