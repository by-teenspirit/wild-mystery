// ════════════════════════════════════════════════════════════════════
//  src/application/poster-les-pensions.ts
//
//  Publier l'accusé de réception du Maître du Jeu, sous le message du
//  joueur qui a déposé, pris, repris ou ouvert.
//
//  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste après
//  le message d'un joueur simplement pour l'informer que sa demande a
//  bien été prise en compte. Mais la pension l'accepte toute seule. »
//  — 7 décembre 2026.
//
//  ── LA MÊME FORME QUE `poster-les-fouilles.ts` ──────────────────────
//
//  Et sans chercher à factoriser les quatre files : inscrire le dépôt
//  est le point de non-retour, poster est une tâche qu'on repasse. Un
//  joueur dont le message ne part pas garde son dépôt — il est en base,
//  l'horloge tourne — et le Maître du Jeu passe au tour suivant.
//
//  **Reposter est sans danger** : l'adaptateur de publication pose un
//  marqueur dans chaque message et, quand un envoi échoue sans réponse,
//  relit le sujet pour voir si son marqueur y est. Le code dérive du
//  MESSAGE du joueur, donc un reposté porte le même marqueur.
// ════════════════════════════════════════════════════════════════════

import type {
  JournalDeReleve,
  PensionsEnAttente,
  PosteurSurForum,
  Signataire,
} from "./ports.ts";
import { codeDepuisEmpreinte } from "../domaine/code.ts";
import { GESTES, redigerLaPension } from "./message-de-pension.ts";

export const TACHE = "pensions";

/** Au-delà, on arrête de réessayer en silence : un message qui a échoué
 *  dix fois ne passera pas à la onzième sans intervention — sujet
 *  verrouillé, supprimé, ou compte de publication bloqué. Il reste en
 *  file, mais il est signalé à chaque passage. */
export const ESSAIS_AVANT_DE_CRIER = 10;

export type PensionPubliee = {
  readonly sujetId: number;
  /** Le message du joueur, celui qui a demandé. */
  readonly pensionMessageId: number;
  /** Le message du Maître du Jeu, celui qu'on vient de poster. */
  readonly messageId: number;
};

export type PensionsDuPassage = {
  readonly publiees: readonly PensionPubliee[];
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class PosterLesPensions {
  constructor(
    private readonly file: PensionsEnAttente,
    private readonly forum: PosteurSurForum,
    private readonly signataire: Signataire,
    private readonly journal: JournalDeReleve,
    private readonly combien = 10,
    /** La racine du dépôt, pour le sprite du pensionnaire.
     *
     *  APRÈS `combien`, ET C'EST VOULU : une dizaine d'essais
     *  construisent cette classe sans elle, et la glisser avant aurait
     *  fait lire un nombre comme une racine à l'exécution — la faute
     *  exacte qu'on a faite sur le posteur de fouilles.
     *
     *  `null` LAISSE LE MESSAGE SANS IMAGE, c'est-à-dire l'état
     *  d'avant le 17 décembre. */
    private readonly racineDuDepot: string | null = null,
  ) {}

  async executer(): Promise<PensionsDuPassage> {
    const publiees: PensionPubliee[] = [];
    const erreurs: string[] = [];

    for (const p of await this.file.aPoster(this.combien)) {
      try {
        //  ── UN GESTE QU'ON NE SAIT PAS ÉCRIRE RESTE EN FILE ────────
        //
        //  Plutôt qu'un message vide posté dans le sujet. Ça arrive
        //  dans un seul cas : la base a une migration en avance sur la
        //  fonction Edge. Le jour où elle rattrape, l'accusé part.
        if (!(GESTES as readonly string[]).includes(p.quoi)) {
          erreurs.push(
            `pension du sujet ${p.sujetId} : « ${p.quoi} » n'est pas un geste ` +
              `que cette relève sait écrire`,
          );
          continue;
        }
        //  LE CODE EST DÉRIVÉ DU MESSAGE DU JOUEUR, donc stable. Un
        //  reposté après incident porte le même code que celui qui
        //  n'était pas parti — sans ça, le marqueur de l'adaptateur ne
        //  reconnaîtrait pas son propre message et on en publierait
        //  deux sous le même message de joueur.
        const code = codeDepuisEmpreinte(
          await this.signataire.empreinte(`pension|${p.messageId}`),
        );
        const messageId = await this.forum.repondre(
          p.sujetId,
          p.mentionne,
          redigerLaPension(p, this.racineDuDepot),
          code,
        );
        await this.file.postee(p.messageId, messageId);
        publiees.push({
          sujetId: p.sujetId,
          pensionMessageId: p.messageId,
          messageId,
        });
      } catch (e) {
        //  Un accusé qui ne part pas n'empêche pas les autres : le
        //  forum peut refuser un sujet verrouillé et accepter le
        //  suivant.
        const essais = await this.file.echouee(p.messageId, raison(e));
        const cri = essais >= ESSAIS_AVANT_DE_CRIER
          ? ` — ${essais} essais, ça ne passera pas tout seul, il faut regarder`
          : "";
        erreurs.push(`pension du sujet ${p.sujetId} : ${raison(e)}${cri}`);
      }
    }

    await this.journal.noter(TACHE, publiees.length, erreurs);
    return { publiees, erreurs };
  }
}
