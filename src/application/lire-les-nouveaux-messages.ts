// ════════════════════════════════════════════════════════════════════
//  src/application/lire-les-nouveaux-messages.ts
//
//  La tâche 1 de la relève (planche 45) : lire les messages parus depuis
//  le dernier passage, y reconnaître les blocs d'action, et **écrire les
//  lignes du registre**.
//
//  C'EST LA TÂCHE QUI DONNE UN SENS AUX BOUTONS. Sans elle, « Fouiller la
//  zone » écrit un bloc que personne ne lit. Avec elle, le bloc devient
//  une ligne de registre, et la clôture (tâche 2) la verse.
//
//  ── LE REGISTRE EST UN JOURNAL, PAS UN SOLDE ─────────────────────────
//
//  Rien n'est appliqué ici. Le joueur ne gagne pas ses Pokédollars en
//  fouillant : il gagne une LIGNE, et la ligne est versée à la clôture,
//  ou effacée si le sujet est abandonné. C'est la règle 1 de la planche
//  45, et c'est elle qui permet d'écrire trois RP en parallèle sans
//  réserver trois fois la même Poké Ball.
//
//  ── LE TIRAGE EST FIGÉ AU MESSAGE ────────────────────────────────────
//
//  La graine est l'identifiant du message, et rien d'autre. Deux
//  conséquences qu'on tient pour des garanties :
//
//  · **rejouer le même message donne le même résultat**, donc une
//    contestation se trancher en recalculant au lieu d'en débattre ;
//  · **relire un message déjà lu ne crée rien**, parce que la base refuse
//    un doublon `(message_id, type)`. La relève peut donc repasser sur
//    une zone sans rien abîmer — et elle le fait, chaque fois qu'un
//    incident empêche d'avancer le curseur.
//
//  ── CE QU'ON NE FAIT PAS, ET POURQUOI ────────────────────────────────
//
//  · **On ne touche pas au curseur.** `ParcourirLesZones` le tient déjà,
//    et deux tâches qui avancent le même curseur se voleraient des
//    messages. Cette tâche reçoit l'intervalle à lire, elle ne le décide
//    pas.
//  · **On ne poste rien.** Le bilan en cours est un module, pas un
//    message (planche 45 §5). Un joueur qui fouille ne reçoit pas de
//    réponse automatique dans le fil.
//  · **On ne note rien au journal.** Cette tâche s'exécute SUR UN SUJET,
//    et `releve_journal` tient une ligne par tâche et par PASSAGE. Noter
//    ici écrirait une ligne par sujet lu : le journal deviendrait
//    illisible le jour où il servirait. C'est `ParcourirLesZones`, qui
//    tient le passage, qui note — pour cette tâche comme pour la sienne.
//  · **On n'échoue jamais en bloc.** Un message illisible, un joueur sans
//    fiche, une zone sans faune : chacun est noté et on continue. Une
//    action perdue est un incident ; seize actions perdues parce que la
//    première a échoué serait une panne.
// ════════════════════════════════════════════════════════════════════

import { MOTIF_ANNONCE } from "./message-de-refus.ts";
import { MOTS_POUR_UNE_RENCONTRE } from "../domaine/reponse-de-rp.ts";
import type { Evenement } from "../domaine/cloture.ts";
import { codeDepuisEmpreinte } from "../domaine/code.ts";
import { lireLesDepots } from "../domaine/depot-en-pension.ts";
import { quelFossile } from "../domaine/fossile.ts";
import { estUneDemandeDePension } from "../domaine/action.ts";
import { fouiller } from "../domaine/fouille.ts";
import {
  fouillerSelonLaNature,
  type Nature,
  tirerUneRencontreSelonLaNature,
} from "../domaine/nature.ts";
import {
  eclore,
  especeQuiSort,
  lireLaDemandeDEclosion,
  remonterAuStade1,
} from "../domaine/oeuf.ts";
import { conditionDeLaZone, estLaNuit, tempsDuJour } from "../domaine/meteo.ts";
import { type EntreeDeTable, tirerUneRencontre } from "../domaine/rencontre.ts";
import { type RegionDeBreche, tableDeLaBreche, tableDesOeufs } from "../domaine/breche.ts";
import { estUneDemandeDeCombat, type JouerUnTour } from "./jouer-un-tour.ts";
import type { Defis, TraitsDesEspeces } from "./ports.ts";
import type { Action } from "../domaine/action.ts";
import type {
  ActionLue,
  Avantages,
  Breches,
  CatalogueDesBreches,
  Combats,
  DemandeDEclosionLue,
  DepotEnPensionLu,
  Duels,
  EtatDuJeu,
  Faune,
  FouilleResolue,
  FouillesDuJeu,
  Horloge,
  LecteurDActions,
  LecteurDeDemandesDEclosion,
  LecteurDeDepotsEnPension,
  LieuDeJeu,
  OeufEnAttente,
  Oeufs,
  Pensions,
  PriseDAvantage,
  RefusDuJeu,
  RegionOuverte,
  Registre,
  Signataire,
  TableDeButin,
  TableDesFossiles,
  ZoneSauvage,
} from "./ports.ts";

export const TACHE = "messages";

/** L'heure locale d'un joueur, pour savoir s'il fait nuit chez lui.
 *
 *  Décidé avec Callista le 2 octobre : **le jour et la nuit suivent
 *  l'heure du JOUEUR, la météo suit le jour du SERVEUR.** Deux joueurs
 *  dans le même sujet peuvent donc croiser l'un un Noctali, l'autre un
 *  Pikachu — et c'est voulu : on ne va pas demander à quelqu'un de jouer
 *  à trois heures du matin pour voir les Pokémon nocturnes. */
export interface HeuresDesJoueurs {
  /** L'heure locale du joueur, de 0 à 23. */
  heureLocaleDe(joueurId: string): Promise<number>;
}

export type LigneEcrite = {
  readonly sujetId: number;
  readonly messageId: number;
  readonly joueurId: string;
  readonly type: Evenement["type"];
};

export type BilanDeLecture = {
  /** Les actions menées à bien, c'est-à-dire devenues une ligne. */
  readonly traitees: number;
  readonly erreurs: readonly string[];
  readonly lignes: readonly LigneEcrite[];
  /** Le plus grand identifiant de message LU pendant ce passage, ou
   *  `depuisMessageId` si le sujet n'avait rien de neuf.
   *
   *  ── POUR LES APPELANTS QUI PORTENT LEUR PROPRE CURSEUR ──────────
   *
   *  `ParcourirLesZones` n'en a pas besoin : il tient son curseur
   *  depuis la liste des sujets du forum, qui lui donne déjà le
   *  dernier message de chacun. La tâche de la pension, elle, lit UN
   *  sujet et n'a pas cette liste — sans ce nombre, elle relirait le
   *  même message à chaque passage, ou devrait le deviner. */
  readonly dernierLu: number;
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

/** Ce qu'une action produit : des lignes de registre, et — pour une
 *  fouille — ce qu'il faudra en dire.
 *
 *  LES DEUX NE SE DÉDUISENT PAS L'UN DE L'AUTRE. Une bredouille n'a
 *  aucune ligne de registre et a quelque chose à dire ; un tour de
 *  combat a des lignes et ne passe pas par cette file, parce qu'il a la
 *  sienne (`tours_a_poster`, 0057). */
type Resolution = {
  readonly evenements: readonly Evenement[];
  readonly fouille: FouilleResolue | null;
};

/*  ── CE QU'UN REFUS DE PENSION DIT AU JOUEUR ────────────────────────

    La base rend des CODES — `PENSION_PLEINE`, `PAS_ENCORE_PRIS` — et un
    code posté dans un sujet ne se lit pas. Chacun devient donc une
    phrase, et chaque phrase dit CE QU'IL FAUT FAIRE quand il y a
    quelque chose à faire : « reprends-en un d'abord » vaut mieux que
    « limite atteinte ».

    UN CODE INCONNU N'EST PAS AVALÉ : il part tel quel dans la phrase,
    parce qu'un refus muet est exactement le défaut qu'on a passé la
    journée du 3 décembre à réparer. */
const REFUS_DE_PENSION: Readonly<Record<string, string>> = {
  //  ── ouvrir ──
  TARIF_INVALIDE: "un tarif de pension ne peut pas être négatif",
  DEJA_LA_TIENNE: "ta pension est déjà ouverte sur ce sujet",
  PENSION_ICI: "une pension est déjà ouverte sur ce sujet",
  DEJA_GERANT: "tu tiens déjà une pension ailleurs ; ferme-la d'abord",
  //  ── confier ──
  CASE_VIDE: "cette case de ton équipe est vide",
  PAS_DE_PENSION_ICI: "il n'y a pas de pension ouverte sur ce sujet",
  C_EST_LA_TIENNE: "on ne dépose pas chez soi",
  PAS_LE_TIEN: "ce Pokémon n'est pas le tien",
  PAS_EN_EQUIPE: "on confie un Pokémon de son équipe, pas de sa boîte",
  EN_COMBAT: "il est en plein combat",
  AU_MARCHE: "il est annoncé au marché des dresseurs ; retire son annonce d'abord",
  DEJA_EN_PENSION: "il est déjà en pension",
  PENSION_PLEINE: "tu as déjà deux Pokémon en pension ; reprends-en un d'abord",
  //  ── prendre ──
  PAS_TA_PENSION: "cette pension n'est pas la tienne",
  RIEN_A_PRENDRE: "aucun dépôt n'attend ici",
  //  ── reprendre ──
  RIEN_EN_PENSION_ICI: "tu n'as rien en pension sur ce sujet",
  DEJA_RENDU: "ce séjour est déjà terminé",
  PAS_ENCORE_PRIS: "le gérant ne l'a pas encore pris : le séjour n'a pas commencé",
  ARGENT_INSUFFISANT: "il te manque de quoi payer le séjour ; il reste en pension et t'attend",
};

export function phraseDeRefusDePension(
  code: string | null,
  action: { readonly type: string },
): string {
  const dit = code === null ? null : REFUS_DE_PENSION[code] ?? null;
  if (dit !== null) return dit;
  return `« ${action.type} » a été refusé${code === null ? "" : ` (${code})`}`;
}

/** Ce que le joueur lit quand la base refuse un geste de duel. Un code
 *  inconnu reste écrit tel quel : mieux vaut un mot laid qu'un silence. */
const RAISONS_DE_DUEL: Readonly<Record<string, string>> = {
  COMBAT_EN_COURS: "un combat est déjà en cours dans ce sujet",
  DEFI_EN_COURS: "un défi attend déjà une réponse dans ce sujet",
  EQUIPE_VIDE: "tu n'as aucun Pokémon dans ton équipe",
  EQUIPE_VIDE_CHEZ_LUI: "ce dresseur n'a aucun Pokémon dans son équipe",
  EQUIPE_TROP_PETITE: "un combat en 2v2 demande au moins 2 Pokémon debout dans ton équipe",
  EQUIPE_TROP_PETITE_CHEZ_LUI:
    "un combat en 2v2 demande au moins 2 Pokémon debout dans l'équipe d'en face",
  DRESSEUR_INCONNU: "ce dresseur n'a pas encore de fiche validée",
  C_EST_TOI: "tu ne peux pas te défier toi-même",
  C_EST_LE_TIEN: "tu ne peux pas accepter ton propre défi",
  PAS_POUR_TOI: "ce défi s'adresse à un autre dresseur",
  AUCUN_DEFI: "aucun défi n'attend de réponse dans ce sujet",
  AUCUN_DUEL: "tu n'as pas de combat entre dresseurs en cours dans ce sujet",
  DEJA_PROPOSE:
    "tu as déjà proposé de mettre fin au combat, c'est à l'autre dresseur d'accepter",
};

/** Le format qu'un lieu impose, ou `null` quand on choisit. */
export function formatImpose(lieu: LieuDeJeu | null): 1 | 2 | null {
  if (lieu === null || lieu.genre === "ville" || lieu.genre === "monde") return null;
  return lieu.genre === "arene" ? 1 : 2;
}

const RAISONS_DE_BRECHE: Readonly<Record<string, string>> = {
  PAS_DE_BRECHE: "aucune brèche n'est ouverte dans cette zone",
  PLUS_D_ENTREE: "tu as déjà utilisé tes trois entrées dans cette brèche",
  COMBAT_EN_COURS: "tu as un combat en cours dans ce sujet. Termine-le avant d'entrer ; " +
    "ça ne t'a pas coûté d'entrée",
};

const DE_COMBAT = new Set(["defier", "accepter", "refuser", "arreter"]);

export class LireLesNouveauxMessages {
  constructor(
    private readonly faune: Faune,
    private readonly actions: LecteurDActions,
    private readonly jeu: EtatDuJeu,
    private readonly heures: HeuresDesJoueurs,
    private readonly registre: Registre,
    private readonly horloge: Horloge,
    private readonly signataire: Signataire,
    private readonly fossiles: TableDesFossiles,
    private readonly butin: TableDeButin,
    private readonly combats: Combats,
    private readonly tours: JouerUnTour,
    //  ── LES DÉFIS, ET POURQUOI ILS SONT FACULTATIFS ────────────────
    //
    //  Le dernier paramètre, avec une valeur par défaut : la fonction
    //  Edge et une dizaine de tests construisent cette classe, et
    //  rendre le port obligatoire les aurait tous fait échouer sur une
    //  dépendance dont ils n'ont que faire. Sans lui, « defier » et
    //  « accepter » sont notés dans le journal et rien ne se passe —
    //  ce qui est le comportement d'avant la 0060.
    private readonly defis: Defis | null = null,
    //  ── LES TRAITS D'ESPÈCE, FACULTATIFS POUR LA MÊME RAISON ───────
    //
    //  Même motif que `defis` juste au-dessus : une dizaine de tests
    //  construisent cette classe, et rendre le port obligatoire les
    //  aurait tous fait échouer sur une dépendance dont ils n'ont que
    //  faire. Sans lui, le sexe sort « inconnu » et le talent `0` —
    //  c'est-à-dire le comportement d'avant le 1er décembre, où la
    //  colonne `pokemon.sexe` existait sans que rien ne l'écrive.
    private readonly traits: TraitsDesEspeces | null = null,
    //  ── CE QUI FAIT PARLER LA FOUILLE, FACULTATIF POUR LA MÊME RAISON ─
    //
    //  Sans lui, une fouille s'inscrit au registre et ne dit rien : le
    //  comportement d'avant le 3 décembre, c'est-à-dire le défaut
    //  qu'on répare. Il est facultatif pour ne pas casser la dizaine
    //  de tests qui construisent cette classe, pas parce qu'il serait
    //  optionnel en production — la fonction Edge le passe.
    private readonly fouilles: FouillesDuJeu | null = null,
    //  ── CE QUI FAIT VOIR LE REFUS, FACULTATIF POUR LA MÊME RAISON ───
    //
    //  « Le refus existe déjà côté application, mais il part dans une
    //  ligne d'erreur que personne ne lit — même famille que la
    //  fouille. Il faudra qu'il se voie. » — 3 décembre.
    //
    //  Sans lui, un refus part au journal et le joueur voit un clic
    //  sans effet : le comportement d'avant la 0099. Facultatif pour
    //  ne pas casser la dizaine de tests qui construisent cette
    //  classe, pas parce qu'il serait optionnel en production.
    private readonly refus: RefusDuJeu | null = null,
    //  ── LA PENSION, FACULTATIVE POUR LA MÊME RAISON ─────────────────
    //
    //  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste
    //  après le message d'un joueur simplement pour l'informer que sa
    //  demande a bien été prise en compte. Mais la pension l'accepte
    //  toute seule. » — 7 décembre 2026.
    //
    //  CE QUI MANQUAIT N'ÉTAIT PAS LE MESSAGE. La pension marche en
    //  base depuis la 0065 et les quatre verbes sont lus depuis le
    //  23 novembre — et AUCUNE ligne du dépôt n'appelait
    //  `confier_un_pokemon`. Un joueur qui postait son bloc dans t1028
    //  ne voyait rien : ni dépôt, ni refus, ni réponse.
    //
    //  Sans ce port, les quatre verbes sont notés au journal et rien ne
    //  se passe — c'est-à-dire le comportement d'avant aujourd'hui.
    private readonly pensions: Pensions | null = null,
    //  ── LES DÉPÔTS À PLUSIEURS, FACULTATIFS POUR LA MÊME RAISON ─────
    //
    //  « Comme les fossiles, on peut en déposer plusieurs. Max 2. »
    //  — 17 décembre.
    //
    //  `[[WM-ACTION:confier:N]]` NE POUVAIT PAS LE FAIRE : `action.ts`
    //  pose « une seule action par message », et c'est elle qui rend un
    //  message relu inoffensif. Le panier de fossiles a reçu son propre
    //  marqueur le 8 décembre pour cette raison exacte ; le dépôt reçoit
    //  le sien.
    //
    //  Sans ce lecteur, les `[[WM-PENSION:…]]` ne sont pas lus du tout
    //  — c'est-à-dire le comportement d'avant aujourd'hui, et non un
    //  dépôt à moitié fait.
    private readonly depots: LecteurDeDepotsEnPension | null = null,
    /*  ── LES ŒUFS, FACULTATIFS COMME LE RESTE (22 décembre 2026) ─────

        « on doit pouvoir demander à le faire éclore dans la pension de
        Mr Aulne ».

        DEUX PORTS, PARCE QUE CE SONT DEUX CHOSES : lire les demandes
        dans le sujet, et faire éclore en base. La pension a la même
        paire pour la même raison — un décor d'essai qui veut vérifier
        la lecture n'a pas à savoir éclore.

        Sans eux, les `[[WM-OEUF:…]]` ne sont pas lus du tout. C'est le
        comportement d'avant aujourd'hui, et non une éclosion à moitié
        faite. */
    private readonly demandesDOeuf: LecteurDeDemandesDEclosion | null = null,
    private readonly oeufs: Oeufs | null = null,
    /** Refuser, arrêter, et le 2v2 (0178). */
    private readonly duels: Duels | null = null,
    /** Les brèches (0180). Absentes ou éteintes : le verbe ne dit rien. */
    private readonly breches: Breches | null = null,
    private readonly catalogueDesBreches: CatalogueDesBreches | null = null,
    /** Les avantages des groupes (0183). Sans ce port, tout le monde
     *  tire de la même façon. */
    private readonly avantages: Avantages | null = null,
  ) {}

  /*  ── UN REFUS PAR MESSAGE, ET C'EST LE PREMIER QUI COMPTE ─────────

      Une action refusée pousse UNE ligne et s'arrête : les vingt-cinq
      refus de `jouer-un-tour` finissent tous par un `return`. Prendre
      la première ligne nouvelle est donc exact, et prendre les
      suivantes voudrait dire poster le refus d'un autre message du
      même passage.

      `DEJA_JOUE` N'EN EST PAS UN et n'arrive jamais ici : c'est la
      relève qui relit, et `jouer-un-tour` ne pousse rien dans ce
      cas-là depuis la 0061. La règle est écrite là-bas, et elle y
      reste — la dupliquer ici ferait deux endroits à tenir d'accord.

      LA LIGNE EST ÉCRITE POUR LE JOURNAL, « message 15601 : tu n'as
      pas… », et on lui retire son préfixe : ce qui part dans le sujet
      se pose SOUS le message du joueur, qui n'a pas besoin qu'on lui
      redonne son propre numéro. */
  private async direLeRefus(
    lue: ActionLue,
    joueurId: string,
    erreurs: string[],
    avant: number,
  ): Promise<void> {
    if (this.refus === null || erreurs.length <= avant) return;
    const prefixe = `message ${lue.messageId} : `;
    const ligne = erreurs[avant];
    //  ── UN REFUS QUI NE S'INSCRIT PAS NE DOIT RIEN EMPORTER ────────
    //
    //  TROUVÉ LE 3 DÉCEMBRE, en cherchant pourquoi « la fouille n'a
    //  toujours pas fonctionné ». La table `refus` arrive avec la
    //  0099 ; la fonction qui l'écrit part, elle, au déploiement. Les
    //  deux ne sont pas atomiques, et entre les deux `refus_inscrire`
    //  n'existe pas encore. Sans ce `catch`, l'appel lève, la passe
    //  s'arrête au premier message refusé, et TOUT CE QUI SUIT dans le
    //  sujet n'est pas lu — y compris les fouilles des autres joueurs.
    //
    //  C'est la règle des vignettes d'objet, dans l'autre sens : un
    //  ornement qui échoue coûte l'ornement, jamais la partie. Le
    //  joueur retombe alors sur le comportement d'avant la 0099 — un
    //  refus muet —, ce qu'on sait survivable.
    await this.refus.inscrire({
      messageId: lue.messageId,
      sujetId: lue.sujetId,
      joueurId,
      motif: lue.action.type,
      phrase: ligne.startsWith(prefixe) ? ligne.slice(prefixe.length) : ligne,
    }).catch((e: unknown) => {
      erreurs.push(
        `message ${lue.messageId} : le refus n'a pas pu être inscrit, ` +
          `il restera muet (${raison(e)})`,
      );
    });
  }

  /** Reprend les messages refusés pour leur longueur, s'ils ont été
   *  corrigés depuis (0211). Rend ceux qui l'ont été : les autres se
   *  reliront au passage suivant. */
  async reprendre(
    zone: ZoneSauvage,
    sujetId: number,
    messageIds: readonly number[],
  ): Promise<{ readonly repris: readonly number[]; readonly bilan: BilanDeLecture }> {
    const erreurs: string[] = [];
    const lignes: LigneEcrite[] = [];
    const repris: number[] = [];
    const depuis = Math.min(...messageIds) - 1;
    for (const lue of await this.actions.actionsDuSujet(sujetId, depuis)) {
      if (!messageIds.includes(lue.messageId)) continue;
      if (lue.action.type !== "chercher" && lue.action.type !== "breche") continue;
      if ((lue.mots ?? 0) < MOTS_POUR_UNE_RENCONTRE) continue;
      try {
        lignes.push(...await this.inscrireUneAction(zone, sujetId, lue, erreurs));
        repris.push(lue.messageId);
      } catch (e) {
        erreurs.push(`message ${lue.messageId} (sujet ${sujetId}), relu : ${raison(e)}`);
      }
    }
    return {
      repris,
      bilan: { traitees: lignes.length, erreurs, lignes, dernierLu: depuis },
    };
  }

  /**
   * Lit un sujet et inscrit ce qu'il contient.
   *
   * `depuisMessageId` vient du curseur tenu par `ParcourirLesZones` : on
   * lit ce qui est arrivé après, et rien d'autre.
   */
  async executerSur(
    /*  ── `null` : CE SUJET N'EST PAS UNE ZONE (18 décembre) ───────

        Le comptoir de la pension est relu par sa propre tâche, comme
        le laboratoire et la boutique, et son sujet n'appartient à
        aucune zone sauvage — t1028 vit dans /f14-samaragd, que la
        relève ne parcourt pas.

        LA ZONE NE SERT QU'À DEUX VERBES, `fouiller` et `rechercher`.
        Les actions de pension n'en ont aucun besoin, et les deux
        autres n'ont rien à faire dans un comptoir : sans zone, elles
        sont refusées avec leur raison plutôt que de faire tomber le
        passage.  */
    zone: ZoneSauvage | null,
    sujetId: number,
    depuisMessageId: number,
    /** Une ville, une arène… On n'y lit que les combats entre dresseurs :
     *  la pension de Samaragd et les comptoirs ont leur propre lecture. */
    lieu: LieuDeJeu | null = null,
  ): Promise<BilanDeLecture> {
    const erreurs: string[] = [];
    const lignes: LigneEcrite[] = [];

    let dernierLu = depuisMessageId;
    for (const lue of await this.actions.actionsDuSujet(sujetId, depuisMessageId)) {
      dernierLu = Math.max(dernierLu, lue.messageId);
      if (
        lieu !== null && !DE_COMBAT.has(lue.action.type) && !estUneDemandeDeCombat(lue.action)
      ) continue;
      try {
        lignes.push(...await this.inscrireUneAction(zone, sujetId, lue, erreurs, lieu));
      } catch (e) {
        //  Une action perdue n'emporte pas les suivantes : le joueur
        //  d'après n'a rien fait de mal.
        erreurs.push(`message ${lue.messageId} (sujet ${sujetId}) : ${raison(e)}`);
      }
    }

    //  ── LES DÉPÔTS EN PENSION, APRÈS LES ACTIONS ────────────────────
    //
    //  DEUX LECTURES DU MÊME SUJET, ET C'EST ASSUMÉ. `actionsDuSujet` et
    //  `depotsDuSujet` relisent chacune les mêmes pages. Les fondre en
    //  une demanderait que l'adaptateur rende les deux à la fois,
    //  c'est-à-dire que la couche application sache qu'un marqueur et
    //  une action vivent dans le même corps — exactement ce que le
    //  panier de fossiles a refusé de faire le 8 décembre.
    //
    //  LE COÛT EST BORNÉ : seuls les sujets remués sont relus, et
    //  `messagesApres` ne descend que les pages qui portent du neuf.
    //
    //  ELLES NE SE MARCHENT PAS DESSUS : un message porte un
    //  `[[WM-ACTION:…]]` ou un `[[WM-PENSION:…]]`, jamais les deux, la
    //  planche n'écrivant que l'un ou l'autre. Un message qui porterait
    //  les deux a été écrit à la main et subirait les deux — ce qui est
    //  ce qu'il demande.
    if (lieu !== null) return { traitees: lignes.length, erreurs, lignes, dernierLu };

    if (this.depots !== null) {
      for (const lu of await this.depots.depotsDuSujet(sujetId, depuisMessageId)) {
        dernierLu = Math.max(dernierLu, lu.messageId);
        try {
          await this.resoudreLesDepots(lu, sujetId, erreurs);
        } catch (e) {
          erreurs.push(
            `message ${lu.messageId} (sujet ${sujetId}) : ${raison(e)}`,
          );
        }
      }
    }

    /*  ── LES DEMANDES D'ÉCLOSION, APRÈS LES DÉPÔTS ───────────────────

        « je veux pouvoir reprendre ou déposer un pokémon dans le même
        sujet, et même faire éclore un oeuf si je veux » — 22 décembre.

        TROISIÈME LECTURE DU MÊME SUJET, pour la raison déjà écrite
        au-dessus : fondre les trois demanderait que la couche
        application sache qu'une action et deux marqueurs vivent dans le
        même corps.

        APRÈS LES DÉPÔTS, et l'ordre compte ici aussi : l'éclosion pose
        un Pokémon dans l'équipe ou la boîte, et un dépôt fait dans le
        même message libère justement la place. Reprise → dépôt →
        éclosion est l'ordre où chaque geste prépare le suivant. */
    if (this.demandesDOeuf !== null) {
      for (
        const lu of await this.demandesDOeuf.demandesDEclosionDuSujet(
          sujetId,
          depuisMessageId,
        )
      ) {
        dernierLu = Math.max(dernierLu, lu.messageId);
        try {
          await this.faireEclore(lu, sujetId, erreurs);
        } catch (e) {
          erreurs.push(
            `message ${lu.messageId} (sujet ${sujetId}) : ${raison(e)}`,
          );
        }
      }
    }

    return { traitees: lignes.length, erreurs, lignes, dernierLu };
  }

  /** Fait éclore l'œuf qu'un message désigne.
   *
   *  ── L'ESPÈCE SE DÉCIDE ICI, PAS EN BASE ─────────────────────────────
   *
   *  « le pokémon qui sort est Nv. 1 et correspond à un pokémon de la
   *  zone dans laquelle il a été trouvé. »
   *
   *  C'est la même répartition que pour la rencontre : le domaine tire,
   *  la base enregistre. `faire_eclore` reçoit une espèce décidée, et
   *  c'est pour ça qu'elle peut être rejouée sans retirer au sort. */
  private async faireEclore(
    lu: DemandeDEclosionLue,
    sujetId: number,
    erreurs: string[],
  ): Promise<void> {
    if (this.oeufs === null) {
      erreurs.push(
        `message ${lu.messageId} : une éclosion a été demandée, ` +
          `mais les œufs ne sont pas servis par cette relève`,
      );
      return;
    }

    const joueurId = await this.jeu.joueurDuCompte(lu.auteurId);
    if (joueurId === null) {
      //  Cas normal : quelqu'un sans fiche validée a cliqué.
      erreurs.push(
        `message ${lu.messageId} : ${lu.auteurPseudo} (compte ${lu.auteurId}) ` +
          `n'est lié à aucun joueur, éclosion ignorée`,
      );
      return;
    }

    const oeufId = lireLaDemandeDEclosion(lu.marqueur);
    if (oeufId === null) {
      //  L'adaptateur a trouvé un marqueur que le domaine ne lit pas :
      //  les deux expressions ne sont plus d'accord. Ça ne doit pas
      //  arriver, et si ça arrive il faut le savoir.
      erreurs.push(
        `message ${lu.messageId} : marqueur d'œuf illisible — ` +
          `l'adaptateur et le domaine ne lisent pas la même chose`,
      );
      return;
    }

    /*  L'ŒUF DOIT ÊTRE À ELLE. On le cherche dans SES œufs plutôt que
        de le lire en base par son seul identifiant : un identifiant
        recopié depuis le message de quelqu'un d'autre ferait éclore
        l'œuf du voisin. La base le refuserait par RLS, mais une
        défense qui n'existe qu'au dernier étage finit par être la
        seule.  */
    const sien = await this.oeufs.oeufDuJoueur(oeufId, joueurId);
    if (sien === null) {
      erreurs.push(
        `message ${lu.messageId} : cet œuf n'est pas dans les tiens, ` +
          `ou il est déjà éclos`,
      );
      return;
    }

    const especeId = await this.especeDeLOeuf(sien);
    if (especeId === null) {
      erreurs.push(
        `message ${lu.messageId} : on ne sait pas quelle espèce doit sortir ` +
          `de cet œuf (origine ${sien.origine})`,
      );
      return;
    }

    /*  LES TRAITS SONT FACULTATIFS, comme pour la rencontre : sans eux
        le sexe est « inconnu » et le talent `0`, plutôt qu'inventés. */
    const lesTraits = this.traits === null
      ? null
      : (await this.traits.pourLeTirage())(especeId);
    const ne = eclore(oeufId, especeId, lesTraits);

    const faite = await this.oeufs.faireEclore({
      oeufId,
      joueurId,
      especeId: ne.especeId,
      sexe: ne.sexe,
      chromatique: ne.chromatique,
      nature: ne.nature,
      talentId: ne.talentId,
      messageId: lu.messageId,
      sujetId,
    });

    if (faite.quoi === "refus") {
      //  LE PLUS COURANT EST « UN PAR SEMAINE », et ce n'est pas une
      //  panne : c'est la règle. Elle part au journal comme les autres
      //  refus, avec le nombre de jours à attendre.
      erreurs.push(
        `message ${lu.messageId} : éclosion refusée (${faite.code})` +
          (faite.joursRestants > 0 ? `, encore ${faite.joursRestants} jour(s)` : ""),
      );
      return;
    }

    /*  RIEN À RENDRE : l'éclosion n'est pas une ligne de registre.
        Le registre sert la clôture d'un sujet de RP ; ici le Pokémon
        existe DÉJÀ — `faire_eclore` l'a écrit. Ce qui reste à faire,
        c'est l'annoncer, et c'est la FILE DU GÉRANT qui s'en charge,
        celle-là même qui porte les dépôts et les reprises.

        Réutiliser `pension_annonce` plutôt que d'ouvrir une file à
        l'œuf : l'éclosion a lieu à la pension, elle se réessaie comme
        les autres, et le jour où la file gagne un garde-fou l'éclosion
        l'a aussi. Une seconde file aurait été un second endroit à
        tenir d'accord.  */
  }

  /** L'espèce qui doit sortir, selon l'origine de l'œuf.
   *
   *  TROIS ORIGINES, TROIS RÉPONSES, et seule la première est servie
   *  aujourd'hui :
   *
   *    sauvage   tirée dans la table de sa zone, remontée au stade 1
   *    elevage   « il sera identique à sa mère » — on remonte la mère
   *    mystere   « n'importe quel pokémon de stade 1 » : pas de zone,
   *              donc pas de table ; la règle reste à écrire
   *
   *  « on gèrera ce genre d'obtention nous-mêmes pour le moment » le dit
   *  des œufs d'élevage : le staff les pose à la main. On sert quand
   *  même l'élevage ici, parce qu'une fois l'œuf posé l'éclosion suit le
   *  même chemin. */
  private async especeDeLOeuf(oeuf: OeufEnAttente): Promise<number | null> {
    const parentDe = (id: number): number | null => this.parents.get(id) ?? null;
    const stadeDe = (id: number): number | null => this.stades.get(id) ?? null;

    if (oeuf.origine === "elevage") {
      if (oeuf.mereEspeceId === null) return null;
      await this.lignéeDe(oeuf.mereEspeceId);
      return remonterAuStade1(oeuf.mereEspeceId, parentDe);
    }
    if (oeuf.origine !== "sauvage" || oeuf.zoneId === null) return null;

    //  TROUVÉ DANS UNE BRÈCHE : une forme de base de sa région. La brèche
    //  peut être refermée depuis longtemps, l'œuf éclôt quand même.
    if (oeuf.region) {
      const table = tableDesOeufs(await this.formesDe(oeuf.region));
      if (table.length === 0) return null;
      for (const e of table) await this.lignéeDe(e.especeId);
      return especeQuiSort(oeuf.id, table, parentDe, stadeDe);
    }

    const conditions = await this.faune.conditionsDe(oeuf.zoneId);
    if (conditions.length === 0) return null;
    //  LA PREMIÈRE CONDITION, pas un tirage entre elles : un œuf n'a pas
    //  de moment. Prendre « jour » quand il existe garde le résultat
    //  stable d'un passage à l'autre.
    const table = await this.faune.tableDe(oeuf.zoneId, conditions[0]);
    for (const e of table) await this.lignéeDe(e.especeId);

    return especeQuiSort(oeuf.id, table, parentDe, stadeDe);
  }

  /*  LES LIGNÉES ET LES STADES, CHARGÉS À LA DEMANDE ET GARDÉS.
      `especeQuiSort` les interroge de façon synchrone — c'est du domaine
      —, donc il faut les avoir sous la main avant de l'appeler. */
  private readonly parents = new Map<number, number | null>();
  private readonly stades = new Map<number, number | null>();

  private async lignéeDe(especeId: number): Promise<void> {
    let ici: number | null = especeId;
    for (let pas = 0; pas < 10 && ici !== null; pas += 1) {
      if (!this.stades.has(ici)) {
        this.stades.set(ici, await this.faune.stadeDe(ici));
      }
      if (this.parents.has(ici)) {
        ici = this.parents.get(ici) ?? null;
        continue;
      }
      const avant: number | null = await this.faune.prevolutionDe(ici);
      this.parents.set(ici, avant);
      ici = avant;
    }
  }

  /** Rend les lignes écrites — souvent une, parfois zéro, parfois deux.
   *
   *  ZÉRO N'EST PAS UNE ERREUR : une fouille bredouille est un résultat.
   *  DEUX NON PLUS, et c'est la règle du 7 octobre : une même fouille
   *  donne des Pokédollars ET, rarement, un fossile. L'index unique
   *  `(message_id, type)` de la base l'autorise justement parce que les
   *  deux lignes ne sont pas du même type. */
  private async inscrireUneAction(
    zone: ZoneSauvage | null,
    sujetId: number,
    lue: ActionLue,
    erreurs: string[],
    lieu: LieuDeJeu | null = null,
  ): Promise<readonly LigneEcrite[]> {
    const joueurId = await this.jeu.joueurDuCompte(lue.auteurId);
    if (joueurId === null) {
      //  Cas normal : quelqu'un sans fiche validée a cliqué. On le dit,
      //  on n'inscrit rien, et ce n'est pas une panne de la zone.
      erreurs.push(
        `message ${lue.messageId} : ${lue.auteurPseudo} (compte ${lue.auteurId}) ` +
          `n'est lié à aucun joueur, action ignorée`,
      );
      return [];
    }

    //  ── LE NOM SE MET À JOUR AU PASSAGE ────────────────────────────
    //
    //  Le pseudo à jour est DANS le message qu'on vient de lire. Le
    //  recopier ici coûte un appel et évite une tâche de
    //  synchronisation entière — « pourquoi le Maître du Jeu tague
    //  encore le compte de test alors que j'ai changé de nom ? »,
    //  18 novembre.
    //
    //  ON N'ATTEND PAS SON RÉSULTAT POUR AGIR, et un échec ne compte
    //  pas : un nom périmé n'empêche pas de fouiller, et perdre une
    //  rencontre parce qu'on n'a pas su corriger une étiquette serait
    //  absurde.
    await this.jeu.renommer(joueurId, lue.auteurPseudo).catch(() => {});

    const resolution = await this.resoudre(zone, lue, joueurId, erreurs, lieu);

    const ecrites: LigneEcrite[] = [];
    let experiences = 0;
    for (const evenement of resolution.evenements) {
      //  TOUTE L'ÉQUIPE GAGNE (26 décembre) : le premier garde le code
      //  d'avant, les suivants y ajoutent leur Pokémon.
      const aQui = evenement.type === "xp" && experiences++ > 0
        ? `|${evenement.pokemonId}`
        : "";
      //  LE CODE EST PROPRE À L'ÉVÉNEMENT, pas au message : deux lignes
      //  d'une même fouille portent deux codes, sinon le code du fossile
      //  vérifierait les Pokédollars et réciproquement.
      const code = codeDepuisEmpreinte(
        await this.signataire.empreinte(
          `${evenement.type}|${sujetId}|${lue.messageId}|${joueurId}${aQui}`,
        ),
      );
      await this.registre.inscrire(sujetId, joueurId, lue.messageId, evenement, code);
      ecrites.push({ sujetId, messageId: lue.messageId, joueurId, type: evenement.type });
    }

    //  ── LA FOUILLE SE MET EN FILE APRÈS LE REGISTRE, JAMAIS AVANT ───
    //
    //  L'ordre n'est pas indifférent. En file d'abord, un registre qui
    //  échoue ensuite ferait poster « tu trouves 60 ₽ » pour un gain
    //  que personne ne créditera jamais. Dans cet ordre-là, une mise en
    //  file qui échoue laisse le gain acquis et le joueur sans message
    //  — c'est-à-dire le comportement d'avant, qu'on sait survivable.
    //
    //  ET ELLE N'EMPORTE PAS L'ACTION : la file sert à parler, le
    //  registre à payer.
    if (resolution.fouille !== null && this.fouilles !== null) {
      await this.fouilles.inscrire(resolution.fouille).catch((e: unknown) => {
        erreurs.push(
          `message ${lue.messageId} : fouille inscrite au registre mais pas ` +
            `mise en file, donc rien ne sera posté (${raison(e)})`,
        );
      });
    }

    return ecrites;
  }

  /** Ce que l'action produit : les lignes de registre, et — pour une
   *  fouille — ce qu'il faudra en dire au joueur.
   *
   *  LES DEUX SONT RENDUS SÉPARÉMENT parce qu'ils ne sont pas de la même
   *  nature : une bredouille n'a pas de ligne de registre et a quand
   *  même quelque chose à dire. C'est tout l'objet du 3 décembre.
   *
   *  Tout le hasard est ici, et il est entièrement déterminé par
   *  l'identifiant du message. */
  private async resoudre(
    zone: ZoneSauvage | null,
    lue: ActionLue,
    joueurId: string,
    erreurs: string[],
    lieu: LieuDeJeu | null = null,
  ): Promise<Resolution> {
    //  ── LE COMBAT PASSE EN PREMIER, et c'est volontaire ─────────────
    //
    //  Les cinq verbes du combat ne tirent dans aucune table de faune
    //  et ne dépendent pas de la zone : ils dépendent du COMBAT ouvert
    //  dans ce sujet. Les tester d'abord évite de lire une table de
    //  faune pour un message qui n'en a pas besoin — et surtout, ça
    //  les sort du chemin où « une zone sans faune » est une erreur.
    //  ON COMPTE LES ERREURS AVANT, et pas après : c'est la seule
    //  façon de savoir si CE message-ci a été refusé, dans une liste
    //  qui porte déjà celles des messages précédents du passage.
    const avant = erreurs.length;

    if (estUneDemandeDeCombat(lue.action)) {
      const r = await this.tours.executer(lue, lue.action, joueurId, erreurs);
      await this.direLeRefus(lue, joueurId, erreurs, avant);
      return { evenements: r.evenements, fouille: null };
    }

    //  ── LE DÉFI ET SON ACCEPTATION ─────────────────────────────────
    //
    //  Comme le combat : ils ne tirent dans aucune table de faune et ne
    //  dépendent pas de la zone. Ils ne produisent AUCUN événement de
    //  registre non plus — un défi n'est pas un gain, c'est un état du
    //  sujet. Ce qui se voit, c'est le message du Maître du Jeu.
    if (DE_COMBAT.has(lue.action.type)) {
      await this.resoudreUnDefi(lue, joueurId, erreurs, lieu);
      await this.direLeRefus(lue, joueurId, erreurs, avant);
      return { evenements: [], fouille: null };
    }

    //  ── LES QUATRE VERBES DE LA PENSION ───────────────────────────
    //
    //  Comme le défi : ils ne tirent dans aucune table de faune et ne
    //  dépendent pas de la zone — ils dépendent du SUJET, qui désigne
    //  la pension. Ils ne produisent AUCUNE ligne de registre non
    //  plus : un séjour n'est pas un gain, c'est un état de la base.
    //  Ce qui se voit, c'est l'accusé du Maître du Jeu.
    if (estUneDemandeDePension(lue.action)) {
      await this.resoudreLaPension(lue, lue.action, joueurId, erreurs);
      await this.direLeRefus(lue, joueurId, erreurs, avant);
      return { evenements: [], fouille: null };
    }

    /*  SANS ZONE, ON NE FOUILLE PAS, ET ON LE DIT. Un `fouiller` écrit
        à la main dans le sujet de la pension est une demande qui n'a
        pas de sens — mais c'est au journal de le dire, pas à une
        exception de faire tomber le reste du passage.  */
    if (zone === null) {
      erreurs.push(
        `message ${lue.messageId} : « ${lue.action.type} » demande une zone, ` +
          `et ce sujet n'en est pas une`,
      );
      return { evenements: [], fouille: null };
    }

    if (lue.action.type === "fouiller") {
      return await this.resoudreUneFouille(lue, zone, joueurId, erreurs);
    }

    //  ── CENT MOTS POUR CROISER UN POKÉMON ───────────────────────────
    //
    //  « Cent mots minimum pour déclencher une rencontre » — le
    //  règlement, et le jeu depuis le 27 décembre. La fouille, elle,
    //  n'est pas une rencontre : elle n'a pas de minimum. Le refus est
    //  posté sous le message, pour que le joueur sache pourquoi rien
    //  n'est sorti.
    if (
      (lue.action.type === "breche" || lue.action.type === "chercher") &&
      lue.mots !== undefined && lue.mots < MOTS_POUR_UNE_RENCONTRE
    ) {
      erreurs.push(
        `message ${lue.messageId} : il faut ${MOTS_POUR_UNE_RENCONTRE} mots pour croiser ` +
          `un Pokémon, et ton message en compte ${lue.mots}. Complète-le en l'éditant, ` +
          `je le relirai dans les trois jours : pas besoin de reposter`,
      );
      await this.direLeRefus(lue, joueurId, erreurs, avant);
      return { evenements: [], fouille: null };
    }

    //  FOUILLER LA BRÈCHE, comme fouiller la zone : pas de minimum de mots.
    if (lue.action.type === "sonder") {
      const r = await this.franchirLaBreche(zone, lue, joueurId, erreurs);
      await this.direLeRefus(lue, joueurId, erreurs, avant);
      if (r === null) return { evenements: [], fouille: null };
      return await this.resoudreUneFouille(lue, zone, joueurId, erreurs, r.oeuf);
    }

    if (lue.action.type === "breche") {
      const sorti = await this.resoudreUneBreche(zone, lue, joueurId, erreurs);
      await this.direLeRefus(lue, joueurId, erreurs, avant);
      return { evenements: sorti === null ? [] : [sorti], fouille: null };
    }

    //  `lue.action` n'est plus passée : une recherche n'a plus d'argument
    //  à lire. Le type suffit, et il est déjà testé juste au-dessus.
    const un = await this.resoudreUneRecherche(zone, lue, joueurId, erreurs);
    return { evenements: un === null ? [] : [un], fouille: null };
  }

  /** Le défi, ou son acceptation.
   *
   *  ── RIEN NE SE PERD, ET RIEN NE S'ARRÊTE ────────────────────────
   *
   *  Toutes les raisons de refus de la base sont des CAS DU JEU : un
   *  combat tourne déjà, quelqu'un a défié avant, l'équipe est vide,
   *  c'est son propre défi, un autre a accepté le premier. Aucune ne
   *  justifie d'arrêter le passage sur le sujet — et chacune se note,
   *  parce qu'un refus que personne ne lit n'existe pas. C'est la
   *  leçon du 18 novembre, payée deux fois dans la journée.
   *
   *  ── SANS PORT, ON LE DIT PLUTÔT QUE DE SE TAIRE ─────────────────
   *
   *  La fonction Edge peut tourner une version en avance sur sa
   *  configuration. Mieux vaut une ligne de journal qu'un joueur qui
   *  défie dans le vide. */
  private async resoudreUnDefi(
    lue: ActionLue,
    joueurId: string,
    erreurs: string[],
    lieu: LieuDeJeu | null = null,
  ): Promise<void> {
    const verbe = lue.action.type;
    const refuser = (r: string) => erreurs.push(`message ${lue.messageId} : ${r}`);
    const quoi = { sujetId: lue.sujetId, messageId: lue.messageId, joueurId };

    if (verbe === "refuser" || verbe === "arreter") {
      if (this.duels === null) {
        refuser(`« ${verbe} » n'est pas servi par cette relève`);
        return;
      }
      //  « DANS LES ARÈNES ET COLOSSEUMS, IL N'EST PAS POSSIBLE DE
      //  METTRE FIN AU COMBAT DE CETTE MANIÈRE. »
      if (verbe === "arreter" && formatImpose(lieu) !== null) {
        refuser(
          "dans les arènes et les colosseums, le combat ne s'arrête que quand l'un des deux " +
            "dresseurs n'a plus de Pokémon debout",
        );
        return;
      }
      const g = verbe === "refuser"
        ? await this.duels.refuser(quoi)
        : await this.duels.arreter(quoi);
      if (g.raison === "DEJA_LU") return;
      if (!g.fait) {
        refuser(RAISONS_DE_DUEL[g.raison ?? ""] ?? `« ${verbe} » refusé (${g.raison})`);
        return;
      }
      const qui = lue.auteurPseudo;
      await this.prevenir(
        lue,
        g.autre,
        {
          refuse: `${qui} refuse le combat.`,
          retire: `${qui} retire son défi.`,
          propose: `${qui} propose de mettre fin au combat. Si tu es d'accord, choisis ` +
            "« Fin du combat » sous ta réponse. Sinon, joue ton tour.",
          arrete: `${qui} accepte de mettre fin au combat. Il s'arrête là, sans vainqueur ; ` +
            "ce que vous avez déjà gagné sera versé à la clôture du sujet.",
        }[g.quoi ?? "refuse"],
        erreurs,
      );
      return;
    }

    if (this.defis === null) {
      refuser(`« ${verbe} » n'est pas servi par cette relève`);
      return;
    }

    let format: 1 | 2 = 1;
    let fait: { ouvert: boolean; raison: string | null; contre?: string | null };
    if (lue.action.type === "defier") {
      //  LE LIEU L'EMPORTE : une arène est en 1v1, un colosseum en 2v2,
      //  quoi que dise le bloc.
      format = formatImpose(lieu) ?? lue.action.format ?? 1;
      fait = await this.defis.lancer({
        ...quoi,
        ...(lue.action.contre === undefined ? {} : { contre: lue.action.contre }),
        ...(format === 2 ? { format: 2 as const } : {}),
      });
    } else fait = await this.defis.accepter(quoi);

    //  `DEJA_LU` EST LE CAS NORMAL : la relève relit un sujet chaque
    //  fois qu'un incident l'empêche d'avancer le curseur, et c'est
    //  voulu. Le noter ferait un journal illisible.
    if (!fait.ouvert) {
      if (fait.raison !== "DEJA_LU") {
        refuser(
          RAISONS_DE_DUEL[fait.raison ?? ""] ??
            `« ${verbe} » refusé (${fait.raison ?? "sans raison"})`,
        );
      }
      return;
    }
    if (verbe === "defier") {
      await this.prevenir(
        lue,
        fait.contre ?? null,
        `${lue.auteurPseudo} te défie en ${format === 2 ? "2v2" : "1v1"} ! Réponds dans ce ` +
          "sujet et choisis « Accepter le combat » ou « Refuser le combat ».",
        erreurs,
      );
    }
  }

  /** Le Maître du Jeu prévient l'autre dresseur, sous le message qui l'a
   *  causé. Personne à prévenir : rien à dire. */
  private async prevenir(
    lue: ActionLue,
    joueurId: string | null,
    phrase: string,
    erreurs: string[],
  ): Promise<void> {
    if (joueurId === null || this.refus === null) return;
    await this.refus.inscrire({
      messageId: lue.messageId,
      sujetId: lue.sujetId,
      joueurId,
      motif: MOTIF_ANNONCE,
      phrase,
    }).catch((e: unknown) => {
      erreurs.push(`message ${lue.messageId} : l'annonce n'a pas pu partir (${raison(e)})`);
    });
  }

  /** Les quatre verbes de la pension.
   *
   *  ── LA PENSION ACCEPTE TOUTE SEULE ──────────────────────────────
   *
   *  « Mais la pension l'accepte toute seule. » Aucun des quatre
   *  gestes ne passe par une validation du staff : la base fait, et le
   *  Maître du Jeu accuse réception. Il n'y a donc rien ici qui mette
   *  une demande en attente de quelqu'un.
   *
   *  ── ON ACCUSE AUSSI UN « DÉJÀ LU » ──────────────────────────────
   *
   *  Et c'est le point délicat. La relève relit un sujet chaque fois
   *  qu'un incident l'empêche d'avancer son curseur, et la base répond
   *  alors `DEJA_LU` : le dépôt est déjà là. Si on ne demandait
   *  l'accusé que sur un succès, celui qui n'était pas parti au
   *  passage d'avant serait perdu pour toujours.
   *
   *  `dire` EST IDEMPOTENT sur le message du joueur (0108), donc le
   *  redemander ne donne jamais deux accusés.
   *
   *  ── AUCUNE LIGNE DE REGISTRE ────────────────────────────────────
   *
   *  Un séjour n'est pas un gain : les niveaux sont écrits sur le
   *  Pokémon par `rendre_pension`, pas versés à la clôture du sujet.
   *  C'est pour ça que cette méthode ne rend rien.
   *
   *  ── SANS PORT, ON LE DIT PLUTÔT QUE DE SE TAIRE ─────────────────
   *
   *  Comme pour le défi : la fonction Edge peut tourner une version en
   *  avance sur sa configuration, et mieux vaut une ligne de journal
   *  qu'un joueur qui dépose dans le vide. */
  private async resoudreLaPension(
    lue: ActionLue,
    action: Extract<
      Action,
      { readonly type: "gerer" | "confier" | "prendre" | "reprendre" }
    >,
    joueurId: string,
    erreurs: string[],
  ): Promise<void> {
    if (this.pensions === null) {
      erreurs.push(
        `message ${lue.messageId} : « ${action.type} » n'est pas servi ` +
          `par cette relève`,
      );
      return;
    }

    const quoi = { sujetId: lue.sujetId, messageId: lue.messageId, joueurId };
    //  LE GESTE QU'ON ANNONCERA, et il ne porte pas le nom du verbe :
    //  `confier` donne un dépôt (`confie`), `reprendre` un retour
    //  (`rendu`). Les noms de la file disent l'ÉTAT atteint, pas la
    //  demande — c'est ce que le joueur lit.
    let geste: "confie" | "pris" | "rendu" | "ouverte";
    let pensionId: string | null = null;
    let fait: boolean;
    let refus: string | null;

    switch (action.type) {
      case "gerer": {
        const r = await this.pensions.ouvrir({ ...quoi, tarif: action.tarif });
        geste = "ouverte";
        fait = r.ouverte;
        refus = r.raison;
        break;
      }
      case "confier": {
        const r = await this.pensions.confier({ ...quoi, position: action.position });
        geste = "confie";
        fait = r.confie;
        refus = r.raison;
        pensionId = r.pensionId;
        break;
      }
      case "prendre": {
        const r = await this.pensions.prendre(quoi);
        geste = "pris";
        fait = r.pris;
        refus = r.raison;
        pensionId = r.pensionId;
        break;
      }
      case "reprendre": {
        const r = await this.pensions.reprendre(quoi);
        geste = "rendu";
        fait = r.rendu;
        refus = r.raison;
        pensionId = r.pensionId;
        break;
      }
    }

    //  ── `DEJA_LU` EST LE CAS NORMAL, PAS UN REFUS ───────────────────
    //
    //  Même raison que pour le défi : la relève relit. On ne pousse
    //  donc aucune ligne d'erreur — mais on redemande l'accusé, parce
    //  qu'on ne sait pas s'il est parti la fois d'avant.
    if (!fait && refus !== "DEJA_LU") {
      erreurs.push(
        `message ${lue.messageId} : ${phraseDeRefusDePension(refus, action)}`,
      );
      return;
    }

    //  ── L'ACCUSÉ NE DOIT RIEN EMPORTER S'IL ÉCHOUE ──────────────────
    //
    //  La leçon du 3 décembre, dans sa forme générale : un ornement qui
    //  échoue coûte l'ornement, jamais la partie. Le dépôt est fait ;
    //  si la file refuse l'accusé, le joueur voit son séjour dans son
    //  carnet et le passage continue pour les autres messages du sujet.
    await this.pensions.dire({ ...quoi, quoi: geste, pensionId }).catch(
      (e: unknown) => {
        erreurs.push(
          `message ${lue.messageId} : la pension a bien fait son travail, ` +
            `mais l'accusé du Maître du Jeu n'a pas pu être demandé ` +
            `(${raison(e)})`,
        );
      },
    );
  }

  /** Les dépôts d'un seul message, dans l'ordre du marqueur.
   *
   *  ── CE QUI EST VÉRIFIÉ, ET PAR QUI ──────────────────────────────
   *
   *  La grammaire ici (le domaine), le plafond là-bas (la base). On ne
   *  compte PAS les séjours avant d'appeler : deux dépôts dans le même
   *  message, c'est deux appels, et entre les deux le compte change.
   *  Le vérifier ici donnerait un plafond juste à la première ligne et
   *  faux à la seconde — alors que `confier_un_pokemon` le relit à
   *  chaque fois.
   *
   *  LA PLANCHE LE SAIT AUSSI, et c'est voulu : elle borne le choix
   *  pour éviter d'attendre cinq minutes un refus. Mais elle ne le
   *  GARANTIT pas — un message écrit à la main passe à côté d'elle.
   *
   *  ── LE RANG SERT ICI ─────────────────────────────────────────────
   *
   *  « Le dépôt 2 a été refusé » désigne la deuxième ligne du message
   *  du joueur. Sans lui, deux refus dans un message se liraient comme
   *  deux fois la même phrase.
   */
  private async resoudreLesDepots(
    lu: DepotEnPensionLu,
    sujetId: number,
    erreurs: string[],
  ): Promise<void> {
    if (this.pensions === null) {
      erreurs.push(
        `message ${lu.messageId} : un dépôt en pension a été demandé, ` +
          `mais la pension n'est pas servie par cette relève`,
      );
      return;
    }

    const joueurId = await this.jeu.joueurDuCompte(lu.auteurId);
    if (joueurId === null) {
      //  Cas normal : quelqu'un sans fiche validée a cliqué.
      erreurs.push(
        `message ${lu.messageId} : ${lu.auteurPseudo} (compte ${lu.auteurId}) ` +
          `n'est lié à aucun joueur, dépôt ignoré`,
      );
      return;
    }

    const lecture = lireLesDepots(lu.marqueur);
    if (lecture === null) {
      //  L'adaptateur a trouvé un marqueur que le domaine ne lit pas :
      //  les deux expressions ne sont plus d'accord. Ça ne doit pas
      //  arriver, donc ça se dit — en silence, ce serait une demande
      //  perdue sans trace.
      erreurs.push(
        `message ${lu.messageId} : marqueur de dépôt illisible ` +
          `(${lu.marqueur.slice(0, 60)})`,
      );
      return;
    }
    for (const dit of lecture.ecartees) {
      erreurs.push(`message ${lu.messageId} : ${dit}`);
    }

    for (const d of lecture.depots) {
      const quoi = { sujetId, messageId: lu.messageId, joueurId };
      const r = await this.pensions.confier({ ...quoi, pokemonId: d.pokemonId });

      //  `DEJA_LU` EST LE CAS NORMAL, PAS UN REFUS — la relève relit.
      //  On ne pousse aucune ligne d'erreur, mais on redemande l'accusé,
      //  parce qu'on ne sait pas s'il est parti la fois d'avant.
      if (!r.confie && r.raison !== "DEJA_LU") {
        erreurs.push(
          `message ${lu.messageId}, dépôt ${d.rang} : ` +
            `${phraseDeRefusDePension(r.raison, { type: "confier" })}`,
        );
        //  ON CONTINUE SUR LE SUIVANT. Un dépôt refusé parce que ce
        //  Pokémon-là est au combat n'a aucune raison d'emporter
        //  l'autre — et au plafond, le second sera refusé tout seul,
        //  par la base, avec sa propre phrase.
        continue;
      }

      //  L'ACCUSÉ NE DOIT RIEN EMPORTER S'IL ÉCHOUE : la leçon du
      //  3 décembre. Le dépôt est fait ; si la file refuse l'accusé, le
      //  joueur voit son séjour dans son carnet.
      await this.pensions.dire({ ...quoi, quoi: "confie", pensionId: r.pensionId })
        .catch((e: unknown) => {
          erreurs.push(
            `message ${lu.messageId}, dépôt ${d.rang} : la pension a bien ` +
              `fait son travail, mais l'accusé du Maître du Jeu n'a pas pu ` +
              `être demandé (${raison(e)})`,
          );
        });
    }
  }

  /** Une fouille rend UNE chose : rien, des Pokédollars, un objet, un
   *  morceau de fossile ou un fossile entier.
   *
   *  LES PARTS VIENNENT DE LA DONNÉE (`data/butin.json`), et elles
   *  font 100. Avant le 15 octobre, les Pokédollars et le fossile se
   *  tiraient séparément : une fouille pouvait donner les deux, et les
   *  deux chances de fossile vivaient dans `fossiles.json` sans que rien
   *  ne les lise contre les autres parts.
   *
   *  CE QUI RESTE DE LA RÈGLE DU 7 OCTOBRE : « n'importe où et n'importe
   *  quand ». Ni palier ni zone n'entrent dans la chance d'un fossile —
   *  les taux sont les mêmes partout. Le palier décide du montant des
   *  Pokédollars, la zone décide de QUELS objets. */
  private async resoudreUneFouille(
    lue: ActionLue,
    zone: ZoneSauvage,
    joueurId: string,
    erreurs: string[],
    /** La part des œufs quand c'est une brèche qu'on fouille. */
    oeufDeLaBreche: number | null = null,
  ): Promise<Resolution> {
    //  UN SEUL TIRAGE, CINQ ISSUES. Avant le 15 octobre, les Pokédollars
    //  et le fossile se tiraient séparément, donc une fouille pouvait
    //  donner les deux. La table de butin porte maintenant les cinq
    //  parts, et elles font 100.
    //
    //  LE GROUPE S'EN MÊLE (0183) : Hardi relance une fouille
    //  bredouille, une fois par sujet, et Jovial a deux fois plus de
    //  chances de fossile. Sans groupe, la fouille est ordinaire.
    const nature = await this.natureDe(joueurId, lue, erreurs);
    const relance = nature === "hardi" &&
      await this.avantages!.disponible({ ...prise(lue, joueurId), nature }).catch(() => false);
    const deLaZone = await this.butin.taux();
    const taux = oeufDeLaBreche === null ? deLaZone : { ...deLaZone, oeuf: oeufDeLaBreche };
    const butin = await this.butin.butinDe(zone.forumId);
    const cts = await this.butin.ctDe(zone.palier);
    const { trouvaille, relanceUtilisee } = nature === null
      ? {
        trouvaille: fouiller(lue.messageId, zone.palier, taux, butin, cts),
        relanceUtilisee: false,
      }
      : fouillerSelonLaNature(
        lue.messageId,
        zone.palier,
        taux,
        butin,
        nature,
        relance,
        cts,
      );
    if (nature === "jovial" || (nature === "hardi" && relanceUtilisee)) {
      await this.noterLAvantage(lue, joueurId, nature, {
        trouve: trouvaille.genre !== "bredouille",
      }, erreurs);
    }

    //  CE QUI IDENTIFIE LA FOUILLE, quelle qu'en soit l'issue. La zone
    //  est désignée par son forum, parce que `zone.id` EST l'identifiant
    //  du forum (0001) — comme pour `registre.zone_id`.
    const quoi = {
      messageId: lue.messageId,
      sujetId: lue.sujetId,
      joueurId,
      zoneId: zone.forumId,
    };

    switch (trouvaille.genre) {
      //  BREDOUILLE : AUCUNE LIGNE DE REGISTRE, ET POURTANT QUELQUE CHOSE
      //  À DIRE. Une ligne de registre à zéro n'aurait rien à verser à la
      //  clôture ; mais le silence, lui, se lit comme une panne — une
      //  fouille sur cinq ne trouve rien. Elle part donc en file.
      case "bredouille":
        return { evenements: [], fouille: { ...quoi, issue: "bredouille" } };

      case "pokedollars":
        return {
          evenements: [{ type: "pokedollars", montant: trouvaille.montant }],
          fouille: { ...quoi, issue: "pokedollars", montant: trouvaille.montant },
        };

      //  `objet_trouve` et pas un type nouveau : la clôture sait déjà
      //  verser un objet dans un sac, et un objet de fouille n'est pas
      //  d'une autre nature qu'un morceau de fossile.
      case "objet":
        return {
          evenements: [{ type: "objet_trouve", objetId: trouvaille.objetId, quantite: 1 }],
          fouille: { ...quoi, issue: "objet", objetId: trouvaille.objetId },
        };

      /*  ── L'ŒUF (18 décembre) ───────────────────────────────────

          Il passe par le REGISTRE comme les objets, et pas par un
          appel direct : le registre est ce qui survit à une clôture
          ratée, et un œuf écrit hors de lui disparaîtrait avec la
          transaction.

          IL PORTE SA ZONE. La fouille sait où elle a eu lieu ; l'œuf,
          dans six semaines, ne le saura plus — et c'est la zone qui
          décide de ce qui en sortira. TROUVÉ DANS UNE BRÈCHE, la base
          y ajoute sa région, qu'elle lit dans l'entrée (0194).  */
      case "oeuf":
        return {
          evenements: [{ type: "oeuf_trouve", zoneId: zone.forumId }],
          fouille: { ...quoi, issue: "oeuf" },
        };

      case "fossile": {
        const quel = quelFossile(
          lue.messageId,
          await this.fossiles.fossiles(),
          trouvaille.entier,
        );
        //  TABLE DE FOSSILES VIDE : le tirage a dit « fossile » et il
        //  n'y en a aucun à donner. On ne remplace pas par des
        //  Pokédollars — ce serait inventer une issue que la table n'a
        //  pas tirée — et on ne lève pas : le fichier des fossiles peut
        //  être injoignable sans que la relève s'arrête (voir
        //  `adaptateurs/faune/fossiles.ts`). La fouille est donc
        //  bredouille, et le symptôme se voit : plus personne ne trouve
        //  de fossile.
        if (quel === null) {
          //  LE JOUEUR N'A RIEN, ET ON LE LUI DIT COMME D'UNE BREDOUILLE
          //  — c'est vrai, il n'a rien trouvé. Mais la CAUSE est dite au
          //  journal : sans cette ligne, plus personne ne trouve de
          //  fossile et rien ne le signale, ce qui est précisément
          //  comment un défaut reste trois semaines en place.
          erreurs.push(
            `message ${lue.messageId} : le tirage a dit « fossile » et la ` +
              `table des fossiles est vide, la fouille est donc bredouille`,
          );
          return { evenements: [], fouille: { ...quoi, issue: "bredouille" } };
        }
        //  Le reste — trois morceaux font un fossile — se passe en base,
        //  sur `sac`, et vaut donc aussi pour un cadeau du staff ou un
        //  échange entre joueurs.
        return {
          evenements: [{ type: "objet_trouve", objetId: quel.objetId, quantite: 1 }],
          fouille: {
            ...quoi,
            //  ENTIER OU MORCEAU : c'est le tirage qui l'a décidé, et le
            //  message ne dit pas la même chose des deux — un morceau
            //  rappelle que trois en font un.
            issue: trouvaille.entier ? "fossile" : "morceau",
            objetId: quel.objetId,
          },
        };
      }
    }
  }

  /** Le groupe du joueur, ou `null` : pas encore validé, ou illisible.
   *  UN GROUPE ILLISIBLE NE COÛTE PAS LE MESSAGE : on tire comme pour
   *  tout le monde, et le journal le dit. */
  private async natureDe(
    joueurId: string,
    lue: ActionLue,
    erreurs: string[],
  ): Promise<Nature | null> {
    if (this.avantages === null) return null;
    try {
      return await this.avantages.natureDe(joueurId);
    } catch (e) {
      erreurs.push(`message ${lue.messageId} : groupe illisible, ${(e as Error).message}`);
      return null;
    }
  }

  private async noterLAvantage(
    lue: ActionLue,
    joueurId: string,
    nature: Nature,
    detail: Readonly<Record<string, unknown>>,
    erreurs: string[],
  ): Promise<void> {
    try {
      await this.avantages?.noter({ ...prise(lue, joueurId), nature }, detail);
    } catch (e) {
      erreurs.push(`message ${lue.messageId} : avantage non noté, ${(e as Error).message}`);
    }
  }

  private async resoudreUneRecherche(
    zone: ZoneSauvage,
    lue: ActionLue,
    joueurId: string,
    erreurs: string[],
  ): Promise<Evenement | null> {
    if (!zone.aUneFaune) {
      erreurs.push(
        `message ${lue.messageId} : la zone ${zone.nom} n'a pas encore de table de faune`,
      );
      return null;
    }

    //  ── PLUS DE LIEU DU TOUT, DEPUIS LE 15 OCTOBRE ───────────────────
    //
    //  Il y en avait un, et il a changé de main deux fois le même jour :
    //  choisi par le joueur dans un menu, puis tiré par le serveur, puis
    //  supprimé. Callista : « enlève tous les petits lieux. On a 3
    //  paliers, 17 zones sauvages, et tu répartis le pokédex comme ça. »
    //
    //  La table est donc celle de la ZONE, et un ancien bloc portant un
    //  lieu est lu comme un bloc sans lieu (`domaine/action.ts`).
    const condition = conditionDeLaZone(
      tempsDuJour(jourDe(this.horloge.maintenant())),
      estLaNuit(await this.heures.heureLocaleDe(joueurId)),
      await this.faune.conditionsDe(zone.forumId),
    );

    const table = await this.faune.tableDe(zone.forumId, condition);
    if (table.length === 0) {
      erreurs.push(
        `message ${lue.messageId} : ${zone.nom} n'a pas de table « ${condition} »`,
      );
      return null;
    }

    return await this.faireApparaitre(table, lue, joueurId, erreurs);
  }

  /** Entrer dans la brèche ouverte dans cette zone.
   *
   *  LA BASE COMPTE L'ENTRÉE, ICI ON TIRE CE QUI SORT. Et une fois sorti,
   *  c'est une rencontre comme les autres : le combat ne sait pas d'où
   *  vient son Pokémon, donc la brèche peut se refermer sans rien
   *  interrompre. */
  private async resoudreUneBreche(
    zone: ZoneSauvage,
    lue: ActionLue,
    joueurId: string,
    erreurs: string[],
  ): Promise<Evenement | null> {
    const r = await this.franchirLaBreche(zone, lue, joueurId, erreurs);
    if (r === null) return null;
    return await this.faireApparaitre(tableDeLaBreche(r.formes), lue, joueurId, erreurs);
  }

  /** Prend une entrée. `null` : refusé, et dit, ou brèches éteintes. */
  private async franchirLaBreche(
    zone: ZoneSauvage,
    lue: ActionLue,
    joueurId: string,
    erreurs: string[],
  ): Promise<{ formes: RegionOuverte["formes"]; oeuf: number } | null> {
    const r = await this.catalogueDesBreches?.reglages() ?? null;
    //  ÉTEINTES : PAS UN MOT. Un bloc recopié à la main avant la V2 ne
    //  doit pas apprendre au joueur qu'elles existent.
    if (r === null || !r.actives || this.breches === null) return null;
    const e = await this.breches.entrer({
      messageId: lue.messageId,
      sujetId: lue.sujetId,
      joueurId,
      zoneId: zone.forumId,
      entrees: r.entrees,
    });
    if (!e.entre) {
      erreurs.push(`message ${lue.messageId} : ${RAISONS_DE_BRECHE[e.raison] ?? e.raison}`);
      return null;
    }
    return { formes: await this.formesDe(e.region), oeuf: r.oeuf };
  }

  private async formesDe(region: RegionDeBreche): Promise<RegionOuverte["formes"]> {
    const r = await this.catalogueDesBreches?.reglages() ?? null;
    return r?.regions.find((x) => x.clef === region)?.formes ?? [];
  }

  /** Tire dans une table, et ouvre le combat. */
  private async faireApparaitre(
    table: readonly EntreeDeTable[],
    lue: ActionLue,
    joueurId: string,
    erreurs: string[],
  ): Promise<Evenement> {
    //  LA GRAINE EST LE NUMÉRO DU MESSAGE, SEUL. Elle portait un suffixe
    //  `|lieu` pour que le lieu et l'espèce ne partagent pas la première
    //  valeur de la suite ; sans second tirage, le suffixe n'a plus
    //  d'objet. **Fixée à la seconde où le joueur poste, elle rend la
    //  rencontre rejouable à l'identique des années plus tard.**
    //  LES TRAITS SONT CHARGÉS AVANT LE TIRAGE, parce que le domaine ne
    //  fait pas d'attente : `tirerUneRencontre` appelle une fonction
    //  synchrone. Les deux fichiers ne sont lus qu'une fois par passage.
    const lesTraits = this.traits === null ? undefined : await this.traits.pourLeTirage()
      .catch(() => undefined);
    //  SÉRIEUX TIRE DEUX FOIS ET GARDE LA PLUS RARE (0183).
    const nature = await this.natureDe(joueurId, lue, erreurs);
    const graine = String(lue.messageId);
    const ordinaire = tirerUneRencontre(table, graine, lesTraits);
    const rencontre = nature === "serieux"
      ? tirerUneRencontreSelonLaNature(table, graine, nature, lesTraits)
      : ordinaire;
    if (nature === "serieux") {
      await this.noterLAvantage(lue, joueurId, nature, {
        second: rencontre.rarete !== ordinaire.rarete,
      }, erreurs);
    }

    //  ── ET LE COMBAT S'OUVRE ICI, PAS AILLEURS ───────────────────────
    //
    //  « Quand je fais apparaître un pokémon, il faut qu'il s'affiche en
    //  dessous de mon message, via un message du Maître du Jeu, et que
    //  ça engage un combat. » — 17 novembre. La ligne « croisé » du
    //  registre ne suffisait pas : elle crédite le Pokédex à la clôture,
    //  et c'est tout ce qui se passait. Rien à lire, rien à jouer.
    //
    //  LE NIVEAU EST LA RAISON POUR LAQUELLE C'EST ICI. L'événement
    //  `croise` ne porte que l'espèce ; le niveau sort du tirage et
    //  n'est écrit nulle part ensuite. Ouvrir le combat plus tard
    //  obligerait à le retirer au sort — donc à inventer un autre
    //  Pokémon que celui qui est apparu.
    //
    //  ET C'EST À CÔTÉ DE LA LIGNE DU REGISTRE, VOLONTAIREMENT. Une
    //  erreur de lecture n'empêche pas le curseur d'avancer
    //  (`parcourir-les-zones.ts`), donc ce qui échoue ici est perdu
    //  comme la ligne du registre l'est déjà. Les deux tombent
    //  ensemble, pour la même cause, et aucune fiabilité n'est promise
    //  que l'autre n'ait pas. Un deuxième mécanisme serait un deuxième
    //  endroit où regarder.
    const ouverture = await this.combats.ouvrir({
      sujetId: lue.sujetId,
      messageId: lue.messageId,
      joueurId,
      especeId: rencontre.especeId,
      niveau: rencontre.niveau,
      //  L'ÉCLAT VIENT DU TIRAGE, et il descend jusqu'à la ligne du
      //  combat. La base ne le recalcule pas : elle constate.
      chromatique: rencontre.chromatique,
      //  LE SEXE ET LE TALENT DESCENDENT PAR LE MÊME CHEMIN (0086), et
      //  pour la même raison : ils sont décidés une fois, à la
      //  rencontre, et tout le reste les constate. C'est ce qui fait
      //  qu'un Pokémon capturé garde le sexe et le talent qu'il avait
      //  en face — et pas un second tirage qui en ferait un autre.
      sexe: rencontre.sexe,
      ...(rencontre.talentId > 0 ? { talentId: rencontre.talentId } : {}),
    });
    //  `COMBAT_EN_COURS` : le joueur a cliqué pendant qu'un combat
    //  tournait dans le même sujet. Ce n'est pas une panne, et la
    //  rencontre reste inscrite au registre — mais il faut que ça se
    //  VOIE, sinon il croira que le forum l'a ignoré.
    if (!ouverture.ouvert && ouverture.raison === "COMBAT_EN_COURS") {
      //  ── ET LE JOUEUR L'APPREND ─────────────────────────────────────
      //
      //  Cette ligne-ci ne partait que dans les journaux. Le 18
      //  novembre, deux fois dans la journée : « ça ne fonctionne
      //  plus ». Ça fonctionnait — ça refusait, en silence, et un
      //  refus que personne ne lit n'existe pas.
      //
      //  ON REDEMANDE LA CARTE DU COMBAT EN COURS plutôt que d'ouvrir
      //  une troisième file de messages : cette carte dit déjà
      //  exactement ce qu'il faut dire — qui se bat, à combien de PV,
      //  ce qu'on peut faire — et elle sait qu'elle est un rappel
      //  (migration 0055).
      //
      //  L'ÉCHEC DU RAPPEL N'EMPORTE RIEN. La rencontre est inscrite,
      //  c'est l'essentiel ; ne pas réussir à le dire est un ennui, pas
      //  une raison de perdre la ligne du registre.
      const rappelee = await this.combats.rappelerLaCarte(lue.sujetId)
        .catch(() => false);
      erreurs.push(
        //  LA PHRASE A DÉJÀ TROMPÉ SON LECTEUR. Elle disait « aucun
        //  combat n'est ouvert » en parlant du combat qu'elle venait
        //  de refuser d'ouvrir — donc un journal qui annonce le
        //  contraire de la table juste à côté. Une heure perdue le 18
        //  novembre à chercher une panne qui n'existait pas.
        `message ${lue.messageId} : un combat tourne déjà dans ce sujet, ` +
          `la rencontre est inscrite mais aucun second combat n'a été ouvert` +
          (rappelee ? ` — sa carte est redemandée` : ``),
      );
    }

    //  ── ET LE REGISTRE LE PORTE AUSSI ──────────────────────────────
    //
    //  `vie.ts` sait dire « a capturé Vivaldaim chromatique » depuis le
    //  début, et attendait qu'on lui écrive cette clé. Sans elle, un
    //  chromatique croisé passait dans le fil de vie comme un Pokémon
    //  ordinaire.
    //
    //  ON NE L'ÉCRIT QUE S'IL EST VRAI : une charge qui porterait
    //  `chromatique: false` sur chaque rencontre alourdirait le
    //  registre entier pour une information qui est l'exception.
    return {
      type: "croise",
      especeId: rencontre.especeId,
      ...(rencontre.chromatique ? { chromatique: true } : {}),
      ...(rencontre.rarete !== "commun" ? { rarete: rencontre.rarete } : {}),
    };
  }
}

function prise(lue: ActionLue, joueurId: string): Omit<PriseDAvantage, "nature"> {
  return { sujetId: lue.sujetId, joueurId, messageId: lue.messageId };
}

/** `AAAA-MM-JJ` en temps universel. La météo est tirée une fois par jour
 *  et affichée partout : elle doit être la même pour tout le monde, donc
 *  elle ne peut pas dépendre du fuseau de qui la demande. */
export function jourDe(instant: Date): string {
  return instant.toISOString().slice(0, 10);
}
