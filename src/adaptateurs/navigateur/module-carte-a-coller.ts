/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-carte-a-coller.ts
//
//  COUVERT PAR : outils/carte-bouton.mjs
//
//  LE MAÎTRE DU JEU POSTE LES CARTES, ET LUI SEUL.
//
//  Du 1er au 23 décembre, un bouton écrivait ici la carte du joueur
//  pendant que la relève (`publier-les-cartes.ts`) en créait une aussi :
//  Jake en avait deux. « Le maître du jeu » — 23 décembre. Le bouton est
//  parti ; à sa place, une phrase évite qu'on en poste une seconde.
//
//  ET LES OUTILS DE LA PAGE DE RÉDACTION, dont la fiche de liens se sert.
// ════════════════════════════════════════════════════════════════════

import { forumDeLAdresse } from "../../navigateur/tableau-des-rp.ts";

/** La section où vivent les cartes. */
export const SECTION = 45;
export const ADRESSE_DES_CARTES = "/f45-cartes-dresseur";

/** Qui regarde la page, tel que Forumactif le pose. */
export function quiRegarde(): { pseudo: string; numero: number | null } | null {
  // deno-lint-ignore no-explicit-any
  const u = (globalThis as any)._userdata;
  if (typeof u !== "object" || u === null) return null;
  if (Number(u.session_logged_in) !== 1) return null;
  const pseudo = typeof u.username === "string" ? u.username.trim() : "";
  if (pseudo === "") return null;
  const n = Number(u.user_id);
  return { pseudo, numero: Number.isInteger(n) && n > 0 ? n : null };
}

/** L'instance SCEditor de la page de rédaction, ou `null`.
 *
 *  LE MÊME SÉLECTEUR QUE PARTOUT : `#text_editor_textarea`. Sur
 *  `/post` c'est l'éditeur principal, pas la réponse rapide, mais
 *  Forumactif lui donne le même identifiant. */
// deno-lint-ignore no-explicit-any
export function editeurDeLaPage(doc: Document): any {
  // deno-lint-ignore no-explicit-any
  const jq = (globalThis as any).jQuery;
  if (typeof jq !== "function") return null;
  const ta = doc.querySelector("#text_editor_textarea");
  if (ta === null) return null;
  try {
    const inst = jq(ta).sceditor("instance");
    return inst !== undefined && inst !== null && typeof inst.val === "function" ? inst : null;
  } catch {
    return null;
  }
}

/** Le titre du sujet, posé seulement s'il est vide.
 *
 *  ON N'ÉCRASE PAS CE QUE LE JOUEUR A TAPÉ. Il a peut-être écrit « Ma
 *  carte » avant de cliquer, et le lui remplacer serait une surprise
 *  désagréable pour un confort.
 *
 *  LE TEXTE VIENT DE `titreDuSujet`, pas d'ici : « il faudrait aussi
 *  pré-remplir le titre : Trainer Card de Jake Dalziel » — et ce titre
 *  est aussi ce que le répertoire cherchera un jour pour retrouver la
 *  carte de quelqu'un. Un mot écrit à deux endroits finit par ne plus
 *  être le même. */
export function poserLeTitre(doc: Document, titre: string): boolean {
  const champ = doc.querySelector<HTMLInputElement>('input[name="subject"]');
  if (champ === null) return false;
  if (champ.value.trim() !== "") return false;
  champ.value = titre;
  return true;
}

/** Écrit le code dans l'éditeur, et dit si ça a marché.
 *
 *  ON N'ÉCRASE PAS UN BROUILLON non plus : si le joueur a commencé à
 *  écrire, le code se met à la suite. */
// deno-lint-ignore no-explicit-any
export function ecrire(ed: any, code: string): boolean {
  try {
    const dedans = String(ed.val() ?? "").trim();
    ed.val(dedans === "" ? code : `${dedans}\n\n${code}`);
    ed.focus();
    return true;
  } catch {
    return false;
  }
}

/** Sur un NOUVEAU sujet de `/f45`, dit que la carte se poste toute seule.
 *
 *  UNE PHRASE, PAS UN BARRAGE : le staff garde le droit d'y écrire. */
export function direQuiPosteLesCartes(doc: Document): boolean {
  const recherche = doc.defaultView?.location.search ?? "";
  if (forumDeLAdresse(recherche) !== SECTION) return false;
  if (new URLSearchParams(recherche).get("mode") !== "newtopic") return false;
  if (doc.querySelector("[data-wm-carte-dit]") !== null) return false;
  const envoi = doc.querySelector<HTMLElement>('input[type="submit"][name="post"]');
  const forme = envoi?.closest("form") ?? doc.querySelector("form");
  if (forme === null) return false;
  const rangee = doc.createElement("div");
  rangee.className = "wm-carte-bouton";
  const dit = doc.createElement("p");
  dit.className = "wm-carte-bouton__dit";
  dit.setAttribute("data-wm-carte-dit", "");
  const lien = doc.createElement("a");
  lien.href = ADRESSE_DES_CARTES;
  lien.textContent = "Voir les cartes";
  dit.append(
    "Tu n'as rien à poster : le Maître du Jeu crée ta carte dresseur " +
      "quand ton personnage est validé, et elle se remplit toute seule. ",
    lien,
  );
  rangee.append(dit);
  forme.before(rangee);
  return true;
}
