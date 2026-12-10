// ════════════════════════════════════════════════════════════════════
//  src/application/rendre-les-fossiles.ts
//  Tâche 5 de la relève : le laboratoire.
//
//  Les analyses qui attendent une réponse sont tranchées par la base,
//  et chacune reçoit son message. Ce fichier ORCHESTRE : il ne décide
//  ni de l'espèce, ni du refus — `rendre_fossile` le fait et le garde.
//
//  ── AUCUN RÉGLAGE, ET C'EST LE POINT ────────────────────────────────
//
//  Pas de `Comptoir`, pas de curseur, pas de `data/laboratoires.json` :
//  chaque analyse porte son `sujetId` depuis `0017`, donc la réponse
//  part là où la demande a été faite. Un second laboratoire — un stand
//  d'évent, un PNJ de passage — ne demande pas une ligne de code.
//
//  C'est `PosterLesBilans` et pas `ServirUneCommande`.
//
//  ── UNE ANNONCE QUI NE PART PAS N'ARRÊTE RIEN ───────────────────────
//
//  Contrairement à la boutique, qui s'arrête au premier reçu manqué.
//  La différence est la même qu'entre `PosterLesBilans` et elle : les
//  commandes sont ORDONNÉES par un curseur, et avancer par-dessus un
//  trou perdrait le reçu du trou pour toujours. Ici chaque analyse a son
//  propre état en base — `annonce_le is null` EST la file —, donc le
//  forum peut refuser un sujet verrouillé et accepter le suivant.
//
//  Et reposter est sans danger : `rendre_fossile` est idempotente depuis
//  `0017`, et l'adaptateur de publication reconnaît son marqueur si le
//  message était en fait passé.
//
//  ── UN MESSAGE PAR DEMANDE, PAS PAR POKÉMON ─────────────────────────
//
//  Callista a tranché le 9 décembre : « un message qui les annonce tous
//  ensemble ». Un panier de cinq fossiles reçoit UNE réponse, avec un
//  bloc par pokémon dans l'ordre des rangs.
//
//  LE REGROUPEMENT SE FAIT SUR `messageId`, et la file les livre déjà
//  entiers : depuis la `0116`, sa limite se compte en demandes et pas
//  en lignes, donc toutes les analyses d'un message arrivent ensemble.
//  Ce fichier n'a pas à se demander si le dernier groupe est complet.
//
//  LE CODE EST CELUI DU RANG 1. Les analyses d'une même demande en
//  partagent un seul — la relève le passe à `demander_une_analyse` une
//  fois par rang —, mais les analyses d'avant le panier ont chacune le
//  leur. Prendre celui du premier rang est juste dans les deux cas, et
//  c'est lui que l'adaptateur retrouvera dans le sujet si le message
//  était en fait parti.
//
//  ── ET UN GROUPE S'ANNONCE ENTIER, OU PAS DU TOUT ───────────────────
//
//  Si une seule analyse du groupe n'a pas de verdict — la base n'a pas
//  répondu, ou il manque sa ligne de `fossile_espece` —, LE GROUPE
//  ATTEND. On ne poste pas la moitié d'une demande : le passage suivant
//  reprendra le même groupe, et `rendre_fossile` est idempotente, donc
//  les verdicts déjà rendus sont rejoués à l'identique.
//
//  C'EST LE PRIX DE SON CHOIX, et il est réel : un fossile sans espèce
//  au milieu d'un panier de cinq retient les quatre autres aussi
//  longtemps que la ligne manque. Le journal le crie à chaque passage,
//  comme avant — c'est le signal, et il est maintenant quatre fois plus
//  cher à ignorer.
//
//  ── UNE ANALYSE IMPOSSIBLE NE BLOQUE PAS LA FILE ────────────────────
//
//  `impossible` veut dire qu'aucune espèce n'est rattachée à ce fossile :
//  **notre donnée qui manque**, pas la faute du joueur. L'analyse reste
//  donc en attente pour toujours — c'est voulu, elle repartira le jour où
//  la ligne existera.
//
//  Conséquence : on ne lui écrit RIEN. Lui répondre « impossible » à
//  chaque passage lui enverrait un message toutes les cinq minutes pour
//  un défaut qui n'est pas le sien. On passe à la suivante, et on le dit
//  dans le journal — où Callista le verra, à chaque passage, jusqu'à ce
//  que la ligne soit écrite. C'est le signal le plus fort qu'on puisse
//  donner sans réveiller le joueur.
//
//  ELLE OCCUPE SA PLACE DANS LA LIMITE, et c'est le prix assumé : à dix
//  analyses impossibles au même moment, le passage ne ferait plus rien
//  d'autre. Il crierait dix fois par passage, ce qui se remarque
//  nettement plus qu'une file qui avance.
// ════════════════════════════════════════════════════════════════════

import {
  blocDeRefus,
  blocDeResurrection,
  redigerLeBilanDuLaboratoire,
} from "./resurrection.ts";
import type {
  AnalyseAAnnoncer,
  Fossiles,
  JournalDeReleve,
  PosteurSurForum,
  TraitsDesEspeces,
  VerdictDeFossile,
} from "./ports.ts";
import { reveiller } from "../domaine/fossile.ts";

export const TACHE = "fossiles";

/** Au-delà, on arrête de réessayer en silence. Même seuil et même raison
 *  que `PosterLesBilans` : une annonce qui a échoué dix fois ne passera
 *  pas à la onzième sans intervention. */
export const ESSAIS_AVANT_DE_CRIER = 10;

export type FossileRendu = {
  readonly analyseId: string;
  readonly pseudo: string;
  readonly espece: string;
  /** Vrai si la base n'a fait que rejouer son verdict : on n'a reposté
   *  que l'annonce. Compté à part, sinon une coupure réseau gonflerait
   *  le nombre de réanimations du journal. */
  readonly deja: boolean;
};

export type FossileRefuse = {
  readonly analyseId: string;
  readonly pseudo: string;
  readonly motif: string;
};

export type PassageDeLaboratoire = {
  readonly rendus: readonly FossileRendu[];
  readonly refuses: readonly FossileRefuse[];
  /** Les analyses qu'on ne peut pas trancher faute de donnée. Rendues à
   *  part des erreurs parce qu'elles ne sont pas une panne : elles
   *  attendent une ligne de `fossile_espece`. */
  readonly bloquees: readonly string[];
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class RendreLesFossiles {
  constructor(
    private readonly fossiles: Fossiles,
    private readonly forum: PosteurSurForum,
    private readonly journal: JournalDeReleve,
    /*  LES TRAITS DE L'ESPÈCE, pour tirer le sexe et le talent. Le
        même objet que la rencontre reçoit — `data/genres.json` et
        `data/talents.json` — et la fonction Edge le monte déjà.

        FACULTATIF, et on s'en passe sans rien casser : sans lui le
        pokémon sort « sexe inconnu, pas de talent », ce qui était
        l'état du 3 au 4 décembre. Les harnais et les essais qui ne
        s'en soucient pas n'ont donc rien à monter. */
    private readonly combien = 10,
    private readonly traits: TraitsDesEspeces | null = null,
  ) {}

  async executer(): Promise<PassageDeLaboratoire> {
    const rendus: FossileRendu[] = [];
    const refuses: FossileRefuse[] = [];
    const bloquees: string[] = [];
    const erreurs: string[] = [];

    //  LES TRAITS SONT LUS UNE FOIS PAR PASSAGE, pas une fois par
    //  analyse : c'est un fichier de 955 espèces, et la rencontre fait
    //  pareil. Illisibles, on continue sans — un pokémon sans talent
    //  vaut mieux qu'une file bloquée, et l'erreur part au journal
    //  avec les autres.
    let lesTraits:
      | ((especeId: number) => {
        readonly tauxDeGenre: number;
        readonly talents: readonly number[];
      } | null)
      | null = null;
    if (this.traits !== null) {
      try {
        lesTraits = await this.traits.pourLeTirage();
      } catch (e) {
        erreurs.push(
          `les traits des espèces sont illisibles (${raison(e)}) : les fossiles ` +
            `réveillés ce passage sortent sans sexe ni talent`,
        );
      }
    }

    //  ── LES ANALYSES ARRIVENT GROUPÉES PAR DEMANDE ──────────────────
    //
    //  `aAnnoncer` rend des demandes entières depuis la `0116`. On les
    //  range par `messageId` en gardant l'ordre d'arrivée — le plus
    //  ancien d'abord, comme avant — et les rangs dans l'ordre.
    const groupes = new Map<number, AnalyseAAnnoncer[]>();
    for (const analyse of await this.fossiles.aAnnoncer(this.combien)) {
      const deja = groupes.get(analyse.messageId);
      if (deja === undefined) groupes.set(analyse.messageId, [analyse]);
      else deja.push(analyse);
    }

    for (const [messageId, groupe] of groupes) {
      groupe.sort((a, b) => a.rang - b.rang);
      const pseudo = groupe[0].pseudo;
      const sujetId = groupe[0].sujetId;
      const code = groupe[0].code;

      //  ── D'ABORD LES VERDICTS, ENSUITE LE MESSAGE ──────────────────
      //
      //  Dans cet ordre parce qu'un groupe s'annonce entier : il faut
      //  les avoir tous avant d'écrire une ligne.
      const blocs: (readonly string[])[] = [];
      const faits: { analyse: AnalyseAAnnoncer; verdict: VerdictDeFossile }[] = [];
      let incomplet = false;

      for (const analyse of groupe) {
        const { analyseId } = analyse;
        let verdict;
        try {
          //  LE TIRAGE EST FAIT ICI, AVANT L'APPEL, et pas en SQL : même
          //  règle qu'à la capture depuis la 0086. L'espèce vient de la
          //  file (0105) parce que le sexe se tire sur SON taux de
          //  genre ; quand elle manque, c'est le cas `impossible` et il
          //  n'y a rien à tirer.
          const reveil = analyse.especeId === null
            ? undefined
            : reveiller(analyseId, lesTraits === null ? null : lesTraits(analyse.especeId));
          verdict = await this.fossiles.rendre(analyseId, reveil);
        } catch (e) {
          //  La base n'a pas répondu, ou l'analyse a disparu. Rien n'est
          //  perdu — elle reste en file —, et le groupe attend.
          erreurs.push(`analyse ${analyseId} (${pseudo}) : ${raison(e)}`);
          incomplet = true;
          continue;
        }

        if (verdict.etat === "impossible") {
          //  Voir l'en-tête : on n'écrit rien au joueur, et on le dit ici.
          bloquees.push(analyseId);
          erreurs.push(
            `analyse ${analyseId} (${pseudo}, ${analyse.fossile}) : ${verdict.motif} — ` +
              `${verdict.detail} Il manque une ligne dans « fossile_espece ». ` +
              "Le joueur n'a rien perdu et n'est pas prévenu : sa demande " +
              `repartira toute seule. Elle retient les ${groupe.length - 1} autre(s) ` +
              "demande(s) du même message, qui s'annoncent ensemble.",
          );
          incomplet = true;
          continue;
        }

        blocs.push(
          verdict.etat === "rendue"
            ? blocDeResurrection({
              pseudo,
              fossile: analyse.fossile,
              //  TOUT CE QUE LE MESSAGE DIT VIENT DU VERDICT. Voir
              //  l'en-tête de `resurrection.ts` : une constante de notre
              //  côté a annoncé un niveau 15 sur un pokémon de niveau 5.
              espece: verdict.espece,
              niveau: verdict.niveau,
              sexe: verdict.sexe,
              chromatique: verdict.chromatique,
              ou: verdict.ou,
            })
            : blocDeRefus(analyse.fossile, verdict.detail),
        );
        faits.push({ analyse, verdict });
      }

      //  UN GROUPE INCOMPLET N'EST PAS ANNONCÉ. Le passage suivant le
      //  reprendra en entier, et les verdicts déjà rendus seront rejoués
      //  à l'identique.
      if (incomplet || blocs.length === 0) continue;

      const corps = redigerLeBilanDuLaboratoire(pseudo, blocs, code);

      try {
        //  SI C'EST `annoncee` QUI ÉCHOUE, le message est parti et les
        //  analyses restent en file. Le passage suivant rejoue les mêmes
        //  verdicts, l'adaptateur retrouve son marqueur dans le sujet et
        //  rend l'identifiant du message déjà posté sans en publier un
        //  second, et `annoncee` repasse. Rien à prévoir de plus.
        const posteId = await this.forum.repondre(sujetId, pseudo, corps, code);
        for (const { analyse } of faits) {
          await this.fossiles.annoncee(analyse.analyseId, posteId);
        }
      } catch (e) {
        //  ON COMPTE L'ESSAI SUR TOUTES LES ANALYSES DU GROUPE : elles
        //  partent ensemble, donc elles échouent ensemble, et un seuil
        //  qui ne monterait que sur la première laisserait les autres
        //  réessayer en silence pour toujours.
        let essais = 0;
        for (const { analyse } of faits) {
          essais = Math.max(essais, await this.fossiles.echouee(analyse.analyseId, raison(e)));
        }
        const cri = essais >= ESSAIS_AVANT_DE_CRIER
          ? ` — ${essais} essais, ça ne passera pas tout seul, il faut regarder`
          : "";
        erreurs.push(`annonce du message ${messageId} (${pseudo}) : ${raison(e)}${cri}`);
        continue;
      }

      for (const { analyse, verdict } of faits) {
        if (verdict.etat === "rendue") {
          rendus.push({
            analyseId: analyse.analyseId,
            pseudo,
            espece: verdict.espece,
            deja: verdict.deja,
          });
        } else if (verdict.etat === "refusee") {
          refuses.push({ analyseId: analyse.analyseId, pseudo, motif: verdict.motif });
        }
      }
    }

    await this.journal.noter(TACHE, rendus.length + refuses.length, erreurs);
    return { rendus, refuses, bloquees, erreurs };
  }
}
