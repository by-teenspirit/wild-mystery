// ════════════════════════════════════════════════════════════════════
//  src/application/parcourir-les-zones.ts
//
//  LE PARCOURS DES ZONES : les tâches 1 et 2 de la relève (planche 45).
//
//  Elle parcourt les dix-sept zones sauvages, repère les sujets qui ont
//  bougé depuis le dernier passage, et fait sur chacun deux choses, **dans
//  cet ordre** :
//
//    1. `LireLesNouveauxMessages` inscrit au registre ce que les joueurs
//       ont demandé — une fouille, une recherche ;
//    2. `CloturerUnSujet` traite les demandes de clôture.
//
//  **L'ORDRE EST UNE GARANTIE, PAS UNE COMMODITÉ.** Un joueur peut
//  fouiller et demander la clôture dans le même passage de relève — c'est
//  même le cas normal en fin de RP. Clôturer d'abord verserait un registre
//  auquel il manque la dernière action, et elle serait perdue pour
//  toujours : la clôture efface le registre. Lire d'abord coûte zéro et
//  ferme le trou.
//
//  Les deux tâches partagent le même parcours parce qu'elles ont besoin du
//  même curseur et des mêmes pages. Les séparer doublerait les requêtes
//  vers Forumactif pour le même résultat.
//
//  DEUX RÈGLES DE SÛRETÉ, et ce sont elles qui justifient ce fichier.
//
//  1 · **Une tâche qui échoue n'en bloque pas les autres.** Un sujet dont
//      la page est illisible ne doit pas empêcher les quinze autres de se
//      clôturer. Chaque sujet, et chaque zone, est donc isolé.
//
//  2 · **Le curseur n'avance que si la zone s'est passée sans incident.**
//      L'avancer après un échec perdrait la demande pour toujours : le
//      joueur aurait cliqué, et plus rien ne se serait produit. Ne pas
//      l'avancer fait relire des sujets déjà traités au passage suivant —
//      ce qui est sans danger, parce que `CloturerUnSujet` commence par
//      demander si le sujet est déjà clos et répond « déjà close » sans
//      rien poster. **L'idempotence de la clôture est ce qui rend cette
//      prudence gratuite.**
// ════════════════════════════════════════════════════════════════════

import type {
  EtatDuJeu,
  Faune,
  JournalDeReleve,
  LecteurDeDemandes,
  LecteurDeForum,
  LieuDeJeu,
  LieuxDeJeu,
  RefusARelire,
  SuiviDesForums,
  ZoneSauvage,
} from "./ports.ts";
import type { CloturerUnSujet, Resultat } from "./cloturer-un-sujet.ts";
import {
  type LireLesNouveauxMessages,
  TACHE as TACHE_MESSAGES,
} from "./lire-les-nouveaux-messages.ts";

export const TACHE = "clotures";

export type BilanDuPassage = {
  /** Les clôtures menées à bien, refusées comprises : dans les deux cas la
   *  demande a été traitée et le joueur a eu une réponse. */
  readonly traitees: number;
  readonly erreurs: readonly string[];
  /** Le détail, pour le journal et pour les tests. */
  readonly issues: readonly { readonly sujetId: number; readonly issue: Resultat["issue"] }[];
  /** Ce que la tâche 1 a inscrit au registre pendant le même parcours. */
  readonly inscrites: number;
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

/** Où se souvenir de ce qu'on a lu.
 *
 *  UN LIEU A SON CURSEUR À LUI, pas celui de son forum : la pension vit
 *  dans Samaragd et tient déjà le sien. Deux tâches qui avancent le même
 *  curseur se volent des messages. */
export const DECALAGE_DES_LIEUX = 1_000_000;

function cleDuCurseur(z: ZoneSauvage | LieuDeJeu): number {
  return "genre" in z ? DECALAGE_DES_LIEUX + z.forumId : z.forumId;
}

export class ParcourirLesZones {
  constructor(
    private readonly faune: Faune,
    private readonly forum: LecteurDeForum,
    private readonly demandes: LecteurDeDemandes,
    private readonly suivi: SuiviDesForums,
    private readonly jeu: EtatDuJeu,
    private readonly cloturer: CloturerUnSujet,
    private readonly lecture: LireLesNouveauxMessages,
    private readonly journal: JournalDeReleve,
    /** Les villes, le monde, les arènes (0178). Sans eux, on ne se bat
     *  que dans les zones sauvages. */
    private readonly lieux: LieuxDeJeu | null = null,
    /** Les messages trop courts, à relire une fois corrigés (0211). */
    private readonly refus: RefusARelire | null = null,
  ) {}

  async executer(): Promise<BilanDuPassage> {
    const erreurs: string[] = [];
    const issues: { sujetId: number; issue: Resultat["issue"] }[] = [];
    //  Les erreurs de la tâche 1 sont tenues à part : elles vont dans sa
    //  ligne de journal à elle, pas dans celle des clôtures. Mélanger les
    //  deux ferait croire à une panne de clôture là où un joueur a
    //  simplement cliqué sans avoir de fiche.
    const lecture = { inscrites: 0, erreurs: [] as string[] };

    //  UNE LECTURE POUR TOUTES LES ZONES. Sans la 0211 en base, l'appel
    //  échoue : on le note, et la relève passe comme avant.
    const aRelire = await this.refus?.aRelire().catch((e: unknown) => {
      erreurs.push(`refus à relire : ${raison(e)}`);
      return [];
    }) ?? [];

    for (const zone of await this.faune.zonesSauvages()) {
      try {
        await this.parcourirUneZone(zone, erreurs, issues, lecture, aRelire);
      } catch (e) {
        // Une zone injoignable ne doit pas emporter les seize autres.
        erreurs.push(`zone ${zone.nom} (f${zone.forumId}) : ${raison(e)}`);
      }
    }

    //  ── LES LIEUX OÙ L'ON SE BAT SANS RIEN CHERCHER (0178) ────────
    //
    //  UN FICHIER ILLISIBLE NE COÛTE QUE CES LIEUX : les dix-sept zones
    //  sont déjà faites.
    const lieux = await this.lieux?.lieuxDeJeu().catch((e: unknown) => {
      erreurs.push(`lieux de jeu : ${raison(e)}`);
      return [];
    }) ?? [];
    for (const lieu of lieux) {
      try {
        await this.parcourirUneZone(lieu, erreurs, issues, lecture);
      } catch (e) {
        erreurs.push(`lieu ${lieu.nom} (f${lieu.forumId}) : ${raison(e)}`);
      }
    }

    const bilan: BilanDuPassage = {
      traitees: issues.length,
      erreurs,
      issues,
      inscrites: lecture.inscrites,
    };
    //  Une ligne par tâche et par passage, comme la table le demande.
    await this.journal.noter(TACHE_MESSAGES, lecture.inscrites, lecture.erreurs);
    await this.journal.noter(TACHE, bilan.traitees, erreurs);
    return bilan;
  }

  private async parcourirUneZone(
    zone: ZoneSauvage | LieuDeJeu,
    erreurs: string[],
    issues: { sujetId: number; issue: Resultat["issue"] }[],
    lecture: { inscrites: number; erreurs: string[] },
    aRelire: readonly { readonly messageId: number; readonly sujetId: number }[] = [],
  ): Promise<void> {
    const forumId = zone.forumId;
    const cle = cleDuCurseur(zone);
    const curseur = await this.suivi.dernierMessageLu(cle);
    const remues = await this.forum.sujetsRemues([forumId]);

    // ── LA RELÈVE NE REMONTE PAS LE TEMPS ──────────────────────────
    //  Au tout premier passage, le curseur vaut zéro : « tout est neuf ».
    //  Sans ce cas, la relève irait lire CHAQUE sujet jamais écrit dans
    //  les dix-sept zones — des centaines de pages — et dépasserait la
    //  durée maximale d'une fonction Edge avant d'avoir rien fait. Pire :
    //  elle clôturerait des sujets clos à la main il y a des mois.
    //
    //  Donc au premier passage on ne lit rien : on pose le curseur à
    //  l'instant présent. La relève s'occupe de ce qui arrive APRÈS son
    //  arrivée, et c'est la seule chose qu'elle puisse honnêtement faire.
    if (curseur === 0) {
      const maintenant = remues.reduce((m, s) => Math.max(m, s.dernierMessageId), 0);
      if (maintenant > 0) await this.suivi.avancer(cle, maintenant);
      //  ET ON LE DIT. Le 17 novembre, Callista : « quand je veux faire
      //  apparaître un Pokémon, il ne se passe rien ». Le forum venait
      //  d'être pris en charge, son message était le PLUS RÉCENT, et
      //  c'est lui qui a posé le curseur — donc il n'a jamais été lu.
      //
      //  LE COMPORTEMENT EST BON, SON SILENCE NE L'ÉTAIT PAS : le
      //  journal notait « messages · 0 traité · aucune erreur », ce qui
      //  se lit comme « rien à faire » alors que la vraie phrase est
      //  « j'ai sauté tout ce qui précède, exprès ». Il a fallu trois
      //  requêtes et une lecture du code pour retrouver ça ; une ligne
      //  l'aurait dit tout de suite.
      //
      //  C'est écrit dans `erreurs` parce que c'est le seul canal de
      //  texte du journal, et la phrase dit elle-même que ce n'en est
      //  pas une. Une colonne de plus pour une ligne par forum et par
      //  vie ne vaut pas une migration.
      if (maintenant > 0) {
        erreurs.push(
          `zone ${zone.nom} (f${forumId}) : PRISE EN CHARGE, pas une erreur — ` +
            `curseur posé au message ${maintenant}. Tout ce qui précède ne sera pas lu, ` +
            `y compris ce message-là : la relève commence au suivant.`,
        );
      }
      return;
    }

    let plusLoin = curseur;
    let incident = false;

    //  LES MESSAGES CORRIGÉS D'ABORD : ils sont plus anciens que tout ce
    //  qui va se lire, et leur sujet n'a pas forcément bougé — corriger
    //  un message ne remue rien.
    if (!("genre" in zone)) {
      for (const { sujetId } of remues) {
        const ids = aRelire.filter((r) => r.sujetId === sujetId && r.messageId <= curseur)
          .map((r) => r.messageId);
        if (ids.length > 0) await this.reprendre(zone, sujetId, ids, erreurs, lecture);
      }
    }

    for (const sujet of remues) {
      if (sujet.dernierMessageId <= curseur) continue;
      try {
        await this.traiterUnSujet(zone, sujet.sujetId, curseur, erreurs, issues, lecture);
        plusLoin = Math.max(plusLoin, sujet.dernierMessageId);
      } catch (e) {
        incident = true;
        erreurs.push(`sujet ${sujet.sujetId} (${zone.nom}) : ${raison(e)}`);
      }
    }

    // Voir la règle 2 en tête de fichier : en cas d'incident, on préfère
    // relire que perdre.
    if (!incident && plusLoin > curseur) await this.suivi.avancer(cle, plusLoin);
  }

  private async reprendre(
    zone: ZoneSauvage,
    sujetId: number,
    ids: readonly number[],
    erreurs: string[],
    lecture: { inscrites: number; erreurs: string[] },
  ): Promise<void> {
    try {
      const { repris, bilan } = await this.lecture.reprendre(zone, sujetId, ids);
      lecture.inscrites += bilan.traitees;
      lecture.erreurs.push(...bilan.erreurs);
      for (const id of repris) await this.refus?.relu(id);
    } catch (e) {
      erreurs.push(`sujet ${sujetId} (${zone.nom}), relecture : ${raison(e)}`);
    }
  }

  private async traiterUnSujet(
    zone: ZoneSauvage | LieuDeJeu,
    sujetId: number,
    depuisMessageId: number,
    erreurs: string[],
    issues: { sujetId: number; issue: Resultat["issue"] }[],
    lecture: { inscrites: number; erreurs: string[] },
  ): Promise<void> {
    //  TÂCHE 1 D'ABORD. Voir l'en-tête : clôturer avant d'avoir inscrit
    //  perdrait la dernière action du joueur, et pour de bon.
    const lu =
      await ("genre" in zone
        ? this.lecture.executerSur(null, sujetId, depuisMessageId, zone)
        : this.lecture.executerSur(zone, sujetId, depuisMessageId));
    lecture.inscrites += lu.traitees;
    lecture.erreurs.push(...lu.erreurs);

    for (const demande of await this.demandes.demandesDeCloture(sujetId, depuisMessageId)) {
      const joueurId = await this.jeu.joueurDuCompte(demande.auteurId);
      if (joueurId === null) {
        // Cas normal et non bloquant : quelqu'un sans fiche validée a écrit
        // `[cloture]`. On le signale, on ne clôture pas, et on ne compte
        // pas ça comme une panne de la zone.
        erreurs.push(
          `sujet ${sujetId} : ${demande.auteurPseudo} (compte ${demande.auteurId}) ` +
            `n'est lié à aucun joueur, clôture ignorée`,
        );
        continue;
      }

      const resultat = await this.cloturer.executer({
        sujetId,
        demandeurId: joueurId,
        demandeurPseudo: demande.auteurPseudo,
      });
      issues.push({ sujetId, issue: resultat.issue });
    }
  }
}
