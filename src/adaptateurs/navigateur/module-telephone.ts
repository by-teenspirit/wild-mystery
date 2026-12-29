/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-telephone.ts
//
//  COUVERT PAR : outils/sommaire.mjs
//
//  La barre du bas, le tiroir du sommaire et les blocs repliés. Tout est
//  posé quelle que soit la largeur : c'est `58-page-par-page.css` qui
//  décide, sous 760 px, de le montrer. Tourner l'écran suffit donc.
//
//  RIEN N'EST CACHÉ SANS CE SCRIPT : les blocs sont dans la page, ouverts,
//  et ce module ne fait qu'y ajouter une classe et un bouton.
// ════════════════════════════════════════════════════════════════════

import {
  barreDuBas,
  correspond,
  type EntreeDuBas,
  type Lieu,
  naitFerme,
  REPLIS,
} from "../../navigateur/telephone.ts";

const SVG = "http://www.w3.org/2000/svg";

const TRACES: Readonly<Record<string, string>> = {
  accueil: "M4 11 12 4l8 7v9h-5v-6H9v6H4Z",
  carnet: "M6 4h12v16H6ZM9 8h6M9 12h6M9 16h3",
  annexes: "M5 5h6v14H5ZM13 5h6v14h-6",
  messages: "M4 5h16v11H11l-4 4v-4H4Z",
  outils: "M4 8h9M17 8h3M15 6v4M4 16h3M11 16h9M9 14v4",
  menu: "M4 7h16M4 12h16M4 17h16",
  sommaire: "M4 7h2M9 7h11M4 12h2M9 12h11M4 17h2M9 17h11",
  onglets: "M4 7h2M9 7h11M4 12h2M9 12h11M4 17h2M9 17h11",
};

function icone(doc: Document, clef: string): SVGElement {
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "wm-bas__icone");
  const p = doc.createElementNS(SVG, "path");
  p.setAttribute("d", TRACES[clef] ?? "");
  svg.appendChild(p);
  return svg;
}

/** Ouvre ou ferme un état porté par `#modernbb` — le `body` du
 *  forum, un `div` sur les pages à part, et le dit au bouton. */
function basculer(doc: Document, classe: string, bouton: Element, force?: boolean): void {
  const racine = doc.getElementById("modernbb") ?? doc.body;
  const ouvert = racine.classList.toggle(classe, force);
  bouton.setAttribute("aria-expanded", String(ouvert));
}

const CLASSE = { outils: "wm-outils-ouverts", tiroir: "wm-tiroir-ouvert" } as const;

function faire(doc: Document, geste: NonNullable<EntreeDuBas["geste"]>, b: Element): void {
  if (geste === "messages") {
    //  La bulle est celle de FAM : on appuie dessus plutôt que d'ouvrir
    //  son tiroir à sa place. Pas de bulle (invité) : la page.
    const bulle = doc.querySelector<HTMLElement>("#FAM-button, #FAM-button-open");
    if (bulle !== null) bulle.click();
    else doc.location.assign("/privmsg?folder=inbox");
    return;
  }
  if (geste === "menu") {
    doc.querySelector<HTMLElement>(".wm-nav__logo")?.click();
    return;
  }
  basculer(doc, CLASSE[geste], b);
}

function entreeEnDOM(doc: Document, e: EntreeDuBas): HTMLElement {
  const n = doc.createElement(e.adresse === null ? "button" : "a");
  n.className = "wm-bas__entree";
  n.dataset.wmBas = e.clef;
  if (e.adresse !== null) {
    (n as HTMLAnchorElement).href = e.adresse;
    if (doc.location?.pathname === e.adresse) n.setAttribute("aria-current", "page");
  } else {
    (n as HTMLButtonElement).type = "button";
    if (e.geste === "outils" || e.geste === "tiroir") n.setAttribute("aria-expanded", "false");
    n.addEventListener("click", () => faire(doc, e.geste!, n));
  }
  n.appendChild(icone(doc, e.clef));
  const mot = doc.createElement("span");
  mot.textContent = e.titre;
  n.appendChild(mot);
  return n;
}

/** Pose la barre du bas. Une seule fois par page. */
export function poserLaBarreDuBas(doc: Document, lieu: Lieu): boolean {
  if (doc.querySelector(".wm-bas") !== null) return false;
  const barre = doc.createElement("nav");
  barre.className = "wm-bas";
  barre.setAttribute("aria-label", "Raccourcis");
  for (const e of barreDuBas(lieu)) barre.appendChild(entreeEnDOM(doc, e));
  //  Dans `#modernbb` : c'est lui que toutes nos feuilles prennent pour
  //  racine. Sur le forum c'est `body` ; sur une page HTML, un bloc.
  (doc.querySelector("#modernbb") ?? doc.body).appendChild(barre);

  const tiroir = barre.querySelector('[data-wm-bas="sommaire"], [data-wm-bas="onglets"]');
  if (tiroir !== null) {
    const voile = doc.createElement("div");
    voile.className = "wm-bas__voile";
    voile.addEventListener("click", () => basculer(doc, CLASSE.tiroir, tiroir, false));
    barre.before(voile);
    doc.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") basculer(doc, CLASSE.tiroir, tiroir, false);
    });
    //  Choisir une page ou un onglet referme le tiroir : dans le carnet
    //  l'onglet change SANS recharger, et il s'ouvrirait derrière.
    doc.querySelector(".wm-annexe__sommaire, .wm-carnet__barre")
      ?.addEventListener("click", (ev) => {
        if ((ev.target as Element).closest("a") !== null) {
          basculer(doc, CLASSE.tiroir, tiroir, false);
        }
      });
  }
  return true;
}

/** Le message, ou la page d'annexe : c'est là-dedans qu'on compte. */
const CADRES = ".postbody, .wm-annexe__corps";

/** Les blocs qui portent un outil vivant ne se replient pas : on vient
 *  pour s'en servir. */
const OUTIL = "button, input, select, textarea, [data-wm-sous-onglets]";

function unRepli(doc: Document, bloc: Element, titre: Element, ferme: boolean): void {
  bloc.classList.add("wm-repli");
  bloc.classList.toggle("wm-repli--ferme", ferme);
  titre.classList.add("wm-repli__tete");
  const b = doc.createElement("button");
  b.type = "button";
  b.className = "wm-repli__bouton";
  const dire = () => {
    const f = bloc.classList.contains("wm-repli--ferme");
    b.setAttribute("aria-expanded", String(!f));
    b.setAttribute("aria-label", f ? "Ouvrir ce bloc" : "Replier ce bloc");
  };
  dire();
  titre.appendChild(b);
  titre.addEventListener("click", (ev) => {
    if ((ev.target as Element).closest("a") !== null) return;
    bloc.classList.toggle("wm-repli--ferme");
    dire();
  });
}

/** Ouvre tout ce qui entoure la cible d'une ancre : un lien vers un bloc
 *  fermé mènerait à un titre. */
export function ouvrirVersLAncre(doc: Document, ancre: string): void {
  if (ancre.length < 2) return;
  ouvrirLesReplisAutour(doc.getElementById(decodeURIComponent(ancre.slice(1))));
}

/** Ouvre chaque bloc replié qui contient ce nœud. */
export function ouvrirLesReplisAutour(noeud: Element | null): void {
  for (let n = noeud; n !== null; n = n.parentElement) {
    if (n.classList.contains("wm-repli--ferme")) {
      n.classList.remove("wm-repli--ferme");
      const b = n.querySelector(".wm-repli__bouton");
      b?.setAttribute("aria-expanded", "true");
      b?.setAttribute("aria-label", "Replier ce bloc");
    }
  }
}

/** Pose les replis. Rend combien de blocs en portent un. */
export function poserLesReplis(doc: Document): number {
  let poses = 0;
  for (const cadre of doc.querySelectorAll(CADRES)) {
    for (const r of REPLIS) {
      const trouves = [...cadre.querySelectorAll(r.bloc)].filter((b) =>
        !b.classList.contains("wm-repli") && b.querySelector(`:scope > ${r.titre}`) !== null
      );
      const parents = r.voisins === true
        ? [...new Set(trouves.map((b) => b.parentElement))]
        : [null];
      for (const parent of parents) {
        const blocs = parent === null
          ? trouves
          : trouves.filter((b) => b.parentElement === parent);
        if (blocs.length < r.des) continue;
        blocs.forEach((b, i) => {
          if (b.querySelector(OUTIL) !== null) return;
          unRepli(
            doc,
            b,
            b.querySelector(`:scope > ${r.titre}`)!,
            naitFerme(r, i, blocs.length),
          );
          poses++;
        });
      }
    }
  }
  if (poses > 0) {
    ouvrirVersLAncre(doc, doc.location?.hash ?? "");
    //  Un lien vers un bloc de la même page l'ouvre AVANT que le
    //  navigateur y descende ; un second appui aussi, l'adresse n'ayant
    //  pas changé — d'où le clic, et pas `hashchange`.
    doc.addEventListener("click", (ev) => {
      const a = (ev.target as Element | null)?.closest?.("a[href*='#']") as
        | HTMLAnchorElement
        | null;
      if (a === null || a === undefined || a.hash.length < 2) return;
      if (a.pathname !== doc.location.pathname || a.host !== doc.location.host) return;
      ouvrirVersLAncre(doc, a.hash);
    });
  }
  return poses;
}

/** Le profil au-dessus d'un message tient sur une ligne au téléphone ; ce
 *  bouton ouvre le reste. Rend combien de profils en portent un. */
export function poserLesProfils(doc: Document): number {
  let poses = 0;
  for (const p of doc.querySelectorAll(".post .postprofile")) {
    const dossier = p.querySelector(".wm-profil__dossier");
    if (dossier === null || p.querySelector(".wm-profil__voir") !== null) continue;
    const b = doc.createElement("button");
    b.type = "button";
    b.className = "wm-profil__voir";
    const dire = () => {
      const f = p.classList.contains("postprofile--ferme");
      b.textContent = f ? "Profil" : "Fermer";
      b.setAttribute("aria-expanded", String(!f));
    };
    p.classList.add("postprofile--ferme");
    dire();
    b.addEventListener("click", () => {
      p.classList.toggle("postprofile--ferme");
      dire();
    });
    dossier.before(b);
    poses++;
  }
  return poses;
}

/** Cent CT, vingt-neuf mille pixels au téléphone : un champ au-dessus de
 *  chaque longue liste, et une carte qui s'ouvre d'un doigt pour lire sa
 *  description. Rend combien de listes ont leur champ. */
export function poserLaRechercheDeBoutique(doc: Document): number {
  let poses = 0;
  for (const liste of doc.querySelectorAll(".wm-boutique__liste")) {
    const articles = [...liste.querySelectorAll<HTMLElement>(".wm-boutique__article")];
    liste.addEventListener("click", (ev) => {
      const cible = ev.target as Element;
      if (cible.closest("button, a, input") !== null) return;
      cible.closest(".wm-boutique__article")?.classList.toggle("wm-boutique__article--ouvert");
    });
    if (
      articles.length < 12 || liste.previousElementSibling?.matches(".wm-boutique__cherche")
    ) {
      continue;
    }
    const champ = doc.createElement("input");
    champ.type = "search";
    champ.className = "wm-boutique__cherche";
    champ.placeholder = "Chercher un nom ou un type";
    champ.setAttribute("aria-label", "Chercher dans cette liste");
    const rien = doc.createElement("p");
    rien.className = "wm-boutique__rien";
    rien.setAttribute("role", "status");
    champ.addEventListener("input", () => {
      let vus = 0;
      for (const a of articles) {
        a.hidden = !correspond(champ.value, a.textContent ?? "");
        if (!a.hidden) vus++;
      }
      rien.textContent = vus === 0 ? "Rien ne correspond." : "";
    });
    liste.before(champ, rien);
    poses++;
  }
  return poses;
}
