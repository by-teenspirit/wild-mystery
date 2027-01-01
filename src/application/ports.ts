// ════════════════════════════════════════════════════════════════════
//  src/application/ports.ts
//  Les interfaces, et rien d'autre.
//
//  Aucune implémentation ici, aucun import d'adaptateur. Un cas d'usage
//  reçoit ces ports par son constructeur et ne sait jamais s'il parle à
//  Postgres, à Forumactif ou à un tableau en mémoire.
//
//  Ils sont volontairement FINS et séparés : la relève lit ET poste,
//  mais un futur outil de vérification ne fera que lire, et il n'aura
//  pas à feindre de savoir poster.
// ════════════════════════════════════════════════════════════════════

import type { Nature } from "../domaine/nature.ts";
import type { FormeDAilleurs, RegionDeBreche } from "../domaine/breche.ts";
import type { Engage, ObjetEnMain, Places } from "../domaine/combat-double.ts";
import type { Geste } from "../domaine/marche.ts";
import type { DemandeDeRp, TypeDeRp } from "../domaine/demandes-de-rp.ts";
import type { DemandeDeMiracle, Palier, PokemonDuMiracle } from "../domaine/miracle.ts";
import type { Effets, Evenement, LigneRegistre } from "../domaine/cloture.ts";
import type { EntreeDeTable } from "../domaine/rencontre.ts";
import type { DemandeDuRefuge } from "../domaine/refuge.ts";
import type { Fossile, ReglesDeFossile, Reveil } from "../domaine/fossile.ts";
import type { LigneDeButin, TauxDeFouille } from "../domaine/fouille.ts";
import type { AdresseDUnObjet, CarteDesVignettes } from "./vignette-objet.ts";
import type { Action } from "../domaine/action.ts";
import type { LecturePanier, LignePanier } from "../domaine/panier.ts";
import type { LectureDeVente } from "../domaine/revente.ts";

// ── le temps et le hasard, pour qu'un test puisse les figer ─────────

export interface Horloge {
  maintenant(): Date;
}

export interface Signataire {
  /** Empreinte d'un message, avec le secret du serveur. C'est elle qui
   *  rend un code de vérification infalsifiable par un joueur. */
  empreinte(message: string): Promise<Uint8Array>;
}

// ── le forum ────────────────────────────────────────────────────────

/** Ce qu'on sait d'un message en le lisant sur le forum.
 *
 *  Pas de date : Forumactif affiche « Lun 6 Sep - 10:21 », sans année.
 *  Rien de fiable n'en sort. Pas de forumId non plus : il n'est pas dans
 *  le message, et on le connaît déjà puisque c'est nous qui avons
 *  demandé la page. On ne remplit pas de champ qu'on ne sait pas lire. */
export type MessageDuForum = {
  readonly id: number;
  readonly sujetId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
};

export type SujetRemue = {
  readonly sujetId: number;
  readonly dernierMessageId: number;
};

export interface LecteurDeForum {
  /** Les messages d'un sujet parus après un identifiant donné.
   *  `depuisMessageId` à 0 veut dire : tout le sujet. */
  messagesDuSujet(sujetId: number, depuisMessageId: number): Promise<readonly MessageDuForum[]>;

  /** Ce qui a bougé dans les forums suivis, repéré par identifiant de
   *  message et non par date : les identifiants ne reculent jamais. */
  sujetsRemues(forums: readonly number[]): Promise<readonly SujetRemue[]>;
}

/** Une demande de clôture, telle qu'un joueur l'a posée. */
export type DemandeDeClotureLue = {
  readonly sujetId: number;
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
};

/** Lire ce que les joueurs DEMANDENT. Port séparé de `LecteurDeForum` à
 *  dessein : la relève en a besoin, un futur outil de vérification qui ne
 *  fait que relire des pages n'aurait pas à feindre de savoir reconnaître
 *  une demande. */
export interface LecteurDeDemandes {
  demandesDeCloture(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly DemandeDeClotureLue[]>;
}

/** Une action demandée, telle qu'un joueur l'a posée en cliquant.
 *
 *  `messageId` n'est pas décoratif : c'est **la graine du tirage**. Il est
 *  fixé à la seconde où le joueur envoie, il ne recule jamais, et il rend
 *  le résultat rejouable à l'identique des années plus tard. Éditer son
 *  message ne rejoue donc rien (planche 45, règle 2). */
export type ActionLue = {
  readonly sujetId: number;
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly action: Action;
  /** Les mots du message publié, sans citations ni marqueurs du jeu.
   *  Absent quand l'adaptateur ne sait pas les compter. Plus aucune
   *  action n'exige de minimum depuis le 1er janvier 2027. */
  readonly mots?: number;
};

/** Lire ce que les joueurs FONT. Séparé de `LecteurDeDemandes` pour la
 *  même raison que celui-ci l'est de `LecteurDeForum` : une clôture et une
 *  fouille ne se lisent pas au même moment de la relève, et un outil qui
 *  rejoue un tirage contesté n'a aucune raison de savoir reconnaître une
 *  demande de clôture. */
export interface LecteurDActions {
  actionsDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly ActionLue[]>;
}

/** Une empreinte de carnet réclamée, telle qu'un joueur l'a postée. */
export type ReclamationDeCarnetLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly empreinte: string;
};

/** Lire les ouvertures de carnet. Port à part, comme les trois autres
 *  lecteurs : un outil qui rejoue un tirage n'a aucune raison de savoir
 *  reconnaître une réclamation, et surtout le sujet d'ouverture n'est
 *  pas parcouru au même moment que les zones. */
export interface LecteurDeReclamations {
  reclamationsDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly ReclamationDeCarnetLue[]>;
}

/** Où la relève dépose ce qu'elle a lu. */
export interface Reclamations {
  /** Rend `true` si l'empreinte était neuve. Une empreinte déjà liée
   *  n'est PAS écrasée : la première réclamation gagne, et un copieur
   *  n'obtient rien. */
  enregistrer(r: ReclamationDeCarnetLue): Promise<boolean>;
}

/** Un joueur qui n'a pas encore sa carte publiée. */
export type JoueurSansCarte = {
  readonly joueurId: string;
  readonly forumUserId: number;
  readonly pseudo: string;
};

export interface CartesDresseur {
  /** Les joueurs sans sujet de carte, les plus anciens d'abord. */
  aPublier(): Promise<readonly JoueurSansCarte[]>;
  /** Note le sujet créé. Rend `false` s'il y en avait déjà un — un
   *  sujet déjà noté ne se remplace pas, sinon le premier resterait
   *  sur le forum sans que rien ne le relie à personne. */
  publiee(joueurId: string, sujetId: number): Promise<boolean>;
}

/** Créer un sujet, et pas seulement répondre dedans. Port séparé de
 *  `PosteurSurForum` : la tâche des cartes ne répond jamais, et celles
 *  qui répondent ne créent jamais. */
export interface CreateurDeSujet {
  creerUnSujet(forumId: number, titre: string, corps: string): Promise<number>;
}

export interface PosteurSurForum {
  /**
   * Publie une réponse dans un sujet, et rend l'identifiant du message.
   *
   * `code` n'est pas décoratif : l'adaptateur s'en sert pour poser son
   * marqueur dans le message. C'est ce marqueur qui lui permet, si l'envoi
   * échoue sans réponse, de relire le sujet et de savoir si le message est
   * passé malgré tout. Sans lui, une coupure réseau devient une
   * incertitude qu'un humain doit lever à la main.
   */
  repondre(
    sujetId: number,
    mentionne: string,
    corps: string,
    code: string,
  ): Promise<number>;
}

// ── le registre et l'état du jeu ────────────────────────────────────

export interface Registre {
  lignesDuSujet(sujetId: number, joueurId: string): Promise<readonly LigneRegistre[]>;
  /** Écrit une ligne. L'unicité `(messageId, type)` est garantie par la
   *  base : une seconde écriture du même événement ne lève pas, elle
   *  n'a simplement aucun effet. */
  inscrire(
    sujetId: number,
    joueurId: string,
    messageId: number,
    evenement: Evenement,
    code: string,
  ): Promise<void>;
  /** Les joueurs qui ont au moins une ligne dans ce sujet. */
  joueursDuSujet(sujetId: number): Promise<readonly string[]>;
  /** Le ménage des sujets abandonnés. Rend le nombre de lignes effacées. */
  oublier(sujetId: number): Promise<number>;
}

export type EtatDuJoueur = {
  readonly sac: ReadonlyMap<number, number>;
  readonly placesEnBoite: number;
  readonly pokedollars: number;
};

/** Un Pokémon dont on n'avait que l'identifiant. */
export type PokemonNomme = {
  readonly especeId: number;
  readonly nom: string;
  readonly surnom: string | null;
};

export interface EtatDuJeu {
  etatDe(joueurId: string): Promise<EtatDuJoueur>;
  /** Le pseudo du joueur. Un bilan doit nommer les gens, pas afficher
   *  leur identifiant : personne ne se reconnaît dans un UUID. */
  pseudoDe(joueurId: string): Promise<string>;
  /** Les Pokémon d'une liste d'identifiants, indexés par identifiant.
   *
   *  LA MÊME RÈGLE QUE `pseudoDe`, ET ELLE MANQUAIT : `xpParPokemon`
   *  est indexée par `pokemonId`, et le bilan écrivait l'UUID.
   *
   *  EN UN SEUL APPEL, parce qu'un bilan à quatre joueurs qui ont
   *  chacun fait combattre trois Pokémon ferait douze allers-retours
   *  dans une fonction qui tourne toutes les cinq minutes.
   *
   *  Un identifiant absent de la réponse est un Pokémon effacé entre
   *  le registre et la clôture : l'appelant le nomme comme il peut,
   *  il ne lève pas. */
  pokemonNommes(
    pokemonIds: readonly string[],
  ): Promise<ReadonlyMap<string, PokemonNomme>>;
  /** Le joueur lié à un compte Forumactif, ou null s'il n'est pas lié. */
  joueurDuCompte(forumUserId: number): Promise<string | null>;
  /** Met le pseudo du joueur d'accord avec celui que le forum sert.
   *
   *  POURQUOI C'EST NÉCESSAIRE : `joueur.pseudo` est posé à la liaison
   *  du carnet et plus rien ne le touchait. Les messages du Maître du
   *  Jeu mentionnent ce pseudo-là — ils citaient donc le nom qu'on
   *  portait le jour de la liaison, pour toujours.
   *
   *  APPELÉE À CHAQUE ACTION LUE, parce que le pseudo à jour est déjà
   *  dans le message : aucune tâche de synchronisation à écrire, et le
   *  nom se répare au premier message d'après le changement.
   *
   *  NE LÈVE PAS ET NE REND RIEN : un nom périmé n'empêche pas de
   *  jouer, et faire échouer une fouille pour ça serait absurde. */
  renommer(joueurId: string, pseudo: string): Promise<void>;
  estClos(sujetId: number): Promise<boolean>;
}

/** Une zone sauvage, telle que le forum la découpe : un forum par zone,
 *  rangé sous un forum de palier. */
export type ZoneSauvage = {
  readonly forumId: number;
  readonly nom: string;
  readonly palier: 1 | 2 | 3;
  readonly parentId: number;
  /** Faux pour les sept zones qui n'ont encore aucune table. Le dire ici
   *  plutôt que de le découvrir au premier tirage. */
  readonly aUneFaune: boolean;
};

/** Ce que la relève a besoin de savoir des fossiles.
 *
 *  La table vit dans `data/fossiles.json`, comme les zones et les
 *  comptoirs : c'est de la donnée de jeu, elle change par un `git push`
 *  et pas par un déploiement. L'adaptateur est
 *  `src/adaptateurs/faune/fossiles.ts`.
 *
 *  UNE TABLE VIDE EST UNE RÉPONSE VALIDE, pas une panne : le domaine
 *  rend alors `null` à chaque fouille, ce qui est le cas normal et de
 *  très loin le plus fréquent. */
/** La table de butin : ce qu'une fouille donne, et avec quelles parts.
 *
 *  ELLE VIT DANS `data/butin.json`, comme les zones et les fossiles :
 *  c'est de la donnée de jeu, elle change par un `git push` et pas par
 *  un déploiement. Le fichier est écrit par `outils/butin.py`, qui dit
 *  en en-tête ses quatre règles et d'où chacune vient, et le garde-fou
 *  n° 23 vérifie qu'il correspond encore à ses sources.
 *
 *  LES TAUX SONT GLOBAUX, LA LISTE EST PAR ZONE. Les cinq parts d'une
 *  fouille — bredouille, fossile, morceau, objet, Pokédollars — sont les
 *  mêmes partout ; ce qui change d'une zone à l'autre, c'est QUELS
 *  objets, et avec quel poids. */
export interface TableDeButin {
  taux(): Promise<TauxDeFouille>;
  /** Les objets d'une zone. Vide pour une zone sans butin — et la part
   *  « objet » doit alors valoir zéro, ce que le domaine vérifie. */
  butinDe(forumId: number): Promise<readonly LigneDeButin[]>;
  /** Les CT d'un palier : les mêmes dans toutes ses zones. Vide tant
   *  que le fichier n'en donne pas. */
  ctDe(palier: number): Promise<readonly LigneDeButin[]>;
}

export interface TableDesFossiles {
  fossiles(): Promise<readonly Fossile[]>;
  regles(): Promise<ReglesDeFossile>;
}

/** La faune : **une table par zone et par condition.**
 *
 *  ── IL Y AVAIT UN NIVEAU DE PLUS, JUSQU'AU 15 OCTOBRE ───────────────
 *
 *  Une zone avait une quinzaine de LIEUX, et chaque lieu ses tables par
 *  condition : 145 lieux, 298 tables, écrits à la main par Callista pour
 *  les dix zones de la V1. Elle a tranché en regardant la barre
 *  d'actions sur `t996` : « enlève tous les petits lieux. On a 3
 *  paliers, 17 zones sauvages, et tu répartis le pokédex comme ça. »
 *
 *  La zone EST le lieu, donc, et sa table vient du Pokédex de Rhode
 *  (planche 39). Les tables de la V1 sont gardées dans `data/faune-v1/`
 *  — elles sont de sa main, et le découpage par lieu peut revenir. */
export interface Faune {
  /** Les dix-sept zones sauvages. Ailleurs, rien ne se joue. */
  zonesSauvages(): Promise<readonly ZoneSauvage[]>;
  /** Les conditions d'une zone : « jour » et « nuit » aujourd'hui, et
   *  une météo quand elle sera décidée (voir `domaine/meteo.ts`).
   *  Vide pour une zone sans faune. */
  conditionsDe(forumId: number): Promise<readonly string[]>;
  /** La table d'une zone, pour une condition. Déjà vérifiée par le
   *  domaine au chargement. */
  tableDe(forumId: number, condition: string): Promise<readonly EntreeDeTable[]>;

  /** L'espèce dont celle-ci évolue, ou `null` si elle n'évolue de rien.
   *
   *  ── POUR L'ÉCLOSION DES ŒUFS (22 décembre 2026) ─────────────────
   *
   *  « Si ce pokémon est trouvé dans les zones sauvages de palier 2 ou
   *  3, on fera éclore son stade 1 d'évolution et pas sa dernière
   *  évolution. » `remonterAuStade1` a besoin de remonter la lignée, et
   *  c'est la faune qui tient `data/evolutions.json`.
   *
   *  CE FICHIER VA DANS L'AUTRE SENS : il dit vers quoi une espèce
   *  évolue. L'adaptateur l'inverse une fois, pas à chaque appel. */
  prevolutionDe(especeId: number): Promise<number | null>;

  /** Le stade d'une espèce — 1, 2 ou 3 —, ou `null` si on ne l'a pas.
   *
   *  À CÔTÉ DE `prevolutionDe` PARCE QUE C'EST LA MÊME QUESTION : où en
   *  est cette espèce dans sa lignée. L'éclosion a besoin des deux, et
   *  les séparer sur deux ports ferait deux décors à monter pour un
   *  seul essai. */
  stadeDe(especeId: number): Promise<number | null>;
}

// ── la trace des passages de la relève ──────────────────────────────

/** Le journal, dans la forme que la table `releve_journal` porte vraiment :
 *  une ligne par tâche et par passage, avec ce qui a été traité et ce qui a
 *  échoué. Pas de durée — la table n'en garde pas, et inventer un champ que
 *  personne n'écrit ne sert à rien. */
export interface JournalDeReleve {
  dernierPassage(tache?: string): Promise<Date | null>;
  noter(tache: string, traites: number, erreurs: readonly string[]): Promise<void>;
}

/** Le verrou de la relève. Elle tourne toutes les cinq minutes ; un passage
 *  plus lent que l'intervalle doublerait les clôtures. */
export interface Verrou {
  /** Vrai si on l'a pris. Faux si quelqu'un d'autre l'a déjà. */
  prendre(nom: string, secondes: number): Promise<boolean>;
  rendre(nom: string): Promise<void>;
}

/** Où en est la lecture de chaque forum. Les dates de Forumactif n'ont pas
 *  d'année : ce sont les identifiants de message qui servent d'horloge, et
 *  ils ne reculent jamais. */
export interface SuiviDesForums {
  dernierMessageLu(forumId: number): Promise<number>;
  avancer(forumId: number, messageId: number): Promise<void>;
}

// ── la clôture ──────────────────────────────────────────────────────

export type Versement = {
  readonly joueurId: string;
  readonly effets: Effets;
};

export interface Cloture {
  deja(sujetId: number): Promise<boolean>;
  /**
   * Applique tous les versements d'un sujet **en une seule transaction**,
   * et enregistre la clôture. Si la base refuse quoi que ce soit — un
   * stock négatif, une boîte pleine, un solde sous zéro — rien n'est
   * appliqué et l'erreur remonte.
   *
   * La vérification métier a déjà eu lieu dans le domaine ; les
   * contraintes de la base sont un filet, pas la règle.
   */
  appliquer(
    sujetId: number,
    versements: readonly Versement[],
    code: string,
    bilan: string,
    mentionne: string,
  ): Promise<void>;
}

/** Un bilan calculé, appliqué, et pas encore publié.
 *
 *  Cette file existe parce qu'appliquer et poster ne sont pas atomiques :
 *  entre les deux il y a un forum qui peut être injoignable. Le 2 octobre,
 *  un mot de passe expiré a laissé un sujet clos sans aucun bilan publié,
 *  et plus rien ne réessayait. */
export type BilanEnAttente = {
  readonly sujetId: number;
  readonly code: string;
  readonly bilan: string;
  readonly mentionne: string;
  /** Combien de fois on a déjà essayé. Un bilan qui ne passera jamais doit
   *  finir par se voir plutôt que de tourner en silence. */
  readonly essais: number;
};

export interface BilansEnAttente {
  aPoster(combien: number): Promise<readonly BilanEnAttente[]>;
  poste(sujetId: number, messageId: number): Promise<void>;
  echoue(sujetId: number, erreur: string): Promise<number>;
}

// ── les verrous des sujets clos (0143) ──────────────────────────────

/** Un sujet clos dont le bilan est posté, et qui attend son verrou.
 *
 *  « Faudra verrouiller le sujet quand il est clôturé » — 23 décembre.
 *  `messageId` est celui du bilan : c'est en modifiant SON message que
 *  le Maître du Jeu change le titre du sujet, sans toucher au premier
 *  message, qui est celui d'un joueur. */
export type SujetAVerrouiller = {
  readonly sujetId: number;
  readonly messageId: number;
  readonly essais: number;
};

export interface VerrousEnAttente {
  aVerrouiller(combien: number): Promise<readonly SujetAVerrouiller[]>;
  verrouille(sujetId: number): Promise<void>;
  echoue(sujetId: number, erreur: string): Promise<number>;
}

/** Ce que le Maître du Jeu fait en modérateur : marquer le titre et
 *  verrouiller. Les deux sont idempotents — un titre déjà marqué ne se
 *  marque pas deux fois, un sujet déjà verrouillé reste verrouillé. */
export interface ModerateurSurForum {
  marquerLeTitre(sujetId: number, messageId: number, marque: string): Promise<void>;
  verrouiller(sujetId: number): Promise<void>;
}

// ── les combats ─────────────────────────────────────────────────────

/** Ce que la base répond quand on ouvre un combat.
 *
 *  `ouvert` à faux n'est PAS une erreur, et c'est tout l'intérêt de ce
 *  type : `DEJA_LU` veut dire que la relève repasse sur un message
 *  qu'elle a déjà traité, `COMBAT_EN_COURS` que le joueur a cliqué
 *  pendant qu'un combat tournait dans le même sujet. Dans les deux cas
 *  il n'y a rien à corriger — et lever ferait passer un cas du jeu pour
 *  une panne. */
export type OuvertureDeCombat = {
  readonly combatId: string;
  readonly ouvert: boolean;
  readonly raison: string | null;
};

/** L'état d'un combat ouvert, avec tout ce qu'il faut pour jouer un
 *  tour : les deux combattants, leurs chiffres AU NIVEAU, et les quatre
 *  capacités de chacun.
 *
 *  LE SAUVAGE A LES SIENNES, et c'est le détail qu'on oublie en écrivant
 *  « le joueur attaque » : sans capacités il ne riposte pas, et un
 *  combat où le sauvage ne frappe jamais n'est pas un combat. */
export type CapaciteEnJeu = {
  readonly id: number;
  readonly nom: string;
  readonly type: string;
  readonly puissance: number;
  readonly precision: number;
};

/** De quoi tirer le sexe et le talent d'un Pokémon sauvage.
 *
 *  ── POURQUOI UN PORT, POUR DEUX FICHIERS QUI NE CHANGENT JAMAIS ────
 *
 *  Parce que le domaine ne lit pas de fichier, et que la fonction Edge
 *  les lit par le réseau tandis que les tests les lisent sur le disque
 *  — ou pas du tout. C'est exactement ce que fait déjà
 *  `TableDesTypesEnJeu` pour la table d'efficacité.
 *
 *  `pourLeTirage` REND UNE FONCTION SYNCHRONE, et c'est l'essentiel de
 *  sa forme : `tirerUneRencontre` n'attend rien, donc le chargement se
 *  fait avant, une fois par passage. */
export type TraitsDesEspeces = {
  pourLeTirage(): Promise<
    (especeId: number) => {
      readonly tauxDeGenre: number;
      readonly talents: readonly number[];
    } | null
  >;
  /** Le nom d'un talent, pour l'infobulle. Chaîne vide quand on ne l'a
   *  pas : la base ne garde que l'identifiant. */
  nomDuTalent(id: number): Promise<string>;
  /** Les types d'une espèce, pour l'infobulle du laboratoire
   *  (14 décembre). Liste vide quand on ne les a pas — une bulle sans
   *  les pastilles vaut mieux qu'une bulle absente. */
  typesDe(especeId: number): Promise<readonly string[]>;
};

export type CombattantEnJeu = {
  readonly nom: string;
  readonly niveau: number;
  readonly types: readonly string[];
  readonly pv: number;
  readonly pvMax: number;
  readonly attaque: number;
  readonly defense: number;
  readonly capacites: readonly CapaciteEnJeu[];
};

/** Un Pokémon de l'équipe, banc compris.
 *
 *  LES PV SONT CEUX DU SUJET (migration 0049), pas le maximum. Un
 *  Pokémon blessé plus tôt dans le sujet revient blessé — c'est la
 *  décision du 18 novembre. */
export type MembreDEquipe = CombattantEnJeu & {
  readonly pokemonId: string;
  readonly surnom: string | null;
  /** La case, de 1 à 6. `null` pour un Pokémon d'équipe sans case —
   *  la base l'autorise, et `position asc nulls last` le range en
   *  dernier. */
  readonly position: number | null;
};

/** Une ligne du sac, telle que le combat en a besoin.
 *
 *  LE SLUG EST LÀ EXPRÈS : le domaine choisit le multiplicateur d'une
 *  ball et le soin d'une potion par leur slug — « quick-ball »,
 *  « super-potion ». L'identifiant ne dit rien de ce que l'objet fait. */
export type ObjetDuSac = {
  readonly objetId: number;
  readonly quantite: number;
  readonly slug: string;
  readonly nom: string;
  readonly famille: string;
};

export type CombatEnCours = {
  readonly combatId: string;
  readonly sujetId: number;
  readonly joueurId: string;
  /** Le numéro du DERNIER tour joué. Zéro quand la carte vient de
   *  partir et que personne n'a encore agi. */
  readonly tour: number;
  /** `sauvage` ou `duel` (migration 0060).
   *
   *  FACULTATIF, et son absence vaut `sauvage` : c'était le seul genre
   *  jusqu'au 23 novembre, et une relève qui tourne pendant la montée
   *  doit continuer de jouer les combats sauvages. */
  readonly genre?: string | null;
  /** L'autre dresseur, pour un duel. */
  readonly adverseJoueurId?: string | null;
  /** Son Pokémon : c'est lui qui gagne l'expérience quand il frappe. */
  readonly adversePokemonId?: string | null;
  /** De qui on attend le prochain message. Nul pour un combat sauvage :
   *  le sauvage ne poste pas. */
  readonly aQui?: string | null;
  readonly sauvage: CombattantEnJeu & {
    readonly especeId: number;
    /** Le taux de capture de l'espèce, de 3 à 255 (migration 0050). */
    readonly capture: number;
    /** Le surnom du Pokémon d'en face, quand c'est celui d'un joueur :
     *  il l'a nommé, et les messages doivent l'appeler par son nom. */
    readonly surnom?: string | null;
    /** Décidé au tirage de la rencontre (0070). Il remonte jusqu'ici
     *  pour que la ligne `capture` du registre puisse le porter : un
     *  chromatique capturé reste chromatique dans la boîte. */
    readonly chromatique?: boolean;
    /** Son sexe, tiré au même moment (0086), et il remonte pour la
     *  même raison : `cloturer_le_sujet` lit `charge->>'sexe'` depuis
     *  la 0001, et personne ne posait cette clé. */
    readonly sexe?: "m" | "f" | "inconnu";
    /** Son talent, par son identifiant. Il remonte aussi jusqu'à la
     *  ligne `capture` : un Pokémon capturé garde le talent qu'il
     *  avait en face. */
    readonly talentId?: number | null;
    /** Le NOM du talent, retrouvé dans `data/talents.json` par la
     *  relève. La base ne garde que l'identifiant ; c'est ce nom que
     *  l'infobulle montre. */
    readonly talent?: string | null;
  };
  readonly combattant:
    | (CombattantEnJeu & {
      readonly pokemonId: string;
      readonly surnom: string | null;
    })
    | null;
  /** L'équipe entière, celui qui se bat compris : « changer » doit
   *  pouvoir refuser « celui-là se bat déjà » en le NOMMANT. */
  readonly equipe: readonly MembreDEquipe[];
  readonly sac: readonly ObjetDuSac[];
};

/** Ce que la base répond quand on enregistre un tour.
 *
 *  `joue` à faux n'est pas une erreur : `DEJA_JOUE` est la relève qui
 *  relit, `COMBAT_CLOS` un sujet clôturé entre-temps, `TOUR_DEPASSE`
 *  deux messages du même passage qui voudraient jouer le même tour. */
export type TourJoue = {
  readonly tourId: string | null;
  readonly joue: boolean;
  readonly raison: string | null;
};

export interface Combats {
  /** L'état du combat ouvert D'UN JOUEUR dans un sujet, ou `null`.
   *
   *  ── LE JOUEUR EST ARRIVÉ LE 3 DÉCEMBRE, ET IL EST EXIGÉ ──────────
   *
   *  « Sur des rps en zone sauvage à 2, le personnage 1 va faire
   *  apparaître un pokémon, puis le personnage 2 va répondre et faire
   *  apparaître un pokémon. Ensuite, le personnage 1 va agir sur le
   *  pokémon que lui, il a rencontré. »
   *
   *  Un sujet porte donc plusieurs combats ouverts (0098), et
   *  demander « le combat de ce sujet » n'a plus de réponse. La
   *  signature le dit : on ne peut plus l'appeler sans savoir pour
   *  qui, et le compilateur refuse les appels d'avant. C'est
   *  volontaire — ce sont exactement ceux qui jouaient le tour d'un
   *  joueur sur le combat d'un autre. */
  pourJouer(sujetId: number, joueurId: string): Promise<CombatEnCours | null>;
  /** Enregistre un tour DÉJÀ CALCULÉ par le domaine. Le calcul n'est
   *  jamais fait en base : il y serait une deuxième fois, et deux
   *  formules finissent par ne plus dire la même chose. */
  jouer(t: {
    readonly combatId: string;
    readonly messageId: number;
    readonly numero: number;
    readonly demande: string;
    readonly detail: Readonly<Record<string, unknown>> | null;
    readonly recit: unknown;
    readonly pvJoueur: number;
    readonly pvSauvage: number;
    readonly fin: string | null;
    /** QUI JOUE. Exigé par la base pour un duel, inutile pour un
     *  sauvage : elle y refuse qui n'a pas la main, et fait passer la
     *  main dans la même transaction (migration 0061). */
    readonly joueurId?: string;
    /** L'arrivant D'EN FACE, quand c'est l'autre dresseur qui change
     *  de Pokémon. Jamais posé en même temps que `pokemonId` : un tour
     *  est d'un seul joueur. */
    readonly pokemonAdverse?: string;
    readonly pvAdverseMax?: number;
    /** Le Pokémon qui porte ces PV. Absent veut dire « celui qui se
     *  bat déjà » ; un changement le NOMME, parce que les PV écrits
     *  sont alors ceux de l'arrivant — et ceux de celui qui sort sont
     *  rangés au passage (migration 0049). */
    readonly pokemonId?: string;
    readonly pvPokemonMax?: number;
  }): Promise<TourJoue>;

  /** Ouvre un combat sauvage, ou rend celui qui est déjà là.
   *
   *  Idempotente par le numéro du message : la base en garantit un seul
   *  combat par message et un seul ouvert par sujet (migration 0046).
   *  Le navigateur ne peut pas l'appeler. */
  ouvrir(c: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
    readonly especeId: number;
    readonly niveau: number;
    /** Décidé par le tirage de la rencontre, pas par la base.
     *  Facultatif : la base a un défaut à `false`, parce que la relève
     *  et la base ne se déploient pas à la même seconde. */
    readonly chromatique?: boolean;
    /** Son sexe, tiré à la rencontre (0086). Même raison d'être
     *  facultatif que `chromatique` : la base a un défaut. */
    readonly sexe?: "m" | "f" | "inconnu";
    /** Son talent, par son identifiant PokéAPI. `0` ou absent quand on
     *  ne sait pas — et alors la base garde `null`. */
    readonly talentId?: number;
  }): Promise<OuvertureDeCombat>;

  /** Remet la carte du combat ouvert de ce sujet dans la file.
   *
   *  POUR RÉPONDRE À UN REFUS, et c'est tout son emploi : le joueur a
   *  demandé une rencontre alors qu'un combat tournait déjà, et la
   *  carte de ce combat dit exactement ce qu'il faut lui dire — qui se
   *  bat, à combien de PV, ce qu'il peut faire.
   *
   *  REND `false` QUAND IL N'Y A RIEN À RAPPELER, et ce n'est pas une
   *  erreur : une carte encore dans la file n'a pas à être redemandée. */
  rappelerLaCarte(sujetId: number): Promise<boolean>;
}

/** Ce qu'un défi lancé rend. Même forme que `OuvertureDeCombat`, et
 *  pour la même raison : un refus est un CAS DU JEU, pas une panne.
 *
 *  Les raisons que la base peut rendre : `DEJA_LU` (la relève relit),
 *  `COMBAT_EN_COURS`, `DEFI_EN_COURS`, `EQUIPE_VIDE`. Aucune ne mérite
 *  qu'on arrête le passage sur le sujet. */
export type OuvertureDeDefi = {
  readonly defiId: string | null;
  readonly ouvert: boolean;
  readonly raison: string | null;
  /** Le joueur défié, pour que le Maître du Jeu le prévienne. */
  readonly contre?: string | null;
};

/** Ce qu'une acceptation rend : le duel, et qui frappe en premier.
 *
 *  Raisons possibles : `DEJA_LU`, `AUCUN_DEFI` — personne n'a défié,
 *  ou quelqu'un a accepté avant —, `C_EST_LE_TIEN`, `COMBAT_EN_COURS`,
 *  `EQUIPE_VIDE`, `EQUIPE_VIDE_CHEZ_LUI`. */
export type OuvertureDeDuel = {
  readonly combatId: string | null;
  readonly ouvert: boolean;
  readonly raison: string | null;
  /** Celui qui a lancé le défi. C'est lui qui frappe en premier : il a
   *  attendu, l'autre vient d'écrire son acceptation. */
  readonly defieur: string | null;
  readonly adverse: string | null;
};

/** Les défis d'un sujet.
 *
 *  UN PORT À PART DE `Combats`, parce qu'un défi n'est pas un combat :
 *  il n'a pas encore d'adversaire, donc pas de second Pokémon, donc
 *  rien à jouer. Les mélanger aurait donné une interface dont la
 *  moitié des méthodes ne s'appliquent qu'à la moitié des états. */
export interface Defis {
  /** Lance un défi, ou rend celui qui est déjà là.
   *
   *  IL NE NOMME PERSONNE : c'est l'acceptation qui désigne
   *  l'adversaire (migration 0060). */
  lancer(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
    /** Le compte du dresseur défié. Absent : le premier qui accepte. */
    readonly contre?: number;
    /** 2 pour un 2v2. */
    readonly format?: 2;
  }): Promise<OuvertureDeDefi>;

  /** Accepte le défi ouvert du sujet et ouvre le duel.
   *
   *  LES DEUX GESTES SONT UN SEUL APPEL, et la base les fait dans une
   *  transaction : un défi accepté sans combat serait un état dont
   *  personne ne sait quoi faire. */
  accepter(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
  }): Promise<OuvertureDeDuel>;

  /** Retire un défi qu'on a lancé. Rend faux s'il était déjà clos :
   *  la première fin l'emporte. */
  retirer(defiId: string): Promise<boolean>;
}

// ── refuser, arrêter, et le 2v2 (0178) ──────────────────────────────

/** Ce que rendent les deux gestes : ce qui s'est passé, et le joueur que
 *  le Maître du Jeu doit prévenir. */
export type GesteDeDuel = {
  readonly fait: boolean;
  readonly quoi: "refuse" | "retire" | "propose" | "arrete" | null;
  readonly raison: string | null;
  readonly autre: string | null;
};

/** Un combat en 2v2, tel que la base le rend. */
export type DoubleEnCours = {
  readonly combatId: string;
  readonly sujetId: number;
  readonly tour: number;
  readonly joueurId: string;
  readonly adverseJoueurId: string;
  readonly aQui: string;
  readonly defieur: string;
  readonly adverse: string;
  readonly places: { readonly joueur: Places; readonly adverse: Places };
  /** Les engagés seulement, dans l'ordre de l'équipe. */
  readonly camps: { readonly joueur: readonly Engage[]; readonly adverse: readonly Engage[] };
  /** Toute l'équipe de celui qui joue : elle gagne de l'expérience. */
  readonly equipe: readonly { readonly pokemonId: string; readonly niveau: number }[];
  readonly sac: readonly ObjetEnMain[];
};

export interface Duels {
  /** Refuser le défi reçu, ou retirer le sien. */
  refuser(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
  }): Promise<GesteDeDuel>;
  /** Proposer la fin du combat, ou l'accepter. */
  arreter(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
  }): Promise<GesteDeDuel>;
  /** `null` quand ce combat est un 1v1. */
  double(combatId: string, joueurId: string | null): Promise<DoubleEnCours | null>;
  jouerLeDouble(t: {
    readonly combatId: string;
    readonly messageId: number;
    readonly numero: number;
    readonly joueurId: string;
    readonly recit: { readonly frappes: readonly []; readonly double: RecitDouble };
    readonly fin: "victoire" | "defaite" | null;
    readonly pv: readonly { readonly pokemonId: string; readonly pv: number }[];
    readonly places: { readonly joueur: Places; readonly adverse: Places };
  }): Promise<TourJoue>;
}

/** Ce que le message d'un tour de 2v2 dit : des phrases, et l'état des
 *  quatre places. Les noms y sont écrits : le message se poste plus
 *  tard, et un Pokémon peut avoir changé de surnom entre-temps. */
export type RecitDouble = {
  readonly phrases: readonly string[];
  readonly joueur: readonly (PlaceAffichee | null)[];
  readonly adverse: readonly (PlaceAffichee | null)[];
};

export type PlaceAffichee = {
  readonly especeId: number;
  readonly nom: string;
  readonly surnom: string | null;
  readonly pv: number;
  readonly pvMax: number;
};

/** Un lieu où l'on se bat entre dresseurs, sans rencontre sauvage. */
export type LieuDeJeu = {
  readonly forumId: number;
  readonly nom: string;
  readonly genre: "ville" | "monde" | "arene" | "colosseum" | "ligue";
};

export interface LieuxDeJeu {
  lieuxDeJeu(): Promise<readonly LieuDeJeu[]>;
}

/** La table d'efficacité des dix-huit types.
 *
 *  Elle vit dans `data/types.json`, dérivée des CSV de PokéAPI par
 *  `outils/types-efficacite.py`. Un port parce qu'un fichier du dépôt
 *  se lit par le réseau côté fonction Edge, comme les tables de faune —
 *  et parce qu'un test n'a pas à aller le chercher. */
export interface TableDesTypesEnJeu {
  efficacite(): Promise<Readonly<Record<string, Readonly<Record<string, number>>>>>;
}

// ── les cartes de rencontre ─────────────────────────────────────────

/** Une carte de rencontre qui attend d'être publiée.
 *
 *  MÊME MOTIF QUE LES BILANS, et la même leçon du 2 octobre : ouvrir le
 *  combat et poster sa carte ne sont pas atomiques, donc le combat est
 *  le point de non-retour et la publication se repasse.
 *
 *  LA DIFFÉRENCE EST QUE LE TEXTE N'EST PAS ICI. Un bilan garde le sien
 *  en colonne parce qu'appliquer la clôture consomme le registre : il ne
 *  pourrait plus se recomposer. La ligne `combat`, elle, porte encore
 *  tout ce que la carte dit — alors on transporte les CHIFFRES et on
 *  compose au moment de poster. Deux copies d'un même chiffre finissent
 *  par se contredire, et c'est le sujet qui annoncerait les anciens. */
export type RencontreEnAttente = {
  readonly combatId: string;
  readonly sujetId: number;
  /** Le message du joueur sous lequel la carte se pose. Il sert aussi de
   *  graine au code : un reposté après incident porte le même code, donc
   *  le marqueur de l'adaptateur reconnaît son propre message. */
  readonly messageId: number;
  readonly mentionne: string;
  readonly essais: number;
  /** Vrai quand cette carte a DÉJÀ été postée une fois et qu'on la
   *  redemande — le joueur a cliqué « chercher » alors que son combat
   *  tournait encore (migration 0055). La carte dit alors où il en est
   *  au lieu d'annoncer une apparition qui n'a pas lieu. */
  readonly rappel: boolean;
  /** `sauvage` ou `duel` (migration 0060).
   *
   *  LA CLÉ D'EN FACE S'APPELLE TOUJOURS `sauvage`, parce qu'elle veut
   *  dire « le combattant d'en face » depuis la 0047 et que toute la
   *  chaîne la lit ainsi. Ce champ-ci dit S'IL EST SAUVAGE — sans quoi
   *  la carte d'un duel annoncerait « un Ponyta sauvage apparaît » à
   *  propos du Pokémon d'un joueur.
   *
   *  FACULTATIF : une file remplie avant la 0060 ne le porte pas, et
   *  l'absence veut dire `sauvage` — ce qui était le seul genre. */
  readonly genre?: string | null;
  /** Le pseudo de l'adversaire, pour un duel. Nul pour une rencontre. */
  readonly adverse?: string | null;
  readonly sauvage: {
    /** Le numéro d'espèce, et il ne sert qu'à UNE chose : l'adresse du
     *  sprite. Un nom ne désigne pas un fichier, et la base ne sait pas
     *  où le dépôt est servi — c'est `sprite.ts` qui assemble les deux. */
    readonly especeId: number;
    readonly nom: string;
    readonly niveau: number;
    readonly types: readonly string[];
    readonly pv: number;
    /** `null` à l'apparition — le sauvage est entier, et « 30/30 PV »
     *  ferait croire qu'il a déjà pris des coups. Rempli sur un
     *  rappel, où il peut être entamé (migration 0055). */
    readonly pvMax: number | null;
    readonly attaque: number;
    readonly defense: number;
    /** Son sexe, tiré à la rencontre (0086). Absent sur les cartes
     *  mises en file avant cette migration. */
    readonly sexe?: "m" | "f" | "inconnu" | null;
    /** Son talent, par son identifiant. La relève en retrouve le nom
     *  dans `data/talents.json` avant d'écrire la carte. */
    readonly talentId?: number | null;
  };
  /** `null` quand l'équipe est vide — planche 99 §5.3. */
  readonly combattant: {
    readonly especeId: number;
    readonly nom: string;
    readonly surnom: string | null;
    readonly niveau: number;
    readonly types: readonly string[];
    readonly pv: number;
    readonly pvMax: number;
    readonly attaque: number;
    readonly defense: number;
  } | null;
};

/** Un tour qui attend son message.
 *
 *  MÊME MOTIF QUE LES CARTES, et le texte n'est pas stocké pour la même
 *  raison : la ligne `combat_tour` porte déjà tout ce que le message
 *  dit, le récit compris. */
export type TourEnAttente = {
  readonly tourId: string;
  readonly combatId: string;
  readonly sujetId: number;
  /** Le message du joueur qui a joué ce tour. Graine du code, donc un
   *  reposté porte le même marqueur. */
  readonly messageId: number;
  readonly numero: number;
  readonly demande: string;
  /** L'argument de la demande, tel que le tour l'a rangé : le nom de la
   *  capacité, celui de l'objet, les PV rendus.
   *
   *  ET DES BOOLÉENS, DEPUIS LE 23 NOVEMBRE. `parDefieur` dit de quel
   *  côté est celui qui a joué le tour, et c'est la seule trace :
   *  `combat_tour` n'a pas de colonne de joueur, et `a_qui` a déjà
   *  basculé quand le message du Maître du Jeu s'écrit.
   *
   *  LE TYPE ÉTAIT TROP ÉTROIT, pas le champ : le détail est du jsonb,
   *  et il porte depuis toujours ce que la demande a besoin de dire. Le
   *  compilateur a refusé la comparaison, et il avait raison de la
   *  refuser — c'est le type qui mentait. */
  readonly detail: Readonly<Record<string, string | number | boolean>> | null;
  /** `sauvage` ou `duel` (migration 0061). Son absence vaut `sauvage`. */
  readonly genre?: string | null;
  /** Les deux dresseurs d'un duel. `mentionne` reste celui qu'on
   *  interpelle — c'est l'auteur du message qui a déclenché le tour —
   *  mais le TEXTE a besoin des deux noms : « tu » ne désigne personne
   *  dans un message lu par deux joueurs. */
  readonly defieur?: string | null;
  readonly adverse?: string | null;
  readonly recit: {
    readonly frappes: readonly {
      readonly qui: "joueur" | "sauvage" | "adverse";
      readonly capacite: { readonly nom: string };
      readonly touche: boolean;
      readonly degats: {
        readonly points: number;
        readonly efficacite: number;
        readonly de: number;
      } | null;
    }[];
    /** LE SUIVANT QUI ENTRE APRÈS UN K.O. (0159), dans un duel à
     *  plusieurs Pokémon. `cote` dit de quel côté est tombé celui qu'il
     *  remplace : `joueur` pour le défieur, `adverse` pour l'autre.
     *  Absent quand personne n'entre — et alors une fin est une fin. */
    readonly entree?: {
      readonly cote: "joueur" | "adverse";
      readonly nom: string;
      readonly surnom: string | null;
      readonly pv: number;
      readonly pvMax: number;
    } | null;
    /** Les pokédollars d'un Pokémon battu ou capturé à ce tour. Absent
     *  sinon, et absent des tours d'avant le 26 décembre 2026. */
    readonly prime?: number | null;
    /** Un tour de 2v2 (0178). Quand il est là, c'est lui qui se lit. */
    readonly double?: RecitDouble;
  };
  readonly fin: string | null;
  readonly essais: number;
  readonly mentionne: string;
  readonly sauvage: {
    readonly especeId: number;
    readonly nom: string;
    /** Le surnom du Pokémon d'en face, pour un duel : son dresseur
     *  l'a nommé, et le récit doit l'appeler par son nom. */
    readonly surnom?: string | null;
    readonly pv: number;
    readonly pvMax: number;
  };
  readonly combattant: {
    readonly especeId: number;
    readonly nom: string;
    readonly surnom: string | null;
    readonly pv: number;
    readonly pvMax: number;
  } | null;
};

export interface ToursEnAttente {
  aPoster(combien: number): Promise<readonly TourEnAttente[]>;
  poste(tourId: string, messageId: number): Promise<void>;
  echoue(tourId: string, erreur: string): Promise<number>;
}

export interface CartesDeRencontreEnAttente {
  aPoster(combien: number): Promise<readonly RencontreEnAttente[]>;
  postee(combatId: string, messageId: number): Promise<void>;
  echouee(combatId: string, erreur: string): Promise<number>;
}

// ── la fouille ──────────────────────────────────────────────────────

/** Ce qu'une fouille a donné, tel que la base le rend (0095).
 *
 *  ── POURQUOI UNE FILE DE PLUS, ET PAS LE REGISTRE ───────────────────
 *
 *  Parce qu'une BREDOUILLE n'a pas de ligne de registre : il n'y a rien
 *  à créditer à la clôture. Et c'est elle, justement, qu'il faut
 *  pouvoir dire — « la fouille ne fonctionne pas », 3 décembre, sur une
 *  fouille qui avait parfaitement fonctionné et n'avait rien dit. */
export type FouilleEnAttente = {
  /** Le message du joueur sous lequel la réponse se pose, et la graine
   *  du code : un reposté après incident porte le même. */
  readonly messageId: number;
  readonly sujetId: number;
  readonly mentionne: string;
  readonly essais: number;
  /** Le nom de la zone, pour la phrase. */
  readonly zone: string;
  /** La région, quand c'est une brèche qu'on a fouillée (0194). */
  readonly region?: RegionDeBreche | null;
  readonly issue: "bredouille" | "pokedollars" | "objet" | "morceau" | "fossile" | "oeuf";
  /** Pour `pokedollars`, et pour elle seule. */
  readonly montant?: number | null;
  /** Le nom de l'objet trouvé, pour les trois issues qui en donnent un. */
  readonly objet?: string | null;
  /** Son numéro, pour sa vignette.
   *
   *  LE NOM NE SUFFIT PAS À TROUVER L'IMAGE. Les images d'objets
   *  vivent chez PokeAPI, indexées par slug, et la carte des vignettes
   *  fait la correspondance depuis l'IDENTIFIANT — pas depuis le nom
   *  français, qui n'est pas une clef. La base le rendait déjà
   *  (`fouilles_a_poster`, 0095) et l'adaptateur le lisait ; seul ce
   *  type ne le déclarait pas, donc personne ne pouvait s'en servir. */
  readonly objetId?: number | null;
  /** L'espèce qu'un fossile entier ressuscite, quand la base la
   *  connaît. Sans elle, le message n'a pas cette phrase — il n'en a
   *  pas une fausse. */
  readonly espece?: string | null;
};

export interface FouillesEnAttente {
  aPoster(combien: number): Promise<readonly FouilleEnAttente[]>;
  postee(messageId: number, posteMessageId: number): Promise<void>;
  echouee(messageId: number, erreur: string): Promise<number>;
}

/** Ce que la relève inscrit quand elle résout une fouille.
 *
 *  LA BREDOUILLE EN FAIT PARTIE : c'est une ligne comme les autres, et
 *  c'est la seule façon de la dire au joueur. */
export type FouilleResolue = {
  readonly messageId: number;
  readonly sujetId: number;
  readonly joueurId: string;
  readonly zoneId: number;
  readonly issue: FouilleEnAttente["issue"];
  readonly montant?: number | null;
  readonly objetId?: number | null;
};

export interface FouillesDuJeu {
  inscrire(f: FouilleResolue): Promise<void>;
}

// ── le refus ────────────────────────────────────────────────────────

/** Une action refusée, telle qu'elle attend d'être dite (0099).
 *
 *  ── POURQUOI LA PHRASE EST DÉJÀ ÉCRITE ──────────────────────────────
 *
 *  Les trois autres files gardent des FAITS et composent la phrase au
 *  moment de poster. Ici l'application écrit la phrase au moment du
 *  refus, et la base la garde telle quelle : un refus n'est pas un
 *  fait du jeu — rien ne le relit, rien ne recalcule dessus — et il y
 *  en a vingt-cinq, avec des morceaux variables partout. Les décrire
 *  en colonnes voudrait dire une colonne par forme. */
export type RefusEnAttente = {
  /** Le message du joueur sous lequel la réponse se pose, et la graine
   *  du code : un reposté après incident porte le même. */
  readonly messageId: number;
  readonly sujetId: number;
  readonly mentionne: string;
  readonly essais: number;
  /** Le verbe demandé, pour le titre de l'encadré. */
  readonly motif: string;
  /** Ce que le joueur lira, mot pour mot. */
  readonly phrase: string;
};

export interface RefusEnAttenteFile {
  aPoster(combien: number): Promise<readonly RefusEnAttente[]>;
  postee(messageId: number, posteMessageId: number): Promise<void>;
  echouee(messageId: number, erreur: string): Promise<number>;
}

/** Ce que la relève inscrit quand elle refuse une action. */
export type RefusALire = {
  readonly messageId: number;
  readonly sujetId: number;
  readonly joueurId: string;
  readonly motif: string;
  readonly phrase: string;
};

export interface RefusDuJeu {
  inscrire(r: RefusALire): Promise<void>;
}

/** Les messages refusés parce que trop courts, que leur auteur a pu
 *  corriger depuis (0211). */
export interface RefusARelire {
  aRelire(): Promise<readonly { readonly messageId: number; readonly sujetId: number }[]>;
  /** Repris : on ne le relit plus. */
  relu(messageId: number): Promise<void>;
}

// ── la boutique ─────────────────────────────────────────────────────

/** Un panier posé par un joueur, tel qu'on le lit dans son message.
 *
 *  `panier` est le type du domaine, moins le cas « aucun » : un message
 *  sans bloc n'est pas une commande et n'apparaît jamais ici. Un bloc
 *  ILLISIBLE, lui, apparaît — c'est une commande qu'il faut refuser avec
 *  un motif, pas un message à ignorer (voir l'en-tête de `panier.ts`). */
export type CommandeLue = {
  readonly sujetId: number;
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  /** `aucun` EST POSSIBLE DEPUIS LE 8 DÉCEMBRE : un message peut ne
   *  porter qu'une vente. Le lecteur ne rend que les messages qui
   *  demandent au moins une des deux choses — mais une fois sur deux,
   *  ce n'est pas celle-ci. */
  readonly panier: LecturePanier;
  /** Ce que le message met en vente. Absent sur un message qui n'a
   *  qu'un panier, c'est-à-dire la plupart. */
  readonly vente?: LectureDeVente;
};

export interface LecteurDeCommandes {
  commandesDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly CommandeLue[]>;
}

/** Ce que la base répond quand on lui soumet un panier.
 *
 *  UN REFUS EST UNE VALEUR, PAS UNE EXCEPTION. C'est la forme de
 *  `boutique_servir` (migration 0011) et elle n'est pas gratuite : un
 *  `raise` annule la transaction, donc le `etat='refusee'` avec lui, et
 *  un refus qui s'efface est un refus que la relève repasse à chaque
 *  passage pour l'éternité. Seul l'impossible lève.
 *
 *  `deja` dit que ce message avait déjà été traité. La relève ne tient
 *  aucun état pour le savoir : `commande.message_id` est unique, et un
 *  identifiant de message ne recule jamais. */
export type VerdictDeCommande =
  | {
    readonly etat: "servie";
    readonly commandeId: string;
    readonly total: number;
    readonly solde: number;
    readonly deja: boolean;
    readonly lignes: readonly LigneFacturee[];
  }
  | {
    readonly etat: "refusee";
    readonly commandeId: string;
    readonly motif: string;
    /** Écrit pour être recopié tel quel dans la réponse au joueur. */
    readonly detail: string;
    readonly total: number;
    readonly solde: number;
    readonly deja: boolean;
  };

/** Une ligne telle que la BASE l'a chiffrée. Le prix vient de la table
 *  `objet`, jamais du bloc : c'est toute la raison d'être de la planche
 *  30 — « la vérité est côté serveur ». */
export type LigneFacturee = {
  readonly objetId: number;
  readonly nom: string;
  readonly quantite: number;
  readonly prix: number;
  readonly sousTotal: number;
};

/** `CompteNonLie` vit dans `servir-une-commande.ts` : ce fichier ne
 *  porte que des interfaces et des types, et une classe y serait du code
 *  exécutable dans un fichier qui promet de n'en avoir aucun. */

export interface Boutique {
  /** Soumet un panier. Idempotent par `messageId`. */
  servir(demande: {
    readonly messageId: number;
    readonly forumUserId: number;
    readonly lignes: readonly LignePanier[];
    readonly code: string;
  }): Promise<VerdictDeCommande>;

  /** Soumet une vente. Idempotente par `messageId` elle aussi, et dans
   *  sa PROPRE table : `commande.message_id` est unique, et un message
   *  peut porter les deux depuis le 8 décembre.
   *
   *  LE MÊME VERDICT, aux mots près : « reprise » au lieu de
   *  « servie ». Les deux se rédigent par le même chemin, et un second
   *  type n'aurait apporté qu'un second chemin à tenir. */
  reprendre(demande: {
    readonly messageId: number;
    readonly forumUserId: number;
    readonly lignes: readonly LignePanier[];
    readonly code: string;
  }): Promise<VerdictDeVente>;
}

/** Ce que la base répond quand on lui soumet une vente. Même forme que
 *  `VerdictDeCommande` : `boutique_reprendre` est écrite comme
 *  `boutique_servir`, exprès. */
export type VerdictDeVente =
  | {
    readonly etat: "reprise";
    readonly reventeId: string;
    readonly total: number;
    readonly solde: number;
    readonly deja: boolean;
    readonly lignes: readonly LigneFacturee[];
  }
  | {
    readonly etat: "refusee";
    readonly reventeId: string;
    readonly motif: string;
    readonly detail: string;
    readonly total: number;
    readonly solde: number;
    readonly deja: boolean;
  };

// ── les fossiles ────────────────────────────────────────────────────

/** Une demande de résurrection qui attend sa réponse.
 *
 *  `sujetId` VIENT DE LA LIGNE, pas d'une configuration : la réponse
 *  part là où la demande a été faite. C'est ce qui permet à cette tâche
 *  de n'avoir aucun réglage — pas de `data/laboratoires.json`, pas de
 *  curseur partagé, et un second laboratoire ne demande aucun code.
 *
 *  `messageId` est celui du message où le joueur a demandé. C'est la clé
 *  d'unicité de la table : un identifiant de message ne recule jamais,
 *  donc deux passages ne peuvent pas créer deux analyses pour la même
 *  demande.
 *
 *  `code` est déjà en base — il a été posé par la demande. On ne le
 *  redérive pas ici : un code recalculé à l'annonce ne serait plus celui
 *  qu'un repassage retrouverait, et le marqueur de l'adaptateur de
 *  publication ne reconnaîtrait pas son propre message. */
export type AnalyseAAnnoncer = {
  readonly analyseId: string;
  readonly sujetId: number;
  readonly messageId: number;
  /** La place de la demande dans le marqueur du panier, à partir de 1
   *  (`0116`).
   *
   *  C'EST L'ORDRE DES BLOCS DU MESSAGE. Un panier de cinq fossiles
   *  reçoit une seule réponse, et le joueur la relit à côté de sa
   *  demande : deux listes dans deux ordres l'obligeraient à les
   *  apparier à la main. */
  readonly rang: number;
  readonly pseudo: string;
  /** Le nom de l'objet. Un message nomme les choses ; personne ne
   *  reconnaît son fossile dans un identifiant de catalogue. */
  readonly fossile: string;
  /** L'espèce que `rendre_fossile` CHOISIRA pour ce fossile, rendue
   *  par la file depuis la `0105`.
   *
   *  ELLE EST LÀ POUR QU'ON PUISSE TIRER LE SEXE AVANT D'APPELER : le
   *  sexe se tire sur le taux de genre de l'espèce, et jusqu'ici
   *  l'appelant ne la connaissait qu'APRÈS la création du pokémon.
   *  La file peut la donner parce que le choix est déterministe
   *  depuis la `0016` — même table, même tri, même limite.
   *
   *  `null` quand aucune espèce n'est rattachée : c'est le cas
   *  `FOSSILE_SANS_ESPECE`, et il n'y a alors rien à tirer. */
  readonly especeId: number | null;
  readonly code: string;
  readonly essais: number;
};

/** Ce que `rendre_fossile` (migrations `0016` puis `0017`) répond.
 *
 *  TROIS ÉTATS, ET LE TROISIÈME N'EST PAS UN REFUS. C'est la
 *  distinction que `0013` a introduite et qu'il ne faut pas perdre :
 *
 *  · `rendue` — le pokémon est né, le fossile est consommé ;
 *  · `refusee` — le joueur n'a plus le fossile. **Sa faute, écrite en
 *    base, définitive** : l'analyse ne repassera pas ;
 *  · `impossible` — aucune espèce n'est rattachée à ce fossile. **Notre
 *    donnée qui manque**, pas la sienne. L'analyse reste en attente et
 *    rien n'est consommé : elle repartira toute seule le jour où la
 *    ligne existera.
 *
 *  Confondre les deux derniers coûterait un pokémon à un joueur qui
 *  n'a rien fait de mal. */
export type VerdictDeFossile =
  | {
    readonly etat: "rendue";
    readonly analyseId: string;
    readonly especeId: number;
    readonly espece: string;
    /** Ce que le message doit dire, et qu'il ne peut pas deviner.
     *
     *  LE NIVEAU VIENT D'ICI ET PLUS D'UNE CONSTANTE. Le 4 décembre,
     *  `resurrection.ts` portait encore `NIVEAU_A_LA_NAISSANCE = 15`
     *  quand la `0103` posait le pokémon au niveau 5 : le message
     *  annonçait un niveau que la base ne donnait pas. Une valeur qui
     *  vit à deux endroits finit par y valoir deux choses. */
    readonly niveau: number;
    readonly sexe: "m" | "f" | "inconnu";
    readonly chromatique: boolean;
    /** `equipe` s'il restait une place, `boite` sinon (`0103`). */
    readonly ou: "equipe" | "boite";
    /** Le numéro de la boîte quand `ou` vaut `boite` — la `0124`.
     *
     *  FACULTATIF PARCE QUE LES VERDICTS D'AVANT NE L'ONT PAS : ils
     *  sont relus tels quels quand une annonce est rejouée, et la
     *  carte doit alors se taire sur le numéro plutôt que d'en
     *  inventer un. */
    readonly boite?: number;
    /** Vrai si la base avait déjà rendu ce verdict et vient de le
     *  rejouer : on ne fait que reposter l'annonce. Compté à part,
     *  sinon une coupure réseau gonflerait le compte des réanimations
     *  dans le journal. */
    readonly deja: boolean;
  }
  | {
    readonly etat: "refusee";
    readonly analyseId: string;
    readonly motif: string;
    /** Écrit pour être recopié tel quel dans la réponse au joueur. */
    readonly detail: string;
    readonly deja: boolean;
  }
  | {
    readonly etat: "impossible";
    readonly analyseId: string;
    readonly motif: string;
    readonly detail: string;
  };

// ── le comptoir du laboratoire ──────────────────────────────────────

/** Un panier de fossiles, tel qu'un joueur l'a posté.
 *
 *  LE HTML S'ARRÊTE DANS L'ADAPTATEUR, comme pour les réclamations de
 *  carnet : la couche application ne reçoit que le marqueur, et c'est
 *  le domaine qui en lit la grammaire. */
export type DemandeDeFossileLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  /** Le `[[WM-FOSSILE:…]]` du message, tel quel. */
  readonly marqueur: string;
};

export interface LecteurDeDemandesDeFossile {
  /** Les paniers posés dans un sujet après un identifiant donné, dans
   *  l'ordre où ils ont été postés. */
  demandesDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly DemandeDeFossileLue[]>;
}

// ── le comptoir de la pension ───────────────────────────────────────

/** Un dépôt en pension, tel qu'un joueur l'a posté.
 *
 *  LE HTML S'ARRÊTE DANS L'ADAPTATEUR, comme pour les paniers de
 *  fossiles : la couche application ne reçoit que le marqueur, et c'est
 *  le domaine qui en lit la grammaire. */
export type DepotEnPensionLu = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  /** Le `[[WM-PENSION:…]]` du message, tel quel. */
  readonly marqueur: string;
};

/** Une demande d'éclosion lue dans un sujet. */
export type DemandeDEclosionLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  /** Le `[[WM-OEUF:…]]` du message, tel quel. */
  readonly marqueur: string;
};

export interface LecteurDeDemandesDEclosion {
  /** Les demandes d'éclosion posées dans un sujet après un identifiant
   *  donné, dans l'ordre. Même forme que les dépôts : la relève les lit
   *  au même endroit et dans la même passe. */
  demandesDEclosionDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly DemandeDEclosionLue[]>;
}

/** Un œuf tel que la base le rend. */
export type OeufEnAttente = {
  readonly id: string;
  /** La zone où il a été trouvé, pour un œuf sauvage. `null` pour un
   *  œuf d'élevage ou de mystère, dont l'espèce vient d'ailleurs. */
  readonly zoneId: number | null;
  readonly origine: "sauvage" | "elevage" | "mystere";
  /** La région d'un œuf trouvé dans une brèche (0194) : c'est elle qui
   *  décide de ce qui en sort, pas la zone. */
  readonly region?: RegionDeBreche | null;
  /** L'espèce de la mère, pour un œuf d'élevage : « il sera identique à
   *  sa mère ». */
  readonly mereEspeceId: number | null;
};

export interface Oeufs {
  /** L'œuf que ce joueur possède sous cet identifiant, ou `null`.
   *
   *  ── CIBLÉE, PAS UNE LISTE ───────────────────────────────────────
   *
   *  La relève n'a besoin que d'un œuf : celui que le message désigne.
   *  Et elle a besoin de savoir qu'il est bien à lui — un identifiant
   *  recopié depuis le message d'un autre ferait éclore l'œuf du
   *  voisin.
   *
   *  LES DEUX QUESTIONS SE POSENT ENSEMBLE, dans la même requête : une
   *  lecture puis une comparaison dans le code laisserait un interstice
   *  entre les deux, et surtout deux endroits à tenir d'accord. */
  oeufDuJoueur(oeufId: string, joueurId: string): Promise<OeufEnAttente | null>;

  /** « Fais éclore celui-là. »
   *
   *  L'ESPÈCE EST DÉCIDÉE DEHORS : le domaine la tire dans la table de
   *  la zone et remonte la lignée. La base enregistre, elle ne choisit
   *  pas — c'est la même répartition que pour la rencontre.
   *
   *  LES SEPT JOURS SONT VÉRIFIÉS PAR LA BASE, pas ici : deux relèves
   *  qui se chevauchent feraient passer deux éclosions dans la même
   *  semaine si le contrôle vivait dans le code. */
  faireEclore(d: {
    readonly oeufId: string;
    readonly joueurId: string;
    readonly especeId: number;
    readonly sexe: string;
    readonly chromatique: boolean;
    readonly nature: string;
    readonly talentId: number;
    readonly messageId: number;
    /** Le sujet où l'éclosion a été demandée — t1028 —, et surtout pas
     *  celui de la zone : c'est là que la réponse doit s'afficher. */
    readonly sujetId: number;
  }): Promise<EclosionFaite>;
}

/** Ce que la base répond à une demande d'éclosion. */
export type EclosionFaite =
  | {
    readonly quoi: "eclos";
    /** Où il est allé : l'équipe s'il restait une place, la boîte
     *  sinon. « il va soit dans la boîte, soit dans l'équipe à la
     *  réception, en fonction de la place qu'il reste. » */
    readonly ou: "equipe" | "boite";
    readonly place: number;
    readonly pokemonId: string;
  }
  | { readonly quoi: "refus"; readonly code: string; readonly joursRestants: number };

export interface LecteurDeDepotsEnPension {
  /** Les dépôts posés dans un sujet après un identifiant donné, dans
   *  l'ordre où ils ont été postés. */
  depotsDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly DepotEnPensionLu[]>;
}

// ── le marché des dresseurs (0140) ─────────────────────────────────

/** Un geste du marché, lu dans un message. */
export type GesteLu = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  /** Sa place dans le message, à partir de 1. */
  readonly rang: number;
  /** `illisible` : un marqueur est là, abîmé. Le joueur attend quand
   *  même une réponse. */
  readonly geste: Geste | "illisible";
};

export interface LecteurDuMarche {
  gestesDuMarche(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly GesteLu[]>;
}

/** Un Pokémon tel que la base le rend aux messages du marché. */
export type CarteDuMarche = {
  readonly especeId: number;
  readonly espece: string;
  readonly surnom: string | null;
  readonly niveau: number;
};

/** Où un Pokémon est arrivé. */
export type PlaceDArrivee = { readonly equipe: boolean; readonly boite: number };

export type VerdictDuMarche =
  /** Une annonce, une proposition, un refus, un retrait : ça se voit sur
   *  la page, et le Maître du Jeu n'a rien à en dire. */
  | { readonly etat: "annoncee" | "proposee" | "refusee" | "retiree" }
  | {
    readonly etat: "vendu" | "donne";
    readonly carte: CarteDuMarche;
    readonly prix: number;
    readonly boite: number;
    readonly de: string;
    readonly a: string;
  }
  | {
    readonly etat: "echange";
    readonly de: string;
    readonly a: string;
    /** Celui de l'annonce : il va chez `a`. */
    readonly carte: CarteDuMarche;
    readonly ou: PlaceDArrivee;
    /** Celui qu'on a proposé : il va chez `de`. */
    readonly carteRecue: CarteDuMarche;
    readonly ouRecue: PlaceDArrivee;
  }
  | {
    readonly etat: "refus";
    readonly motif: string;
    readonly carte: CarteDuMarche | null;
    readonly prix: number | null;
    readonly solde: number | null;
  };

/** `marche_traiter`. Rejouable : un geste déjà vu rend son verdict. */
export interface Marche {
  traiter(p: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly rang: number;
    readonly forumUserId: number;
    readonly geste: Geste;
  }): Promise<VerdictDuMarche>;
}

// ── l'échange miracle (t93) ─────────────────────────────────────────

/** Une demande d'échange miracle, rattachée à son message.
 *  `illisible` : un marqueur est là, abîmé. Le joueur attend quand même
 *  une réponse. */
export type DemandeDeMiracleLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly demande: DemandeDeMiracle | "illisible";
};

export interface LecteurDuMiracle {
  demandesDeMiracle(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly DemandeDeMiracleLue[]>;
}

/** Le Pokémon reçu, tel que la base le rend. */
export type CarteRecueAuMiracle = CarteDuMarche & { readonly chromatique: boolean };

export type VerdictDuMiracle =
  | {
    readonly etat: "echange";
    /** Celui qui est parti. */
    readonly donne: CarteDuMarche;
    readonly recu: CarteRecueAuMiracle;
    /** La place de celui qui est parti, que le nouveau prend. */
    readonly ou: PlaceDArrivee;
    /** Le jour où le suivant s'ouvre, en ISO. */
    readonly prochain: string;
  }
  | {
    readonly etat: "refus";
    readonly motif: string;
    readonly carte: CarteDuMarche | null;
    /** Pour `TROP_TOT` : le jour où revenir, en ISO. */
    readonly prochain: string | null;
  };

/** `miracle_echanger`. Rejouable : une demande déjà vue rend son verdict.
 *
 *  UN TIRAGE PAR PALIER : c'est la base qui sait le palier du joueur, et
 *  elle choisit. */
export interface Miracle {
  echanger(p: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly forumUserId: number;
    readonly pokemonId: string;
    readonly tirages: Readonly<Record<Palier, PokemonDuMiracle>>;
  }): Promise<VerdictDuMiracle>;
}

/** Jusqu'où la relève a lu un SUJET.
 *
 *  `releve` suit les forums ; celui-ci suit un sujet précis, et les deux
 *  ne se mélangent pas — réutiliser un numéro de forum comme numéro de
 *  sujet est exactement la faute que la 0010 a coûtée. */
export interface CurseurDeSujet {
  ou(sujetId: number): Promise<number>;
  avance(sujetId: number, dernierMessageId: number): Promise<void>;
}

/** La mise en file d'une analyse. Idempotente sur `(messageId, rang)` :
 *  relire un message rend la demande qui existe au lieu d'en créer une
 *  seconde. */
export interface DemandesDeFossile {
  demander(d: {
    readonly objetId: number;
    readonly objetId2: number | null;
    readonly messageId: number;
    readonly sujetId: number;
    /** LE COMPTE DU FORUM DE CELUI QUI DEMANDE, et c'est par là que la
     *  base retrouve le joueur : `demander_une_analyse` fait
     *  `select id from joueur where forum_user_id = …` et lève
     *  `COMPTE_NON_LIE` sinon.
     *
     *  OUBLIÉ LE 11 DÉCEMBRE, et personne ne pouvait le voir : les
     *  essais du comptoir passent par une doublure, qui accepte
     *  n'importe quelle forme. En production, CHAQUE demande aurait levé
     *  `COMPTE_NON_LIE null` — rien mis en file, jamais, et un curseur
     *  qui ne bouge plus. Le laboratoire serait resté muet exactement
     *  comme avant, après qu'on l'ait « réparé ».
     *
     *  C'est le contrat contre une vraie base qui l'a dit, au premier
     *  lancement. */
    readonly forumUserId: number;
    readonly code: string;
    readonly rang: number;
  }): Promise<void>;
}

export interface Fossiles {
  /** Les analyses qui attendent une réponse, **les plus anciennes
   *  d'abord**. Celles qui ne sont pas encore tranchées comme celles
   *  dont le message n'est pas parti : c'est la même question, et le
   *  cas d'usage n'a donc qu'un chemin.
   *
   *  LA LIMITE SE COMPTE EN DEMANDES, PAS EN ANALYSES (`0116`). Elle
   *  comptait les lignes, et depuis qu'un message en porte plusieurs
   *  elle coupait au milieu d'une demande : trois pokémons annoncés sur
   *  cinq, et les deux autres dans un second message au passage
   *  suivant — ce que « un message qui les annonce tous ensemble »
   *  interdit. Un passage rend donc des demandes ENTIÈRES, et toutes
   *  les analyses d'un même `messageId` arrivent ensemble, dans l'ordre
   *  de leur `rang`.
   *
   *  La limite borne quand même le passage : une file qui a grossi se
   *  résorbe sur plusieurs passages plutôt que de faire expirer
   *  celui-ci. */
  aAnnoncer(limite: number): Promise<readonly AnalyseAAnnoncer[]>;
  /** Tranche l'analyse, ou rejoue le verdict déjà rendu. **Idempotente
   *  depuis `0017`** : le verdict est gardé dans la ligne, et un second
   *  appel le rend à l'identique sans rien consommer. C'est ce qui rend
   *  l'annonce repassable. */
  rendre(analyseId: string, reveil?: Reveil): Promise<VerdictDeFossile>;
  /** Le joueur est prévenu : l'analyse quitte la file. */
  annoncee(analyseId: string, messageId: number): Promise<void>;
  /** L'annonce n'est pas partie. Rend le nombre d'essais, pour qu'une
   *  file bloquée finisse par se voir. */
  echouee(analyseId: string, erreur: string): Promise<number>;
}

// ── le pokédex ──────────────────────────────────────────────────────

/** Remettre le pokédex d'accord avec le registre des sujets clôturés.
 *
 *  CE N'EST PAS LUI QUI LE REMPLIT. `appliquer_cloture` écrit le pokédex
 *  dans la transaction de la clôture, donc en régime normal il n'y a
 *  **rien à corriger** et le compte rendu est zéro.
 *
 *  Un nombre non nul est donc un SIGNAL, pas un travail accompli : une
 *  clôture d'avant ce comportement, une ligne de registre reprise à la
 *  main, ou un bogue. */
export interface Pokedex {
  /** Rend le nombre de lignes réellement corrigées. Zéro est la réponse
   *  attendue. */
  ranger(): Promise<number>;
}

export interface Catalogue {
  /** Le nom lisible d'un objet, pour écrire un refus qu'un joueur
   *  comprend sans aller chercher un identifiant. */
  nomObjet(objetId: number): Promise<string>;
  nomEspece(especeId: number): Promise<string>;
}

// ── le palier, et le ménage ─────────────────────────────────────────

/** Ce qu'un recalcul de palier a changé pour une joueuse.
 *
 *  LE PSEUDO EST LÀ EXPRÈS. La table `joueur` n'est lisible que par son
 *  propriétaire, et la relève est le seul endroit d'où on peut
 *  rapprocher un identifiant d'un nom. Une ligne de journal « palier :
 *  2 » ne sert à personne ; « Alix passe au palier 2 » se lit — et c'est
 *  cette liste qui permet de mettre les rangs du forum à jour sans
 *  chercher qui a bougé. */
export type ChangementDePalier = {
  readonly joueurId: string;
  readonly pseudo: string;
  readonly avant: number;
  readonly apres: number;
};

/** Un sujet de RP où il y a du neuf à compter. */
export type RpACompter = {
  readonly sujetId: number;
  /** Le dernier message déjà compté, zéro si aucun. */
  readonly depuis: number;
  /** Le dernier message que le tableau des RP connaît. */
  readonly dernier: number;
};

/** Les réponses de RP qui comptent pour les paliers (0185). */
export interface ReponsesDeRp {
  aCompter(auPlus: number): Promise<readonly RpACompter[]>;
  /** Rend combien étaient nouvelles. */
  noter(
    sujetId: number,
    messages: readonly {
      readonly id: number;
      readonly auteurId: number;
      readonly mots: number;
    }[],
  ): Promise<number>;
}

/** Le palier d'un joueur, recalculé depuis ses objectifs (0185).
 *
 *  ── CE QUE CE PORT NE FAIT PAS ──────────────────────────────────────
 *
 *  Il ne touche PAS au rang affiché sur Forumactif. Un rang se change
 *  dans le panneau d'administration, dont les adresses portent un jeton
 *  de session : la relève n'y a pas accès.
 *
 *  Ce qui compte est quand même ici : **le palier de la base est ce qui
 *  ouvre les zones**. `data/zones.json` donne un palier minimum par
 *  zone, et c'est `joueur.palier` qui est comparé. Un dixième objectif
 *  atteint sans recalcul laisse la joueuse enfermée hors des zones de
 *  palier 2, et rien ne le dirait. */
export interface Paliers {
  /** Recalcule et écrit, et rend ce qui a changé. La liste vide est la
   *  réponse ordinaire. */
  appliquer(): Promise<readonly ChangementDePalier[]>;
}

/** Une médaille tombée pendant un balayage. */
export type MedailleDecernee = {
  readonly joueurId: string;
  readonly medaille: string;
};

/** Les médailles, côté relève.
 *
 *  ── LA PANNE QUI NE FAIT PAS DE BRUIT ───────────────────────────────
 *
 *  Une médaille dont la mesure n'est calculée nulle part ne tombera
 *  jamais, et RIEN ne le dira : le balayage passe, ne trouve pas la
 *  clef, continue. D'où `sansCompteur`, qui est la seule façon de
 *  l'apprendre autrement qu'en lisant une plainte de joueur trois mois
 *  plus tard. */
export interface Medailles {
  /** Compte, décerne, et rend ce qui est tombé. La liste vide est la
   *  réponse ordinaire — une médaille ne tombe pas toutes les cinq
   *  minutes. */
  balayer(): Promise<readonly MedailleDecernee[]>;
  /** Les mesures que le catalogue réclame et que la base ne sait pas
   *  calculer. Vide est la réponse attendue. */
  sansCompteur(): Promise<readonly string[]>;
}

/** Ce qu'un passage de ménage a effacé. */
export type MenageFait = {
  /** Le nombre de SUJETS oubliés — le chiffre qui se lit. */
  readonly sujets: number;
  /** Le nombre de lignes de registre effacées. */
  readonly lignes: number;
  /** La fenêtre appliquée, en jours, telle que la base l'a comprise. */
  readonly jours: number;
};

/** Le ménage du registre : les sujets abandonnés s'oublient.
 *
 *  Un sujet CLÔTURÉ n'est jamais touché — son registre est la pièce
 *  justificative de ce qui a été versé. */
export interface Menage {
  oublierLesAbandons(jours?: number): Promise<MenageFait>;
}

/* ── Les RP — tâche 9 ─────────────────────────────────────────────── */

/** Un personnage dont la relève doit lister les sujets. */
export type JoueurARelever = {
  readonly joueurId: string;
  readonly forumUserId: number;
  readonly pseudo: string;
};

/** Qui a écrit dans un sujet, tel qu'on a pu l'apprendre. */
export type ParticipantVu = {
  readonly id: number;
  readonly pseudo: string;
};

/** Un sujet d'un joueur, prêt à être rangé. */
export type SujetDUnJoueur = {
  readonly sujetId: number;
  readonly titre: string;
  readonly forumId: number;
  readonly forumNom: string;
  /** `null` quand la page de recherche n'a pas donné le nombre. La
   *  relève laisse alors en base ce qui y était : un zéro inventé
   *  écraserait un compte juste (0059). */
  readonly reponses: number | null;
  /** ISO, ou `null` quand la page n'a pas donné de date lisible. */
  readonly dernierLe: string | null;
  readonly dernierAuteur: string;
  readonly dernierMessage: number | null;
  readonly participants: readonly ParticipantVu[];
  /** Qui a ouvert le sujet, `null` quand la page ne le nomme pas. C'est
   *  ce qui distingue sa propre présentation de celle qu'on accueille. */
  readonly ouvertPar?: number | null;
};

/** Lire les sujets où un membre a écrit.
 *
 *  PORT SÉPARÉ DE `LecteurDeForum` : celui-ci lit des MESSAGES dans un
 *  sujet connu, celui-là cherche des SUJETS par auteur. Un outil qui
 *  rejoue un tirage n'a aucune raison de savoir chercher. */
export interface LecteurDesSujetsDUnMembre {
  sujetsEcritsPar(pseudo: string): Promise<readonly SujetDUnJoueur[]>;
}

/** Ce que la relève écrit dans la table des RP. */
export interface RegistreDesRp {
  joueursARelever(): Promise<readonly JoueurARelever[]>;
  /** Remplace les RP d'un joueur. Rend ce que la base dit avoir fait. */
  relever(
    joueurId: string,
    sujets: readonly SujetDUnJoueur[],
  ): Promise<{ readonly ecrits: number; readonly effaces: number }>;
}

/** Qui s'appelle comment sur le forum, AUJOURD'HUI.
 *
 *  ── POURQUOI CE PORT EXISTE ───────────────────────────────────────
 *
 *  « J'ai découvert "personne n'a écrit" alors qu'Arceus a posté après
 *  moi », 13 novembre. Le carnet disait vrai sur une donnée fausse :
 *  `joueur.pseudo` est écrit UNE FOIS à la liaison et n'était plus
 *  jamais relu. Après un changement de pseudo, la recherche du forum
 *  ne trouve plus personne, `dernier_auteur` reste vide, et le tableau
 *  des RP annonce que le sujet n'a pas bougé.
 *
 *  PORT SÉPARÉ DE `LecteurDesSujetsDUnMembre` : celui-là cherche des
 *  sujets par auteur, celui-ci lit un annuaire. Ce sont deux pages du
 *  forum, deux formats, et deux raisons de tomber en panne — un outil
 *  qui veut l'un n'a aucune raison de savoir faire l'autre.
 *
 *  LA TABLE PEUT ÊTRE PARTIELLE, et ça n'est pas une erreur : un
 *  membre absent de la liste garde le nom qu'on a déjà. Mieux vaut un
 *  nom vieux d'une heure qu'un personnage renommé « rien ». */
export interface LecteurDesPseudos {
  annuaireDuForum(): Promise<AnnuaireDuForum>;
}

/** Ce que dit la liste des membres : les noms, et combien chacun a posté.
 *  Un compte illisible est ABSENT de `messages`, jamais à zéro. */
export type AnnuaireDuForum = {
  readonly pseudos: ReadonlyMap<number, string>;
  readonly messages: ReadonlyMap<number, number>;
};

/* ── L'entraide — médailles du 27 décembre 2026 (0179) ────────────── */

/** Un message du sujet d'aide à la création, tel que la base le lit. */
export type MessageDAide = {
  readonly id: number;
  readonly auteurId: number;
  readonly pseudo: string;
  /** Il porte le formulaire « J'ai besoin d'aide ». */
  readonly demande: boolean;
  /** Assez long pour être une aide, et pas un simple « bon courage ». */
  readonly assezLong: boolean;
  /** Les pseudos des messages qu'il cite. */
  readonly cite: readonly string[];
};

/** Ce qui compte pour les médailles d'entraide et de messages.
 *
 *  LA BASE DÉCIDE CE QUI COMPTE UNE FOIS : ici on lui dit ce qu'on a lu,
 *  et relire la même chose ne la fait pas compter deux fois. */
export interface RegistreDEntraide {
  noterLesMessages(messages: ReadonlyMap<number, number>): Promise<number>;
  noterLesBienvenues(joueurId: string, sujets: readonly number[]): Promise<number>;
  noterLAide(messages: readonly MessageDAide[]): Promise<number>;
  noterLesIdees(
    messages: readonly { readonly auteurId: number; readonly jour: string }[],
  ): Promise<number>;
}

/** Les messages d'un sujet, avec leur corps. */
export interface LecteurDeSujetEntier {
  messagesDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly (MessageDuForum & { readonly corps: string })[]>;
}

/** Qui est administratrice, AUJOURD'HUI.
 *
 *  « Ça fonctionne en principe pour toutes les personnes qui font
 *  partie du groupe "administrateur". » — 28 novembre 2026.
 *
 *  PORT SÉPARÉ DE `LecteurDesPseudos`, pour la raison que celui-ci
 *  donne déjà : c'est une autre page, un autre format, et une autre
 *  raison de tomber en panne. Et surtout une autre conséquence —
 *  `pseudosDuForum` corrige des noms, celui-ci DONNE DES DROITS.
 *
 *  LA TABLE VIDE N'EST PAS UNE RÉPONSE ACCEPTABLE, et c'est la
 *  différence avec l'annuaire. Un annuaire partiel laisse un nom
 *  vieux d'une heure ; une liste d'administratrices partielle retire
 *  leurs droits à celles qui manquent. L'appelant refuse donc le vide
 *  plutôt que de l'appliquer. */
export interface LecteurDesAdministrateurs {
  administrateursDuForum(): Promise<ReadonlyMap<number, string>>;
}

/** Ce qu'une synchronisation du staff a changé. */
export type StaffSynchronise = {
  readonly entres: readonly string[];
  readonly sortis: readonly string[];
  readonly total: number;
};

/** La table des droits, côté base. */
export interface Staff {
  /** Remplace la liste par celle-ci. Rend ce qui a bougé. */
  remplacer(
    gens: ReadonlyMap<number, string>,
  ): Promise<StaffSynchronise>;
}

// ── les présentations et leurs visages ──────────────────────────────

/** Ce qu'une présentation en attente dit d'elle-même. */
export type PresentationLue = {
  readonly sujetId: number;
  readonly forumUserId: number;
  readonly personnage: string;
  /** Vide : le champ n'est pas encore rempli. */
  readonly faceclaim: string;
  readonly ville: string;
  readonly typeDeLogement: string;
  readonly numeroDeLogement: number | null;
};

/** Toutes les présentations du forum, à cet instant.
 *
 *  LA LISTE EST ENTIÈRE OU ELLE N'EST PAS : une présentation absente
 *  des trois listes est tenue pour supprimée, et son visage libéré. Un
 *  lecteur qui n'a pas pu lire la section lève ; il ne rend pas vide. */
export type PresentationsDuForum = {
  readonly enCours: readonly PresentationLue[];
  /** Les sujets de la section des présentations validées. */
  readonly validees: readonly number[];
  /** Qui a posté chaque présentation validée, lu dans la liste de la
   *  section (« par … ») : aucune page de plus à ouvrir.
   *
   *  « Je ne trouve pas ta présentation » — 26 décembre, sur Jake. Une
   *  présentation déjà validée quand le suivi a commencé n'avait jamais
   *  de ligne : seules celles en attente étaient lues, et les validées
   *  n'étaient connues que par leur numéro. */
  readonly auteursDesValidees: readonly {
    readonly sujetId: number;
    readonly forumUserId: number;
  }[];
  /** Des sujets qui existent, et dont la page n'a pas pu être lue. */
  readonly illisibles: readonly number[];
};

export interface LecteurDesPresentations {
  presentationsDuForum(): Promise<PresentationsDuForum>;
}

/** Ce qu'un passage a changé. Les trois listes portent des noms
 *  d'acteurs, pour que le journal se lise. */
export type VisagesSuivis = {
  readonly retenus: readonly string[];
  readonly liberes: readonly string[];
  readonly refuses: readonly string[];
};

export interface RegistreDesVisages {
  suivre(presentations: PresentationsDuForum): Promise<VisagesSuivis>;
}

/** Un personnage dont le pseudo a changé côté forum. */
export type Renommage = {
  readonly forumUserId: number;
  readonly pseudo: string;
};

/** Ce que la relève corrige quand un membre a changé de pseudo.
 *
 *  UN SEUL APPEL POUR TOUS LES CHANGEMENTS : renommer un par un, c'est
 *  autant d'allers-retours que de membres renommés, et une panne de
 *  réseau au milieu laisse la moitié des noms d'hier et la moitié de
 *  ceux d'aujourd'hui — sans que personne sache laquelle. */
export interface RegistreDesPseudos {
  /** Rend le nombre de personnages effectivement renommés. */
  renommer(changements: readonly Renommage[]): Promise<number>;
}

// ── les vignettes d'objet ───────────────────────────────────────────

/** Où trouver l'image d'un objet, et lesquelles existent.
 *
 *  ── POURQUOI UN PORT, POUR UN FICHIER DE DEUX KILOS ─────────────────
 *
 *  Parce qu'il se charge PAR LE RÉSEAU, depuis le dépôt, comme la
 *  faune et la table de butin — et qu'un chargement qui échoue ne doit
 *  pas arrêter une clôture. La carte est donc demandée au moment où on
 *  en a besoin, pas au montage : `assembler()` est synchrone, et faire
 *  une tâche asynchrone de tout le montage pour une décoration serait
 *  payer cher une image. */
export interface VignettesDObjets {
  carte(): Promise<CarteDesVignettes | null>;
}

/** Le composeur d'adresses d'images, prêt à servir.
 *
 *  UN PORT PLUTÔT QUE TROIS PARAMÈTRES. Une adresse d'image vient de
 *  deux sources — le catalogue chez PokéAPI, les fossiles dans le
 *  dépôt — plus la racine du dépôt. Les trois réunies ne sont utiles
 *  qu'ensemble : les faire traverser la tâche de publication une par
 *  une donnerait trois occasions de les désaccorder, et c'est
 *  exactement le défaut que `vignette-objet.ts` raconte dans son
 *  en-tête.
 *
 *  `composer()` est appelé UNE FOIS PAR PASSAGE, pas par fouille, et
 *  rend `null` quand rien n'a pu être lu — le message part alors sans
 *  image. */
export interface AdressesDObjets {
  composer(): Promise<AdresseDUnObjet | null>;
  /** Pourquoi la composition n'a rien donné, s'il y a lieu.
   *
   *  LU APRÈS `composer()`, ET SEULEMENT S'IL REND `null`. Le 17
   *  décembre, deux fouilles ont trouvé un objet et sont parties sans
   *  image : trois `catch` superposés avalaient le motif, et rien
   *  dans le journal ne permettait de savoir laquelle des deux
   *  sources était tombée. */
  readonly motifs?: readonly string[];
  /** L'adresse de la pièce des pokédollars, ou `null`.
   *
   *  ELLE NE PASSE PAS PAR `composer()` : le dessin est dans le dépôt
   *  et ne dépend ni du réseau ni du catalogue, donc elle reste bonne
   *  les jours où les deux autres sources tombent. */
  pokedollars?(): string | null;
  /** L'adresse du dessin de l'œuf, ou `null`. Même raison que la pièce :
   *  le dessin est dans le dépôt. Sans elle, l'œuf trouvé au sol partait
   *  sans image alors que `img/fouille/oeuf.svg` existait (23 décembre). */
  oeuf?(): string | null;
}

// ── la pension ──────────────────────────────────────────────────────

/** Ce qu'un dépôt rend. Même forme que les autres verbes de la pension
 *  et que l'ouverture d'un combat : UN REFUS EST UN CAS DU JEU.
 *
 *  Les raisons que la base peut rendre : `DEJA_LU` (la relève relit),
 *  `CASE_VIDE`, `PAS_DE_PENSION_ICI`, `C_EST_LA_TIENNE`, `PAS_LE_TIEN`,
 *  `PAS_EN_EQUIPE`, `EN_COMBAT`, `DEJA_EN_PENSION`, `PENSION_PLEINE`.
 *  Aucune ne justifie d'arrêter le passage sur le sujet. */
export type DepotEnPension = {
  readonly pensionId: string | null;
  readonly confie: boolean;
  readonly raison: string | null;
  /** Vrai chez Aulne : « on dépose, on repart, personne à attendre ».
   *  Chez un joueur, le séjour attend qu'il prenne. */
  readonly accepte: boolean;
};

/** Ce qu'une reprise rend.
 *
 *  Raisons possibles : `RIEN_EN_PENSION_ICI` — rien à reprendre dans ce
 *  sujet —, `DEJA_RENDU`, `PAS_LE_TIEN`, `PAS_ENCORE_PRIS`,
 *  `ARGENT_INSUFFISANT`. La dernière est la seule qui laisse le Pokémon
 *  en pension : le joueur revient avec l'argent. */
export type RepriseDePension = {
  readonly pensionId: string | null;
  readonly rendu: boolean;
  readonly raison: string | null;
  /** Ce qu'il réclamait, quand l'argent manquait. Pour le dire au
   *  joueur sans qu'il ait à aller le chercher. */
  readonly tarif: number | null;
  readonly solde: number | null;
};

/** Ce qu'une prise rend, chez un gérant. Raisons : `RIEN_A_PRENDRE`,
 *  `PAS_LA_TIENNE`, `DEJA_LU`. */
export type PriseEnPension = {
  readonly pensionId: string | null;
  readonly pris: boolean;
  readonly raison: string | null;
};

/** Ce qu'une ouverture rend. Raisons : `TARIF_INVALIDE`, `DEJA_LU`,
 *  `DEJA_LA_TIENNE`, `PENSION_ICI`, `DEJA_GERANT`. */
export type OuvertureDePension = {
  readonly geranceId: string | null;
  readonly ouverte: boolean;
  readonly raison: string | null;
};

/** Les quatre gestes de la pension, tels qu'un message les demande.
 *
 *  ── UN PORT, QUATRE VERBES ──────────────────────────────────────────
 *
 *  Ils partagent le même sujet, le même joueur et le même message, et
 *  surtout la même suite : la base fait, et le Maître du Jeu accuse
 *  réception. Les séparer aurait donné quatre interfaces d'une méthode.
 *
 *  LA PENSION ACCEPTE TOUTE SEULE — « Mais la pension l'accepte toute
 *  seule », 7 décembre 2026. Aucun de ces quatre gestes ne demande une
 *  validation du staff : il n'y a pas de méthode « valider » ici, et
 *  c'est une décision, pas un oubli. */
export interface Pensions {
  /** « J'ouvre ma pension, à ce tarif. » */
  ouvrir(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
    readonly tarif: number;
  }): Promise<OuvertureDePension>;

  /** « Je confie celui-là. »
   *
   *  DEUX FAÇONS DE LE DÉSIGNER, ET UNE SEULE À LA FOIS.
   *
   *  `position` est la case d'équipe que le joueur a cliquée, et la
   *  base la résout elle-même (0108) plutôt que de nous faire lire son
   *  équipe pour un aller-retour de plus. C'est ce que porte
   *  `[[WM-ACTION:confier:N]]`, et des messages en portent encore.
   *
   *  `pokemonId` est arrivé avec les boîtes (0120) : un Pokémon rangé
   *  n'a pas de case d'équipe, donc la position ne pouvait pas le
   *  désigner. C'est ce que porte `[[WM-PENSION:…]]` depuis le 17
   *  décembre, et c'est la seule forme qui permet d'en déposer deux
   *  d'un coup — deux cases, ça se dit ; deux cases dont une boîte,
   *  non. */
  confier(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
    readonly position?: number;
    readonly pokemonId?: string;
  }): Promise<DepotEnPension>;

  /** « Je prends ce qui attend. » Le gérant, chez lui. */
  prendre(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
  }): Promise<PriseEnPension>;

  /** « Je reprends mon Pokémon. » Sans le nommer : la base prend le
   *  plus ancien séjour en cours de ce joueur dans ce sujet. */
  reprendre(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
  }): Promise<RepriseDePension>;

  /** Demande l'accusé de réception du Maître du Jeu.
   *
   *  ── POURQUOI C'EST UN APPEL À PART ──────────────────────────────
   *
   *  Pour qu'un accusé perdu se rattrape. Quand la relève relit un
   *  sujet — ce qui arrive chaque fois qu'un incident l'empêche
   *  d'avancer son curseur —, les quatre gestes ci-dessus répondent
   *  `DEJA_LU` : le dépôt est déjà en base. Si l'accusé était posé
   *  par le même appel, celui qui n'était pas parti ce jour-là serait
   *  perdu pour toujours.
   *
   *  IDEMPOTENT SUR LE MESSAGE DU JOUEUR : le redemander ne donne
   *  jamais deux accusés. */
  dire(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
    readonly quoi: "confie" | "pris" | "rendu" | "ouverte" | "eclosion";
    readonly pensionId?: string | null;
  }): Promise<void>;
}

/** Ce que le Maître du Jeu doit dire à la pension, et ce qu'il dira.
 *
 *  LA CHARGE EST COMPOSÉE EN BASE (0108), au moment du geste : le
 *  surnom d'un Pokémon change, le tarif d'une pension change, et un
 *  accusé doit dire ce qui était vrai quand le joueur a posté. */
export type PensionEnAttente = {
  /** Le message du joueur sous lequel la réponse se pose, et la graine
   *  du code : un reposté après incident porte le même. */
  readonly messageId: number;
  readonly sujetId: number;
  readonly mentionne: string;
  readonly essais: number;
  readonly quoi: "confie" | "pris" | "rendu" | "ouverte" | "eclosion";
  readonly charge: {
    /*  ── CE QUE PORTE UNE ÉCLOSION (22 décembre 2026) ──────────────

        « on va procéder comme la pension pour le message à afficher
        dans un encart et la réponse du Maître du Jeu dans un encart
        joli. » Donc la même file, la même charge, trois places de
        plus. */
    readonly chromatique?: boolean | null;
    readonly nature?: string | null;
    /** Où le nouveau-né est allé : « il va soit dans la boîte, soit
     *  dans l'équipe à la réception, en fonction de la place qu'il
     *  reste ». Elle ne l'a pas choisi, donc on le lui dit. */
    readonly ou?: "equipe" | "boite" | null;
    readonly place?: number | null;
    /** La boîte où une reprise l'a remis, quand `ou` vaut « boite » (0137). */
    readonly boite?: number | null;
    /** Son sexe, pour le pronom. « Quand on n'a pas le pronom, sinon on
     *  dit iel » — 16 décembre. */
    readonly sexe?: string | null;
    readonly pokemon?: string | null;
    readonly espece?: string | null;
    /** Le numéro d'espèce, et il ne sert qu'à UNE chose : l'adresse du
     *  sprite — comme celui de la carte de rencontre.
     *
     *  LA BASE L'ENVOIE DEPUIS LA 0108 (`'especeId', e.id`) ; c'est ce
     *  type qui ne le déclarait pas, donc le message de pension était
     *  le seul de la famille sans aucune image. Facultatif parce
     *  qu'une file remplie avant la 0108 ne le porte pas. */
    readonly especeId?: number | null;
    readonly niveau?: number | null;
    readonly tarif?: number | null;
    readonly joursParNiveau?: number | null;
    readonly plafond?: number | null;
    readonly publique?: boolean | null;
    readonly gerant?: string | null;
    readonly niveaux?: number | null;
    readonly paye?: number | null;
    readonly jours?: number | null;
  };
};

export interface PensionsEnAttente {
  aPoster(combien: number): Promise<readonly PensionEnAttente[]>;
  postee(messageId: number, posteMessageId: number): Promise<void>;
  echouee(messageId: number, erreur: string): Promise<number>;
}

// ── les demandes de RP (t311, 0150) ─────────────────────────────────

/** Une demande lue dans un message de t311. */
export type DemandeDeRpLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly demande: DemandeDeRp | "illisible";
};

export interface LecteurDesDemandesDeRp {
  /** Les demandes postées après un message, et le dernier message lu
   *  (`null` s'il n'y a rien de neuf). */
  demandesDeRp(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<{ readonly demandes: readonly DemandeDeRpLue[]; readonly dernier: number | null }>;
  /** Les comptes qui ont écrit sur la première page d'un sujet. */
  auteursDuSujet(sujetId: number): Promise<readonly number[]>;
}

/** Un RP libre encore au tableau. */
export type RpLibreOuvert = {
  readonly messageId: number;
  readonly rpSujetId: number;
  readonly forumUserId: number;
};

export interface RegistreDesDemandesDeRp {
  /** Vrai si la demande est nouvelle. */
  deposer(
    sujetId: number,
    lue: DemandeDeRpLue & { readonly demande: DemandeDeRp },
  ): Promise<boolean>;
  libresOuverts(): Promise<readonly RpLibreOuvert[]>;
  rejointe(messageId: number): Promise<void>;
}

export interface SujetsDesDemandesDeRp {
  sujets(): Promise<readonly number[]>;
}

/** Ce que le Maître du Jeu doit encore dire d'une demande (0154) :
 *  qu'elle est au tableau, ou qu'elle a bien été retirée. */
export type DemandeADire = {
  readonly messageId: number;
  readonly sujetId: number;
  readonly pseudo: string;
  readonly quoi: "partenaire" | "libre";
  readonly type: TypeDeRp;
  /** Le titre d'un RP libre, vide pour une demande de partenaire. */
  readonly rpTitre: string;
  readonly quand: "depot" | "retrait";
};

export interface AnnoncesDesDemandesDeRp {
  aDire(): Promise<readonly DemandeADire[]>;
  dite(messageId: number, quand: DemandeADire["quand"]): Promise<void>;
}

// ── le refuge de Rhode (t215, 0155) ─────────────────────────────────

/** Une offre du mois, telle que la base la garde. */
export type OffreDuRefuge = {
  readonly id: string;
  readonly palier: 1 | 2 | 3;
  readonly rang: number;
  readonly especeId: number;
  readonly espece: string;
  readonly niveau: number;
  readonly prix: number;
};

export type EtatDuRefuge = {
  /** `AAAA-MM-01`, le mois de Rhode. */
  readonly mois: string;
  readonly garni: boolean;
  readonly annonce: boolean;
  readonly offres: readonly OffreDuRefuge[];
};

/** Ce que la relève tire pour un mois, sans identifiant encore. */
export type OffreAGarnir = Omit<OffreDuRefuge, "id" | "espece">;

/** L'offre demandée, telle que le refus la rappelle. */
export type CarteDuRefuge = {
  readonly especeId: number;
  readonly espece: string;
  readonly niveau: number;
  readonly prix: number;
  readonly palier: number;
};

export type VerdictDuRefuge =
  | {
    readonly etat: "adoption";
    readonly recu: CarteDuMarche & { readonly chromatique: boolean };
    readonly prix: number;
    readonly solde: number;
    readonly ou: PlaceDArrivee;
  }
  | {
    readonly etat: "refus";
    readonly motif: string;
    readonly carte: CarteDuRefuge | null;
    /** Qui l'a eu avant, pour `DEJA_ADOPTE`. */
    readonly par: string | null;
    /** Le palier du joueur, pour `TROP_HAUT`. */
    readonly palier: number | null;
    /** Ce qu'il a, pour `PAS_ASSEZ`. */
    readonly solde: number | null;
  };

export type AdoptionDemandee = {
  readonly sujetId: number;
  readonly messageId: number;
  readonly forumUserId: number;
  readonly offreId: string;
  readonly especeId: number;
  readonly tirage: {
    readonly sexe: string;
    readonly chromatique: boolean;
    readonly talentId: number;
    readonly nature: string;
  };
};

export interface Refuge {
  etat(): Promise<EtatDuRefuge>;
  /** Vrai si ce passage a garni le mois ; faux s'il l'était déjà. */
  garnir(mois: string, offres: readonly OffreAGarnir[]): Promise<boolean>;
  annonce(mois: string): Promise<void>;
  /** Lève `CompteNonLie` pour un compte sans personnage. */
  adopter(d: AdoptionDemandee): Promise<VerdictDuRefuge>;
}

export type DemandeDuRefugeLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly demande: DemandeDuRefuge | "illisible";
};

export interface LecteurDuRefuge {
  demandesDuRefuge(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly DemandeDuRefugeLue[]>;
}

/** Ce que `data/refuges.json` et `data/starters.json` disent. */
export interface ReglagesDuRefuge {
  sujets(): Promise<readonly number[]>;
  prix(): Promise<Readonly<Record<1 | 2 | 3, number>>>;
  /** Les espèces de base qu'on peut trouver au refuge. */
  especes(): Promise<readonly number[]>;
}

/* ── Les brèches (0180, pour la V2) ───────────────────────────────── */

export type RegionOuverte = {
  readonly clef: RegionDeBreche;
  readonly nom: string;
  readonly formes: readonly FormeDAilleurs[];
};

export type ReglagesDesBreches = {
  /** L'INTERRUPTEUR. Faux : personne n'ouvre, personne n'entre. */
  readonly actives: boolean;
  readonly jours: number;
  readonly intervalle: number;
  readonly entrees: number;
  /** La part des œufs quand on fouille la brèche, en pour cent. */
  readonly oeuf: number;
  readonly regions: readonly RegionOuverte[];
};

export interface CatalogueDesBreches {
  reglages(): Promise<ReglagesDesBreches>;
}

export type EntreeDansLaBreche =
  | { readonly entre: true; readonly region: RegionDeBreche }
  | { readonly entre: false; readonly raison: string };

export interface Breches {
  /** Ouvre la suivante si c'est l'heure. Rend la région, ou nul. */
  tenir(q: {
    readonly zones: readonly number[];
    readonly jours: number;
    readonly intervalle: number;
  }): Promise<RegionDeBreche | null>;
  entrer(q: {
    readonly messageId: number;
    readonly sujetId: number;
    readonly joueurId: string;
    readonly zoneId: number;
    readonly entrees: number;
  }): Promise<EntreeDansLaBreche>;
}

// ── LES AVANTAGES DES GROUPES (0183) ────────────────────────────────

export type AvantageJoue = {
  readonly nature: Nature;
  readonly detail: Readonly<Record<string, unknown>>;
};

/** L'avantage d'un joueur, à l'endroit où il joue. */
export type PriseDAvantage = {
  readonly sujetId: number;
  readonly joueurId: string;
  readonly messageId: number;
  readonly nature: Nature;
};

export type PresentAuSujet = {
  readonly joueurId: string;
  readonly pseudo: string;
  /** Nulle tant qu'il n'est pas validé. */
  readonly nature: Nature | null;
  /** Les types de son équipe, sans doublon. */
  readonly types: readonly string[];
};

export interface Avantages {
  natureDe(joueurId: string): Promise<Nature | null>;
  /** Hardi et Brave : une fois par sujet. */
  disponible(q: PriseDAvantage): Promise<boolean>;
  noter(q: PriseDAvantage, detail: Readonly<Record<string, unknown>>): Promise<void>;
  duMessage(messageId: number): Promise<readonly AvantageJoue[]>;
  duSujet(sujetId: number): Promise<readonly PresentAuSujet[]>;
}
