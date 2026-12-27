// ════════════════════════════════════════════════════════════════════
//  src/application/poster-les-fouilles.ts
//
//  Publier la réponse d'une fouille, sous le message qui l'a demandée.
//
//  « La fouille ne fonctionne pas » — 3 décembre. Elle fonctionnait :
//  elle ne disait rien. La recherche poste sa carte tout de suite, le
//  combat aussi ; la fouille était la seule des trois à se taire, et
//  son gain n'apparaissait qu'au bilan, à la clôture du sujet.
//
//  LA MÊME FORME QUE `poster-les-rencontres.ts` ET `poster-les-tours.ts`,
//  sans chercher à factoriser les trois : inscrire la fouille est le
//  point de non-retour, poster est une tâche qu'on repasse. Un joueur
//  dont le message ne part pas garde son gain — il est au registre — et
//  le message part au passage suivant.
//
//  **Reposter est sans danger** : l'adaptateur de publication pose un
//  marqueur dans chaque message et, quand un envoi échoue sans réponse,
//  relit le sujet pour voir si son marqueur y est. Le code dérive du
//  MESSAGE du joueur, donc un reposté porte le même marqueur.
// ════════════════════════════════════════════════════════════════════

import { avecLesAvantages } from "./avantages.ts";
import type { Avantages } from "./ports.ts";
import type {
  AdressesDObjets,
  FouillesEnAttente,
  JournalDeReleve,
  PosteurSurForum,
  Signataire,
} from "./ports.ts";
import { codeDepuisEmpreinte } from "../domaine/code.ts";
import { redigerLaFouille } from "./message-de-fouille.ts";
import type { AdresseDUnObjet } from "./vignette-objet.ts";

export const TACHE = "fouilles";

/** Au-delà, on arrête de réessayer en silence : un message qui a échoué
 *  dix fois ne passera pas à la onzième sans intervention — sujet
 *  verrouillé, supprimé, ou compte de publication bloqué. Il reste en
 *  file, mais il est signalé à chaque passage. */
export const ESSAIS_AVANT_DE_CRIER = 10;

export type FouillePubliee = {
  readonly sujetId: number;
  /** Le message du joueur, celui qui a fouillé. */
  readonly fouilleMessageId: number;
  /** Le message du Maître du Jeu, celui qu'on vient de poster. */
  readonly messageId: number;
};

export type FouillesDuPassage = {
  readonly publiees: readonly FouillePubliee[];
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class PosterLesFouilles {
  constructor(
    private readonly file: FouillesEnAttente,
    private readonly forum: PosteurSurForum,
    private readonly signataire: Signataire,
    private readonly journal: JournalDeReleve,
    private readonly combien = 10,
    /** Le composeur d'adresses d'images, pour le sprite de ce qu'on
     *  trouve au sol. `null` — ou une composition qui échoue — donne un
     *  message sans image, et c'est tout : une fouille ne doit pas
     *  rester en file parce qu'une illustration manque.
     *
     *  UN PORT PLUTÔT QUE LA CARTE. Une adresse vient de deux sources
     *  — le catalogue chez PokéAPI, les fossiles dans le dépôt — et
     *  cette tâche n'a pas à le savoir : elle demande une adresse, elle
     *  en reçoit une ou rien.
     *
     *  EN DERNIER, APRÈS `combien`. Mis avant, il décalait les appels
     *  qui passaient déjà `combien` en cinquième position — et le
     *  compilateur l'a dit tout de suite, ce qui vaut mieux qu'un
     *  nombre lu comme un composeur d'adresses à l'exécution. */
    private readonly adresses: AdressesDObjets | null = null,
    /** Le badge du groupe (0183). */
    private readonly avantages: Avantages | null = null,
  ) {}

  async executer(): Promise<FouillesDuPassage> {
    const publiees: FouillePubliee[] = [];
    const erreurs: string[] = [];

    //  UNE SEULE FOIS PAR PASSAGE, et jamais au prix d'une fouille.
    //  Le composeur sert à toutes les fouilles du lot ; le refaire par
    //  fouille serait deux lectures de plus pour des fichiers qui ne
    //  bougent pas. Et s'il ne se compose pas, on poste sans image :
    //  un message sans sprite vaut mieux qu'une fouille qui reste en
    //  file.
    let adresseDe: AdresseDUnObjet | null = null;
    const motifsSansImage: string[] = [];
    try {
      adresseDe = this.adresses === null ? null : await this.adresses.composer();
      if (adresseDe === null && this.adresses !== null) {
        motifsSansImage.push(...(this.adresses.motifs ?? ["raison inconnue"]));
      }
    } catch (e) {
      adresseDe = null;
      motifsSansImage.push(raison(e));
    }

    //  LA PIÈCE NE DÉPEND DE RIEN : le dessin est dans le dépôt, donc
    //  elle reste bonne les jours où le catalogue et la table des
    //  fossiles tombent tous les deux.
    const piece = this.adresses?.pokedollars?.() ?? null;
    const oeuf = this.adresses?.oeuf?.() ?? null;

    const aPoster = await this.file.aPoster(this.combien);

    //  ── ON POSTE SANS IMAGE, MAIS ON LE DIT ───────────────────────
    //
    //  « Quand la fouille passe, on peut avoir les sprites de ce qu'on
    //  trouve ? » — 17 décembre. Le code en pose un depuis le 11, et
    //  deux fouilles qui avaient trouvé un objet étaient parties sans.
    //
    //  LE CHOIX DE POSTER QUAND MÊME EST LE BON : une fouille qui
    //  reste en file est pire qu'une fouille sans sprite. Mais trois
    //  `catch` superposés en faisaient un silence, et un silence ne se
    //  répare pas — on ne le voit jamais.
    //
    //  ON NE CRIE QUE SI ÇA COMPTE : une fournée de bredouilles et de
    //  pokédollars n'attend aucune image, et gronder pour elle
    //  noierait le journal cinq minutes sur cinq.
    const SANS_IMAGE = new Set(["bredouille", "pokedollars"]);
    if (motifsSansImage.length > 0 && aPoster.some((f) => !SANS_IMAGE.has(f.issue))) {
      erreurs.push(
        `aucune image pour cette fournée : ${motifsSansImage.join(" · ")}`,
      );
    }

    for (const f of aPoster) {
      try {
        //  LE CODE EST DÉRIVÉ DU MESSAGE DU JOUEUR, donc stable. Un
        //  reposté après incident porte le même code que celui qui
        //  n'était pas parti — sans ça, le marqueur de l'adaptateur ne
        //  reconnaîtrait pas son propre message et on en publierait
        //  deux sous le même message de joueur.
        const code = codeDepuisEmpreinte(
          await this.signataire.empreinte(`fouille|${f.messageId}`),
        );
        const messageId = await this.forum.repondre(
          f.sujetId,
          f.mentionne,
          await avecLesAvantages(
            redigerLaFouille(f, adresseDe, piece, oeuf),
            f.messageId,
            this.avantages,
          ),
          code,
        );
        await this.file.postee(f.messageId, messageId);
        publiees.push({
          sujetId: f.sujetId,
          fouilleMessageId: f.messageId,
          messageId,
        });
      } catch (e) {
        //  Une fouille qui ne part pas n'empêche pas les autres : le
        //  forum peut refuser un sujet verrouillé et accepter le
        //  suivant.
        const essais = await this.file.echouee(f.messageId, raison(e));
        const cri = essais >= ESSAIS_AVANT_DE_CRIER
          ? ` — ${essais} essais, ça ne passera pas tout seul, il faut regarder`
          : "";
        erreurs.push(`fouille du sujet ${f.sujetId} : ${raison(e)}${cri}`);
      }
    }

    await this.journal.noter(TACHE, publiees.length, erreurs);
    return { publiees, erreurs };
  }
}
