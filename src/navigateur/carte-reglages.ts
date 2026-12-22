// ════════════════════════════════════════════════════════════════════
//  src/navigateur/carte-reglages.ts
//
//  Ce que le joueur règle sur la carte, et ce que la carte en déduit.
//  Pas une ligne de DOM : le module dessine, ce fichier décide.
//
//  Demandé le 18 décembre : des filtres pour les villes et les paliers,
//  l'activité de chaque territoire comptée en sujets, les nouveaux
//  messages, le dernier posteur, les zones de son palier — et que la
//  carte se souvienne de ce qu'on a choisi.
// ════════════════════════════════════════════════════════════════════

import { cleDeFamille, type Comptage, type Lieu } from "./carte.ts";

export const FILTRES = ["tout", "ville", "palier1", "palier2", "palier3", "ligue"] as const;
export type Filtre = typeof FILTRES[number];

export const VUES_DE_COLONNE = ["lieux", "activite"] as const;
export type VueDeColonne = typeof VUES_DE_COLONNE[number];

export const TRIS = ["famille", "actifs"] as const;
export type Tri = typeof TRIS[number];

/** Les interrupteurs de la carte, dans l'ordre de la barre. */
export const OPTIONS = ["noms", "nouveaux", "activite", "qui", "monPalier"] as const;
export type Option = typeof OPTIONS[number];

export type ReglagesDeCarte = {
  readonly filtre: Filtre;
  readonly noms: boolean;
  readonly nouveaux: boolean;
  readonly activite: boolean;
  readonly qui: boolean;
  readonly monPalier: boolean;
  readonly vue: VueDeColonne;
  readonly tri: Tri;
};

/** « De base, on affiche seulement les nouveaux messages et les noms. » */
export const REGLAGES_PAR_DEFAUT: ReglagesDeCarte = {
  filtre: "tout",
  noms: true,
  nouveaux: true,
  activite: false,
  qui: false,
  monPalier: false,
  vue: "lieux",
  tri: "famille",
};

const parmi = <T extends string>(liste: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (liste as readonly string[]).includes(v);

/** Relit des réglages enregistrés.
 *
 *  CHAQUE CHAMP EST VALIDÉ SÉPARÉMENT : un filtre inconnu laissé par une
 *  ancienne version coûte le filtre, pas les sept autres réglages. Ce
 *  qui ne se lit pas du tout rend les défauts. */
export function reglagesDepuis(brut: string | null): ReglagesDeCarte {
  if (brut === null) return REGLAGES_PAR_DEFAUT;
  let lu: unknown;
  try {
    lu = JSON.parse(brut);
  } catch {
    return REGLAGES_PAR_DEFAUT;
  }
  if (typeof lu !== "object" || lu === null || Array.isArray(lu)) return REGLAGES_PAR_DEFAUT;
  const o = lu as Record<string, unknown>;
  const oui = (cle: Option): boolean =>
    typeof o[cle] === "boolean" ? o[cle] as boolean : REGLAGES_PAR_DEFAUT[cle];
  return {
    filtre: parmi(FILTRES, o.filtre) ? o.filtre : REGLAGES_PAR_DEFAUT.filtre,
    noms: oui("noms"),
    nouveaux: oui("nouveaux"),
    activite: oui("activite"),
    qui: oui("qui"),
    monPalier: oui("monPalier"),
    vue: parmi(VUES_DE_COLONNE, o.vue) ? o.vue : REGLAGES_PAR_DEFAUT.vue,
    tri: parmi(TRIS, o.tri) ? o.tri : REGLAGES_PAR_DEFAUT.tri,
  };
}

export function texteDesReglages(r: ReglagesDeCarte): string {
  return JSON.stringify(r);
}

// ── les filtres ─────────────────────────────────────────────────────

/** Le lieu passe-t-il le filtre ? */
export function garde(lieu: Lieu, filtre: Filtre): boolean {
  return filtre === "tout" || cleDeFamille(lieu) === filtre;
}

/** Le mot du bouton. « Villes » au pluriel : c'est une famille, pas un lieu. */
export function motDuFiltre(filtre: Filtre): string {
  switch (filtre) {
    case "tout":
      return "Tout";
    case "ville":
      return "Villes";
    case "palier1":
      return "Palier 1";
    case "palier2":
      return "Palier 2";
    case "palier3":
      return "Palier 3";
    case "ligue":
      return "Ligue";
  }
}

/** Combien de lieux chaque filtre garde. Un filtre qui ne garde rien
 *  n'est pas montré : un bouton qui vide la carte n'aide personne. */
export function compteParFiltre(lieux: readonly Lieu[]): ReadonlyMap<Filtre, number> {
  const sortie = new Map<Filtre, number>();
  for (const f of FILTRES) {
    const n = lieux.filter((l) => garde(l, f)).length;
    if (n > 0) sortie.set(f, n);
  }
  return sortie;
}

// ── l'activité ──────────────────────────────────────────────────────

/** Le lieu le plus actif, en sujets. « L'activité se compte vraiment au
 *  nombre de sujets. » Zéro quand rien n'est encore relevé. */
export function sujetsMax(comptages: Iterable<Comptage>): number {
  let max = 0;
  for (const c of comptages) if (c.sujets !== null && c.sujets > max) max = c.sujets;
  return max;
}

/** La teinte d'un lieu, de 0 (rien) à 4 (le plus actif).
 *
 *  L'ÉCHELLE SE CALE SUR LE LIEU LE PLUS ACTIF, en quarts. « Ça va venir
 *  petit à petit, on en aura beaucoup après » : des seuils écrits en dur
 *  seraient tous dépassés dans un an, et tout serait de la même teinte. */
export function chaleur(sujets: number | null | undefined, max: number): 0 | 1 | 2 | 3 | 4 {
  if (sujets === null || sujets === undefined || sujets <= 0 || max <= 0) return 0;
  const r = sujets / max;
  if (r <= 0.25) return 1;
  if (r <= 0.5) return 2;
  if (r <= 0.75) return 3;
  return 4;
}

/** Les lieux, du plus actif au moins actif. Les lieux sans sujet ne sont
 *  pas rendus : le graphique dit combien ils sont, en une ligne. Le tri
 *  est stable, donc à égalité l'ordre de la liste est gardé. */
export function parActivite(
  lieux: readonly Lieu[],
  comptages: ReadonlyMap<number, Comptage>,
): readonly Lieu[] {
  const n = (l: Lieu): number => comptages.get(l.forumId)?.sujets ?? 0;
  return lieux.filter((l) => n(l) > 0).sort((a, b) => n(b) - n(a));
}

// ── ce que le relevé dit d'autre ────────────────────────────────────

/** Forumactif dit « nouveaux messages » par l'icône de la ligne : son
 *  texte de remplacement et son adresse. « No-new » ou « no-new.png »,
 *  c'est lu ; un « new » seul, c'est neuf. Rien de reconnu : lu. */
export function estNonLu(alt: string, adresse: string): boolean {
  const tout = `${alt} ${adresse}`;
  if (/no[\s_-]*new/i.test(tout)) return false;
  return /\bnew\b|nouveaux?\b/i.test(tout);
}

/** Le dernier message est-il d'aujourd'hui ou d'hier ? C'est ce que
 *  Forumactif écrit en clair à la place de la date. */
export function estRecent(quand: string | undefined): boolean {
  return quand !== undefined && /aujourd['’]hui|\bhier\b/i.test(quand);
}

/** Les initiales d'un personnage, pour un avatar qui ne charge pas.
 *  « Maître du Jeu » → « MJ » : les petits mots ne comptent pas. */
export function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/).filter((m) => /^\p{Lu}/u.test(m));
  const lettres = (mots.length > 0 ? mots : nom.trim().split(/\s+/)).map((m) =>
    Array.from(m)[0] ?? ""
  );
  return lettres.join("").slice(0, 2).toUpperCase();
}

/** Le joueur peut-il y aller ? Une ville est ouverte à tous ; une zone et
 *  la Ligue demandent leur palier. */
export function estAccessible(lieu: Lieu, palierDuJoueur: number): boolean {
  if (lieu.type === "ville") return true;
  return (lieu.palier ?? 1) <= palierDuJoueur;
}
