// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/refus.ts
//
//  La file des refus, et l'inscription d'une action refusée
//  (migration `0099`).
//
//  ── POURQUOI CE FICHIER SE MÉFIE AUTANT QUE SES VOISINS ─────────────
//
//  Parce que ce qu'il relit PART DANS UN SUJET. Une phrase manquante
//  écrirait « @Jake Dalziel, . » sous son message, et ce serait posté,
//  lu, et marqué comme fait. Mieux vaut lever et laisser la ligne en
//  file : la tâche la reprendra au passage suivant, une fois la cause
//  corrigée.
// ════════════════════════════════════════════════════════════════════

import type {
  RefusALire,
  RefusARelire,
  RefusDuJeu,
  RefusEnAttente,
  RefusEnAttenteFile,
} from "../../application/ports.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

const FILE = "refus_a_poster";
const INSCRIRE = "refus_inscrire";

function objet(valeur: unknown, quoi: string): Record<string, unknown> {
  if (valeur === null || typeof valeur !== "object" || Array.isArray(valeur)) {
    throw new AppelEchoue(FILE, `${quoi} : objet attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur as Record<string, unknown>;
}

function entier(valeur: unknown, quoi: string): number {
  if (typeof valeur !== "number" || !Number.isInteger(valeur)) {
    throw new AppelEchoue(FILE, `${quoi} : entier attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur;
}

function texte(valeur: unknown, quoi: string): string {
  if (typeof valeur !== "string" || valeur === "") {
    throw new AppelEchoue(FILE, `${quoi} : texte attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur;
}

/** Une ligne de la file, relue. Exportée pour être éprouvée sans base
 *  — c'est la seule partie de ce fichier qui décide. */
export function refusDepuis(brut: unknown): RefusEnAttente {
  const o = objet(brut, "refus");
  return {
    messageId: entier(o.messageId, "messageId"),
    sujetId: entier(o.sujetId, "sujetId"),
    mentionne: texte(o.mentionne, "mentionne"),
    essais: typeof o.essais === "number" ? o.essais : 0,
    motif: texte(o.motif, "motif"),
    //  LA PHRASE EST LE MESSAGE. Vide, il ne resterait qu'un titre et
    //  un encadré qui n'explique rien — pire que le silence, parce
    //  qu'il a l'air d'une panne au lieu d'en être une.
    phrase: texte(o.phrase, "phrase"),
  };
}

export class RefusSupabase implements RefusEnAttenteFile, RefusDuJeu, RefusARelire {
  constructor(private readonly appeler: AppelSql) {}

  async aPoster(combien: number): Promise<readonly RefusEnAttente[]> {
    const recu = await this.appeler(FILE, { combien });
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(FILE, `tableau attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map(refusDepuis);
  }

  async postee(messageId: number, posteMessageId: number): Promise<void> {
    await this.appeler("refus_poste", {
      refusMessageId: messageId,
      messageId: posteMessageId,
    });
  }

  async echouee(messageId: number, erreur: string): Promise<number> {
    const recu = await this.appeler("refus_a_echoue", {
      refusMessageId: messageId,
      erreur,
    });
    //  ZÉRO ET PAS NULL quand la base ne rend rien : la tâche compare
    //  à dix pour décider de crier, et `null >= 10` est faux pour
    //  toujours — elle ne crierait jamais.
    return typeof recu === "number" ? recu : 0;
  }

  async inscrire(r: RefusALire): Promise<void> {
    await this.appeler(INSCRIRE, {
      messageId: r.messageId,
      sujetId: r.sujetId,
      joueurId: r.joueurId,
      motif: r.motif,
      phrase: r.phrase,
    });
  }

  async aRelire(): Promise<readonly { messageId: number; sujetId: number }[]> {
    const recu = await this.appeler("refus_a_relire", {});
    if (!Array.isArray(recu)) {
      throw new AppelEchoue("refus_a_relire", `tableau attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map((x) => ({ messageId: Number(x.messageId), sujetId: Number(x.sujetId) }));
  }

  async relu(messageId: number): Promise<void> {
    await this.appeler("refus_relu", { messageId });
  }
}
