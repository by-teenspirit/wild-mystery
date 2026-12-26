/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/sous-onglets.ts
//
//  COUVERT PAR : outils/carnet.mjs — les deux sous-onglets, le bouton
//  qui mène de l'un à l'autre, le choix retenu et l'aide qui suit.
//
//  « appelle cet onglet "gestion des liens" : d'un côté on gère
//  l'affichage (la fiche), de l'autre dans gestion des liens, on gère
//  que ses propres liens » — 26 décembre 2026 (0174).
//
//  Deux pages dans « Ma fiche de liens », un seul aperçu à droite.
//  CHAQUE SOUS-PAGE PORTE SON AIDE (`data-wm-aide-page`) : le « ? »
//  vit dedans et disparaît avec elle, comme celui d'un onglet du carnet.
// ════════════════════════════════════════════════════════════════════

const CLE = "wm-fiche-sous-onglet";

export function poserLesSousOnglets(doc: Document): boolean {
  const onglets = [...doc.querySelectorAll<HTMLElement>("[data-wm-sous]")];
  const pages = [...doc.querySelectorAll<HTMLElement>("[data-wm-sous-page]")];
  if (onglets.length === 0 || pages.length === 0) return false;

  onglets.forEach((o, i) => {
    o.id = `wm-sous-${o.dataset.wmSous}`;
    const page = pages.find((p) => p.dataset.wmSousPage === o.dataset.wmSous);
    if (page !== undefined) {
      page.id = `wm-sous-${o.dataset.wmSous}-page`;
      page.setAttribute("role", "tabpanel");
      page.setAttribute("aria-labelledby", o.id);
      o.setAttribute("aria-controls", page.id);
    }
    //  LES FLÈCHES PASSENT D'UN SOUS-ONGLET À L'AUTRE, comme une vraie
    //  barre d'onglets.
    o.addEventListener("keydown", (e) => {
      const k = (e as KeyboardEvent).key;
      if (k !== "ArrowRight" && k !== "ArrowLeft") return;
      e.preventDefault();
      const voisin =
        onglets[(i + (k === "ArrowRight" ? 1 : -1) + onglets.length) % onglets.length];
      ouvrir(voisin.dataset.wmSous ?? "", true);
    });
    o.addEventListener("click", () => ouvrir(o.dataset.wmSous ?? "", false));
  });

  function ouvrir(nom: string, focaliser: boolean): void {
    if (!onglets.some((o) => o.dataset.wmSous === nom)) return;
    for (const o of onglets) {
      const actif = o.dataset.wmSous === nom;
      o.setAttribute("aria-selected", String(actif));
      o.tabIndex = actif ? 0 : -1;
      if (actif && focaliser) o.focus();
    }
    for (const p of pages) p.hidden = p.dataset.wmSousPage !== nom;
    //  UNE AIDE OUVERTE SE REFERME : elle parlait de l'autre page.
    for (
      const b of doc.querySelectorAll<HTMLElement>(
        '[data-wm-tuto-ouvrir][aria-expanded="true"]',
      )
    ) {
      if (pages.some((p) => p.hidden && p.contains(b))) {
        b.setAttribute("aria-expanded", "false");
        const panneau = doc.getElementById(b.getAttribute("aria-controls") ?? "");
        if (panneau !== null) panneau.hidden = true;
      }
    }
    try {
      globalThis.localStorage?.setItem(CLE, nom);
    } catch { /* sans stockage, on repart de « La fiche » */ }
  }

  for (const b of doc.querySelectorAll<HTMLElement>("[data-wm-sous-aller]")) {
    b.addEventListener("click", () => {
      ouvrir(b.dataset.wmSousAller ?? "", true);
      doc.querySelector(".wm-sous-onglets")?.scrollIntoView({ block: "start" });
    });
  }

  let retenu: string | null = null;
  try {
    retenu = globalThis.localStorage?.getItem(CLE) ?? null;
  } catch { /* rien de retenu */ }
  ouvrir(retenu ?? onglets[0].dataset.wmSous ?? "", false);
  return true;
}
