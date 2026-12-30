/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  module-postes-des-roles.ts — l'état des postes écrits dans un sujet
//
//  COUVERT PAR : outils/pre-liens.mjs (le bloc « t1002 et t28 suivent le bottin »)
//
//  « Ici, faut que les rôles soient actualisés aussi » — 29 décembre
//  2026, sur t1002 (Les champions). Chaque poste du sujet porte
//  `data-wm-role="<clé du bottin>"` ; on y réécrit son état depuis
//  `les_roles()` (0201). Le sujet collé reste la version sans réseau :
//  sans réponse, on n'y touche pas.
//
//  « On peut faire en sorte que ça suive automatiquement le bottin ? »
//  — le même jour, pour ne pas recoller t1002. UN POSTE COLLÉ AVANT LA
//  CLÉ se reconnaît à son lien : il mène au forum de son arène, et
//  `arenes.json` dit laquelle.
// ════════════════════════════════════════════════════════════════════

import { cleDuPosteParAdresse, motDuPoste, parCle, type Role } from "../../navigateur/roles.ts";

export const POSTES_DES_ROLES = "[data-wm-role], a.wm-poste";

/** Réécrit l'état de chaque poste connu du bottin. Rend combien ont
 *  été réécrits. */
export function poserLesPostesDesRoles(
  doc: Document,
  roles: readonly Role[],
  arenes: readonly { readonly slug: string; readonly forum: string }[] = [],
): number {
  if (roles.length === 0) return 0;
  const places = parCle(roles);
  let n = 0;
  for (const poste of doc.querySelectorAll<HTMLElement>(POSTES_DES_ROLES)) {
    const cle = poste.dataset.wmRole ??
      cleDuPosteParAdresse(poste.getAttribute("href") ?? "", arenes) ?? "";
    const r = places.get(cle);
    const etat = poste.querySelector<HTMLElement>(".wm-poste__etat");
    if (r === undefined || etat === null) continue;
    const { mot, reserve } = motDuPoste(r);
    etat.textContent = mot;
    etat.classList.toggle("wm-poste__etat--reserve", reserve);
    etat.classList.toggle("wm-poste__etat--pris", mot === "poste pris");
    n++;
  }
  return n;
}
