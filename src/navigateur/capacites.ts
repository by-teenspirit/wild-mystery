// ════════════════════════════════════════════════════════════════════
//  src/navigateur/capacites.ts
//
//  Ce que l'écran sait des quatre cases avant d'en parler à la base.
//
//  « Puis la gestion des capacités » — Callista, 14 décembre, suivi de
//  quatre choix : oublier, réordonner, voir ce qui arrive plus tard, et
//  rendre les capacités en attente plus visibles.
//
//  ── CE QUI EST ICI, ET CE QUI N'Y EST PAS ───────────────────────────
//
//  ICI : tout ce qui se décide sans DOM et sans réseau — quelles cases
//  sont libres, ce qu'un déplacement va produire, comment se lit le
//  plan d'apprentissage d'une espèce, et les phrases qu'on montre.
//
//  PAS ICI : le dessin, les écouteurs, les appels. `module-carnet.ts`
//  s'en charge, et c'est la frontière de `src/navigateur/` depuis le
//  début — logique pure, sans DOM.
//
//  ── LES REFUS SONT CEUX DE LA BASE, DOUBLÉS ─────────────────────────
//
//  La 0122 refuse d'oublier la dernière capacité, de partir d'une case
//  vide, de sortir des quatre cases. Ses refus sont les seuls qui
//  comptent — personne ne les contourne. Ce fichier les redit pour que
//  le bouton soit GRIS AVANT le clic plutôt que rouge après : un joueur
//  qui clique et reçoit « DERNIERE_CAPACITE » a appris une règle par un
//  message d'erreur, ce qui est la pire façon de l'apprendre.
//
//  LES DEUX DOIVENT RESTER D'ACCORD, et `capacites.test.ts` ouvre la
//  migration pour le vérifier — comme `surnom.test.ts` le fait pour sa
//  borne, et comme `fossiles-du-sac.test.ts` relit le seed.
// ════════════════════════════════════════════════════════════════════

import type { CapaciteApprise } from "./carnet.ts";

/** Les quatre cases d'un pokémon. La base le dit aussi, dans
 *  `pokemon_capacite_position_check`, et l'essai compare les deux. */
export const CASES_DE_CAPACITE = 4;

/** Une ligne du plan d'apprentissage d'une espèce, telle que
 *  `capacites_a_venir` la rend. */
export interface CapaciteDuPlan {
  capaciteId: number;
  nom: string;
  type: string;
  puissance: number;
  pp: number;
  categorie: string;
  niveau: number;
  /** `connue` · `en_attente` · `apprenable` · `a_venir`. */
  etat: string;
}

/** Les quatre cases dans l'ordre, les vides comprises.
 *
 *  ── POURQUOI LES VIDES SORTENT AUSSI ────────────────────────────────
 *
 *  Une liste qui n'affiche que ce qui existe ne dit pas combien il
 *  reste de place — c'est la règle écrite dans `21-carnet.css` le
 *  1er décembre pour le bloc des attaques, et elle vaut encore plus
 *  maintenant qu'on peut vider une case exprès.
 *
 *  ELLES PORTENT LEUR NUMÉRO. Sans lui, l'appelant devrait le déduire
 *  de l'indice, et un décalage de un enverrait `oublier_une_capacite`
 *  sur la mauvaise case. */
export function quatreCases(
  capacites: readonly CapaciteApprise[] | undefined,
): (CapaciteApprise | null)[] {
  const par = new Map((capacites ?? []).map((c) => [c.position, c]));
  const sortie: (CapaciteApprise | null)[] = [];
  for (let i = 1; i <= CASES_DE_CAPACITE; i++) sortie.push(par.get(i) ?? null);
  return sortie;
}

/** Combien de capacités le pokémon connaît. */
export function combien(capacites: readonly CapaciteApprise[] | undefined): number {
  return quatreCases(capacites).filter((c) => c !== null).length;
}

/** Peut-on oublier celle de cette case ?
 *
 *  DEUX REFUS, LES MÊMES QUE LA BASE :
 *
 *  · UNE CASE VIDE n'a rien à oublier. La base répond `CASE_DEJA_VIDE`
 *    sans crier, mais proposer le bouton serait promettre un geste.
 *  · LA DERNIÈRE ne s'oublie pas. Un pokémon sans attaque ne peut pas
 *    combattre, et c'est une règle de jeu, pas une politesse d'écran —
 *    d'où sa présence dans la 0122 aussi. */
export function peutOublier(
  capacites: readonly CapaciteApprise[] | undefined,
  position: number,
): boolean {
  if (!Number.isInteger(position) || position < 1 || position > CASES_DE_CAPACITE) return false;
  const cases = quatreCases(capacites);
  if (cases[position - 1] === null) return false;
  return combien(capacites) > 1;
}

/** Pourquoi on ne peut pas, en une phrase — ou `null` si on peut.
 *
 *  ON DIT LA RAISON PLUTÔT QUE DE GRISER EN SILENCE. Un bouton gris
 *  sans explication se lit comme une panne ; la phrase se lit comme une
 *  règle, et c'en est une. */
export function pourquoiPasOublier(
  capacites: readonly CapaciteApprise[] | undefined,
  position: number,
): string | null {
  if (peutOublier(capacites, position)) return null;
  const cases = quatreCases(capacites);
  if (!Number.isInteger(position) || position < 1 || position > CASES_DE_CAPACITE) {
    return "Cette case n'existe pas.";
  }
  if (cases[position - 1] === null) return "Cette case est déjà vide.";
  return "Il ne peut pas rester sans aucune attaque.";
}

/** Ce qu'un déplacement va produire, décidé avant de l'envoyer.
 *
 *  `null` QUAND IL N'A PAS DE SENS : hors bornes, départ vide, ou
 *  départ et arrivée confondus. La base rend `deplace: false` pour le
 *  dernier cas et crie pour les deux autres ; ici on ne l'appelle même
 *  pas. */
export function cePlacementDonne(
  capacites: readonly CapaciteApprise[] | undefined,
  de: number,
  vers: number,
): { echange: boolean } | null {
  const borne = (n: number) => Number.isInteger(n) && n >= 1 && n <= CASES_DE_CAPACITE;
  if (!borne(de) || !borne(vers) || de === vers) return null;
  const cases = quatreCases(capacites);
  if (cases[de - 1] === null) return null;
  return { echange: cases[vers - 1] !== null };
}

/** Les quatre cases après un déplacement, sans attendre la base.
 *
 *  ── POURQUOI ON NE REPEINT PAS TOUT DE SUITE AVEC ÇA ────────────────
 *
 *  On ne s'en sert PAS pour devancer la réponse du serveur : le carnet
 *  n'affiche un rangement qu'une fois la base d'accord, et la raison
 *  est écrite dans `module-carnet.ts` — « déplacer la case tout de
 *  suite montrerait un rangement que la base vient peut-être de
 *  refuser ».
 *
 *  ELLE SERT À METTRE L'ÉTAT LOCAL À JOUR APRÈS un `deplace: true`,
 *  sans redemander le carnet entier. C'est exactement ce que `bouger`
 *  fait déjà pour les pokémons. */
export function apresDeplacement(
  capacites: readonly CapaciteApprise[] | undefined,
  de: number,
  vers: number,
): CapaciteApprise[] {
  const cases = quatreCases(capacites);
  if (cePlacementDonne(capacites, de, vers) === null) {
    return cases.filter((c): c is CapaciteApprise => c !== null);
  }
  const source = cases[de - 1]!;
  const cible = cases[vers - 1];
  const sortie: CapaciteApprise[] = [{ ...source, position: vers }];
  if (cible !== null) sortie.push({ ...cible, position: de });
  for (const [i, c] of cases.entries()) {
    const place = i + 1;
    if (place !== de && place !== vers && c !== null) sortie.push(c);
  }
  return sortie.sort((a, b) => a.position - b.position);
}

/*  ── LE PLAN D'APPRENTISSAGE ────────────────────────────────────────

    « Voir ce qui arrive plus tard. »

    QUATRE ÉTATS, ET ILS NE SE REGROUPENT PAS DE N'IMPORTE QUELLE
    FAÇON. Ce que le joueur cherche dans cette liste, c'est :

    1 · ce qu'il peut apprendre MAINTENANT — `apprenable` et
        `en_attente`, les deux seuls sur lesquels il peut agir ;
    2 · ce qui viendra, et à quel niveau ;
    3 · ce qu'il sait déjà, en dernier, parce qu'il l'a sous les yeux
        dans les quatre cases juste au-dessus.

    C'est donc l'ACTION qui ordonne, pas le niveau. Trier par niveau
    seul mélangerait une capacité apprenable de niveau 3 au milieu de ce
    qui est déjà connu. */
const RANG_DES_ETATS: Readonly<Record<string, number>> = {
  en_attente: 0,
  apprenable: 1,
  a_venir: 2,
  connue: 3,
};

/** Relit ce que `capacites_a_venir` rend, sans lui faire confiance.
 *
 *  UNE LIGNE INCOMPLÈTE EST ÉCARTÉE : une capacité sans nom ferait une
 *  ligne vide dans la liste, ce qui est pire qu'une ligne en moins. */
export function lirePlan(brut: unknown): CapaciteDuPlan[] {
  if (!Array.isArray(brut)) return [];
  const sortie: CapaciteDuPlan[] = [];
  for (const x of brut) {
    if (typeof x !== "object" || x === null) continue;
    const o = x as Record<string, unknown>;
    const nom = typeof o.nom === "string" ? o.nom.trim() : "";
    const id = o.capaciteId;
    const niveau = o.niveau;
    if (nom === "" || !Number.isSafeInteger(id) || !Number.isSafeInteger(niveau)) continue;
    sortie.push({
      capaciteId: id as number,
      nom,
      type: typeof o.type === "string" ? o.type : "",
      puissance: typeof o.puissance === "number" ? o.puissance : 0,
      pp: typeof o.pp === "number" ? o.pp : 0,
      categorie: typeof o.categorie === "string" ? o.categorie : "",
      niveau: niveau as number,
      //  UN ÉTAT INCONNU DEVIENT `a_venir` : c'est le plus neutre des
      //  quatre — il n'annonce ni une action possible ni une capacité
      //  acquise.
      etat: typeof o.etat === "string" && o.etat in RANG_DES_ETATS ? o.etat : "a_venir",
    });
  }
  return sortie;
}

/** Le plan trié pour être lu : ce qu'on peut faire d'abord, puis ce qui
 *  vient, puis ce qu'on sait. À niveau égal, par nom. */
export function planTrie(plan: readonly CapaciteDuPlan[]): CapaciteDuPlan[] {
  return [...plan].sort((a, b) => {
    const rang = (RANG_DES_ETATS[a.etat] ?? 2) - (RANG_DES_ETATS[b.etat] ?? 2);
    if (rang !== 0) return rang;
    if (a.niveau !== b.niveau) return a.niveau - b.niveau;
    return a.nom.localeCompare(b.nom, "fr");
  });
}

/** Combien de capacités attendent une place, tous pokémons confondus.
 *
 *  ── POURQUOI CE CHIFFRE EXISTE (quatrième choix du 14 décembre) ─────
 *
 *  « Les capacités en attente, plus visibles. »
 *
 *  Elles l'étaient déjà — dans le panneau de détail d'UN pokémon, qu'il
 *  faut ouvrir pour le voir. Un joueur qui monte trois pokémons de
 *  niveau en un week-end n'a aucune raison de rouvrir les trois fiches
 *  pour découvrir qu'il a six capacités en attente.
 *
 *  AUCUN APPEL DE PLUS : `carnet_interieur` rend déjà `enAttente` par
 *  pokémon depuis la 0087. C'est une addition, pas une requête. */
export function combienEnAttente(
  pokemon: readonly { enAttente?: readonly unknown[] }[],
): number {
  let total = 0;
  for (const p of pokemon) total += (p.enAttente ?? []).length;
  return total;
}

/** La phrase du bandeau des capacités en attente, ou `null` quand il
 *  n'y a rien à dire.
 *
 *  `null` ET PAS UNE PHRASE VIDE : un bandeau « 0 capacité en attente »
 *  occuperait la place et ne dirait rien. */
export function motDesEnAttente(combienLa: number): string | null {
  if (combienLa <= 0) return null;
  return combienLa === 1
    ? "Une capacité attend une place."
    : `${combienLa} capacités attendent une place.`;
}

/** Ce qu'on dit après un oubli.
 *
 *  ELLE NOMME LA CAPACITÉ, comme l'accusé des boîtes nomme le pokémon
 *  et sa destination : « c'est fait » ne dit pas laquelle, et on peut
 *  en oublier deux de suite. */
export function motDeLOubli(nom: string): string {
  return `${nom} a été oubliée. Enregistré.`;
}

/** Et après un déplacement. */
export function motDuDeplacement(nom: string, vers: number, echange: boolean): string {
  return echange
    ? `${nom} passe en case ${vers}, et l'autre prend sa place. Enregistré.`
    : `${nom} passe en case ${vers}. Enregistré.`;
}
