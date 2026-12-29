/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-validation.ts
//
//  COUVERT PAR : outils/validation.mjs — le bouton posé dans un vrai
//  navigateur, la fiche relue depuis le message posté, et le message
//  écrit dans un faux SCEditor. La décision, elle, est dans
//  `src/navigateur/validation.ts`, testée à part.
//
//  Le bouton qui écrit le message de validation.
//
//  « Y'a pas vraiment de bouton valider. On va dans la fiche, on poste
//  un message de validation. […] Il manque l'étape d'après : recenser
//  toutes ses infos. » — 30 novembre.
//
//  LE GESTE NE CHANGE PAS. Le staff est sur la présentation, il allait
//  écrire un message : le bouton l'écrit pour lui, avec ce que la fiche
//  dit. Il relit, il complète le lieu de vie, il envoie. **Rien n'est
//  posté par la machine** — c'est la règle du projet depuis le premier
//  jour, et c'est elle qui fait que le staff reste responsable de ce
//  qu'il signe.
//
//  ── PLUS SIMPLE QUE LE SIGNALEMENT, ET POUR UNE BONNE RAISON ────────
//
//  Le signalement devait emporter sa matière d'une page à l'autre : la
//  fiche est sur la présentation, le formulaire sur un autre sujet.
//  D'où le fragment, sa relecture et ses gardes.
//
//  Ici, la réponse rapide est SUR LA MÊME PAGE que la fiche. Il n'y a
//  rien à transporter, donc pas de fragment, donc aucune des gardes qui
//  vont avec. Le code le plus sûr est celui qu'on n'écrit pas.
//
//  ── CE QUI AUTORISE, ET CE QUI DÉCORE ───────────────────────────────
//
//  `_userdata.user_level` décide si le bouton se montre. **Ce n'est
//  pas une sécurité**, et il ne faut pas le lire comme telle : n'importe
//  qui peut écrire le bloc à la main dans un message.
//
//  CE QUI PROTÈGE VRAIMENT EST AILLEURS — `est_staff()` côté base, qui
//  refuse l'appel quel que soit ce que le navigateur raconte. Le bouton
//  évite de montrer au joueur une action qui ne le concerne pas ; la
//  relève, elle, vérifie qui a posté avant d'agir. C'est la même
//  répartition que le panneau du staff.
// ════════════════════════════════════════════════════════════════════

import { lireUneFiche } from "../../navigateur/fiche.ts";
import { groupeDe } from "../../navigateur/coin-du-staff.ts";
import { messageAPoster } from "../../navigateur/message-de-bienvenue.ts";
import {
  ceQuiManque,
  lignesDeValidation,
  messageDeValidation,
} from "../../navigateur/validation.ts";

/** Les deux sections où une validation a un sens.
 *
 *  LES VALIDÉES EN FONT PARTIE, et c'est voulu : « j'ai décidé de
 *  placer Jake dans les présentations validées » — il l'est déjà, et il
 *  n'est dans aucun répertoire. Sans ce second numéro, tous les
 *  personnages validés avant aujourd'hui resteraient hors du
 *  recensement, et il faudrait les ressortir un par un. */
export const SECTIONS = [7, 49] as const;

/** Le numéro de section d'un chemin de forum, ou `null`. */
export function numeroDeSection(chemin: string): number | null {
  const t = chemin.trim().match(/^\/f(\d+)-/);
  if (t === null) return null;
  const n = Number(t[1]);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Le bouton doit-il se montrer ?
 *
 *  ── `ariane`, ET PAS « LES LIENS DE LA PAGE » ───────────────────────
 *
 *  La leçon du 30 novembre, payée une fois déjà sur le signalement : le
 *  menu latéral liste toutes les sections sur toutes les pages, donc
 *  chercher un `/f7-` parmi les liens rend vrai partout, y compris sur
 *  un RP. Seul le fil d'Ariane dit où l'on est. */
export function doitMontrerLeBouton(
  { niveau, ariane, fiche }: {
    niveau: number | null;
    ariane: readonly string[];
    fiche: boolean;
  },
): boolean {
  if (niveau === null || niveau < 1) return false;
  if (!fiche) return false;
  return ariane.some((c) => {
    const n = numeroDeSection(c);
    return n !== null && (SECTIONS as readonly number[]).includes(n);
  });
}

/** Le niveau du compte, tel que Forumactif le pose. */
function niveauDuCompte(): number | null {
  // deno-lint-ignore no-explicit-any
  const u = (globalThis as any)._userdata;
  if (typeof u !== "object" || u === null) return null;
  const n = Number(u.user_level);
  return Number.isFinite(n) ? n : null;
}

/** Le fil d'Ariane du sujet, en chemins. */
function ariane(doc: Document): string[] {
  return [...doc.querySelectorAll<HTMLAnchorElement>(".wm-sujet__ariane a[href]")]
    //  LA QUERY EST RETIRÉE : un fil d'Ariane peut porter un jeton de
    //  session, et il n'a rien à faire dans une comparaison.
    .map((a) => (a.getAttribute("href") ?? "").split("?")[0]);
}

/** La fiche du PREMIER message du sujet, ou `null`.
 *
 *  LE PREMIER, ET PAS « UNE FICHE DANS LA PAGE » : un message qui CITE
 *  une présentation en contient une, et on validerait le personnage de
 *  quelqu'un d'autre. C'est la même garde que le signalement, pour la
 *  même raison. */
function ficheDuSujet(doc: Document): { html: string } | null {
  const premier = doc.querySelector(".post .postbody .content");
  if (premier === null) return null;
  //  L'ENVELOPPE DE FORUMACTIF : un message rendu est entouré d'un
  //  `<div>` de plus. Relevé sur t1017 le 30 novembre.
  const sansEnveloppe = premier.innerHTML.trim().replace(/^(?:<div>\s*)*/i, "");
  if (!/^<div class="wmf"[\s>]/i.test(sansEnveloppe)) return null;
  return { html: premier.innerHTML };
}

/** L'instance SCEditor de la réponse rapide, ou `null`. */
// deno-lint-ignore no-explicit-any
function editeur(): any {
  // deno-lint-ignore no-explicit-any
  const jq = (globalThis as any).jQuery;
  if (typeof jq !== "function") return null;
  const ta = document.querySelector("#text_editor_textarea");
  if (ta === null) return null;
  try {
    const inst = jq(ta).sceditor("instance");
    return inst !== undefined && inst !== null && typeof inst.val === "function" ? inst : null;
  } catch {
    return null;
  }
}

/** Écrit dans l'éditeur, et dit si ça a marché. */
// deno-lint-ignore no-explicit-any
function ecrire(ed: any, texte: string): boolean {
  try {
    //  LE BROUILLON N'EST PAS PERDU : l'appelant l'a mis dans `texte`.
    ed.val(texte);
    ed.focus();
    return true;
  } catch {
    return false;
  }
}

/*  ── UN BOUTON, ET RIEN AUTOUR ─────────────────────────────────────

    « Enlève aussi le bloc que tu as fait. Le texte est directement
    dans le bloc d'édition, c'est mieux. Par contre, au lieu de
    "Envoyer", si on clique sur "Valider cette présentation", tu mets
    le code de validation pour que ce que j'envoie soit joli. » —
    1er décembre.

    IL Y AVAIT UN PANNEAU : ce qui manque dans la fiche, un champ « un
    mot, si tu veux », et un second bouton pour écrire. Deux clics et
    un champ pour une phrase qu'on tape mieux dans l'éditeur, où on la
    relit en contexte et où la mise en forme est à portée.

    LE BOUTON ÉCRIT, IL N'ENVOIE PAS. C'est la règle du projet depuis
    le premier jour — « aucun robot ne poste la fiche de son
    personnage », et ici : rien n'est posté par la machine. Le staff
    relit, complète, envoie. C'est ce qui fait qu'il reste responsable
    de ce qu'il signe.

    ET CE QUI MANQUE SE DIT QUAND MÊME, après l'écriture : c'est le
    dernier moment où on peut aller demander au joueur avant que la
    relève recense un trou.  */
export function poserLaValidation(doc: Document = document): void {
  const f = ficheDuSujet(doc);
  if (
    !doitMontrerLeBouton({
      niveau: niveauDuCompte(),
      ariane: ariane(doc),
      fiche: f !== null,
    }) || f === null
  ) {
    return;
  }

  let fiche;
  try {
    fiche = lireUneFiche(f.html);
  } catch {
    //  UNE FICHE QU'ON NE SAIT PAS LIRE N'EST PAS UNE PANNE : c'est une
    //  présentation écrite autrement, et le staff la valide à la main
    //  comme avant. On ne met pas de bouton qui mentirait.
    return;
  }

  const envoi = doc.querySelector<HTMLElement>('#quick_reply input[type="submit"]');
  if (envoi === null) return;
  if (doc.querySelector("[data-wm-valider]") !== null) return;

  const dit = doc.createElement("p");
  dit.className = "wm-valider__resultat";
  dit.setAttribute("data-wm-valider-resultat", "");

  const ouvrir = doc.createElement("button");
  ouvrir.type = "button";
  ouvrir.className = "wm-carnet__bouton";
  ouvrir.setAttribute("data-wm-valider", "");
  ouvrir.textContent = "Valider cette présentation";

  const rangee = doc.createElement("div");
  rangee.className = "wm-valider";

  const lignes = lignesDeValidation(fiche);
  ouvrir.addEventListener("click", () => {
    const ed = editeur();
    if (ed === null) {
      dit.textContent =
        "L'éditeur n'a pas répondu. Recharge la page, ou écris le message à la main.";
      return;
    }
    //  CE QUI EST DÉJÀ TAPÉ DEVIENT LE MOT DU STAFF : il entre dans
    //  l'encart de la carte (29 décembre). Sans rien, pas d'encart.
    const brouillon = String(ed.val() ?? "").trim();
    if (brouillon.includes("wm-bienvenue")) {
      dit.textContent = "Le message est déjà écrit. Relis et envoie.";
      return;
    }
    const groupe = groupeDe(fiche.joueur["j-groupe"] ?? "");
    const texte = groupe === "" ? messageDeValidation(brouillon) : messageAPoster({
      groupe,
      nom: fiche.nom,
      mot: brouillon,
      avecPokemon: fiche.starter !== null,
    });
    if (!ecrire(ed, texte)) {
      dit.textContent = "Le message n'a pas pu être écrit.";
      return;
    }
    if (groupe === "") {
      dit.textContent =
        "La fiche ne dit pas son groupe : le message est écrit sans la carte de bienvenue.";
      return;
    }
    const reste = ceQuiManque(lignes);
    dit.textContent = reste.length === 0
      ? "Message écrit. Relis et envoie."
      : `Message écrit. La fiche ne dit toujours pas : ${reste.join(", ").toLowerCase()}.`;
  });

  rangee.append(ouvrir, dit);
  envoi.closest("form")?.before(rangee) ?? envoi.after(rangee);
}
