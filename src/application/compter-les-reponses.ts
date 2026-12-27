// ════════════════════════════════════════════════════════════════════
//  src/application/compter-les-reponses.ts — tâche « reponses » de la relève
//
//  Compte les réponses de RP d'au moins trois cents mots, pour les
//  paliers (0185).
//
//  ELLE LIT PEU À LA FOIS. La base donne les sujets du tableau des RP qui
//  ont du neuf, dix au plus par passage : le jour où elle part de zéro,
//  elle rattrape l'histoire du forum en quelques heures sans lui
//  demander cent pages d'un coup. Ensuite, elle n'a presque rien à lire.
//
//  RELIRE NE RECOMPTE RIEN : la clef est le numéro du message.
// ════════════════════════════════════════════════════════════════════
import { MOTS_D_UNE_REPONSE, motsDuMessage } from "../domaine/reponse-de-rp.ts";
import type {
  CurseurDeSujet,
  JournalDeReleve,
  LecteurDeSujetEntier,
  ReponsesDeRp,
} from "./ports.ts";

export const TACHE = "reponses";
export const SUJETS_PAR_PASSAGE = 10;
/** Son curseur est à elle, loin de ceux des autres tâches. Le même nombre
 *  est dans `rp_a_compter`. */
export const DECALAGE_DES_REPONSES = 3_000_000;

export type PassageDesReponses = {
  readonly sujets: number;
  readonly comptees: number;
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class CompterLesReponses {
  constructor(
    private readonly forum: LecteurDeSujetEntier,
    private readonly reponses: ReponsesDeRp,
    private readonly curseur: CurseurDeSujet,
    private readonly journal: JournalDeReleve,
  ) {}

  async executer(): Promise<PassageDesReponses> {
    const erreurs: string[] = [];
    let sujets = 0;
    let comptees = 0;
    try {
      for (const s of await this.reponses.aCompter(SUJETS_PAR_PASSAGE)) {
        try {
          const lus = await this.forum.messagesDuSujet(s.sujetId, s.depuis);
          const longues = lus
            .map((m) => ({ id: m.id, auteurId: m.auteurId, mots: motsDuMessage(m.corps) }))
            .filter((m) => m.mots >= MOTS_D_UNE_REPONSE);
          if (longues.length > 0) comptees += await this.reponses.noter(s.sujetId, longues);
          //  JUSQU'AU DERNIER QUE LE TABLEAU CONNAÎT, même s'il a été
          //  supprimé depuis : sans ça, le sujet reviendrait à chaque passage.
          await this.curseur.avance(
            DECALAGE_DES_REPONSES + s.sujetId,
            Math.max(s.dernier, ...lus.map((m) => m.id)),
          );
          sujets += 1;
        } catch (e) {
          erreurs.push(`reponses : t${s.sujetId} — ${raison(e)}`);
        }
      }
    } catch (e) {
      erreurs.push(`reponses : ${raison(e)}`);
    }
    try {
      await this.journal.noter(TACHE, comptees, erreurs);
    } catch (e) {
      erreurs.push(`reponses : passage non journalisé — ${raison(e)}`);
    }
    return { sujets, comptees, erreurs };
  }
}
