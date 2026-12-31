// ════════════════════════════════════════════════════════════════════
//  src/domaine/fossile.ts
//
//  Ce qu'on ramasse de fossile en fouillant, et ce qu'on en fait.
//
//  COUCHE DOMAINE : aucun import hors du domaine, aucune horloge, aucun
//  réseau. Deux fois la même graine, deux fois la même trouvaille.
//
//  ── LA RÈGLE, ET CE QU'ELLE REMPLACE ────────────────────────────────
//
//  Arbitrage de Callista du 7 octobre : **on fouille, et on trouve un
//  fossile entier ou un morceau, n'importe où et n'importe quand.** Trois
//  morceaux d'une même espèce font un fossile entier.
//
//  Ça REMPLACE ce que décrit l'annexe du monde — « trois morceaux de
//  fossile » génériques et un « dé Fossile » qui décidait de l'espèce.
//  C'était le système de la V1. Il n'y a plus de dé : l'espèce est
//  portée par le fossile lui-même, comme dans les jeux, et la
//  correspondance est relevée sur PokéAPI dans `data/fossiles.json`.
//
//  La conséquence est plus grande qu'elle n'en a l'air : un joueur qui
//  ramasse un morceau SAIT ce qu'il prépare. Il peut viser, échanger,
//  raconter. Un dé ne se raconte pas.
//
//  ── CE FICHIER NE DÉCIDE PLUS S'IL Y A UN FOSSILE ───────────────────
//
//  Depuis le 15 octobre, c'est `fouille.ts` qui tranche : une fouille,
//  un tirage, cinq issues qui s'excluent — bredouille, fossile entier,
//  morceau, objet, Pokédollars. Les deux chances ont donc quitté ce
//  fichier et `ReglesDeFossile` : elles sont dans la table de butin,
//  qui porte TOUS les taux d'une fouille, et une part qui vit à deux
//  endroits finit par y valoir deux choses.
//
//  Ici reste la seule question que les fossiles savent trancher :
//  **LEQUEL des onze**. Avec une graine fille, `<graine>:fossile`, parce
//  que réutiliser la suite de la fouille ferait sortir toujours le même
//  fossile au même endroit de la tranche.
// ════════════════════════════════════════════════════════════════════

import { entreBornes, graineDepuis, suiteAleatoire } from "./alea.ts";
import {
  CHANCE_CHROMATIQUE,
  type Sexe,
  tirerLeSexe,
  tirerLeTalent,
  type TraitsDEspece,
} from "./rencontre.ts";

/** Un fossile : l'objet qu'on ramasse, son morceau, et l'espèce qu'il
 *  rend.
 *
 *  DEUX JEUX D'IDENTIFIANTS, ET IL NE FAUT PAS LES CONFONDRE. `id` et
 *  `morceauId` sont ceux de la table `objet` — ceux qui s'écrivent dans
 *  un sac et dans une ligne de registre. L'identifiant PokéAPI ne sert
 *  qu'à dire d'où vient la ligne, et il n'entre donc pas ici : le
 *  domaine n'a rien à en faire. */
export type Fossile = {
  /** Identifiant court et stable, celui du dépôt. */
  readonly clef: string;
  /** Le nom de l'objet, en français (PokéAPI). */
  readonly objet: string;
  /** L'objet « fossile entier », dans la table `objet`. */
  readonly id: number;
  /** L'objet « morceau », un par espèce. */
  readonly morceauId: number;
  /** L'espèce ressuscitée. `null` et `""` pour une moitié. */
  readonly especeId: number | null;
  readonly espece: string;
  /** LES QUATRE FOSSILES DE GALAR se raniment par deux, un haut et un
   *  bas (`fossile_paire`, 0107). Ils sortent d'une fouille comme les
   *  autres depuis le 31 décembre 2026. */
  readonly moitie?: "haut" | "bas";
};

/** Ce qu'une fouille rend en plus des Pokédollars.
 *
 *  `null` est le cas NORMAL et de très loin le plus fréquent : l'annexe
 *  du monde dit qu'en zone sauvage « il faudrait être réellement
 *  chanceux ». */
export type TrouvailleDeFossile = {
  readonly genre: "entier" | "morceau";
  readonly fossile: Fossile;
  /** L'objet à mettre dans le sac : le fossile ou son morceau, selon le
   *  genre. Il est résolu ICI et pas chez l'appelant — c'est la seule
   *  façon qu'un `genre` et un `objetId` ne puissent pas se
   *  contredire. */
  readonly objetId: number;
};

/** Les réglages, lus avec la table plutôt que figés ici : ce sont des
 *  nombres de jeu, et ils appartiennent à la donnée.
 *
 *  IL Y EN AVAIT TROIS JUSQU'AU 15 OCTOBRE. `chanceDeMorceau` et
 *  `chanceDEntier` sont parties dans la table de butin, avec les trois
 *  autres taux d'une fouille : c'est là qu'elles se lisent les unes
 *  contre les autres. `data/fossiles.json` les porte toujours — c'est
 *  là que Callista les règle — et `outils/butin.py` les y lit pour
 *  écrire la table. Une part, une source. */
export type ReglesDeFossile = {
  readonly morceauxParFossile: number;
};

export const REGLES_PAR_DEFAUT: ReglesDeFossile = {
  morceauxParFossile: 3,
};

function texte(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

function entier(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;
}

/**
 * Les fossiles lus dans `data/fossiles.json`, nettoyés.
 *
 * **Rien n'est complété.** Une entrée sans espèce disparaît : un fossile
 * qui ne ressuscite rien est un objet qu'on ramasse et qu'on ne peut pas
 * rendre, donc une promesse en l'air.
 */
export function fossilesDepuis(donnees: unknown): readonly Fossile[] {
  if (typeof donnees !== "object" || donnees === null) return [];
  const liste = (donnees as Record<string, unknown>).fossiles;
  if (!Array.isArray(liste)) return [];

  const vues = new Set<string>();
  const sortie: Fossile[] = [];
  for (const brut of liste) {
    if (typeof brut !== "object" || brut === null) continue;
    const f = brut as Record<string, unknown>;
    const clef = texte(f.clef);
    const objet = texte(f.objet);
    const espece = texte(f.espece);
    const id = entier(f.id);
    const morceauId = entier(f.morceauId);
    const especeId = entier(f.especeId);
    const moitie = f.moitie === "haut" || f.moitie === "bas" ? f.moitie : null;
    if (clef === "" || objet === "") continue;
    if (id === null || morceauId === null) continue;
    //  SANS ESPÈCE, il ne ressuscite rien — sauf une moitié, qui attend
    //  l'autre. Écartées ici, elles ne sortaient jamais d'une fouille, et
    //  la relève ne les reconnaissait pas au laboratoire.
    if (moitie === null && (espece === "" || especeId === null)) continue;
    //  UN FOSSILE QUI SERAIT SON PROPRE MORCEAU ferait boucler
    //  l'assemblage : trois morceaux retirés pour en rendre un, et ainsi
    //  de suite. La base le refuse aussi (migration 0016) ; on ne compte
    //  pas sur elle pour s'en apercevoir.
    if (id === morceauId) continue;
    //  Deux fossiles de même clef se marcheraient dessus dans le sac.
    if (vues.has(clef)) continue;
    vues.add(clef);
    sortie.push({
      clef,
      objet,
      id,
      morceauId,
      espece,
      especeId,
      ...(moitie === null ? {} : { moitie }),
    });
  }
  return sortie;
}

/** Les réglages lus avec la table, avec repli sur les valeurs par
 *  défaut. */
export function reglesDepuis(donnees: unknown): ReglesDeFossile {
  if (typeof donnees !== "object" || donnees === null) return REGLES_PAR_DEFAUT;
  const d = donnees as Record<string, unknown>;
  const m = entier(d.morceauxParFossile);
  return {
    //  Au moins deux : « un morceau par fossile » voudrait dire qu'il n'y
    //  a pas de morceaux du tout.
    morceauxParFossile: m !== null && m >= 2 ? m : REGLES_PAR_DEFAUT.morceauxParFossile,
  };
}

/**
 * LEQUEL des fossiles, une fois que la fouille a décidé qu'il y en a un.
 *
 * `graine` est le numéro du message, comme pour le reste : même message,
 * même fossile, pour toujours. `entier` vient de `fouiller` — c'est elle
 * qui a tiré la tranche.
 *
 * Rend `null` sur une table vide : un fichier de fossiles illisible ne
 * doit pas arrêter la relève, et l'appelant nomme déjà ce cas.
 */
export function quelFossile(
  graine: number,
  fossiles: readonly Fossile[],
  entier: boolean,
): TrouvailleDeFossile | null {
  if (fossiles.length === 0) return null;

  //  LA GRAINE FILLE : `<graine>:fossile`. La fouille a déjà consommé sa
  //  propre suite pour choisir la tranche ; repartir de la même ici
  //  ferait dépendre l'espèce de la position dans la tranche, donc les
  //  fossiles entiers et les morceaux ne seraient pas les mêmes espèces.
  const suite = suiteAleatoire(graineDepuis(`${graine}:fossile`));
  const fossile = fossiles[entreBornes(suite(), 0, fossiles.length - 1)];
  return {
    genre: entier ? "entier" : "morceau",
    fossile,
    objetId: entier ? fossile.id : fossile.morceauId,
  };
}

/** Ce que des morceaux donnent : des fossiles entiers, et un reste.
 *
 *  Le reste est rendu, il ne disparaît pas : un joueur qui a deux
 *  morceaux les garde, et sa fouille suivante peut compléter. */
export function assembler(
  morceaux: number,
  regles: ReglesDeFossile = REGLES_PAR_DEFAUT,
): { readonly entiers: number; readonly reste: number } {
  if (!Number.isInteger(morceaux) || morceaux <= 0) return { entiers: 0, reste: 0 };
  const par = regles.morceauxParFossile;
  return { entiers: Math.floor(morceaux / par), reste: morceaux % par };
}

/*  ── CE QUE LE LABORATOIRE RÉVEILLE ────────────────────────────────

    « Tu lanceras ce qui faut pour déterminer le sexe et si le pokémon
    est chromatique ou non. » — 3 décembre 2026.

    LE TIRAGE VIT ICI, ET PAS EN SQL. C'est la règle que la 0103 a
    posée et que la 0086 avait posée avant elle pour la capture : un
    `random()` dans une fonction PostgreSQL ferait un second
    générateur, qu'aucun essai ne surveille et qu'aucune contestation
    ne peut rejouer.

    LA GRAINE EST L'ANALYSE. Pas le message, pas le joueur : c'est
    l'analyse qui donne le pokémon, et son identifiant ne change
    jamais. Deux passages de la relève sur la même analyse — ce qui
    arrive dès qu'une annonce rate — tirent donc le même sexe. Le
    verdict est gardé depuis la 0017, donc le second tirage n'est
    même pas regardé ; mais s'il différait, on ne saurait plus lequel
    est vrai.

    L'ORDRE EST UN CONTRAT, comme à la rencontre : éclat, puis sexe,
    puis talent. Aucun fossile n'a encore été réveillé sur le forum,
    donc rien n'est à préserver aujourd'hui — mais à partir du
    premier, glisser un tirage devant les autres changerait tout ce
    qui a déjà été joué, et c'est exactement la faute que
    `rencontre.ts` documente.

    ON TIRE L'ÉCLAT MÊME SANS TRAITS, pour la même raison qu'à la
    rencontre : ne pas consommer la valeur quand on ne connaît pas
    l'espèce rendrait la suite dépendante de l'état de
    `data/genres.json`. */
export type Reveil = {
  readonly chromatique: boolean;
  readonly sexe: Sexe;
  /** `0` quand l'espèce n'a aucun talent connu : la base y lit « pas
   *  de talent », exactement comme à la capture. */
  readonly talentId: number;
};

export function reveiller(analyseId: string, traits: TraitsDEspece | null): Reveil {
  const suite = suiteAleatoire(graineDepuis(`analyse:${analyseId}`));
  const chromatique = suite() < CHANCE_CHROMATIQUE;
  const pourLeSexe = suite();
  const pourLeTalent = suite();
  return {
    chromatique,
    sexe: traits === null ? "inconnu" : tirerLeSexe(traits.tauxDeGenre, pourLeSexe),
    talentId: traits === null ? 0 : tirerLeTalent(traits.talents, pourLeTalent),
  };
}

/*  ── CE QUE LE PANIER DEMANDE, LU PAR LA RELÈVE ─────────────────────

    « Fossile : comment on en ramène plusieurs à la vie en même
    temps ? » — et la réponse a été un panier, le 8 décembre.

    LE PANIER ÉCRIT UN MARQUEUR DANS LE MESSAGE :

        [[WM-FOSSILE:ambre:morceaux|oiseau:entier;dragon:morceaux]]

    `|` sépare deux demandes sans rapport, `;` joint LES DEUX MOITIÉS
    D'UNE MÊME DEMANDE — les quatre fossiles de Galar, qui ne
    réveillent rien seuls. La distinction compte ici et pas dans le
    navigateur : la carte dessine une vignette par fossile dans les
    deux cas, alors que la relève doit ouvrir UNE analyse pour une
    paire et DEUX pour deux demandes.

    POURQUOI LA GRAMMAIRE VIT DANS LE DOMAINE. Elle est écrite par le
    navigateur et relue par la relève, à des mois d'intervalle, sur
    des messages déjà postés. Deux lectures séparées de la même
    grammaire finiraient par se séparer — et ce jour-là, c'est le
    message du joueur qui aurait raison contre nous.

    ON NE VALIDE PAS LES PAIRES ICI. `demander_une_analyse` le fait
    déjà en SQL, avec la table `fossile_paire` : elle refuse
    `PAIRE_INCONNUE` et `MOITIE_SEULE` et rend la phrase à afficher.
    Le redire ici ferait une deuxième vérité à tenir d'accord. */

/** Une moitié demandée : quel fossile, et ce qu'on sort du sac. */
export type MoitieDemandee = {
  readonly clef: string;
  readonly avecQuoi: "entier" | "morceaux";
};

/** Une demande du panier : une moitié, ou deux pour une paire.
 *
 *  `rang` est sa place dans le marqueur, à partir de 1. **Il n'est pas
 *  décoratif** : c'est lui qui rend la relève idempotente. Un message
 *  relu au passage suivant — ce qui arrive dès qu'une annonce rate —
 *  retrouve ses demandes au même rang, donc ne crée pas de doublon,
 *  et ça marche même quand le joueur demande deux fois le même
 *  fossile dans le même message. */
export type DemandeDeReveil = {
  readonly rang: number;
  readonly moities: readonly MoitieDemandee[];
};

/** Ce que la relève tire d'un message.
 *
 *  `ecartees` n'est pas un détail : une demande mal formée est écartée
 *  et NOMMÉE, pour que le journal de la relève le dise. Les jeter en
 *  silence laisserait un joueur devant un message sans réponse, sans
 *  que personne sache pourquoi. */
export type LectureDuMarqueur = {
  readonly demandes: readonly DemandeDeReveil[];
  readonly ecartees: readonly string[];
};

const MARQUEUR_DE_REVEIL = /\[\[WM-FOSSILE:([^\]]+)\]\]/;

/** Le plafond du panier, le même que celui du navigateur.
 *
 *  Un message en portant plus a été écrit à la main. On en garde
 *  quinze et on dit qu'on a coupé : accepter sans limite ferait d'un
 *  seul message un passage de relève entier. */
export const REVEILS_MAX = 15;

/** Le marqueur posé dans un message, entier et tel quel, ou `null`.
 *
 *  ── POURQUOI L'ADAPTATEUR NE LE CHERCHE PAS LUI-MÊME ────────────────
 *
 *  Le HTML s'arrête dans la couche Forumactif : elle ne doit pas rendre
 *  un corps de message à la couche application. Il lui faut donc
 *  extraire le marqueur, et la tentation est d'y recopier l'expression.
 *  Deux copies d'un même motif finissent toujours par diverger, et
 *  celle qui diverge ici ferait disparaître des demandes de joueurs
 *  sans rien dire. Une seule expression, exportée. */
export function marqueurDeReveilPose(corps: string): string | null {
  const m = MARQUEUR_DE_REVEIL.exec(corps);
  return m === null ? null : m[0];
}

/** Lit le marqueur d'un message, ou rend `null` s'il n'y en a pas.
 *
 *  `null` est le cas NORMAL et de très loin le plus fréquent : la
 *  plupart des messages du sujet ne sont pas des demandes. */
export function lireLeMarqueurDeReveil(texte: string): LectureDuMarqueur | null {
  const m = MARQUEUR_DE_REVEIL.exec(texte);
  if (m === null) return null;

  const demandes: DemandeDeReveil[] = [];
  const ecartees: string[] = [];
  const parts = m[1].split("|");

  for (const [i, part] of parts.entries()) {
    if (demandes.length >= REVEILS_MAX) {
      ecartees.push(`demande ${i + 1} : au-delà des ${REVEILS_MAX} du panier`);
      continue;
    }
    const moities: MoitieDemandee[] = [];
    let bancale = false;
    for (const moitie of part.split(";")) {
      const [clef, quoi] = moitie.split(":");
      if (
        clef === undefined || clef === "" ||
        (quoi !== "entier" && quoi !== "morceaux")
      ) {
        ecartees.push(`demande ${i + 1} : « ${part} » ne se lit pas`);
        bancale = true;
        break;
      }
      moities.push({ clef, avecQuoi: quoi });
    }
    if (bancale) continue;
    //  TROIS MOITIÉS N'EXISTENT PAS : la table n'a que des paires.
    if (moities.length === 0 || moities.length > 2) {
      ecartees.push(`demande ${i + 1} : ${moities.length} moitié(s), il en faut une ou deux`);
      continue;
    }
    demandes.push({ rang: demandes.length + 1, moities });
  }

  return { demandes, ecartees };
}

/** Les objets du sac que la demande met sur la table.
 *
 *  `null` quand une clef n'est pas au catalogue : la table du dépôt a
 *  changé sous un message déjà posté, et c'est au journal de le dire,
 *  pas à la relève de deviner. */
export function objetsDuReveil(
  demande: DemandeDeReveil,
  table: readonly Fossile[],
): { readonly objetId: number; readonly objetId2: number | null } | null {
  const ids: number[] = [];
  for (const moitie of demande.moities) {
    const f = table.find((x) => x.clef === moitie.clef);
    if (f === undefined) return null;
    ids.push(moitie.avecQuoi === "entier" ? f.id : f.morceauId);
  }
  return { objetId: ids[0], objetId2: ids[1] ?? null };
}
