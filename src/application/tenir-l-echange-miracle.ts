// ════════════════════════════════════════════════════════════════════
//  src/application/tenir-l-echange-miracle.ts
//  Tâche 14 : l'échange miracle (t93).
//
//  Elle relit le sujet, tire un Pokémon par palier pour chaque demande,
//  confie le tout à la base, et le Maître du Jeu répond — à chaque
//  demande, refus compris.
//
//  ── LE CURSEUR EST LA FILE, comme pour le marché ────────────────────
//
//  Il n'avance qu'une fois la réponse postée. Un envoi raté laisse le
//  message à relire ; `miracle_echanger` rend le même verdict sans rien
//  refaire, et la réponse repart. ON S'ARRÊTE AU PREMIER INCIDENT d'un
//  sujet : les quinze jours se comptent dans l'ordre des messages.
//
//  ── LA FAUNE N'EST LUE QUE S'IL Y A UNE DEMANDE ─────────────────────
//
//  Dix-sept tables, à chaque passage, pour un sujet qui reçoit une
//  demande par jour au mieux : on ne les charge qu'au premier besoin,
//  et une seule fois par passage.
// ════════════════════════════════════════════════════════════════════

import { codeDepuisEmpreinte } from "../domaine/code.ts";
import {
  type Palier,
  PALIERS,
  type PokemonDuMiracle,
  type TableDeZone,
  tableDuPalier,
  tirerLeMiracle,
} from "../domaine/miracle.ts";
import type { EntreeDeTable, LesTraits } from "../domaine/rencontre.ts";
import { redigerLaReponseDuMiracle } from "./message-du-miracle.ts";
import type {
  CurseurDeSujet,
  DemandeDeMiracleLue,
  Faune,
  JournalDeReleve,
  LecteurDuMiracle,
  Miracle,
  PosteurSurForum,
  Signataire,
  TraitsDesEspeces,
  VerdictDuMiracle,
} from "./ports.ts";
import { CompteNonLie } from "./servir-une-commande.ts";

export const TACHE = "miracle";

export type PassageDuMiracle = {
  readonly traites: number;
  readonly echanges: number;
  readonly refuses: number;
  readonly erreurs: readonly string[];
};

export interface SujetsDuMiracle {
  sujets(): Promise<readonly number[]>;
}

const refus = (motif: string): VerdictDuMiracle => ({
  etat: "refus",
  motif,
  carte: null,
  prochain: null,
});

type Tables = Readonly<Record<Palier, readonly EntreeDeTable[]>>;

export class TenirLEchangeMiracle {
  #tables: Promise<{ tables: Tables; traits: LesTraits }> | null = null;

  constructor(
    private readonly ou: SujetsDuMiracle,
    private readonly forum: LecteurDuMiracle,
    private readonly faune: Faune,
    private readonly traits: TraitsDesEspeces | null,
    private readonly miracle: Miracle,
    private readonly posteur: PosteurSurForum,
    private readonly curseur: CurseurDeSujet,
    private readonly signataire: Signataire,
    private readonly journal: JournalDeReleve,
    private readonly racine: string,
  ) {}

  async executer(): Promise<PassageDuMiracle> {
    this.#tables = null;
    const c = { traites: 0, echanges: 0, refuses: 0 };
    const erreurs: string[] = [];
    let sujets: readonly number[] = [];
    try {
      sujets = await this.ou.sujets();
    } catch (e) {
      erreurs.push(`liste des échanges miracle : ${raison(e)}`);
    }

    for (const sujetId of sujets) {
      let ouEnEst = `t${sujetId}`;
      try {
        const depuis = await this.curseur.ou(sujetId);
        const lus = [...await this.forum.demandesDeMiracle(sujetId, depuis)]
          .sort((a, b) => a.messageId - b.messageId);
        for (const lu of lus) {
          ouEnEst = `t${sujetId}, message ${lu.messageId} (${lu.auteurPseudo})`;
          const v = await this.traiter(sujetId, lu);
          await this.repondre(sujetId, lu, v);
          await this.curseur.avance(sujetId, lu.messageId);
          c.traites += 1;
          if (v.etat === "echange") c.echanges += 1;
          else c.refuses += 1;
        }
      } catch (e) {
        erreurs.push(`${ouEnEst} : ${raison(e)}`);
      }
    }

    await this.journal.noter(TACHE, c.traites, erreurs);
    return { ...c, erreurs };
  }

  private async traiter(sujetId: number, lu: DemandeDeMiracleLue): Promise<VerdictDuMiracle> {
    if (lu.demande === "illisible") return refus("ILLISIBLE");
    const { tables, traits } = await this.lesTables();
    const tirages = Object.fromEntries(
      PALIERS.map((p) => [p, tirerLeMiracle(lu.messageId, p, tables[p], traits)]),
    ) as Record<Palier, PokemonDuMiracle>;
    try {
      return await this.miracle.echanger({
        sujetId,
        messageId: lu.messageId,
        forumUserId: lu.auteurId,
        pokemonId: lu.demande.pokemonId,
        tirages,
      });
    } catch (e) {
      //  PAS UNE PANNE : relire ce message ne liera pas le compte.
      if (e instanceof CompteNonLie) return refus("COMPTE_NON_LIE");
      throw e;
    }
  }

  private lesTables(): Promise<{ tables: Tables; traits: LesTraits }> {
    if (this.#tables === null) {
      this.#tables = this.charger();
      //  UN CHARGEMENT RATÉ NE SE GARDE PAS : le message suivant d'un
      //  autre sujet doit pouvoir réessayer.
      this.#tables.catch(() => {
        this.#tables = null;
      });
    }
    return this.#tables;
  }

  private async charger(): Promise<{ tables: Tables; traits: LesTraits }> {
    const zones: TableDeZone[] = [];
    for (const z of await this.faune.zonesSauvages()) {
      if (!z.aUneFaune) continue;
      const conditions = await this.faune.conditionsDe(z.forumId);
      if (conditions.length === 0) continue;
      //  LA PREMIÈRE CONDITION, comme pour un œuf : un échange n'a pas
      //  de moment, et « jour » garde le résultat stable.
      zones.push({
        palier: z.palier,
        table: await this.faune.tableDe(z.forumId, conditions[0]),
      });
    }
    const tables = {
      1: tableDuPalier(zones, 1),
      2: tableDuPalier(zones, 2),
      3: tableDuPalier(zones, 3),
    };
    for (const p of PALIERS) {
      if (tables[p].length === 0) throw new Error(`aucune faune au palier ${p}`);
    }
    const traits = this.traits === null ? () => null : await this.traits.pourLeTirage();
    return { tables, traits };
  }

  private async repondre(
    sujetId: number,
    lu: DemandeDeMiracleLue,
    v: VerdictDuMiracle,
  ): Promise<void> {
    //  LE CODE VIENT DU MESSAGE : une reprise porte le même, et c'est ce
    //  qui évite deux réponses.
    const code = codeDepuisEmpreinte(
      await this.signataire.empreinte(`miracle|${lu.messageId}`),
    );
    await this.posteur.repondre(
      sujetId,
      lu.auteurPseudo,
      redigerLaReponseDuMiracle(v, this.racine),
      code,
    );
  }
}

function raison(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
