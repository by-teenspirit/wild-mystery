/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  js/partenaire.ts — la fiche affichée chez les partenaires.
//
//  Elle vit seule, dans une iframe, sur le forum d'un autre : ce paquet
//  ne charge rien du nôtre, ne stocke rien et n'appelle aucun serveur.
//  Sans lui, la page reste entière ; il n'ajoute que la couture.
//
//  Mesuré par outils/fiche-partenaire.mjs.
// ════════════════════════════════════════════════════════════════════

import { coudre, glisser } from "../src/navigateur/couture-de-la-fiche.ts";

const DUREE = 600;

function brancher(tete: HTMLElement): void {
  const nuit = tete.querySelector<HTMLElement>("[data-fp-nuit]");
  const trait = tete.querySelector<SVGPathElement>("[data-fp-trait]");
  const poignee = tete.querySelector<HTMLElement>("[data-fp-poignee]");
  const tirette = tete.querySelector<HTMLInputElement>("[data-fp-tirette]");
  if (!nuit || !trait || !poignee || !tirette) return;

  const calme = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
  let position = Number(tirette.value);
  let trame = 0;

  const dessiner = (): void => {
    const c = coudre(position, tete.clientWidth, tete.clientHeight);
    nuit.style.clipPath = c.decoupe;
    trait.setAttribute("d", c.trait);
    poignee.style.left = `${c.poignee}px`;
    tirette.value = String(position);
    document.body.classList.toggle("wm-sombre", c.nuit);
  };

  const aller = (but: number): void => {
    cancelAnimationFrame(trame);
    const depart = position;
    const debut = performance.now();
    const pas = (maintenant: number): void => {
      const ecoule = calme.matches ? DUREE : maintenant - debut;
      position = glisser(depart, but, ecoule, DUREE);
      dessiner();
      if (ecoule < DUREE) trame = requestAnimationFrame(pas);
    };
    trame = requestAnimationFrame(pas);
  };

  tirette.addEventListener("input", () => {
    cancelAnimationFrame(trame);
    position = Number(tirette.value);
    dessiner();
  });
  for (const bouton of tete.querySelectorAll<HTMLElement>("[data-fp-aller]")) {
    bouton.addEventListener("click", () => aller(Number(bouton.dataset.fpAller)));
  }
  for (const cache of tete.querySelectorAll<HTMLElement>("[hidden]")) cache.hidden = false;
  new ResizeObserver(dessiner).observe(tete);
  dessiner();
}

const tete = document.querySelector<HTMLElement>("[data-fp-tete]");
if (tete) brancher(tete);
