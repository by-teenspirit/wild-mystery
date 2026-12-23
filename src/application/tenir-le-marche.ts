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
import { aPrevenir, redigerLaReponseDuMarche } from "./message-du-marche.ts";
import { GESTES_MAX } from "../domaine/marche.ts";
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
        for (const gestes of parMessage(await this.forum.gestesDuMarche(sujetId, depuis))) {
          const { messageId, auteurPseudo } = gestes[0];
          ouEnEst = `t${sujetId}, message ${messageId} (${auteurPseudo})`;
          const verdicts: VerdictDuMarche[] = [];
          //  L'UN APRÈS L'AUTRE, dans l'ordre du message : vendre puis
          //  acheter avec cet argent marche, et « le dernier Pokémon »
          //  se compte après chaque geste.
          for (const lu of gestes.slice(0, GESTES_MAX)) {
            verdicts.push(await this.traiter(sujetId, lu));
          }
          if (gestes.length > GESTES_MAX) verdicts.push(refus("TROP"));
          await this.repondre(sujetId, gestes[0], verdicts);
          await this.curseur.avance(sujetId, messageId);
          for (const v of verdicts) {
            c.traites += 1;
            if (v.etat === "refus") c.refuses += 1;
            else if (parle(v)) c.conclus += 1;
          }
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
        rang: lu.rang,
        forumUserId: lu.auteurId,
        geste: lu.geste,
      });
    } catch (e) {
      //  PAS UNE PANNE : relire ce message ne liera pas le compte.
      if (e instanceof CompteNonLie) return refus("COMPTE_NON_LIE");
      throw e;
    }
  }

  private async repondre(
    sujetId: number,
    lu: GesteLu,
    verdicts: readonly VerdictDuMarche[],
  ): Promise<void> {
    const pour = new Map<string, QuiParle[]>();
    for (const v of verdicts) {
      if (!parle(v)) continue;
      const qui = v.etat === "refus" ? lu.auteurPseudo : aPrevenir(v);
      pour.set(qui, [...pour.get(qui) ?? [], v]);
    }
    for (const [i, [qui, siens]] of [...pour].entries()) {
      //  LE CODE VIENT DU MESSAGE, donc une reprise porte le même : c'est
      //  ce qui évite deux reçus. Un par personne prévenue.
      const code = codeDepuisEmpreinte(
        await this.signataire.empreinte(
          i === 0 ? `marche|${lu.messageId}` : `marche|${lu.messageId}|${i + 1}`,
        ),
      );
      await this.posteur.repondre(
        sujetId,
        qui,
        redigerLaReponseDuMarche(siens, this.racine),
        code,
      );
    }
  }
}

type QuiParle = Extract<VerdictDuMarche, { etat: "refus" | "echange" | "vendu" | "donne" }>;

/** Le Maître du Jeu a-t-il quelque chose à en dire ? */
function parle(v: VerdictDuMarche): v is QuiParle {
  return v.etat !== "annoncee" && v.etat !== "proposee" && v.etat !== "refusee" &&
    v.etat !== "retiree";
}

/** Les gestes, regroupés par message, dans l'ordre où ils sont lus. */
function parMessage(lus: readonly GesteLu[]): readonly (readonly GesteLu[])[] {
  const par = new Map<number, GesteLu[]>();
  for (const lu of lus) par.set(lu.messageId, [...par.get(lu.messageId) ?? [], lu]);
  return [...par.values()];
}

function raison(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
