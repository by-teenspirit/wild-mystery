// ════════════════════════════════════════════════════════════════════
//  src/application/compter-l-entraide.ts — tâche « entraide » de la relève
//
//  Trois sujets, une fois par heure : l'aide à la création (qui a aidé
//  qui), Demandes et FAQ & suggestions (qui a proposé quelque chose).
//
//  ELLE NE DÉCERNE RIEN : elle note ce qu'elle a lu, et la tâche des
//  médailles compte (0179).
//
//  SON CURSEUR EST À ELLE. Une autre tâche pourrait un jour lire ces
//  sujets pour autre chose ; deux tâches sur un même curseur se
//  voleraient les messages.
// ════════════════════════════════════════════════════════════════════
import { CADENCE_EN_SECONDES } from "../domaine/etat-de-la-releve.ts";
import {
  demandeDeLAide,
  LONGUEUR_D_UNE_AIDE,
  LONGUEUR_D_UNE_IDEE,
  longueurDuTexte,
  pseudosCites,
  SUJET_D_AIDE,
  SUJETS_DES_IDEES,
} from "../domaine/entraide.ts";
import type {
  CurseurDeSujet,
  Horloge,
  JournalDeReleve,
  LecteurDeSujetEntier,
  RegistreDEntraide,
} from "./ports.ts";

export const TACHE = "entraide";

/** Les curseurs de cette tâche, loin de ceux des sujets eux-mêmes et de
 *  ceux des lieux (1 000 000 + forumId). */
export const DECALAGE_DE_L_ENTRAIDE = 2_000_000;

export type PassageDeLEntraide = {
  readonly tourne: boolean;
  readonly aides: number;
  readonly idees: number;
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class CompterLEntraide {
  constructor(
    private readonly forum: LecteurDeSujetEntier,
    private readonly registre: RegistreDEntraide,
    private readonly curseur: CurseurDeSujet,
    private readonly journal: JournalDeReleve,
    private readonly horloge: Horloge,
  ) {}

  async executer(): Promise<PassageDeLEntraide> {
    try {
      const dernier = await this.journal.dernierPassage(TACHE);
      const ecoulees = dernier === null
        ? Infinity
        : (this.horloge.maintenant().getTime() - dernier.getTime()) / 1000;
      if (ecoulees < CADENCE_EN_SECONDES[TACHE]) {
        return { tourne: false, aides: 0, idees: 0, erreurs: [] };
      }
    } catch (e) {
      return {
        tourne: false,
        aides: 0,
        idees: 0,
        erreurs: [`entraide : journal illisible, passage sauté — ${raison(e)}`],
      };
    }

    const erreurs: string[] = [];
    const aides = await this.lire(
      SUJET_D_AIDE,
      erreurs,
      (messages) =>
        this.registre.noterLAide(messages.map((m) => ({
          id: m.id,
          auteurId: m.auteurId,
          pseudo: m.auteurPseudo,
          demande: demandeDeLAide(m.corps),
          assezLong: longueurDuTexte(m.corps) >= LONGUEUR_D_UNE_AIDE,
          cite: pseudosCites(m.corps),
        }))),
    );

    //  LE JOUR EST CELUI DU PASSAGE, à l'heure de Paris : la relève lit
    //  toutes les heures, et une page de sujet ne donne pas l'heure des
    //  messages sous une forme sûre.
    const jour = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" })
      .format(this.horloge.maintenant());
    let idees = 0;
    for (const sujetId of SUJETS_DES_IDEES) {
      idees += await this.lire(sujetId, erreurs, (messages) =>
        this.registre.noterLesIdees(
          messages
            .filter((m) => longueurDuTexte(m.corps) >= LONGUEUR_D_UNE_IDEE)
            .map((m) => ({ auteurId: m.auteurId, jour })),
        ));
    }

    try {
      await this.journal.noter(TACHE, aides + idees, erreurs);
    } catch (e) {
      erreurs.push(`entraide : passage non journalisé — ${raison(e)}`);
    }
    return { tourne: true, aides, idees, erreurs };
  }

  private async lire(
    sujetId: number,
    erreurs: string[],
    noter: (m: Awaited<ReturnType<LecteurDeSujetEntier["messagesDuSujet"]>>) => Promise<number>,
  ): Promise<number> {
    try {
      const cle = DECALAGE_DE_L_ENTRAIDE + sujetId;
      const depuis = await this.curseur.ou(cle);
      const lus = [...await this.forum.messagesDuSujet(sujetId, depuis)]
        .sort((a, b) => a.id - b.id);
      if (lus.length === 0) return 0;
      //  LE PREMIER MESSAGE DU SUJET EST SON MODE D'EMPLOI. Il montre le
      //  formulaire : le compter ferait d'Arceus la première personne à
      //  aider.
      const utiles = depuis === 0 ? lus.slice(1) : lus;
      const n = utiles.length === 0 ? 0 : await noter(utiles);
      //  APRÈS L'ÉCRITURE : une base muette fait relire, et rien ne se
      //  compte deux fois.
      await this.curseur.avance(cle, lus[lus.length - 1].id);
      return n;
    } catch (e) {
      erreurs.push(`entraide : t${sujetId} — ${raison(e)}`);
      return 0;
    }
  }
}
