// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/forumactif/moderation.ts
//
//  Lire ce que Forumactif offre à un modérateur : le lien qui verrouille
//  un sujet, et le formulaire d'édition d'un message, dont le champ
//  « Modifier le titre du sujet ».
//
//  Relevé le 23 décembre sur /t1033, connecté en staff (lecture seule) :
//
//  - le bouton « Verrouiller le sujet » est un lien
//    `/modcp?mode=lock&t=1033&tid=<32 hexa>` ; `tid` est un jeton de
//    session, jamais stocké, toujours relu sur la page ;
//  - le formulaire d'édition d'un message QUI N'EST PAS LE PREMIER
//    (`/post?p=15869&mode=editpost`, multipart) porte `subject`,
//    `message`, `edit_reason`, deux `auth[]`, `mode=editpost`, `p`, `lt`,
//    le bouton `post`, et pour un modérateur `modif_topic_title`, qui
//    vaut le titre actuel. Puis les cases `disable_html`,
//    `disable_bbcode`, `disable_smilies`, `notify` (cochée), `delete`.
//
//  ── POURQUOI LE MESSAGE DU BILAN, PAS LE PREMIER ────────────────────
//
//  Le premier message est celui d'un joueur, et son formulaire est bien
//  plus gros (type de sujet, calendrier, sondage…) : le renvoyer, c'est
//  risquer d'en perdre un morceau. Le bilan est à nous ; le renvoyer à
//  l'identique ne change que le titre.
// ════════════════════════════════════════════════════════════════════

import type { Champ } from "./publication.ts";

export class ModerationImpossible extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "ModerationImpossible";
  }
}

/** Les entités que Forumactif met dans un attribut ou une zone de texte. */
export function decoderLesEntites(texte: string): string {
  return texte.replace(/&(#x[0-9a-f]+|#[0-9]+|amp|lt|gt|quot|apos|#039);/gi, (_, e: string) => {
    const bas = e.toLowerCase();
    if (bas === "amp") return "&";
    if (bas === "lt") return "<";
    if (bas === "gt") return ">";
    if (bas === "quot") return '"';
    if (bas === "apos" || bas === "#039") return "'";
    const n = bas.startsWith("#x") ? parseInt(bas.slice(2), 16) : parseInt(bas.slice(1), 10);
    return String.fromCodePoint(n);
  });
}

// ── le verrou ───────────────────────────────────────────────────────

export type EtatDuVerrou =
  | { readonly etat: "ouvert"; readonly lien: string }
  | { readonly etat: "verrouille" }
  | { readonly etat: "sans-droit" };

/** Ce que la page d'un sujet dit de son verrou, pour CE compte.
 *
 *  PAR LES PARAMÈTRES, PAS PAR LE TEXTE : le bouton n'a qu'une image
 *  dont l'`alt` dépend de la langue du forum. `mode` et `t` ne
 *  dépendent de rien. */
export function etatDuVerrou(html: string, sujetId: number): EtatDuVerrou {
  let deverrouiller = false;
  for (const m of html.matchAll(/href\s*=\s*["']([^"']*\/modcp\?[^"']*)["']/gi)) {
    const adresse = new URL(decoderLesEntites(m[1]), "https://forum.invalid");
    if (adresse.searchParams.get("t") !== String(sujetId)) continue;
    const mode = adresse.searchParams.get("mode");
    if (mode === "lock") {
      return { etat: "ouvert", lien: `${adresse.pathname}${adresse.search}` };
    }
    if (mode === "unlock") deverrouiller = true;
  }
  //  UN SUJET VERROUILLÉ SE RECONNAÎT AUSSI SANS BOUTON : le bouton de
  //  réponse devient une image « verrouillé ». C'est le filet si le
  //  thème n'affiche pas « Déverrouiller ».
  if (deverrouiller || /sujet est verrouill|reply[_-]locked/i.test(html)) {
    return { etat: "verrouille" };
  }
  return { etat: "sans-droit" };
}

// ── le formulaire d'édition ─────────────────────────────────────────

export type FormulaireDEdition = {
  readonly messageId: number;
  readonly titreDuSujet: string;
  readonly message: string;
  /** Tous les autres champs envoyés par un navigateur, dans l'ordre. */
  readonly champs: readonly Champ[];
};

function attributs(balise: string): Map<string, string> {
  const a = new Map<string, string>();
  for (const m of balise.matchAll(/([\w\-\[\]]+)\s*=\s*"([^"]*)"/g)) {
    a.set(m[1].toLowerCase(), decoderLesEntites(m[2]));
  }
  // `checked` peut venir collé à la balise précédente (`"notify"checked`),
  // ou seul, sans valeur.
  if (/\schecked\b|"checked\b/i.test(balise)) a.set("checked", "checked");
  return a;
}

/** Relit le formulaire d'édition d'un message.
 *
 *  ON N'ENVOIE QUE CE QU'UN NAVIGATEUR ENVERRAIT : les champs cachés et
 *  textes avec leur valeur, les cases COCHÉES seulement (une case non
 *  cochée n'est pas envoyée du tout), le bouton `post` et pas
 *  `preview`. Une case `delete` envoyée par erreur effacerait le bilan. */
export function lireLeFormulaireDEdition(html: string): FormulaireDEdition {
  const debut = html.search(/<form[^>]*name="post"/i);
  if (debut < 0) throw new ModerationImpossible("pas de formulaire d'édition sur la page");
  const fin = html.indexOf("</form>", debut);
  const form = html.slice(debut, fin < 0 ? undefined : fin);

  const zone = form.match(/<textarea[^>]*name="message"[^>]*>([\s\S]*?)<\/textarea>/i);
  if (zone === null) throw new ModerationImpossible("pas de zone de message");
  const message = decoderLesEntites(zone[1]);

  const champs: Champ[] = [];
  let messageId: number | null = null;
  let mode: string | null = null;
  let titre: string | null = null;

  for (const m of form.matchAll(/<input\b[^>]*>/gi)) {
    const a = attributs(m[0]);
    const nom = a.get("name");
    if (nom === undefined) continue;
    const type = (a.get("type") ?? "text").toLowerCase();
    const valeur = a.get("value") ?? "";
    if (type === "checkbox" || type === "radio") {
      if (nom === "delete") continue;
      if (a.has("checked")) champs.push([nom, a.get("value") ?? "on"]);
      continue;
    }
    if (type === "submit") {
      if (nom === "post") champs.push([nom, valeur]);
      continue;
    }
    if (type === "file" || type === "button" || type === "image") continue;
    if (nom === "modif_topic_title") {
      titre = valeur;
      continue;
    }
    if (nom === "p") messageId = Number(valeur);
    if (nom === "mode") mode = valeur;
    champs.push([nom, valeur]);
  }

  if (mode !== "editpost") {
    throw new ModerationImpossible(`mode attendu « editpost », trouvé ${JSON.stringify(mode)}`);
  }
  if (messageId === null || !Number.isInteger(messageId)) {
    throw new ModerationImpossible("pas de champ p");
  }
  if (titre === null) {
    throw new ModerationImpossible(
      "pas de champ « Modifier le titre du sujet » : le Maître du Jeu n'est pas modérateur ici",
    );
  }
  if (!champs.some(([n]) => n === "post")) champs.push(["post", "Envoyer"]);
  return { messageId, titreDuSujet: titre, message, champs };
}

/** Les champs à renvoyer : le message À L'IDENTIQUE, le titre changé. */
export function champsDeLEdition(f: FormulaireDEdition, titre: string): readonly Champ[] {
  const avant: Champ[] = [];
  const apres: Champ[] = [];
  let vu = false;
  for (const c of f.champs) {
    if (c[0] === "subject") {
      avant.push(c);
      avant.push(["message", f.message]);
      vu = true;
    } else (vu ? apres : avant).push(c);
  }
  if (!vu) avant.unshift(["message", f.message]);
  return [...avant, ...apres, ["modif_topic_title", titre]];
}
