// ════════════════════════════════════════════════════════════════════
//  src/application/decerner-les-medailles.ts
//  Tâche 10 de la relève : les médailles tombent toutes seules.
//
//  « Des succès : rien à demander, rien à signaler. » — 26 novembre.
//
//  ── CE QU'ELLE NE FAIT PAS, ET C'EST L'ESSENTIEL ────────────────────
//
//  Elle ne crédite rien. Elle ne touche ni aux pokédollars, ni au sac,
//  ni au journal de Rhode. Tout ça est dans `decerner()`, côté base
//  (migration 0072), et les trois portes — la relève, le staff, la
//  ligne de SQL tapée à la main — passent par elle.
//
//  Une seconde façon de verser aurait fini par diverger de la
//  première, et la divergence se serait vue en pokédollars.
//
//  ── ELLE N'ÉCRIT RIEN SUR LE FORUM ──────────────────────────────────
//
//  Même arbitrage que la tâche 6. Une médaille s'annonce déjà dans la
//  vie de Rhode — `decerner()` écrit la ligne de journal — et personne
//  n'a dit qu'il fallait en plus poster quelque part.
//
//  ── LA PANNE QUI NE FAIT PAS DE BRUIT ───────────────────────────────
//
//  Une médaille dont la mesure n'est calculée nulle part ne tombe
//  jamais, et rien ne le dit : le balayage passe, ne trouve pas la
//  clef, continue. C'est la panne la plus coûteuse de tout le
//  dispositif, parce qu'elle est SILENCIEUSE.
//
//  D'où le contrôle avant le balayage. Il ne l'empêche pas — une
//  mesure manquante n'invalide pas les cinquante autres — mais il
//  remonte dans les erreurs du passage, donc dans le journal, donc
//  sous les yeux de quelqu'un.
// ════════════════════════════════════════════════════════════════════

import type { JournalDeReleve, MedailleDecernee, Medailles } from "./ports.ts";

export const TACHE = "medailles";

export type PassageDesMedailles = {
  /** Ce qui est tombé, nominativement. La liste vide est la réponse
   *  ordinaire. */
  readonly decernees: readonly MedailleDecernee[];
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class DecernerLesMedailles {
  constructor(
    private readonly medailles: Medailles,
    private readonly journal: JournalDeReleve,
  ) {}

  async executer(): Promise<PassageDesMedailles> {
    let decernees: readonly MedailleDecernee[] = [];
    const erreurs: string[] = [];

    //  LE CONTRÔLE D'ABORD, ET IL NE BLOQUE PAS. Une mesure manquante
    //  prive une médaille de sa chute ; elle ne doit pas priver les
    //  cinquante autres de la leur.
    try {
      const orphelines = await this.medailles.sansCompteur();
      if (orphelines.length > 0) {
        erreurs.push(
          `médailles sans compteur : ${orphelines.join(", ")} — ` +
            "ces médailles ne tomberont jamais",
        );
      }
    } catch (e) {
      erreurs.push(`contrôle des compteurs : ${raison(e)}`);
    }

    try {
      decernees = await this.medailles.balayer();
    } catch (e) {
      //  Une panne ici ne coûte que ce passage : `decerner()` est
      //  idempotente, donc le prochain balayage rattrape exactement ce
      //  qui manque. On ne fait pas échouer la relève entière pour une
      //  médaille en retard de cinq minutes.
      erreurs.push(`balayage : ${raison(e)}`);
    }

    await this.journal.noter(TACHE, decernees.length, erreurs);
    return { decernees, erreurs };
  }
}
