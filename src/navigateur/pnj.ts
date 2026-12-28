// ════════════════════════════════════════════════════════════════════
//  LES PNJ DE RHODE — qui parle, avec quelle fiche, et ce qu'un message
//  du staff demande d'afficher.
//
//  « Ce serait cool d'avoir l'impression d'être dans le jeu et d'avoir
//  un affichage spécial. » — 28 décembre 2026. La maquette validée le
//  même jour garde quatre affichages : le profil devient le PNJ,
//  l'annonce officielle, l'apparition d'un Pokémon Obscur, le gardien
//  d'arène. Les missions sont données par le Prof. Syrus, sauf celles
//  de la Team Ombre, qui viennent du Boss.
//
//  ── POURQUOI C'EST ICI ET PAS DANS LE MODULE ────────────────────────
//
//  Tout ce qui décide est pur : quels comptes ont le droit de parler
//  en PNJ, quelle fiche répond à quelle clé, ce que vaut un niveau ou
//  une étoile tapés dans un attribut. Le module, lui, ne fait que
//  poser ce qu'on lui rend. Ce qui se teste sans navigateur l'est ici.
// ════════════════════════════════════════════════════════════════════

import { COMPTES_DU_JEU } from "./comptes-du-jeu.ts";

/** LES DEUX COMPTES QUI PARLENT EN PNJ : /u1 Arceus et /u3 Maître du
 *  Jeu — les mêmes que `COMPTES_SANS_EQUIPE`, relevés sur la liste des
 *  membres. Le staff poste avec le Maître du Jeu.
 *
 *  C'EST LA SEULE GARDE, ET ELLE SUFFIT : le même code posté par un
 *  joueur reste du texte. Sans elle, n'importe qui signerait « Michael,
 *  Champion et président de Rhode ». */
export const COMPTES_QUI_PARLENT_EN_PNJ: readonly number[] = COMPTES_DU_JEU;

export const peutParlerEnPnj = (posteur: number | null): boolean =>
  posteur !== null && COMPTES_QUI_PARLENT_EN_PNJ.includes(posteur);

/** Les couleurs possibles d'un PNJ. Les quatre premières sont des
 *  lieux ; un gardien prend le type de son arène. */
export type Theme =
  | "ombre"
  | "ligue"
  | "labo"
  | "pension"
  | "refuge"
  | `type-${string}`;

export type Pnj = {
  readonly cle: string;
  readonly nom: string;
  readonly titre: string;
  readonly lieu: string;
  readonly theme: Theme;
  /** Le ou les Pokémon du PNJ, en numéro national : ce que montre la
   *  fiche tant qu'il n'a pas de portrait. */
  readonly emblemes: readonly number[];
  readonly portrait: string | null;
  /** La photo de zone qui passe derrière ses bulles, ou rien. */
  readonly decor: string | null;
  readonly signature: string;
  /** Le titre de ses missions, s'il en donne. */
  readonly mission: string | null;
  /** Son équipe, du premier au dernier : un gardien en montre le
   *  premier et cache les autres. Vide pour qui ne combat pas. */
  readonly equipe: readonly number[];
};

const mot = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
const objet = (x: unknown): Record<string, unknown> | null =>
  typeof x === "object" && x !== null && !Array.isArray(x)
    ? x as Record<string, unknown>
    : null;
const objets = (x: unknown): Record<string, unknown>[] =>
  Array.isArray(x) ? x.map(objet).filter((o): o is Record<string, unknown> => o !== null) : [];
const numeros = (x: unknown): number[] =>
  Array.isArray(x)
    ? x.filter((n): n is number => Number.isInteger(n) && n > 0 && n < 10000)
    : [];

const CLE = /^[a-z0-9-]{1,40}$/;
const THEMES_DE_LIEU = new Set(["ombre", "ligue", "labo", "pension", "refuge"]);
const TYPE = /^[a-z]{2,12}$/;

function themeDe(brut: unknown): Theme | null {
  const t = mot(brut);
  if (THEMES_DE_LIEU.has(t)) return t as Theme;
  if (t.startsWith("type-") && TYPE.test(t.slice(5))) return t as Theme;
  return null;
}

/** UN PORTRAIT NE VIENT QUE D'UNE ADRESSE HTTPS. Le fichier est au
 *  dépôt, mais une faute de frappe y mettrait `javascript:` aussi bien
 *  qu'ailleurs, et l'adresse finit dans un `src`. */
function portraitDe(brut: unknown): string | null {
  const p = mot(brut);
  return /^https:\/\/[^\s"'<>]+$/.test(p) ? p : null;
}

/** LE DÉCOR EST UN NOM DE PHOTO DU DÉPÔT, jamais une adresse : il
 *  finit dans un `url()`. */
function decorDe(brut: unknown): string | null {
  const d = mot(brut).toLowerCase();
  return /^[a-z][a-z0-9-]{1,40}$/.test(d) ? d : null;
}

/** « Station Service » → `station-service`, « Port-Amarée » →
 *  `port-amaree` : le nom des photos de `assets/zones/`. */
export function slugDeVille(ville: string): string {
  return ville.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Les membres d'une équipe de `equipes-de-champions.json`, en numéros. */
function membresDe(equipe: unknown): number[] {
  return objets(objet(equipe)?.membres).map((m) => m.id)
    .filter((n): n is number => Number.isInteger(n) && (n as number) > 0);
}

const NOMS_DE_TYPE: Readonly<Record<string, string>> = {
  psy: "Psy",
  combat: "Combat",
  poison: "Poison",
  glace: "Glace",
};

/** « Le gardien de l’Arène Feu », « Le gardien du Colosseum de Rhode ». */
export function nomDuGardien(lieu: string): string {
  return /^colosseum\b/i.test(lieu) ? `Le gardien du ${lieu}` : `Le gardien de l’${lieu}`;
}

/** Tous les PNJ : ceux de `data/pnj.json`, puis un gardien par arène ou
 *  colosseum, puis les quatre membres du Conseil 4.
 *
 *  LES GARDIENS ET LE CONSEIL SONT DÉRIVÉS, pas écrits : leur nom, leur
 *  lieu et leur équipe sont déjà dans `arenes.json` et
 *  `equipes-de-champions.json`. Les recopier dans `pnj.json` ferait
 *  deux listes, et la première à changer mentirait.
 *
 *  UNE ENTRÉE ABÎMÉE TOMBE SEULE : sans nom, sans clé lisible ou sans
 *  couleur connue, elle n'est pas rendue, et les autres le sont. Une
 *  clé en double garde la première. */
export function lesPnj(brutPnj: unknown, brutArenes: unknown, brutEquipes: unknown): Pnj[] {
  const sortie: Pnj[] = [];
  const vues = new Set<string>();
  const ajouter = (p: Pnj | null): void => {
    if (p === null || vues.has(p.cle)) return;
    vues.add(p.cle);
    sortie.push(p);
  };
  const equipes = objet(objet(brutEquipes)?.equipes) ?? {};

  for (const e of objets(objet(brutPnj)?.pnj)) {
    const cle = mot(e.cle);
    const nom = mot(e.nom);
    const theme = themeDe(e.theme);
    if (!CLE.test(cle) || nom === "" || theme === null) continue;
    const equipe = mot(e.equipe);
    ajouter({
      cle,
      nom,
      titre: mot(e.titre),
      lieu: mot(e.lieu),
      theme,
      emblemes: numeros(e.emblemes),
      portrait: portraitDe(e.portrait),
      decor: decorDe(e.decor),
      signature: mot(e.signature) || nom,
      mission: mot(e.mission) || null,
      equipe: equipe === "" ? [] : membresDe(equipes[equipe]),
    });
  }

  for (const a of objets(objet(brutArenes)?.arenes)) {
    const slug = mot(a.slug);
    const lieu = mot(a.nom);
    const type = mot(a.type);
    if (!CLE.test(slug) || lieu === "" || !TYPE.test(type)) continue;
    const equipe = membresDe(equipes[slug]);
    ajouter({
      cle: `gardien-${slug}`,
      nom: nomDuGardien(lieu),
      titre: "Remplace le champion",
      lieu: [lieu, mot(a.ville)].filter((x) => x !== "").join(" · "),
      theme: `type-${type}`,
      emblemes: equipe.slice(0, 1),
      portrait: null,
      decor: decorDe(slugDeVille(mot(a.ville))),
      signature: nomDuGardien(lieu),
      mission: null,
      equipe,
    });
  }

  for (const c of objets(objet(equipes.ligue)?.conseil4)) {
    const type = mot(c.type);
    if (!TYPE.test(type)) continue;
    const equipe = membresDe(c);
    const nom = `Le Conseil 4 · ${NOMS_DE_TYPE[type] ?? type}`;
    ajouter({
      cle: `conseil-${type}`,
      nom,
      titre: "Conseil 4",
      lieu: "Mont Bataille",
      theme: `type-${type}`,
      emblemes: equipe.slice(0, 1),
      portrait: null,
      decor: "mont-bataille",
      signature: nom,
      mission: null,
      equipe,
    });
  }
  return sortie;
}

/** La fiche qui répond à une clé tapée dans un message, ou rien. La
 *  casse et les espaces autour ne comptent pas : « Syrus » est Syrus. */
export function pnjDeLaCle(pnj: readonly Pnj[], cle: string | null): Pnj | null {
  if (cle === null) return null;
  const c = cle.trim().toLowerCase();
  return pnj.find((p) => p.cle === c) ?? null;
}

/** Un entier tapé dans un attribut, borné, ou rien. */
export function entierEntre(brut: string | null, min: number, max: number): number | null {
  if (brut === null || !/^\s*\d{1,4}\s*$/.test(brut)) return null;
  const n = Number(brut);
  return n >= min && n <= max ? n : null;
}

/** Ce que demande l'apparition d'un Pokémon Obscur. Sans espèce
 *  lisible, il n'y a pas d'apparition : le texte reste tel quel. */
export type Apparition = {
  readonly espece: number;
  readonly niveau: number | null;
  /** La conscience, de 0 à 5 étoiles pleines. */
  readonly etoiles: number | null;
  readonly lieu: string;
};

export function lireLApparition(attr: (nom: string) => string | null): Apparition | null {
  const espece = entierEntre(attr("data-wm-obscur"), 1, 9999);
  if (espece === null) return null;
  return {
    espece,
    niveau: entierEntre(attr("data-wm-niveau"), 1, 100),
    etoiles: entierEntre(attr("data-wm-etoiles"), 0, 5),
    lieu: (attr("data-wm-lieu") ?? "").trim().slice(0, 80),
  };
}

/** Les quatre lignes d'une mission, dans l'ordre où on les lit. Une
 *  ligne vide n'est pas montrée. */
export type LigneDeMission = { readonly mot: string; readonly valeur: string };

export function lignesDeMission(attr: (nom: string) => string | null): LigneDeMission[] {
  const lignes: [string, string][] = [
    ["Pour", "data-wm-pour"],
    ["Où", "data-wm-ou"],
    ["Avant le", "data-wm-avant"],
    ["Ce que ça rapporte", "data-wm-gain"],
  ];
  return lignes
    .map(([m, a]) => ({ mot: m, valeur: (attr(a) ?? "").trim().slice(0, 120) }))
    .filter((l) => l.valeur !== "");
}

/** Le numéro d'une mission, s'il est court et lisible. */
export function numeroDeMission(brut: string | null): string | null {
  const n = (brut ?? "").trim();
  return /^[A-Za-z0-9 ·.-]{1,12}$/.test(n) ? n : null;
}

/** LE BANDEAU D'UNE ANNONCE EST UNE PHOTO DU DÉPÔT, désignée par son
 *  nom — `phenacit`, `mont-bataille`. Jamais une adresse : ce qui finit
 *  dans un `url()` doit venir de chez nous. */
export function photoDuBandeau(brut: string | null): string | null {
  const p = (brut ?? "").trim().toLowerCase();
  return /^[a-z][a-z0-9-]{1,40}$/.test(p) ? p : null;
}
