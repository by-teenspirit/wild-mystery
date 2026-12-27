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
] as const;
export type Forme = typeof FORMES[number];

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

export type ChampDeTete = "titre" | "lieu" | "quand" | "heure" | "tw" | "image";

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
  tete: { titre: "", lieu: "", quand: "", heure: "", tw: "", image: "" },
  montre: { titre: true, lieu: true, quand: true, heure: true, tw: true, image: true },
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
  const champs: ChampDeTete[] = ["titre", "lieu", "quand", "heure", "tw", "image"];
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
        : texteBorne(tete[c], c === "tw" ? 200 : 120),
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
export function habillerLeTexte(corps: string, m: MiseEnPage): string {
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
        sortie += debut;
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
