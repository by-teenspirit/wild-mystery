/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-fiche-a-coller.ts
//
//  COUVERT PAR : outils/fiche-de-liens.mjs — le bouton posé au bon
//  endroit, ce qu'il écrit, et ce qu'il dit quand il ne peut pas.
//
//  « Qu'on poste ici : f78-repertoires-liens-rp quand on a cliqué sur
//  "poster ma fiche de liens" (depuis le carnet de bord) ou "nouveau
//  sujet" (depuis le forum). » — 3 décembre 2026.
//
//  ── LA SECONDE MOITIÉ DE LA PHRASE ──────────────────────────────────
//
//  Le carnet sait déjà publier : il copie le texte et ouvre l'éditeur.
//  Mais quelqu'un qui clique « Nouveau sujet » DEPUIS LE FORUM arrive
//  devant une boîte vide, sans savoir qu'un modèle l'attend ailleurs.
//
//  C'EST EXACTEMENT CE QUE FAIT LA CARTE DRESSEUR depuis le
//  1er décembre, sur f45, et ce module en reprend la forme — les
//  mêmes fonctions, le même bouton, la même règle.
//
//  ── LA RÈGLE DU PROJET NE BOUGE PAS ─────────────────────────────────
//
//  « Aucun robot ne poste la fiche de son personnage » : le joueur
//  clique, notre JavaScript écrit, le joueur envoie. Ce bouton remplit
//  l'éditeur ; il n'appuie sur rien.
//
//  ── POURQUOI IL FAUT LE LAISSEZ-PASSER ──────────────────────────────
//
//  `fiche_a_publier` est ouverte à `authenticated`, et c'est la bonne
//  politique : la fiche contient ce que le joueur a choisi de ne PAS
//  montrer tant qu'il ne publie pas. Sans laissez-passer utilisable, le
//  bouton le dit et renvoie au carnet, plutôt que d'écrire une fiche
//  vide dans l'éditeur.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import { ecrire, editeurDeLaPage, poserLeTitre, quiRegarde } from "./module-carte-a-coller.ts";
import { forumDeLAdresse } from "../../navigateur/tableau-des-rp.ts";
import { FORUM_DES_FICHES } from "../../navigateur/fiche-de-liens.ts";
import { CLE_D_ENVOI } from "./fiche-publiee.ts";

/** L'adresse, et elle seule : le bon forum, et un NOUVEAU sujet.
 *
 *  SORTIE À PART POUR QUE LE GUETTEUR PUISSE LA POSER SEUL. Sur toute
 *  autre page il n'y a pas seulement rien à poser, il n'y a rien à
 *  guetter — et un observateur qui tourne quinze secondes sur chaque
 *  page du forum pour ne jamais rien trouver est une fuite. */
export function adresseQuiVeutLaFiche(recherche: string): boolean {
  if (forumDeLAdresse(recherche) !== FORUM_DES_FICHES) return false;
  return new URLSearchParams(recherche).get("mode") === "newtopic";
}

/** On arrive de « Publier ma fiche » : le carnet a mis `wm=fiche` dans
 *  l'adresse. Le clic a déjà été fait là-bas, on n'en demande pas un
 *  deuxième. Venu de « Nouveau sujet », rien ne s'écrit sans clic. */
export function vientDuCarnet(recherche: string): boolean {
  return adresseQuiVeutLaFiche(recherche) &&
    new URLSearchParams(recherche).get("wm") === "fiche";
}

export type RouagesDeLaFiche = {
  doc?: Document;
  /** Le texte de la fiche, ou `null` si on n'a pas pu le lire. */
  readonly fiche: () => Promise<string | null>;
  /** Le titre à proposer pour le sujet. */
  readonly titre: () => string;
};

export function poserLeBoutonDeLaFiche(r: RouagesDeLaFiche): boolean {
  const doc = r.doc ?? document;
  const qui = quiRegarde();
  if (qui === null) return false;
  if (!adresseQuiVeutLaFiche(doc.defaultView?.location.search ?? "")) return false;
  if (editeurDeLaPage(doc) === null) return false;
  //  DEUX FOIS NE DONNE PAS DEUX BOUTONS : ce module peut être rappelé
  //  si la page change d'onglet d'édition.
  if (doc.querySelector("[data-wm-fiche-ecrire]") !== null) return false;

  const rangee = doc.createElement("div");
  rangee.className = "wm-carte-bouton";

  const dit = doc.createElement("p");
  dit.className = "wm-carte-bouton__dit";
  dit.setAttribute("data-wm-fiche-dit", "");
  //  CE QUE LE BOUTON FAIT, ÉCRIT AVANT QU'ON CLIQUE — et d'où vient
  //  ce qu'il écrit, parce que c'est la question suivante.
  dit.textContent = "Le modèle se remplit avec ce que tu as rangé dans ton carnet : " +
    "ton identité, ton histoire, tes liens, tes RP. Tu relis, tu envoies.";
  rangee.append(dit);

  const faire = doc.createElement("button");
  faire.type = "button";
  faire.className = "wm-carnet__bouton wm-carnet__bouton--plein";
  faire.setAttribute("data-wm-fiche-ecrire", "");
  faire.textContent = "Écrire ma fiche de liens";
  rangee.append(faire);

  const resultat = doc.createElement("p");
  resultat.className = "wm-carte-bouton__resultat";
  resultat.setAttribute("data-wm-fiche-resultat", "");
  rangee.append(resultat);

  const seule = vientDuCarnet(doc.defaultView?.location.search ?? "");
  //  LE CARNET A AUSSI COPIÉ LE TEXTE : si l'écriture échoue, il reste
  //  à le coller, et on le dit.
  const secours = seule ? " Ou clique dans le message et colle : ta fiche est copiée." : "";

  faire.addEventListener("click", () => {
    faire.disabled = true;
    void (async () => {
      const texte = await r.fiche().catch(() => null);
      if (texte === null || texte.trim() === "") {
        //  ON NE COLLE PAS UNE FICHE VIDE. Un modèle sans contenu
        //  posté dans le répertoire y reste, et personne ne saura
        //  qu'il attendait le carnet.
        resultat.textContent = "Ta fiche n'a pas pu être lue. Ouvre ton carnet de bord, " +
          "onglet « Ma fiche de liens », et publie-la de là." + secours;
        faire.disabled = false;
        return;
      }
      const ed = editeurDeLaPage(doc);
      if (ed === null || !ecrire(ed, texte)) {
        resultat.textContent = "L'éditeur n'a pas répondu. Recharge la page." + secours;
        faire.disabled = false;
        return;
      }
      poserLeTitre(doc, r.titre());
      resultat.textContent = "Ta fiche est écrite dans le message, plus bas. Relis-la, puis " +
        "clique sur « Envoyer ».";
      if (seule) {
        dit.remove();
        faire.remove();
        //  L'ÉDITEUR A PRIS LE FOCUS, et la bannière occupe tout le haut :
        //  on ramène la page sur ce qui vient de se passer.
        rangee.scrollIntoView({ block: "center" });
      }
      //  L'ENVOI EST RETENU : en arrivant sur le sujet, la page dira au
      //  carnet que cette fiche-là est publiée, et à jour.
      doc.querySelector("#text_editor_textarea")?.closest("form")?.addEventListener(
        "submit",
        () => {
          try {
            globalThis.sessionStorage?.setItem(CLE_D_ENVOI, String(Date.now()));
          } catch { /* stockage refusé : la page retrouvera la fiche sans la dire à jour */ }
        },
      );
    })();
  });

  const editeur = doc.querySelector("#text_editor_textarea");
  const ou = editeur?.closest("form") ?? doc.querySelector("#main-content") ?? doc.body;
  ou?.prepend(rangee);
  if (seule && String(editeurDeLaPage(doc)?.val() ?? "").trim() === "") faire.click();
  return true;
}

/** Pose le bouton, et attend l'éditeur s'il n'est pas encore là.
 *
 *  LA BARRIÈRE D'ADRESSE AVANT L'OBSERVATEUR, pas dedans : c'est le
 *  mot de `guetterLEditeur` dans `module-mention.ts`, et la même
 *  raison. */
export function guetterLeBoutonDeLaFiche(
  r: RouagesDeLaFiche & { limiteMs?: number },
): void {
  const doc = r.doc ?? document;
  if (!adresseQuiVeutLaFiche(doc.defaultView?.location.search ?? "")) return;
  if (poserLeBoutonDeLaFiche(r)) return;
  const racine = doc.documentElement;
  if (racine === null) return;
  const obs = new MutationObserver(() => {
    if (poserLeBoutonDeLaFiche(r)) obs.disconnect();
  });
  obs.observe(racine, { childList: true, subtree: true });
  globalThis.setTimeout(() => obs.disconnect(), r.limiteMs ?? 15000);
}

/** Le texte de la fiche, lu par `fiche_a_publier`.
 *
 *  LE MÊME APPEL QUE LE CARNET, et c'est voulu : deux chemins vers le
 *  même texte finissent par produire deux textes. */
export async function ficheDepuisLaBase(
  acces: ConfigSupabase,
  jeton: string,
  forumUserId: number,
): Promise<string | null> {
  const r = await fetch(`${acces.url}/rest/v1/rpc/fiche_a_publier`, {
    method: "POST",
    credentials: "omit",
    headers: {
      apikey: acces.clePubliable,
      Authorization: `Bearer ${jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ p: { forumUserId } }),
  }).catch(() => null);
  if (r === null || !r.ok) {
    console.error("wm/fiche : la base a refusé —", r?.status);
    return null;
  }
  const dit = await r.json().catch(() => null);
  if (typeof dit !== "object" || dit === null) return null;
  const texte = (dit as Record<string, unknown>).texte;
  return typeof texte === "string" ? texte : null;
}
