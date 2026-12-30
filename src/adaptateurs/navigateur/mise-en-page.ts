/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/mise-en-page.ts
//
//  COUVERT PAR : outils/carnet.mjs — le volet, les modèles, l'aperçu,
//  l'envoi habillé.
//
//  LE VOLET « MISE EN PAGE » DE L'ONGLET ÉCRIRE.
//
//  « Comme la fiche de liens, proposer de nombreuses mises en page que
//  l'on peut mettre facilement en place. » — 27 décembre. On la compose
//  ici, à gauche ; à droite, l'aperçu dessiné par la feuille du forum.
//  Rien n'est posté : la mise en page part avec le texte, à l'envoi.
//
//  Ce fichier tient le DOM et le réseau. Ce qui se calcule — lire une
//  mise en page, habiller un texte — est dans
//  `src/navigateur/mise-en-page.ts`, mesuré à part.
// ════════════════════════════════════════════════════════════════════

import { enTeteDuMembre } from "./auth-supabase.ts";
import type { ConfigSupabase } from "./registre.ts";
import {
  appliquerUnModele,
  type ChampDeTete,
  COULEURS_DE_VOIX,
  echapper,
  FORMES,
  FORMES_DE_VISAGE,
  FORMES_DE_VOIX,
  habiller,
  lireUneMiseEnPage,
  MISE_EN_PAGE_DE_DEPART,
  type MiseEnPage,
  NOMS_DES_FORMES,
  NOMS_DES_FORMES_DE_VOIX,
  TEINTES,
  TOUT_LE_GROUPE,
  TYPOS_DU_MESSAGE,
  type Voix,
} from "../../navigateur/mise-en-page.ts";
import { texteNu, versLaPage } from "../../navigateur/texte-riche.ts";

export type ModeleDeMiseEnPage = {
  readonly id: string;
  readonly nom: string;
  readonly dit: string;
  readonly reglages: MiseEnPage;
  readonly duForum: boolean;
  readonly parDefaut: boolean;
  readonly filtres: readonly string[];
};

export type ReglagesDuVolet = {
  readonly doc: Document;
  readonly hote: HTMLElement;
  readonly acces: ConfigSupabase;
  readonly jeton: string;
  readonly joueurId: string;
  readonly racine?: string | null;
  /** Ce que le brouillon ouvert porte maintenant. */
  readonly lire: () => { corps: string; titre: string; mep: MiseEnPage | null };
  /** La mise en page change (nul : le texte part sans). */
  readonly ecrire: (mep: MiseEnPage | null) => void;
  /** Les noms à proposer : le mien, celui de l'autre. */
  readonly noms: () => { moi: string; autre: string | null };
  /** Les voix ont changé : la barre d'écriture refait ses boutons. */
  readonly surVoix: (voix: readonly Voix[]) => void;
};

const NOMS_DES_TEINTES: Readonly<Record<string, string>> = {
  lac: "lac",
  brique: "brique",
  mousse: "mousse",
  ecorce: "écorce",
  braise: "braise",
  nuit: "nuit",
};

const NOMS_DES_FORMES_DE_VISAGE: Readonly<Record<string, string>> = {
  rond: "Ronde",
  carre: "Carrée",
  arrondi: "Arrondie",
  portrait: "Portrait haut",
};

const CHAMPS: ReadonlyArray<{ c: ChampDeTete; mot: string; aide: string; max: number }> = [
  { c: "titre", mot: "Le titre", aide: "vide : le titre du sujet", max: 120 },
  { c: "lieu", mot: "Le lieu", aide: "Montagnes Embrumées · le refuge", max: 120 },
  { c: "quand", mot: "Quand, dans le RP", aide: "du 3 au 5 brumaire, à l'aube", max: 120 },
  { c: "heure", mot: "L'heure", aide: "5 h 40", max: 120 },
  { c: "tw", mot: "Trigger warnings", aide: "isolement, froid", max: 200 },
  { c: "image", mot: "Une image d'en-tête", aide: "https://…", max: 400 },
  //  POUR LES FICHES (28 décembre) : les autres formes les ignorent.
  {
    c: "surtitre",
    mot: "Un petit mot au-dessus du titre",
    aide: "Chapitre un · fiches",
    max: 120,
  },
  { c: "citation", mot: "Une phrase qui donne le ton", aide: "en italique · fiches", max: 200 },
];

// ── le réseau ──────────────────────────────────────────────────────

async function rest(
  r: ReglagesDuVolet,
  chemin: string,
  init: RequestInit = {},
): Promise<Response | null> {
  return await fetch(`${r.acces.url}/rest/v1/${chemin}`, {
    ...init,
    credentials: "omit",
    headers: {
      apikey: r.acces.clePubliable,
      Authorization: `Bearer ${r.jeton}`,
      ...enTeteDuMembre(),
      "Content-Type": "application/json",
      Accept: "application/json",
      ...(init.headers ?? {}),
    },
  }).catch(() => null);
}

/** Les modèles du forum, du fichier servi avec le script. */
export async function lireLesModelesDuForum(
  racine: string | null | undefined,
): Promise<ModeleDeMiseEnPage[]> {
  if (racine === undefined || racine === null || racine === "") return [];
  const r = await fetch(`${racine}modeles-de-mise-en-page.json`, { credentials: "omit" }).catch(
    () => null,
  );
  if (r === null || !r.ok) return [];
  const brut = await r.json().catch(() => null) as { modeles?: unknown } | null;
  if (brut === null || !Array.isArray(brut.modeles)) return [];
  const sortie: ModeleDeMiseEnPage[] = [];
  for (const m of brut.modeles) {
    const o = m as Record<string, unknown>;
    const reglages = lireUneMiseEnPage(o.reglages);
    if (reglages === null || typeof o.id !== "string" || typeof o.nom !== "string") continue;
    sortie.push({
      id: `forum:${o.id}`,
      nom: o.nom,
      dit: typeof o.dit === "string" ? o.dit : "",
      reglages,
      duForum: true,
      parDefaut: false,
      filtres: Array.isArray(o.filtres)
        ? o.filtres.filter((f): f is string => typeof f === "string")
        : [],
    });
  }
  return sortie;
}

async function lireMesModeles(r: ReglagesDuVolet): Promise<ModeleDeMiseEnPage[]> {
  const rep = await rest(r, "rp_mise_en_page?select=id,nom,reglages,par_defaut&order=nom");
  if (rep === null || !rep.ok) return [];
  const brut = await rep.json().catch(() => null);
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((l: Record<string, unknown>) => {
    const reglages = lireUneMiseEnPage(l.reglages);
    if (reglages === null || typeof l.id !== "string" || typeof l.nom !== "string") return [];
    return [{
      id: l.id,
      nom: l.nom,
      dit: "",
      reglages,
      duForum: false,
      parDefaut: l.par_defaut === true,
      filtres: [],
    }];
  });
}

async function avatarsDe(
  r: ReglagesDuVolet,
  pseudos: readonly string[],
): Promise<Map<string, string>> {
  const rep = await rest(r, "rpc/visages", {
    method: "POST",
    body: JSON.stringify({ p: { pseudos } }),
  });
  const vus = new Map<string, string>();
  if (rep === null || !rep.ok) return vus;
  const brut = await rep.json().catch(() => null);
  if (!Array.isArray(brut)) return vus;
  for (const l of brut) {
    if (
      typeof l?.pseudo === "string" && typeof l?.avatar === "string" &&
      /^https:\/\//.test(l.avatar)
    ) {
      vus.set(l.pseudo.toLowerCase(), l.avatar);
    }
  }
  return vus;
}

// ── le volet ───────────────────────────────────────────────────────

export type VoletDeMiseEnPage = {
  /** Le brouillon a changé (un autre ouvert, du texte tapé). */
  repeindre(): void;
  /** La mise en page de départ d'un brouillon qui n'en a pas. */
  depart(): MiseEnPage;
};

export function poserLaMiseEnPage(r: ReglagesDuVolet): VoletDeMiseEnPage {
  const doc = r.doc;
  const el = <K extends keyof HTMLElementTagNameMap>(
    nom: K,
    classe = "",
    texte = "",
  ): HTMLElementTagNameMap[K] => {
    const e = doc.createElement(nom);
    if (classe !== "") e.className = classe;
    if (texte !== "") e.textContent = texte;
    return e;
  };
  const bouton = (texte: string, classe: string, clic: () => void): HTMLButtonElement => {
    const b = el("button", classe, texte);
    b.type = "button";
    b.addEventListener("click", clic);
    return b;
  };

  let modeles: ModeleDeMiseEnPage[] = [];
  let avatars = new Map<string, string>();
  let ecran: "ordinateur" | "telephone" = "ordinateur";

  const actuelle = (): MiseEnPage | null => r.lire().mep;
  const changer = (quoi: (m: MiseEnPage) => MiseEnPage): void => {
    const m = actuelle() ?? depart();
    const n = quoi(m);
    r.ecrire(n);
    r.surVoix(n.voix);
    peindre();
  };

  /** La première mise en page d'un brouillon : la mienne par défaut, ou
   *  celle de départ — avec les noms et les avatars qu'on connaît. */
  function depart(): MiseEnPage {
    const defaut = modeles.find((m) => m.parDefaut)?.reglages ?? MISE_EN_PAGE_DE_DEPART;
    const { moi, autre } = r.noms();
    const voix = defaut.voix.map((v): Voix => {
      const nom = v.cle === "moi" ? moi : v.cle === "autre" ? autre ?? "" : v.nom;
      const image = v.image !== "" ? v.image : avatars.get(nom.toLowerCase()) ?? "";
      return { ...v, nom: v.nom !== "" && v.cle.startsWith("pnj") ? v.nom : nom, image };
    });
    return { ...defaut, voix };
  }

  // ── la charpente ─────────────────────────────────────────────────

  r.hote.textContent = "";
  r.hote.classList.add("wm-mep");

  const tete = el("div", "wm-mep__tete");
  const interrupteur = el("button", "wm-forme__bascule");
  interrupteur.type = "button";
  interrupteur.setAttribute("role", "switch");
  interrupteur.dataset.wmMepAllume = "";
  interrupteur.append(el("span", "wm-forme__bascule-mot", "Mettre ce texte en page"));
  const interrupteurMot = el("span", "wm-mep__allume-mot");
  tete.append(interrupteur, interrupteurMot);

  const modelesBloc = el("section", "wm-carnet__bloc wm-mep__modeles");
  const modelesTete = el("div", "wm-mep__bloc-tete");
  modelesTete.append(el("h2", "wm-carnet__bloc-titre", "Partir d'un modèle"));
  const filtres = el("div", "wm-mep__filtres");
  filtres.setAttribute("role", "group");
  filtres.setAttribute("aria-label", "Trier les modèles");
  modelesTete.append(filtres);
  const listeDesModeles = el("div", "wm-mep__liste");
  listeDesModeles.dataset.wmMepModeles = "";
  modelesBloc.append(modelesTete, listeDesModeles);

  const corps = el("div", "wm-mep__corps");
  const reglages = el("div", "wm-mep__reglages");
  const apercuBloc = el("aside", "wm-mep__apercu");
  apercuBloc.setAttribute("aria-label", "Ce que le forum montrera");
  corps.append(reglages, apercuBloc);

  const eteint = el(
    "p",
    "wm-mep__eteint",
    "Ton texte partira tel que tu l'as écrit. Allume la mise en page, ou choisis un modèle, pour l'habiller.",
  );
  r.hote.append(tete, modelesBloc, eteint, corps);

  // ── les modèles ──────────────────────────────────────────────────

  let filtre = "tous";
  const FILTRES: ReadonlyArray<[string, string]> = [
    ["tous", "Tous"],
    ["a-deux", "À deux"],
    ["en-groupe", "En groupe"],
    ["solo", "Solo"],
    ["gifs", "Avec gifs"],
    ["miens", "Les miens"],
  ];

  const vignette = (m: MiseEnPage): HTMLElement => {
    //  LA VIGNETTE EST LE VRAI RENDU, en tout petit : un texte court
    //  habillé par la même fonction et la même feuille que l'envoi.
    const v = el("span", "wm-mep__vignette");
    v.setAttribute("aria-hidden", "true");
    const exemple =
      '<span data-wm-voix="moi">« Tu viens ? »</span>\n<span data-wm-voix="autre">« J\'arrive. »</span>';
    const noms = { moi: m.voix[0]?.nom || "Moi", autre: m.voix[1]?.nom || "L'autre" };
    const demo: MiseEnPage = {
      ...m,
      tete: { ...m.tete, lieu: "Rhode" },
      voix: m.voix.map((x, i) => ({
        ...x,
        nom: x.nom || (i === 0 ? noms.moi : i === 1 ? noms.autre : "PNJ"),
      })),
    };
    v.innerHTML = habiller(exemple, demo, { titre: "Le titre" }).replace(/\n/g, "<br>");
    return v;
  };

  const peindreLesModeles = (): void => {
    filtres.textContent = "";
    for (const [cle, mot] of FILTRES) {
      if (cle === "miens" && !modeles.some((m) => !m.duForum)) continue;
      const b = bouton(mot, "wm-ecrire__duree", () => {
        filtre = cle;
        peindreLesModeles();
      });
      b.setAttribute("aria-pressed", String(filtre === cle));
      filtres.append(b);
    }
    listeDesModeles.textContent = "";
    const vus = modeles.filter((m) =>
      filtre === "tous" || (filtre === "miens" ? !m.duForum : m.filtres.includes(filtre))
    );
    for (const m of vus) {
      const carte = el("div", "wm-mep__modele");
      carte.dataset.wmMepModele = m.id;
      const choisir = bouton("", "wm-mep__modele-choix", () => {
        changer((avant) => appliquerUnModele(avant, m.reglages));
      });
      choisir.append(vignette(m.reglages));
      const nom = el("span", "wm-mep__modele-nom", m.nom);
      choisir.append(nom);
      if (m.dit !== "") choisir.append(el("span", "wm-mep__modele-dit", m.dit));
      choisir.setAttribute("aria-label", `Utiliser « ${m.nom} »`);
      carte.append(choisir);
      if (!m.duForum) {
        const gestes = el("span", "wm-mep__modele-gestes");
        const defaut = bouton(
          m.parDefaut ? "Par défaut" : "Mettre par défaut",
          "wm-mep__petit",
          () => void mettreParDefaut(m),
        );
        defaut.setAttribute("aria-pressed", String(m.parDefaut));
        defaut.dataset.wmMepDefaut = "";
        gestes.append(
          defaut,
          bouton("Retirer", "wm-mep__petit", () => void retirer(m)),
        );
        carte.append(gestes);
      } else {
        carte.append(el("span", "wm-mep__modele-du-forum", "du forum"));
      }
      listeDesModeles.append(carte);
    }
  };

  const recharger = async (): Promise<void> => {
    const [duForum, miens] = await Promise.all([
      lireLesModelesDuForum(r.racine),
      lireMesModeles(r),
    ]);
    modeles = [...miens, ...duForum];
    peindreLesModeles();
  };

  const mettreParDefaut = async (m: ModeleDeMiseEnPage): Promise<void> => {
    const deja = m.parDefaut;
    //  ON ÉTEINT D'ABORD, puis on allume : la base n'en tolère qu'une, et
    //  allumer la nouvelle avant d'éteindre l'ancienne serait refusé.
    await rest(r, "rp_mise_en_page?par_defaut=is.true", {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ par_defaut: false }),
    });
    if (!deja) {
      await rest(r, `rp_mise_en_page?id=eq.${encodeURIComponent(m.id)}`, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ par_defaut: true }),
      });
    }
    await recharger();
  };

  const retirer = async (m: ModeleDeMiseEnPage): Promise<void> => {
    await rest(r, `rp_mise_en_page?id=eq.${encodeURIComponent(m.id)}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    await recharger();
  };

  // ── les réglages ─────────────────────────────────────────────────

  const section = (numero: number, titre: string, dit = ""): HTMLElement => {
    const s = el("section", "wm-carnet__bloc wm-mep__partie");
    const t = el("div", "wm-partie__tete");
    t.append(
      el("span", "wm-partie__num", String(numero)),
      el("h2", "wm-carnet__bloc-titre", titre),
    );
    t.firstElementChild?.setAttribute("aria-hidden", "true");
    s.append(t);
    if (dit !== "") s.append(el("p", "wm-carnet__bloc-dit", dit));
    reglages.append(s);
    return s;
  };

  const segments = <T extends string | number>(
    hote: HTMLElement,
    mot: string,
    options: ReadonlyArray<readonly [T, string]>,
    lire: (m: MiseEnPage) => T,
    poser: (m: MiseEnPage, v: T) => MiseEnPage,
    attribut: string,
  ): () => void => {
    const rangee = el("div", "wm-forme__rangee");
    rangee.append(el("span", "wm-forme__mot", mot));
    const segs = el("span", "wm-forme__segs");
    segs.setAttribute("role", "group");
    segs.setAttribute("aria-label", mot);
    const boutons = options.map(([v, nom]) => {
      const b = bouton(nom, "wm-forme__seg", () => changer((m) => poser(m, v)));
      b.setAttribute(attribut, String(v));
      segs.append(b);
      return [v, b] as const;
    });
    rangee.append(segs);
    hote.append(rangee);
    return () => {
      const m = actuelle() ?? depart();
      for (const [v, b] of boutons) b.setAttribute("aria-pressed", String(lire(m) === v));
    };
  };

  const peintres: Array<() => void> = [];

  // 1 · la forme
  const s1 = section(1, "La forme");
  const formes = el("div", "wm-forme__vignettes wm-mep__formes");
  formes.setAttribute("role", "group");
  formes.setAttribute("aria-label", "La forme");
  const boutonsDeForme = FORMES.map((f) => {
    const b = bouton("", "wm-forme__vignette", () => changer((m) => ({ ...m, forme: f })));
    b.dataset.wmMepForme = f;
    const dessin = el("span", `wm-mep__dessin wm-mep__dessin--${f}`);
    dessin.setAttribute("aria-hidden", "true");
    dessin.append(el("i"), el("i"), el("i"));
    b.append(dessin, el("span", "wm-forme__vignette-mot", NOMS_DES_FORMES[f]));
    formes.append(b);
    return b;
  });
  s1.append(formes);
  const teintes = el("div", "wm-forme__rangee");
  teintes.append(el("span", "wm-forme__mot", "Teinte"));
  const lesTeintes = el("span", "wm-forme__teintes");
  const boutonsDeTeinte = TEINTES.map((t) => {
    const b = bouton(
      "",
      `wm-forme__teinte wm-forme__teinte--${t}`,
      () => changer((m) => ({ ...m, teinte: t })),
    );
    b.dataset.wmMepTeinte = t;
    b.append(el("span", "wm-forme__teinte-mot", NOMS_DES_TEINTES[t]));
    lesTeintes.append(b);
    return b;
  });
  teintes.append(lesTeintes);
  s1.append(teintes);
  peintres.push(() => {
    const m = actuelle() ?? depart();
    for (const b of boutonsDeForme) {
      b.setAttribute("aria-pressed", String(b.dataset.wmMepForme === m.forme));
    }
    for (const b of boutonsDeTeinte) {
      b.setAttribute("aria-pressed", String(b.dataset.wmMepTeinte === m.teinte));
    }
  });

  // 2 · les visages
  const s2 = section(
    2,
    "Les visages",
    "Les images se choisissent avec chaque personnage, plus bas : l'avatar du profil, ou le lien d'une image ou d'un gif.",
  );
  peintres.push(segments(
    s2,
    "Combien",
    [[0, "Aucun"], [1, "1"], [2, "2"], [3, "3"], [TOUT_LE_GROUPE, "Tout le groupe"]] as const,
    (m) => m.visages.nombre,
    (m, v) => ({ ...m, visages: { ...m.visages, nombre: v } }),
    "data-wm-mep-nombre",
  ));
  peintres.push(segments(
    s2,
    "Forme",
    FORMES_DE_VISAGE.map((f) => [f, NOMS_DES_FORMES_DE_VISAGE[f]] as const),
    (m) => m.visages.forme,
    (m, v) => ({ ...m, visages: { ...m.visages, forme: v } }),
    "data-wm-mep-forme-visage",
  ));

  // 3 · la typo
  const s3 = section(3, "La typo", "Celle du message, sur le forum.");
  const typos = el("div", "wm-mep__typos");
  const choixDeTypo = (
    mot: string,
    cle: "titre" | "texte" | "dialogues",
  ): HTMLSelectElement => {
    const lab = el("label", "wm-mep__typo");
    lab.append(el("span", "wm-partie__etiquette", mot));
    const s = el("select", "wm-ecrire__ou-choix");
    s.dataset.wmMepTypo = cle;
    if (cle === "dialogues") {
      const o = el("option", "", "Comme le texte");
      o.value = "texte";
      s.append(o);
    }
    for (const [k, t] of Object.entries(TYPOS_DU_MESSAGE)) {
      const o = el("option", "", t.nom);
      o.value = k;
      o.style.fontFamily = t.famille;
      s.append(o);
    }
    s.addEventListener(
      "change",
      () => changer((m) => ({ ...m, typo: { ...m.typo, [cle]: s.value } })),
    );
    lab.append(s);
    typos.append(lab);
    return s;
  };
  const typoTitre = choixDeTypo("Le titre", "titre");
  const typoTexte = choixDeTypo("Le texte", "texte");
  const typoDialogues = choixDeTypo("Les dialogues", "dialogues");
  s3.append(typos);
  peintres.push(() => {
    const m = actuelle() ?? depart();
    typoTitre.value = m.typo.titre;
    typoTexte.value = m.typo.texte;
    typoDialogues.value = m.typo.dialogues;
  });
  peintres.push(segments(
    s3,
    "Taille",
    [["petite", "Petite"], ["moyenne", "Moyenne"], ["grande", "Grande"]] as const,
    (m) => m.typo.taille,
    (m, v) => ({ ...m, typo: { ...m.typo, taille: v } }),
    "data-wm-mep-taille",
  ));
  peintres.push(segments(
    s3,
    "Interligne",
    [["serre", "Serré"], ["aere", "Aéré"]] as const,
    (m) => m.typo.interligne,
    (m, v) => ({ ...m, typo: { ...m.typo, interligne: v } }),
    "data-wm-mep-interligne",
  ));

  // 4 · le RP en tête
  const s4 = section(
    4,
    "Le RP en tête",
    "Chaque ligne a son interrupteur : éteinte, elle ne sort pas.",
  );
  const champs = el("div", "wm-mep__champs");
  const lesChamps = CHAMPS.map(({ c, mot, aide, max }) => {
    const bloc = el("div", "wm-partie__case");
    const rangee = el("span", "wm-partie__etiquette-rangee");
    const lab = el("label", "wm-partie__etiquette", mot);
    lab.htmlFor = `wm-mep-${c}`;
    const bascule = el("button", "wm-forme__bascule");
    bascule.type = "button";
    bascule.setAttribute("role", "switch");
    bascule.dataset.wmMepMontre = c;
    bascule.append(el("span", "wm-forme__bascule-mot", `Afficher : ${mot.toLowerCase()}`));
    bascule.addEventListener(
      "click",
      () => changer((m) => ({ ...m, montre: { ...m.montre, [c]: !m.montre[c] } })),
    );
    rangee.append(lab, bascule);
    const champ = el("input", "wm-partie__champ");
    champ.id = `wm-mep-${c}`;
    champ.type = c === "image" ? "url" : "text";
    champ.maxLength = max;
    champ.placeholder = aide;
    champ.dataset.wmMepChamp = c;
    champ.addEventListener(
      "input",
      () => changer((m) => ({ ...m, tete: { ...m.tete, [c]: champ.value } })),
    );
    bloc.append(rangee, champ);
    champs.append(bloc);
    return { c, champ, bascule };
  });
  s4.append(champs);
  peintres.push(() => {
    const m = actuelle() ?? depart();
    for (const { c, champ, bascule } of lesChamps) {
      if (doc.activeElement !== champ && champ.value !== m.tete[c]) champ.value = m.tete[c];
      bascule.setAttribute("aria-checked", String(m.montre[c]));
    }
    const titre = lesChamps.find((x) => x.c === "titre")?.champ;
    if (titre !== undefined) {
      titre.placeholder = r.lire().titre !== ""
        ? `vide : ${r.lire().titre}`
        : "vide : le titre du sujet";
    }
  });

  // 5 · qui parle
  const s5 = section(
    5,
    "Qui parle, et comment",
    "Une couleur, une forme, une petite image. « Sans style » laisse le dialogue tel quel.",
  );
  const lesVoix = el("div", "wm-mep__voix");
  lesVoix.dataset.wmMepVoix = "";
  s5.append(lesVoix);
  const ajouterPnj = bouton("+ un PNJ", "wm-ecrire__puce wm-ecrire__puce--geste", () => {
    changer((m) => {
      const pris = new Set(m.voix.map((v) => v.cle));
      let n = 1;
      while (pris.has(n === 1 ? "pnj" : `pnj:${n}`)) n++;
      const cle = n === 1 ? "pnj" : `pnj:${n}`;
      return {
        ...m,
        voix: [...m.voix, {
          cle,
          nom: "",
          image: "",
          couleur: COULEURS_DE_VOIX[(m.voix.length) % COULEURS_DE_VOIX.length],
          forme: "bulle",
        }],
      };
    });
  });
  ajouterPnj.dataset.wmMepPnj = "";
  s5.append(ajouterPnj);
  const tour = el("label", "wm-mep__tour");
  tour.append(el("span", "wm-partie__etiquette", "Le tour de parole (RP de groupe)"));
  const tourChamp = el("input", "wm-partie__champ");
  tourChamp.maxLength = 200;
  tourChamp.placeholder = "Jake → Noor → Erin, c'est à toi → Ilya";
  tourChamp.dataset.wmMepTour = "";
  tourChamp.addEventListener("input", () => changer((m) => ({ ...m, tour: tourChamp.value })));
  tour.append(tourChamp);
  s5.append(tour);

  const peindreLesVoix = (): void => {
    const m = actuelle() ?? depart();
    if (lesVoix.contains(doc.activeElement)) return;
    lesVoix.textContent = "";
    for (const v of m.voix) {
      const ligne = el("div", "wm-mep__ligne");
      ligne.dataset.wmMepLigne = v.cle;
      const pastille = el("span", "wm-mep__pastille");
      pastille.style.background = v.couleur;
      if (v.image !== "") {
        const img = el("img");
        img.src = v.image;
        img.alt = "";
        pastille.append(img);
      } else pastille.textContent = (v.nom.trim()[0] ?? "?").toUpperCase();
      const qui = v.cle === "moi" ? "Moi" : v.cle === "autre" ? "Mon interlocuteur" : "PNJ";
      const nom = el("input", "wm-partie__champ wm-mep__nom");
      nom.value = v.nom;
      nom.placeholder = qui;
      nom.maxLength = 60;
      nom.setAttribute("aria-label", `Le nom — ${qui}`);
      const image = el("input", "wm-partie__champ wm-mep__image");
      image.type = "url";
      image.value = v.image;
      image.placeholder = "Image ou gif : https://…";
      image.setAttribute("aria-label", `L'image — ${qui}`);
      const couleur = el("input", "wm-mep__couleur");
      couleur.type = "color";
      couleur.value = v.couleur;
      couleur.setAttribute("aria-label", `La couleur — ${qui}`);
      const forme = el("select", "wm-ecrire__ou-choix wm-mep__forme-voix");
      forme.setAttribute("aria-label", `La forme du dialogue — ${qui}`);
      for (const f of FORMES_DE_VOIX) {
        const o = el("option", "", NOMS_DES_FORMES_DE_VOIX[f]);
        o.value = f;
        forme.append(o);
      }
      forme.value = v.forme;
      const poser = (quoi: Partial<Voix>) =>
        changer((x) => ({
          ...x,
          voix: x.voix.map((y) => y.cle === v.cle ? { ...y, ...quoi } : y),
        }));
      nom.addEventListener("change", () => poser({ nom: nom.value }));
      image.addEventListener(
        "change",
        () =>
          poser({
            image: /^https:\/\/\S+$/.test(image.value.trim()) ? image.value.trim() : "",
          }),
      );
      couleur.addEventListener("change", () => poser({ couleur: couleur.value }));
      forme.addEventListener("change", () => poser({ forme: forme.value as Voix["forme"] }));
      const mot = el("span", "wm-mep__qui", qui);
      ligne.append(pastille, mot, nom, image, couleur, forme);
      if (v.cle.startsWith("pnj")) {
        ligne.append(bouton("Retirer", "wm-mep__petit", () => {
          changer((x) => ({ ...x, voix: x.voix.filter((y) => y.cle !== v.cle) }));
        }));
      }
      lesVoix.append(ligne);
    }
    tour.hidden = m.forme !== "groupe" && m.visages.nombre !== TOUT_LE_GROUPE;
    if (doc.activeElement !== tourChamp) tourChamp.value = m.tour;
  };
  peintres.push(peindreLesVoix);

  // ── l'aperçu ─────────────────────────────────────────────────────

  const apercuTete = el("div", "wm-mep__apercu-tete");
  apercuTete.append(el("h2", "wm-mep__apercu-titre", "Ce que le forum montrera"));
  const ecrans = el("span", "wm-mep__ecrans");
  const boutonsDEcran = (["ordinateur", "telephone"] as const).map((e) => {
    const b = bouton(
      e === "ordinateur" ? "Ordinateur" : "Téléphone",
      "wm-ecrire__duree",
      () => {
        ecran = e;
        peindre();
      },
    );
    b.dataset.wmMepEcran = e;
    ecrans.append(b);
    return b;
  });
  apercuTete.append(ecrans);
  const apercu = el("div", "wm-mep__rendu");
  apercu.dataset.wmMepApercu = "";
  const garder = el("div", "wm-mep__garder");
  const nomDuModele = el("input", "wm-partie__champ");
  nomDuModele.maxLength = 60;
  nomDuModele.placeholder = "Le nom de ce modèle";
  nomDuModele.setAttribute("aria-label", "Le nom du modèle à garder");
  nomDuModele.dataset.wmMepNom = "";
  const dit = el("p", "wm-histoire__aide");
  dit.setAttribute("role", "status");
  const garderBouton = bouton(
    "Garder comme modèle",
    "wm-carnet__bouton",
    () => void garderCommeModele(),
  );
  garderBouton.dataset.wmMepGarder = "";
  garder.append(nomDuModele, garderBouton);
  const retour = bouton(
    "Revenir au texte",
    "wm-carnet__bouton wm-carnet__bouton--plein",
    () => {
      doc.querySelector<HTMLElement>('[data-wm-ecrire-onglet="texte"]')?.click();
    },
  );
  apercuBloc.append(apercuTete, apercu, garder, dit, retour);

  const garderCommeModele = async (): Promise<void> => {
    const m = actuelle();
    const nom = nomDuModele.value.trim();
    if (m === null) return;
    if (nom === "") {
      dit.textContent = "Donne-lui un nom.";
      nomDuModele.focus();
      return;
    }
    //  UN MODÈLE NE GARDE PAS LA SCÈNE : ni le titre, ni le lieu, ni les
    //  dates, ni les noms. Ce qu'il garde, c'est la forme.
    const sansScene: MiseEnPage = {
      ...m,
      tete: MISE_EN_PAGE_DE_DEPART.tete,
      voix: m.voix.map((v) => v.cle.startsWith("pnj") ? v : { ...v, nom: "", image: "" }),
      tour: "",
    };
    const rep = await rest(r, "rp_mise_en_page?on_conflict=joueur_id,nom", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ joueur_id: r.joueurId, nom, reglages: sansScene }),
    });
    if (rep === null || !rep.ok) {
      dit.textContent = rep?.status === 400 || rep?.status === 404
        ? "Pas gardé : la base n'a pas encore la table des mises en page (0186)."
        : "Pas gardé — réessaie dans un moment.";
      return;
    }
    dit.textContent = `« ${nom} » gardé dans tes modèles.`;
    nomDuModele.value = "";
    await recharger();
  };

  // ── peindre ──────────────────────────────────────────────────────

  function peindre(): void {
    const m = actuelle();
    const allume = m !== null;
    interrupteur.setAttribute("aria-checked", String(allume));
    interrupteurMot.textContent = allume
      ? "Ton texte partira habillé."
      : "Ton texte partira tel quel.";
    eteint.hidden = allume;
    corps.hidden = !allume;
    for (const p of peintres) p();
    for (const b of boutonsDEcran) {
      b.setAttribute("aria-pressed", String(b.dataset.wmMepEcran === ecran));
    }
    apercu.dataset.wmMepEcran = ecran;
    if (m === null) {
      apercu.textContent = "";
      return;
    }
    const { corps: texte, titre } = r.lire();
    //  L'APERÇU N'AFFICHE QUE DU CODE PROPRE : un texte avec des balises
    //  que la page ne sait pas montrer est montré en texte nu.
    const sur = versLaPage(texte).propre ? texte : echapper(texteNu(texte));
    //  LES RETOURS À LA LIGNE DEVIENNENT DES `<br>` : c'est ce que
    //  Forumactif fera du message, et l'aperçu doit le montrer pareil.
    //  LES RETOURS À LA LIGNE DEVIENNENT DES `<br>` : c'est ce que
    //  Forumactif fera du message, et l'aperçu doit le montrer pareil.
    apercu.innerHTML = habiller(
      sur.trim() === "" ? "<i>Ton texte s'affichera ici.</i>" : sur,
      m,
      { titre: titre !== "" ? titre : "Sans titre" },
    ).replace(/\n/g, "<br>");
  }

  interrupteur.addEventListener("click", () => {
    if (actuelle() === null) {
      const m = depart();
      r.ecrire(m);
      r.surVoix(m.voix);
    } else {
      r.ecrire(null);
      r.surVoix(MISE_EN_PAGE_DE_DEPART.voix);
    }
    peindre();
  });

  //  LE VOLET SE REPEINT QUAND IL SE MONTRE : le texte a pu changer
  //  pendant qu'il était caché, et l'aperçu doit dire le texte d'à présent.
  //  RIEN NE PART AU CHARGEMENT DU CARNET : les modèles et les avatars
  //  ne sont lus que la première fois que le volet se montre. Le carnet
  //  compte ses appels d'ouverture, et ce volet n'a pas à en ajouter.
  let charge = false;
  const charger = async (): Promise<void> => {
    if (charge) return;
    charge = true;
    await recharger();
    const { moi, autre } = r.noms();
    avatars = await avatarsDe(r, [moi, autre ?? ""].filter((x) => x !== ""));
    peindre();
  };

  //  LE VOLET SE REPEINT QUAND IL SE MONTRE : le texte a pu changer
  //  pendant qu'il était caché, et l'aperçu doit dire le texte d'à présent.
  const volet = r.hote.closest<HTMLElement>("[data-wm-ecrire-volet]");
  if (volet !== null) {
    new MutationObserver(() => {
      if (volet.hidden) return;
      peindre();
      void charger();
    }).observe(volet, { attributes: true, attributeFilter: ["hidden"] });
  }
  peindre();

  return {
    repeindre: peindre,
    depart,
  };
}
