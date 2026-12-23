// ════════════════════════════════════════════════════════════════════
//  src/application/repondre-aux-demandes-de-rp.ts
//
//  Le Maître du Jeu répond aux demandes de RP (0154) : « c'est au
//  tableau », puis « c'est retiré ». Elle tourne juste après la tâche 15
//  (`tenir-les-demandes-de-rp.ts`), qui dépose : une demande postée
//  entre deux passages reçoit sa réponse au premier qui la voit.
//
//  À PART DE LA TÂCHE 15, et pas dedans : celle-ci lit le forum et
//  écrit la base, celle-là écrit sur le forum. Les mêler ferait qu'une
//  réponse qui ne part pas bloque le dépôt des suivantes.
//
//  ── CE QUI EST DIT EST NOTÉ APRÈS LA RÉPONSE ────────────────────────
//
//  Une réponse qui ne part pas reste à dire, et sera redemandée au
//  passage suivant. LE CODE VIENT DE LA DEMANDE ET DU MOMENT (« dépôt »
//  ou « retrait ») : une reprise porte le même, et l'adaptateur ne
//  poste pas deux fois.
// ════════════════════════════════════════════════════════════════════

import { codeDepuisEmpreinte } from "../domaine/code.ts";
import { redigerLaReponseALaDemande } from "./message-des-demandes-de-rp.ts";
import type {
  AnnoncesDesDemandesDeRp,
  JournalDeReleve,
  PosteurSurForum,
  Signataire,
} from "./ports.ts";

export const TACHE = "partenaires-reponses";

export type PassageDesReponses = {
  readonly dites: number;
  readonly erreurs: readonly string[];
};

export class RepondreAuxDemandesDeRp {
  constructor(
    private readonly annonces: AnnoncesDesDemandesDeRp,
    private readonly posteur: PosteurSurForum,
    private readonly signataire: Signataire,
    private readonly journal: JournalDeReleve,
  ) {}

  async executer(): Promise<PassageDesReponses> {
    let dites = 0;
    const erreurs: string[] = [];
    try {
      for (const d of await this.annonces.aDire()) {
        try {
          const code = codeDepuisEmpreinte(
            await this.signataire.empreinte(`partenaire|${d.messageId}|${d.quand}`),
          );
          await this.posteur.repondre(d.sujetId, d.pseudo, redigerLaReponseALaDemande(d), code);
          await this.annonces.dite(d.messageId, d.quand);
          dites += 1;
        } catch (e) {
          //  UNE RÉPONSE RATÉE N'EMPÊCHE PAS LES AUTRES : elles ne
          //  dépendent pas l'une de l'autre, et celle-ci sera redemandée.
          erreurs.push(`t${d.sujetId}, demande ${d.messageId} (${d.quand}) : ${raison(e)}`);
        }
      }
    } catch (e) {
      erreurs.push(`ce qui reste à dire : ${raison(e)}`);
    }
    await this.journal.noter(TACHE, dites, erreurs);
    return { dites, erreurs };
  }
}

function raison(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
