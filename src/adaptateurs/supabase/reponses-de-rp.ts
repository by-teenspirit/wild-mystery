// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/reponses-de-rp.ts — migration 0185
// ════════════════════════════════════════════════════════════════════
import type { ReponsesDeRp, RpACompter } from "../../application/ports.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

const entier = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;

export class ReponsesDeRpSupabase implements ReponsesDeRp {
  constructor(private readonly appeler: AppelSql) {}

  async aCompter(auPlus: number): Promise<readonly RpACompter[]> {
    const nom = "rp_a_compter";
    const recu = await this.appeler(nom, { auPlus });
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(nom, `liste attendue, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map((x) => {
      const { sujetId, depuis, dernier } = (x ?? {}) as Record<string, unknown>;
      if (!entier(sujetId) || !entier(depuis) || !entier(dernier)) {
        throw new AppelEchoue(nom, `sujet illisible : ${JSON.stringify(x)}`);
      }
      return { sujetId, depuis, dernier };
    });
  }

  async noter(
    sujetId: number,
    messages: readonly {
      readonly id: number;
      readonly auteurId: number;
      readonly mots: number;
    }[],
  ): Promise<number> {
    const nom = "noter_les_reponses";
    const recu = await this.appeler(nom, { sujetId, messages });
    if (!entier(recu)) {
      throw new AppelEchoue(nom, `entier attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu;
  }
}
