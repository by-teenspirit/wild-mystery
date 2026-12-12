// ════════════════════════════════════════════════════════════════════
//  src/application/recevoir-les-fossiles.ts
//
//  LE COMPTOIR DU LABORATOIRE : il lit t99, reconnaît les paniers que
//  les joueurs y posent, et met une demande d'analyse en file par
//  fossile réclamé.
//
//  ── LA PIÈCE QUI MANQUAIT ────────────────────────────────────────────
//
//  La moitié arrière existait depuis des semaines et tournait à vide :
//  `analyse_fossile` savait recevoir, `RendreLesFossiles` savait
//  annoncer. Mais le panier écrivait `[[WM-FOSSILE:…]]` dans un message
//  que PERSONNE ne lisait — la relève ne connaissait que les blocs
//  `[[WM-ACTION:…]]`, et aucun de ses quinze verbes ne réveille un
//  fossile. Un joueur pouvait donc remplir son panier, l'envoyer, et
//  n'obtenir jamais de réponse.
//
//  ── UN MESSAGE, UN CODE, PLUSIEURS RANGS ─────────────────────────────
//
//  Le code est celui DU MESSAGE, et il est partagé par toutes les
//  demandes qu'il porte. C'est voulu : le laboratoire répond en UN
//  message qui les annonce ensemble (« un message qui les annonce tous
//  ensemble », 9 décembre), et un code par pokémon ferait cinq codes
//  dans une réponse qui n'en vérifie qu'une.
//
//  Le rang, lui, est propre à chaque demande — c'est sa place dans le
//  panier. C'est la moitié de la clef `(message_id, rang)` que la 0116
//  a posée, et c'est ce qui rend l'ensemble idempotent : relire le même
//  message ne crée pas une seconde analyse, il rend celle qui existe.
//
//  ── ON AVANCE LE CURSEUR, MAIS SEULEMENT SUR CE QU'ON A FINI ─────────
//
//  Le curseur ne va jamais au-delà du dernier message traité SANS
//  incident. Un message dont une demande n'a pas pu être mise en file
//  arrête l'avancée : le passage suivant le relira. C'est la règle que
//  `ParcourirLesZones` applique déjà, et pour la même raison — un
//  curseur qui saute un message le perd pour toujours, alors qu'un
//  curseur qui piétine ne coûte qu'une relecture.
//
//  ── CE QU'ON NE FAIT PAS ─────────────────────────────────────────────
//
//  · **On ne poste rien.** Mettre en file et annoncer sont deux tâches,
//    et `RendreLesFossiles` fait la seconde. Poster ici rendrait le
//    verdict avant que la base l'ait accepté.
//  · **On ne juge pas la demande.** Un fossile inconnu, une paire
//    impossible, seize demandes : le domaine l'a déjà écarté en lisant
//    le marqueur, et ce qu'il a écarté est RAPPORTÉ, pas tu.
// ════════════════════════════════════════════════════════════════════

import { lireLeMarqueurDeReveil, objetsDuReveil } from "../domaine/fossile.ts";
import type {
  CurseurDeSujet,
  DemandesDeFossile,
  LecteurDeDemandesDeFossile,
  Signataire,
  TableDesFossiles,
} from "./ports.ts";
import { codeDepuisEmpreinte } from "../domaine/code.ts";

/** Ce qu'un passage du comptoir a fait, pour le journal. */
export type BilanDuComptoir = {
  /** Les messages où au moins une demande a été mise en file. */
  readonly messages: number;
  /** Les demandes mises en file, rangs compris. */
  readonly demandes: number;
  /** Celles que le domaine a refusées, avec leur raison, telles quelles. */
  readonly ecartees: readonly string[];
  /** Ce qui a empêché d'avancer. Non vide veut dire : on repassera. */
  readonly erreurs: readonly string[];
};

export class RecevoirLesFossiles {
  constructor(
    private readonly lecteur: LecteurDeDemandesDeFossile,
    private readonly curseur: CurseurDeSujet,
    private readonly table: TableDesFossiles,
    private readonly demandes: DemandesDeFossile,
    private readonly signataire: Signataire,
  ) {}

  async passer(sujetId: number): Promise<BilanDuComptoir> {
    const depuis = await this.curseur.ou(sujetId);
    const lus = await this.lecteur.demandesDuSujet(sujetId, depuis);
    if (lus.length === 0) {
      return { messages: 0, demandes: 0, ecartees: [], erreurs: [] };
    }

    const table = await this.table.fossiles();
    const ecartees: string[] = [];
    const erreurs: string[] = [];
    let messages = 0;
    let demandes = 0;

    //  LE CURSEUR NE DÉPASSE PAS LE DERNIER MESSAGE SANS INCIDENT, donc
    //  on le tient à part et on cesse de le bouger dès qu'une demande
    //  échoue — sans pour autant abandonner les messages suivants, qui
    //  n'y sont pour rien.
    let sur = depuis;
    let encoreSur = true;

    //  L'ORDRE EST CELUI DU SUJET. `demandesDuSujet` rend les messages
    //  dans l'ordre où ils ont été postés, et le curseur n'a de sens que
    //  dans cet ordre-là.
    for (const message of lus) {
      const lecture = lireLeMarqueurDeReveil(message.marqueur);
      if (lecture === null) {
        //  Un marqueur qu'on n'arrive pas à lire du tout. L'adaptateur
        //  n'aurait pas dû le rendre, mais ce n'est pas une raison pour
        //  bloquer le sujet : on le note et on passe.
        ecartees.push(`message ${message.messageId} : marqueur illisible`);
        if (encoreSur) sur = message.messageId;
        continue;
      }

      for (const raison of lecture.ecartees) {
        ecartees.push(`message ${message.messageId} : ${raison}`);
      }

      const code = codeDepuisEmpreinte(
        await this.signataire.empreinte(
          `fossile|${sujetId}|${message.messageId}|${message.auteurId}`,
        ),
      );

      let completes = true;
      for (const demande of lecture.demandes) {
        const objets = objetsDuReveil(demande, table);
        if (objets === null) {
          //  Une clef que la table ne connaît pas. Le domaine la nomme
          //  déjà dans `ecartees` quand elle est malformée ; ici elle
          //  est bien formée mais inconnue, et ça se dit aussi.
          ecartees.push(
            `message ${message.messageId}, rang ${demande.rang} : fossile inconnu`,
          );
          continue;
        }
        try {
          await this.demandes.demander({
            objetId: objets.objetId,
            objetId2: objets.objetId2,
            messageId: message.messageId,
            sujetId,
            //  L'AUTEUR DU MESSAGE, et c'est par là que la base
            //  retrouve le joueur. Pas le propriétaire du sujet : t99
            //  est commun, et chacun y poste son propre panier.
            forumUserId: message.auteurId,
            code,
            rang: demande.rang,
          });
          demandes += 1;
        } catch (e) {
          completes = false;
          erreurs.push(
            `message ${message.messageId}, rang ${demande.rang} : ${
              e instanceof Error ? e.message : String(e)
            }`,
          );
        }
      }

      if (demandes > 0 && completes) messages += 1;
      //  UNE DEMANDE EN ÉCHEC FIGE LE CURSEUR ICI. Les messages suivants
      //  sont tout de même traités — ils sont idempotents — mais le
      //  passage suivant recommencera à celui-ci.
      if (!completes) encoreSur = false;
      if (encoreSur) sur = message.messageId;
    }

    if (sur > depuis) await this.curseur.avance(sujetId, sur);
    return { messages, demandes, ecartees, erreurs };
  }
}
