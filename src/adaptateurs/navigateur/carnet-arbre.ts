/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  carnet-arbre.ts — « Mon arbre », dans « Ma fiche de liens »
//
//  COUVERT PAR : outils/carnet.mjs (le bloc « Mon arbre »)
//
//  Le troisième sous-onglet de la fiche de liens (0209) : une ligne par
//  personne — son nom, sa place, son côté, son image, si c'est un
//  membre du forum, si elle est décédée — et l'aperçu de l'arbre tel
//  que la fiche le montrera. Un seul bouton enregistre tout : l'arbre
//  part entier, dans l'ordre de la liste.
//
//  LA PAGE NE PORTE PAS CE SOUS-ONGLET : il se pose ici, avant que les
//  sous-onglets s'allument. Le carnet le gagne sans être recollé.
//
//  LES PROPOSITIONS : quand un autre personnage a mis celui-ci dans son
//  arbre, le carnet le dit, et propose de l'ajouter. Rien ne s'écrit
//  avant « Enregistrer » (0209 : la réciproque est proposée, jamais
//  posée).
// ════════════════════════════════════════════════════════════════════

import type { ConfigSupabase } from "./registre.ts";
import { appelerAvecLeJeton } from "./auth-supabase.ts";
import {
  ceQuiManque,
  COTES,
  GENERATIONS,
  type Personne,
  personneDeLaProposition,
  PERSONNES_MAX,
  personnesDepuis,
  PLACES,
  pourLaBase,
  propositionsDepuis,
  refusDeLArbre,
} from "../../navigateur/arbre-genealogique.ts";
import { dessinerLArbre } from "./module-arbre-genealogique.ts";

function el<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  classe = "",
  texte = "",
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(tag);
  if (classe !== "") e.className = classe;
  if (texte !== "") e.textContent = texte;
  return e;
}

/** Pose le sous-onglet « Mon arbre » et sa page, vides. À appeler
 *  AVANT `poserLesSousOnglets`. Rend la page, ou `null` si le carnet
 *  n'a pas la barre de « Ma fiche de liens ». */
export function ajouterLaPageDeLArbre(doc: Document): HTMLElement | null {
  const deja = doc.querySelector<HTMLElement>('[data-wm-sous-page="arbre"]');
  if (deja !== null) return deja;
  const gestion = doc.querySelector<HTMLElement>('[data-wm-sous-page="gestion"]');
  const ongletGestion = doc.querySelector<HTMLElement>('[data-wm-sous="gestion"]');
  if (gestion === null || ongletGestion === null) return null;
  const onglet = el(doc, "button", "wm-sous-onglets__onglet", "Mon arbre");
  onglet.type = "button";
  onglet.setAttribute("role", "tab");
  onglet.dataset.wmSous = "arbre";
  onglet.setAttribute("aria-selected", "false");
  ongletGestion.after(onglet);
  const page = el(doc, "div", "wm-sous-page");
  page.dataset.wmSousPage = "arbre";
  page.hidden = true;
  const bloc = el(doc, "section", "wm-carnet__bloc wm-partie wm-arbre-ed");
  bloc.setAttribute("aria-labelledby", "wm-arbre-titre");
  const tete = el(doc, "div", "wm-partie__tete");
  const h = el(doc, "h2", "wm-carnet__bloc-titre", "Mon arbre");
  h.id = "wm-arbre-titre";
  tete.append(h);
  bloc.append(
    tete,
    el(
      doc,
      "p",
      "wm-histoire__aide",
      "Une ligne par personne. Sa place décide de sa génération. L'arbre s'affiche dans un " +
        "onglet « Famille » de ta fiche, sans la republier.",
    ),
  );
  const corps = el(doc, "div", "wm-arbre-ed__corps");
  corps.dataset.wmArbre = "";
  corps.append(el(doc, "p", "wm-histoire__aide", "L'arbre se charge…"));
  bloc.append(corps);
  page.append(bloc);
  gestion.after(page);
  return page;
}

export type ReglagesArbre = {
  readonly doc: Document;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly forumUserId: number;
  /** Pour l'aperçu : le personnage lui-même. */
  readonly pseudo: string;
  readonly avatar: string;
};

const VIDE: Personne = {
  nom: "",
  generation: 0,
  etiquette: "",
  cote: "",
  image: "",
  cible: null,
  aUnArbre: false,
  parti: false,
};

const AUTRE = "__autre__";

/** Remplit la page « Mon arbre » une fois le carnet chargé. */
export async function poserLArbreDuCarnet(r: ReglagesArbre): Promise<boolean> {
  const doc = r.doc;
  const corps = doc.querySelector<HTMLElement>("[data-wm-arbre]");
  if (corps === null) return false;

  const appel = async (fonction: string, p: Record<string, unknown>) => {
    const rep = await appelerAvecLeJeton(r.acces, r.jeton, fonction, p).catch(() => null);
    if (rep === null) return { ok: false, corps: null as unknown, texte: "réseau" };
    const texte = rep.ok ? "" : await rep.text().catch(() => "");
    const lu = rep.ok ? await rep.json().catch(() => null) : null;
    return { ok: rep.ok, corps: lu as unknown, texte };
  };

  const [lu, props] = await Promise.all([
    appel("mon_arbre", { forumUserId: r.forumUserId }),
    appel("arbre_propositions", { forumUserId: r.forumUserId }),
  ]);
  if (!lu.ok) {
    corps.replaceChildren(el(doc, "p", "wm-histoire__aide", refusDeLArbre(lu.texte)));
    return false;
  }
  const base = lu.corps as { montre?: unknown; personnes?: unknown } | null;
  let personnes: Personne[] = personnesDepuis(base?.personnes);
  let montre = base?.montre !== false;
  let propositions = propositionsDepuis(props.corps).filter((p) =>
    !personnes.some((x) => x.cible === p.forumUserId)
  );

  // ── les pièces fixes ────────────────────────────────────────────
  const reglage = el(doc, "label", "wm-arbre-ed__montre");
  const caseMontre = el(doc, "input");
  caseMontre.type = "checkbox";
  caseMontre.checked = montre;
  caseMontre.dataset.wmArbreMontre = "";
  caseMontre.addEventListener("change", () => (montre = caseMontre.checked));
  reglage.append(caseMontre, " Montrer l'onglet « Famille » sur ma fiche");

  const zonePropositions = el(doc, "div", "wm-arbre-ed__propositions");
  zonePropositions.dataset.wmArbrePropositions = "";
  const liste = el(doc, "ol", "wm-arbre-ed__liste");
  liste.dataset.wmArbreListe = "";
  const compte = el(doc, "p", "wm-arbre-ed__compte");
  const ajouter = el(doc, "button", "wm-carnet__bouton", "Ajouter une personne");
  ajouter.type = "button";
  ajouter.dataset.wmArbreAjouter = "";
  const enregistrer = el(
    doc,
    "button",
    "wm-carnet__bouton wm-carnet__bouton--plein",
    "Enregistrer l'arbre",
  );
  enregistrer.type = "button";
  enregistrer.dataset.wmArbreEnregistrer = "";
  const dit = el(doc, "p", "wm-arbre-ed__dit");
  dit.dataset.wmArbreDit = "";
  dit.setAttribute("aria-live", "polite");
  const apercuTitre = el(doc, "h3", "wm-arbre-ed__apercu-titre", "L'aperçu");
  const apercu = el(doc, "div", "wm-fdl wm-arbre-ed__apercu");
  apercu.dataset.wmArbreApercu = "";
  const actions = el(doc, "div", "wm-arbre-ed__actions");
  actions.append(ajouter, enregistrer);
  corps.replaceChildren(
    reglage,
    zonePropositions,
    liste,
    compte,
    actions,
    dit,
    apercuTitre,
    apercu,
  );

  // ── l'aperçu ────────────────────────────────────────────────────
  const peindreLApercu = () => {
    const valides = personnes.filter((p) => ceQuiManque(p) === null);
    apercu.replaceChildren(
      valides.length === 0
        ? el(
          doc,
          "p",
          "wm-histoire__aide",
          "L'arbre apparaîtra ici dès la première personne complète.",
        )
        : dessinerLArbre(
          doc,
          {
            pseudo: r.pseudo,
            avatar: r.avatar.startsWith("https://") ? r.avatar : "",
            personnes: valides,
          },
          () => {},
        ),
    );
    compte.textContent = `${personnes.length} / ${PERSONNES_MAX} personnes`;
    ajouter.disabled = personnes.length >= PERSONNES_MAX;
  };

  // ── les propositions ────────────────────────────────────────────
  const peindreLesPropositions = () => {
    zonePropositions.replaceChildren();
    for (const p of propositions) {
      const ligne = el(doc, "div", "wm-arbre-ed__proposition");
      ligne.append(el(
        doc,
        "span",
        "",
        `${p.pseudo} t'a mis·e dans son arbre comme « ${p.etiquette} ». L'ajouter au tien ?`,
      ));
      const oui = el(doc, "button", "wm-carnet__bouton", "L'ajouter");
      oui.type = "button";
      oui.dataset.wmArbreAccepter = String(p.forumUserId);
      oui.addEventListener("click", () => {
        if (personnes.length >= PERSONNES_MAX) return;
        personnes = [...personnes, personneDeLaProposition(p)];
        propositions = propositions.filter((x) => x !== p);
        peindreLesPropositions();
        peindreLaListe();
        dit.textContent = `${p.pseudo} est dans la liste : vérifie sa place, puis enregistre.`;
      });
      const non = el(
        doc,
        "button",
        "wm-carnet__bouton wm-carnet__bouton--discret",
        "Pas maintenant",
      );
      non.type = "button";
      non.addEventListener("click", () => {
        propositions = propositions.filter((x) => x !== p);
        peindreLesPropositions();
      });
      ligne.append(oui, non);
      zonePropositions.append(ligne);
    }
  };

  // ── une ligne ───────────────────────────────────────────────────
  const champ = (libelle: string, enfant: HTMLElement, large = false) => {
    const l = el(
      doc,
      "label",
      large ? "wm-liens__champ wm-liens__champ--large" : "wm-liens__champ",
    );
    l.append(el(doc, "span", "", libelle), enfant);
    return l;
  };

  const maj = (i: number, change: Partial<Personne>) => {
    personnes = personnes.map((p, j) => (j === i ? { ...p, ...change } : p));
    peindreLApercu();
  };

  const ligneDe = (p: Personne, i: number): HTMLElement => {
    const li = el(doc, "li", "wm-arbre-ed__ligne");
    li.dataset.wmArbreLigne = String(i);

    const nom = el(doc, "input");
    nom.type = "text";
    nom.maxLength = 60;
    nom.value = p.nom;
    nom.placeholder = "Son nom";
    nom.dataset.wmArbreNom = "";
    nom.addEventListener("input", () => maj(i, { nom: nom.value }));

    //  LA PLACE : un mot de la liste, ou « Autre… » avec sa génération.
    const place = el(doc, "select");
    place.dataset.wmArbrePlace = "";
    place.append(new Option("Choisir sa place", ""));
    for (const g of GENERATIONS) {
      const groupe = el(doc, "optgroup");
      groupe.label = g.titre;
      for (const m of PLACES.filter((x) => x.generation === g.n)) {
        groupe.append(new Option(m.mot, m.mot));
      }
      place.append(groupe);
    }
    place.append(new Option("Autre place…", AUTRE));
    const connue = PLACES.find((m) => m.mot === p.etiquette && m.generation === p.generation);
    place.value = p.etiquette === "" ? "" : connue !== undefined ? connue.mot : AUTRE;

    const libre = el(doc, "input");
    libre.type = "text";
    libre.maxLength = 40;
    libre.placeholder = "demi-sœur, tante par alliance…";
    libre.value = connue === undefined ? p.etiquette : "";
    libre.dataset.wmArbreLibre = "";
    const generation = el(doc, "select");
    generation.dataset.wmArbreGeneration = "";
    for (const g of GENERATIONS) generation.append(new Option(g.titre, String(g.n)));
    generation.value = String(p.generation);
    const champLibre = champ("Sa place, en toutes lettres", libre);
    const champGeneration = champ("Sa génération", generation);
    const montrerAutre = () => {
      const autre = place.value === AUTRE;
      champLibre.hidden = !autre;
      champGeneration.hidden = !autre;
    };
    montrerAutre();
    place.addEventListener("change", () => {
      montrerAutre();
      const m = PLACES.find((x) => x.mot === place.value);
      if (m !== undefined) maj(i, { etiquette: m.mot, generation: m.generation });
      else if (place.value === AUTRE) {
        maj(i, { etiquette: libre.value, generation: Number(generation.value) });
        libre.focus();
      } else maj(i, { etiquette: "" });
    });
    libre.addEventListener("input", () => maj(i, { etiquette: libre.value }));
    generation.addEventListener(
      "change",
      () => maj(i, { generation: Number(generation.value) }),
    );

    const cote = el(doc, "input");
    cote.type = "text";
    cote.maxLength = 30;
    cote.value = p.cote;
    cote.placeholder = "Côté père, Fratrie…";
    cote.setAttribute("list", "wm-arbre-cotes");
    cote.dataset.wmArbreCote = "";
    cote.addEventListener("input", () => maj(i, { cote: cote.value }));

    const image = el(doc, "input");
    image.type = "url";
    image.inputMode = "url";
    image.value = p.image;
    image.placeholder = "https://… (facultatif)";
    image.dataset.wmArbreImage = "";
    image.addEventListener("input", () => maj(i, { image: image.value.trim() }));

    //  UN MEMBRE DU FORUM : la recherche de « Gestion des liens ».
    const membre = el(doc, "div", "wm-arbre-ed__membre");
    const peindreLeMembre = () => {
      membre.replaceChildren();
      const actuel = personnes[i];
      if (actuel?.cible !== null && actuel?.cible !== undefined) {
        const puce = el(
          doc,
          "span",
          "wm-arbre-ed__puce",
          `Membre du forum : /u${actuel.cible}`,
        );
        const enlever = el(doc, "button", "wm-arbre-ed__enlever", "×");
        enlever.type = "button";
        enlever.setAttribute("aria-label", "Ce n'est pas un membre du forum");
        enlever.addEventListener("click", () => {
          maj(i, { cible: null });
          peindreLeMembre();
        });
        puce.append(enlever);
        membre.append(puce);
        return;
      }
      const cherche = el(doc, "input");
      cherche.type = "search";
      cherche.autocomplete = "off";
      cherche.placeholder = "Si c'est un membre : quelques lettres de son pseudo";
      cherche.dataset.wmArbreCherche = "";
      const trouves = el(doc, "ul", "wm-liens__trouves");
      trouves.setAttribute("aria-live", "polite");
      let minuteur: ReturnType<typeof setTimeout> | undefined;
      let derniere = 0;
      cherche.addEventListener("input", () => {
        if (minuteur !== undefined) clearTimeout(minuteur);
        const texte = cherche.value.trim();
        if (texte.length < 2) {
          trouves.replaceChildren();
          return;
        }
        minuteur = setTimeout(() => {
          const n = ++derniere;
          void (async () => {
            const rep = await appel("membres_a_lier", { texte, forumUserId: r.forumUserId });
            if (n !== derniere) return;
            const gens = Array.isArray(rep.corps)
              ? rep.corps as { forum_user_id: number; pseudo: string; avatar: string }[]
              : [];
            trouves.replaceChildren(...gens.map((g) => {
              const li2 = el(doc, "li");
              const b = el(doc, "button", "wm-liens__trouve", g.pseudo);
              b.type = "button";
              b.addEventListener("click", () => {
                const actuel2 = personnes[i];
                maj(i, {
                  cible: g.forum_user_id,
                  nom: actuel2.nom.trim() === "" ? g.pseudo : actuel2.nom,
                  image: actuel2.image === "" && g.avatar.startsWith("https://")
                    ? g.avatar
                    : actuel2.image,
                });
                peindreLaListe();
              });
              li2.append(b);
              return li2;
            }));
          })();
        }, 250);
      });
      membre.append(cherche, trouves);
    };
    peindreLeMembre();

    const parti = el(doc, "label", "wm-arbre-ed__parti");
    const caseParti = el(doc, "input");
    caseParti.type = "checkbox";
    caseParti.checked = p.parti;
    caseParti.dataset.wmArbreParti = "";
    caseParti.addEventListener("change", () => maj(i, { parti: caseParti.checked }));
    parti.append(caseParti, " Décédé·e");

    const boutons = el(doc, "div", "wm-arbre-ed__boutons");
    const bouton = (mot: string, aria: string, faire: () => void) => {
      const b = el(doc, "button", "wm-carnet__bouton wm-carnet__bouton--discret", mot);
      b.type = "button";
      b.setAttribute("aria-label", aria);
      b.addEventListener("click", faire);
      return b;
    };
    const deplacer = (vers: number) => {
      const j = i + vers;
      if (j < 0 || j >= personnes.length) return;
      const copie = [...personnes];
      [copie[i], copie[j]] = [copie[j], copie[i]];
      personnes = copie;
      peindreLaListe();
    };
    boutons.append(
      bouton("↑", `Monter ${p.nom || "cette personne"}`, () => deplacer(-1)),
      bouton("↓", `Descendre ${p.nom || "cette personne"}`, () => deplacer(1)),
      bouton("Retirer", `Retirer ${p.nom || "cette personne"}`, () => {
        personnes = personnes.filter((_, j) => j !== i);
        peindreLaListe();
      }),
    );

    const grille = el(doc, "div", "wm-liens__ajout");
    grille.append(
      champ("Son nom", nom),
      champ("Sa place", place),
      champLibre,
      champGeneration,
      champ("Son côté", cote),
      champ("Son image", image),
    );
    li.append(grille, membre, parti, boutons);
    return li;
  };

  const peindreLaListe = () => {
    liste.replaceChildren(...personnes.map(ligneDe));
    peindreLApercu();
  };

  //  LES CÔTÉS PROPOSÉS, une fois pour toute la page.
  if (doc.getElementById("wm-arbre-cotes") === null) {
    const dl = el(doc, "datalist");
    dl.id = "wm-arbre-cotes";
    for (const c of COTES) dl.append(new Option(c, c));
    corps.append(dl);
  }

  ajouter.addEventListener("click", () => {
    if (personnes.length >= PERSONNES_MAX) return;
    personnes = [...personnes, VIDE];
    peindreLaListe();
    liste.querySelector<HTMLInputElement>(
      `[data-wm-arbre-ligne="${personnes.length - 1}"] input`,
    )
      ?.focus();
  });

  enregistrer.addEventListener("click", async () => {
    //  CE QUI MANQUE SE DIT LIGNE PAR LIGNE, avant tout envoi.
    for (const [i, p] of personnes.entries()) {
      const manque = ceQuiManque(p);
      liste.querySelector(`[data-wm-arbre-ligne="${i}"]`)
        ?.classList.toggle("wm-arbre-ed__ligne--manque", manque !== null);
      if (manque !== null) {
        dit.textContent = `Ligne ${i + 1} : ${manque}`;
        return;
      }
    }
    enregistrer.disabled = true;
    dit.textContent = "Enregistrement…";
    const rep = await appel("ecrire_mon_arbre", {
      forumUserId: r.forumUserId,
      montre,
      personnes: personnes.map(pourLaBase),
    });
    enregistrer.disabled = false;
    if (!rep.ok) {
      dit.textContent = refusDeLArbre(rep.texte);
      return;
    }
    const relu = rep.corps as { personnes?: unknown; montre?: unknown } | null;
    personnes = personnesDepuis(relu?.personnes);
    montre = relu?.montre !== false;
    caseMontre.checked = montre;
    peindreLaListe();
    dit.textContent = montre
      ? "C'est enregistré : l'onglet « Famille » de ta fiche est à jour."
      : "C'est enregistré. L'onglet « Famille » est caché de ta fiche.";
  });

  peindreLesPropositions();
  peindreLaListe();
  return true;
}
