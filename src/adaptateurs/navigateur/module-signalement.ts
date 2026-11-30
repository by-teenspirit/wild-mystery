/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-signalement.ts
//
//  COUVERT PAR : outils/signalement.mjs — le bouton posé dans un vrai
//  navigateur, le voyage jusqu'au formulaire, et ce qui finit dans
//  l'éditeur. (Garde-fou n° 22.)
//
//  Deux moitiés d'un même geste, sur deux pages :
//
//    1. sur SA fiche de présentation, un bouton ;
//    2. sur le formulaire de réponse de t50, le message déjà écrit.
//
//  ── L'ÉDITEUR N'EST PAS LE TEXTAREA ─────────────────────────────────
//
//  Forumactif pose un SCEditor par-dessus un `<textarea name="message">`
//  qu'il masque, et c'est l'éditeur qui recopie son contenu dans le
//  textarea au moment de l'envoi. Écrire dans le textarea ne sert donc
//  À RIEN : la valeur est écrasée à la soumission, le message part
//  vide, et personne n'est prévenu. Exactement le piège de CodeMirror
//  dans l'éditeur de gabarits (doc 80), au même endroit de la même
//  mécanique. On passe par l'instance.
//
//  ── ET ON N'ENVOIE PAS ──────────────────────────────────────────────
//
//  Le script écrit, la personne relit et clique sur « Envoyer ». La
//  règle du projet : aucun robot ne poste à la place de quelqu'un.
// ════════════════════════════════════════════════════════════════════

import {
  adresseDeLaReponse,
  doitMontrerLeBouton,
  lireLeFragment,
  SUJET_SIGNALEMENT,
} from "../../navigateur/signalement-bouton.ts";
import { messageDeSignalement } from "../../navigateur/signalement.ts";
import { estUneFicheEntiere, lireUneFiche } from "../../navigateur/fiche.ts";

const ETIQUETTE = "Signaler ma présentation comme terminée";

type AvecDonnees = { _userdata?: { user_id?: unknown } };

/** Mon numéro de membre, ou `null` pour un invité.
 *
 *  `_userdata.user_id` vaut -1 pour un invité, jamais `null` : c'est
 *  la valeur qu'il faut reconnaître, pas l'absence de la variable. */
function moi(): number | null {
  const d = (globalThis as AvecDonnees)._userdata;
  const n = Number(d?.user_id);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function numeroDuProfil(href: string | null): number | null {
  const t = (href ?? "").match(/\/u(\d+)(?:-|$)/);
  return t === null ? null : Number(t[1]);
}

/** Le message à poser, lu dans la fiche de la page, ou `null`.
 *
 *  LA FICHE EST LA SOURCE, et c'est tout l'intérêt : le prénom et le
 *  nom sont déjà en titre de la présentation, les retaper est une
 *  occasion de se tromper. `signalement.ts` décide de ce qui est
 *  rempli et de ce qui reste à répondre — ici on ne fait que lui
 *  donner la fiche.
 *
 *  SANS FICHE LISIBLE, PAS DE BOUTON. Un sujet des Présentations qui
 *  ne porte pas le formulaire du dépôt — une vieille fiche de la V1,
 *  un message écrit à la main — ne donnerait qu'un message à trous,
 *  et le staff recevrait un signalement vide. */
function messageDeLaPage(): string | null {
  const chemin = location.pathname;
  if (!/^\/t\d+-/.test(chemin)) return null;
  const corps = document.querySelector(".post .content");
  if (corps === null) return null;
  const html = corps.innerHTML;
  //  `estUneFicheEntiere` ET PAS `ressembleAUneFiche` : la seconde
  //  dit oui à une fiche CITÉE, et le premier message d'un sujet peut
  //  en citer une. `fiche.ts` a déjà tranché ce point le 23 novembre,
  //  on s'aligne.
  if (!estUneFicheEntiere(html)) return null;
  try {
    return messageDeSignalement({
      fiche: lireUneFiche(html),
      compte: String(
        // deno-lint-ignore no-explicit-any
        (globalThis as any)._userdata?.username ?? "",
      ),
      presentation: chemin,
    });
  } catch {
    return null;
  }
}

function poserLeBouton(): void {
  const premier = document.querySelector(".post");
  if (premier === null) return;

  //  LE FIL D'ARIANE DU SUJET, ET RIEN D'AUTRE. Le menu latéral liste
  //  les sections sur CHAQUE page : chercher un `/f7-` parmi tous les
  //  liens rendait la condition vraie partout, y compris sur un RP.
  //  Relevé sur le forum le 30 novembre, avant la première pose.
  const ariane = [
    ...document.querySelectorAll<HTMLAnchorElement>(
      '.wm-sujet__ariane a[href^="/f"]',
    ),
  ].map((a) => a.getAttribute("href") ?? "");
  const vu = doitMontrerLeBouton({
    moi: moi(),
    auteurDuPremierMessage: numeroDuProfil(
      premier.querySelector(".postprofile-name a")?.getAttribute("href") ?? null,
    ),
    ariane,
  });
  if (!vu) return;
  if (document.querySelector("[data-wm-signaler]") !== null) return;

  const message = messageDeLaPage();
  if (message === null) return;

  const bouton = document.createElement("a");
  bouton.className = "wm-signaler";
  bouton.dataset.wmSignaler = "";
  bouton.href = adresseDeLaReponse(message);
  bouton.textContent = ETIQUETTE;

  //  À CÔTÉ DE « RÉPONDRE » quand la barre d'actions existe, sous le
  //  premier message sinon. Le repli compte : la barre dépend d'un
  //  gabarit, et un bouton qui disparaît le jour où le gabarit change
  //  ne se remarque pas — c'est une consigne de l'annexe qui ne mène
  //  plus nulle part.
  const barre = document.querySelector(".wm-sujet__boutons");
  if (barre !== null) {
    barre.append(bouton);
    return;
  }
  const repli = document.createElement("div");
  repli.className = "wm-signaler__repli";
  repli.append(bouton);
  premier.after(repli);
}

/** L'instance SCEditor du formulaire, ou `null`. */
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

function remplirLeFormulaire(): void {
  const texte = lireLeFragment(location.hash);
  if (texte === null) return;
  const p = new URLSearchParams(location.search);
  //  ON NE REMPLIT QUE LE BON FORMULAIRE. Un fragment collé sur une
  //  autre page de réponse écrirait dans un message qui n'a rien à
  //  voir — et la personne enverrait ça sans comprendre.
  if (p.get("mode") !== "reply" || p.get("t") !== String(SUJET_SIGNALEMENT)) {
    return;
  }

  let pose = false;
  const ed = editeur();
  if (ed !== null) {
    try {
      //  ON N'ÉCRASE PAS UN BROUILLON. Forumactif rouvre parfois le
      //  formulaire avec un message déjà commencé ; le perdre pour
      //  trois lignes générées serait pire que de ne rien faire.
      const dedans = String(ed.val() ?? "").trim();
      ed.val(dedans === "" ? texte : `${dedans}\n\n${texte}`);
      ed.focus();
      pose = true;
    } catch {
      pose = false;
    }
  }

  //  LE FRAGMENT PART UNE FOIS LU : rechargée, la page le rejouerait
  //  et doublerait le message.
  history.replaceState(null, "", location.pathname + location.search);

  const mot = document.createElement("p");
  mot.className = "wm-signaler__mot";
  mot.dataset.wmSignalerMot = pose ? "pose" : "echec";
  mot.textContent = pose
    ? "Le signalement est écrit ci-dessous. Complète les réponses, relis, " +
      "puis envoie."
    : "Le message n'a pas pu être écrit tout seul. Le voici à coller : " +
      texte;
  const forme = document.querySelector("form") ?? document.body;
  forme.prepend(mot);
}

export function poserLeSignalement(): void {
  poserLeBouton();
  remplirLeFormulaire();
}
