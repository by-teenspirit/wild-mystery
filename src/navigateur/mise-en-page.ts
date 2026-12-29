// ════════════════════════════════════════════════════════════════════
//  src/navigateur/mise-en-page.ts
//
//  « Quand on a terminé, on aime bien s'occuper de la mise en page. […]
//  Personnaliser les dialogues […] ajouter des pnjs, une petite image,
//  une couleur ou une "forme" de dialogue, ajouter des images, le lieu du
//  rp, l'heure, les trigger warnings, la date du rp […] sauvegarder ses
//  propres fiches de rp. » — 27 décembre.
//
//  UNE MISE EN PAGE EST UN RÉGLAGE, PAS UN TEXTE. Le brouillon garde le
//  texte tel qu'on l'a écrit, et la mise en page à côté (colonne
//  `brouillon.mise_en_page`, 0186). C'est à l'envoi seulement que
//  `habiller` les assemble : on peut changer de forme dix fois sans
//  toucher à une ligne du texte.
//
//  LE MESSAGE HABILLÉ PORTE DES CLASSES `wm-rpm…` : la feuille du forum
//  les connaît (`css/65-la-mise-en-page-des-rp.css`), et l'aperçu du
//  carnet est dessiné par la même feuille. Ce que l'aperçu montre est
//  donc ce que le sujet montrera.
//
//  TOUT TIENT SUR UNE LIGNE : Forumactif change chaque retour à la ligne
//  d'un message en `<br>`. Les balises de l'habillage sont collées ; seuls
//  les retours du texte, voulus, restent.
// ════════════════════════════════════════════════════════════════════

import { actionDuBrouillon, avecAction, sansAction } from "./redaction.ts";
import { decouper } from "./texte-riche.ts";

export const FORMES = [
  "bandeau",
  "image",
  "carnet",
  "nuit",
  "lettre",
  "sobre",
  "face",
  "trio",
  "groupe",
  //  LES FICHES DE RP (28 décembre) : « propose tout et mets aussi ces
  //  modèles dans les mises en page Écrire ». Dessinées dans l'esprit de
  //  la fiche de liens, feuille `css/74-les-fiches-de-rp.css`, classes
  //  `wm-rpf…`.
  "fiche-bandeau",
  "fiche-face",
  "fiche-carte",
  "fiche-journal",
  "fiche-affiche",
  "fiche-route",
  "fiche-lettre",
  "fiche-gifs",
] as const;
export type Forme = typeof FORMES[number];

export const FORMES_DE_FICHE = FORMES.filter((f) => f.startsWith("fiche-"));
export const estUneFiche = (f: Forme): boolean => f.startsWith("fiche-");

export const NOMS_DES_FORMES: Readonly<Record<Forme, string>> = {
  bandeau: "Le bandeau",
  image: "Image à côté",
  carnet: "Carnet ligné",
  nuit: "Nuit",
  lettre: "Lettre",
  sobre: "Sobre",
  face: "Face à face",
  trio: "Trio",
  groupe: "En groupe",
  "fiche-bandeau": "Fiche · le bandeau",
  "fiche-face": "Fiche · face à face",
  "fiche-carte": "Fiche · la carte",
  "fiche-journal": "Fiche · le journal",
  "fiche-affiche": "Fiche · l'affiche",
  "fiche-route": "Fiche · carnet de route",
  "fiche-lettre": "Fiche · la lettre",
  "fiche-gifs": "Fiche · deux gifs",
};

export const TEINTES = ["lac", "brique", "mousse", "ecorce", "braise", "nuit"] as const;
export type Teinte = typeof TEINTES[number];

export const FORMES_DE_VOIX = [
  "gras",
  "barre",
  "bulle",
  "tiret",
  "italique",
  "aucune",
] as const;
export type FormeDeVoix = typeof FORMES_DE_VOIX[number];

export const NOMS_DES_FORMES_DE_VOIX: Readonly<Record<FormeDeVoix, string>> = {
  gras: "Gras coloré",
  barre: "Barre à gauche",
  bulle: "Bulle",
  tiret: "Tiret",
  italique: "Italique",
  aucune: "Sans style",
};

export const FORMES_DE_VISAGE = ["rond", "carre", "arrondi", "portrait"] as const;
export type FormeDeVisage = typeof FORMES_DE_VISAGE[number];

/** Les typos du message. Les mêmes que pour écrire : celles du dépôt et
 *  celles de tous les ordinateurs. */
export const TYPOS_DU_MESSAGE: Readonly<Record<string, { nom: string; famille: string }>> = {
  georgia: { nom: "Georgia", famille: "Georgia, 'Times New Roman', serif" },
  cormorant: { nom: "Cormorant", famille: "'Cormorant Garamond', Garamond, Georgia, serif" },
  fraunces: { nom: "Fraunces", famille: "Fraunces, Georgia, serif" },
  nunito: { nom: "Nunito Sans", famille: "'Nunito Sans', system-ui, sans-serif" },
  dyslexie: { nom: "OpenDyslexic", famille: "OpenDyslexic, 'Nunito Sans', sans-serif" },
  machine: { nom: "Machine à écrire", famille: "'Courier New', Courier, monospace" },
  manuscrite: { nom: "Manuscrite", famille: "Caveat, 'Segoe Print', cursive" },
};

export type Voix = {
  /** `moi`, `autre`, ou `pnj`, `pnj:2`… — ce que porte `data-wm-voix`. */
  readonly cle: string;
  readonly nom: string;
  /** Une adresse `https://` d'image ou de gif. Vide : des initiales. */
  readonly image: string;
  readonly couleur: string;
  readonly forme: FormeDeVoix;
};

export type ChampDeTete =
  | "titre"
  | "lieu"
  | "quand"
  | "heure"
  | "tw"
  | "image"
  | "surtitre"
  | "citation";

/** Tous les champs de l'en-tête. `surtitre` et `citation` ne servent
 *  qu'aux fiches ; les autres formes les ignorent. */
export const CHAMPS_DE_TETE: readonly ChampDeTete[] = [
  "titre",
  "lieu",
  "quand",
  "heure",
  "tw",
  "image",
  "surtitre",
  "citation",
];

export type MiseEnPage = {
  readonly v: 1;
  readonly forme: Forme;
  readonly teinte: Teinte;
  readonly visages: {
    /** 0 à 3, ou 9 pour « tout le groupe ». */
    readonly nombre: number;
    readonly forme: FormeDeVisage;
  };
  readonly typo: {
    readonly titre: string;
    readonly texte: string;
    /** `texte` : comme le texte. */
    readonly dialogues: string;
    readonly taille: "petite" | "moyenne" | "grande";
    readonly interligne: "serre" | "aere";
  };
  readonly tete: Readonly<Record<ChampDeTete, string>>;
  readonly montre: Readonly<Record<ChampDeTete, boolean>>;
  readonly voix: readonly Voix[];
  /** L'ordre de passage d'un RP de groupe, en toutes lettres. */
  readonly tour: string;
};

export const TOUT_LE_GROUPE = 9;

export const COULEURS_DE_VOIX = [
  "#8b4725",
  "#275e7a",
  "#3d5523",
  "#a33a2a",
  "#4b4f8a",
  "#8a5a14",
  "#6e5749",
];

export const MISE_EN_PAGE_DE_DEPART: MiseEnPage = {
  v: 1,
  forme: "bandeau",
  teinte: "lac",
  visages: { nombre: 2, forme: "rond" },
  typo: {
    titre: "fraunces",
    texte: "georgia",
    dialogues: "texte",
    taille: "moyenne",
    interligne: "aere",
  },
  tete: {
    titre: "",
    lieu: "",
    quand: "",
    heure: "",
    tw: "",
    image: "",
    surtitre: "",
    citation: "",
  },
  montre: {
    titre: true,
    lieu: true,
    quand: true,
    heure: true,
    tw: true,
    image: true,
    surtitre: true,
    citation: true,
  },
  voix: [
    { cle: "moi", nom: "", image: "", couleur: "#8b4725", forme: "gras" },
    { cle: "autre", nom: "", image: "", couleur: "#275e7a", forme: "barre" },
  ],
  tour: "",
};

// ── lire ce que la base ou un modèle rend ─────────────────────────

const texteBorne = (v: unknown, max: number): string =>
  typeof v === "string" ? v.slice(0, max) : "";

const dans = <T extends string>(liste: readonly T[], v: unknown, defaut: T): T =>
  typeof v === "string" && (liste as readonly string[]).includes(v) ? v as T : defaut;

const COULEUR = /^#[0-9a-f]{6}$/i;
const CLE_DE_VOIX = /^(moi|autre|pnj(:\d{1,2})?)$/;

/** Une mise en page lue d'ailleurs, remise d'aplomb. `null` pour ce qui
 *  n'en est pas une : le brouillon part alors sans habillage. */
export function lireUneMiseEnPage(brut: unknown): MiseEnPage | null {
  if (brut === null || typeof brut !== "object" || Array.isArray(brut)) return null;
  const o = brut as Record<string, unknown>;
  const d = MISE_EN_PAGE_DE_DEPART;
  const vis = (o.visages ?? {}) as Record<string, unknown>;
  const typo = (o.typo ?? {}) as Record<string, unknown>;
  const tete = (o.tete ?? {}) as Record<string, unknown>;
  const montre = (o.montre ?? {}) as Record<string, unknown>;
  const typos = Object.keys(TYPOS_DU_MESSAGE);
  const nombre =
    typeof vis.nombre === "number" && [0, 1, 2, 3, TOUT_LE_GROUPE].includes(vis.nombre)
      ? vis.nombre
      : d.visages.nombre;
  const champs = CHAMPS_DE_TETE;
  const voix: Voix[] = [];
  for (const v of Array.isArray(o.voix) ? o.voix.slice(0, 12) : []) {
    if (v === null || typeof v !== "object") continue;
    const x = v as Record<string, unknown>;
    const cle = typeof x.cle === "string" && CLE_DE_VOIX.test(x.cle) ? x.cle : null;
    if (cle === null || voix.some((y) => y.cle === cle)) continue;
    voix.push({
      cle,
      nom: texteBorne(x.nom, 60),
      image: adresseSure(texteBorne(x.image, 400)),
      couleur: typeof x.couleur === "string" && COULEUR.test(x.couleur) ? x.couleur : "#4e3b30",
      forme: dans(FORMES_DE_VOIX, x.forme, "gras"),
    });
  }
  return {
    v: 1,
    forme: dans(FORMES, o.forme, d.forme),
    teinte: dans(TEINTES, o.teinte, d.teinte),
    visages: { nombre, forme: dans(FORMES_DE_VISAGE, vis.forme, d.visages.forme) },
    typo: {
      titre: dans(typos, typo.titre, d.typo.titre),
      texte: dans(typos, typo.texte, d.typo.texte),
      dialogues: dans(["texte", ...typos], typo.dialogues, "texte"),
      taille: dans(["petite", "moyenne", "grande"] as const, typo.taille, "moyenne"),
      interligne: dans(["serre", "aere"] as const, typo.interligne, "aere"),
    },
    tete: Object.fromEntries(champs.map((c) => [
      c,
      c === "image"
        ? adresseSure(texteBorne(tete[c], 400))
        : texteBorne(tete[c], c === "tw" || c === "citation" ? 200 : 120),
    ])) as Record<ChampDeTete, string>,
    montre: Object.fromEntries(champs.map((c) => [c, montre[c] !== false])) as Record<
      ChampDeTete,
      boolean
    >,
    voix: voix.length === 0 ? d.voix : voix,
    tour: texteBorne(o.tour, 200),
  };
}

/** Applique un modèle : sa forme, ses typos, ses visages et la forme des
 *  répliques. Le titre, le lieu, la date et les noms restent ceux du
 *  texte — un modèle ne sait rien de la scène qu'on écrit. */
export function appliquerUnModele(actuelle: MiseEnPage, modele: MiseEnPage): MiseEnPage {
  const voix = actuelle.voix.map((v) => {
    const m = modele.voix.find((x) => x.cle === v.cle) ??
      modele.voix.find((x) => x.cle.startsWith("pnj") && v.cle.startsWith("pnj"));
    return m === undefined ? v : { ...v, couleur: m.couleur, forme: m.forme };
  });
  return {
    ...modele,
    tete: actuelle.tete,
    voix,
    tour: actuelle.tour,
    montre: { ...modele.montre },
  };
}

// ── échapper ────────────────────────────────────────────────────────

export function echapper(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(
    /"/g,
    "&quot;",
  );
}

/** Une adresse d'image qu'on accepte : `https://`, sans espace ni
 *  guillemet. Le reste devient vide. */
export function adresseSure(v: string): string {
  const t = v.trim();
  return /^https:\/\/[^\s"'<>()\\]+$/i.test(t) ? t : "";
}

export function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter((m) => m !== "");
  if (mots.length === 0) return "?";
  return (mots[0][0] + (mots.length > 1 ? mots[mots.length - 1][0] : "")).toUpperCase();
}

// ── le texte : les répliques prennent leur forme ───────────────────

function famille(cle: string): string {
  return (TYPOS_DU_MESSAGE[cle] ?? TYPOS_DU_MESSAGE.georgia).famille;
}

function voixDe(m: MiseEnPage, cle: string): Voix | null {
  return m.voix.find((v) => v.cle === cle) ??
    (cle === "pnj" ? m.voix.find((v) => v.cle.startsWith("pnj")) ?? null : null);
}

function visageHtml(v: Voix, classe: string): string {
  return v.image !== ""
    ? `<img class="${classe}" src="${echapper(v.image)}" alt="">`
    : `<span class="${classe} ${classe}--initiales" style="background:${v.couleur}">${
      echapper(initiales(v.nom))
    }</span>`;
}

/** Le texte du brouillon, ses marques remplacées par les classes de la
 *  feuille du forum. Une réplique sans voix connue redevient du texte. */
export function habillerLeTexte(
  corps: string,
  m: MiseEnPage,
  { nommer = false }: { nommer?: boolean } = {},
): string {
  let sortie = "";
  const pile: string[] = [];
  for (const j of decouper(corps)) {
    if (j.t !== "ouvre" && j.t !== "ferme") {
      sortie += j.t === "texte" ? j.v : "";
      continue;
    }
    const attr = (n: string) => j.attrs.find(([c]) => c === n)?.[1];
    if (j.t === "ouvre" && j.nom === "span" && attr("data-wm-voix") !== undefined) {
      const v = voixDe(m, attr("data-wm-voix") ?? "");
      if (v === null) {
        pile.push("");
        continue;
      }
      //  LA COULEUR EST ÉCRITE EN CLAIR, en plus de la variable : si le
      //  forum retire les variables d'un `style`, la réplique garde sa
      //  couleur, et la feuille dessine barre et bulle en `currentColor`.
      const police = m.typo.dialogues === "texte"
        ? ""
        : `;font-family:${famille(m.typo.dialogues)}`;
      const debut = v.forme === "aucune"
        ? `<span class="wm-rpm__voix wm-rpm__voix--aucune">`
        : `<span class="wm-rpm__voix wm-rpm__voix--${v.forme}" style="color:${v.couleur};--rp-voix:${v.couleur}${police}">`;
      if (v.forme === "bulle") {
        sortie += `<span class="wm-rpm__bulle">${
          visageHtml(v, "wm-rpm__bulle-visage")
        }${debut}`;
        pile.push("</span></span>");
      } else {
        //  LE CARNET DE ROUTE NOMME CELUI QUI PARLE, au-dessus de sa
        //  réplique, en petites majuscules.
        sortie += debut +
          (nommer && v.nom.trim() !== ""
            ? `<span class="wm-rpf__qui-nom">${echapper(v.nom.trim())}</span>`
            : "");
        pile.push("</span>");
      }
      continue;
    }
    if (j.t === "ouvre" && j.nom === "span" && attr("data-wm-pensee") !== undefined) {
      sortie += '<span class="wm-rpm__pensee">';
      pile.push("</span>");
      continue;
    }
    if (j.t === "ouvre" && j.nom === "span" && attr("data-wm-hrp") !== undefined) {
      sortie += '<span class="wm-rpm__hrp">';
      pile.push("</span>");
      continue;
    }
    if (j.t === "ouvre" && j.nom === "div" && attr("data-wm-scene") !== undefined) {
      sortie += '<div class="wm-rpm__scene">';
      pile.push("</div>");
      continue;
    }
    if (j.t === "ouvre" && (j.nom === "span" || j.nom === "div")) {
      sortie += j.brut;
      pile.push(`</${j.nom}>`);
      continue;
    }
    if (j.t === "ferme" && (j.nom === "span" || j.nom === "div")) {
      sortie += pile.pop() ?? j.brut;
      continue;
    }
    sortie += j.brut;
  }
  return sortie + pile.reverse().join("");
}

// ── l'habillage entier ─────────────────────────────────────────────

export type Contexte = {
  /** Le titre à prendre quand la mise en page n'en donne pas. */
  readonly titre: string;
};

const TAILLES = { petite: "15px", moyenne: "16.5px", grande: "18px" } as const;

/** Les visages montrés en tête : les premières voix, ou toutes. */
export function visagesMontres(m: MiseEnPage): readonly Voix[] {
  const n = m.visages.nombre === TOUT_LE_GROUPE ? m.voix.length : m.visages.nombre;
  return m.voix.slice(0, Math.max(0, n));
}

/** Le message prêt à partir : l'habillage autour du texte, et l'action
 *  de zone, s'il y en a une, laissée à la fin, là où la relève la lit. */
export function habiller(corps: string, m: MiseEnPage, c: Contexte): string {
  const action = actionDuBrouillon(corps);
  const texte = sansAction(corps).replace(/\s+$/, "");
  if (estUneFiche(m.forme)) {
    const fiche = habillerEnFiche(texte, m, c);
    return action === null ? fiche : avecAction(fiche, action);
  }
  const typo = famille;
  const style = [
    `font-family:${typo(m.typo.texte)}`,
    `font-size:${TAILLES[m.typo.taille]}`,
    `line-height:${m.typo.interligne === "serre" ? "1.5" : "1.75"}`,
    `--rp-titre:${typo(m.typo.titre)}`,
    `--rp-texte:${typo(m.typo.texte)}`,
    `--rp-dialogue:${
      m.typo.dialogues === "texte" ? typo(m.typo.texte) : typo(m.typo.dialogues)
    }`,
    `--rp-taille:${TAILLES[m.typo.taille]}`,
    `--rp-interligne:${m.typo.interligne === "serre" ? "1.5" : "1.75"}`,
  ].join(";");
  const montre = (champ: ChampDeTete) => m.montre[champ] && m.tete[champ].trim() !== "";

  const titre = m.montre.titre
    ? (m.tete.titre.trim() !== "" ? m.tete.titre : c.titre).trim()
    : "";
  const infos = (["lieu", "quand", "heure"] as const)
    .filter(montre)
    .map((ch) => `<span class="wm-rpm__info">${echapper(m.tete[ch].trim())}</span>`)
    .join('<span class="wm-rpm__point"> · </span>');
  const image = montre("image") ? m.tete.image : "";

  let tete = "";
  if (titre !== "" || infos !== "" || image !== "") {
    tete =
      `<div class="wm-rpm__tete"${
        image !== "" ? ` style="background-image:url(${image})"` : ""
      }>` +
      `<div class="wm-rpm__tete-mots">` +
      (titre !== ""
        ? `<p class="wm-rpm__titre" style="font-family:${typo(m.typo.titre)}">${
          echapper(titre)
        }</p>`
        : "") +
      (infos !== "" ? `<p class="wm-rpm__infos">${infos}</p>` : "") +
      `</div></div>`;
  }

  const visages = visagesMontres(m);
  const lesVisages = visages.length === 0
    ? ""
    : `<div class="wm-rpm__visages wm-rpm__visages--${m.visages.forme}">` +
      visages.map((v) =>
        `<figure class="wm-rpm__visage" style="color:${v.couleur}">${
          visageHtml(v, "wm-rpm__portrait")
        }` +
        (v.nom.trim() !== ""
          ? `<figcaption class="wm-rpm__nom">${echapper(v.nom.trim())}</figcaption>`
          : "") +
        `</figure>`
      ).join("") + `</div>`;

  const tour =
    m.tour.trim() !== "" && (m.forme === "groupe" || m.visages.nombre === TOUT_LE_GROUPE)
      ? `<p class="wm-rpm__tour">${echapper(m.tour.trim())}</p>`
      : "";
  const tw = montre("tw") ? `<p class="wm-rpm__tw">TW : ${echapper(m.tete.tw.trim())}</p>` : "";

  const message =
    `<div class="wm-rpm wm-rpm--${m.forme} wm-rpm--${m.teinte}" style="${style}">` +
    tete + lesVisages + tour + tw +
    `<div class="wm-rpm__corps">${habillerLeTexte(texte, m)}</div></div>`;
  return action === null ? message : avecAction(message, action);
}

// ── les fiches de RP ───────────────────────────────────────────────
//
//  Huit formes, une seule feuille (`css/74-les-fiches-de-rp.css`). Ce
//  qui manque ne laisse pas de trou : une image absente devient les
//  initiales dans la couleur de la voix, un champ vide disparaît avec
//  son étiquette.

const ICONES = { lieu: "⌖", quand: "◷", avec: "✦", tw: "⚠" } as const;

function ficheVisage(v: Voix | undefined, classe: string): string {
  if (v === undefined) return "";
  return v.image !== ""
    ? `<img class="${classe}" src="${echapper(v.image)}" alt="">`
    : `<span class="${classe} wm-rpf__initiales" style="background:${v.couleur}">${
      echapper(initiales(v.nom))
    }</span>`;
}

export function habillerEnFiche(texte: string, m: MiseEnPage, c: Contexte): string {
  const typo = famille;
  const vu = (ch: ChampDeTete) =>
    m.montre[ch] && m.tete[ch].trim() !== "" ? m.tete[ch].trim() : "";
  const e = echapper;
  const titre = m.montre.titre
    ? (m.tete.titre.trim() !== "" ? m.tete.titre : c.titre).trim()
    : "";
  const image = vu("image");
  const noms = m.voix.map((v) => v.nom.trim()).filter((n) => n !== "");
  const avec = noms.slice(1).join(", ");
  const infos = (champs: readonly ChampDeTete[]) =>
    champs.map(vu).filter((x) => x !== "").map(e).join(" · ");
  const style = [
    `font-family:${typo(m.typo.texte)}`,
    `font-size:${TAILLES[m.typo.taille]}`,
    `line-height:${m.typo.interligne === "serre" ? "1.55" : "1.8"}`,
    `--rpf-titre:${typo(m.typo.titre)}`,
  ].join(";");
  const fTitre = (classe = "wm-rpf__titre") =>
    titre === ""
      ? ""
      : `<p class="${classe}" style="font-family:${typo(m.typo.titre)}">${e(titre)}</p>`;
  const sur = (mot: string) =>
    mot === "" ? "" : `<span class="wm-rpf__surtitre">${e(mot)}</span>`;
  const p = (classe: string, mot: string) =>
    mot === "" ? "" : `<p class="${classe}">${mot}</p>`;
  const puce = (ic: string, mot: string, valeur: string) =>
    valeur === ""
      ? ""
      : `<span class="wm-rpf__puce"><span class="wm-rpf__ic">${ic}</span><span><b>${mot}</b>${
        e(valeur)
      }</span></span>`;
  const barre = (contenu: string) =>
    contenu === "" ? "" : `<div class="wm-rpf__barre">${contenu}</div>`;
  const pied = (gauche: string, droite: string) =>
    gauche === "" && droite === ""
      ? ""
      : `<div class="wm-rpf__pied"><span class="wm-rpf__label">${e(gauche)}</span><span>${
        e(droite)
      }</span></div>`;
  const corps = (classe = "wm-rpf__corps") =>
    `<div class="${classe}">${
      habillerLeTexte(texte, m, { nommer: m.forme === "fiche-route" })
    }</div>`;
  const fond = image === "" ? "" : `<img class="wm-rpf__fond" src="${e(image)}" alt="">`;
  const tw = vu("tw");
  const surtitre = vu("surtitre");
  const citation = vu("citation");
  const moment = infos(["quand", "heure"]);

  let dedans = "";
  switch (m.forme) {
    case "fiche-bandeau":
      dedans =
        `<div class="wm-rpf__bandeau">${fond}${ficheVisage(m.voix[0], "wm-rpf__portrait")}` +
        `<div class="wm-rpf__mots">${sur(surtitre)}${fTitre()}${
          p("wm-rpf__infos", infos(["lieu", "quand", "heure"]))
        }${p("wm-rpf__citation", e(citation))}</div></div>` +
        barre(puce(ICONES.avec, "Avec", avec) + puce(ICONES.tw, "Contient", tw)) +
        corps() + pied("", noms.join(" & "));
      break;
    case "fiche-face":
      dedans =
        `<div class="wm-rpf__bandeau wm-rpf__bandeau--centre">${fond}<div class="wm-rpf__duo">${
          ficheVisage(m.voix[0], "wm-rpf__rond")
        }<div class="wm-rpf__mots">${sur(surtitre || noms.slice(0, 2).join(" & "))}${fTitre()}${
          p("wm-rpf__infos", infos(["lieu", "quand", "heure"]))
        }</div>${ficheVisage(m.voix[1], "wm-rpf__rond")}</div></div>` +
        corps() + pied(vu("lieu"), tw === "" ? "" : `Contient : ${tw}`);
      break;
    case "fiche-carte":
      dedans =
        `<div class="wm-rpf__tete">${
          image === ""
            ? ficheVisage(m.voix[0], "wm-rpf__vignette")
            : `<img class="wm-rpf__vignette" src="${e(image)}" alt="">`
        }<div class="wm-rpf__mots">${sur(surtitre || vu("lieu"))}${fTitre()}${
          p(
            "wm-rpf__infos",
            [moment, avec === "" ? "" : `avec ${e(avec)}`].filter((x) => x !== "").join(" · "),
          )
        }</div></div>` + barre(puce(ICONES.tw, "Contient", tw)) + corps();
      break;
    case "fiche-journal":
      dedans = (image === "" ? "" : `<img class="wm-rpf__image" src="${e(image)}" alt="">`) +
        `<div class="wm-rpf__tete"><div class="wm-rpf__mots">${
          sur(surtitre || (noms[0] ? `Journal de ${noms[0]}` : ""))
        }${fTitre()}</div></div>` +
        `<div class="wm-rpf__corps wm-rpf__corps--journal">` +
        (moment !== "" || vu("lieu") !== ""
          ? `<div class="wm-rpf__date"><strong>${moment || e(vu("lieu"))}</strong>${
            moment !== "" && vu("lieu") !== "" ? `<span>${e(vu("lieu"))}</span>` : ""
          }</div>`
          : "") +
        `<div class="wm-rpf__fil">${habillerLeTexte(texte, m)}</div></div>` +
        pied(tw === "" ? "" : "Contient", tw);
      break;
    case "fiche-affiche": {
      const ligne = (ic: string, mot: string, v: string) =>
        v === ""
          ? ""
          : `<li><span class="wm-rpf__ic">${ic}</span><span><b>${mot}</b>${e(v)}</span></li>`;
      const liste = ligne(ICONES.lieu, "Lieu", vu("lieu")) +
        ligne(
          ICONES.quand,
          "Moment",
          [vu("quand"), vu("heure")].filter((x) => x !== "").join(", "),
        ) +
        ligne(ICONES.avec, "Avec", avec) + ligne(ICONES.tw, "Contient", tw);
      dedans =
        `<aside class="wm-rpf__cote">${
          image === ""
            ? ficheVisage(m.voix[0], "wm-rpf__grand")
            : `<img class="wm-rpf__grand" src="${e(image)}" alt="">`
        }${liste === "" ? "" : `<ul class="wm-rpf__fiche">${liste}</ul>`}</aside>` +
        `<div class="wm-rpf__droite">${sur(surtitre)}${fTitre()}${
          p("wm-rpf__citation", e(citation))
        }${corps("wm-rpf__texte")}</div>`;
      break;
    }
    case "fiche-route":
      dedans =
        `<div class="wm-rpf__affiche">${
          image === "" ? "" : `<img src="${e(image)}" alt="">`
        }<div class="wm-rpf__sur">${
          sur(surtitre || infos(["lieu", "quand"]))
        }${fTitre()}</div></div>` +
        barre(
          m.voix.filter((v) => v.nom.trim() !== "").map((v) =>
            `<span class="wm-rpf__puce">${ficheVisage(v, "wm-rpf__mini")}<span><b>${
              e(v.nom.trim())
            }</b></span></span>`
          ).join("") + puce(ICONES.tw, "Contient", tw),
        ) + corps();
      break;
    case "fiche-lettre":
      dedans = `<div class="wm-rpf__papier"><span class="wm-rpf__sceau">✉</span>${
        sur(surtitre || (noms[0] ? `Une lettre de ${noms[0]}` : ""))
      }${fTitre()}${p("wm-rpf__infos", infos(["lieu", "quand"]))}${corps("wm-rpf__texte")}${
        noms[0] ? `<p class="wm-rpf__signe">— ${e(noms[0])}</p>` : ""
      }</div>`;
      break;
    case "fiche-gifs": {
      const deux = [m.voix[0], m.voix[1]].filter((v): v is Voix =>
        v !== undefined && v.image !== ""
      );
      const images = image !== "" && deux.length < 2
        ? [image, ...deux.map((v) => v.image)].slice(0, 2)
        : deux.map((v) => v.image);
      dedans =
        (images.length === 0
          ? ""
          : `<div class="wm-rpf__gifs">${
            images.map((i) => `<img src="${e(i)}" alt="">`).join("")
          }</div>`) +
        `<div class="wm-rpf__milieu">${
          sur(surtitre || noms.slice(0, 2).join(" · "))
        }${fTitre()}${
          p("wm-rpf__infos", infos(["lieu", "quand", "heure"]))
        }<span class="wm-rpf__orne">✦ ✦ ✦</span></div>` +
        corps() + pied(tw === "" ? "" : "Contient", tw);
      break;
    }
  }
  return `<div class="wm-rpf wm-rpf--${
    m.forme.slice(6)
  } wm-rpf--${m.teinte}" style="${style}">${dedans}</div>`;
}
