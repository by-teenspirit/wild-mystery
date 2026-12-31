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
  cleDuNom,
  ETATS,
  type Ligne,
  motDeLEtat,
  parLettre,
  repond,
  type Savoir,
  toutesLesLignes,
  typesDeLaVille,
  villeDeLogement,
  villesHabitables,
  visageEnClair,
} from "../../navigateur/bottins.ts";
import {
  adresseDe,
  nomDuGroupe,
  type PersonnageDuRepertoire,
} from "../../navigateur/repertoire.ts";
import {
  etatDuRole,
  type Famille,
  motDuRole,
  quiTient,
  rangees,
  type Role,
  villeEtService,
} from "../../navigateur/roles.ts";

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
  roles: {
    mot: "Les rôles",
    phrase: "Les champions, les personnages jouables, les pré-liens du contexte, le Groupe " +
      "Ombre, la police, les casernes et les rangers : ce qui est libre, réservé ou joué.",
    etiquette: "Chercher un rôle",
    exemple: "un rôle, une arène, un personnage…",
    rien: "ne correspond à aucun rôle.",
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

/*  UN DESSIN PAR BOTTIN, le même dans le menu et sur la carte du
    résumé : on retrouve la liste à son signe avant de lire son nom. */
const DESSINS: Record<ClePage, string> = {
  "tout-chercher": "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l4.5 4.5",
  personnages: "M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6" +
    "M16 4.5a3.5 3.5 0 0 1 0 6.3M18 14.5c2 .8 3.5 2.5 3.5 5.5",
  faceclaims:
    "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 10v.5M15 10v.5M9 14.5c1.8 1.6 4.2 1.6 6 0",
  noms: "M4 5h16v14H4zM8 10h8M8 14h5",
  prenoms: "M4 20l5.5-15h1L16 20M6 15h8M18 12v8",
  metiers: "M4 8h16v11H4zM9 8V5h6v3M4 13h16",
  habitations: "M4 11.5L12 5l8 6.5M6 10v9h12v-9M10 19v-5h4v5",
  multicomptes: "M8 4h12v12H8zM16 16v4H4V8h4",
  roles: "M12 3.5l2.5 5l5.5.8l-4 3.9l1 5.5l-5-2.6l-5 2.6l1-5.5l-4-3.9l5.5-.8z",
};
function dessin(doc: Document, cle: ClePage): SVGElement {
  const NS = "http://www.w3.org/2000/svg";
  const svg = doc.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "wm-bottin-dessin");
  const trait = doc.createElementNS(NS, "path");
  trait.setAttribute("d", DESSINS[cle]);
  svg.append(trait);
  return svg;
}

/** La photo d'une ville, posée derrière son nom. « Ailleurs » n'en a
 *  pas : seules les villes du fichier sont demandées. */
function poserLaPhoto(
  tete: HTMLElement,
  ville: string,
  s: Savoir,
  images: string | null,
  habitable = false,
): void {
  //  STATION SERVICE a sa photo sans être dans `data/lieux.json` : une
  //  ville décrite par `data/logements.json` y a droit aussi.
  if (images === null || (!habitable && !s.villes.some((v) => v.nom === ville))) return;
  const nom = cleDuNom(ville).replaceAll(" ", "-");
  tete.classList.add("wm-bottin-tete-ville--photo");
  tete.style.setProperty("--photo", `url("${images}zones/${nom}.jpg")`);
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
  lignes: readonly Ligne[],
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

function pageDesMetiers(doc: Document, s: Savoir, images: string | null): HTMLElement {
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
        repond(
          q,
          v.nom,
          l.nom,
          l.genre,
          ...l.metiers,
          ...l.gens.map((p) => `${p.nom} ${p.metier}`),
        )
      );
      if (lieux.length === 0) return [];
      const bloc = elt(doc, "section", "wm-bottin-ville");
      //  UN LIEU QUI DIT SES MÉTIERS a sa carte même vide : les écuries
      //  du Grand Prix (28 décembre) montrent ce qu'on peut y faire.
      const tenus = lieux.filter((l) => l.gens.length > 0 || l.metiers.length > 0);
      const actifs = tenus.reduce((n, l) => n + l.gens.length, 0);
      const bande = elt(doc, "div", "wm-bottin-quartier__tete wm-bottin-tete-ville");
      bande.append(elt(doc, "h2", "wm-bottin-ville__nom", v.nom));
      if (actifs > 0) {
        bande.append(elt(
          doc,
          "span",
          "wm-bottin-quartier__combien",
          actifs > 1 ? `${actifs} personnages y travaillent` : "1 personnage y travaille",
        ));
      }
      poserLaPhoto(bande, v.nom, s, images);
      bloc.append(bande);
      if (tenus.length > 0) {
        const grille = elt(doc, "div", "wm-bottin-lieux");
        for (const l of tenus) {
          const carte = elt(doc, "div", "wm-bottin-lieu");
          const tete = elt(doc, "div", "wm-bottin-lieu__tete");
          const noms = elt(doc, "div", "");
          noms.append(elt(doc, "h3", "wm-bottin-lieu__nom", l.nom));
          if (l.genre !== "") noms.append(elt(doc, "p", "wm-bottin-lieu__genre", l.genre));
          tete.append(noms);
          if (l.gens.length > 0) {
            tete.append(elt(
              doc,
              "span",
              "wm-bottin-lieu__combien",
              l.gens.length > 1 ? `${l.gens.length} personnes` : "1 personne",
            ));
          }
          const ul = elt(doc, "ul", "wm-bottin-rangs");
          for (const p of l.gens) {
            const li = elt(doc, "li", "wm-bottin-rang");
            li.append(
              nomLie(doc, p.nom, p.forumUserId, "wm-bottin-rang__quoi"),
              elt(doc, "span", "wm-bottin-rang__qui", p.metier),
            );
            ul.append(li);
          }
          carte.append(tete);
          if (l.gens.length > 0) carte.append(ul);
          if (l.metiers.length > 0) {
            const possibles = elt(doc, "div", "wm-bottin-lieu__metiers");
            possibles.append(
              elt(doc, "p", "wm-bottin-lieu__metiers-titre", "Métiers possibles"),
            );
            const liste = elt(doc, "ul", "wm-bottin-lieu__metiers-liste");
            for (const m of l.metiers) {
              liste.append(elt(doc, "li", "wm-bottin-lieu__metier", m));
            }
            possibles.append(liste);
            carte.append(possibles);
          }
          grille.append(carte);
        }
        bloc.append(grille);
      }
      const vides = lieux.filter((l) => l.gens.length === 0 && l.metiers.length === 0);
      if (vides.length > 0) {
        const note = elt(doc, "p", "wm-bottin-vides");
        note.append(
          elt(doc, "b", "", "Personne n'y travaille encore"),
          ...vides.map((l) => {
            const lieu = elt(doc, "span", "wm-bottin-libre", l.nom);
            if (l.genre !== "") {
              lieu.append(elt(doc, "span", "wm-bottin-libre__genre", l.genre.toLowerCase()));
            }
            return lieu;
          }),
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
  images: string | null,
): HTMLElement {
  //  STATION SERVICE N'EST PAS DANS `data/lieux.json`, et s'y habite :
  //  les villes décrites par `data/logements.json` s'ajoutent.
  const connues = villesHabitables(s.villes, s.logements).map((nom) =>
    s.villes.find((v) => v.nom === nom) ?? { nom, lieux: [] }
  );
  const villes = bottinDesHabitations(s.personnages, connues, s.logements.types);
  let ville = "";
  let type = "";
  //  « Les filtres de ville en haut, avec le nombre d'habitants : plus
  //  besoin de faire défiler » — planche 11, validée le 29 décembre.
  const filtreVille = choix(
    doc,
    "Choisir une ville",
    [["", "Toutes les villes"], ...villes.map((v) => [v.nom, v.nom] as const)],
    (v) => {
      ville = v;
      refaire();
    },
  );
  filtreVille.classList.add("wm-bottin-choix--villes");
  const total = villes.reduce((n, v) => n + v.habitants, 0);
  filtreVille.querySelectorAll("button").forEach((bouton, i) => {
    const n = i === 0 ? total : villes[i - 1].habitants;
    const nom = bouton.textContent ?? "";
    bouton.textContent = "";
    bouton.append(
      elt(doc, "span", "wm-bottin-choix__mot", nom),
      elt(doc, "span", "wm-bottin-choix__nombre", String(n)),
    );
  });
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

  //  UN HABITANT : son avatar, son nom, sa pastille de groupe.
  const habitant = (p: PersonnageDuRepertoire): HTMLElement => {
    const rang = elt(doc, "div", "wm-bottin-habitant");
    if (p.avatar !== "") {
      const img = elt(doc, "img", "wm-bottin-habitant__avatar");
      img.src = p.avatar;
      img.alt = "";
      img.loading = "lazy";
      //  UNE ADRESSE MORTE NE LAISSE PAS D'IMAGE CASSÉE : le rond vide,
      //  comme pour qui n'a pas d'avatar.
      img.addEventListener("error", () => {
        img.replaceWith(
          elt(doc, "span", "wm-bottin-habitant__avatar wm-bottin-habitant__avatar--vide"),
        );
      }, { once: true });
      rang.append(img);
    } else {
      rang.append(
        elt(doc, "span", "wm-bottin-habitant__avatar wm-bottin-habitant__avatar--vide"),
      );
    }
    rang.append(nomLie(doc, p.nom, p.forumUserId, "wm-bottin-rang__quoi"));
    const pastille = pastilleDuGroupe(doc, p, groupes);
    if (pastille !== null) rang.append(pastille);
    return rang;
  };
  const cherche = (q: string, p: PersonnageDuRepertoire) => repond(q, adresseDe(p), p.nom);

  /** Une porte : sa plaque et ceux qui vivent derrière. Le numéro est
   *  aussi en `data-numero`, pour qui lit la page sans lire la plaque. */
  const porte = (
    numero: number,
    plaque: string,
    gens: readonly PersonnageDuRepertoire[],
    classe = "",
  ): HTMLElement => {
    const el = elt(doc, "div", `wm-bottin-porte${classe}`);
    el.dataset.numero = String(numero);
    const qui = elt(doc, "div", "wm-bottin-porte__gens");
    qui.append(...gens.map(habitant));
    el.append(elt(doc, "span", "wm-bottin-plaque", plaque), qui);
    if (gens.length > 1) el.append(elt(doc, "span", "wm-bottin-porte__ensemble", "ensemble"));
    return el;
  };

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
        const regle = villeDeLogement(s.logements, v.nom);
        const bloc = elt(doc, "section", "wm-bottin-quartier");
        //  LE BANDEAU : la photo de la ville, son nom, ses habitants, et
        //  sa richesse en livres — les grises disent ce qui manque sur 4.
        const tete = elt(doc, "div", "wm-bottin-quartier__tete wm-bottin-tete-ville");
        poserLaPhoto(tete, v.nom, s, images, regle !== null);
        const mots = elt(doc, "div", "wm-bottin-quartier__mots");
        mots.append(
          elt(
            doc,
            "span",
            "wm-bottin-quartier__combien",
            vus > 1 ? `${vus} habitants` : `${vus} habitant`,
          ),
          elt(doc, "h2", "wm-bottin-quartier__nom", v.nom),
        );
        tete.append(mots);
        if (regle !== null && regle.richesse > 0) {
          const r = elt(doc, "span", "wm-bottin-ville__richesse");
          r.setAttribute("aria-label", `Richesse : ${regle.richesse} sur 4`);
          r.append(
            doc.createTextNode("£".repeat(regle.richesse)),
            elt(
              doc,
              "span",
              "wm-bottin-ville__manque",
              "£".repeat(Math.max(0, 4 - regle.richesse)),
            ),
          );
          tete.append(r);
        }
        bloc.append(tete);
        //  « indiquer les sortes d'habitation possibles dans les villes,
        //  où on pourrait aussi voir les endroits riches et pauvres » —
        //  28 décembre 2026. La description est celle du staff, telle
        //  quelle.
        if (regle !== null && regle.description !== "" && q === "" && type === "") {
          bloc.append(elt(doc, "p", "wm-bottin-ville__texte", regle.description));
        }
        //  LES TYPES PERMIS QUI N'ONT PERSONNE restent visibles, avec
        //  leur premier numéro libre — sans recherche ni filtre.
        const permis = q === "" && type === "" ? typesDeLaVille(s.logements, v.nom) : [];
        const rangs = [
          ...types,
          ...permis
            .filter((t) => !types.some((x) => cleDuNom(x.type.nom) === cleDuNom(t.nom)))
            .map((t) => ({ type: t, libre: 1, logements: [] })),
        ];
        for (const t of rangs) {
          const rue = elt(doc, "div", "wm-bottin-rue");
          const titre = elt(doc, "div", "wm-bottin-rue__tete");
          const immeubles = [...new Set(t.logements.map((l) => l.numero))];
          titre.append(
            elt(doc, "h3", "wm-bottin-rue__type", t.type.pluriel),
            t.type.immeuble === true && immeubles.length > 0
              ? elt(
                doc,
                "span",
                "wm-bottin-rue__compte",
                immeubles.length > 1 ? `${immeubles.length} bâtiments` : "1 bâtiment",
              )
              : elt(doc, "span", "wm-bottin-rue__libre", `Premier numéro libre : ${t.libre}`),
          );
          rue.append(titre);
          if (t.logements.length === 0) {
            rue.append(elt(doc, "p", "wm-bottin-rue__personne", "Personne pour l'instant."));
          } else if (t.type.immeuble === true) {
            //  UN IMMEUBLE SE LIT COMME UN IMMEUBLE : son numéro de rue
            //  sur le côté, ses portes dessous.
            for (const numero of immeubles) {
              const bat = elt(doc, "div", "wm-bottin-immeuble");
              bat.append(elt(doc, "span", "wm-bottin-immeuble__num", `N° ${numero}`));
              const etages = elt(doc, "div", "wm-bottin-immeuble__portes");
              for (const l of t.logements.filter((x) => x.numero === numero)) {
                const plaque = l.appartement > 0
                  ? `${t.type.porte ?? "Appartement"} ${l.appartement}`
                  : String(numero);
                etages.append(porte(numero, plaque, l.gens, " wm-bottin-porte--etage"));
              }
              bat.append(etages);
              rue.append(bat);
            }
          } else {
            const portes = elt(doc, "div", "wm-bottin-portes");
            for (const l of t.logements) {
              portes.append(porte(l.numero, String(l.numero), l.gens));
            }
            rue.append(portes);
          }
          bloc.append(rue);
        }
        if (flous.length > 0) {
          const rue = elt(doc, "div", "wm-bottin-rue");
          rue.append(elt(doc, "h3", "wm-bottin-rue__type", "Adresse à préciser"));
          const el = elt(doc, "div", "wm-bottin-porte wm-bottin-porte--flou");
          const gens = elt(doc, "div", "wm-bottin-porte__gens");
          gens.append(...flous.map(habitant));
          el.append(gens);
          rue.append(el);
          bloc.append(rue);
        }
        if (vide && rangs.length === 0) {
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
          mots.append(elt(doc, "span", "wm-bottin-rang__qui", visageEnClair(p.faceclaim)));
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

// ── les rôles ───────────────────────────────────────────────────────

const TITRES_DES_FAMILLES: Record<Famille, string> = {
  champion: "Les champions",
  jouable: "Les personnages jouables",
  "pre-lien": "Les pré-liens du contexte",
  ombre: "Le Groupe Ombre",
  protection: "Police, casernes et rangers",
};

/** Une place : son nom, ce qu'elle est, son état, et qui la tient. */
function carteDuRole(doc: Document, r: Role): HTMLElement {
  const etat = etatDuRole(r);
  const carte = elt(doc, "div", `wm-role wm-role--${etat}`);
  carte.dataset.wmRole = r.cle;
  carte.append(elt(doc, "span", "wm-role__titre", r.titre));
  if (r.sousTitre !== "" && r.famille !== "pre-lien") {
    carte.append(elt(doc, "span", "wm-role__sous", r.sousTitre));
  }
  if (!r.plusieurs) {
    carte.append(
      elt(doc, "span", `wm-bottin-pastille wm-bottin-pastille--${etat}`, motDuRole(etat)),
    );
    const t = r.tenus[0];
    if (t !== undefined && quiTient(t) !== "") {
      const qui = elt(doc, "span", "wm-role__qui", t.etat === "reserve" ? "pour " : "par ");
      qui.append(nomLie(doc, t.qui, t.compte, "wm-role__nom"));
      carte.append(qui);
    }
    return carte;
  }
  //  UN RÔLE À PLUSIEURS dit qui l'a pris, sans compter de places.
  if (r.tenus.length === 0) {
    carte.append(elt(doc, "span", "wm-role__qui wm-role__qui--personne", "Personne encore"));
  } else {
    const ul = elt(doc, "ul", "wm-role__gens");
    for (const t of r.tenus) {
      const li = elt(doc, "li", "wm-role__un");
      li.append(nomLie(doc, t.qui, t.compte, "wm-role__nom"));
      if (t.etat === "reserve") li.append(elt(doc, "span", "wm-role__reserve", "réservé"));
      ul.append(li);
    }
    carte.append(ul);
  }
  return carte;
}

function pageDesRoles(doc: Document, s: Savoir): HTMLElement {
  const roles = s.roles ?? [];
  return pageDeBottin(doc, "roles", [], (q) => {
    const vus = roles.filter((r) =>
      repond(q, r.titre, r.groupe, r.sousTitre, ...r.tenus.map((t) => t.qui))
    );
    if (vus.length === 0) return null;
    const blocs: HTMLElement[] = [];
    for (const famille of ["champion", "jouable", "pre-lien", "ombre"] as const) {
      const rangs = rangees(vus, famille);
      if (rangs.length === 0) continue;
      const bloc = elt(doc, "section", `wm-roles wm-roles--${famille}`);
      bloc.append(elt(doc, "h2", "wm-roles__titre", TITRES_DES_FAMILLES[famille]));
      if (famille === "ombre") {
        //  L'ORGANIGRAMME : un rang sous l'autre, reliés par un trait.
        const org = elt(doc, "div", "wm-roles__organigramme");
        for (const rang of rangs) {
          const ligne = elt(doc, "div", "wm-roles__rang");
          ligne.setAttribute("aria-label", rang.groupe);
          ligne.append(...rang.roles.map((r) => carteDuRole(doc, r)));
          org.append(ligne);
        }
        bloc.append(org);
      } else {
        for (const rang of rangs) {
          if (rang.groupe !== "") bloc.append(elt(doc, "h3", "wm-roles__groupe", rang.groupe));
          const grille = elt(doc, "div", "wm-roles__grille");
          grille.append(...rang.roles.map((r) => carteDuRole(doc, r)));
          bloc.append(grille);
        }
      }
      blocs.push(bloc);
    }
    const garde = blocDeLaProtection(doc, vus.filter((r) => r.famille === "protection"), q);
    if (garde !== null) blocs.push(garde);
    return blocs;
  }).page;
}

/** La police, les casernes et les rangers, une ville à la fois (0212).
 *
 *  SOIXANTE PLACES D'AFFILÉE NE SE LISENT PAS : on ouvre sur les places de
 *  responsable, celles qu'une seule personne peut prendre, et chaque ville
 *  montre les siennes. Une recherche, elle, regarde partout. */
function blocDeLaProtection(
  doc: Document,
  roles: readonly Role[],
  recherche: string,
): HTMLElement | null {
  if (roles.length === 0) return null;
  const bloc = elt(doc, "section", "wm-roles wm-roles--protection");
  bloc.append(elt(doc, "h2", "wm-roles__titre", TITRES_DES_FAMILLES.protection));
  const liste = elt(doc, "div", "wm-roles");
  const peindre = (ville: string): void => {
    liste.replaceChildren();
    const vus = recherche !== ""
      ? roles
      : ville === ""
      ? roles.filter((r) => !r.plusieurs && !r.pnj)
      : roles.filter((r) => villeEtService(r.groupe).ville === ville);
    for (const rang of rangees(vus, "protection")) {
      liste.append(elt(doc, "h3", "wm-roles__groupe", rang.groupe));
      const grille = elt(doc, "div", "wm-roles__grille");
      grille.append(...rang.roles.map((r) => carteDuRole(doc, r)));
      liste.append(grille);
    }
  };
  if (recherche === "") {
    const villes = [...new Set(roles.map((r) => villeEtService(r.groupe).ville))];
    bloc.append(choix(
      doc,
      "Choisir une ville",
      [["", "Les responsables"], ...villes.map((v) => [v, v] as const)],
      peindre,
    ));
  }
  peindre("");
  bloc.append(liste);
  return bloc;
}

/** Combien de lignes montre le résumé d'un bottin. Les visages en ont
 *  huit : c'est la liste qu'on vient lire, et sa carte est double. */
const EXTRAIT = 4;
const EXTRAIT_DES_VISAGES = 8;
const EXTRAIT_DES_GENS = 8;

/** Les personnages en portraits, au-dessus des listes. */
function rangeeDePortraits(doc: Document, s: Savoir, images: string | null): HTMLElement {
  const bloc = elt(doc, "section", "wm-bottin-gens");
  for (const p of s.personnages.slice(0, EXTRAIT_DES_GENS)) {
    const cle = p.groupe.trim().toLowerCase();
    const a = elt(doc, "a", `wm-bottin-gens__un${cle === "" ? "" : ` wm-groupe--${cle}`}`);
    a.href = p.forumUserId > 0 ? `/u${p.forumUserId}` : "#personnages";
    const rond = elt(doc, "span", "wm-bottin-gens__rond");
    if (cle !== "" && images !== null) {
      rond.style.backgroundImage = `url("${images}groupes/${cle}.png")`;
    }
    if (p.avatar !== "") {
      const img = elt(doc, "img", "wm-bottin-gens__portrait");
      img.src = p.avatar;
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => img.remove(), { once: true });
      rond.append(img);
    }
    a.append(rond, elt(doc, "span", "wm-bottin-gens__nom", p.nom));
    bloc.append(a);
  }
  const tous = elt(
    doc,
    "a",
    "wm-bottin-lien wm-bottin-gens__tous",
    s.personnages.length > 1
      ? `Voir les ${s.personnages.length} personnages`
      : "Voir les personnages",
  );
  tous.href = "#personnages";
  bloc.append(tous);
  return bloc;
}

function pageDeRecherche(doc: Document, s: Savoir, images: string | null): HTMLElement {
  const sommaire = toutesLesLignes(s);
  return pageDeBottin(doc, "tout-chercher", [], (q) => {
    if (q === "") {
      const grille = elt(doc, "div", "wm-bottin-resumes");
      for (const cle of BOTTINS) {
        const lignes = sommaire.get(cle) ?? [];
        const carte = elt(doc, "section", `wm-bottin-lieu wm-bottin-resume--${cle}`);
        const tete = elt(doc, "div", "wm-bottin-lieu__tete");
        tete.append(
          dessin(doc, cle),
          elt(doc, "h2", "wm-bottin-lieu__nom", TEXTES[cle].mot),
          elt(doc, "span", "wm-bottin-lieu__combien", String(lignes.length)),
        );
        const ul = elt(doc, "ul", "wm-bottin-rangs");
        for (const l of lignes.slice(0, cle === "faceclaims" ? EXTRAIT_DES_VISAGES : EXTRAIT)) {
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
        if (lignes.length === 0) {
          carte.append(tete, elt(doc, "p", "wm-bottin-note", "Personne pour l'instant."), voir);
        } else carte.append(tete, ul, voir);
        grille.append(carte);
      }
      return s.personnages.length === 0
        ? [grille]
        : [rangeeDePortraits(doc, s, images), grille];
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
  images: string | null = null,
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
    ["tout-chercher", pageDeRecherche(doc, s, images)],
    ["personnages", gens],
    ["faceclaims", pageDesVisages(doc, s)],
    ["noms", pageDesLignes(doc, "noms", sommaire.get("noms") ?? [])],
    ["prenoms", pageDesLignes(doc, "prenoms", sommaire.get("prenoms") ?? [])],
    ["metiers", pageDesMetiers(doc, s, images)],
    ["habitations", pageDesHabitations(doc, s, groupes, images)],
    ["multicomptes", pageDesMulticomptes(doc, s, groupes)],
    ["roles", pageDesRoles(doc, s)],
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
    const nom = elt(doc, "span", "wm-bottins__nom");
    nom.append(dessin(doc, cle), TEXTES[cle].mot);
    a.append(nom);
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
