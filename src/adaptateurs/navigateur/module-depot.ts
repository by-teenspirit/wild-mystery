/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-depot.ts
//
//  L'encart d'un message de dépôt en pension.
//
//  ── POURQUOI L'ENCART EST DESSINÉ ET PAS ÉCRIT ──────────────────────
//
//  Première version, le 17 décembre : la planche écrivait le HTML de
//  chaque card dans l'éditeur. « Pourquoi est-ce que j'ai autant de
//  choses quand je veux rajouter un pokémon en pension ? » — le HTML
//  s'affiche en clair pendant qu'on écrit, et la liste disait déjà ce
//  que les cards répétaient.
//
//  Le message est donc redevenu du texte, et l'encart se dessine ICI,
//  à l'affichage — exactement ce que `module-commandes.ts` fait du
//  panier depuis le 11 décembre.
//
//  COUVERT PAR : outils/pension.mjs
//
//  Dix contrôles, dans un vrai navigateur — c'est la façon dont ce
//  projet mesure ses modules d'interface, et la bonne ici : ce module
//  CACHE des lignes du message de quelqu'un, et un faux DOM ne dirait
//  ni si l'écrin fait bien 60 px, ni si le marqueur ressort en clair.
//
//  ── LE SPRITE VIENT DU MARQUEUR, ET IL LE FAUT ──────────────────────
//
//  L'encart s'affiche chez TOUS ceux qui lisent le sujet. Un visiteur
//  n'a pas le droit d'interroger la base sur la boîte de quelqu'un
//  d'autre, et c'est bien ainsi : l'espèce voyage donc dans le
//  marqueur, en indication d'affichage. Sans elle — les marqueurs du
//  17 décembre —, l'encart se dessine sans image.
// ════════════════════════════════════════════════════════════════════

import { lireLesDepots } from "../../domaine/depot-en-pension.ts";

/** Les blocs de message de ModernBB, et rien d'autre. */
const CORPS = ".postbody .content";

/** Une ligne de la liste écrite par la planche : « — Nom, niveau N. »
 *
 *  LE TIRET CADRATIN EST CELUI DE LA PLANCHE, pas un tiret ordinaire :
 *  on ne veut pas ramasser une ligne que le joueur aurait écrite
 *  lui-même avec un trait d'union. */
const LIGNE = /^\s*—\s*(.+?)\s*$/;

export type Dependances = {
  readonly doc: Document;
  /** Le nom d'une espèce, pour le seul cas où le message n'a pas de
   *  liste — un dépôt unique, dont la phrase porte déjà le nom. */
  readonly nomDEspece: (especeId: number) => string | null;
  readonly spriteDe: (especeId: number) => string | null;
};

function el(doc: Document, nom: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(nom);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Une rangée : le sprite dans son écrin, et ce que le message en dit. */
function rangee(
  doc: Document,
  dit: string,
  especeId: number | null,
  spriteDe: (especeId: number) => string | null,
): HTMLElement {
  const li = el(doc, "li", "wm-depot__un");
  const adresse = especeId === null ? null : spriteDe(especeId);
  if (adresse !== null) {
    const ecrin = el(doc, "span", "wm-depot__ecrin");
    const img = doc.createElement("img");
    img.src = adresse;
    //  L'ALTERNATIVE EST VIDE : la rangée dit déjà le nom juste à
    //  côté, et Forumactif remplit les alternatives vides avec le
    //  titre du sujet (relevé le 18 novembre sur /t1000).
    img.alt = "";
    img.loading = "lazy";
    img.width = 44;
    img.height = 44;
    ecrin.append(img);
    li.append(ecrin);
  }
  li.append(el(doc, "span", "wm-depot__dit", dit));
  return li;
}

/** Dessine l'encart des messages de dépôt. Rend le nombre d'encarts
 *  posés, pour que le harnais puisse le mesurer. */
export function dessinerLesDepots({ doc, nomDEspece, spriteDe }: Dependances): number {
  let posees = 0;

  for (const corps of doc.querySelectorAll(CORPS)) {
    /*  LE MARQUEUR EST DÉJÀ MASQUÉ quand on arrive : `marqueurs.ts`
        tourne au chargement du corps et l'enferme dans un
        `<span class="wm-marqueur" hidden>`. On le lit là, et on le
        LAISSE — « un module qui consomme le DOM casse celui qui le
        lit », leçon du 23 novembre.  */
    const masques = [...corps.querySelectorAll(".wm-marqueur")]
      .map((m) => m.textContent ?? "");
    const porteur = [...corps.querySelectorAll(".wm-marqueur")]
      .find((m) => (m.textContent ?? "").includes("[[WM-PENSION:"));
    if (porteur === undefined) continue;
    if (corps.querySelector(".wm-depot") !== null) continue;

    const lu = lireLesDepots(masques.join("\n"));
    if (lu === null || lu.depots.length === 0) continue;

    /*  ── LES LIGNES DE LA LISTE, PAR LEUR RANG ──────────────────────

        La planche écrit une ligne par dépôt, dans l'ordre du marqueur.
        On apparie par POSITION, et pas en relisant le nom : la prose
        est à la joueuse, elle a pu la corriger, et un appariement par
        texte se tromperait dès qu'elle change un mot.

        SI LES COMPTES NE TOMBENT PAS, ON NE CACHE RIEN. Un message
        retouché garde son texte entier et reçoit un encart sans
        légendes — jamais l'inverse.  */
    const paragraphes = [...corps.querySelectorAll("p, div")]
      .filter((n) => n.children.length === 0);
    const lignes: { readonly noeud: Element; readonly dit: string }[] = [];
    for (const n of paragraphes) {
      const m = LIGNE.exec(n.textContent ?? "");
      if (m !== null) lignes.push({ noeud: n, dit: m[1] });
    }
    const apparie = lignes.length === lu.depots.length;

    const encart = el(doc, "div", "wm-depot");
    encart.append(el(
      doc,
      "p",
      "wm-depot__surtitre",
      lu.depots.length === 1 ? "Dépôt en pension" : `Dépôt en pension · ${lu.depots.length}`,
    ));
    const liste = el(doc, "ul", "wm-depot__liste");
    for (const [i, d] of lu.depots.entries()) {
      //  SANS LISTE APPARIÉE, LE NOM D'ESPÈCE SUFFIT : c'est le cas du
      //  dépôt unique, dont la phrase porte déjà le nom complet.
      const dit = apparie
        ? lignes[i].dit
        : (d.especeId === null ? "Pokémon" : nomDEspece(d.especeId) ?? "Pokémon");
      liste.append(rangee(doc, dit, d.especeId, spriteDe));
    }
    encart.append(liste);

    porteur.after(encart);
    //  LES LIGNES PARTENT APRÈS, et seulement si elles sont reprises :
    //  rien n'est caché qui ne soit redit juste en dessous.
    if (apparie) { for (const l of lignes) (l.noeud as HTMLElement).hidden = true; }
    posees += 1;
  }

  return posees;
}
