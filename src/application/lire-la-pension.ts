// ════════════════════════════════════════════════════════════════════
//  src/application/lire-la-pension.ts
//
//  Le comptoir de la pension : relire SON sujet, à chaque passage.
//
//  ── POURQUOI CETTE TÂCHE EXISTE ─────────────────────────────────────
//
//  « Le Maître du Jeu n'est pas passé » — 18 décembre, sur un dépôt
//  posté à 10:53 dans t1028.
//
//  MESURÉ : t1028 vit dans `/f14-samaragd`, et les curseurs de la
//  relève couvrent les forums 3, 9, 32, 34, 36, 38 et 100. f14 n'en
//  fait pas partie. La lecture des dépôts — et celle des actions
//  `confier` et `reprendre` avec elle — était accrochée à
//  `executerSur`, qui n'est appelé que sur les sujets des ZONES
//  PARCOURUES.
//
//  LE DÉPÔT EN PENSION N'A DONC JAMAIS FONCTIONNÉ DE BOUT EN BOUT,
//  quelle que soit la version du marqueur. Ce n'est pas une régression
//  du 17 décembre : c'est un chemin qui n'a jamais été branché.
//
//  ── CHAQUE COMPTOIR SAIT OÙ IL EST, SAUF CELUI-CI ───────────────────
//
//  Le laboratoire a `laboratoires()`, la boutique a `comptoirs()`, le
//  carnet a son sujet. Les trois ont une tâche dédiée qui lit LEUR
//  sujet avec LEUR curseur. La pension était le seul comptoir à
//  dépendre du balayage des zones — et le seul à ne pas marcher.
//
//  ── CE QU'ELLE NE FAIT PAS ──────────────────────────────────────────
//
//  Elle ne relit pas les gérances de joueurs : `pensions_a_relire()`
//  ne rend que la pension publique (0128). C'est un choix du
//  18 décembre, et il tient en un `where` à retirer le jour voulu —
//  cette tâche-ci boucle déjà sur plusieurs sujets.
// ════════════════════════════════════════════════════════════════════

import type { CurseurDeSujet, ZoneSauvage } from "./ports.ts";
import type { BilanDeLecture } from "./lire-les-nouveaux-messages.ts";

/** Où lire. La liste vient de la base, jamais d'un réglage : un sujet
 *  de pension se ferme et s'ouvre, et un numéro écrit dans un secret
 *  survivrait à sa fermeture. */
export interface SujetsDePension {
  sujets(): Promise<readonly number[]>;
}

/** Lire un sujet, et dire ce qu'on y a fait.
 *
 *  ── POURQUOI UN PORT, ET PAS LA CLASSE ──────────────────────────────
 *
 *  `LireLesNouveauxMessages` prend DOUZE dépendances. Cette tâche-ci
 *  n'appelle qu'une de ses méthodes. Dépendre de la classe entière
 *  obligerait tout essai à monter les douze — ou à mentir sur les types
 *  par un transtypage de complaisance, ce que le garde-fou refuse à
 *  juste titre : « un test qui ment sur les types ne teste rien ».
 *
 *  La classe satisfait ce port par sa seule forme : rien à déclarer de
 *  son côté, et le câblage de la fonction Edge ne change pas. */
export interface LectureDUnSujet {
  executerSur(
    zone: ZoneSauvage | null,
    sujetId: number,
    depuisMessageId: number,
  ): Promise<BilanDeLecture>;
}

export type BilanDeLaPension = {
  /** Combien de sujets ont été relus sans incident. */
  readonly sujets: number;
  /** Combien d'actions et de dépôts ont été inscrits. */
  readonly traitees: number;
  readonly erreurs: readonly string[];
};

export class LireLaPension {
  constructor(
    private readonly ou: SujetsDePension,
    private readonly messages: LectureDUnSujet,
    private readonly curseur: CurseurDeSujet,
  ) {}

  async passer(): Promise<BilanDeLaPension> {
    let sujets = 0;
    let traitees = 0;
    const erreurs: string[] = [];

    let liste: readonly number[];
    try {
      liste = await this.ou.sujets();
    } catch (e) {
      //  NE PAS SAVOIR OÙ LIRE N'EST PAS LIRE ZÉRO MESSAGE, et c'est
      //  toute la différence : la première est une panne, la seconde
      //  un sujet calme. C'est la leçon du 17 décembre, où un sujet
      //  sauté ressemblait à un sujet sans rien de neuf.
      return {
        sujets: 0,
        traitees: 0,
        erreurs: [`pension : liste des sujets illisible — ${raison(e)}`],
      };
    }

    for (const sujetId of liste) {
      try {
        const depuis = await this.curseur.ou(sujetId);
        /*  `null` POUR LA ZONE : ce sujet n'en est pas une. Les
            actions de pension n'en ont pas besoin, et un `fouiller`
            écrit à la main y sera refusé avec sa raison. */
        const bilan = await this.messages.executerSur(null, sujetId, depuis);
        traitees += bilan.traitees;
        erreurs.push(...bilan.erreurs);

        /*  LE CURSEUR N'AVANCE QUE SI LE PASSAGE S'EST BIEN PASSÉ.
            Avancer malgré une erreur sauterait définitivement le
            message qui a échoué — c'est la règle que `ParcourirLesZones`
            s'est donnée le 19 novembre, et elle vaut ici pour la même
            raison : un dépôt perdu ne se repose pas. */
        if (bilan.erreurs.length === 0 && bilan.dernierLu > depuis) {
          await this.curseur.avance(sujetId, bilan.dernierLu);
        }
        sujets += 1;
      } catch (e) {
        //  UN SUJET QUI TOMBE N'EMPORTE PAS LES AUTRES. Il n'y en a
        //  qu'un aujourd'hui, et c'est justement pour ça qu'on l'écrit
        //  maintenant : le jour où les gérances s'ouvriront, la
        //  première qui casse ne doit pas fermer la pension publique.
        erreurs.push(`pension t${sujetId} : ${raison(e)}`);
      }
    }

    return { sujets, traitees, erreurs };
  }
}

function raison(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
