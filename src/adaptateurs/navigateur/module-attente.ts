/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-attente.ts
//
//  COUVERT PAR : outils/attente.mjs
//
//  « Chaque fois qu'on appelle (fouille, combat ou autre), la relève
//  passe toutes les cinq minutes. Ce serait bien d'indiquer un compteur
//  de quand va passer la prochaine relève pour les joueurs. Mais
//  seulement quand on vient de poster un message qui attend une
//  réaction dans la zone (boutique, fossile, zone sauvage) » —
//  11 décembre.
//
//  ── CE QUE CE FICHIER FAIT, ET CE QU'IL NE DÉCIDE PAS ───────────────
//
//  Il lit le DOM, pose une ligne, et la fait battre. Les deux décisions
//  sont ailleurs, et testées sans navigateur :
//
//  · `domaine/horaire-de-releve.ts` — quand passe le prochain tour, et
//    comment le dire en français ;
//  · `navigateur/attente-de-releve.ts` — quel message attend une
//    réponse, et lequel n'attend rien.
//
//  ── POURQUOI LA LIGNE VIT DANS LE MESSAGE ───────────────────────────
//
//  Et non en haut de page, ni dans un coin flottant. Ce qui attend,
//  c'est CE message-là : la ligne posée juste dessous répond à la
//  question là où elle se pose. Un bandeau en tête de sujet obligerait
//  le joueur à faire le lien lui-même, et resterait affiché pendant
//  qu'il relit le début du sujet, où il ne veut rien savoir du cron.
//
//  ── LE COMPTEUR SE RATTRAPE TOUT SEUL ───────────────────────────────
//
//  À zéro, on dit que le passage a lieu, on le laisse affiché quelques
//  secondes, puis on repart sur le tour suivant. Deux raisons :
//
//  · LA RELÈVE MET DU TEMPS À TRAVAILLER. 08:00:05, 08:05:06 au
//    journal : le message arrive après le zéro, et annoncer
//    « maintenant » puis se taire ferait croire à une panne.
//  · UN TOUR PEUT NE RIEN RENDRE. Une tâche en échec, un verrou déjà
//    pris, et la réponse glisse au tour d'après. Un compteur figé sur
//    « maintenant » mentirait pour toujours ; celui-ci repart, et dit
//    la vérité au tour suivant.
//
//  Quand la réponse arrive, c'est elle qui devient le dernier message
//  du sujet — et `module-reveil.ts` recharge la page. La ligne
//  disparaît donc d'elle-même, sans qu'on ait à deviner quelle réponse
//  va avec quelle demande.
//
//  ── LE TEXTE EST DE CALLISTA ────────────────────────────────────────
//
//  « Le Maître du Jeu passera dans ton sujet dans X » — sa phrase,
//  mot pour mot. La seconde n'en change que le temps du verbe.
//
//  Les deux sont réunies dans `PHRASES`, et c'est le seul endroit où
//  elles existent : ni les tests ni le harnais ne les recopient. Une
//  réécriture est donc une seule modification, et personne n'a à
//  retaper sa prose ailleurs pour qu'un contrôle continue de passer.
// ════════════════════════════════════════════════════════════════════

import { direLeRestant, prochaineReleve } from "../../domaine/horaire-de-releve.ts";
import { messageQuiAttend, type MessageVu } from "../../navigateur/attente-de-releve.ts";

/** Les deux phrases affichées. À reformuler librement : rien d'autre
 *  ne les lit. */
export const PHRASES = {
  avant: (restant: string) => `Le Maître du Jeu passera dans ton sujet dans ${restant}.`,
  //  LES DEUX SONT DE CALLISTA, mot pour mot. Seule la majuscule
  //  d'ouverture est de moi : elle l'a écrite en bas de casse dans une
  //  phrase de chat, et la première est capitale.
  apres: "Le Maître du Jeu est passé dans ton sujet. S'il n'est pas intervenu, " +
    "n'hésite pas à prévenir le staff.",
  //  AU MARCHÉ, LE SILENCE EST UNE BONNE NOUVELLE : une annonce entre au
  //  tableau sans qu'il réponde (23 décembre).
  marche: "Le Maître du Jeu est passé. Recharge la page pour voir où ça en est.",
};

/** Le battement. Une seconde, parce que les secondes sont affichées. */
const BATTEMENT = 1000;

/** Les messages de la page, dans l'ordre d'affichage.
 *
 *  ── LES MARQUEURS, PAS LE TEXTE ─────────────────────────────────────
 *
 *  `marqueurs.ts` tourne avant et remplace chaque `[[WM-…]]` par un
 *  `<span class="wm-marqueur" hidden>`. Le `textContent` du corps ne
 *  les contient donc plus, et chercher dedans ne trouverait jamais
 *  rien.
 *
 *  On recolle donc les marqueurs masqués, et eux seuls : c'est ce que
 *  `attendUneReaction` lit, et ça évite de parcourir tout le texte d'un
 *  message de RP pour y chercher deux crochets.
 *
 *  ── L'AUTEUR SE LIT DANS SON LIEN DE PROFIL ─────────────────────────
 *
 *  `<a href="/u4">` dans `.postprofile-name`. Pas le pseudo : il est
 *  décoré par `module-mention.ts`, qui y colle un bouton « @ » — le
 *  défaut du 23 novembre, où une comparaison de pseudos ne pouvait plus
 *  jamais réussir. Un numéro ne se décore pas. */
export function messagesDuSujet(doc: Document): MessageVu[] {
  const vus: MessageVu[] = [];
  for (const post of doc.querySelectorAll(".post")) {
    const correspond = /^p(\d+)$/.exec(post.id);
    if (correspond === null) continue;
    const lien = post.querySelector('.postprofile-name a[href*="/u"]');
    const auteur = /\/u(\d+)/.exec(lien?.getAttribute("href") ?? "");
    if (auteur === null) continue;
    vus.push({
      id: Number(correspond[1]),
      auteurId: Number(auteur[1]),
      corps: [...post.querySelectorAll(".wm-marqueur")]
        .map((m) => m.textContent ?? "")
        .join(" "),
    });
  }
  return vus;
}

type AvecDonnees = { _userdata?: { user_id?: unknown } };

/** Le numéro du membre qui regarde, ou `null`.
 *
 *  `_userdata.user_id` vaut -1 pour un invité, jamais `null` — la même
 *  remarque que dans `module-signalement.ts`, et la même conversion :
 *  un invité n'a rien posté, donc rien à attendre. */
export function moiDansLaPage(fenetre: Window | null): number | null {
  const donnees = (fenetre as unknown as AvecDonnees | null)?._userdata;
  const brut = donnees?.user_id;
  const numero = typeof brut === "number" ? brut : Number(brut);
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

export type DependancesDeLAttente = {
  readonly doc: Document;
  /** Pour les essais : remplace l'horloge. */
  readonly maintenant?: () => number;
  /** Pour les essais : remplace `setInterval`. */
  readonly battre?: (faire: () => void, pas: number) => number;
  /** Pour les essais : remplace `clearInterval`. */
  readonly arreter?: (battement: number) => void;
  /** Pour les essais : remplace `_userdata`. */
  readonly moi?: number | null;
};

/** Pose la ligne d'attente sous le dernier message, si et seulement si
 *  ce message est de moi et attend une réaction de la relève.
 *
 *  Rend de quoi arrêter le battement, ou `null` si rien n'a été posé —
 *  ce qui est le cas sur la très grande majorité des pages. */
export function poserLAttenteDeReleve(
  d: DependancesDeLAttente,
): (() => void) | null {
  const moi = d.moi !== undefined ? d.moi : moiDansLaPage(d.doc.defaultView);
  const quiAttend = messageQuiAttend(messagesDuSujet(d.doc), moi);
  if (quiAttend === null) return null;

  const post = d.doc.getElementById(`p${quiAttend}`);
  const corps = post?.querySelector(".postbody");
  if (corps === null || corps === undefined) return null;

  //  DÉJÀ POSÉE : ce module peut être rappelé après un rechargement
  //  partiel, et deux lignes qui battent côte à côte seraient le genre
  //  de défaut qu'on ne remarque qu'en production.
  const dejaLa = corps.querySelector(".wm-attente");
  if (dejaLa !== null) return null;

  const horloge = d.maintenant ?? (() => Date.now());
  const battre = d.battre ??
    ((faire: () => void, pas: number) => setInterval(faire, pas) as unknown as number);
  const arreter = d.arreter ?? ((b: number) => clearInterval(b));

  const ligne = d.doc.createElement("p");
  ligne.className = "wm-attente";
  //  `role="status"` ET `aria-live="polite"` : un lecteur d'écran
  //  annonce le changement sans couper ce qu'il est en train de lire.
  //  Sans ça, le compteur ne serait lu par personne — ou, pire, lu à
  //  chaque seconde.
  ligne.setAttribute("role", "status");
  ligne.setAttribute("aria-live", "polite");
  const texte = d.doc.createElement("span");
  texte.className = "wm-attente__texte";
  ligne.appendChild(texte);
  corps.appendChild(ligne);

  const cible = prochaineReleve(horloge());
  let fini = false;

  function dire(): void {
    if (fini) return;
    const reste = cible - horloge();
    if (reste > 0) {
      texte.textContent = PHRASES.avant(direLeRestant(reste));
      return;
    }
    //  ── À ZÉRO, LA LIGNE S'ARRÊTE LÀ ────────────────────────────────
    //
    //  Elle repartait sur le tour suivant jusqu'au 14 décembre, et la
    //  phrase d'alors le permettait : « La relève passe. La réponse
    //  arrive dans un instant. » disait d'attendre.
    //
    //  CELLE DE CALLISTA DIT AUTRE CHOSE. « Le Maître du Jeu EST PASSÉ
    //  dans ton sujet. S'il n'est pas intervenu, n'hésite pas à
    //  prévenir le staff. » C'est un constat et un conseil : repartir
    //  sur « passera dans 4 min 50 s » juste après reviendrait à dire
    //  au joueur d'attendre encore, alors qu'on vient de lui dire d'
    //  aller voir le staff.
    //
    //  ET LA LIGNE N'A PAS À VIVRE PLUS LONGTEMPS. Quand la réponse
    //  arrive, elle devient le dernier message du sujet et
    //  `module-reveil.ts` recharge la page : la ligne disparaît d'elle-
    //  même. Si elle reste, c'est précisément le cas que la phrase
    //  traite.
    texte.textContent = [...corps?.querySelectorAll(".wm-marqueur") ?? []]
        .some((m) => (m.textContent ?? "").includes("[[WM-MARCHE:"))
      ? PHRASES.marche
      : PHRASES.apres;
    ligne.classList.add("wm-attente--passe");
    fini = true;
    arreter(battement);
  }

  //  LE BATTEMENT EST DÉCLARÉ AVANT `dire()`, qui l'arrête lui-même à
  //  zéro. `let` et non `const` : la toute première lecture peut déjà
  //  être à zéro — un joueur qui poste à 09:04:59 —, et `dire()` doit
  //  pouvoir arrêter un battement qui n'existe pas encore sans lever.
  let battement = 0;

  //  ON DIT AVANT DE BATTRE : sinon la ligne reste vide une seconde,
  //  et une ligne vide qui apparaît sous un message ressemble à un
  //  défaut d'affichage.
  dire();
  if (!fini) battement = battre(dire, BATTEMENT);

  return () => {
    arreter(battement);
    ligne.remove();
  };
}
