// ════════════════════════════════════════════════════════════════════
//  src/domaine/horaire-de-releve.ts
//
//  QUAND PASSE LA PROCHAINE RELÈVE ?
//
//  C'est la seule question qu'un joueur se pose après avoir cliqué sur
//  « Fouiller la zone ». Il a posté, il ne se passe rien, et rien ne lui
//  dit si c'est normal. Il recharge la page. Il la recharge encore.
//
//  ── POURQUOI LE CALCUL EST ICI, ET NON AU SERVEUR ───────────────────
//
//  La relève tourne sur un horaire fixe — `*/5 * * * *`, relevé dans la
//  tâche planifiée `wm-releve`. Un horaire fixe se calcule, il ne se
//  demande pas : une requête pour apprendre quelque chose que la page
//  peut déduire de l'heure serait une requête de trop, sur chaque page
//  de zone, pour tous les joueurs.
//
//  ── LE FUSEAU DU JOUEUR N'ENTRE PAS DANS LE CALCUL ──────────────────
//
//  Le cron se déclenche aux minutes multiples de cinq en UTC, et le
//  calcul se fait en millisecondes depuis l'époque — qui commence à une
//  minute ronde. Tout multiple de cinq minutes depuis l'époque est donc
//  une minute multiple de cinq en UTC, où que soit le lecteur.
//
//  Reste l'horloge de la machine : si elle retarde d'une minute,
//  l'annonce retardera d'autant. C'est acceptable pour un compte à
//  rebours de confort — rien ici ne décide de quoi que ce soit.
//
//  ── ON ANNONCE LE PASSAGE, PAS LA RÉPONSE ───────────────────────────
//
//  La relève se déclenche à la minute juste et met quelques secondes à
//  travailler : 08:00:05, 08:05:06, 08:00:07 au journal. Le message du
//  joueur arrive donc un peu APRÈS le compte à rebours. Le dire est
//  plus honnête que de tricher en ajoutant dix secondes : un joueur qui
//  voit « maintenant » et rien d'autre se demande si c'est cassé.
// ════════════════════════════════════════════════════════════════════

/** Toutes les cinq minutes, aux minutes multiples de cinq. */
export const MINUTES_ENTRE_DEUX_RELEVES = 5;

const PAS = MINUTES_ENTRE_DEUX_RELEVES * 60_000;

/** Le moment du prochain passage, en millisecondes depuis l'époque.
 *
 *  ── DE L'ARITHMÉTIQUE, ET PAS UNE `Date` ────────────────────────────
 *
 *  Première version : `new Date(…)`, `setMinutes`, `setSeconds`. Le
 *  garde-fou n° 4 l'a refusée — « le domaine ne touche ni au monde, ni
 *  au réseau, ni à l'horloge » — et il avait raison même si la valeur
 *  entrait par l'appelant : une règle qui distingue `new Date(t)` de
 *  `new Date()` ne tiendrait pas longtemps.
 *
 *  Le calcul y gagne. L'époque commence à une minute ronde, donc tout
 *  multiple de cinq minutes depuis l'époque EST une minute multiple de
 *  cinq en UTC — ce qui est exactement l'heure du cron. Plus de
 *  question de fuseau, plus de minuit à passer, plus de changement
 *  d'heure : une division.
 *
 *  UN PASSAGE PILE À L'HEURE COMPTE POUR LE SUIVANT. À 09:05:00 tout
 *  rond, le passage de 09:05 commence : il a relevé le dernier
 *  identifiant avant de démarrer et ne lira pas un message posté à
 *  cette seconde-là. Annoncer « maintenant » promettrait une réponse
 *  qui n'arrive qu'au tour d'après — d'où `floor(t / PAS) * PAS + PAS`,
 *  qui avance même quand `t` tombe juste. */
export function prochaineReleve(maintenant: number): number {
  return Math.floor(maintenant / PAS) * PAS + PAS;
}

/** Ce qu'il reste avant le prochain passage, en millisecondes.
 *
 *  Jamais négatif : une horloge qui saute en arrière rendrait sinon un
 *  compte à rebours qui remonte, ce qu'aucune explication ne rattrape. */
export function restantAvantLaReleve(maintenant: number): number {
  return Math.max(0, prochaineReleve(maintenant) - maintenant);
}

/** « 3 min 12 s », « 47 s », « 5 min ».
 *
 *  PAS DE ZÉRO DE REMPLISSAGE ni de deux-points : ce n'est pas un
 *  chronomètre, c'est une phrase. « 3:07 » se lit comme une durée de
 *  course ; « 3 min 7 s » se lit comme une attente.
 *
 *  Les secondes disparaissent quand elles sont nulles, parce que
 *  « 5 min 0 s » est une façon compliquée d'écrire « 5 min ». */
export function direLeRestant(millisecondes: number): string {
  const total = Math.max(0, Math.ceil(millisecondes / 1000));
  const minutes = Math.floor(total / 60);
  const secondes = total % 60;
  if (minutes === 0) return `${secondes} s`;
  if (secondes === 0) return `${minutes} min`;
  return `${minutes} min ${secondes} s`;
}
