/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/passation.ts
//
//  COUVERT PAR : outils/passation.mjs — le texte posé dans la réponse
//  rapide du bon sujet, le titre posé dans le formulaire de création, la
//  clé effacée après, et le refus de poser ailleurs.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Le texte écrit dans le carnet, posé dans le formulaire du forum.
//
//  « Le mieux, ce serait que quand on clique sur "envoyer", ça
//  copie/colle ce qu'on a dans le bloc d'édition, ça le colle dans le
//  bloc de réponse rapide et on a les options habituelles en dessous. »
//  — 1er décembre.
//
//  ── POURQUOI CE MODULE EST SI PETIT ─────────────────────────────────
//
//  Parce que tout ce qu'il fait d'important est ailleurs, et déjà
//  éprouvé : `BrouillonForumactif` sait écrire dans l'éditeur — c'est
//  lui qui connaît sceditor, ses deux modes et le champ masqué — et
//  `lirePassation` décide si le texte est bon à poser. Ici, on raccorde,
//  et on le dit à la personne.
//
//  ── LE TEXTE NE REMPLACE JAMAIS CE QUI EST DÉJÀ ÉCRIT ───────────────
//
//  Si le champ n'est pas vide, on ne pose rien : quelqu'un a commencé à
//  taper dans ce formulaire, et écraser trois phrases pour y mettre
//  celles du carnet serait exactement le genre de perte qu'on n'excuse
//  pas. La clé reste alors en place — elle vaut dix minutes —, et la
//  phrase propose de poser le texte à la suite.
// ════════════════════════════════════════════════════════════════════

import {
  CLEF_PASSATION,
  lirePassation,
  type Passation,
  passationPourIci,
} from "../../navigateur/brouillon.ts";
import { forumDeLAdresse, sujetDeLAdresse } from "../../navigateur/tableau-des-rp.ts";
import { BrouillonForumactif } from "./editeur.ts";

export type ReglagesPassation = {
  readonly doc: Document;
  /** L'adresse de la page, pour savoir où l'on est. */
  readonly adresse: string;
  readonly maintenant?: () => number;
  /** Le magasin local. Il arrive en argument pour que le harnais puisse
   *  en servir un, et parce qu'un navigateur peut le refuser. */
  readonly local?: Pick<Storage, "getItem" | "removeItem">;
};

/** Où l'on est, du point de vue d'une passation.
 *
 *  UN SUJET SE RECONNAÎT À SON ADRESSE — `/t1002-titre` —, et un
 *  formulaire de création au `f=` de la sienne. Les deux sont lus par
 *  des fonctions qui ont déjà leurs tests. */
function ici(adresse: string): { sujet: number | null; forum: number | null } {
  const sansDomaine = adresse.replace(/^[a-z]+:\/\/[^/]+/i, "");
  //  LE FORMULAIRE DE CRÉATION N'EST PAS UN SUJET, même quand on y
  //  arrive depuis un sujet : `/post?t=…&mode=reply` porte un `t`, et
  //  c'est bien une réponse à ce sujet-là.
  const estPost = sansDomaine.startsWith("/post");
  return {
    sujet: estPost
      ? (() => {
        const m = /[?&]t=(\d+)(?:&|$)/.exec(sansDomaine);
        return m === null ? null : Number(m[1]);
      })()
      : sujetDeLAdresse(sansDomaine.split("#")[0]),
    forum: estPost ? forumDeLAdresse(sansDomaine) : null,
  };
}

/** La phrase qui dit ce qui vient de se passer. Jamais un `alert` : on
 *  arrive sur une page où l'on va écrire, et une boîte à fermer est la
 *  première chose qui agace. */
function direDansLaPage(doc: Document, cible: HTMLElement, mot: string): void {
  const deja = doc.querySelector("[data-wm-passation-dit]");
  const dit = deja instanceof HTMLElement ? deja : doc.createElement("p");
  dit.className = "wm-passation__dit";
  dit.setAttribute("data-wm-passation-dit", "");
  dit.setAttribute("role", "status");
  dit.textContent = mot;
  if (deja === null) cible.parentElement?.insertBefore(dit, cible);
}

/** Le magasin local, ou rien.
 *
 *  LU PAR `globalThis` ET DANS UN `try` : en navigation privée, ou avec
 *  les données de site bloquées, le simple ACCÈS à `localStorage` lève.
 *  Le typage du navigateur le présente comme toujours là, d'où le
 *  passage par le bac de globales. */
function magasinLocal(): Pick<Storage, "getItem" | "removeItem"> | null {
  try {
    return (globalThis as { localStorage?: Storage }).localStorage ?? null;
  } catch {
    return null;
  }
}

/** Pose le texte du carnet dans le formulaire de cette page, s'il y en
 *  a un qui l'attend. Rend `true` quand quelque chose a été posé. */
export function poserLaPassation(r: ReglagesPassation): boolean {
  const local = r.local ?? magasinLocal();
  if (local === null) return false;
  let brut: string | null = null;
  try {
    brut = local.getItem(CLEF_PASSATION);
  } catch {
    return false;
  }
  const maintenant = (r.maintenant ?? (() => Date.now()))();
  const p: Passation | null = lirePassation(brut, maintenant);
  if (p === null) {
    //  PÉRIMÉE OU ILLISIBLE : on nettoie, pour qu'elle ne traîne pas.
    if (brut !== null) {
      try {
        local.removeItem(CLEF_PASSATION);
      } catch { /* un magasin qui refuse d'oublier n'est pas une panne */ }
    }
    return false;
  }
  if (!passationPourIci(p, ici(r.adresse))) return false;

  const brouillon = BrouillonForumactif.surLaPage(r.doc);
  if (brouillon === null) return false;

  const champ = r.doc.querySelector<HTMLElement>("#text_editor_textarea");
  if (champ === null) return false;

  const deja = brouillon.lire();
  if (deja.trim() !== "") {
    //  ON N'ÉCRASE PAS. La clé reste : elle vaut dix minutes, et le
    //  temps de vider le champ si c'est ce qu'on voulait.
    direDansLaPage(
      r.doc,
      champ,
      "Ton texte du carnet n'a pas été posé : il y a déjà quelque chose " +
        "dans ce champ. Vide-le et recharge la page, ou colle-le à la main.",
    );
    return false;
  }

  brouillon.ecrire(p.corps);

  //  LE TITRE, QUAND LE FORMULAIRE EN A UN. Sur une réponse rapide, il
  //  n'y a pas de champ de sujet, et c'est normal.
  if (p.titre !== "") {
    const titre = r.doc.querySelector<HTMLInputElement>(
      'input[name="subject"]',
    );
    if (titre !== null && titre.value.trim() === "") titre.value = p.titre;
  }

  try {
    local.removeItem(CLEF_PASSATION);
  } catch { /* idem */ }

  direDansLaPage(
    r.doc,
    champ,
    "Ton texte du carnet est posé ici. Relis-le, choisis tes options " +
      "en dessous, et envoie.",
  );
  return true;
}
