/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/fiche-publiee.ts
//
//  COUVERT PAR : outils/fiche-de-liens.mjs — la fiche retrouvée sur son
//  sujet, le bouton « Actualiser ma fiche », et l'édition qui se
//  remplit.
//
//  « il ne détecte pas que ma fiche de liens est publiée et ne
//  l'actualise pas » ; « on peut faire un bouton sinon pour actualiser
//  la fiche ? » — 23 décembre 2026, /t1039.
//
//  Le bouton rouvre l'édition du message avec la fiche à jour dedans.
//  Le joueur relit et envoie : aucun robot ne poste sa fiche.
// ════════════════════════════════════════════════════════════════════
import { editeurDeLaPage } from "./module-carte-a-coller.ts";
import {
  adresseDActualisation,
  type CeQueLeCarnetSait,
  envoiRecent,
  estSaFiche,
  type PremierMessageVu,
  quoiFaireDeSaFiche,
  remplacerLaFiche,
  veutLActualisation,
} from "../../navigateur/fiche-de-liens.ts";

/** La clé où l'on retient qu'une fiche vient d'être envoyée. */
export const CLE_D_ENVOI = "wm.fiche.envoyee";

export type RouagesDeLaFichePubliee = {
  doc?: Document;
  /** Le numéro de membre de celui qui regarde, ou `null`. */
  readonly moi: () => number | null;
  /** Ce que `fiche_a_publier` sait, ou `null`. */
  readonly etat: () => Promise<CeQueLeCarnetSait | null>;
  /** `fiche_retrouvee` : vrai si la base a retenu le message. */
  readonly retrouvee: (sujetId: number, messageId: number) => Promise<boolean>;
  /** `fiche_est_publiee` : vrai si la base a figé l'empreinte. */
  readonly publiee: (sujetId: number, messageId: number) => Promise<boolean>;
  /** Le texte de la fiche, ou `null`. */
  readonly texte: () => Promise<string | null>;
  readonly stockage?: Storage | null;
  readonly maintenant?: () => number;
};

function stockageDe(r: RouagesDeLaFichePubliee): Storage | null {
  if (r.stockage !== undefined) return r.stockage;
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/** Le premier message du sujet, lu dans la page. */
export function premierMessageDe(doc: Document): PremierMessageVu & { post: Element | null } {
  const post = [...doc.querySelectorAll(".post")].find((p) => /^p\d+$/.test(p.id)) ?? null;
  const sujet = /\/t(\d+)/.exec(doc.defaultView?.location.pathname ?? "");
  const auteur = /\/u(\d+)/.exec(
    post?.querySelector(".postprofile-name a")?.getAttribute("href") ?? "",
  );
  return {
    post,
    sujetId: sujet === null ? null : Number(sujet[1]),
    messageId: post === null ? null : Number(post.id.slice(1)),
    auteurId: auteur === null ? null : Number(auteur[1]),
    ariane: [...doc.querySelectorAll('.wm-sujet__ariane a[href^="/f"]')]
      .map((a) => a.getAttribute("href") ?? ""),
    estUneFiche: (post?.querySelector(".content .wm-fdl") ?? null) !== null,
  };
}

/** Sur le sujet de SA fiche : le carnet apprend où elle est, et le
 *  bouton « Actualiser ma fiche » se pose sous le message. */
export async function reconnaitreSaFiche(r: RouagesDeLaFichePubliee): Promise<boolean> {
  const doc = r.doc ?? document;
  const vu = premierMessageDe(doc);
  if (!estSaFiche(r.moi(), vu) || vu.post === null) return false;
  const sujetId = vu.sujetId as number;
  const messageId = vu.messageId as number;
  if (doc.querySelector("[data-wm-fiche-actualiser]") !== null) return false;

  const stockage = stockageDe(r);
  const maintenant = (r.maintenant ?? Date.now)();
  const revient = envoiRecent(stockage?.getItem(CLE_D_ENVOI) ?? null, maintenant);
  let sait = await r.etat().catch(() => null);
  const geste = quoiFaireDeSaFiche(sait, vu, revient);
  if (geste === "publiee" && await r.publiee(sujetId, messageId).catch(() => false)) {
    stockage?.removeItem(CLE_D_ENVOI);
    sait = { sujetId, messageId, aChange: false };
  } else if (
    geste === "retrouvee" && await r.retrouvee(sujetId, messageId).catch(() => false)
  ) {
    sait = { sujetId, messageId, aChange: true };
  }

  const rangee = doc.createElement("div");
  rangee.className = "wm-carte-bouton wm-fiche-publiee";
  const dit = doc.createElement("p");
  dit.className = "wm-carte-bouton__dit";
  dit.setAttribute("data-wm-fiche-publiee-dit", "");
  const aJour = sait !== null && !sait.aChange;
  dit.textContent = aJour
    ? "Ta fiche est à jour avec ton carnet."
    : "Ta fiche a changé dans ton carnet depuis ce message.";
  rangee.append(dit);
  const bouton = doc.createElement("a");
  bouton.className = aJour ? "wm-carnet__bouton" : "wm-carnet__bouton wm-carnet__bouton--plein";
  bouton.setAttribute("data-wm-fiche-actualiser", "");
  bouton.href = adresseDActualisation(messageId);
  bouton.textContent = "Actualiser ma fiche";
  rangee.append(bouton);
  const contenu = vu.post.querySelector(".content");
  (contenu ?? vu.post).after(rangee);
  return true;
}

/** Sur l'édition demandée par le bouton : la fiche à jour s'écrit dans
 *  l'éditeur, et l'envoi est retenu pour que le sujet la dise à jour. */
export function poserLActualisation(r: RouagesDeLaFichePubliee): boolean {
  const doc = r.doc ?? document;
  if (veutLActualisation(doc.defaultView?.location.search ?? "") === null) return false;
  const ed = editeurDeLaPage(doc);
  if (ed === null) return false;
  if (doc.querySelector("[data-wm-fiche-actualisation]") !== null) return false;

  const note = doc.createElement("p");
  note.className = "wm-carte-bouton__resultat";
  note.setAttribute("data-wm-fiche-actualisation", "");
  note.textContent = "Ta fiche à jour s'écrit dans le message…";
  const formulaire = doc.querySelector("#text_editor_textarea")?.closest("form") ?? null;
  (formulaire ?? doc.querySelector("#main-content") ?? doc.body)?.prepend(note);

  void (async () => {
    const texte = await r.texte().catch(() => null);
    if (texte === null || texte.trim() === "") {
      //  ON N'EFFACE PAS LE MESSAGE avec une fiche vide.
      note.textContent = "Ta fiche n'a pas pu être lue. Ton message n'a pas été touché.";
      return;
    }
    let dedans: string;
    try {
      dedans = String(ed.val() ?? "");
    } catch {
      note.textContent = "L'éditeur n'a pas répondu. Recharge la page.";
      return;
    }
    //  UN MESSAGE VIDE RECOIT LA FICHE ; UN MESSAGE QUI EN PORTE UNE LA
    //  VOIT REMPLACÉE, et le reste demeure ; un message sans fiche n'est
    //  pas le sien à réécrire.
    const neuf = dedans.trim() === "" ? texte : remplacerLaFiche(dedans, texte);
    if (neuf === null) {
      note.textContent = "Ce message ne contient pas ta fiche. Il n'a pas été touché.";
      return;
    }
    try {
      ed.val(neuf);
      ed.focus();
    } catch {
      note.textContent = "L'éditeur n'a pas répondu. Recharge la page.";
      return;
    }
    note.textContent = "Ta fiche à jour est dans le message. Relis-la, et envoie.";
    formulaire?.addEventListener("submit", () => {
      stockageDe(r)?.setItem(CLE_D_ENVOI, String((r.maintenant ?? Date.now)()));
    });
  })();
  return true;
}

/** Attend l'éditeur, qui arrive après le chargement. */
export function guetterLActualisation(
  r: RouagesDeLaFichePubliee & { limiteMs?: number },
): void {
  const doc = r.doc ?? document;
  if (veutLActualisation(doc.defaultView?.location.search ?? "") === null) return;
  if (poserLActualisation(r)) return;
  const racine = doc.documentElement;
  if (racine === null) return;
  const obs = new MutationObserver(() => {
    if (poserLActualisation(r)) obs.disconnect();
  });
  obs.observe(racine, { childList: true, subtree: true });
  globalThis.setTimeout(() => obs.disconnect(), r.limiteMs ?? 15000);
}
