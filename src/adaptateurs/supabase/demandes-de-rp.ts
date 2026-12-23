// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/demandes-de-rp.ts — t311 (0150)
//
//  La relève dépose ce qu'elle lit, demande les RP libres encore au
//  tableau, et note ceux qu'on a rejoints. Depuis la 0154, elle demande
//  aussi ce que le Maître du Jeu doit encore dire, et note qu'il l'a dit.
// ════════════════════════════════════════════════════════════════════
import type {
  AnnoncesDesDemandesDeRp,
  DemandeADire,
  DemandeDeRpLue,
  RegistreDesDemandesDeRp,
  RpLibreOuvert,
} from "../../application/ports.ts";
import { type DemandeDeRp, TYPES_DE_RP } from "../../domaine/demandes-de-rp.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

/** Ce qui part en base pour un dépôt. */
export function argumentsDuDepot(
  sujetId: number,
  lue: DemandeDeRpLue & { readonly demande: DemandeDeRp },
): Record<string, unknown> {
  const d = lue.demande;
  const commun = {
    messageId: lue.messageId,
    sujetId,
    forumUserId: lue.auteurId,
    pseudo: lue.auteurPseudo,
    quoi: d.quoi,
    type: d.type,
    avatar: d.avatar ?? "",
  };
  return d.quoi === "partenaire"
    ? { ...commun, contexte: d.contexte, idee: d.idee }
    : { ...commun, rpSujetId: d.sujetId, titre: d.titre, lieu: d.lieu };
}

export function libresDepuis(recu: unknown): readonly RpLibreOuvert[] {
  const nom = "rp_demandes_libres_ouvertes";
  if (!Array.isArray(recu)) {
    throw new AppelEchoue(nom, `liste attendue, reçu ${JSON.stringify(recu)}`);
  }
  return recu.map((l) => {
    const o = (l ?? {}) as Record<string, unknown>;
    const [messageId, rpSujetId, forumUserId] = [o.messageId, o.rpSujetId, o.forumUserId];
    if (
      ![messageId, rpSujetId, forumUserId].every((n) =>
        typeof n === "number" && Number.isInteger(n)
      )
    ) {
      throw new AppelEchoue(nom, `ligne illisible : ${JSON.stringify(l)}`);
    }
    return { messageId, rpSujetId, forumUserId } as RpLibreOuvert;
  });
}

export class DemandesDeRpSupabase implements RegistreDesDemandesDeRp {
  constructor(private readonly appeler: AppelSql) {}

  async deposer(
    sujetId: number,
    lue: DemandeDeRpLue & { readonly demande: DemandeDeRp },
  ): Promise<boolean> {
    const nom = "rp_demande_deposer";
    const recu = await this.appeler(nom, argumentsDuDepot(sujetId, lue));
    const nouvelle = (recu as Record<string, unknown> | null)?.nouvelle;
    if (typeof nouvelle !== "boolean") {
      throw new AppelEchoue(nom, `« nouvelle » attendu, reçu ${JSON.stringify(recu)}`);
    }
    return nouvelle;
  }

  async libresOuverts(): Promise<readonly RpLibreOuvert[]> {
    return libresDepuis(await this.appeler("rp_demandes_libres_ouvertes", {}));
  }

  async rejointe(messageId: number): Promise<void> {
    await this.appeler("rp_demande_rejointe", { messageId });
  }
}

/** Ce qui reste à dire, lu ligne à ligne : une ligne illisible lève, on
 *  ne répond pas à une demande qu'on ne sait pas nommer. */
export function aDireDepuis(recu: unknown): readonly DemandeADire[] {
  const nom = "rp_demandes_a_dire";
  if (!Array.isArray(recu)) {
    throw new AppelEchoue(nom, `liste attendue, reçu ${JSON.stringify(recu)}`);
  }
  return recu.map((l) => {
    const o = (l ?? {}) as Record<string, unknown>;
    const entiers = [o.messageId, o.sujetId].every((n) =>
      typeof n === "number" && Number.isInteger(n)
    );
    const ok = entiers &&
      typeof o.pseudo === "string" && o.pseudo !== "" &&
      (o.quoi === "partenaire" || o.quoi === "libre") &&
      (TYPES_DE_RP as readonly unknown[]).includes(o.type) &&
      (o.rpTitre === null || o.rpTitre === undefined || typeof o.rpTitre === "string") &&
      (o.quand === "depot" || o.quand === "retrait");
    if (!ok) throw new AppelEchoue(nom, `ligne illisible : ${JSON.stringify(l)}`);
    return {
      messageId: o.messageId,
      sujetId: o.sujetId,
      pseudo: o.pseudo,
      quoi: o.quoi,
      type: o.type,
      rpTitre: typeof o.rpTitre === "string" ? o.rpTitre : "",
      quand: o.quand,
    } as DemandeADire;
  });
}

export class AnnoncesDesDemandesSupabase implements AnnoncesDesDemandesDeRp {
  constructor(private readonly appeler: AppelSql) {}

  async aDire(): Promise<readonly DemandeADire[]> {
    return aDireDepuis(await this.appeler("rp_demandes_a_dire", {}));
  }

  async dite(messageId: number, quand: DemandeADire["quand"]): Promise<void> {
    await this.appeler("rp_demande_dite", { messageId, quand });
  }
}
