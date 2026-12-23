// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/miracle.ts
//
//  `miracle_echanger`, et la lecture de son verdict. Un verdict
//  incomplet LÈVE : un message du Maître du Jeu qui écrirait
//  « undefined » serait pire qu'une demande relue au passage suivant.
// ════════════════════════════════════════════════════════════════════

import type {
  CarteDuMarche,
  CarteRecueAuMiracle,
  Miracle,
  VerdictDuMiracle,
} from "../../application/ports.ts";
import { CompteNonLie } from "../../application/servir-une-commande.ts";
import type { Palier, PokemonDuMiracle } from "../../domaine/miracle.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

const NOM = "miracle_echanger";

function objet(v: unknown, quoi: string): Record<string, unknown> {
  if (v === null || typeof v !== "object" || Array.isArray(v)) {
    throw new AppelEchoue(NOM, `${quoi} : objet attendu, reçu ${JSON.stringify(v)}`);
  }
  return v as Record<string, unknown>;
}

function entier(v: unknown, quoi: string): number {
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new AppelEchoue(NOM, `${quoi} : entier attendu, reçu ${JSON.stringify(v)}`);
  }
  return v;
}

function texte(v: unknown, quoi: string): string {
  if (typeof v !== "string" || v === "") {
    throw new AppelEchoue(NOM, `${quoi} : texte attendu, reçu ${JSON.stringify(v)}`);
  }
  return v;
}

function carte(v: unknown, quoi: string): CarteDuMarche {
  const o = objet(v, quoi);
  return {
    especeId: entier(o.especeId, `${quoi}.especeId`),
    espece: texte(o.espece, `${quoi}.espece`),
    surnom: typeof o.surnom === "string" && o.surnom !== "" ? o.surnom : null,
    niveau: entier(o.niveau, `${quoi}.niveau`),
  };
}

function recue(v: unknown): CarteRecueAuMiracle {
  return { ...carte(v, "recu"), chromatique: objet(v, "recu").chromatique === true };
}

export function verdictDuMiracleDepuis(recu: unknown): VerdictDuMiracle {
  const o = objet(recu, "verdict");
  switch (o.etat) {
    case "echange": {
      const ou = objet(o.ou, "ou");
      return {
        etat: "echange",
        donne: carte(o.donne, "donne"),
        recu: recue(o.recu),
        ou: { equipe: ou.equipe === true, boite: entier(ou.boite, "ou.boite") },
        prochain: texte(o.prochain, "prochain"),
      };
    }
    case "refus":
      return {
        etat: "refus",
        motif: texte(o.motif, "motif"),
        carte: o.carte === undefined || o.carte === null ? null : carte(o.carte, "carte"),
        prochain: typeof o.prochain === "string" && o.prochain !== "" ? o.prochain : null,
      };
    default:
      throw new AppelEchoue(NOM, `état inattendu : ${JSON.stringify(o.etat)}`);
  }
}

export class MiracleSupabase implements Miracle {
  constructor(private readonly appeler: AppelSql) {}

  async echanger(p: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly forumUserId: number;
    readonly pokemonId: string;
    readonly tirages: Readonly<Record<Palier, PokemonDuMiracle>>;
  }): Promise<VerdictDuMiracle> {
    try {
      return verdictDuMiracleDepuis(
        await this.appeler(NOM, {
          sujetId: p.sujetId,
          messageId: p.messageId,
          forumUserId: p.forumUserId,
          pokemonId: p.pokemonId,
          tirages: p.tirages,
        }),
      );
    } catch (e) {
      if (e instanceof AppelEchoue && /COMPTE_NON_LIE/.test(e.message)) {
        throw new CompteNonLie(p.forumUserId);
      }
      throw e;
    }
  }
}
