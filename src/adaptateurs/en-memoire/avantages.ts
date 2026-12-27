// Les avantages des groupes, en mémoire : le même budget par sujet que
// la base (0183).
import type {
  AvantageJoue,
  Avantages,
  PresentAuSujet,
  PriseDAvantage,
} from "../../application/ports.ts";
import type { Nature } from "../../domaine/nature.ts";

export class AvantagesEnMemoire implements Avantages {
  readonly notes: (PriseDAvantage & { readonly detail: Readonly<Record<string, unknown>> })[] =
    [];

  constructor(
    private readonly natures: Readonly<Record<string, Nature>> = {},
    private readonly presents: readonly PresentAuSujet[] = [],
  ) {}

  natureDe(joueurId: string): Promise<Nature | null> {
    return Promise.resolve(this.natures[joueurId] ?? null);
  }

  disponible(q: PriseDAvantage): Promise<boolean> {
    return Promise.resolve(
      !this.notes.some((n) =>
        n.sujetId === q.sujetId && n.joueurId === q.joueurId && n.nature === q.nature &&
        n.messageId !== q.messageId
      ),
    );
  }

  noter(q: PriseDAvantage, detail: Readonly<Record<string, unknown>>): Promise<void> {
    this.notes.push({ ...q, detail });
    return Promise.resolve();
  }

  duMessage(messageId: number): Promise<readonly AvantageJoue[]> {
    return Promise.resolve(this.notes.filter((n) => n.messageId === messageId));
  }

  duSujet(): Promise<readonly PresentAuSujet[]> {
    return Promise.resolve(this.presents);
  }
}
