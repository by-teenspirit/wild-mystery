// ════════════════════════════════════════════════════════════════════
//  src/application/tenir-le-refuge.ts
//
//  Tâche 17 de la relève : le refuge de Rhode (t215, 0155).
//
//  « En début de mois, les pokémons changent. […] tu passes tous les
//  mois les changer. Et quand on vient demander un pokémon, on le paye
//  et forcément, le MJ doit passer pour valider » — 23 décembre 2026.
//
//  ── TROIS TEMPS, DANS CET ORDRE ─────────────────────────────────────
//
//   1. LE MOIS SE GARNIT au premier passage qui le trouve vide : huit
//      Pokémon par palier, tirés avec le mois pour graine ;
//   2. LE MAÎTRE DU JEU LES ANNONCE dans chaque sujet du refuge. Le
//      code vient du mois et du sujet : une reprise ne poste pas deux
//      fois. L'annonce n'est notée qu'une fois postée partout ;
//   3. IL RÉPOND AUX DEMANDES, une à une, dans l'ordre des messages :
//      le premier qui demande l'a.
//
//  UNE ÉTAPE QUI ÉCHOUE N'EMPÊCHE PAS LES SUIVANTES : des demandes
//  peuvent être traitées même si l'annonce n'est pas partie. Elle sera
//  redemandée au passage suivant.
// ════════════════════════════════════════════════════════════════════

import { codeDepuisEmpreinte } from "../domaine/code.ts";
import { tirerLAdoption, tirerLesOffres } from "../domaine/refuge.ts";
import { redigerLaReponseDuRefuge, redigerLesPensionnaires } from "./message-du-refuge.ts";
import type {
  CurseurDeSujet,
  DemandeDuRefugeLue,
  Faune,
  JournalDeReleve,
  LecteurDuRefuge,
  PosteurSurForum,
  Refuge,
  ReglagesDuRefuge,
  Signataire,
  TraitsDesEspeces,
  VerdictDuRefuge,
} from "./ports.ts";
import { CompteNonLie } from "./servir-une-commande.ts";
import { zonesDuTirage } from "./zones-du-tirage.ts";

export const TACHE = "refuge";

export type PassageDuRefuge = {
  readonly garni: boolean;
  readonly annonce: boolean;
  readonly traites: number;
  readonly adoptions: number;
  readonly refuses: number;
  readonly erreurs: readonly string[];
};

const refus = (motif: string): VerdictDuRefuge => ({
  etat: "refus",
  motif,
  carte: null,
  par: null,
  palier: null,
  solde: null,
});

export class TenirLeRefuge {
  constructor(
    private readonly reglages: ReglagesDuRefuge,
    private readonly forum: LecteurDuRefuge,
    private readonly faune: Faune,
    private readonly traits: TraitsDesEspeces | null,
    private readonly refuge: Refuge,
    private readonly posteur: PosteurSurForum,
    private readonly curseur: CurseurDeSujet,
    private readonly signataire: Signataire,
    private readonly journal: JournalDeReleve,
    private readonly racine: string,
  ) {}

  async executer(): Promise<PassageDuRefuge> {
    const erreurs: string[] = [];
    const c = { garni: false, annonce: false, traites: 0, adoptions: 0, refuses: 0 };

    let sujets: readonly number[] = [];
    try {
      sujets = await this.reglages.sujets();
    } catch (e) {
      erreurs.push(`liste des refuges : ${raison(e)}`);
    }

    if (sujets.length > 0) {
      try {
        const r = await this.leMois(sujets);
        c.garni = r.garni;
        c.annonce = r.annonce;
      } catch (e) {
        erreurs.push(`les pensionnaires du mois : ${raison(e)}`);
      }
    }

    for (const sujetId of sujets) {
      let ouEnEst = `t${sujetId}`;
      try {
        const depuis = await this.curseur.ou(sujetId);
        const lus = [...await this.forum.demandesDuRefuge(sujetId, depuis)]
          .sort((a, b) => a.messageId - b.messageId);
        for (const lu of lus) {
          ouEnEst = `t${sujetId}, message ${lu.messageId} (${lu.auteurPseudo})`;
          const v = await this.traiter(sujetId, lu);
          await this.repondre(sujetId, lu, v);
          await this.curseur.avance(sujetId, lu.messageId);
          c.traites += 1;
          if (v.etat === "adoption") c.adoptions += 1;
          else c.refuses += 1;
        }
      } catch (e) {
        erreurs.push(`${ouEnEst} : ${raison(e)}`);
      }
    }

    await this.journal.noter(TACHE, c.traites, erreurs);
    return { ...c, erreurs };
  }

  /** Garnit le mois s'il est vide, et l'annonce s'il ne l'est pas. */
  private async leMois(
    sujets: readonly number[],
  ): Promise<{ garni: boolean; annonce: boolean }> {
    let etat = await this.refuge.etat();
    let garni = false;
    if (!etat.garni) {
      const [especes, prix, zones] = await Promise.all([
        this.reglages.especes(),
        this.reglages.prix(),
        zonesDuTirage(this.faune),
      ]);
      garni = await this.refuge.garnir(
        etat.mois,
        tirerLesOffres(etat.mois, especes, zones, prix),
      );
      etat = await this.refuge.etat();
    }
    if (etat.annonce || etat.offres.length === 0) return { garni, annonce: false };
    for (const sujetId of sujets) {
      const code = codeDepuisEmpreinte(
        await this.signataire.empreinte(`refuge|${etat.mois}|${sujetId}`),
      );
      await this.posteur.repondre(
        sujetId,
        "",
        redigerLesPensionnaires(etat.mois, etat.offres, this.racine),
        code,
      );
    }
    await this.refuge.annonce(etat.mois);
    return { garni, annonce: true };
  }

  private async traiter(sujetId: number, lu: DemandeDuRefugeLue): Promise<VerdictDuRefuge> {
    if (lu.demande === "illisible") return refus("ILLISIBLE");
    const traits = this.traits === null ? () => null : await this.traits.pourLeTirage();
    const t = tirerLAdoption(lu.messageId, lu.demande.especeId, traits);
    try {
      return await this.refuge.adopter({
        sujetId,
        messageId: lu.messageId,
        forumUserId: lu.auteurId,
        offreId: lu.demande.offreId,
        especeId: lu.demande.especeId,
        tirage: {
          sexe: t.sexe,
          chromatique: t.chromatique,
          talentId: t.talentId,
          nature: t.nature,
        },
      });
    } catch (e) {
      //  PAS UNE PANNE : relire ce message ne liera pas le compte.
      if (e instanceof CompteNonLie) return refus("COMPTE_NON_LIE");
      throw e;
    }
  }

  private async repondre(
    sujetId: number,
    lu: DemandeDuRefugeLue,
    v: VerdictDuRefuge,
  ): Promise<void> {
    //  LE CODE VIENT DU MESSAGE : une reprise porte le même.
    const code = codeDepuisEmpreinte(await this.signataire.empreinte(`refuge|${lu.messageId}`));
    await this.posteur.repondre(
      sujetId,
      lu.auteurPseudo,
      redigerLaReponseDuRefuge(v, this.racine),
      code,
    );
  }
}

function raison(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
