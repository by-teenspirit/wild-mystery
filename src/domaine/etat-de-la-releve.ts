// ════════════════════════════════════════════════════════════════════
//  src/domaine/etat-de-la-releve.ts
//  « si le MJ est bien passé » — Callista, 24 décembre 2026
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  Les 23 et 24 décembre, trois pannes se sont suivies, et les trois
//  posaient la même question : « il est pas passé ». À chaque fois la
//  réponse était déjà écrite dans `releve_journal`, et à chaque fois il
//  a fallu un aller-retour pour l'en sortir, une requête SQL à la fois.
//
//  Ce que ces trois pannes ont appris, c'est que l'information utile
//  n'est PAS « la relève a-t-elle tourné ». Elle tournait, chaque fois,
//  toutes les cinq minutes, sans une erreur visible à l'œil nu.
//
//  L'information utile, c'est **jusqu'où elle est allée**. Un passage
//  qui lève au milieu n'écrit rien pour les tâches suivantes : elles
//  gardent la date de leur dernier passage réussi, et c'est ce décalage
//  — et lui seul — qui dit où ça s'est arrêté.
//
//      18:50:07  refus       ← le passage s'arrête ici
//      18:50:06  pensions
//      18:45:12  visages     ← cinq minutes de retard : jamais atteinte
//      18:45:11  staff
//
//  Sans le décalage, ces lignes se lisent « tout va bien, zéro erreur
//  partout ». Avec, elles disent « le cycle meurt après refus ».
//
//  ── CE QUE CE FICHIER NE FAIT PAS ───────────────────────────────────
//
//  Il ne lit rien et n'écrit rien. Il prend les lignes telles que la
//  base les rend et les classe. C'est ce qui le rend essayable sans
//  base, et c'est là que le raisonnement doit vivre : la requête SQL
//  n'a aucun jugement à porter, et le navigateur non plus.

/** Une tâche de la relève, telle que la base la rend : son dernier
 *  passage réussi, ce qu'elle a traité, ce qu'elle a signalé. */
export type PassageDeTache = {
  readonly tache: string;
  /** Le dernier passage de CETTE tâche, pas du cycle. */
  readonly passeLe: Date;
  readonly traites: number;
  readonly erreurs: readonly string[];
};

/** Ce qu'on peut dire d'une tâche en regardant les autres.
 *
 *  `en-erreur` prime sur `en-retard` : une tâche qui a signalé quelque
 *  chose au dernier cycle est le point de départ de l'enquête, même si
 *  elle a aussi du retard. */
export type Verdict = "a-jour" | "en-retard" | "en-erreur";

export type TacheJugee = PassageDeTache & {
  readonly verdict: Verdict;
  /** Les secondes qui la séparent du passage le plus récent. */
  readonly retardEnSecondes: number;
  /** Nulle pour une tâche de chaque passage ; sinon, tous les combien
   *  elle tourne (`CADENCE_EN_SECONDES`). */
  readonly cadenceEnSecondes: number | null;
};

export type EtatDeLaReleve = {
  /** Le passage le plus récent, toutes tâches confondues. Nul si la
   *  relève n'a jamais rien écrit. */
  readonly dernierPassage: Date | null;
  /** Les secondes écoulées depuis, au moment du regard. */
  readonly depuisEnSecondes: number | null;
  readonly taches: readonly TacheJugee[];
  /** La première tâche du cycle qui manque à l'appel, c'est-à-dire
   *  celle devant laquelle le passage s'est arrêté. Nulle quand tout
   *  est à jour. */
  readonly sArreteDevant: string | null;
  readonly enErreur: readonly string[];
};

/*  LE SEUIL : TROIS MINUTES, ET LE CHOIX SE DÉMONTRE.
 *
 *  Deux distances existent, et il n'y a rien entre les deux :
 *
 *    · les tâches d'un MÊME passage s'étalent sur une dizaine de
 *      secondes — 18:50:05 à 18:50:14 le 23 décembre ;
 *    · une tâche qui a manqué UN passage est à cinq minutes, puisque
 *      c'est le pas du cron.
 *
 *  Le seuil doit donc tomber entre dix secondes et cinq minutes, et
 *  trois minutes laissent de la marge des deux côtés : un cycle lent ou
 *  démarré en retard ne crie pas, un cycle manqué ne passe pas.
 *
 *  J'avais d'abord écrit 450 — « un cycle et demi » — en raisonnant sur
 *  la mauvaise quantité : une tâche manquée est en retard d'UN cycle,
 *  pas d'un et demi. Avec 450, les vraies lignes du 23 décembre, où
 *  `marche` avait 298 secondes de retard, passaient pour saines. C'est
 *  l'essai qui l'a dit. */
export const RETARD_EN_SECONDES = 180;

/*  LES TÂCHES QUI NE TOURNENT PAS À CHAQUE PASSAGE.

    « La relève est rouge : le passage s'arrête devant "menage" » — 26
    décembre. Elle ne s'arrêtait pas : le ménage ne tourne qu'une fois
    par semaine, et le tableau des RP une fois par heure. Ils n'écrivent
    au journal que les fois où ils tournent, donc leur dernier passage
    est TOUJOURS en retard sur les autres, et le premier jugement les
    désignait comme la cassure du cycle.

    Leur retard n'est un retard qu'au-delà de leur propre rythme. Les
    valeurs vivent ICI, et les tâches de `src/application` les lisent :
    deux copies du même chiffre finiraient par se contredire, et ce
    tableau virerait au rouge le jour où l'une changerait seule. */
export const CADENCE_EN_SECONDES: Readonly<Record<string, number>> = {
  //  « Un tableau de RP n'est pas un fil d'actualité. »
  rp: 60 * 60,
  //  Trois sujets de service, sans urgence (0179).
  entraide: 60 * 60,
  //  « Un sujet mort depuis soixante jours n'est pas pressé. »
  menage: 7 * 24 * 60 * 60,
};

/** Classe les tâches les unes par rapport aux autres.
 *
 *  `maintenant` sert au seul « depuis combien de temps », pas au
 *  verdict : une relève entièrement à l'arrêt a toutes ses tâches
 *  d'accord entre elles, donc toutes « à jour », et c'est
 *  `depuisEnSecondes` qui le dit. Juger le retard par rapport à
 *  l'horloge ferait virer tout le tableau au rouge au premier arrêt du
 *  cron, sans désigner personne — or ici la désignation est tout. */
export function jugerLaReleve(
  passages: readonly PassageDeTache[],
  maintenant: Date,
): EtatDeLaReleve {
  if (passages.length === 0) {
    return {
      dernierPassage: null,
      depuisEnSecondes: null,
      taches: [],
      sArreteDevant: null,
      enErreur: [],
    };
  }

  /*  LA PLUS RÉCENTE, PRISE TELLE QUELLE.

      Le domaine ne construit pas de date — la règle du garde-fou, et
      elle a raison : une date fabriquée ici serait une horloge cachée
      dans du calcul pur. On garde donc l'objet que l'appelant nous a
      donné, et `recent` n'est qu'un nombre pour comparer. */
  const laPlusRecente = passages.reduce((a, b) =>
    b.passeLe.getTime() > a.passeLe.getTime() ? b : a
  );
  const recent = laPlusRecente.passeLe.getTime();
  const taches: TacheJugee[] = passages
    .map((p) => {
      const retard = Math.round((recent - p.passeLe.getTime()) / 1000);
      const cadence = CADENCE_EN_SECONDES[p.tache] ?? null;
      const verdict: Verdict = p.erreurs.length > 0
        ? "en-erreur"
        : retard > (cadence ?? 0) + RETARD_EN_SECONDES
        ? "en-retard"
        : "a-jour";
      return { ...p, verdict, retardEnSecondes: retard, cadenceEnSecondes: cadence };
    })
    //  Du plus récent au plus ancien : l'ordre du cycle, et les
    //  retardataires tombent naturellement en bas.
    .sort((a, b) => b.passeLe.getTime() - a.passeLe.getTime());

  /*  OÙ LE PASSAGE S'ARRÊTE, et pourquoi c'est la PLUS ANCIENNE.

      La tâche devant laquelle ça a levé est la première du cycle à ne
      pas avoir été atteinte. Or le dernier cycle complet, lui, les a
      toutes exécutées dans l'ordre : l'ordre du cycle se lit donc dans
      leurs horodatages, et la première du cycle est celle dont le
      dernier passage réussi est le plus ANCIEN.

          18:45:09  marche    ← première non atteinte : c'est là
          18:45:11  staff
          18:45:12  visages

      J'avais d'abord pris la plus récente — visages — ce qui désignait
      la DERNIÈRE tâche du cycle au lieu de la première, c'est-à-dire
      le bout de la chaîne au lieu de sa cassure. L'essai « LE DÉCALAGE
      DIT DEVANT QUOI LE PASSAGE S'ARRÊTE » l'a refusé. */
  //  `taches` EST TRIÉE DU PLUS RÉCENT AU PLUS ANCIEN (plus haut) : la
  //  plus ancienne des tâches en retard est donc la dernière. Un
  //  `reduce` qui la cherchait comparait des dates déjà rangées, et
  //  l'une de ses deux branches ne pouvait jamais être prise.
  const enRetard = taches.filter((t) => t.verdict === "en-retard");
  const sArreteDevant = enRetard.at(-1)?.tache ?? null;

  return {
    dernierPassage: laPlusRecente.passeLe,
    depuisEnSecondes: Math.max(
      0,
      Math.round((maintenant.getTime() - recent) / 1000),
    ),
    taches,
    sArreteDevant,
    enErreur: taches
      .filter((t) => t.verdict === "en-erreur")
      .map((t) => t.tache),
  };
}

/** « il y a 3 min », pour le panneau. Les secondes exactes n'aident
 *  personne ; savoir si c'est 3 minutes ou 5 heures, si. */
/** Une durée, sans « il y a » : « 55 min », « 2 j », « une semaine ».
 *
 *  « je comprends pas la phrase "il y a 2 jours que les autres" » — 26
 *  décembre. Le retard d'une tâche se dit maintenant « 2 j de retard »,
 *  et une cadence « toutes les heures ». */
export function dureeEnClair(secondes: number): string {
  if (secondes < 90) return "moins d'une minute";
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `${heures} h`;
  return `${Math.round(heures / 24)} j`;
}

/** Le rythme d'une tâche, en clair. */
export function cadenceEnClair(secondes: number): string {
  if (secondes === 60 * 60) return "toutes les heures";
  if (secondes === 24 * 60 * 60) return "une fois par jour";
  if (secondes === 7 * 24 * 60 * 60) return "une fois par semaine";
  return `toutes les ${dureeEnClair(secondes)}`;
}

export function depuisEnClair(secondes: number | null): string {
  if (secondes === null) return "jamais";
  if (secondes < 90) return "à l'instant";
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `il y a ${minutes} min`;
  const heures = Math.round(minutes / 60);
  if (heures < 24) return `il y a ${heures} h`;
  const jours = Math.round(heures / 24);
  return `il y a ${jours} j`;
}
