// ════════════════════════════════════════════════════════════════════
//  src/navigateur/pension.ts
//
//  LE TABLEAU DES PENSIONNAIRES, ET CE QU'IL DIT DE CHACUN.
//
//  « ça actualise le sujet pour montrer tous les pokémons en pension,
//  depuis combien de temps, combien de niveaux gagnés. »
//  — 4 décembre 2026.
//
//  ── CE FICHIER NE CALCULE PAS LES NIVEAUX ───────────────────────────
//
//  Ils viennent de `pensionnaires_du_sujet` (0106), qui refait
//  l'arithmétique de `rendre_pension` à l'identique — et un essai de
//  contrat tient les deux côte à côte contre un vrai PostgreSQL. Les
//  recalculer ici ferait un TROISIÈME endroit où la même règle est
//  écrite, et le jour où le rythme change, deux sur trois seraient
//  faux.
//
//  Ce qu'il fait : mettre en phrase, et déduire ce qui ne demande
//  aucune règle — le niveau courant, et quand tombe le prochain.
//
//  ── LE SÉJOUR COMMENCE À LA PRISE, PAS AU DÉPÔT ─────────────────────
//
//  C'est la règle de la 0065, et elle surprend : un pokémon déposé il y
//  a trente jours chez un gérant qui ne l'a pas encore pris n'a RIEN
//  gagné, et `rendre_pension` refuse même de le rendre. Le tableau doit
//  donc distinguer « en pension depuis… » de « déposé, en attente ».
//  Confondre les deux, c'est promettre des niveaux qui n'existent pas.
// ════════════════════════════════════════════════════════════════════

/** Une ligne telle que `pensionnaires_du_sujet` (0106) la rend. */
export interface Pensionnaire {
  readonly pensionId: string;
  readonly pseudo: string;
  readonly especeId: number;
  readonly espece: string;
  /** Vide s'il n'en a pas : la base rend `''`, jamais `null`. */
  readonly surnom: string;
  readonly niveauAuDepot: number;
  readonly deposeLe: string;
  /** Nul tant que le gérant n'a pas pris. */
  readonly acceptePar: string | null;
  readonly jours: number;
  readonly niveauxGagnes: number;
  readonly tarif: number;
}

/** Le rythme de la pension, lu par `pension_du_sujet` (0065). */
export interface RythmeDePension {
  readonly joursParNiveau: number;
  readonly plafond: number;
}

export interface LignePensionnaire {
  readonly pensionId: string;
  readonly pseudo: string;
  readonly especeId: number;
  /** Le surnom s'il y en a un, l'espèce sinon. Jamais vide. */
  readonly nom: string;
  /** L'espèce, toujours — même quand elle sert déjà de nom. Le tableau
   *  l'écrit en second, en plus discret, et ne la répète pas quand les
   *  deux sont le même mot. */
  readonly espece: string;
  readonly niveauAuDepot: number;
  /** Ce qu'il vaut maintenant. Plafonné à 100 comme `rendre_pension`. */
  readonly niveau: number;
  readonly niveauxGagnes: number;
  /** « en attente », « 3 jours », « 35 jours ». */
  readonly sejour: string;
  /** Combien de jours avant le prochain niveau. `null` quand il attend
   *  d'être pris, ou quand le plafond est atteint — dans les deux cas
   *  il n'y a pas de prochain niveau à annoncer. */
  readonly joursAvantLeProchain: number | null;
  readonly auPlafond: boolean;
  readonly enAttente: boolean;
  readonly tarif: number;
}

/** Le niveau le plus haut du jeu. Même valeur que `rendre_pension`,
 *  qui écrit `least(100, niveau + gagnes)`. */
const NIVEAU_MAX = 100;

function entier(x: unknown): number {
  return typeof x === "number" && Number.isFinite(x) ? Math.trunc(x) : 0;
}

function mot(x: unknown): string {
  return typeof x === "string" ? x.trim() : "";
}

/** Relit ce que la base a rendu. Une ligne qu'on ne comprend pas est
 *  ÉCARTÉE, pas devinée : un tableau à qui il manque une ligne se
 *  remarque, un tableau avec une ligne inventée ne se remarque pas. */
export function pensionnairesDepuis(brut: unknown): readonly Pensionnaire[] {
  if (!Array.isArray(brut)) return [];
  const out: Pensionnaire[] = [];
  for (const l of brut) {
    if (typeof l !== "object" || l === null) continue;
    const r = l as Record<string, unknown>;
    const pensionId = mot(r.pensionId);
    const pseudo = mot(r.pseudo);
    if (pensionId === "" || pseudo === "") continue;
    out.push({
      pensionId,
      pseudo,
      especeId: entier(r.especeId),
      espece: mot(r.espece),
      surnom: mot(r.surnom),
      niveauAuDepot: entier(r.niveauAuDepot),
      deposeLe: mot(r.deposeLe),
      acceptePar: typeof r.acceptePar === "string" ? r.acceptePar : null,
      jours: entier(r.jours),
      niveauxGagnes: entier(r.niveauxGagnes),
      tarif: entier(r.tarif),
    });
  }
  return out;
}

/** Le pluriel français, pour un nombre de jours ou de niveaux. */
function jourOuJours(n: number): string {
  return n <= 1 ? `${n} jour` : `${n} jours`;
}

export function ligneDePensionnaire(
  p: Pensionnaire,
  rythme: RythmeDePension,
): LignePensionnaire {
  const enAttente = p.acceptePar === null;
  const niveau = Math.min(NIVEAU_MAX, p.niveauAuDepot + p.niveauxGagnes);
  const auPlafond = p.niveauxGagnes >= rythme.plafond || niveau >= NIVEAU_MAX;

  //  LE PROCHAIN NIVEAU : ce qui reste du pas en cours. Un pas de dix
  //  jours et trente-cinq jours écoulés laissent cinq jours — et PAS
  //  dix, qui serait le pas entier.
  //
  //  UN PAS ABSURDE NE DIVISE PAS. `pension_jours_par_niveau` rend 10
  //  ou 7, mais la valeur arrive du réseau : à zéro, la division
  //  donnerait l'infini, et le tableau annoncerait « dans Infinity
  //  jours ».
  const pas = rythme.joursParNiveau;
  const joursAvantLeProchain = enAttente || auPlafond || pas <= 0
    ? null
    : pas - (p.jours % pas);

  return {
    pensionId: p.pensionId,
    pseudo: p.pseudo,
    especeId: p.especeId,
    //  LE SURNOM D'ABORD : c'est le nom que son dresseur lui donne, et
    //  c'est sous ce nom qu'il le cherche dans le tableau.
    nom: p.surnom === "" ? p.espece : p.surnom,
    espece: p.espece,
    niveauAuDepot: p.niveauAuDepot,
    niveau,
    niveauxGagnes: p.niveauxGagnes,
    sejour: enAttente ? "en attente" : jourOuJours(p.jours),
    joursAvantLeProchain,
    auPlafond,
    enAttente,
    tarif: p.tarif,
  };
}

/** Le tableau entier, dans l'ordre où la base l'a rendu — le plus
 *  anciennement déposé d'abord, qui est aussi l'ordre dans lequel le
 *  gérant les prendra (`prendre_en_pension` sert le plus ancien). */
export function tableauDesPensionnaires(
  pensionnaires: readonly Pensionnaire[],
  rythme: RythmeDePension,
): readonly LignePensionnaire[] {
  return pensionnaires.map((p) => ligneDePensionnaire(p, rythme));
}

/** Ce que la ligne dit du gain, en une phrase.
 *
 *  ELLE NE DIT PAS « 0 niveau » quand il attend : « en attente » le dit
 *  déjà, et un zéro à côté se lit comme un échec plutôt que comme un
 *  séjour qui n'a pas commencé. */
export function gainEnClair(l: LignePensionnaire): string {
  if (l.enAttente) return "pas encore pris";
  if (l.niveauxGagnes === 0) {
    return l.joursAvantLeProchain === null
      ? "aucun niveau pour l'instant"
      : `aucun niveau — le premier dans ${jourOuJours(l.joursAvantLeProchain)}`;
  }
  const gagnes = l.niveauxGagnes === 1 ? "1 niveau" : `${l.niveauxGagnes} niveaux`;
  if (l.auPlafond) return `${gagnes} — c'est le plafond`;
  return `${gagnes} — le suivant dans ${jourOuJours(l.joursAvantLeProchain ?? 0)}`;
}
