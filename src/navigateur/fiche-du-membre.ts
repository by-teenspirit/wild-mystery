// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fiche-du-membre.ts
//  La fiche d'un membre dans le panneau du staff. Pur : ni DOM, ni réseau.
//
//  « Améliore le panneau staff encore, surtout la partie du joueur » —
//  28 décembre 2026. La base rend tout en un appel (`fiche_du_membre`,
//  0191) ; ici on relit sa réponse et on écrit les phrases.
// ════════════════════════════════════════════════════════════════════

import type { Membre } from "./panneau-staff-onglets.ts";
import { dateCourte } from "./panneau-staff.ts";
import { deLArene } from "./vie.ts";

export type PokemonDeLaFiche = {
  readonly especeId: number;
  readonly nom: string;
  readonly surnom: string | null;
  readonly niveau: number;
  readonly chromatique: boolean;
};

export type ObjetDuSac = {
  readonly slug: string;
  readonly nom: string;
  readonly quantite: number;
};

export type GesteNote = {
  readonly le: string;
  readonly par: string;
  readonly quoi: string;
  readonly motif: string | null;
  readonly detail: Readonly<Record<string, unknown>>;
};

export type FicheDuMembre = {
  readonly forumUserId: number;
  readonly groupe: string | null;
  readonly palier: number;
  readonly pokedollars: number;
  /** Le sujet de sa carte dresseur, s'il en a une. */
  readonly carte: number | null;
  readonly joueuse: string | null;
  /** Les autres personnages de la même personne. */
  readonly autres: readonly Membre[];
  readonly badges: number;
  readonly medailles: number;
  readonly medaillesEnTout: number;
  readonly attrapes: number;
  readonly enBoite: number;
  readonly rpEnCours: number;
  readonly equipe: readonly PokemonDeLaFiche[];
  readonly sac: readonly ObjetDuSac[];
  readonly historique: readonly GesteNote[];
};

type Brut = Record<string, unknown>;
const objet = (v: unknown): Brut | null =>
  typeof v === "object" && v !== null && !Array.isArray(v) ? v as Brut : null;
const liste = (v: unknown): Brut[] =>
  Array.isArray(v) ? v.map(objet).filter((x): x is Brut => x !== null) : [];
const texte = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" ? v.trim() : null;
const entier = (v: unknown): number => Number.isFinite(Number(v)) ? Number(v) : 0;

/** La réponse de `fiche_du_membre`, ou nul si elle est illisible. */
export function ficheDepuis(brut: unknown): FicheDuMembre | null {
  const b = objet(brut);
  if (b === null || typeof b.forumUserId !== "number" || typeof b.palier !== "number") {
    return null;
  }
  return {
    forumUserId: b.forumUserId,
    groupe: texte(b.groupe),
    palier: b.palier,
    pokedollars: entier(b.pokedollars),
    carte: entier(b.carte) > 0 ? entier(b.carte) : null,
    joueuse: texte(b.joueuse),
    autres: liste(b.autres).map((a) => ({
      forumUserId: entier(a.forumUserId),
      pseudo: texte(a.pseudo) ?? "",
    })).filter((a) => a.forumUserId > 0 && a.pseudo !== ""),
    badges: entier(b.badges),
    medailles: entier(b.medailles),
    medaillesEnTout: entier(b.medaillesEnTout),
    attrapes: entier(b.attrapes),
    enBoite: entier(b.enBoite),
    rpEnCours: entier(b.rpEnCours),
    equipe: liste(b.equipe).map((k) => ({
      especeId: entier(k.especeId),
      nom: texte(k.nom) ?? `N° ${entier(k.especeId)}`,
      surnom: texte(k.surnom),
      niveau: entier(k.niveau),
      chromatique: k.chromatique === true,
    })),
    sac: liste(b.sac).map((o) => ({
      slug: texte(o.slug) ?? "",
      nom: texte(o.nom) ?? "",
      quantite: entier(o.quantite),
    })).filter((o) => o.nom !== "" && o.quantite > 0),
    historique: liste(b.historique).map((h) => ({
      le: texte(h.le) ?? "",
      par: (texte(h.par) ?? "").replace(/^staff:/, ""),
      quoi: texte(h.quoi) ?? "",
      motif: texte(h.motif),
      detail: objet(h.detail) ?? {},
    })),
  };
}

const GROUPES: Readonly<Record<string, string>> = {
  hardi: "Hardi",
  serieux: "Sérieux",
  malin: "Malin",
  doux: "Doux",
  brave: "Brave",
  jovial: "Jovial",
};

export function groupeEnClair(cle: string | null): string {
  return cle === null ? "Sans groupe" : GROUPES[cle] ?? cle;
}

export const enChiffres = (n: number): string =>
  n.toLocaleString("fr-FR").replace(/\s/g, "\u202f");

/** Les chiffres de la fiche, dans l'ordre où ils se lisent. */
export function chiffresDe(
  f: FicheDuMembre,
): readonly { readonly nom: string; readonly valeur: string }[] {
  return [
    { nom: "Pokédollars", valeur: enChiffres(f.pokedollars) },
    { nom: "Badges", valeur: `${f.badges} / 11` },
    { nom: "Médailles", valeur: `${f.medailles} / ${f.medaillesEnTout}` },
    { nom: "Espèces attrapées", valeur: enChiffres(f.attrapes) },
    { nom: "En boîte", valeur: enChiffres(f.enBoite) },
    { nom: "RP en cours", valeur: enChiffres(f.rpEnCours) },
  ];
}

/** Ce qu'un geste a fait, en une phrase. */
export function phraseDuGeste(g: GesteNote): string {
  const d = g.detail;
  const nom = texte(d.nom) ?? "?";
  switch (g.quoi) {
    case "argent":
      return `${enChiffres(entier(d.pokedollars))} Pokédollars offerts`;
    case "retrait":
      return `${enChiffres(entier(d.pokedollars))} Pokédollars retirés`;
    case "objet":
      return `${entier(d.quantite)} × ${nom}`;
    case "pokemon":
      return `${nom} niveau ${entier(d.niveau)}${
        d.chromatique === true ? ", chromatique" : ""
      }`;
    case "badge":
      return `Badge ${deLArene(texte(d.arene) ?? "?")} accordé`;
    case "badge_retire":
      return `Badge ${deLArene(texte(d.arene) ?? "?")} retiré`;
    case "palier":
      return `Palier ${entier(d.avant)} → ${entier(d.apres)}`;
    case "medaille":
      return `Médaille « ${nom} » décernée`;
    case "medaille_retiree":
      return `Médaille « ${nom} » retirée`;
    default:
      return g.quoi;
  }
}

/** Reprend-il quelque chose ? Un retrait se lit d'un coup d'œil. */
export function estUnRetrait(g: GesteNote): boolean {
  return g.quoi === "retrait" || g.quoi.endsWith("_retire") || g.quoi.endsWith("_retiree");
}

/** « 24/12/2026 · par Ekko · gagnante de Noël ». */
export function sousLeGeste(g: GesteNote): string {
  return [dateCourte(g.le), g.par === "" ? null : `par ${g.par}`, g.motif]
    .filter((x) => x !== null).join(" · ");
}

/** Combien il en a déjà, dit sous le champ de l'objet. */
export function dejaDansLeSac(f: FicheDuMembre | null, nom: string | null): string {
  if (f === null || nom === null) return "";
  const n = f.sac.find((o) => o.nom === nom)?.quantite ?? 0;
  return n === 0 ? "Pas encore dans son sac." : `Déjà ${enChiffres(n)} dans son sac.`;
}

// ── ce que le navigateur retient ────────────────────────────────────

export const VOLETS = ["donner", "progres", "medailles", "evenements", "historique"] as const;
export type Volet = typeof VOLETS[number];

export function voletDepuis(garde: string | null): Volet {
  return VOLETS.find((v) => v === garde) ?? "donner";
}

/** Les derniers membres ouverts, le plus récent d'abord. */
export const RECENTS = 6;
export function avecLeRecent(
  liste: readonly Membre[],
  m: { readonly forumUserId: number; readonly pseudo: string },
): Membre[] {
  return [
    { forumUserId: m.forumUserId, pseudo: m.pseudo },
    ...liste.filter((x) => x.forumUserId !== m.forumUserId),
  ].slice(0, RECENTS);
}

export function recentsDepuis(garde: string | null): Membre[] {
  try {
    return liste(JSON.parse(garde ?? "[]")).flatMap((m) =>
      typeof m.forumUserId === "number" && typeof m.pseudo === "string"
        ? [{ forumUserId: m.forumUserId, pseudo: m.pseudo }]
        : []
    ).slice(0, RECENTS);
  } catch {
    return [];
  }
}

/** Les derniers motifs, reproposés : un lot d'événement part à six
 *  personnes avec la même phrase. */
export function avecLeMotif(liste: readonly string[], motif: string): string[] {
  const m = motif.trim();
  return m === "" ? [...liste] : [m, ...liste.filter((x) => x !== m)].slice(0, 8);
}

export function motifsDepuis(garde: string | null): string[] {
  try {
    const lu: unknown = JSON.parse(garde ?? "[]");
    return Array.isArray(lu)
      ? lu.filter((x): x is string => typeof x === "string" && x !== "").slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

/** Les six groupes, dans l'ordre du forum, pour un menu. */
export const GROUPES_DANS_L_ORDRE: readonly { readonly cle: string; readonly nom: string }[] =
  Object.entries(GROUPES).map(([cle, nom]) => ({ cle, nom }));

/** Ce que dit `staff_changer_de_groupe` (0202), en une phrase pour le
 *  staff. LE GROUPE FORUMACTIF NE SUIT PAS : la base ne peut pas le
 *  changer, donc la phrase le rappelle chaque fois que quelque chose a
 *  bougé. `null` : la réponse ne se lit pas. */
export function changementDeGroupeEnClair(brut: unknown): string | null {
  const o = objet(brut);
  if (o === null) return null;
  const pseudo = texte(o.pseudo) ?? "";
  const avant = texte(o.avant) ?? "";
  const apres = texte(o.apres) ?? "";
  if (pseudo === "" || apres === "" || typeof o.change !== "boolean") return null;
  if (!o.change) return `${pseudo} est déjà ${groupeEnClair(apres)}. Rien n'a changé.`;
  return `${pseudo} passe de ${groupeEnClair(avant)} à ${
    groupeEnClair(apres)
  } : le répertoire, ` +
    `les bottins, ses avantages et ses objectifs suivent. Pense à changer aussi son groupe ` +
    `sur Forumactif, et son rang si tu en donnes un.`;
}
