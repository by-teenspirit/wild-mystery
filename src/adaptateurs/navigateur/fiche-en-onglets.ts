/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/fiche-en-onglets.ts
//
//  COUVERT PAR : outils/fiche-de-liens.mjs — les onglets allumés, le
//  clic, le clavier, l'ancre, et la fiche entière sans le module.
//
//  La fiche publiée porte ses trois parties à la suite et une barre
//  d'onglets cachée (migration 0158). Ce module l'allume : il pose
//  `wm-fdl--vivante`, donne aux étiquettes leur rôle d'onglet, et ne
//  montre qu'une partie à la fois.
//
//  SANS LUI, TOUT SE LIT. C'est la règle de la feuille 43 : une page où
//  ce script ne tourne pas — un lecteur qui le bloque, une erreur
//  ailleurs — montre une fiche complète, pas une fiche à moitié.
//
//  Il sert deux pages : le sujet où la fiche est publiée, et l'aperçu
//  du carnet, qui repeint la fiche à chaque essai et rappelle
//  `allumerLesFiches` sur ce qu'il vient de poser.
// ════════════════════════════════════════════════════════════════════

import {
  ancreDe,
  estUnePartie,
  ongletDArrivee,
  ongletVoisin,
  type Partie,
} from "../../navigateur/fiche-en-onglets.ts";

let compteur = 0;

/** Ce qu'une fiche allumée sait faire après coup : reprendre ses
 *  onglets, quand le script en ajoute un (l'arbre, 0209). */
const allumees = new WeakMap<HTMLElement, { readonly preparer: () => void }>();

function allumer(fiche: HTMLElement, ancre: string, suivreLAncre: boolean): void {
  if (fiche.classList.contains("wm-fdl--vivante")) return;
  const barre = fiche.querySelector<HTMLElement>(".wm-fdl__onglets");
  if (barre === null) return;
  //  LES ONGLETS SE RELISENT À CHAQUE GESTE, et pas une fois pour toutes :
  //  l'onglet « Famille » arrive après le réseau, sur une fiche déjà
  //  allumée (0209).
  const onglets = () => [...barre.querySelectorAll<HTMLElement>("[data-wm-vers]")];
  const parties = () =>
    onglets()
      .map((o) => o.dataset.wmVers)
      .filter((p): p is Partie => estUnePartie(p));
  //  UN SEUL ONGLET N'EN EST PAS UN (0172) : la barre reste cachée et
  //  la partie se lit avec son titre — y compris dans les fiches déjà
  //  postées, qui portent encore une barre d'un seul onglet.
  if (parties().length < 2) return;

  const n = ++compteur;
  const panneau = (p: Partie): HTMLElement | null =>
    fiche.querySelector<HTMLElement>(`[data-wm-panneau="${p}"]`);

  const preparer = (): void => {
    barre.setAttribute("role", "tablist");
    const ouvert = fiche.dataset.wmOuvert;
    for (const o of onglets()) {
      const p = o.dataset.wmVers as Partie;
      o.setAttribute("role", "tab");
      o.id = `wm-fdl-${n}-${p}`;
      const cible = panneau(p);
      if (cible !== null) {
        cible.id = `wm-fdl-${n}-${p}-partie`;
        cible.setAttribute("role", "tabpanel");
        cible.setAttribute("aria-labelledby", o.id);
        o.setAttribute("aria-controls", cible.id);
      }
      //  UN ONGLET ARRIVÉ APRÈS COUP reste fermé : on ne change pas ce
      //  que la personne lisait.
      if (ouvert !== undefined && !o.hasAttribute("aria-selected")) {
        o.setAttribute("aria-selected", "false");
        o.tabIndex = -1;
        if (cible !== null) cible.hidden = true;
      }
    }
  };
  preparer();

  const ouvrir = (p: Partie, focaliser: boolean): void => {
    for (const o of onglets()) {
      const actif = o.dataset.wmVers === p;
      o.setAttribute("aria-selected", String(actif));
      o.tabIndex = actif ? 0 : -1;
      const cible = panneau(o.dataset.wmVers as Partie);
      if (cible !== null) cible.hidden = !actif;
      if (actif && focaliser) o.focus();
    }
    fiche.dataset.wmOuvert = p;
  };

  barre.addEventListener("click", (e) => {
    const o = (e.target as Element | null)?.closest<HTMLElement>("[data-wm-vers]");
    if (o === null || o === undefined || !estUnePartie(o.dataset.wmVers)) return;
    ouvrir(o.dataset.wmVers, false);
    if (suivreLAncre) {
      history.replaceState(null, "", ancreDe(o.dataset.wmVers));
    }
  });
  barre.addEventListener("keydown", (e) => {
    const courant = fiche.dataset.wmOuvert;
    if (!estUnePartie(courant)) return;
    const toutes = parties();
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      ouvrir(ongletVoisin(toutes, courant, e.key === "ArrowRight" ? 1 : -1), true);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      ouvrir(e.key === "Home" ? toutes[0] : toutes[toutes.length - 1], true);
    }
  });

  const depart = ongletDArrivee(parties(), fiche.dataset.wmOnglet ?? null, ancre);
  fiche.classList.add("wm-fdl--vivante");
  allumees.set(fiche, { preparer });
  if (depart !== null) ouvrir(depart, false);
}

/** Après qu'un onglet a été ajouté à une fiche : une fiche allumée le
 *  prend dans sa barre ; une fiche qui n'avait qu'un onglet s'allume
 *  maintenant qu'elle en a deux. */
export function reprendreLesOnglets(
  fiche: HTMLElement,
  ancre = "",
  suivreLAncre = false,
): void {
  const deja = allumees.get(fiche);
  if (deja !== undefined) deja.preparer();
  else allumer(fiche, ancre, suivreLAncre);
}

/**
 *  Allume toutes les fiches de `racine`. `suivreLAncre` : sur le sujet,
 *  un clic écrit `#fiche-rp` dans l'adresse, pour qu'on puisse envoyer
 *  la fiche ouverte sur ses RP. Pas dans l'aperçu du carnet, dont
 *  l'adresse est celle du carnet.
 */
export function allumerLesFiches(
  racine: ParentNode,
  ancre = "",
  suivreLAncre = false,
): number {
  let faites = 0;
  for (const f of racine.querySelectorAll<HTMLElement>(".wm-fdl")) {
    const avant = f.classList.contains("wm-fdl--vivante");
    allumer(f, ancre, suivreLAncre);
    if (!avant && f.classList.contains("wm-fdl--vivante")) faites++;
  }
  return faites;
}
