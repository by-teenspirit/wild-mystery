/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  Le répertoire des pré-liens, dans le premier message de t28.
//
//  COUVERT PAR : outils/pre-liens.mjs
//
//  « Affiche le répertoire des pré-liens en 2 onglets : ceux du staff &
//  ceux des membres. En premier, l'onglet membres. » — 23 décembre. La
//  galerie pour les membres, le registre pour le staff : choisis sur
//  maquette.
//
//  LE NAVIGATEUR LIT LES SUJETS, la relève n'y est pour rien : le forum
//  des pré-liens est public, et ce qu'on y corrige se voit au prochain
//  chargement. Un pré-lien déplacé dans « Pré-liens pris » quitte le
//  forum, donc la page.
// ════════════════════════════════════════════════════════════════════

import { nomDuType } from "../../navigateur/marche.ts";
import {
  combienDuStaff,
  type Personnage,
  preLienDuSujet,
  type PreLienLu,
  type PreLiensDuStaff,
} from "../../navigateur/repertoire-des-pre-liens.ts";

export const REPERTOIRE_DES_PRE_LIENS = "[data-wm-pre-liens]";

/** Où mène ce que le staff propose. */
const CHAMPIONS = "/t1002-les-champions";
const JOUABLES = "/h6-personnages-jouables-champions-celebrites";
const INTRIGUES = "/t1009-pre-liens-de-rhode";

// ── lire le forum ───────────────────────────────────────────────────

export type LireLaPage = (adresse: string) => Promise<string>;

/** Ce qu'on a lu, gardé le temps de quelques pages. */
export type Memoire = {
  lire(): readonly PreLienLu[] | null;
  garder(lus: readonly PreLienLu[]): void;
};

const analyser = (html: string): Document => new DOMParser().parseFromString(html, "text/html");

const DE_FRONT = 4;

/** Les pré-liens des membres, dans l'ordre du forum.
 *
 *  UN SUJET ILLISIBLE NE FAIT PAS TOMBER LES AUTRES, mais alors on ne
 *  retient rien : la prochaine page réessaiera. */
export async function lireLesPreLiens(
  forumId: number,
  lire: LireLaPage,
  memoire: Memoire,
): Promise<readonly PreLienLu[]> {
  const gardes = memoire.lire();
  if (gardes !== null) return gardes;

  const pages = [`/f${forumId}-`];
  const sujets = new Map<string, { adresse: string; titre: string }>();
  const suivante = new RegExp(`^/f${forumId}p\\d+-`);
  for (let i = 0; i < pages.length; i += 1) {
    const doc = analyser(await lire(pages[i]));
    for (const a of doc.querySelectorAll<HTMLAnchorElement>("a.topictitle")) {
      const adresse = (a.getAttribute("href") ?? "").replace(/[?#].*$/, "");
      const id = /^\/t(\d+)(?:p\d+)?-/.exec(adresse);
      if (id === null) continue;
      sujets.set(id[1], {
        //  TOUJOURS LA PREMIÈRE PAGE : le pré-lien est le premier message.
        adresse: adresse.replace(/^(\/t\d+)p\d+-/, "$1-"),
        titre: (a.textContent ?? "").trim(),
      });
    }
    for (const a of doc.querySelectorAll<HTMLAnchorElement>("a[href]")) {
      const adresse = (a.getAttribute("href") ?? "").replace(/[?#].*$/, "");
      if (suivante.test(adresse) && !pages.includes(adresse)) pages.push(adresse);
    }
  }

  const file = [...sujets.values()];
  const lus: (PreLienLu | null)[] = file.map(() => null);
  let entier = true;
  let rang = 0;
  const ouvrier = async (): Promise<void> => {
    while (rang < file.length) {
      const ici = rang++;
      try {
        const doc = analyser(await lire(file[ici].adresse));
        //  LE PREMIER MESSAGE SEUL : quelqu'un peut citer un pré-lien
        //  dans une réponse.
        const bloc = doc.querySelector(".postbody .content")?.querySelector(".wmp");
        if (bloc) lus[ici] = preLienDuSujet(bloc.outerHTML, file[ici]);
      } catch {
        entier = false;
      }
    }
  };
  await Promise.all(Array.from({ length: DE_FRONT }, ouvrier));
  const trouves = lus.filter((x): x is PreLienLu => x !== null);
  if (entier) memoire.garder(trouves);
  return trouves;
}

/** Dix minutes dans l'onglet du navigateur. PAS PLUS : un pré-lien pris
 *  doit disparaître. */
export function memoireDeSession(
  coffre: Pick<Storage, "getItem" | "setItem">,
  maintenant: () => number,
): Memoire {
  const CLEF = "wm-pre-liens-1";
  const DUREE = 10 * 60 * 1000;
  return {
    lire(): readonly PreLienLu[] | null {
      try {
        const lu = JSON.parse(coffre.getItem(CLEF) ?? "null");
        const age = maintenant() - Number(lu?.le);
        return age >= 0 && age < DUREE && Array.isArray(lu.lus) ? lu.lus : null;
      } catch {
        return null;
      }
    },
    garder(lus): void {
      try {
        coffre.setItem(CLEF, JSON.stringify({ le: maintenant(), lus }));
      } catch { /* Coffre plein ou interdit : on relira. */ }
    },
  };
}

// ── dessiner ────────────────────────────────────────────────────────

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  nom: K,
  classe = "",
  texte?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(nom);
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Le cadre d'une image. Vide ou cassée, il garde sa taille. */
function cadre(doc: Document, adresse: string | null, classe: string): HTMLElement {
  const c = el(doc, "div", `wm-prl__cadre wm-prl__cadre--${classe}`);
  if (adresse === null) return c;
  const img = el(doc, "img", "wm-prl__image");
  img.alt = "";
  img.loading = "lazy";
  img.addEventListener("error", () => img.remove());
  img.src = adresse;
  c.append(img);
  return c;
}

function lien(doc: Document, adresse: string, mot: string, de: string): HTMLElement {
  const a = el(doc, "a", "wm-prl__lien", mot);
  a.href = adresse;
  a.setAttribute("aria-label", `${mot} : ${de}`);
  return a;
}

/** Une ligne de texte, ou rien si elle est vide. */
const ligne = (doc: Document, classe: string, texte: string): HTMLElement[] =>
  texte === "" ? [] : [el(doc, "p", classe, texte)];

/** Le titre d'un rayon, et ce qu'il contient. */
function titre(doc: Document, mot: string, combien: string): HTMLElement {
  const t = el(doc, "h3", "wm-prl__titre", mot);
  t.append(el(doc, "span", "wm-prl__combien", combien));
  return t;
}

const compter = (n: number, un: string): string => `${n} ${un}${n > 1 ? "s" : ""}`;

/** L'image, avec le nom et une ligne écrits sur son pied. */
function affiche(
  doc: Document,
  adresse: string | null,
  classe: string,
  nom: HTMLElement,
  info: string,
): HTMLElement {
  const c = cadre(doc, adresse, classe);
  const pied = el(doc, "div", "wm-prl__affiche");
  pied.append(nom, ...ligne(doc, "wm-prl__info", info));
  c.append(pied);
  return c;
}

function laGalerie(doc: Document, lus: readonly PreLienLu[], ecrire: string): HTMLElement[] {
  if (lus.length === 0) {
    const vide = el(doc, "p", "wm-prl__vide", "Aucun membre n'a encore proposé de pré-lien. ");
    const a = el(doc, "a", "", "Écrire le premier");
    a.href = ecrire;
    vide.append(a);
    return [vide];
  }
  const seuls = lus.filter((p) => p.groupe === null);
  const groupes = lus.filter((p) => p.groupe !== null);
  const rayon = (mot: string, nb: number, ...dedans: readonly HTMLElement[]): HTMLElement => {
    const bloc = el(doc, "section", "wm-prl__rayon");
    bloc.append(titre(doc, mot, compter(nb, "pré-lien")), ...dedans);
    return bloc;
  };
  const blocs: HTMLElement[] = [];
  if (seuls.length > 0) {
    const grille = el(doc, "div", "wm-prl__galerie");
    for (const p of seuls) {
      const carte = el(doc, "article", "wm-prl__carte wm-prl__portrait");
      const dit = el(doc, "div", "wm-prl__dit");
      dit.append(
        ...ligne(doc, "wm-prl__debut wm-prl__debut--5", p.histoire),
        lien(doc, p.adresse, "Lire le pré-lien", p.titre),
      );
      const nom = el(doc, "h4", "wm-prl__nom", p.titre);
      carte.append(affiche(doc, p.image, "portrait", nom, p.age), dit);
      grille.append(carte);
    }
    const place = el(doc, "a", "wm-prl__place");
    place.href = ecrire;
    const plus = el(doc, "span", "wm-prl__plus", "+");
    plus.setAttribute("aria-hidden", "true");
    place.append(
      plus,
      el(doc, "span", "wm-prl__nom", "Et le tien ?"),
      el(doc, "span", "", "Propose un pré-lien"),
    );
    grille.append(place);
    blocs.push(rayon("Un personnage", seuls.length, grille));
  }
  if (groupes.length > 0) {
    const cartes = groupes.map((g) => {
      const persos = g.groupe ?? [];
      const carte = el(doc, "article", "wm-prl__carte wm-prl__groupe");
      const entete = el(doc, "div", "wm-prl__entete");
      const nom = el(doc, "div");
      nom.append(
        el(doc, "h4", "wm-prl__nom wm-prl__nom--grand", g.titre),
        ...ligne(
          doc,
          "wm-prl__info",
          persos.length === 0 ? "" : compter(persos.length, "personnage"),
        ),
      );
      entete.append(nom, lien(doc, g.adresse, "Lire le pré-lien", g.titre));
      carte.append(entete, ...ligne(doc, "wm-prl__debut", g.histoire));
      const grille = el(doc, "div", "wm-prl__galerie");
      for (const p of persos) {
        const un = el(doc, "div", "wm-prl__membre");
        un.append(affiche(doc, p.image, "membre", el(doc, "h5", "wm-prl__nom", p.nom), p.info));
        if (p.texte !== "") {
          const dit = el(doc, "div", "wm-prl__dit");
          dit.append(...ligne(doc, "wm-prl__debut wm-prl__debut--4", p.texte));
          un.append(dit);
        }
        grille.append(un);
      }
      if (persos.length > 0) carte.append(grille);
      return carte;
    });
    blocs.push(rayon("Un groupe", groupes.length, ...cartes));
  }
  return blocs;
}

/** Une carte du registre : l'image à gauche, le texte à droite. */
function fiche(
  doc: Document,
  p: Personnage,
  ou: string,
  mot: string,
  faits: readonly HTMLElement[] = [],
  etat: readonly HTMLElement[] = [],
): HTMLElement {
  const carte = el(doc, "article", "wm-prl__carte wm-prl__fiche");
  const pied = el(doc, "div", "wm-prl__pied");
  pied.append(...etat, lien(doc, ou, mot, p.nom));
  const dit = el(doc, "div", "wm-prl__dit");
  dit.append(
    el(doc, "h4", "wm-prl__nom", p.nom),
    ...ligne(doc, "wm-prl__info", p.info),
    ...faits,
    ...ligne(doc, "wm-prl__debut wm-prl__debut--4", p.texte),
    pied,
  );
  carte.append(cadre(doc, p.image, "fiche"), dit);
  return carte;
}

type Rayon = { readonly mot: string; readonly bloc: HTMLElement };

function leRegistre(
  doc: Document,
  s: PreLiensDuStaff,
  photo: (slug: string) => string | null,
): Rayon[] {
  const rayon = (mot: string, combien: string, ...dedans: readonly HTMLElement[]): Rayon => {
    const bloc = el(doc, "section", "wm-prl__rayon");
    bloc.append(titre(doc, mot, combien), ...dedans);
    return { mot, bloc };
  };
  const paire = (cartes: readonly HTMLElement[]): HTMLElement => {
    const g = el(doc, "div", "wm-prl__registre");
    g.append(...cartes);
    return g;
  };
  const rayons: Rayon[] = [];
  if (s.champions.length > 0) {
    rayons.push(rayon(
      "Champions",
      `${
        compter(s.champions.filter((c) => c.libre).length, "libre")
      } sur ${s.champions.length}`,
      paire(s.champions.map((c) => {
        const etat = c.libre
          ? "Libre"
          : c.jouePar !== undefined && c.jouePar !== null
          ? (c.jouePar === "" ? "Joué" : `Joué par ${c.jouePar}`)
          : c.reservePar === null
          ? "Réservé"
          : `Réservé par ${c.reservePar}`;
        const faits = el(doc, "p", "wm-prl__faits");
        const type = el(doc, "span", `wm-type wm-type--${c.type}`, nomDuType(c.type));
        type.dataset.wmType = c.type;
        faits.append(type, el(doc, "span", "", c.age));
        const pastille = el(doc, "span", "wm-prl__etat", etat);
        if (c.libre) pastille.classList.add("wm-prl__etat--libre");
        return fiche(
          doc,
          { nom: c.nom, image: photo(c.slug), info: "", texte: c.traits },
          CHAMPIONS,
          //  COURT, pour tenir en face de « Réservé par … » : le nom du
          //  poste est dit aux lecteurs d'écran.
          "Voir",
          [faits],
          [pastille],
        );
      })),
    ));
  }
  if (s.jouables.length > 0) {
    rayons.push(rayon(
      "Personnages des jeux",
      compter(s.jouables.length, "personnage"),
      paire(s.jouables.map((p) => {
        //  L'ÉTAT DE SA PLACE, quand le bottin des rôles le connaît.
        if (p.etat === undefined) return fiche(doc, p, JOUABLES, "Voir sa fiche");
        const qui = p.tenuPar ?? "";
        const mot = p.etat === "joue"
          ? (qui === "" ? "Joué" : `Joué par ${qui}`)
          : p.etat === "reserve"
          ? (qui === "" ? "Réservé" : `Réservé par ${qui}`)
          : p.etat === "pnj"
          ? "PNJ"
          : "Libre";
        const pastille = el(doc, "span", "wm-prl__etat", mot);
        if (p.etat === "libre") pastille.classList.add("wm-prl__etat--libre");
        return fiche(doc, p, JOUABLES, "Voir sa fiche", [], [pastille]);
      })),
    ));
  }
  if (s.intrigues.length > 0) {
    rayons.push(rayon(
      "Liés à l'intrigue",
      compter(s.intrigues.reduce((n, i) => n + i.roles.length, 0), "rôle"),
      ...s.intrigues.map((i) => {
        const carte = el(doc, "article", "wm-prl__carte wm-prl__groupe");
        const roles = el(doc, "div", "wm-prl__roles");
        for (const r of i.roles) {
          const un = el(doc, "div", "wm-prl__role");
          const qui = el(doc, "div");
          qui.append(
            el(doc, "h5", "wm-prl__nom", r.nom),
            ...ligne(doc, "wm-prl__info", r.age),
            //  QUI L'A PRIS, depuis le bottin des rôles : sans compter de
            //  places (« t'occupe pas du nombre de places par rôle »).
            ...ligne(
              doc,
              "wm-prl__info wm-prl__pris",
              r.pris === undefined || r.pris.length === 0
                ? ""
                : `Pris par ${r.pris.join(", ")}`,
            ),
          );
          un.append(qui, el(doc, "p", "wm-prl__debut wm-prl__debut--3", r.texte));
          roles.append(un);
        }
        const entete = el(doc, "div", "wm-prl__entete");
        entete.append(
          el(doc, "h4", "wm-prl__nom wm-prl__nom--grand", i.titre),
          lien(doc, INTRIGUES, "Voir le sujet", i.titre),
        );
        carte.append(entete, ...ligne(doc, "wm-prl__debut", i.histoire), roles);
        return carte;
      }),
    ));
  }
  return rayons;
}

/** Des boutons dont un seul est enfoncé. */
function choix(
  doc: Document,
  classe: string,
  nom: string,
  mots: readonly { readonly mot: string; readonly nb?: number }[],
  choisir: (rang: number) => void,
): HTMLElement {
  const rangee = el(doc, "div", classe);
  rangee.setAttribute("role", "group");
  rangee.setAttribute("aria-label", nom);
  const boutons = mots.map(({ mot, nb }, rang) => {
    const b = el(doc, "button", `${classe}-bouton`, mot);
    b.type = "button";
    if (nb !== undefined) b.append(" ", el(doc, "span", "wm-prl__compte", String(nb)));
    b.addEventListener("click", () => presser(rang));
    return b;
  });
  const presser = (rang: number): void => {
    boutons.forEach((b, i) => b.setAttribute("aria-pressed", String(i === rang)));
    choisir(rang);
  };
  rangee.append(...boutons);
  presser(0);
  return rangee;
}

export type DependancesDuRepertoire = {
  readonly doc: Document;
  /** `null` : le forum n'a pas pu être lu. */
  readonly membres: readonly PreLienLu[] | null;
  readonly staff: PreLiensDuStaff;
  readonly photo: (slug: string) => string | null;
};

/** Le numéro du forum des pré-liens, écrit dans le premier message. */
export function forumDuRepertoire(doc: Document): number | null {
  const n = Number(
    doc.querySelector<HTMLElement>(REPERTOIRE_DES_PRE_LIENS)?.dataset.wmPreLiens,
  );
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function poserLeRepertoireDesPreLiens(d: DependancesDuRepertoire): boolean {
  const { doc } = d;
  const cible = doc.querySelector<HTMLElement>(REPERTOIRE_DES_PRE_LIENS);
  const forumId = forumDuRepertoire(doc);
  if (cible === null || forumId === null) return false;

  const membres = el(doc, "div", "wm-prl__page");
  if (d.membres === null) {
    const dit = el(doc, "p", "wm-prl__vide", "Les pré-liens n'ont pas pu être lus. ");
    const a = el(doc, "a", "", "Ouvrir le forum des pré-liens");
    a.href = `/f${forumId}-pre-liens`;
    dit.append(a);
    membres.append(dit);
  } else membres.append(...laGalerie(doc, d.membres, `/post?f=${forumId}&mode=newtopic`));

  const staff = el(doc, "div", "wm-prl__page");
  const rayons = leRegistre(doc, d.staff, d.photo);
  staff.append(
    choix(
      doc,
      "wm-prl__filtres",
      "Filtrer les pré-liens du staff",
      [{ mot: "Tout" }, ...rayons.map(({ mot }) => ({ mot }))],
      (rang) => rayons.forEach((r, i) => r.bloc.hidden = rang !== 0 && rang !== i + 1),
    ),
    ...rayons.map((r) => r.bloc),
  );

  const pages = [membres, staff];
  cible.classList.add("wm-prl");
  cible.replaceChildren(
    choix(
      doc,
      "wm-prl__onglets",
      "Qui propose",
      [
        { mot: "Ceux des membres", nb: d.membres?.length },
        { mot: "Ceux du staff", nb: combienDuStaff(d.staff) },
      ],
      (rang) => pages.forEach((p, i) => p.hidden = i !== rang),
    ),
    ...pages,
  );
  return true;
}
