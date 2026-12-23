// ════════════════════════════════════════════════════════════════════
//  src/application/tenir-les-demandes-de-rp.ts — tâche 15 de la relève
//
//  « Y'a des personnes qui viennent chercher un rp, ce serait bien […]
//  que ça affiche leur demande dans le sujet principal. » — 23 décembre
//  2026.
//
//  Deux gestes à chaque passage :
//  · ce qui a été posté sur t311 depuis la dernière fois entre au
//    tableau ;
//  · un RP libre où quelqu'un d'autre a écrit en sort (« quelqu'un y a
//    répondu »). La clôture, elle, se lit dans la base.
//
//  Cette tâche ne poste rien. Depuis la 0154, le Maître du Jeu répond
//  juste après, dans `repondre-aux-demandes-de-rp.ts` : « c'est au
//  tableau », puis « c'est retiré ».
// ════════════════════════════════════════════════════════════════════
import type {
  CurseurDeSujet,
  JournalDeReleve,
  LecteurDesDemandesDeRp,
  RegistreDesDemandesDeRp,
  SujetsDesDemandesDeRp,
} from "./ports.ts";

export const TACHE = "partenaires";

/** Combien de RP libres on va voir par passage : une page chacun. */
export const LIBRES_PAR_PASSAGE = 10;

export type PassageDesDemandes = {
  readonly deposees: number;
  readonly illisibles: number;
  readonly rejointes: number;
  readonly erreurs: readonly string[];
};

export class TenirLesDemandesDeRp {
  constructor(
    private readonly ou: SujetsDesDemandesDeRp,
    private readonly forum: LecteurDesDemandesDeRp,
    private readonly registre: RegistreDesDemandesDeRp,
    private readonly curseur: CurseurDeSujet,
    private readonly journal: JournalDeReleve,
  ) {}

  async executer(): Promise<PassageDesDemandes> {
    let deposees = 0;
    let illisibles = 0;
    let rejointes = 0;
    const erreurs: string[] = [];

    let sujets: readonly number[] = [];
    try {
      sujets = await this.ou.sujets();
    } catch (e) {
      erreurs.push(`liste des sujets de demandes : ${raison(e)}`);
    }
    for (const sujetId of sujets) {
      try {
        const depuis = await this.curseur.ou(sujetId);
        const { demandes, dernier } = await this.forum.demandesDeRp(sujetId, depuis);
        for (const lue of [...demandes].sort((a, b) => a.messageId - b.messageId)) {
          if (lue.demande === "illisible") {
            illisibles += 1;
            continue;
          }
          if (await this.registre.deposer(sujetId, { ...lue, demande: lue.demande })) {
            deposees += 1;
          }
        }
        //  LE CURSEUR N'AVANCE QU'APRÈS LE DÉPÔT : une base qui tombe au
        //  milieu fait relire les mêmes messages, et le dépôt ignore ceux
        //  qu'il connaît déjà.
        if (dernier !== null) await this.curseur.avance(sujetId, dernier);
      } catch (e) {
        erreurs.push(`t${sujetId} : ${raison(e)}`);
      }
    }

    try {
      const libres = await this.registre.libresOuverts();
      for (const l of libres.slice(0, LIBRES_PAR_PASSAGE)) {
        try {
          const auteurs = await this.forum.auteursDuSujet(l.rpSujetId);
          if (auteurs.some((a) => a !== l.forumUserId)) {
            await this.registre.rejointe(l.messageId);
            rejointes += 1;
          }
        } catch (e) {
          erreurs.push(`RP libre t${l.rpSujetId} : ${raison(e)}`);
        }
      }
    } catch (e) {
      erreurs.push(`RP libres : ${raison(e)}`);
    }

    await this.journal.noter(TACHE, deposees + rejointes, erreurs);
    return { deposees, illisibles, rejointes, erreurs };
  }
}

function raison(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
