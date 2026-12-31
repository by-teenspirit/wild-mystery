/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  module-protection.ts — l'annexe 16 suit le bottin des rôles
//
//  COUVERT PAR : outils/types.mjs, qui lance outils/protection.mjs
//
//  « Avec les hiérarchies et qui il y a dedans, ce qui est libre ou
//  pas » — 31 décembre 2026.
//
//  La page porte déjà tout le texte, et « Libre » ou « Ouvert » en face
//  de chaque place. Ce module y écrit ce que le staff a posé dans le coin
//  du staff (`les_roles()`, 0212 et 0213). SANS RÉPONSE, ON NE TOUCHE À RIEN.
// ════════════════════════════════════════════════════════════════════

import { parCle, type Role, tenueDeLaPlace } from "../../navigateur/roles.ts";

const PAGE = "[data-wm-protection]";

/** Écrit l'état de chaque place, et les compteurs du récap. Rend combien
 *  de places ont été écrites. */
export function poserLaProtection(doc: Document, roles: readonly Role[]): number {
  const page = doc.querySelector<HTMLElement>(PAGE);
  if (page === null || roles.length === 0) return 0;
  const places = parCle(roles);
  const libres = new Map<string, number>();
  const ouverts = new Set<string>();
  let n = 0;
  for (const ligne of page.querySelectorAll<HTMLElement>("[data-wm-role]")) {
    const r = places.get(ligne.dataset.wmRole ?? "");
    const boite = ligne.querySelector<HTMLElement>(".wm-prot__etat");
    if (r === undefined || boite === null) continue;
    const t = tenueDeLaPlace(r);
    const pastille = doc.createElement("span");
    pastille.className = `wm-bottin-pastille wm-bottin-pastille--${t.etat}`;
    pastille.textContent = t.mot;
    boite.replaceChildren(pastille);
    //  LE ROND : « + » tant qu'on peut la prendre, sinon l'initiale de qui
    //  la tient.
    const siege = ligne.querySelector<HTMLElement>(".wm-prot__siege");
    if (siege !== null) {
      siege.dataset.etat = t.etat;
      siege.textContent = t.etat === "pnj"
        ? "★"
        : t.etat === "libre" || t.etat === "ouvert"
        ? "+"
        : (r.tenus[0]?.qui.slice(0, 1).toUpperCase() ?? "");
    }
    if (t.qui.length > 0) {
      const qui = doc.createElement("span");
      qui.className = "wm-prot__qui";
      qui.textContent = t.qui.join(", ");
      boite.append(qui);
    }
    //  LE CHAMPION D'UNE ARÈNE garde sa clé du bottin (« champion:eau ») :
    //  c'est la page, pas la clé, qui dit dans quel service il compte.
    const ici = ligne.closest("details")
      ?.querySelector<HTMLElement>("[data-wm-prot-compte]")?.dataset.wmProtCompte ?? "";
    libres.set(ici, (libres.get(ici) ?? 0) + (t.etat === "libre" ? 1 : 0));
    if (t.etat === "ouvert") ouverts.add(ici);
    n++;
  }
  for (const c of page.querySelectorAll<HTMLElement>("[data-wm-prot-compte]")) {
    const reste = libres.get(c.dataset.wmProtCompte ?? "");
    if (reste === undefined) continue;
    const s = reste > 1 ? "s" : "";
    c.textContent = reste > 0
      ? `${reste} place${s} libre${s}`
      : ouverts.has(c.dataset.wmProtCompte ?? "")
      ? "Postes ouverts"
      : "Complet";
  }
  return n;
}

/** Les villes du récap et « Voir la base de Phénacit » ouvrent l'onglet
 *  de la ville. Sans les onglets, toute la page est déjà dépliée. */
export function suivreLesVilles(doc: Document): void {
  const page = doc.querySelector<HTMLElement>(PAGE);
  page?.addEventListener("click", (e) => {
    const lien = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
    const slug = lien?.getAttribute("href")?.slice(1) ?? "";
    const onglet = slug === "" ? null : doc.getElementById(`wm-onglet-${slug}`);
    if (onglet === null) return;
    e.preventDefault();
    onglet.click();
    onglet.focus({ preventScroll: true });
    page.scrollIntoView({ block: "start" });
  });
}
