// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/entraide.ts — migration 0179
//  Ce que la relève note pour les médailles d'entraide et de messages.
// ════════════════════════════════════════════════════════════════════
import type { MessageDAide, RegistreDEntraide } from "../../application/ports.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

export class EntraideSupabase implements RegistreDEntraide {
  constructor(private readonly appeler: AppelSql) {}

  noterLesMessages(messages: ReadonlyMap<number, number>): Promise<number> {
    return this.compter("noter_les_messages", {
      membres: [...messages].map(([forumUserId, n]) => ({ forumUserId, messages: n })),
    });
  }

  noterLesBienvenues(joueurId: string, sujets: readonly number[]): Promise<number> {
    return this.compter("noter_les_bienvenues", { joueurId, sujets });
  }

  noterLAide(messages: readonly MessageDAide[]): Promise<number> {
    return this.compter("noter_l_aide", { messages });
  }

  noterLesIdees(
    messages: readonly { readonly auteurId: number; readonly jour: string }[],
  ): Promise<number> {
    return this.compter("noter_les_idees", { messages });
  }

  private async compter(nom: string, p: Record<string, unknown>): Promise<number> {
    const recu = await this.appeler(nom, p);
    if (typeof recu !== "number" || !Number.isInteger(recu) || recu < 0) {
      throw new AppelEchoue(nom, `entier positif ou nul attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu;
  }
}
