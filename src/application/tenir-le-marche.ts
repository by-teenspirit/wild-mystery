// ════════════════════════════════════════════════════════════════════
//  src/application/tenir-le-marche.ts
//  Tâche 13 : le marché des dresseurs.
//
//  Elle relit le sujet du marché, confie chaque geste à la base dans
//  l'ordre des messages, et répond quand un Pokémon a changé de mains ou
//  quand ça n'a pas pu se faire.
//
//  ── LE CURSEUR EST LA FILE, comme pour la boutique ──────────────────
//
//  Il n'avance qu'une fois la réponse postée. Un envoi raté laisse donc
//  le message à relire, `marche_traiter` rend le même verdict sans rien
//  refaire, et la réponse repart. ON S'ARRÊTE AU PREMIER INCIDENT :
//  passer au suivant le ferait passer devant, et « au premier qui le
//  demande » serait faux.
// ════════════════════════════════════════════════════════════════════

import { codeDepuisEmpreinte } from "../domaine/code.ts";
import type {
  CurseurDeSujet,
  GesteLu,
  JournalDeReleve,
  LecteurDuMarche,
  Marche,
  PosteurSurForum,
  Signataire,
  VerdictDuMarche,
} from "./ports.ts";
import {
  aPrevenir,
  redigerLeRecuDuMarche,
  redigerLeRefusDuMarche,
} from "./message-du-marche.ts";
import { CompteNonLie } from "./servir-une-commande.ts";

export const TACHE = "marche";

export type PassageDuMarche = {
  readonly traites: number;
  readonly conclus: number;
  readonly refuses: number;
  readonly erreurs: readonly string[];
};

export interface SujetsDuMarche {
  sujets(): Promise<readonly number[]>;
}

const refus = (motif: string): VerdictDuMarche => ({
  etat: "refus",
  motif,
  carte: null,
  prix: null,
  solde: null,
});

export class TenirLeMarche {
  constructor(
    private readonly ou: SujetsDuMarche,
    private readonly forum: LecteurDuMarche,
    private readonly marche: Marche,
    private readonly posteur: PosteurSurForum,
    private readonly curseur: CurseurDeSujet,
    private readonly signataire: Signataire,
    private readonly journal: JournalDeReleve,
    private readonly racine: string,
  ) {}

  async executer(): Promise<PassageDuMarche> {
    const c = { traites: 0, conclus: 0, refuses: 0 };
    const erreurs: string[] = [];
    let sujets: readonly number[] = [];
    try {
      sujets = await this.ou.sujets();
    } catch (e) {
      erreurs.push(`liste des marchés : ${raison(e)}`);
    }

    for (const sujetId of sujets) {
      let ouEnEst = `t${sujetId}`;
      try {
        const depuis = await this.curseur.ou(sujetId);
        for (const lu of await this.forum.gestesDuMarche(sujetId, depuis)) {
          ouEnEst = `t${sujetId}, message ${lu.messageId} (${lu.auteurPseudo})`;
          const v = await this.traiter(sujetId, lu);
          await this.repondre(sujetId, lu, v);
          await this.curseur.avance(sujetId, lu.messageId);
          c.traites += 1;
          if (v.etat === "refus") c.refuses += 1;
          if (v.etat === "echange" || v.etat === "vendu" || v.etat === "donne") c.conclus += 1;
        }
      } catch (e) {
        erreurs.push(`${ouEnEst} : ${raison(e)}`);
      }
    }

    await this.journal.noter(TACHE, c.traites, erreurs);
    return { ...c, erreurs };
  }

  private async traiter(sujetId: number, lu: GesteLu): Promise<VerdictDuMarche> {
    if (lu.geste === "illisible") return refus("ILLISIBLE");
    try {
      return await this.marche.traiter({
        sujetId,
        messageId: lu.messageId,
        forumUserId: lu.auteurId,
        geste: lu.geste,
      });
    } catch (e) {
      //  PAS UNE PANNE : relire ce message ne liera pas le compte.
      if (e instanceof CompteNonLie) return refus("COMPTE_NON_LIE");
      throw e;
    }
  }

  private async repondre(sujetId: number, lu: GesteLu, v: VerdictDuMarche): Promise<void> {
    if (
      v.etat !== "refus" && v.etat !== "echange" && v.etat !== "vendu" && v.etat !== "donne"
    ) return;
    //  LE CODE VIENT DU MESSAGE, donc une reprise porte le même : c'est
    //  ce qui évite deux reçus.
    const code = codeDepuisEmpreinte(
      await this.signataire.empreinte(`marche|${lu.messageId}`),
    );
    if (v.etat === "refus") {
      await this.posteur.repondre(sujetId, lu.auteurPseudo, redigerLeRefusDuMarche(v), code);
    } else {
      await this.posteur.repondre(
        sujetId,
        aPrevenir(v),
        redigerLeRecuDuMarche(v, this.racine),
        code,
      );
    }
  }
}

function raison(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
