/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-refuge.ts
//
//  COUVERT PAR : outils/refuge.mjs
//
//  Le refuge de Rhode, dans le sujet t215 : les pensionnaires du mois
//  dans le premier message, et la carte de chaque demande postée.
//
//  ── ON RECONNAÎT LE SUJET À `[data-wm-refuge]`, jamais à `t215`, et
//  les demandes à leur marqueur.
//
//  ── TOUT LE MONDE VOIT LES PENSIONNAIRES ────────────────────────────
//
//  Un invité aussi : on regarde le refuge avant de s'inscrire. Seul le
//  joueur connecté peut cliquer, et choisir ÉCRIT la demande dans la
//  réponse rapide. C'est lui qui envoie, et la relève qui valide.
//
//  ── LE LOOK EST CELUI DU MARCHÉ ─────────────────────────────────────
//
//  Mêmes onglets, mêmes cartes : seuls le titre, le solde et la couleur
//  du bandeau sont à lui.
// ════════════════════════════════════════════════════════════════════

import { type DemandeDuRefuge, lireLaDemande } from "../../domaine/refuge.ts";
import {
  avecLaDemande,
  empechement,
  erreurPour,
  type LeRefuge,
  moisDit,
  type MonRefuge,
  type OffreDeLaPage,
  offreDeLaReponse,
  phraseDeLaDemande,
  pourquoiPas,
  ruban,
} from "../../navigateur/refuge.ts";
import type { Brouillon } from "./editeur.ts";

export const GUICHET = "[data-wm-refuge]";
const CORPS = ".postbody .content";

export type Dependances = {
  readonly doc: Document;
  /** Les pensionnaires du mois, ou `null` si la base ne répond pas. */
  readonly refuge: LeRefuge | null;
  /** Mon personnage, ou `null` sans carnet connecté. */
  readonly mien: MonRefuge | null;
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

const mot = (doc: Document, texte: string): HTMLElement =>
  el(doc, "p", "wm-marche__mot", texte);

/** Les onglets des paliers et les cartes. `agir` absent : on regarde
 *  sans pouvoir choisir. */
function pensionnaires(
  d: Dependances,
  refuge: LeRefuge,
  agir: { readonly mien: MonRefuge; readonly b: Brouillon } | null,
): HTMLElement {
  const { doc } = d;
  const bloc = el(doc, "div", "wm-marche__choix");
  const tete = el(doc, "div", "wm-marche__rangs");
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

  const paliers = [...new Set(refuge.offres.map((o) => o.palier))].sort();
  //  ON OUVRE SUR SON PALIER : c'est là que sont les plus utiles.
  let palier = agir !== null && paliers.includes(agir.mien.palier)
    ? agir.mien.palier
    : paliers[0];

  const cartes = refuge.offres.map((o) => {
    const e = agir === null ? (o.adoptee ? "ADOPTEE" : null) : empechement(o, agir.mien);
    const c = el(doc, "button", "wm-marche__carte");
    c.type = "button";
    //  `aria-disabled` ET PAS `disabled` : il doit rester cliquable pour
    //  dire pourquoi.
    if (agir === null || e !== null) c.setAttribute("aria-disabled", "true");
    c.append(
      sprite(d, o.especeId),
      el(doc, "b", "wm-marche__carte-nom", o.espece),
      el(doc, "span", "wm-marche__carte-dit", pourquoiPas(o, e)),
    );
    c.addEventListener("click", () => {
      if (agir === null) return;
      if (e !== null) {
        dit.textContent = erreurPour(o, e, agir.mien);
        aller.hidden = true;
        return;
      }
      agir.b.ecrire(avecLaDemande(agir.b.lire(), o));
      dit.textContent =
        `${o.espece} sera à toi quand tu enverras ta réponse, si personne n'est passé avant.`;
      aller.hidden = false;
      montrer();
    });
    grille.append(c);
    return { o, c };
  });

  const onglets = paliers.map((p) => {
    const b = el(doc, "button", "wm-marche__onglet", `Palier ${p}`);
    b.type = "button";
    b.addEventListener("click", () => {
      palier = p;
      montrer();
    });
    if (paliers.length > 1) tete.append(b);
    return { p, b };
  });

  //  LA RÉPONSE EST LA SEULE VÉRITÉ : effacer la demande à la main
  //  désélectionne la carte.
  function montrer(): void {
    const choisi = agir === null ? null : offreDeLaReponse(agir.b.lire());
    for (const { o, c } of cartes) {
      c.hidden = o.palier !== palier;
      c.setAttribute("aria-pressed", o.id === choisi ? "true" : "false");
    }
    for (const { p, b } of onglets) {
      b.setAttribute("aria-pressed", p === palier ? "true" : "false");
    }
  }
  //  UN CHOIX RELU DANS LA RÉPONSE MONTRE SON PALIER, quand la réponse
  //  change — pas quand on clique un onglet : on doit pouvoir regarder
  //  ailleurs sans être ramené.
  function suivreLaReponse(): void {
    const choisi = agir === null ? null : offreDeLaReponse(agir.b.lire());
    const sienne = refuge.offres.find((o) => o.id === choisi);
    if (sienne !== undefined) palier = sienne.palier;
    montrer();
  }
  agir?.b.surChangement(suivreLaReponse);
  suivreLaReponse();

  if (tete.childElementCount > 0) bloc.append(tete);
  bloc.append(grille);
  if (agir !== null) {
    const pied = el(doc, "div", "wm-marche__pied");
    pied.append(dit, aller);
    bloc.append(pied);
  }
  return bloc;
}

/** Le guichet du premier message. Rend `false` hors du sujet. */
export function poserLeGuichetDuRefuge(d: Dependances): boolean {
  const { doc } = d;
  const cible = doc.querySelector<HTMLElement>(GUICHET);
  if (cible === null) return false;
  cible.replaceChildren();
  cible.classList.add("wm-marche", "wm-refuge");

  if (d.refuge === null) {
    cible.append(mot(doc, "Le refuge ne répond pas pour l'instant. Reviens un peu plus tard."));
    return true;
  }
  cible.append(
    el(doc, "p", "wm-refuge__titre", `Les pensionnaires de ${moisDit(d.refuge.mois)}`),
  );
  if (d.refuge.offres.length === 0) {
    cible.append(mot(doc, "Les pensionnaires de ce mois arrivent bientôt."));
    return true;
  }

  let agir: { readonly mien: MonRefuge; readonly b: Brouillon } | null = null;
  if (d.brouillon === null || d.moi === null) {
    cible.append(mot(doc, "Connecte-toi pour adopter un pensionnaire."));
  } else if (d.mien === null) {
    cible.append(mot(doc, "Connecte ton carnet de bord sur ce navigateur pour adopter."));
  } else {
    const etat = el(
      doc,
      "p",
      d.mien.adopteCeMois ? "wm-refuge__attente" : "wm-refuge__solde",
      d.mien.adopteCeMois
        ? "Tu as déjà adopté ce mois-ci : reviens le mois prochain."
        : `Tu as ${ruban(d.mien.pokedollars)} · palier ${d.mien.palier}`,
    );
    etat.setAttribute("role", "status");
    cible.append(etat);
    if (!d.mien.adopteCeMois) agir = { mien: d.mien, b: d.brouillon };
  }
  cible.append(pensionnaires(d, d.refuge, agir));
  return true;
}

// ── les messages ────────────────────────────────────────────────────

type DemandeDeLaPage = {
  readonly corps: Element;
  readonly demande: DemandeDuRefuge;
  readonly marqueur: Element;
};

/** Les demandes de la page. CE QUI EST CITÉ NE COMPTE PAS, et une
 *  demande abîmée n'a pas de carte : le Maître du Jeu lui répondra. */
function demandesDeLaPage(doc: Document): readonly DemandeDeLaPage[] {
  return [...doc.querySelectorAll(CORPS)].flatMap((corps) => {
    const marqueur = [...corps.querySelectorAll(".wm-marqueur")]
      .find((m) =>
        m.closest("blockquote") === null && (m.textContent ?? "").includes("[[WM-REFUGE:")
      );
    if (marqueur === undefined) return [];
    const demande = lireLaDemande(marqueur.textContent ?? "");
    return demande === null || demande === "illisible" ? [] : [{ corps, demande, marqueur }];
  });
}

const seul = (t: string): string => t.replace(/\s+/g, " ").trim();

/** La phrase écrite par le bouton s'efface derrière la carte, et rien
 *  d'autre : ce que le joueur a écrit lui-même reste. */
function cacherLaPhrase(doc: Document, marqueur: Element, espece: string): void {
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
  const phrase = phraseDeLaDemande(espece);
  const ou = brut.lastIndexOf(phrase);
  if (ou < 0 || seul(brut.slice(ou + phrase.length)) !== "") return;
  const avant = brut.slice(0, ou);
  const cache = el(doc, "span", "wm-troc__cache", brut.slice(ou));
  (n as ChildNode).replaceWith(
    ...(seul(avant) === "" ? [] : [doc.createTextNode(avant)]),
    cache,
  );
}

/** Dessine la carte de chaque demande. Rend leur nombre. */
export function dessinerLesDemandesDuRefuge(d: Dependances): number {
  const { doc } = d;
  let posees = 0;
  for (const { corps, demande, marqueur } of demandesDeLaPage(doc)) {
    if (corps.querySelector(".wm-troc--refuge") !== null) continue;
    const offre: OffreDeLaPage | undefined = d.refuge?.offres.find((o) =>
      o.id === demande.offreId
    );
    const espece = offre?.espece ?? d.especes.get(demande.especeId) ?? "Pokémon";

    const carte = el(doc, "div", "wm-troc wm-troc--refuge");
    const tete = el(doc, "div", "wm-troc__tete");
    tete.append(el(doc, "p", "wm-troc__titre", "Au refuge"));
    const face = el(doc, "div", "wm-troc__face");
    const cote = el(doc, "div", "wm-troc__cote");
    const dit = el(doc, "div", "wm-troc__dit");
    dit.append(el(doc, "p", "wm-marche__nom", espece));
    dit.append(
      el(
        doc,
        "p",
        "wm-marche__faits",
        offre === undefined
          ? `palier ${demande.palier}`
          : `Niv. ${offre.niveau} · ${ruban(offre.prix)}`,
      ),
    );
    cote.append(sprite(d, demande.especeId), dit);
    face.append(cote);
    carte.append(tete, face);

    cacherLaPhrase(doc, marqueur, espece);
    const rangee = el(doc, "div", "wm-trocs");
    rangee.append(carte);
    marqueur.after(rangee);
    posees += 1;
  }
  return posees;
}
