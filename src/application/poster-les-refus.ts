// ════════════════════════════════════════════════════════════════════
//  src/application/poster-les-refus.ts
//
//  Publier la raison d'un refus, sous le message qui l'a provoqué.
//
//  « Le refus existe déjà côté application, mais il part dans une
//  ligne d'erreur que personne ne lit — même famille que la fouille.
//  Il faudra qu'il se voie. » — 3 décembre.
//
//  LA MÊME FORME QUE `poster-les-fouilles.ts`, sans chercher à
//  factoriser les quatre files : inscrire le refus est le point de
//  non-retour, poster est une tâche qu'on repasse. Un joueur dont le
//  message ne part pas garde son refus — il est en file — et le
//  message part au passage suivant.
//
//  **Reposter est sans danger** : l'adaptateur de publication pose un
//  marqueur dans chaque message et, quand un envoi échoue sans
//  réponse, relit le sujet pour voir si son marqueur y est. Le code
//  dérive du MESSAGE du joueur, donc un reposté porte le même
//  marqueur.
// ════════════════════════════════════════════════════════════════════

import type {
  JournalDeReleve,
  PosteurSurForum,
  RefusEnAttenteFile,
  Signataire,
} from "./ports.ts";
import { codeDepuisEmpreinte } from "../domaine/code.ts";
import { redigerLeRefus } from "./message-de-refus.ts";

export const TACHE = "refus";

/** Au-delà, on arrête de réessayer en silence : un message qui a
 *  échoué dix fois ne passera pas à la onzième sans intervention —
 *  sujet verrouillé, supprimé, ou compte de publication bloqué. */
export const ESSAIS_AVANT_DE_CRIER = 10;

export type RefusPublie = {
  readonly sujetId: number;
  /** Le message du joueur, celui qui a été refusé. */
  readonly refusMessageId: number;
  /** Le message du Maître du Jeu, celui qu'on vient de poster. */
  readonly messageId: number;
};

export type RefusDuPassage = {
  readonly publies: readonly RefusPublie[];
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class PosterLesRefus {
  constructor(
    private readonly file: RefusEnAttenteFile,
    private readonly forum: PosteurSurForum,
    private readonly signataire: Signataire,
    private readonly journal: JournalDeReleve,
    private readonly combien = 10,
  ) {}

  async executer(): Promise<RefusDuPassage> {
    const publies: RefusPublie[] = [];
    const erreurs: string[] = [];

    for (const r of await this.file.aPoster(this.combien)) {
      try {
        //  LE CODE EST DÉRIVÉ DU MESSAGE DU JOUEUR, donc stable. Un
        //  reposté après incident porte le même code que celui qui
        //  n'était pas parti — sans ça, le marqueur de l'adaptateur
        //  ne reconnaîtrait pas son propre message et on en publierait
        //  deux sous le même message de joueur.
        const code = codeDepuisEmpreinte(
          await this.signataire.empreinte(`refus|${r.messageId}`),
        );
        const messageId = await this.forum.repondre(
          r.sujetId,
          r.mentionne,
          redigerLeRefus(r),
          code,
        );
        await this.file.postee(r.messageId, messageId);
        publies.push({ sujetId: r.sujetId, refusMessageId: r.messageId, messageId });
      } catch (e) {
        //  Un refus qui ne part pas n'empêche pas les autres : le
        //  forum peut refuser un sujet verrouillé et accepter le
        //  suivant.
        const essais = await this.file.echouee(r.messageId, raison(e));
        const cri = essais >= ESSAIS_AVANT_DE_CRIER
          ? ` — ${essais} essais, ça ne passera pas tout seul, il faut regarder`
          : "";
        erreurs.push(`refus du sujet ${r.sujetId} : ${raison(e)}${cri}`);
      }
    }

    await this.journal.noter(TACHE, publies.length, erreurs);
    return { publies, erreurs };
  }
}
