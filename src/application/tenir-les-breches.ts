// ════════════════════════════════════════════════════════════════════
//  src/application/tenir-les-breches.ts — tâche « breches » de la relève
//
//  Un dimanche sur deux, une brèche s'ouvre dans une zone facile (0180).
//  LA BASE DÉCIDE SI C'EST L'HEURE ; ici on lui dit quelles zones sont
//  faciles, et seulement si `data/breches.json` les a allumées.
//
//  ÉTEINTES, ELLE NE FAIT RIEN DU TOUT : ni appel, ni ligne de journal.
// ════════════════════════════════════════════════════════════════════
import type { Breches, CatalogueDesBreches, Faune, JournalDeReleve } from "./ports.ts";

export const TACHE = "breches";

export type PassageDesBreches = {
  readonly ouverte: string | null;
  readonly erreurs: readonly string[];
};

export class TenirLesBreches {
  constructor(
    private readonly catalogue: CatalogueDesBreches,
    private readonly faune: Pick<Faune, "zonesSauvages">,
    private readonly breches: Breches,
    private readonly journal: JournalDeReleve,
  ) {}

  async executer(): Promise<PassageDesBreches> {
    try {
      const r = await this.catalogue.reglages();
      if (!r.actives) return { ouverte: null, erreurs: [] };
      const zones = (await this.faune.zonesSauvages())
        .filter((z) => z.palier === 1 && z.aUneFaune).map((z) => z.forumId);
      const ouverte = await this.breches.tenir({
        zones,
        jours: r.jours,
        intervalle: r.intervalle,
      });
      if (ouverte !== null) await this.journal.noter(TACHE, 1, []);
      return { ouverte, erreurs: [] };
    } catch (e) {
      return {
        ouverte: null,
        erreurs: [`brèches : ${e instanceof Error ? e.message : String(e)}`],
      };
    }
  }
}
