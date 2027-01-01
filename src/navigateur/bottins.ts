// ════════════════════════════════════════════════════════════════════
//  src/navigateur/bottins.ts — ce que disent les bottins
//
//  « On a besoin des bottins de noms, prénoms, métiers, faceclaims et
//  lieu d'habitation, et des multicomptes aussi. » « Un onglet pour une
//  recherche complète serait cool, plus une recherche par onglet. » —
//  23 décembre 2026.
//
//  AUCUN DOM ICI. `module-bottins.ts` dessine, ce fichier décide.
//
//  ── UNE SEULE SOURCE PAR CHOSE ──────────────────────────────────────
//
//  Les personnages viennent de `repertoire()`, les visages retenus de
//  `visages_retenus()` (0139), les lieux de `data/lieux.json`, les types
//  de logement de `data/logements.json`, et les réservations faites à la
//  main sur Pub RPG Design de `data/reservations-avatars.json` — le
//  fichier d'où sort déjà le message PRD.
//
//  LE PREMIER MOT EST LE PRÉNOM, LE RESTE LE NOM. C'est faux pour qui en
//  porte deux, et ça se corrige à la lecture : une règle plus savante se
//  tromperait autrement, sans qu'on sache comment.
// ════════════════════════════════════════════════════════════════════

import { adresseDe, type PersonnageDuRepertoire, sansAccent } from "./repertoire.ts";
import { lignesDesRoles, type Role } from "./roles.ts";

const mot = (x: unknown): string => (typeof x === "string" ? x.trim() : "");

function objets(brut: unknown): Record<string, unknown>[] {
  return Array.isArray(brut)
    ? brut.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null)
    : [];
}

function champ(brut: unknown, clef: string): unknown {
  return typeof brut === "object" && brut !== null
    ? (brut as Record<string, unknown>)[clef]
    : undefined;
}

// ── ce que les fichiers et la base rendent ──────────────────────────

export type LieuConnu = {
  readonly nom: string;
  readonly genre: string;
  /** Les métiers POSSIBLES du lieu, quand le fichier les dit — les
   *  écuries du Grand Prix, depuis le 28 décembre. Absent ou vide
   *  ailleurs. */
  readonly metiers?: readonly string[];
};
export type VilleConnue = {
  readonly nom: string;
  readonly lieux: readonly LieuConnu[];
};

/** Lit `data/lieux.json`. Une forme inattendue rend une liste vide. */
export function villesDepuis(brut: unknown): VilleConnue[] {
  return objets(champ(brut, "villes")).flatMap((v) => {
    const nom = mot(v.nom);
    if (nom === "") return [];
    const lieux = objets(v.lieux)
      .map((l) => ({
        nom: mot(l.nom),
        genre: mot(l.genre),
        metiers: Array.isArray(l.metiers)
          ? l.metiers.map(mot).filter((m: string) => m !== "")
          : [],
      }))
      .filter((l) => l.nom !== "");
    return [{ nom, lieux }];
  });
}

/** Les arènes et les colosseums, ville par ville (1er janvier 2027) : pour
 *  le seul bottin des métiers, parce qu'on n'y habite pas. */
export function arenesDepuis(brut: unknown): VilleConnue[] {
  return villesDepuis({ villes: champ(brut, "arenes") });
}

export type TypeDeLogement = {
  readonly nom: string;
  readonly pluriel: string;
  /** Dans un immeuble ou un hôtel : deux numéros, celui du bâtiment et
   *  celui de la porte. « un numéro pour le building (genre 1007), et
   *  ensuite appartement #7 » — 28 décembre 2026. */
  readonly immeuble?: true;
  /** Le mot de la porte, « Appartement » ou « Chambre ». */
  readonly porte?: string;
  /** Permis dans toutes les villes habitables. */
  readonly partout?: true;
};

/** Ce qu'une ville permet, écrit par le staff le 28 décembre 2026. */
export type VilleDeLogement = {
  readonly nom: string;
  /** De 1 à 4 £, 0 quand on ne le dit pas. */
  readonly richesse: number;
  readonly types: readonly string[];
  readonly description: string;
  readonly habitable: boolean;
};

export type Logements = {
  readonly types: readonly TypeDeLogement[];
  /** Le sujet où demander un type qui manque, ou `""`. */
  readonly demandes: string;
  readonly villes?: readonly VilleDeLogement[];
};

export const SANS_LOGEMENTS: Logements = { types: [], demandes: "" };

/** Lit `data/logements.json`. */
export function logementsDepuis(brut: unknown): Logements {
  const types = objets(champ(brut, "types")).flatMap((t): TypeDeLogement[] => {
    const nom = mot(t.nom);
    if (nom === "") return [];
    const porte = mot(t.porte);
    return [{
      nom,
      pluriel: mot(t.pluriel) || nom,
      ...(t.immeuble === true
        ? { immeuble: true as const, porte: porte || "Appartement" }
        : {}),
      ...(t.partout === true ? { partout: true as const } : {}),
    }];
  });
  const demandes = mot(champ(brut, "demandes"));
  const villes = objets(champ(brut, "villes")).flatMap((v): VilleDeLogement[] => {
    const nom = mot(v.nom);
    if (nom === "") return [];
    const r = Number(v.richesse);
    return [{
      nom,
      richesse: Number.isInteger(r) && r >= 1 && r <= 4 ? r : 0,
      types: Array.isArray(v.types) ? v.types.map(mot).filter((x: string) => x !== "") : [],
      description: mot(v.description),
      habitable: v.habitable !== false,
    }];
  });
  //  UNE ADRESSE DU FORUM, ET RIEN D'AUTRE : elle devient un `href`.
  const sortie = { types, demandes: /^\/t\d+(?:p\d+)?-/.test(demandes) ? demandes : "" };
  return villes.length === 0 ? sortie : { ...sortie, villes };
}

/** Les villes où l'on peut habiter : celles de `data/lieux.json` et
 *  celles que `data/logements.json` décrit, sans les inhabitables. */
export function villesHabitables(
  connues: readonly VilleConnue[],
  l: Logements,
): readonly string[] {
  const noms = new Map<string, string>();
  for (const v of connues) noms.set(cleDuNom(v.nom), v.nom);
  for (const v of l.villes ?? []) noms.set(cleDuNom(v.nom), v.nom);
  for (const v of l.villes ?? []) if (!v.habitable) noms.delete(cleDuNom(v.nom));
  return [...noms.values()];
}

/** Ce que permet cette ville. Une ville que le fichier ne décrit pas
 *  permet tout : sans règle écrite, on ne refuse rien. */
export function typesDeLaVille(l: Logements, ville: string): readonly TypeDeLogement[] {
  const v = (l.villes ?? []).find((x) => cleDuNom(x.nom) === cleDuNom(ville));
  if (v === undefined) return l.types;
  if (!v.habitable) return [];
  const permis = new Set(v.types.map(cleDuNom));
  return l.types.filter((t) => t.partout === true || permis.has(cleDuNom(t.nom)));
}

/** Le type, s'il est dans un immeuble ; `null` sinon. */
export function immeubleDe(l: Logements, type: string): TypeDeLogement | null {
  const t = l.types.find((x) => cleDuNom(x.nom) === cleDuNom(type));
  return t?.immeuble === true ? t : null;
}

/** La ville décrite, ou `null`. */
export function villeDeLogement(l: Logements, ville: string): VilleDeLogement | null {
  return (l.villes ?? []).find((x) => cleDuNom(x.nom) === cleDuNom(ville)) ?? null;
}

export type VisageRetenu = {
  readonly faceclaim: string;
  readonly personnage: string;
  /** Une date ISO, ou `""` quand la fiche est validée. */
  readonly jusquAu: string;
};

/** Lit la réponse de `visages_retenus()`. */
export function retenusDepuis(brut: unknown): VisageRetenu[] {
  return objets(brut).flatMap((r) => {
    const faceclaim = mot(r.faceclaim);
    return faceclaim === ""
      ? []
      : [{ faceclaim, personnage: mot(r.personnage), jusquAu: mot(r.jusquAu) }];
  });
}

export type Reservation = { readonly faceclaim: string; readonly pseudo: string };

/** Lit `data/reservations-avatars.json`. */
export function reservationsDepuis(brut: unknown): Reservation[] {
  return objets(champ(brut, "reservations")).flatMap((r) => {
    const faceclaim = mot(r.faceclaim);
    return faceclaim === "" ? [] : [{ faceclaim, pseudo: mot(r.pseudo) }];
  });
}

/** Lit `visages_reserves()` (0201) : les visages que le staff a
 *  réservés depuis son coin, pour un membre ou pour un pseudo. */
export function reservesDepuis(brut: unknown): Reservation[] {
  if (!Array.isArray(brut)) return [];
  return objets(brut).flatMap((r) => {
    const faceclaim = mot(r.faceclaim);
    return faceclaim === "" ? [] : [{ faceclaim, pseudo: mot(r.pour) }];
  });
}

/** Un prénom ou un nom de famille que le staff garde (0204). */
export type NomReserve = {
  readonly sorte: "prenom" | "famille";
  readonly nom: string;
  readonly pour: string;
  readonly jusquAu: string;
};

/** Lit `noms_reserves()` (0204). */
export function nomsReservesDepuis(brut: unknown): NomReserve[] {
  if (!Array.isArray(brut)) return [];
  return objets(brut).flatMap((r): NomReserve[] => {
    const nom = mot(r.nom);
    const sorte = mot(r.sorte);
    return nom === "" || (sorte !== "prenom" && sorte !== "famille")
      ? []
      : [{ sorte, nom, pour: mot(r.pour), jusquAu: mot(r.jusquAu) }];
  });
}

/** Un nom réservé, tel que le staff le voit (`noms_reserves_du_staff`, 0204). */
export type NomGarde = NomReserve & { readonly id: number; readonly motif: string };

export function nomsGardesDepuis(brut: unknown): NomGarde[] {
  if (!Array.isArray(brut)) return [];
  return brut.flatMap((r): NomGarde[] => {
    const id = Number((r as Record<string, unknown> | null)?.id) || 0;
    const [n] = nomsReservesDepuis([r]);
    return id === 0 || n === undefined
      ? []
      : [{ ...n, id, motif: mot((r as Record<string, unknown>).motif) }];
  });
}

/** Tout ce que les bottins savent. */
export type Savoir = {
  readonly personnages: readonly PersonnageDuRepertoire[];
  readonly retenus: readonly VisageRetenu[];
  readonly reservations: readonly Reservation[];
  readonly villes: readonly VilleConnue[];
  /** Les arènes, pour le bottin des métiers. */
  readonly arenes?: readonly VilleConnue[];
  readonly logements: Logements;
  /** Les prénoms et noms gardés par le staff (0204). */
  readonly nomsReserves?: readonly NomReserve[];
  /** Le bottin des rôles (0201). Absent : l'onglet dit qu'il n'y a rien. */
  readonly roles?: readonly Role[];
};

// ── chercher ────────────────────────────────────────────────────────

/** Deux façons d'écrire le même nom ont la même clé. JUMELLE de
 *  `cle_de_visage()` dans la 0139 : c'est la base qui tranche, celle-ci
 *  ne fait que prévenir avant l'envoi. */
export function cleDuNom(nom: string): string {
  return sansAccent(nom).replace(/[^a-z0-9]+/g, " ").trim();
}

// ── un visage écrit proprement ─────────────────────────────────────
//
//  « Parfois, ils oublient les majuscules ou mettent un point à la fin »
//  — 29 décembre. Le bottin montre donc chaque visage harmonisé, sans
//  toucher à ce que le joueur a écrit sur son profil.
//
//  · les espaces en trop et la ponctuation en bout (« . », « , », « ; »…)
//    s'en vont ;
//  · UN MOT TOUT EN MINUSCULES OU TOUT EN MAJUSCULES prend une capitale,
//    y compris après un trait d'union ou une apostrophe (« jean-luc » →
//    « Jean-Luc », « o'brien » → « O'Brien ») ;
//  · UN MOT DÉJÀ MÊLÉ reste tel quel : « DiCaprio », « McAvoy » sont
//    justes, et une règle ne saurait pas les refaire ;
//  · LES PARTICULES restent en minuscules au milieu d'un nom (« Ana de
//    Armas », « Dick van Dyke »), jamais en tête.

const PARTICULES = new Set([
  "de",
  "du",
  "des",
  "d",
  "la",
  "le",
  "van",
  "von",
  "der",
  "den",
  "da",
  "di",
  "del",
  "della",
  "dos",
  "das",
  "y",
  "e",
]);

const capitale = (m: string) => m === "" ? m : m[0].toLocaleUpperCase("fr") + m.slice(1);

function motEnClair(mot: string, enTete: boolean): string {
  const bas = mot.toLocaleLowerCase("fr");
  const toutBas = mot === bas;
  const toutHaut = mot === mot.toLocaleUpperCase("fr") && /\p{L}/u.test(mot);
  if (!toutBas && !toutHaut) return mot;
  if (!enTete && PARTICULES.has(bas)) return bas;
  return bas.split(/([-'’])/).map((morceau) =>
    /^[-'’]$/.test(morceau) ? morceau : capitale(morceau)
  ).join("");
}

export function visageEnClair(brut: string): string {
  const net = brut.replace(/\s+/g, " ").trim().replace(/[\s.,;:!?…·\-–—]+$/u, "").replace(
    /^[\s.,;:!?…·\-–—]+/u,
    "",
  );
  return net.split(" ").map((m, i) => motEnClair(m, i === 0)).join(" ");
}

/** Tous les mots cherchés sont-ils dans l'un de ces textes ? */
export function repond(recherche: string, ...textes: readonly string[]): boolean {
  const dans = cleDuNom(textes.join(" "));
  return cleDuNom(recherche).split(" ").every((m) => dans.includes(m));
}

function parOrdre(a: string, b: string): number {
  return sansAccent(a).localeCompare(sansAccent(b), "fr");
}

/** Ce qui se lit sur une ligne : ce qui est pris, et par qui. */
export type Ligne = {
  readonly quoi: string;
  readonly qui: string;
  /** Le numéro du compte, pour que le nom y mène. 0 : pas de lien. */
  readonly compte: number;
  /** Sa pastille, quand la ligne en a une. */
  readonly etat?: EtatDeVisage;
};

/** Range sous leur première lettre, comme un vrai bottin. */
export function parLettre<L extends { readonly quoi: string }>(
  lignes: readonly L[],
): readonly { readonly lettre: string; readonly lignes: readonly L[] }[] {
  const groupes = new Map<string, L[]>();
  for (const l of lignes) {
    const premiere = (cleDuNom(l.quoi)[0] ?? "").toUpperCase();
    const lettre = /[A-Z]/.test(premiere) ? premiere : "#";
    groupes.set(lettre, [...(groupes.get(lettre) ?? []), l]);
  }
  return [...groupes].map(([lettre, siennes]) => ({ lettre, lignes: siennes }))
    .sort((a, b) => a.lettre.localeCompare(b.lettre));
}

// ── les noms ────────────────────────────────────────────────────────

const prenomDe = (nom: string): string => nom.split(/\s+/)[0];
const familleDe = (nom: string): string => nom.split(/\s+/).slice(1).join(" ");

/** Les noms gardés par le staff, avec leur pastille « Réservé ».
 *
 *  UNE LIGNE À PART, même si le nom est déjà porté : une famille qui
 *  existe peut avoir une place gardée pour quelqu'un qui arrive. */
function gardes(sorte: NomReserve["sorte"], r: readonly NomReserve[]): readonly Ligne[] {
  return r.filter((x) => x.sorte === sorte).map((x) => ({
    quoi: visageEnClair(x.nom),
    qui: [`gardé pour ${x.pour}`, jourEnClair(x.jusquAu)].filter((m) => m !== "").join(
      " · jusqu'au ",
    ),
    compte: 0,
    etat: "reserve",
  }));
}

export function bottinDesPrenoms(
  gens: readonly PersonnageDuRepertoire[],
  reserves: readonly NomReserve[] = [],
): readonly Ligne[] {
  return [
    ...gens.map((p) => ({ quoi: prenomDe(p.nom), qui: p.nom, compte: p.forumUserId })),
    ...gardes("prenom", reserves),
  ].sort((a, b) => parOrdre(a.quoi, b.quoi));
}

/** UNE LIGNE PAR FAMILLE, et ses membres en face : c'est la question
 *  qu'on se pose — « les Dalziel, ils sont combien ? ». Un personnage
 *  d'un seul mot n'a pas de nom de famille, on ne lui en invente pas. */
export function bottinDesNoms(
  gens: readonly PersonnageDuRepertoire[],
  reserves: readonly NomReserve[] = [],
): readonly Ligne[] {
  const familles = new Map<string, PersonnageDuRepertoire[]>();
  for (const p of gens) {
    const nom = familleDe(p.nom);
    if (nom === "") continue;
    const cle = cleDuNom(nom);
    familles.set(cle, [...(familles.get(cle) ?? []), p]);
  }
  return [
    ...[...familles.values()].map((siens) => ({
      quoi: familleDe(siens[0].nom),
      qui: siens.map((p) => prenomDe(p.nom)).sort(parOrdre).join(", "),
      compte: siens.length === 1 ? siens[0].forumUserId : 0,
    })),
    ...gardes("famille", reserves),
  ].sort((a, b) => parOrdre(a.quoi, b.quoi));
}

// ── les visages ─────────────────────────────────────────────────────

export const ETATS = ["joue", "en-cours", "reserve"] as const;
export type EtatDeVisage = typeof ETATS[number];

const MOT_DE_LETAT: Record<EtatDeVisage, string> = {
  "joue": "Joué",
  "en-cours": "En cours",
  "reserve": "Réservé",
};
export function motDeLEtat(e: EtatDeVisage): string {
  return MOT_DE_LETAT[e];
}

export type LigneDeVisage = Ligne & {
  readonly etat: EtatDeVisage;
  readonly jusquAu: string;
};

/** « 30 décembre ». Vide si la date n'en est pas une.
 *
 *  À L'HEURE DE PARIS : c'est celle du forum, et une réservation qui
 *  finit à 23 h 30 ne doit pas changer de jour selon qui la lit. */
export function jourEnClair(iso: string): string {
  const d = Date.parse(iso);
  return Number.isNaN(d) ? "" : new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  }).format(d).replace(/^1 /, "1er ");
}

/** Le bottin des faceclaims, UNE LIGNE PAR VISAGE.
 *
 *  JOUÉ L'EMPORTE SUR EN COURS, QUI L'EMPORTE SUR RÉSERVÉ : c'est le
 *  chemin normal du même visage — on le réserve sur PRD, on poste, on
 *  est validé. Trois lignes pour une personne feraient croire à trois
 *  personnes.
 *
 *  EN COURS, C'EST LE PERSONNAGE QUI COMPTE : « le pseudo ici, on s'en
 *  fiche » (23 décembre). La ligne dit qui le visage attend, et
 *  jusqu'à quand. */
export function bottinDesVisages(s: Savoir): readonly LigneDeVisage[] {
  const lignes = new Map<string, LigneDeVisage>();
  for (const p of s.personnages) {
    const cle = cleDuNom(p.faceclaim);
    if (cle === "" || lignes.has(cle)) continue;
    lignes.set(cle, {
      quoi: visageEnClair(p.faceclaim),
      qui: p.nom,
      compte: p.forumUserId,
      etat: "joue",
      jusquAu: "",
    });
  }
  const gardes = new Map(s.reservations.map((r) => [cleDuNom(r.faceclaim), r]));
  for (const r of s.retenus) {
    const cle = cleDuNom(r.faceclaim);
    if (cle === "" || lignes.has(cle)) continue;
    const jour = jourEnClair(r.jusquAu);
    lignes.set(cle, {
      quoi: visageEnClair(r.faceclaim),
      qui: [
        r.personnage || "présentation postée",
        jour === "" ? "" : `jusqu'au ${jour}`,
      ].filter((x) => x !== "").join(" · "),
      compte: 0,
      etat: "en-cours",
      jusquAu: r.jusquAu,
    });
  }
  for (const [cle, r] of gardes) {
    if (cle === "" || lignes.has(cle)) continue;
    lignes.set(cle, {
      quoi: visageEnClair(r.faceclaim),
      qui: r.pseudo === "" ? "gardé" : `gardé pour ${r.pseudo}`,
      compte: 0,
      etat: "reserve",
      jusquAu: "",
    });
  }
  return [...lignes.values()].sort((a, b) => parOrdre(a.quoi, b.quoi));
}

// ── les métiers ─────────────────────────────────────────────────────

export type LieuDuBottin = {
  readonly nom: string;
  readonly genre: string;
  readonly metiers: readonly string[];
  /** Tous ceux qui y travaillent : un lieu n'a pas de limite. */
  readonly gens: readonly PersonnageDuRepertoire[];
};
export type VilleDesMetiers = {
  readonly nom: string;
  readonly lieux: readonly LieuDuBottin[];
};

/** Les données suivent le nom du forum, « Phenacit » ; les textes de
 *  Callista écrivent « Phénacit », et c'est eux qu'on affiche. */
export function nomAvecAccent(ville: string): string {
  return ville === "Phenacit" ? "Phénacit" : ville;
}

/** Qui travaille où, ville par ville, lieux vides compris.
 *
 *  LA CLÉ EST LE COUPLE VILLE + LIEU : « Le Ronflex Resort » existe à
 *  Pyrite, Phenacit et Samaragd (0101).
 *
 *  CE QUI NE TOMBE DANS AUCUN LIEU CONNU S'AFFICHE QUAND MÊME, dans un
 *  dernier bloc : un métier sans lieu, ou une boutique pas encore
 *  relevée. Le taire ferait croire que le personnage ne travaille pas. */
export function bottinDesMetiers(
  gens: readonly PersonnageDuRepertoire[],
  villes: readonly VilleConnue[],
  arenes: readonly VilleConnue[] = [],
): readonly VilleDesMetiers[] {
  const actifs = gens.filter((p) => p.metier !== "")
    .sort((a, b) => parOrdre(a.nom, b.nom));
  const places = new Set<PersonnageDuRepertoire>();
  const ranger = (v: VilleConnue, estLa: (p: PersonnageDuRepertoire, l: string) => boolean) =>
    v.lieux.map((l) => {
      const siens = actifs.filter((p) => !places.has(p) && estLa(p, l.nom));
      for (const p of siens) places.add(p);
      return { ...l, metiers: l.metiers ?? [], gens: siens };
    });
  const sortie: VilleDesMetiers[] = villes.map((v) => ({
    nom: nomAvecAccent(v.nom),
    lieux: ranger(v, (p, l) =>
      cleDuNom(p.villeDuMetier) === cleDuNom(v.nom) &&
      cleDuNom(p.lieuDuMetier) === cleDuNom(l)),
  }));
  //  UNE ARÈNE SE RECONNAÎT À SA VILLE : « Arène, Île Ténébra » s'écrit à la
  //  main sur la fiche, et il n'y a qu'une arène par ville.
  for (const v of arenes) {
    const lieux = ranger(v, (p) => {
      const ou = cleDuNom(`${p.lieuDuMetier} ${p.villeDuMetier}`);
      return /\b(arene|colosseum)\b/.test(ou) && ou.includes(cleDuNom(v.nom));
    });
    const i = sortie.findIndex((x) => cleDuNom(x.nom) === cleDuNom(v.nom));
    const la = sortie[i];
    if (la === undefined) sortie.push({ nom: v.nom, lieux });
    else sortie[i] = { ...la, lieux: [...la.lieux, ...lieux] };
  }
  const ailleurs = new Map<string, PersonnageDuRepertoire[]>();
  for (const p of actifs) {
    if (places.has(p)) continue;
    //  « AILLEURS », C'EST LE BLOC LUI-MÊME (31 décembre) : « mettre
    //  Phineas dans Partout et enlever "Partout, Ailleurs" ». Une ville
    //  du métier qui s'appelle Ailleurs ne s'ajoute pas au nom du lieu,
    //  sinon « Partout » et « Partout, Ailleurs » font deux cases.
    const ville = cleDuNom(p.villeDuMetier) === cleDuNom("Ailleurs") ? "" : p.villeDuMetier;
    const ou = [p.lieuDuMetier, ville].filter((x) => x !== "").join(", ") ||
      "Sans lieu précis";
    ailleurs.set(ou, [...(ailleurs.get(ou) ?? []), p]);
  }
  if (ailleurs.size > 0) {
    sortie.push({
      nom: "Ailleurs",
      lieux: [...ailleurs].map(([nom, siens]) => ({ nom, genre: "", metiers: [], gens: siens }))
        .sort((a, b) => parOrdre(a.nom, b.nom)),
    });
  }
  return sortie;
}

// ── les habitations ─────────────────────────────────────────────────

export type Logement = {
  readonly numero: number;
  /** La porte dans l'immeuble, 0 ailleurs. */
  readonly appartement: number;
  readonly gens: readonly PersonnageDuRepertoire[];
};
export type LogementsDUnType = {
  readonly type: TypeDeLogement;
  /** Le plus petit numéro où personne n'habite. */
  readonly libre: number;
  readonly logements: readonly Logement[];
};
export type VilleDesHabitants = {
  readonly nom: string;
  readonly types: readonly LogementsDUnType[];
  /** Ceux dont on ne sait que la ville. */
  readonly aPreciser: readonly PersonnageDuRepertoire[];
  readonly habitants: number;
};

/** Qui habite où : ville, type, numéro.
 *
 *  DEUX PERSONNAGES AU MÊME NUMÉRO VIVENT ENSEMBLE. Ce n'est pas un
 *  doublon à refuser, c'est une colocation à montrer.
 *
 *  LES VILLES CONNUES SONT TOUTES LÀ, même vides, celles qui sont
 *  habitées d'abord. Une ville qu'on ne connaît pas s'ajoute à la fin
 *  plutôt que de perdre son habitant. */
export function bottinDesHabitations(
  gens: readonly PersonnageDuRepertoire[],
  villes: readonly VilleConnue[],
  types: readonly TypeDeLogement[],
): readonly VilleDesHabitants[] {
  const loges = gens.filter((p) => p.lieuDeVie !== "")
    .sort((a, b) => parOrdre(a.nom, b.nom));
  const noms = new Map(villes.map((v) => [cleDuNom(v.nom), v.nom]));
  for (const p of loges) {
    if (!noms.has(cleDuNom(p.lieuDeVie))) noms.set(cleDuNom(p.lieuDeVie), p.lieuDeVie);
  }
  const sortie = [...noms].map(([cle, nom]): VilleDesHabitants => {
    const ici = loges.filter((p) => cleDuNom(p.lieuDeVie) === cle);
    const precis = ici.filter((p) => p.typeDeLogement !== "" && p.numeroDeLogement > 0);
    const connus = new Map(types.map((t) => [cleDuNom(t.nom), t]));
    for (const p of precis) {
      const c = cleDuNom(p.typeDeLogement);
      if (!connus.has(c)) connus.set(c, { nom: p.typeDeLogement, pluriel: p.typeDeLogement });
    }
    return {
      nom,
      types: [...connus].flatMap(([c, type]) => {
        const siens = precis.filter((p) => cleDuNom(p.typeDeLogement) === c);
        if (siens.length === 0) return [];
        const numeros = [...new Set(siens.map((p) => p.numeroDeLogement))].sort((a, b) =>
          a - b
        );
        let libre = 1;
        while (numeros.includes(libre)) libre += 1;
        return [{
          type,
          libre,
          logements: numeros.flatMap((numero) => {
            const la = siens.filter((p) => p.numeroDeLogement === numero);
            const portes = [...new Set(la.map((p) => p.appartementDeLogement ?? 0))]
              .sort((a, b) => a - b);
            return portes.map((appartement) => ({
              numero,
              appartement,
              gens: la.filter((p) => (p.appartementDeLogement ?? 0) === appartement),
            }));
          }),
        }];
      }),
      aPreciser: ici.filter((p) => !precis.includes(p)),
      habitants: ici.length,
    };
  });
  return [
    ...sortie.filter((v) => v.habitants > 0),
    ...sortie.filter((v) => v.habitants === 0),
  ];
}

// ── les multicomptes ────────────────────────────────────────────────

export type Multicompte = {
  readonly pseudo: string;
  readonly personnages: readonly PersonnageDuRepertoire[];
};

/** CE QUI EST DÉCLARÉ, JAMAIS CE QUI SE DEVINE : deux personnages se
 *  retrouvent ensemble parce qu'on a écrit le même pseudo à la
 *  validation, pas parce qu'ils partagent une connexion (0101). */
export function bottinDesMulticomptes(
  gens: readonly PersonnageDuRepertoire[],
): readonly Multicompte[] {
  const siens = new Map<string, PersonnageDuRepertoire[]>();
  for (const p of gens) {
    const cle = cleDuNom(p.pseudoDeLaJoueuse);
    if (cle !== "") siens.set(cle, [...(siens.get(cle) ?? []), p]);
  }
  return [...siens.values()].filter((l) => l.length > 1)
    .map((l) => ({
      pseudo: l[0].pseudoDeLaJoueuse,
      personnages: [...l].sort((a, b) => parOrdre(a.nom, b.nom)),
    }))
    .sort((a, b) => parOrdre(a.pseudo, b.pseudo));
}

// ── tout, d'un coup ─────────────────────────────────────────────────

export const BOTTINS = [
  "faceclaims",
  "noms",
  "prenoms",
  "metiers",
  "habitations",
  "multicomptes",
  "roles",
] as const;
export type CleDeBottin = typeof BOTTINS[number];

export type Sommaire = ReadonlyMap<CleDeBottin, readonly Ligne[]>;

/** Les sept bottins, à plat : une ligne par chose prise. C'est ce que
 *  la recherche complète parcourt, et ce que comptent les onglets. */
export function toutesLesLignes(s: Savoir): Sommaire {
  const gens = [...s.personnages].sort((a, b) => parOrdre(a.nom, b.nom));
  return new Map<CleDeBottin, readonly Ligne[]>([
    ["faceclaims", bottinDesVisages(s)],
    ["noms", bottinDesNoms(gens, s.nomsReserves)],
    ["prenoms", bottinDesPrenoms(gens, s.nomsReserves)],
    [
      "metiers",
      gens.filter((p) => p.metier !== "").map((p) => ({
        quoi: p.metier,
        qui: [p.nom, p.lieuDuMetier].filter((x) => x !== "").join(", "),
        compte: p.forumUserId,
      })).sort((a, b) => parOrdre(a.quoi, b.quoi)),
    ],
    [
      "habitations",
      gens.filter((p) => p.lieuDeVie !== "").map((p) => ({
        quoi: adresseDe(p),
        qui: p.nom,
        compte: p.forumUserId,
      })).sort((a, b) => parOrdre(a.quoi, b.quoi)),
    ],
    [
      "multicomptes",
      bottinDesMulticomptes(gens).map((m) => ({
        quoi: m.pseudo,
        qui: m.personnages.map((p) => p.nom).join(", "),
        compte: 0,
      })),
    ],
    ["roles", lignesDesRoles(s.roles ?? [])],
  ]);
}

export type Reponse = Ligne & { readonly bottin: CleDeBottin };

/** La recherche complète. Une recherche vide ne répond rien : la page
 *  montre alors le sommaire. */
export function chercherPartout(recherche: string, sommaire: Sommaire): readonly Reponse[] {
  if (cleDuNom(recherche) === "") return [];
  return [...sommaire].flatMap(([bottin, lignes]) =>
    lignes.filter((l) => repond(recherche, l.quoi, l.qui)).map((l) => ({ ...l, bottin }))
  );
}

// ── ce que la fiche de présentation en dit ──────────────────────────

export type Verdict = { readonly libre: boolean; readonly mot: string };

/** Ce visage est-il libre, pour ce personnage-là ?
 *
 *  SON PROPRE VISAGE N'EST PAS « PRIS » : en rouvrant sa fiche, on lirait
 *  sinon que quelqu'un d'autre l'a. On se reconnaît au nom du
 *  personnage, qui est tout ce que la page publique donne. */
export function verdictDuVisage(
  saisie: string,
  personnage: string,
  visages: readonly LigneDeVisage[],
): Verdict | null {
  const cle = cleDuNom(saisie);
  if (cle === "") return null;
  const v = visages.find((x) => cleDuNom(x.quoi) === cle);
  if (v === undefined) {
    return { libre: true, mot: "Libre. Il sera retenu 7 jours quand tu posteras ta fiche." };
  }
  const moi = cleDuNom(personnage);
  if (moi !== "" && v.etat === "joue" && cleDuNom(v.qui) === moi) {
    return { libre: true, mot: "C'est ton faceclaim." };
  }
  if (moi !== "" && v.etat === "en-cours" && cleDuNom(v.qui.split(" · ")[0]) === moi) {
    const jour = jourEnClair(v.jusquAu);
    return {
      libre: true,
      mot: jour === "" ? "Il est retenu pour toi." : `Il est retenu pour toi jusqu'au ${jour}.`,
    };
  }
  return v.etat === "reserve"
    ? { libre: false, mot: `Réservé, ${v.qui}. Si c'est toi, tu peux continuer.` }
    : v.etat === "joue"
    ? { libre: false, mot: `Déjà pris, joué par ${v.qui}.` }
    : { libre: false, mot: `Déjà pris : ${v.qui}.` };
}

/** Ce nom, ou ce prénom, est-il gardé pour quelqu'un ? `null` : non.
 *
 *  ON SE RECONNAÎT au nom écrit dans la réservation, ou au pseudo de la
 *  joueuse : « gardé pour Ekko » ne doit pas gronder Ekko. */
export function verdictDuNom(
  nom: string,
  moi: readonly string[],
  reserves: readonly NomReserve[],
): Verdict | null {
  const net = nom.replace(/\s+/g, " ").trim();
  const siens = new Set([net, ...moi].map(cleDuNom).filter((x) => x !== ""));
  const dits = reserves.filter((r) => {
    const cle = cleDuNom(r.sorte === "prenom" ? prenomDe(net) : familleDe(net));
    return cle !== "" && cle === cleDuNom(r.nom) && !siens.has(cleDuNom(r.pour));
  }).map((r) =>
    `${r.sorte === "prenom" ? "Le prénom" : "Le nom"} ${
      visageEnClair(r.nom)
    } est gardé pour ${r.pour}.`
  );
  return dits.length === 0
    ? null
    : { libre: false, mot: `${dits.join(" ")} Si c'est toi, tu peux continuer.` };
}

/** Quelqu'un habite-t-il déjà là ? Ce n'est jamais un refus. */
export function verdictDeLAdresse(
  a: {
    readonly ville: string;
    readonly type: string;
    readonly numero: string;
    readonly appartement?: string;
  },
  personnage: string,
  gens: readonly PersonnageDuRepertoire[],
  logements: Logements = SANS_LOGEMENTS,
): Verdict | null {
  const n = Number(/\d+/.exec(a.numero)?.[0] ?? "");
  if (a.ville.trim() === "" || a.type.trim() === "" || !(n > 0)) return null;
  const immeuble = immeubleDe(logements, a.type) !== null;
  const porte = immeuble ? Number(/\d+/.exec(a.appartement ?? "")?.[0] ?? "") || 0 : 0;
  if (immeuble && porte === 0) return null;
  const la = gens.filter((p) =>
    memeAdresse(logements, p, {
      ville: a.ville,
      type: a.type,
      numero: n,
      appartement: porte,
    }) &&
    cleDuNom(p.nom) !== cleDuNom(personnage)
  ).map((p) => p.nom);
  if (la.length === 0) return { libre: true, mot: "Personne n'habite encore à cette adresse." };
  const qui = la.length === 1 ? la[0] : `${la.slice(0, -1).join(", ")} et ${la.at(-1)}`;
  //  « refuser un numéro s'il est déjà pris dans la ville » — 28
  //  décembre 2026. La fiche prévient, la validation refuse : seul le
  //  staff peut dire que deux personnages vivent ensemble.
  return {
    libre: false,
    mot: `${qui} ${la.length === 1 ? "habite" : "habitent"} déjà ici. ` +
      "Choisis un autre numéro, ou dis au staff que vous vivez ensemble.",
  };
}

/** Deux adresses sont-elles la même porte ?
 *
 *  DANS UN IMMEUBLE, LE TYPE NE COMPTE PAS : le loft 7 et l'appartement 7
 *  de l'immeuble 1007 sont la même porte. Ailleurs, le numéro est celui
 *  de la rue, quel que soit le type — la maison 7 et la villa 7 aussi. */
export function memeAdresse(
  logements: Logements,
  p: Pick<
    PersonnageDuRepertoire,
    "lieuDeVie" | "typeDeLogement" | "numeroDeLogement" | "appartementDeLogement"
  >,
  a: {
    readonly ville: string;
    readonly type: string;
    readonly numero: number;
    readonly appartement: number;
  },
): boolean {
  if (cleDuNom(p.lieuDeVie) !== cleDuNom(a.ville) || p.numeroDeLogement !== a.numero) {
    return false;
  }
  const lui = immeubleDe(logements, p.typeDeLogement) !== null;
  const moi = immeubleDe(logements, a.type) !== null;
  if (lui !== moi) return false;
  //  SANS FICHIER DE TYPES, on garde l'ancienne règle : même type.
  if (logements.types.length === 0 && cleDuNom(p.typeDeLogement) !== cleDuNom(a.type)) {
    return false;
  }
  return !moi || (p.appartementDeLogement ?? 0) === a.appartement;
}
