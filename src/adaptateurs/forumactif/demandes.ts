// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/forumactif/demandes.ts
//
//  Ce que le JOUEUR demande, lu dans son message.
//
//  Une seule demande est reconnue pour l'instant : `[cloture]`, décidée
//  dans la planche 45 (« la clôture est un bouton qui remplit le formulaire
//  natif »). Le bouton du module pré-remplit la réponse rapide avec ce
//  bloc, et le joueur envoie. **Rien ne se clôt tout seul.**
//
//  Pourquoi un mot entre crochets : Forumactif ne connaît pas cette balise,
//  donc elle traverse l'éditeur, le BBCode et le nettoyage de balises sans
//  être transformée, et reste lisible dans l'archive dix ans plus tard.
//  C'est le même raisonnement que pour le marqueur `[[WM:…]]`.
//
//  NE PAS CONFONDRE avec le marqueur : `[cloture]` est écrit par le JOUEUR,
//  `[[WM:…]]` est écrit par le SERVEUR. L'un est une demande, l'autre une
//  preuve.
//
//  LES ACTIONS, elles, sont tranchées depuis le 2 octobre : le joueur ne
//  tape rien, il clique, et notre JavaScript écrit `[[WM-ACTION:<verbe>]]`.
//  Le vocabulaire et la lecture du bloc vivent dans `domaine/action.ts` ;
//  ici on ne fait que rattacher chaque action à son message et à son
//  auteur.
// ════════════════════════════════════════════════════════════════════

import { lireLesGestes } from "../../domaine/marche.ts";
import type {
  DemandeDeMiracleLue,
  DemandeDeRpLue,
  DemandeDuRefugeLue,
  GesteLu,
} from "../../application/ports.ts";
import { lireLaDemande } from "../../domaine/demandes-de-rp.ts";
import { lireLaDemande as lireLaDemandeDeMiracle } from "../../domaine/miracle.ts";
import { lireLaDemande as lireLaDemandeDuRefuge } from "../../domaine/refuge.ts";
import { type Action, actionDe } from "../../domaine/action.ts";
import { motsDuMessage } from "../../domaine/reponse-de-rp.ts";
import { type LecturePanier, panierDe } from "../../domaine/panier.ts";
import { type LectureDeVente, venteDe } from "../../domaine/revente.ts";
import { empreinteReclamee } from "../../domaine/reclamation.ts";
import { marqueurDeReveilPose } from "../../domaine/fossile.ts";
import { marqueurDeDepotPose } from "../../domaine/depot-en-pension.ts";
import { lireLaDemandeDEclosion } from "../../domaine/oeuf.ts";

/** `[cloture]`, avec ou sans accent, avec ou sans espaces, en n'importe
 *  quelle casse. Un joueur tape ce qu'il tape, et l'éditeur de Forumactif
 *  peut glisser des balises autour — mais pas DEDANS, parce que le bloc est
 *  posé d'un coup par le bouton. */
const DEMANDE_DE_CLOTURE = /\[\s*cl[oô]ture\s*\]/i;

/** Vrai si ce message demande la clôture du sujet.
 *
 *  Volontairement tolérant sur la forme, et volontairement strict sur une
 *  chose : la demande doit être le mot seul entre crochets. `[clotures]`,
 *  `[cloture=hier]` ou une phrase « j'aimerais la cloture » ne comptent
 *  pas. Un faux positif clôturerait un sujet que personne n'a voulu clore. */
export function demandeLaCloture(corps: string): boolean {
  return DEMANDE_DE_CLOTURE.test(corps);
}

/** Ce qu'on a trouvé dans un message, prêt pour la relève. */
export type DemandeLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
};

type MessageAvecCorps = {
  readonly id: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly corps: string;
};

/**
 * Les demandes de clôture d'une liste de messages.
 *
 * Si un sujet en contient plusieurs — deux joueurs cliquent le même jour —
 * **on ne garde que la première**, dans l'ordre des identifiants de
 * message. Clôturer deux fois est impossible de toute façon (la base le
 * refuse), mais répondre deux fois produirait deux bilans contradictoires
 * dans le fil.
 */
export function demandesDeCloture(
  messages: readonly MessageAvecCorps[],
): readonly DemandeLue[] {
  const parSujet = messages
    .filter((m) => demandeLaCloture(m.corps))
    .sort((a, b) => a.id - b.id);

  if (parSujet.length === 0) return [];
  const premiere = parSujet[0];
  return [{
    messageId: premiere.id,
    auteurId: premiere.auteurId,
    auteurPseudo: premiere.auteurPseudo,
  }];
}

// ── l'ouverture d'un carnet ─────────────────────────────────────────

/** Une empreinte réclamée, rattachée à son message et à son auteur.
 *
 *  `auteurId` est tout l'intérêt du montage : c'est Forumactif qui dit
 *  qui a posté, pas le navigateur. C'est la seule chose qu'on ne sait
 *  pas obtenir autrement sur une page HTML sans en-tête. */
export type ReclamationLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly empreinte: string;
};

/**
 * Les empreintes réclamées dans une liste de messages, dans l'ordre où
 * elles ont été postées.
 *
 * **UNE PAR MESSAGE AU PLUS**, et c'est `empreinteReclamee` qui s'en
 * charge : coller le bloc dix fois dans un message ne lie rien dix
 * fois. Les messages sont rendus dans l'ordre des identifiants parce
 * que la PREMIÈRE réclamation d'une empreinte est celle qui gagne, et
 * que ce choix se fait en base — encore faut-il les lui présenter dans
 * le bon ordre.
 */
export function reclamationsDeCarnet(
  messages: readonly MessageAvecCorps[],
): readonly ReclamationLue[] {
  return [...messages]
    .sort((a, b) => a.id - b.id)
    .flatMap((m) => {
      const empreinte = empreinteReclamee(m.corps);
      if (empreinte === null) return [];
      return [{
        messageId: m.id,
        auteurId: m.auteurId,
        auteurPseudo: m.auteurPseudo,
        empreinte,
      }];
    });
}

// ── les paniers de fossiles ─────────────────────────────────────────

/** Un panier de fossiles, rattaché à son message et à son auteur.
 *
 *  `messageId` porte ici DEUX rôles. Il identifie la demande, comme
 *  partout ; et il est la moitié de la clef `(message_id, rang)` que la
 *  0116 a posée, donc ce qui rend la mise en file idempotente. Relire le
 *  sujet ne crée pas une seconde analyse. */
export type PanierDeFossilesLu = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  /** Le `[[WM-FOSSILE:…]]` du message, entier. La grammaire se lit dans
   *  le domaine, pas ici : cette couche sait où est le marqueur, pas ce
   *  qu'il veut dire. */
  readonly marqueur: string;
};

/**
 * Les paniers de fossiles posés dans une liste de messages.
 *
 * L'ORDRE EST CONTRACTUEL, pour la même raison que les reçus de la
 * boutique : le comptoir avance son curseur message par message et
 * s'arrête au premier qui a eu un incident. Les présenter dans le
 * désordre ferait avancer le curseur par-dessus un message pas encore
 * traité, et une demande de joueur disparaîtrait sans trace.
 *
 * UN PANIER PAR MESSAGE AU PLUS. C'est `marqueurDeReveilPose` qui s'en
 * charge, et c'est voulu : le panier écrit UN marqueur, et deux
 * marqueurs dans un message voudraient dire que quelqu'un l'a écrit à
 * la main. Le second est ignoré plutôt qu'interprété.
 */
export function paniersDeFossiles(
  messages: readonly MessageAvecCorps[],
): readonly PanierDeFossilesLu[] {
  return [...messages]
    .sort((a, b) => a.id - b.id)
    .flatMap((m) => {
      const marqueur = marqueurDeReveilPose(m.corps);
      if (marqueur === null) return [];
      return [{
        messageId: m.id,
        auteurId: m.auteurId,
        auteurPseudo: m.auteurPseudo,
        marqueur,
      }];
    });
}

// ── le comptoir de la pension ───────────────────────────────────────

/** Un dépôt en pension, tel qu'un joueur l'a posté.
 *
 *  LE MÊME MOULE QUE LE PANIER DE FOSSILES, et pour les mêmes raisons :
 *  le HTML s'arrête ici, la grammaire se lit dans le domaine, et
 *  `messageId` est la moitié de la clef qui rend la relecture
 *  inoffensive. */
/** Une demande d'éclosion lue dans un message. Même forme que
 *  `DepotEnPensionLu`, pour la même raison : la relève n'a besoin que
 *  de qui a demandé, dans quel message, et de quoi relire le marqueur. */
export type DemandeDEclosionLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly marqueur: string;
};

export type DepotEnPensionLu = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  /** Le `[[WM-PENSION:…]]` du message, entier. Cette couche sait OÙ est
   *  le marqueur, pas ce qu'il veut dire. */
  readonly marqueur: string;
};

/**
 * Les dépôts en pension posés dans une liste de messages.
 *
 * L'ORDRE EST CONTRACTUEL, comme pour les paniers : la relève avance
 * son curseur message par message. Les rendre dans le désordre ferait
 * avancer le curseur par-dessus un message pas encore traité, et la
 * demande d'un joueur disparaîtrait sans trace — c'est exactement la
 * forme de la panne du 17 décembre, où un sujet sauté ressemblait à un
 * sujet sans rien de neuf.
 *
 * UN DÉPÔT PAR MESSAGE AU PLUS, et c'est `marqueurDeDepotPose` qui s'en
 * charge : la planche écrit UN marqueur, qui porte lui-même plusieurs
 * identifiants. Deux marqueurs dans un message voudraient dire que
 * quelqu'un l'a écrit à la main ; le second est ignoré plutôt
 * qu'interprété.
 */
/** Les demandes d'éclosion d'une liste de messages.
 *
 *  LE MÊME DESSIN QUE `depotsEnPension`, et c'est voulu : les deux
 *  lisent un marqueur à charge utile dans le corps d'un message, trient
 *  par identifiant et rendent de quoi retrouver l'auteur. Les fondre
 *  demanderait de passer une expression régulière en argument — un
 *  paramètre de plus pour économiser huit lignes, et une indirection
 *  entre la famille de marqueurs et ce qu'elle produit. */
export function demandesDEclosion(
  messages: readonly MessageAvecCorps[],
): readonly DemandeDEclosionLue[] {
  return [...messages]
    .sort((a, b) => a.id - b.id)
    .flatMap((m) => {
      const oeufId = lireLaDemandeDEclosion(m.corps);
      if (oeufId === null) return [];
      return [{
        messageId: m.id,
        auteurId: m.auteurId,
        auteurPseudo: m.auteurPseudo,
        //  ON REPOSE LE MARQUEUR PLUTÔT QUE DE DÉCOUPER LE CORPS : la
        //  couche application le relit avec le même lecteur du domaine,
        //  et les deux ne peuvent donc pas diverger.
        marqueur: `[[WM-OEUF:${oeufId}]]`,
      }];
    });
}

export function depotsEnPension(
  messages: readonly MessageAvecCorps[],
): readonly DepotEnPensionLu[] {
  return [...messages]
    .sort((a, b) => a.id - b.id)
    .flatMap((m) => {
      const marqueur = marqueurDeDepotPose(m.corps);
      if (marqueur === null) return [];
      return [{
        messageId: m.id,
        auteurId: m.auteurId,
        auteurPseudo: m.auteurPseudo,
        marqueur,
      }];
    });
}

// ── le marché des dresseurs ─────────────────────────────────────────

/** Le corps d'un message, sans ce qu'il CITE.
 *
 *  Citer une annonce recopie son marqueur : sans ça, répondre « elle est
 *  encore là ? » en la citant tenterait de la reposter au nom de celui
 *  qui cite. De l'intérieur vers l'extérieur, pour les citations dans
 *  des citations. */
export function sansCitations(corps: string): string {
  const dedans = /<blockquote\b[^>]*>(?:(?!<\/?blockquote\b)[\s\S])*<\/blockquote>/gi;
  let avant = corps;
  for (let i = 0; i < 20; i++) {
    const apres = avant.replace(dedans, "");
    if (apres === avant) break;
    avant = apres;
  }
  return avant;
}

/** Les gestes du marché, dans l'ordre où ils ont été postés : « au
 *  premier qui le demande » en dépend. */
export function gestesDuMarche(
  messages: readonly MessageAvecCorps[],
): readonly GesteLu[] {
  return [...messages]
    .sort((a, b) => a.id - b.id)
    .flatMap((m) =>
      lireLesGestes(sansCitations(m.corps)).map((geste, i) => ({
        messageId: m.id,
        auteurId: m.auteurId,
        auteurPseudo: m.auteurPseudo,
        rang: i + 1,
        geste,
      }))
    );
}

/** Les demandes de RP de t311 (0150), une par message au plus. Une
 *  demande citée n'est pas reposée. */
export function demandesDeRpDes(
  messages: readonly MessageAvecCorps[],
): readonly DemandeDeRpLue[] {
  return [...messages]
    .sort((a, b) => a.id - b.id)
    .flatMap((m) => {
      const demande = lireLaDemande(sansCitations(m.corps));
      return demande === null
        ? []
        : [{ messageId: m.id, auteurId: m.auteurId, auteurPseudo: m.auteurPseudo, demande }];
    });
}

/** Les demandes d'échange miracle, dans l'ordre où elles ont été postées :
 *  les quinze jours se comptent dans cet ordre. UNE PAR MESSAGE, et une
 *  demande CITÉE n'en est pas une, pour la même raison qu'au marché. */
export function demandesDeMiracle(
  messages: readonly MessageAvecCorps[],
): readonly DemandeDeMiracleLue[] {
  return [...messages]
    .sort((a, b) => a.id - b.id)
    .flatMap((m) => {
      const demande = lireLaDemandeDeMiracle(sansCitations(m.corps));
      return demande === null
        ? []
        : [{ messageId: m.id, auteurId: m.auteurId, auteurPseudo: m.auteurPseudo, demande }];
    });
}

/** Les demandes d'adoption au refuge, dans l'ordre où elles ont été
 *  postées : le premier qui demande l'a. Une demande CITÉE n'en est pas
 *  une. */
export function demandesDuRefuge(
  messages: readonly MessageAvecCorps[],
): readonly DemandeDuRefugeLue[] {
  return [...messages]
    .sort((a, b) => a.id - b.id)
    .flatMap((m) => {
      const demande = lireLaDemandeDuRefuge(sansCitations(m.corps));
      return demande === null
        ? []
        : [{ messageId: m.id, auteurId: m.auteurId, auteurPseudo: m.auteurPseudo, demande }];
    });
}

// ── les actions ─────────────────────────────────────────────────────

/** Une action demandée, rattachée à son message et à son auteur.
 *
 *  `messageId` n'est pas décoratif : c'est **la graine du tirage**. Il est
 *  fixé à la seconde où le joueur poste, il ne recule jamais, et il rend
 *  la rencontre rejouable à l'identique des années plus tard. C'est ce qui
 *  permet de trancher une contestation au lieu d'en débattre. */
export type ActionLue = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly action: Action;
  /** Les mots du message (`motsDuMessage`). Plus de minimum pour une
   *  rencontre depuis le 1er janvier 2027 ; le compte reste lu. */
  readonly mots: number;
};

/**
 * Les actions demandées dans une liste de messages, dans l'ordre où elles
 * ont été postées.
 *
 * **Une par message au plus** — `actionDe` s'en charge, et c'est la règle
 * qui empêche de coller le bloc cinquante fois pour fouiller cinquante
 * fois. Un message qui ne demande rien n'apparaît pas : ne pas cliquer ne
 * doit rien déclencher.
 */
export function actionsDemandees(
  messages: readonly MessageAvecCorps[],
): readonly ActionLue[] {
  return messages
    .map((m) => ({ m, action: actionDe(m.corps) }))
    .filter((x): x is { m: MessageAvecCorps; action: Action } => x.action !== null)
    .sort((a, b) => a.m.id - b.m.id)
    .map(({ m, action }) => ({
      messageId: m.id,
      auteurId: m.auteurId,
      auteurPseudo: m.auteurPseudo,
      action,
      mots: motsDuMessage(m.corps),
    }));
}

// ── les paniers de boutique ─────────────────────────────────────────

/** Un panier posé dans un message, rattaché à son auteur.
 *
 *  `panier` est le type du domaine moins le cas « aucun » : un message
 *  qui ne commande rien n'apparaît pas. Un bloc ILLISIBLE, lui, apparaît
 *  — c'est la distinction que l'en-tête de `domaine/panier.ts` pose
 *  exprès, et elle n'est pas théorique : « rater une commande, c'est un
 *  joueur qui attend des objets qui n'arriveront jamais ». */
export type PanierLu = {
  readonly messageId: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  /** `aucun` EST POSSIBLE DEPUIS LE 8 DÉCEMBRE : un message peut ne
   *  porter qu'une vente. */
  readonly panier: LecturePanier;
  readonly vente: LectureDeVente;
};

/**
 * Les paniers d'une liste de messages, dans l'ordre où ils ont été
 * postés.
 *
 * **Un par message au plus** — `panierDe` ne garde que le premier bloc,
 * et c'est la règle qui empêche de coller le bloc dix fois pour commander
 * dix fois. Un message sans bloc n'apparaît pas : ne pas cliquer ne doit
 * rien déclencher.
 *
 * L'ORDRE EST CONTRACTUEL, contrairement aux actions où il est un
 * confort : la relève avance son curseur message par message et s'arrête
 * au premier reçu qui ne part pas. Traiter le 15 552 avant le 15 551
 * perdrait le reçu du second pour toujours.
 */
export function paniersPoses(
  messages: readonly MessageAvecCorps[],
): readonly PanierLu[] {
  return messages
    .map((m) => ({ m, panier: panierDe(m.corps), vente: venteDe(m.corps) }))
    //  AU MOINS UNE DES DEUX. Depuis le 8 décembre, le sujet de la
    //  boutique a deux rayons et un message peut porter l'un, l'autre,
    //  ou les deux. Ne garder que ceux qui ont un panier laisserait
    //  les ventes sans réponse, et le curseur passerait dessus.
    .filter((x) => x.panier.type !== "aucun" || x.vente.type !== "aucune")
    .sort((a, b) => a.m.id - b.m.id)
    .map(({ m, panier, vente }) => ({
      messageId: m.id,
      auteurId: m.auteurId,
      auteurPseudo: m.auteurPseudo,
      panier,
      vente,
    }));
}
