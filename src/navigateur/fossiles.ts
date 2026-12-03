// ════════════════════════════════════════════════════════════════════
//  src/navigateur/fossiles.ts
//
//  LA PLANCHE DES FOSSILES, ET CE QU'ON PEUT EN FAIRE.
//
//  « Il faut afficher tous les fossiles & les morceaux de fossiles et
//  vérifier le sac de la personne. Si elle a l'un des fossiles, ça
//  l'affiche en couleur avec un petit x1 ou x2 ou x3 (en fonction du
//  nombre qu'elle a), si elle ne l'a pas, x0 en gris/noir et blanc. On
//  peut cliquer sur le fossile en question et le bouton "Ramener ce
//  fossile à la vie". » — 3 décembre 2026.
//
//  ── UNE CARTE PAR FOSSILE, SES MORCEAUX DEDANS ──────────────────────
//
//  Les onze fossiles et les onze morceaux sont DEUX FACES DU MÊME
//  OBJET : trois morceaux de Vieil Ambre font un Vieil Ambre, et le
//  sujet t99 le dit depuis toujours — « il vous faudra obligatoirement
//  avoir trois morceaux de fossiles ». Les ranger en vingt-deux cases
//  séparées obligerait à chercher le morceau à l'autre bout de la
//  planche pour savoir si on peut réveiller celui qu'on regarde.
//
//  ── CE MODULE NE DÉCIDE RIEN ────────────────────────────────────────
//
//  Il dit ce qu'on AFFICHE, et ce que le formulaire écrit. C'est
//  `rendre_fossile` qui relit le sac avant de consommer quoi que ce
//  soit (0013, et son refus « FOSSILE_ABSENT » qui survit). Un joueur
//  qui taperait le formulaire à la main n'y gagnerait rien.
// ════════════════════════════════════════════════════════════════════

/** Un fossile, tel que `data/fossiles.json` le porte. */
export interface Fossile {
  readonly clef: string;
  /** L'objet « fossile entier ». */
  readonly id: number;
  /** Le nom anglais de l'image — `root-fossil`, `old-amber`… */
  readonly slug: string;
  readonly objet: string;
  /** L'objet « morceau de … ». */
  readonly morceauId: number;
  readonly especeId: number;
  readonly espece: string;
}

export interface LesFossiles {
  /** Combien de morceaux font un fossile entier. Trois, et c'est écrit
   *  une seule fois — ici, dans la base et dans le sujet. */
  readonly morceauxParFossile: number;
  readonly fossiles: readonly Fossile[];
}

/** Lit `data/fossiles.json`. Une forme inattendue rend une planche
 *  vide : la page dit alors qu'elle n'a pas pu lire la liste, elle ne
 *  plante pas. */
export function lireLesFossiles(brut: unknown): LesFossiles {
  const vide: LesFossiles = { morceauxParFossile: 3, fossiles: [] };
  if (typeof brut !== "object" || brut === null) return vide;
  const o = brut as Record<string, unknown>;
  if (!Array.isArray(o.fossiles)) return vide;
  const mot = (x: unknown): string => (typeof x === "string" ? x.trim() : "");
  const nombre = (x: unknown): number => (typeof x === "number" && Number.isInteger(x) ? x : 0);
  const fossiles: Fossile[] = [];
  for (const f of o.fossiles) {
    if (typeof f !== "object" || f === null) continue;
    const r = f as Record<string, unknown>;
    const id = nombre(r.id);
    const morceauId = nombre(r.morceauId);
    const objet = mot(r.objet);
    if (id <= 0 || morceauId <= 0 || objet === "") continue;
    fossiles.push({
      clef: mot(r.clef),
      id,
      slug: mot(r.slug),
      objet,
      morceauId,
      especeId: nombre(r.especeId),
      espece: mot(r.espece),
    });
  }
  const parFossile = nombre(o.morceauxParFossile);
  return {
    morceauxParFossile: parFossile > 0 ? parFossile : 3,
    fossiles,
  };
}

/** Une ligne du sac, telle que `mon_sujet` la rend. */
export interface LigneDeSac {
  readonly objetId: number;
  readonly quantite: number;
}

/** Une case de la planche. */
export interface CaseDeFossile {
  readonly fossile: Fossile;
  /** Combien de fossiles ENTIERS on en a. */
  readonly entiers: number;
  /** Combien de MORCEAUX on en a. */
  readonly morceaux: number;
  /** Combien il en faudrait, s'il n'y a pas d'entier. */
  readonly requis: number;
  /** Avec quoi on peut le réveiller tout de suite, ou `null`.
   *
   *  L'ENTIER PASSE AVANT LES MORCEAUX : le sujet dit « si vous
   *  possédez un [fossile entier], il ne vous faudra qu'un seul
   *  morceau » — un entier en main se consomme avant d'en casser
   *  trois. */
  readonly avecQuoi: "entier" | "morceaux" | null;
}

/** La planche entière : les onze fossiles, qu'on les ait ou non.
 *
 *  TOUS, ET PAS SEULEMENT LES SIENS. « afficher tous les fossiles & les
 *  morceaux de fossiles » : la planche sert d'abord à savoir ce qui
 *  EXISTE et ce qu'on cherche. Une planche réduite à son sac ne
 *  répondrait qu'à la moitié de la question.
 *
 *  L'ORDRE EST CELUI DU FICHIER, qui suit les générations. C'est
 *  l'ordre dans lequel les fossiles ont toujours été listés. */
export function plancheDesFossiles(
  lus: LesFossiles,
  sac: readonly LigneDeSac[],
): CaseDeFossile[] {
  const combien = new Map<number, number>();
  for (const l of sac) {
    if (!Number.isInteger(l.objetId) || l.quantite <= 0) continue;
    combien.set(l.objetId, (combien.get(l.objetId) ?? 0) + l.quantite);
  }
  return lus.fossiles.map((fossile) => {
    const entiers = combien.get(fossile.id) ?? 0;
    const morceaux = combien.get(fossile.morceauId) ?? 0;
    const avecQuoi = entiers > 0
      ? "entier" as const
      : morceaux >= lus.morceauxParFossile
      ? "morceaux" as const
      : null;
    return { fossile, entiers, morceaux, requis: lus.morceauxParFossile, avecQuoi };
  });
}

/** Le compte à afficher sur une case : « ×2 », et rien d'autre.
 *
 *  L'ENTIER L'EMPORTE QUAND ON EN A UN : montrer « ×0 » à côté d'un
 *  fossile entier qu'on possède serait faux. */
export function compteDeLaCase(c: CaseDeFossile): string {
  return `×${c.entiers > 0 ? c.entiers : c.morceaux}`;
}

/** Ce qu'une case montre : un fossile entier, des morceaux, ou rien. */
export function cequOnADeLaCase(c: CaseDeFossile): "entier" | "morceaux" | "rien" {
  if (c.entiers > 0) return "entier";
  if (c.morceaux > 0) return "morceaux";
  return "rien";
}

/** Le sujet où l'on réveille un fossile. */
export const SUJET_FOSSILES = 99;

const MARQUE = "#wm-fossile=";

/** L'adresse de la réponse, avec de quoi réécrire le formulaire.
 *
 *  LE FRAGMENT, ET PAS AUTRE CHOSE — même raison que le signalement :
 *  il part avec la navigation, ne quitte jamais le navigateur, n'est
 *  pas envoyé au serveur, et se lit sans rien stocker.
 *
 *  ON N'EMPORTE QUE LA CLEF DU FOSSILE ET CE QU'ON UTILISE. Le texte
 *  se reconstruit à l'arrivée depuis `data/fossiles.json`, qui est la
 *  source : emporter la phrase ferait du fragment un endroit d'où
 *  écrire ce qu'on veut dans un message signé par quelqu'un d'autre. */
export function adresseDuFormulaire(clef: string, avecQuoi: "entier" | "morceaux"): string {
  return `/post?t=${SUJET_FOSSILES}&mode=reply${MARQUE}` +
    encodeURIComponent(JSON.stringify({ f: clef, q: avecQuoi }));
}

/** Ce que le fragment transportait, ou `null`.
 *
 *  TOUT EST VÉRIFIÉ, parce que le fragment vient de la barre
 *  d'adresse : n'importe qui peut en fabriquer un et l'envoyer à
 *  quelqu'un d'autre. Une clef inconnue ne donne rien. */
export function lireLeFragment(
  hash: string,
  lus: LesFossiles,
): { readonly fossile: Fossile; readonly avecQuoi: "entier" | "morceaux" } | null {
  if (!hash.startsWith(MARQUE)) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(decodeURIComponent(hash.slice(MARQUE.length)));
  } catch {
    return null;
  }
  if (typeof brut !== "object" || brut === null) return null;
  const o = brut as Record<string, unknown>;
  const avecQuoi = o.q === "entier" || o.q === "morceaux" ? o.q : null;
  const fossile = lus.fossiles.find((f) => f.clef === o.f) ?? null;
  if (avecQuoi === null || fossile === null) return null;
  return { fossile, avecQuoi };
}

/** Le formulaire du sujet, rempli.
 *
 *  LES TROIS LIGNES SONT CELLES DE t99, mot pour mot — « Lien vers la
 *  carte dresseur », « Scientifique aidant à la démarche », « Nombre
 *  de morceaux de fossile ». On n'invente pas un formulaire à côté
 *  d'un formulaire qui existe : le staff le lit depuis des mois.
 *
 *  LA QUATRIÈME EST NOUVELLE, et c'est tout ce que ce bouton apporte :
 *  elle dit CE QU'ON SORT DU SAC. « ça remplit un formulaire en disant
 *  ce qu'on utilise de notre sac : par exemple le fossile Ambre. »
 *  Sans elle, le staff devait deviner lequel des onze. */
export function messageDuFormulaire(
  fossile: Fossile,
  avecQuoi: "entier" | "morceaux",
  morceauxParFossile: number,
): string {
  const quoi = avecQuoi === "entier"
    ? `1 ${fossile.objet}`
    : `${morceauxParFossile} Morceau${morceauxParFossile > 1 ? "x" : ""} de ${fossile.objet}`;
  return [
    "Lien vers la carte dresseur : réponse ici.",
    'Scientifique aidant à la démarche : @"Pseudo du joueur"',
    `Nombre de morceaux de fossile : ${
      avecQuoi === "entier" ? "0 (fossile entier)" : morceauxParFossile
    }`,
    `Ce que je sors de mon sac : ${quoi}`,
  ].join("\n");
}
