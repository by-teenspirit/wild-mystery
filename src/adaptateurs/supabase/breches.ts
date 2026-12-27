// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/breches.ts — migration 0180
// ════════════════════════════════════════════════════════════════════
import type { Breches, EntreeDansLaBreche } from "../../application/ports.ts";
import type { RegionDeBreche } from "../../domaine/breche.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

function region(nom: string, v: unknown): RegionDeBreche {
  if (v !== "alola" && v !== "galar" && v !== "hisui") {
    throw new AppelEchoue(nom, `région attendue, reçu ${JSON.stringify(v)}`);
  }
  return v;
}

export class BrechesSupabase implements Breches {
  constructor(private readonly appeler: AppelSql) {}

  async tenir(q: Parameters<Breches["tenir"]>[0]): Promise<RegionDeBreche | null> {
    const nom = "tenir_les_breches";
    const r = await this.appeler(nom, q) as Record<string, unknown> | null;
    if (typeof r?.ouverte !== "boolean") {
      throw new AppelEchoue(nom, `« ouverte » attendu, reçu ${JSON.stringify(r)}`);
    }
    return r.ouverte ? region(nom, r.region) : null;
  }

  async entrer(q: Parameters<Breches["entrer"]>[0]): Promise<EntreeDansLaBreche> {
    const nom = "entrer_dans_la_breche";
    const r = await this.appeler(nom, q) as Record<string, unknown> | null;
    if (typeof r?.entre !== "boolean") {
      throw new AppelEchoue(nom, `« entre » attendu, reçu ${JSON.stringify(r)}`);
    }
    return r.entre
      ? { entre: true, region: region(nom, r.region) }
      : { entre: false, raison: String(r.raison ?? "") };
  }
}
