// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/avantages.ts — migration 0183
// ════════════════════════════════════════════════════════════════════
import type {
  AvantageJoue,
  Avantages,
  PresentAuSujet,
  PriseDAvantage,
} from "../../application/ports.ts";
import { estUneNature, type Nature } from "../../domaine/nature.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

type Ligne = Record<string, unknown>;

function nature(nom: string, v: unknown): Nature | null {
  if (v === null) return null;
  if (!estUneNature(v)) throw new AppelEchoue(nom, `groupe attendu, reçu ${JSON.stringify(v)}`);
  return v;
}

export class AvantagesSupabase implements Avantages {
  constructor(private readonly appeler: AppelSql) {}

  async natureDe(joueurId: string): Promise<Nature | null> {
    const nom = "nature_du_joueur";
    const r = await this.appeler(nom, { joueurId }) as Ligne | null;
    return nature(nom, r?.nature);
  }

  async disponible(q: PriseDAvantage): Promise<boolean> {
    const nom = "avantage_disponible";
    const r = await this.appeler(nom, q) as Ligne | null;
    if (typeof r?.disponible !== "boolean") {
      throw new AppelEchoue(nom, `« disponible » attendu, reçu ${JSON.stringify(r)}`);
    }
    return r.disponible;
  }

  async noter(q: PriseDAvantage, detail: Readonly<Record<string, unknown>>): Promise<void> {
    await this.appeler("noter_un_avantage", { ...q, detail });
  }

  async duMessage(messageId: number): Promise<readonly AvantageJoue[]> {
    const nom = "avantages_du_message";
    return (await this.#liste(nom, { messageId })).flatMap((l) => {
      const n = nature(nom, l.nature);
      return n === null ? [] : [{ nature: n, detail: (l.detail ?? {}) as Ligne }];
    });
  }

  async duSujet(sujetId: number): Promise<readonly PresentAuSujet[]> {
    const nom = "natures_du_sujet";
    return (await this.#liste(nom, { sujetId })).map((l) => ({
      joueurId: String(l.joueurId),
      pseudo: String(l.pseudo),
      nature: nature(nom, l.nature),
      types: Array.isArray(l.types) ? l.types.map(String) : [],
    }));
  }

  async #liste(nom: string, p: Ligne): Promise<readonly Ligne[]> {
    const r = await this.appeler(nom, p);
    if (!Array.isArray(r)) {
      throw new AppelEchoue(nom, `liste attendue, reçu ${JSON.stringify(r)}`);
    }
    return r as Ligne[];
  }
}
