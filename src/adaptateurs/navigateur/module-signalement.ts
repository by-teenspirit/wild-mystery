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
  ficheOuvreLeMessage,
  lireLeFragment,
  messageEnForme,
  SUJET_SIGNALEMENT,
} from "../../navigateur/signalement-bouton.ts";
import { champsDuSignalement, messageDeSignalement } from "../../navigateur/signalement.ts";
import { ficheVide, lireUneFiche } from "../../navigateur/fiche.ts";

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
function nomDeLaPage(): string | null {
  const chemin = location.pathname;
  //  `pNN` TOLÉRÉ, comme `module-mention.ts` le fait déjà : sans ça le
  //  signalement s'éteignait sur la page 2 d'un sujet.
  if (!/^\/t\d+(?:p\d+)?-/.test(chemin)) return null;
  const corps = document.querySelector(".post .content");
  if (corps === null) return null;
  const html = corps.innerHTML;
  //  PAS `estUneFicheEntiere` : elle est écrite pour la page
  //  d'édition et répond non sur toute fiche POSTÉE, que Forumactif
  //  enveloppe dans un `<div>` de plus. Voir `ficheOuvreLeMessage`.
  if (!ficheOuvreLeMessage(html)) return null;
  try {
    return lireUneFiche(html).nom;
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

  const nom = nomDeLaPage();
  if (nom === null) return;
  const bagage = { fiche: location.pathname, nom };

  const faire = (place: string) => {
    const a = document.createElement("a");
    a.className = "wm-signaler";
    a.dataset.wmSignaler = place;
    a.href = adresseDeLaReponse(bagage);
    a.textContent = ETIQUETTE;
    return a;
  };
  const dejaLa = (place: string) =>
    document.querySelector(`[data-wm-signaler="${place}"]`) !== null;

  //  EN HAUT, à côté de « Répondre » quand la barre d'actions existe,
  //  sous le premier message sinon. Le repli compte : la barre dépend
  //  d'un gabarit, et un bouton qui disparaît le jour où le gabarit
  //  change ne se remarque pas — c'est une consigne de l'annexe qui
  //  ne mène plus nulle part.
  if (!dejaLa("haut")) {
    const barre = document.querySelector(".wm-sujet__boutons");
    if (barre !== null) {
      barre.append(faire("haut"));
    } else {
      const repli = document.createElement("div");
      repli.className = "wm-signaler__repli";
      repli.append(faire("haut"));
      premier.after(repli);
    }
  }

  //  ET EN BAS, à côté d'« Envoyer ». « Mets-le aussi à côté ou en
  //  dessous d'Envoyer » — 30 novembre. C'est là qu'on arrive après
  //  avoir relu sa fiche, et le bouton du haut est à un écran de
  //  défilement de distance.
  //
  //  IL EST POSÉ APRÈS LE BOUTON D'ENVOI, DANS LA MÊME RANGÉE, mais
  //  c'est un `<a>` : il ne peut pas soumettre le formulaire de
  //  réponse rapide, même posé dedans. Un `<button>` sans `type`
  //  l'aurait fait, et la personne aurait posté une réponse vide en
  //  croyant signaler.
  if (!dejaLa("bas")) {
    const envoi = document.querySelector<HTMLElement>(
      '#quick_reply input[type="submit"]',
    );
    if (envoi !== null && envoi.parentElement !== null) {
      const rangee = document.createElement("span");
      rangee.className = "wm-signaler__apres-envoi";
      rangee.append(faire("bas"));
      envoi.after(rangee);
    }
  }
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

/** Écrit dans l'éditeur, et dit si ça a marché. */
// deno-lint-ignore no-explicit-any
function ecrire(ed: any, texte: string): boolean {
  try {
    //  ON N'ÉCRASE PAS UN BROUILLON. Forumactif rouvre parfois le
    //  formulaire avec un message déjà commencé ; le perdre pour huit
    //  lignes générées serait pire que de ne rien faire.
    const dedans = String(ed.val() ?? "").trim();
    ed.val(dedans === "" ? texte : `${dedans}\n\n${texte}`);
    ed.focus();
    return true;
  } catch {
    return false;
  }
}

/** Le mot posé au-dessus du formulaire.
 *
 *  EN CAS D'ÉCHEC, LE MESSAGE EST DONNÉ DANS UNE ZONE DE TEXTE et pas
 *  dans la phrase : huit lignes au milieu d'un paragraphe ne se
 *  sélectionnent pas proprement, et c'est précisément le moment où la
 *  personne a besoin de les copier. */
function direLeResultat(pose: boolean, texte: string): void {
  const mot = document.createElement("div");
  mot.className = "wm-signaler__mot";
  mot.dataset.wmSignalerMot = pose ? "pose" : "echec";
  const phrase = document.createElement("p");
  phrase.className = "wm-signaler__phrase";
  phrase.textContent = pose
    ? "Le signalement est écrit ci-dessous. Complète les réponses, relis, " +
      "puis envoie."
    : "Le message n'a pas pu être écrit tout seul — copie-le d'ici :";
  mot.append(phrase);
  if (!pose) {
    const zone = document.createElement("textarea");
    zone.className = "wm-signaler__copie";
    zone.readOnly = true;
    zone.rows = 8;
    zone.value = texte;
    mot.append(zone);
  }
  const forme = document.querySelector("form") ?? document.body;
  forme.prepend(mot);
}

function remplirLeFormulaire(): void {
  const bagage = lireLeFragment(location.hash);
  if (bagage === null) return;
  const p = new URLSearchParams(location.search);
  //  ON NE REMPLIT QUE LE BON FORMULAIRE. Un fragment collé sur une
  //  autre page de réponse écrirait dans un message qui n'a rien à
  //  voir — et la personne enverrait ça sans comprendre.
  if (p.get("mode") !== "reply" || p.get("t") !== String(SUJET_SIGNALEMENT)) {
    return;
  }

  //  LE FRAGMENT PART TOUT DE SUITE : rechargée, la page le rejouerait
  //  et doublerait le message. On le retire avant d'attendre, pas
  //  après, parce que l'attente peut être interrompue.
  history.replaceState(null, "", location.pathname + location.search);

  //  ── ON ATTEND SCEDITOR ──────────────────────────────────────────
  //
  //  « Quand je signale ma présentation comme terminée, y'a rien
  //  dedans » — 30 novembre. Le message était pourtant juste dans le
  //  lien, au caractère près. C'est une COURSE : Forumactif construit
  //  son éditeur après nos scripts, et au moment où nous passions
  //  `jQuery(…).sceditor("instance")` rendait `undefined`. Une
  //  seconde et demie plus tard, dans la console, elle répondait.
  //
  //  On réessaie donc, dix fois par seconde pendant huit secondes.
  //  Pas un `setTimeout` unique : la durée dépend du réseau de la
  //  personne, et un chiffre fixe est juste chez moi.
  //  LE MESSAGE EST RECONSTRUIT ICI, à partir des deux lignes que le
  //  fragment a portées. Les huit champs et leur contenu viennent de
  //  `signalement.ts`, décidés le 25 novembre ; la mise en forme leur
  //  met le costume d'une fiche.
  const champs = champsDuSignalement({
    fiche: { ...ficheVide(), nom: bagage.nom },
    compte: "",
    presentation: bagage.fiche,
  });
  const enForme = messageEnForme(champs);
  //  LE TEXTE BRUT EST LE REPLI : c'est lui qu'on donne à copier si
  //  l'éditeur ne répond pas, parce qu'un bloc de HTML collé à la
  //  main dans une fenêtre d'écriture s'affiche balises comprises.
  const brut = messageDeSignalement({
    fiche: { ...ficheVide(), nom: bagage.nom },
    compte: "",
    presentation: bagage.fiche,
  });

  const depart = Date.now();
  const essayer = () => {
    const ed = editeur();
    if (ed !== null) {
      direLeResultat(ecrire(ed, enForme), brut);
      return;
    }
    if (Date.now() - depart > 8000) {
      direLeResultat(false, brut);
      return;
    }
    setTimeout(essayer, 100);
  };
  essayer();
}

export function poserLeSignalement(): void {
  poserLeBouton();
  remplirLeFormulaire();
}
