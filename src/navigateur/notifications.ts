// ════════════════════════════════════════════════════════════════════
//  src/navigateur/notifications.ts
//
//  « Et un bloc de notif si quelqu'un a répondu a ma fiche de liens, à
//  mon rp. Et la possibilité de supprimer/cacher ça. » — 3 décembre.
//
//  ── AUCUNE DONNÉE NOUVELLE ──────────────────────────────────────────
//
//  Ce que le bloc annonce, l'onglet « Mes RP » le charge déjà : la
//  table `rp` porte le dernier auteur et le dernier message de chaque
//  sujet. La règle du carnet — « un seul appel au chargement » — tient
//  donc sans rien ajouter : le Dashboard lit les MÊMES lignes.
//
//  ── « A RÉPONDU », C'EST `etatVu` ───────────────────────────────────
//
//  Un RP où le dernier message n'est pas de moi est un RP où quelqu'un
//  a répondu. `tableau-des-rp.ts` sait déjà le dire, et il sait aussi
//  se taire : un RP mis en pause, clôturé ou prévu n'annonce rien —
//  c'est précisément ce qu'on voulait en le rangeant là.
//
//  LA FICHE DE LIENS N'OBÉIT PAS À CES ÉTATS. Ce n'est pas un RP : on
//  ne la met pas en pause, et `etatVu` la verrait « solo » puisque
//  personne n'y écrit d'habitude. Une réponse sous une fiche de liens
//  est donc annoncée dès qu'elle n'est pas de son auteur.
//
//  ── CE QU'ON ÉCARTE, ET CE QUI REVIENT ──────────────────────────────
//
//  « la possibilité de supprimer/cacher ça ». Écarter une nouvelle
//  range SON MESSAGE, pas son sujet : si quelqu'un répond encore, le
//  numéro change et la nouvelle revient. Ranger le sujet ferait taire
//  le RP pour toujours, et personne ne penserait à le réveiller.
// ════════════════════════════════════════════════════════════════════

import { adresseDuSujet, etatVu, type LigneDeRp } from "./tableau-des-rp.ts";
import { FORUM_DES_FICHES } from "./fiche-de-liens.ts";

/** Ce qu'il faut d'un sujet pour l'annoncer, et rien de plus.
 *
 *  DEUX SOURCES, UNE SEULE FORME : `carnet()` en descend une liste
 *  amputée au chargement (0109), et l'onglet « Mes RP » en a des
 *  entières quand il s'ouvre. Les deux passent ici. */
export type SujetQuiARepondu = Pick<
  LigneDeRp,
  "sujetId" | "titre" | "forumId" | "dernierLe" | "dernierMessage" | "dernierAuteur" | "etat"
>;

/** Le forum des répertoires et des fiches de liens.
 *
 *  IL VIENT DE `fiche-de-liens.ts`, qui est le module de la fiche : un
 *  numéro écrit à deux endroits finit par être deux numéros. Il n'est
 *  pas non plus dans `forums.json`, et c'est voulu — ce fichier-là ne
 *  range que les forums de RP hors carte, pour poser un tag. Celui-ci
 *  n'est pas un lieu, c'est une destination. */
export { FORUM_DES_FICHES } from "./fiche-de-liens.ts";

export type QuoiDeNeuf = "rp" | "fiche";

export interface Nouvelle {
  readonly sujetId: number;
  readonly titre: string;
  readonly quoi: QuoiDeNeuf;
  /** Qui a écrit le dernier message. Jamais vide : une ligne sans
   *  auteur n'est pas une réponse. */
  readonly qui: string;
  readonly quand: string | null;
  readonly adresse: string;
  /** Ce qu'on range quand on l'écarte. Il porte le numéro du message,
   *  donc la réponse SUIVANTE rallume la nouvelle. */
  readonly clef: string;
}

/** `t1028#15900`, ou `t1028` quand la ligne n'a pas de numéro de
 *  message — une table remplie avant la 0059 en a. */
export function clefDeLaNouvelle(l: SujetQuiARepondu): string {
  return l.dernierMessage === null ? `t${l.sujetId}` : `t${l.sujetId}#${l.dernierMessage}`;
}

function cestUneReponse(l: SujetQuiARepondu, monPseudo: string): boolean {
  const auteur = l.dernierAuteur.trim();
  if (auteur === "" || auteur === monPseudo.trim()) return false;
  if (l.forumId === FORUM_DES_FICHES) return true;
  return etatVu(l, monPseudo) === "a-moi";
}

/** Ce que le bloc annonce, du plus récent au plus ancien.
 *
 *  SANS DATE, À LA FIN : une ligne qui ne sait pas quand elle a bougé
 *  ne peut pas se mettre devant celles qui le savent. */
export function lesNouvelles(
  lignes: readonly SujetQuiARepondu[],
  monPseudo: string,
  ecartees: ReadonlySet<string> = new Set(),
): Nouvelle[] {
  return lignes
    .filter((l) => cestUneReponse(l, monPseudo))
    .map((l): Nouvelle => ({
      sujetId: l.sujetId,
      titre: l.titre,
      quoi: l.forumId === FORUM_DES_FICHES ? "fiche" : "rp",
      qui: l.dernierAuteur.trim(),
      quand: l.dernierLe,
      adresse: adresseDuSujet(l.sujetId, l.dernierMessage),
      clef: clefDeLaNouvelle(l),
    }))
    .filter((n) => !ecartees.has(n.clef))
    .sort((a, b) => {
      if (a.quand === null && b.quand === null) return a.sujetId - b.sujetId;
      if (a.quand === null) return 1;
      if (b.quand === null) return -1;
      return b.quand.localeCompare(a.quand);
    });
}

/** La phrase du bloc. Elle dit COMBIEN, parce que c'est la seule chose
 *  qu'on ne lit pas déjà dans la liste en dessous. */
export function phraseDesNouvelles(nouvelles: readonly Nouvelle[]): string {
  const n = nouvelles.length;
  if (n === 0) return "";
  const fiches = nouvelles.filter((x) => x.quoi === "fiche").length;
  const rp = n - fiches;
  const bouts: string[] = [];
  if (rp > 0) bouts.push(rp > 1 ? `${rp} RP` : "1 RP");
  if (fiches > 0) bouts.push(fiches > 1 ? `${fiches} fiches de liens` : "ta fiche de liens");
  return `On t'a répondu : ${bouts.join(" et ")}.`;
}

/*  ── CE QU'ON RANGE, ET OÙ ──────────────────────────────────────────
    Dans le navigateur, pas dans la base : une nouvelle écartée est un
    geste d'écran, et le faire voyager d'un appareil à l'autre
    demanderait une table, une politique et une migration pour cacher
    une ligne.

    UNE SEULE CLEF, et pas une seconde pour « le bloc est caché » :
    « Cacher ce bloc » écarte les nouvelles qu'il montre, donc il
    revient de lui-même à la réponse suivante. Un réglage qui éteint
    les nouvelles pour toujours se pose un soir de ménage et se paie
    trois semaines plus tard. */
export const CLE_ECARTEES = "wm.notifs.ecartees";

/** Les clefs rangées, relues. Une valeur abîmée rend un ensemble vide
 *  plutôt que de faire tomber le Dashboard. */
export function ecarteesDepuis(brut: string | null): Set<string> {
  if (brut === null || brut.trim() === "") return new Set();
  return new Set(brut.split(" ").map((m) => m.trim()).filter((m) => m !== ""));
}

/** Au plus cent : la liste ne sert qu'à taire ce qu'on a déjà vu, et
 *  une clef porte un numéro de message qui ne reviendra jamais. */
export const ECARTEES_GARDEES = 100;

export function texteDesEcartees(clefs: Iterable<string>): string {
  return [...clefs].slice(-ECARTEES_GARDEES).join(" ");
}
