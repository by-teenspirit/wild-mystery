/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/visite-du-carnet.ts
//
//  COUVERT PAR : outils/carnet.mjs, section « la visite guidée ».
//
//  La visite guidée du carnet : un voile, l'onglet éclairé, une bulle
//  à côté. Les arrêts sont dans `src/navigateur/visite-du-carnet.ts`.
//
//  ── ELLE NE S'IMPOSE QU'UNE FOIS ────────────────────────────────────
//
//  À la première ouverture d'un carnet relié, puis plus jamais d'elle-
//  même : `wm.carnet.visite-vue` est posé dès qu'on la passe ou qu'on
//  la finit. « Revoir la visite », en bas de la barre, la relance.
//
//  ── ON NE CLIQUE PAS LES ONGLETS ────────────────────────────────────
//
//  La bulle montre l'onglet, elle ne l'ouvre pas : changer de page sous
//  les pieds de quelqu'un qui lit une bulle le perd. Échap ferme, les
//  flèches avancent et reculent.
// ════════════════════════════════════════════════════════════════════

import { ARRETS, CLEF_VISITE_VUE } from "../../navigateur/visite-du-carnet.ts";

function el(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function vue(): boolean {
  try {
    return localStorage.getItem(CLEF_VISITE_VUE) !== null;
  } catch {
    return true;
  }
}
function marquerVue(): void {
  try {
    localStorage.setItem(CLEF_VISITE_VUE, String(Date.now()));
  } catch { /* rien à retenir en navigation privée */ }
}

let fermerLaVisiteEnCours: (() => void) | null = null;

export function lancerLaVisite(doc: Document): boolean {
  fermerLaVisiteEnCours?.();
  const arrets = ARRETS.filter((a) =>
    doc.querySelector(`[data-wm-carnet-onglet="${a.onglet}"]`) !== null
  );
  if (arrets.length === 0) return false;

  const voile = el(doc, "div", "wm-visite");
  const bulle = el(doc, "div", "wm-visite__bulle");
  bulle.setAttribute("role", "dialog");
  bulle.setAttribute("aria-modal", "true");
  bulle.setAttribute("aria-labelledby", "wm-visite-titre");
  const pointe = el(doc, "span", "wm-visite__pointe");
  const compte = el(doc, "p", "wm-visite__compte");
  const titre = el(doc, "p", "wm-visite__titre");
  titre.id = "wm-visite-titre";
  const dit = el(doc, "p", "wm-visite__dit");
  const points = el(doc, "div", "wm-visite__points");
  const gestes = el(doc, "div", "wm-visite__gestes");
  const passer = el(doc, "button", "wm-visite__passer", "Passer") as HTMLButtonElement;
  const retour = el(
    doc,
    "button",
    "wm-visite__bouton wm-visite__bouton--doux",
    "Retour",
  ) as HTMLButtonElement;
  const suivant = el(doc, "button", "wm-visite__bouton", "Suivant") as HTMLButtonElement;
  for (const b of [passer, retour, suivant]) b.type = "button";
  gestes.append(passer, el(doc, "span", "wm-visite__ressort"), retour, suivant);
  bulle.append(pointe, compte, titre, dit, points, gestes);
  //  DANS `#modernbb`, pas dans `<body>` : toutes nos règles y sont
  //  enracinées, et la bulle posée à côté n'aurait aucun style.
  (doc.getElementById("modernbb") ?? doc.body).append(voile, bulle);

  let i = 0;
  let cible: HTMLElement | null = null;

  const placer = () => {
    if (cible === null) return;
    const r = cible.getBoundingClientRect();
    const large = doc.documentElement.clientWidth;
    const b = bulle.getBoundingClientRect();
    //  ONGLET INVISIBLE (barre repliée au téléphone) : la bulle se pose
    //  au milieu, sans pointe — elle dit quand même où chercher.
    if (r.width === 0 || r.height === 0) {
      bulle.classList.add("wm-visite__bulle--seule");
      bulle.style.left = `${Math.max(12, (large - b.width) / 2)}px`;
      bulle.style.top = "20vh";
      return;
    }
    bulle.classList.remove("wm-visite__bulle--seule");
    const aDroite = r.right + 18 + b.width <= large - 12;
    bulle.classList.toggle("wm-visite__bulle--dessous", !aDroite);
    if (aDroite) {
      bulle.style.left = `${r.right + 16}px`;
      bulle.style.top = `${Math.max(12, r.top + r.height / 2 - 34)}px`;
    } else {
      const gauche = Math.min(Math.max(12, r.left), large - b.width - 12);
      bulle.style.left = `${gauche}px`;
      bulle.style.top = `${r.bottom + 14}px`;
      pointe.style.left = `${
        Math.max(16, Math.min(b.width - 24, r.left + r.width / 2 - gauche - 8))
      }px`;
    }
  };

  const montrer = (n: number) => {
    i = n;
    cible?.classList.remove("wm-visite__cible");
    const a = arrets[i];
    cible = doc.querySelector<HTMLElement>(`[data-wm-carnet-onglet="${a.onglet}"]`);
    cible?.classList.add("wm-visite__cible");
    cible?.scrollIntoView({ block: "nearest", inline: "nearest" });
    compte.textContent = `${i + 1} sur ${arrets.length}`;
    titre.textContent = a.titre;
    dit.textContent = a.dit;
    points.replaceChildren(
      ...arrets.map((_, k) =>
        el(doc, "span", k <= i ? "wm-visite__point wm-visite__point--fait" : "wm-visite__point")
      ),
    );
    retour.hidden = i === 0;
    suivant.textContent = i === arrets.length - 1 ? "C'est parti !" : "Suivant";
    placer();
    suivant.focus();
  };

  const fermer = () => {
    cible?.classList.remove("wm-visite__cible");
    voile.remove();
    bulle.remove();
    doc.removeEventListener("keydown", clavier);
    doc.defaultView?.removeEventListener("resize", placer);
    marquerVue();
    fermerLaVisiteEnCours = null;
  };
  const clavier = (e: KeyboardEvent) => {
    if (e.key === "Escape") fermer();
    else if (e.key === "ArrowRight") i < arrets.length - 1 ? montrer(i + 1) : fermer();
    else if (e.key === "ArrowLeft" && i > 0) montrer(i - 1);
  };
  passer.addEventListener("click", fermer);
  voile.addEventListener("click", fermer);
  retour.addEventListener("click", () => montrer(Math.max(0, i - 1)));
  suivant.addEventListener("click", () => (i < arrets.length - 1 ? montrer(i + 1) : fermer()));
  doc.addEventListener("keydown", clavier);
  doc.defaultView?.addEventListener("resize", placer);
  fermerLaVisiteEnCours = fermer;
  montrer(0);
  return true;
}

/** Branche « Revoir la visite » et lance la première, si elle n'a
 *  jamais été vue sur ce navigateur. */
export function brancherLaVisite(doc: Document): void {
  const lien = doc.querySelector<HTMLAnchorElement>("[data-wm-carnet-visite]");
  if (lien !== null && lien.dataset.wmBranche !== "oui") {
    lien.dataset.wmBranche = "oui";
    lien.addEventListener("click", (e) => {
      e.preventDefault();
      lancerLaVisite(doc);
    });
  }
  if (!vue()) lancerLaVisite(doc);
}
