// ════════════════════════════════════════════════════════════════════
//  src/application/poster-les-fouilles.ts
//
//  Publier la réponse d'une fouille, sous le message qui l'a demandée.
//
//  « La fouille ne fonctionne pas » — 3 décembre. Elle fonctionnait :
//  elle ne disait rien. La recherche poste sa carte tout de suite, le
//  combat aussi ; la fouille était la seule des trois à se taire, et
//  son gain n'apparaissait qu'au bilan, à la clôture du sujet.
//
//  LA MÊME FORME QUE `poster-les-rencontres.ts` ET `poster-les-tours.ts`,
//  sans chercher à factoriser les trois : inscrire la fouille est le
//  point de non-retour, poster est une tâche qu'on repasse. Un joueur
//  dont le message ne part pas garde son gain — il est au registre — et
//  le message part au passage suivant.
//
//  **Reposter est sans danger** : l'adaptateur de publication pose un
//  marqueur dans chaque message et, quand un envoi échoue sans réponse,
//  relit le sujet pour voir si son marqueur y est. Le code dérive du
//  MESSAGE du joueur, donc un reposté porte le même marqueur.
// ════════════════════════════════════════════════════════════════════

import type {
  FouillesEnAttente,
  JournalDeReleve,
  PosteurSurForum,
  Signataire,
  VignettesDObjets,
} from "./ports.ts";
import { codeDepuisEmpreinte } from "../domaine/code.ts";
import { redigerLaFouille } from "./message-de-fouille.ts";
import type { CarteDesVignettes } from "./vignette-objet.ts";

export const TACHE = "fouilles";

/** Au-delà, on arrête de réessayer en silence : un message qui a échoué
 *  dix fois ne passera pas à la onzième sans intervention — sujet
 *  verrouillé, supprimé, ou compte de publication bloqué. Il reste en
 *  file, mais il est signalé à chaque passage. */
export const ESSAIS_AVANT_DE_CRIER = 10;

export type FouillePubliee = {
  readonly sujetId: number;
  /** Le message du joueur, celui qui a fouillé. */
  readonly fouilleMessageId: number;
  /** Le message du Maître du Jeu, celui qu'on vient de poster. */
  readonly messageId: number;
};

export type FouillesDuPassage = {
  readonly publiees: readonly FouillePubliee[];
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class PosterLesFouilles {
  constructor(
    private readonly file: FouillesEnAttente,
    private readonly forum: PosteurSurForum,
    private readonly signataire: Signataire,
    private readonly journal: JournalDeReleve,
    private readonly combien = 10,
    /** La carte des vignettes d'objets, pour le sprite de ce qu'on
     *  trouve au sol. `null` — ou un chargement qui échoue — donne un
     *  message sans image, et c'est tout : une fouille ne doit pas
     *  rester en file parce qu'une illustration manque.
     *
     *  EN DERNIER, APRÈS `combien`. Mis avant, il décalait les appels
     *  qui passaient déjà `combien` en cinquième position — et le
     *  compilateur l'a dit tout de suite, ce qui vaut mieux qu'un
     *  nombre lu comme une carte de vignettes à l'exécution. */
    private readonly vignettes: VignettesDObjets | null = null,
  ) {}

  async executer(): Promise<FouillesDuPassage> {
    const publiees: FouillePubliee[] = [];
    const erreurs: string[] = [];

    //  UNE SEULE FOIS PAR PASSAGE, et jamais au prix d'une fouille.
    //  La carte sert à toutes les fouilles du lot ; la charger par
    //  fouille serait dix requêtes pour un fichier qui ne bouge pas.
    //  Et si elle ne se charge pas, on poste sans image : un message
    //  sans sprite vaut mieux qu'une fouille qui reste en file.
    let carte: CarteDesVignettes | null = null;
    try {
      carte = this.vignettes === null ? null : await this.vignettes.carte();
    } catch {
      carte = null;
    }

    for (const f of await this.file.aPoster(this.combien)) {
      try {
        //  LE CODE EST DÉRIVÉ DU MESSAGE DU JOUEUR, donc stable. Un
        //  reposté après incident porte le même code que celui qui
        //  n'était pas parti — sans ça, le marqueur de l'adaptateur ne
        //  reconnaîtrait pas son propre message et on en publierait
        //  deux sous le même message de joueur.
        const code = codeDepuisEmpreinte(
          await this.signataire.empreinte(`fouille|${f.messageId}`),
        );
        const messageId = await this.forum.repondre(
          f.sujetId,
          f.mentionne,
          redigerLaFouille(f, carte),
          code,
        );
        await this.file.postee(f.messageId, messageId);
        publiees.push({
          sujetId: f.sujetId,
          fouilleMessageId: f.messageId,
          messageId,
        });
      } catch (e) {
        //  Une fouille qui ne part pas n'empêche pas les autres : le
        //  forum peut refuser un sujet verrouillé et accepter le
        //  suivant.
        const essais = await this.file.echouee(f.messageId, raison(e));
        const cri = essais >= ESSAIS_AVANT_DE_CRIER
          ? ` — ${essais} essais, ça ne passera pas tout seul, il faut regarder`
          : "";
        erreurs.push(`fouille du sujet ${f.sujetId} : ${raison(e)}${cri}`);
      }
    }

    await this.journal.noter(TACHE, publiees.length, erreurs);
    return { publiees, erreurs };
  }
}
