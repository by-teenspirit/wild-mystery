/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  module-bottins.ts — la colonne des bottins, et leurs pages
//
//  COUVERT PAR : outils/repertoire.mjs
//
//  « J'aime bien les onglets à gauche. Un onglet pour une recherche
//  complète serait cool, plus une recherche par onglet. » — 23 décembre
//  2026, sur la maquette « Les bottins de Rhode ».
//
//  ── LA COLONNE N'EST PLUS QU'UN MENU ────────────────────────────────
//
//  Elle portait les listes elles-mêmes, dans 252 px. Elle ouvre
//  maintenant des pages, dans la grande colonne : les personnages — la
//  grille qui était déjà là, qu'on range sans la toucher —, une page par
//  bottin, et « Tout chercher ».
//
//  ── LA PAGE COLLÉE NE CHANGE PAS ────────────────────────────────────
//
//  Tout se pose autour de ce que `outils/repertoire.py` écrit : rien à
//  recoller sur le forum. Sans script, on lit la page d'avant.
//
//  ── CHAQUE PAGE A SON ADRESSE ───────────────────────────────────────
//
//  `#faceclaims`, `#habitations`… : on peut envoyer le lien d'un bottin,
//  et « Précédent » revient au bottin d'avant.
// ════════════════════════════════════════════════════════════════════

import {
  bottinDesHabitations,
  bottinDesMetiers,
  bottinDesMulticomptes,
  bottinDesVisages,
  BOTTINS,
  chercherPartout,
  type CleDeBottin,
  type EtatDeVisage,
  ETATS,
  type Ligne,
  motDeLEtat,
  parLettre,
  repond,
  type Savoir,
  toutesLesLignes,
} from "../../navigateur/bottins.ts";
import {
  adresseDe,
  nomDuGroupe,
  type PersonnageDuRepertoire,
} from "../../navigateur/repertoire.ts";

type ClePage = "tout-chercher" | "personnages" | CleDeBottin;
const PAGES: readonly ClePage[] = ["tout-chercher", "personnages", ...BOTTINS];

type Texte = {
  readonly mot: string;
  readonly phrase: string;
  readonly etiquette: string;
  readonly exemple: string;
  /** Ce que la page répond quand rien ne porte ce nom. « C'est libre »
   *  se dit d'un visage ou d'un nom, pas d'un pseudo. */
  readonly rien: string;
};
const TEXTES: Record<ClePage, Texte> = {
  "tout-chercher": {
    mot: "Tout chercher",
    phrase: "Un visage, un nom, un métier, une adresse : tape ce que tu veux prendre, " +
      "la page te dit qui l'a déjà.",
    etiquette: "Est-ce que c'est déjà pris ?",
    exemple: "Un acteur, un nom de famille, un métier, une adresse…",
    rien: "n'est dans aucune liste. C'est libre.",
  },
  personnages: { mot: "Personnages", phrase: "", etiquette: "", exemple: "", rien: "" },
  faceclaims: {
    mot: "Faceclaims",
    phrase: "Un visage par personnage. Il est retenu tout seul dès que la présentation " +
      "est postée, et se libère au bout de 7 jours si elle n'est pas validée.",
    etiquette: "Vérifier un visage",
    exemple: "un acteur, une actrice…",
    rien: "n'est pris par personne. C'est libre.",
  },
  noms: {
    mot: "Noms",
    phrase: "Les noms de famille portés à Rhode, et qui les partage.",
    etiquette: "Vérifier un nom",
    exemple: "un nom de famille…",
    rien: "n'est porté par personne. C'est libre.",
  },
  prenoms: {
    mot: "Prénoms",
    phrase: "Les prénoms déjà portés à Rhode.",
    etiquette: "Vérifier un prénom",
    exemple: "un prénom…",
    rien: "n'est porté par personne. C'est libre.",
  },
  metiers: {
    mot: "Métiers",
    phrase: "Qui travaille où. Un même lieu peut employer plusieurs personnages.",
    etiquette: "Chercher un métier ou un lieu",
    exemple: "un métier, un lieu…",
    rien: "ne correspond à aucun métier ni aucun lieu.",
  },
  habitations: {
    mot: "Habitations",
    phrase: "La ville, le type de logement et le numéro. Un même numéro, c'est un même toit.",
    etiquette: "Chercher une adresse",
    exemple: "une ville, un numéro, un nom…",
    rien: "ne correspond à aucune adresse habitée.",
  },
  multicomptes: {
    mot: "Multicomptes",
    phrase: "Les joueuses et joueurs qui ont plusieurs personnages, quand ils l'ont dit.",
    etiquette: "Chercher un pseudo",
    exemple: "un pseudo, un personnage…",
    rien: "ne correspond à aucun multicompte.",
  },
};

function elt<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  balise: K,
  classe: string,
  texte?: string,
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(balise);
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Un nom, qui mène au compte quand on le connaît. */
function nomLie(doc: Document, nom: string, compte: number, classe: string): HTMLElement {
  if (compte <= 0) return elt(doc, "span", classe, nom);
  const a = elt(doc, "a", `${classe} wm-bottin-lien`, nom);
  a.href = `/u${compte}`;
  return a;
}

function pastilleDuGroupe(
  doc: Document,
  p: PersonnageDuRepertoire,
  groupes: ReadonlyMap<string, string>,
): HTMLElement | null {
  const nom = nomDuGroupe(p.groupe, groupes);
  return nom === "" ? null : elt(
    doc,
    "span",
    `wm-bottin-pastille wm-groupe--${p.groupe.trim().toLowerCase()}`,
    nom,
  );
}

/** Une rangée de choix, dont un seul est pris. */
function choix(
  doc: Document,
  titre: string,
  mots: readonly (readonly [cle: string, mot: string])[],
  surChoix: (cle: string) => void,
): HTMLElement {
  const rang = elt(doc, "div", "wm-bottin-choix");
  rang.setAttribute("role", "group");
  rang.setAttribute("aria-label", titre);
  const boutons = mots.map(([cle, mot], i) => {
    const b = elt(doc, "button", "wm-bottin-choix__bouton", mot);
    b.type = "button";
    b.setAttribute("aria-pressed", String(i === 0));
    b.addEventListener("click", () => {
      for (const x of boutons) x.setAttribute("aria-pressed", String(x === b));
      surChoix(cle);
    });
    return b;
  });
  rang.append(...boutons);
  return rang;
}

/** Une page de bottin : son titre, son champ, et sa liste.
 *
 *  `peindre` rend le contenu pour une recherche, ou `null` quand rien ne
 *  répond. LA PAGE DIT ALORS « C'EST LIBRE » : c'est la réponse qu'on
 *  est venu chercher, pas une absence de résultat. */
function pageDeBottin(
  doc: Document,
  cle: ClePage,
  avant: readonly HTMLElement[],
  peindre: (recherche: string) => readonly HTMLElement[] | null,
): { readonly page: HTMLElement; readonly refaire: () => void } {
  const t = TEXTES[cle];
  const page = elt(doc, "section", `wm-bottin-page wm-bottin-page--${cle}`);
  page.dataset.wmBottin = cle;
  page.setAttribute("aria-label", t.mot);

  const tete = elt(doc, "div", "wm-bottin-tete");
  const mots = elt(doc, "div", "wm-bottin-tete__mots");
  mots.append(
    elt(doc, "h1", "wm-annexe__titre", t.mot),
    elt(doc, "p", "wm-bottin-tete__phrase", t.phrase),
  );
  const champ = elt(doc, "label", "wm-bottin-champ");
  const saisie = elt(doc, "input", "wm-bottin-champ__saisie");
  saisie.type = "search";
  saisie.placeholder = t.exemple;
  saisie.autocomplete = "off";
  champ.append(elt(doc, "span", "wm-bottin-champ__mot", t.etiquette), saisie);
  tete.append(mots, champ);

  const dit = elt(doc, "p", "wm-bottin-dit");
  dit.setAttribute("role", "status");
  const liste = elt(doc, "div", "wm-bottin-liste");
  page.append(tete, ...avant, dit, liste);

  const refaire = (): void => {
    const q = saisie.value.trim();
    const rendu = peindre(q);
    liste.replaceChildren(...(rendu ?? []));
    dit.classList.toggle(
      "wm-bottin-dit--libre",
      rendu === null && /libre/.test(t.rien) && q !== "",
    );
    dit.textContent = rendu !== null
      ? ""
      : q !== ""
      ? `« ${q} » ${t.rien}`
      : "Personne pour l'instant.";
  };
  saisie.addEventListener("input", refaire);
  refaire();
  return { page, refaire };
}

function lignesParLettre(
  doc: Document,
  lignes: readonly (Ligne & { readonly etat?: EtatDeVisage })[],
): HTMLElement[] {
  const colonnes = elt(doc, "div", "wm-bottin-lettres");
  for (const g of parLettre(lignes)) {
    const bloc = elt(doc, "section", "wm-bottin-lettre");
    bloc.append(elt(doc, "h2", "wm-bottin-lettre__titre", g.lettre));
    const ul = elt(doc, "ul", "wm-bottin-rangs");
    for (const l of g.lignes) {
      const li = elt(doc, "li", "wm-bottin-rang");
      const qui = elt(doc, "div", "wm-bottin-rang__mots");
      qui.append(
        elt(doc, "span", "wm-bottin-rang__quoi", l.quoi),
        nomLie(doc, l.qui, l.compte, "wm-bottin-rang__qui"),
      );
      li.append(qui);
      if (l.etat !== undefined) {
        li.append(
          elt(
            doc,
            "span",
            `wm-bottin-pastille wm-bottin-pastille--${l.etat}`,
            motDeLEtat(l.etat),
          ),
        );
      }
      ul.append(li);
    }
    bloc.append(ul);
    colonnes.append(bloc);
  }
  return [colonnes];
}

function pageDesLignes(
  doc: Document,
  cle: "noms" | "prenoms",
  lignes: readonly Ligne[],
): HTMLElement {
  return pageDeBottin(doc, cle, [], (q) => {
    const vues = lignes.filter((l) => repond(q, l.quoi, l.qui));
    return vues.length === 0 ? null : lignesParLettre(doc, vues);
  }).page;
}

function pageDesVisages(doc: Document, s: Savoir): HTMLElement {
  const lignes = bottinDesVisages(s);
  let etat = "";
  const filtre = choix(
    doc,
    "Ne montrer que",
    [["", "Tous"], ...ETATS.map((e) => [e, motDeLEtat(e)] as const)],
    (e) => {
      etat = e;
      refaire();
    },
  );
  const { page, refaire } = pageDeBottin(doc, "faceclaims", [filtre], (q) => {
    const vues = lignes.filter((l) => repond(q, l.quoi, l.qui));
    if (vues.length === 0) return null;
    //  UN VISAGE CACHÉ PAR LE FILTRE N'EST PAS LIBRE. Chercher « Finn
    //  Cole » avec « Joué » enfoncé dirait sinon qu'on peut le prendre.
    const gardees = vues.filter((l) => etat === "" || l.etat === etat);
    return gardees.length > 0 ? lignesParLettre(doc, gardees) : [
      elt(doc, "p", "wm-bottin-note", "Aucun visage dans cet état. Regarde dans « Tous »."),
    ];
  });
  return page;
}

function pageDesMetiers(doc: Document, s: Savoir): HTMLElement {
  const villes = bottinDesMetiers(s.personnages, s.villes);
  let ville = "";
  const filtre = choix(
    doc,
    "Choisir une ville",
    [["", "Toutes"], ...villes.map((v) => [v.nom, v.nom] as const)],
    (v) => {
      ville = v;
      refaire();
    },
  );
  const { page, refaire } = pageDeBottin(doc, "metiers", [filtre], (q) => {
    const blocs = villes.filter((v) => ville === "" || v.nom === ville).flatMap((v) => {
      const lieux = v.lieux.filter((l) =>
        repond(q, v.nom, l.nom, l.genre, ...l.gens.map((p) => `${p.nom} ${p.metier}`))
      );
      if (lieux.length === 0) return [];
      const bloc = elt(doc, "section", "wm-bottin-ville");
      bloc.append(elt(doc, "h2", "wm-bottin-ville__nom", v.nom));
      const tenus = lieux.filter((l) => l.gens.length > 0);
      if (tenus.length > 0) {
        const grille = elt(doc, "div", "wm-bottin-lieux");
        for (const l of tenus) {
          const carte = elt(doc, "div", "wm-bottin-lieu");
          const tete = elt(doc, "div", "wm-bottin-lieu__tete");
          const noms = elt(doc, "div", "");
          noms.append(elt(doc, "h3", "wm-bottin-lieu__nom", l.nom));
          if (l.genre !== "") noms.append(elt(doc, "p", "wm-bottin-lieu__genre", l.genre));
          tete.append(
            noms,
            elt(
              doc,
              "span",
              "wm-bottin-lieu__combien",
              l.gens.length > 1 ? `${l.gens.length} personnes` : "1 personne",
            ),
          );
          const ul = elt(doc, "ul", "wm-bottin-rangs");
          for (const p of l.gens) {
            const li = elt(doc, "li", "wm-bottin-rang");
            li.append(
              nomLie(doc, p.nom, p.forumUserId, "wm-bottin-rang__quoi"),
              elt(doc, "span", "wm-bottin-rang__qui", p.metier),
            );
            ul.append(li);
          }
          carte.append(tete, ul);
          grille.append(carte);
        }
        bloc.append(grille);
      }
      const vides = lieux.filter((l) => l.gens.length === 0);
      if (vides.length > 0) {
        const note = elt(doc, "p", "wm-bottin-vides");
        note.append(
          elt(doc, "b", "", "Personne n'y travaille encore : "),
          vides.map((l) => l.genre === "" ? l.nom : `${l.nom} (${l.genre.toLowerCase()})`)
            .join(", "),
        );
        bloc.append(note);
      }
      return [bloc];
    });
    return blocs.length === 0 ? null : blocs;
  });
  return page;
}

function pageDesHabitations(
  doc: Document,
  s: Savoir,
  groupes: ReadonlyMap<string, string>,
): HTMLElement {
  const villes = bottinDesHabitations(s.personnages, s.villes, s.logements.types);
  let ville = "";
  let type = "";
  const filtreVille = choix(
    doc,
    "Choisir une ville",
    [["", "Toutes"], ...villes.map((v) => [v.nom, v.nom] as const)],
    (v) => {
      ville = v;
      refaire();
    },
  );
  const filtreType = choix(
    doc,
    "Choisir un type de logement",
    [
      ["", "Tous les logements"],
      ...s.logements.types.map((t) => [t.nom, t.pluriel] as const),
    ],
    (t) => {
      type = t;
      refaire();
    },
  );

  const habitant = (p: PersonnageDuRepertoire): HTMLElement => {
    const rang = elt(doc, "div", "wm-bottin-habitant");
    rang.append(nomLie(doc, p.nom, p.forumUserId, "wm-bottin-rang__quoi"));
    const pastille = pastilleDuGroupe(doc, p, groupes);
    if (pastille !== null) rang.append(pastille);
    return rang;
  };
  const cherche = (q: string, p: PersonnageDuRepertoire) => repond(q, adresseDe(p), p.nom);

  const { page, refaire } = pageDeBottin(
    doc,
    "habitations",
    [filtreVille, filtreType],
    (q) => {
      const colonnes = elt(doc, "div", "wm-bottin-quartiers");
      for (const v of villes) {
        if (ville !== "" && v.nom !== ville) continue;
        const types = v.types.filter((t) => type === "" || t.type.nom === type)
          //  ON GARDE LE TOIT ENTIER quand un seul de ses habitants
          //  répond : couper une colocation en deux ferait croire
          //  qu'il vit seul.
          .map((t) => ({
            ...t,
            logements: t.logements.filter((l) => l.gens.some((p) => cherche(q, p))),
          }))
          .filter((t) => t.logements.length > 0);
        const flous = type === "" ? v.aPreciser.filter((p) => cherche(q, p)) : [];
        const vide = types.length === 0 && flous.length === 0;
        if (vide && (q !== "" || type !== "" || v.habitants > 0)) continue;

        //  LE COMPTE EST CELUI DE CE QU'ON VOIT : « 8 habitants »
        //  au-dessus d'une seule caravane se lit comme une erreur.
        const vus = flous.length +
          types.reduce((n, t) => n + t.logements.reduce((m, l) => m + l.gens.length, 0), 0);
        const bloc = elt(doc, "section", "wm-bottin-quartier");
        const tete = elt(doc, "div", "wm-bottin-quartier__tete");
        tete.append(
          elt(doc, "h2", "wm-bottin-quartier__nom", v.nom),
          elt(
            doc,
            "span",
            "wm-bottin-quartier__combien",
            vus > 1 ? `${vus} habitants` : `${vus} habitant`,
          ),
        );
        bloc.append(tete);
        for (const t of types) {
          const rue = elt(doc, "div", "wm-bottin-rue");
          const titre = elt(doc, "div", "wm-bottin-rue__tete");
          titre.append(
            elt(doc, "h3", "wm-bottin-rue__type", t.type.pluriel),
            elt(doc, "span", "wm-bottin-rue__libre", `Premier numéro libre : ${t.libre}`),
          );
          rue.append(titre);
          for (const l of t.logements) {
            const porte = elt(doc, "div", "wm-bottin-porte");
            const gens = elt(doc, "div", "wm-bottin-porte__gens");
            gens.append(...l.gens.map(habitant));
            porte.append(elt(doc, "span", "wm-bottin-plaque", String(l.numero)), gens);
            rue.append(porte);
          }
          bloc.append(rue);
        }
        if (flous.length > 0) {
          const rue = elt(doc, "div", "wm-bottin-rue");
          rue.append(elt(doc, "h3", "wm-bottin-rue__type", "Adresse à préciser"));
          const porte = elt(doc, "div", "wm-bottin-porte");
          const gens = elt(doc, "div", "wm-bottin-porte__gens");
          gens.append(...flous.map(habitant));
          porte.append(gens);
          rue.append(porte);
          bloc.append(rue);
        }
        if (vide) {
          bloc.append(elt(doc, "p", "wm-bottin-note", "Personne n'habite encore ici."));
        }
        colonnes.append(bloc);
      }
      return colonnes.childElementCount === 0 ? null : [colonnes];
    },
  );
  if (s.logements.demandes !== "") {
    const note = elt(doc, "p", "wm-bottin-demande", "Il manque un type de logement ? ");
    const a = elt(doc, "a", "wm-bottin-lien", "Demande-le dans le sujet des demandes");
    a.href = s.logements.demandes;
    note.append(a);
    page.append(note);
  }
  return page;
}

function pageDesMulticomptes(
  doc: Document,
  s: Savoir,
  groupes: ReadonlyMap<string, string>,
): HTMLElement {
  const comptes = bottinDesMulticomptes(s.personnages);
  return pageDeBottin(doc, "multicomptes", [], (q) => {
    const vus = comptes.filter((m) => repond(q, m.pseudo, ...m.personnages.map((p) => p.nom)));
    if (vus.length === 0) return null;
    const grille = elt(doc, "div", "wm-bottin-lieux");
    for (const m of vus) {
      const carte = elt(doc, "section", "wm-bottin-lieu");
      const tete = elt(doc, "div", "wm-bottin-lieu__tete");
      tete.append(
        elt(doc, "h2", "wm-bottin-lieu__nom", m.pseudo),
        elt(doc, "span", "wm-bottin-lieu__combien", `${m.personnages.length} personnages`),
      );
      const ul = elt(doc, "ul", "wm-bottin-rangs");
      for (const p of m.personnages) {
        const li = elt(doc, "li", "wm-bottin-rang");
        const mots = elt(doc, "div", "wm-bottin-rang__mots");
        mots.append(nomLie(doc, p.nom, p.forumUserId, "wm-bottin-rang__quoi"));
        if (p.faceclaim !== "") {
          mots.append(elt(doc, "span", "wm-bottin-rang__qui", p.faceclaim));
        }
        li.append(mots);
        const pastille = pastilleDuGroupe(doc, p, groupes);
        if (pastille !== null) li.append(pastille);
        ul.append(li);
      }
      carte.append(tete, ul);
      grille.append(carte);
    }
    return [grille];
  }).page;
}

/** Combien de lignes montre le résumé d'un bottin. */
const EXTRAIT = 4;

function pageDeRecherche(doc: Document, s: Savoir): HTMLElement {
  const sommaire = toutesLesLignes(s);
  return pageDeBottin(doc, "tout-chercher", [], (q) => {
    if (q === "") {
      const grille = elt(doc, "div", "wm-bottin-lieux");
      for (const cle of BOTTINS) {
        const lignes = sommaire.get(cle) ?? [];
        const carte = elt(doc, "section", "wm-bottin-lieu");
        const tete = elt(doc, "div", "wm-bottin-lieu__tete");
        tete.append(
          elt(doc, "h2", "wm-bottin-lieu__nom", TEXTES[cle].mot),
          elt(doc, "span", "wm-bottin-lieu__combien", String(lignes.length)),
        );
        const ul = elt(doc, "ul", "wm-bottin-rangs");
        for (const l of lignes.slice(0, EXTRAIT)) {
          const li = elt(doc, "li", "wm-bottin-rang");
          li.append(
            elt(doc, "span", "wm-bottin-rang__quoi", l.quoi),
            elt(doc, "span", "wm-bottin-rang__qui", l.qui),
          );
          ul.append(li);
        }
        const voir = elt(doc, "a", "wm-bottin-lien wm-bottin-voir", "Voir la liste");
        voir.href = `#${cle}`;
        voir.setAttribute("aria-label", `Voir la liste : ${TEXTES[cle].mot}`);
        carte.append(tete, ul, voir);
        grille.append(carte);
      }
      return [grille];
    }
    const reponses = chercherPartout(q, sommaire);
    if (reponses.length === 0) return null;
    const ul = elt(doc, "ul", "wm-bottin-reponses");
    for (const r of reponses) {
      const li = elt(doc, "li", "wm-bottin-reponse");
      const ou = elt(doc, "a", "wm-bottin-lien wm-bottin-reponse__ou", TEXTES[r.bottin].mot);
      ou.href = `#${r.bottin}`;
      li.append(
        ou,
        elt(doc, "span", "wm-bottin-rang__quoi", r.quoi),
        nomLie(doc, r.qui, r.compte, "wm-bottin-rang__qui"),
      );
      ul.append(li);
    }
    return [ul];
  }).page;
}

/** Pose le menu et les pages. Rend le nombre de pages, 0 hors du
 *  répertoire. */
export function poserLesBottins(
  doc: Document,
  s: Savoir,
  groupes: ReadonlyMap<string, string> = new Map(),
): number {
  const menu = doc.querySelector<HTMLElement>(".wm-bottins .wm-bottins__onglets");
  const colonne = doc.querySelector("[data-wm-repertoire]")?.closest<HTMLElement>(
    ".wm-annexe__colonne",
  );
  if (menu === null || colonne === null || colonne === undefined) return 0;

  //  LA GRILLE DES PERSONNAGES EST RANGÉE TELLE QUELLE dans sa page : sa
  //  barre de filtres et ses cartes ne savent pas qu'elles ont bougé.
  const gens = elt(doc, "section", "wm-bottin-page wm-bottin-page--personnages");
  gens.dataset.wmBottin = "personnages";
  gens.setAttribute("aria-label", TEXTES.personnages.mot);
  gens.append(...Array.from(colonne.childNodes));

  const sommaire = toutesLesLignes(s);
  const pages = new Map<ClePage, HTMLElement>([
    ["tout-chercher", pageDeRecherche(doc, s)],
    ["personnages", gens],
    ["faceclaims", pageDesVisages(doc, s)],
    ["noms", pageDesLignes(doc, "noms", sommaire.get("noms") ?? [])],
    ["prenoms", pageDesLignes(doc, "prenoms", sommaire.get("prenoms") ?? [])],
    ["metiers", pageDesMetiers(doc, s)],
    ["habitations", pageDesHabitations(doc, s, groupes)],
    ["multicomptes", pageDesMulticomptes(doc, s, groupes)],
  ]);
  colonne.replaceChildren(...pages.values());

  //  DES LIENS, PAS DES BOUTONS : chaque entrée mène à une adresse, et
  //  on peut l'ouvrir dans un autre onglet ou l'envoyer à quelqu'un.
  const liste = elt(doc, "ul", "wm-bottins__menu");
  const entrees = new Map<ClePage, HTMLAnchorElement>();
  for (const cle of PAGES) {
    const li = doc.createElement("li");
    const a = elt(doc, "a", "wm-bottins__entree");
    a.href = `#${cle}`;
    a.append(elt(doc, "span", "", TEXTES[cle].mot));
    const n = cle === "tout-chercher"
      ? null
      : cle === "personnages"
      ? s.personnages.length
      : sommaire.get(cle)?.length ?? 0;
    if (n !== null) a.append(elt(doc, "span", "wm-bottins__combien", String(n)));
    entrees.set(cle, a);
    li.append(a);
    liste.append(li);
  }
  menu.replaceChildren(liste);
  for (const e of Array.from(doc.querySelectorAll(".wm-bottins .wm-bottin__etat"))) {
    e.remove();
  }

  const vue = doc.defaultView;
  const montrer = (): void => {
    const voulue = (vue?.location.hash ?? "").slice(1);
    const cle = PAGES.find((p) => p === voulue) ?? "tout-chercher";
    for (const [k, p] of pages) p.hidden = k !== cle;
    colonne.closest(".wm-annexe")?.classList.toggle(
      "wm-annexe--bottin",
      cle !== "personnages",
    );
    for (const [k, a] of entrees) {
      if (k === cle) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
  };
  vue?.addEventListener("hashchange", () => {
    montrer();
    //  LA PAGE QU'ON OUVRE SE MONTRE PAR LE HAUT. Quand le menu est
    //  AU-DESSUS d'elle, on y descend : sans ça, on clique et rien ne
    //  semble bouger. Quand il est à côté, on remonte.
    if (menu.getBoundingClientRect().bottom < colonne.getBoundingClientRect().top) {
      colonne.scrollIntoView({ block: "start" });
    } else vue.scrollTo(0, 0);
  });
  montrer();
  return pages.size;
}
