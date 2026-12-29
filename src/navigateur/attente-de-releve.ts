// ════════════════════════════════════════════════════════════════════
//  src/navigateur/attente-de-releve.ts
//
//  QUEL MESSAGE ATTEND UNE RÉPONSE, ET LEQUEL N'ATTEND RIEN ?
//
//  Pur : aucun DOM, aucune horloge. Le compte à rebours lui-même est
//  dans `domaine/horaire-de-releve.ts` ; ici on décide seulement s'il y
//  a lieu d'en afficher un.
//
//  ── LA RÈGLE, ET POURQUOI ELLE EST SI ÉTROITE ───────────────────────
//
//  « Seulement quand on vient de poster un message qui attend une
//  réaction » — 11 décembre. Un compteur permanent serait du bruit : il
//  tournerait sur les mille sujets où il ne se passe rien, et on
//  cesserait de le voir au moment précis où il sert.
//
//  Quatre conditions, toutes nécessaires :
//
//  1 · C'EST LE DERNIER MESSAGE DU SUJET. Dès que la relève répond, sa
//      réponse devient le dernier message et le compteur disparaît tout
//      seul — sans qu'on ait à deviner quelle réponse va avec quelle
//      demande, ce qui serait faux dès que deux joueurs postent coup
//      sur coup.
//  2 · IL EST DE MOI. Attendre à la place d'un autre n'apprend rien, et
//      afficher un compte à rebours sur le message de quelqu'un d'autre
//      donnerait l'impression qu'on le surveille.
//  3 · IL PORTE UN MARQUEUR QUI APPELLE UNE RÉACTION. Un message de RP
//      ordinaire n'attend rien de la relève.
//  4 · CE N'EST PAS UNE RÉPONSE DE LA RELÈVE. Ses bilans portent
//      `[[WM:…]]`, qui commence comme les autres : sans ce quatrième
//      point, le compteur se rallumerait sous chaque bilan, pour
//      annoncer une réponse à une réponse.
//
//  ── LES SIX MARQUEURS QUI ATTENDENT ─────────────────────────────────
//
//  · `[[WM-ACTION:<verbe>]]`  — fouiller, combattre, clôturer…
//  · `[[WM-FOSSILE:…]]`       — le panier du laboratoire
//  · `[[WM-PANIER:…]]`        — le panier de la boutique
//  · `[[WM-REVENTE:…]]`       — le comptoir de rachat
//  · `[[WM-PENSION:…]]`       — le dépôt en pension
//  · `[[WM-CARNET:…]]`        — la réclamation d'un carnet
//  · `[[WM-PARTENAIRE:…]]`    — une demande de RP sur t311 (23 décembre)
//
//  Les six sont écrits par un bouton, jamais à la main, et les six
//  sont relus par une tâche de la relève. C'est ce qui les distingue
//  d'un `[[WM:…]]`, qui est une trace laissée APRÈS coup.
//
//  LE QUATRIÈME MANQUAIT, et le trou valait d'être noté : la demande
//  dit « boutique », et la boutique a DEUX rayons depuis le 8 décembre
//  — on achète et on vend dans la même réponse. `commandesDuSujet` les
//  lit tous les deux pour `ServirUneCommande` ; les séparer ici
//  n'aurait laissé sans compteur que la moitié des commandes, celle
//  qu'on remarque le moins.
//
//  ── ET LE CINQUIÈME MANQUAIT AUSSI (18 décembre) ────────────────────
//
//  « Il manque le compte à rebours dans ce sujet quand je poste. »
//  `WM-PENSION` était né la veille et n'avait été déclaré qu'à moitié :
//  ni ici, ni dans le masquage de `adaptateurs/navigateur/marqueurs.ts`
//  — où il sortait donc en clair sous le message.
//
//  TROISIÈME OUBLI DU MÊME GENRE EN UN JOUR, après `pNN` et le
//  laissez-passer. La règle 52 du garde-fou le refuse maintenant : une
//  famille écrite par un bouton doit être connue du masquage ET du
//  compte à rebours.
// ════════════════════════════════════════════════════════════════════

/** Ce qu'il faut savoir d'un message pour décider. Volontairement
 *  pauvre : le DOM reste de l'autre côté. */
export type MessageVu = {
  readonly id: number;
  readonly auteurId: number;
  /** Le corps du message, tel qu'il est servi. On y cherche des
   *  marqueurs, on n'en interprète pas le contenu. */
  readonly corps: string;
};

/*  L'ORDRE DE L'ALTERNATIVE COMPTE. `WM-ACTION` et `WM-FOSSILE` d'abord :
    `\[\[WM:` correspondrait au début de `[[WM-ACTION:` si on le mettait
    en tête, et un message d'action passerait pour un bilan. C'est la
    même précaution que dans `adaptateurs/navigateur/marqueurs.ts`, et
    pour la même raison.

    `valider` N'ATTEND RIEN : il marque une présentation validée, et le
    Maître du Jeu n'y répond pas (29 décembre, « pourquoi en dessous y'a
    marqué que le MJ va passer ? »). */
const EN_ATTENTE =
  /\[\[WM-ACTION:(?!valider\])[^\]]*\]\]|\[\[WM-CARNET:[^\]]*\]\]|\[\[WM-FOSSILE:[^\]]*\]\]|\[\[WM-MARCHE:[^\]]*\]\]|\[\[WM-MIRACLE:[^\]]*\]\]|\[\[WM-PANIER:[^\]]*\]\]|\[\[WM-PARTENAIRE:[^\]]*\]\]|\[\[WM-REFUGE:[^\]]*\]\]|\[\[WM-OEUF:[^\]]*\]\]|\[\[WM-PENSION:[^\]]*\]\]|\[\[WM-REPRISE:[^\]]*\]\]|\[\[WM-REVENTE:[^\]]*\]\]/;

/** Le marqueur que la relève pose au bas de ses propres messages. */
const REPONSE_DE_LA_RELEVE = /\[\[WM:[A-Za-z0-9_-]+:[A-Z0-9-]+\]\]/;

/** Vrai si ce corps de message appelle une réaction de la relève. */
export function attendUneReaction(corps: string): boolean {
  if (REPONSE_DE_LA_RELEVE.test(corps)) return false;
  return EN_ATTENTE.test(corps);
}

/** L'identifiant du message qui attend, ou `null` s'il n'y en a pas.
 *
 *  `messages` est la liste du sujet dans l'ordre d'affichage. On ne
 *  regarde que le dernier : voir plus loin obligerait à apparier chaque
 *  demande à sa réponse, et la relève ne garantit pas de répondre dans
 *  l'ordre où elle a lu. */
export function messageQuiAttend(
  messages: readonly MessageVu[],
  moi: number | null,
): number | null {
  if (moi === null || messages.length === 0) return null;
  const dernier = messages[messages.length - 1];
  if (dernier.auteurId !== moi) return null;
  return attendUneReaction(dernier.corps) ? dernier.id : null;
}
