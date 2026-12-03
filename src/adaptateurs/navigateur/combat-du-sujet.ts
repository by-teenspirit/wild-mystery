/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/combat-du-sujet.ts
//
//  COUVERT PAR : combat-du-sujet.test.ts pour la lecture, et
//  outils/barre.mjs pour ce que la barre en fait.
//
//  « Y a-t-il un combat ouvert dans ce sujet ? » — SANS IDENTITÉ.
//
//  ── POURQUOI UNE SECONDE LECTURE À CÔTÉ DE `mon_combat` ─────────────
//
//  `mon_combat` rend l'équipe et le sac, donc il demande le
//  laissez-passer. La barre s'en servait aussi pour SAVOIR s'il y
//  avait un combat — et le jour où le laissez-passer manquait, elle
//  n'affichait pas « Fuir ». Un combat ouvert devenait une impasse :
//  chaque nouvelle demande se faisait refuser, la carte revenait, et
//  rien dans la page ne permettait d'en sortir.
//
//  LES DEUX QUESTIONS SONT DISTINCTES, et une seule est privée :
//
//    · « un combat tourne-t-il ici ? »  — déjà affiché dans le sujet,
//                                         donc public ;
//    · « avec quoi peux-tu agir ? »     — son sac, donc privé.
//
//  `combat_du_sujet` répond à la première, elle est accordée à `anon`
//  depuis la `0047`, et son commentaire disait déjà à quoi elle
//  servait : « sert à la barre d'actions pour choisir ses boutons ».
//  C'est le branchement qui manquait, pas la fonction.
//
//  ── CE QU'ON N'EN GARDE PAS ─────────────────────────────────────────
//
//  La fonction rend aussi l'espèce, les PV et le tour. Rien ici n'en a
//  besoin : la carte du Maître du Jeu les affiche déjà dans le sujet,
//  et les recopier dans la barre ferait deux endroits à tenir
//  d'accord. On ne garde que l'identifiant — la preuve qu'un combat
//  est là.
//
//  ── SILENCE SUR TOUT REFUS ──────────────────────────────────────────
//
//  Même règle que `mon-combat.ts` : réseau en panne, refus de la base,
//  réponse vide — `null`, et la barre garde ses boutons habituels.
// ════════════════════════════════════════════════════════════════════

import { type ConfigSupabase } from "./registre.ts";

/** Ce qu'on retient : un combat est ouvert ici, lequel, et de quel
 *  genre.
 *
 *  ── LE GENRE EST ARRIVÉ LE 23 NOVEMBRE, ET IL SERT À NE RIEN FAIRE ──
 *
 *  Un combat SAUVAGE fait basculer la barre même sans lecture privée,
 *  pour que « Fuir » reste atteignable. UN DUEL ENTRE DEUX AUTRES
 *  JOUEURS, non : celui qui passe n'a rien à y faire, et renoncer
 *  demande la main de toute façon (0061).
 *
 *  Sans le genre, les deux se ressemblaient — et la barre proposait à
 *  un lecteur de passage d'abandonner un duel qui n'était pas le sien.
 *
 *  `genre` RESTE FACULTATIF : une base d'avant la 0062 ne le rend pas,
 *  et l'absence se lit comme un sauvage — le cas qui marchait. */
export type CombatOuvert = {
  readonly combatId: string;
  readonly genre?: "sauvage" | "duel";
};

/** Le compte Forumactif dont on veut le combat.
 *
 *  ── POURQUOI IL EST ICI, DANS UNE LECTURE SANS IDENTITÉ ────────────
 *
 *  « Je me suis trompée de compte, j'ai répondu avec Arceus. Ça veut
 *  dire que quand un combat est ouvert, tu ne fais pas en fonction du
 *  compte avec lequel on est connecté. » — 3 décembre.
 *
 *  Cette lecture-ci n'a pas de laissez-passer : c'est tout son
 *  intérêt, elle répond même quand le carnet n'est pas relié. Elle ne
 *  savait donc pas qui demandait, et depuis que le sujet peut porter
 *  PLUSIEURS combats (0098), « le » combat du sujet ne veut plus rien
 *  dire.
 *
 *  LE NUMÉRO DE COMPTE N'EST PAS UN SECRET et ne sert pas de preuve :
 *  il est dans chaque lien de profil du sujet, et la carte du Maître
 *  du Jeu nomme déjà le dresseur. Il ne donne accès à rien — il
 *  CHOISIT, parmi des combats déjà affichés dans la page, celui dont
 *  la barre doit parler. Tout ce qui agit passe, lui, par le
 *  laissez-passer.
 *
 *  `null` RESTE PERMIS : page lue par un visiteur déconnecté. La base
 *  rend alors le plus récent, ce qui était le comportement d'avant. */
export type Compte = number | null;

/** Relit la réponse, et rend `null` au premier doute.
 *
 *  `combatId` EST LA SEULE CHOSE EXIGÉE. La fonction SQL rend `null`
 *  quand aucun combat n'est ouvert — mais une réponse abîmée, elle,
 *  pourrait être un objet sans identifiant, et un combat sans
 *  identifiant n'est pas un combat. */
export function lireLeCombatDuSujet(brut: unknown): CombatOuvert | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;
  const id = o.combatId;
  if (typeof id !== "string" || id.trim() === "") return null;
  //  UN GENRE QU'ON NE RECONNAÎT PAS EST LAISSÉ DE CÔTÉ, et il se lira
  //  comme un sauvage. C'est le bon défaut : il donne les boutons, et
  //  un combat ouvert sans boutons est une impasse.
  const genre = o.genre === "duel" ? "duel" : o.genre === "sauvage" ? "sauvage" : undefined;
  return genre === undefined ? { combatId: id } : { combatId: id, genre };
}

type Appel = (url: string, init: RequestInit) => Promise<unknown>;

/** Le combat ouvert du sujet, lu avec la clé publiable et rien
 *  d'autre.
 *
 *  PAS DE `credentials`, PAS DE JETON PERSONNEL. C'est une lecture
 *  publique : l'ajouter ferait croire que la réponse dépend de qui
 *  demande, et elle n'en dépend pas. */
export async function combatDuSujet(
  sujetId: number,
  acces: ConfigSupabase,
  appeler: Appel = (url, init) => fetch(url, init),
  forumUserId: Compte = null,
): Promise<CombatOuvert | null> {
  try {
    const reponse = await appeler(`${acces.url}/rest/v1/rpc/combat_du_sujet`, {
      method: "POST",
      credentials: "omit",
      headers: {
        "apikey": acces.clePubliable,
        "Authorization": `Bearer ${acces.clePubliable}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      //  LA CLÉ N'EST POSÉE QUE SI ON A UN COMPTE. Un `forumUserId:
      //  null` et une clé absente disent la même chose à la base —
      //  `nullif(p->>'forumUserId', '')` les traite pareil — mais une
      //  clé absente dit aussi la vérité à qui relit le trafic : on
      //  ne demande pas pour quelqu'un.
      body: JSON.stringify({
        p: forumUserId === null ? { sujetId } : { sujetId, forumUserId },
      }),
    });
    if (!(reponse instanceof Response)) return lireLeCombatDuSujet(reponse);
    if (!reponse.ok) return null;
    return lireLeCombatDuSujet(await reponse.json());
  } catch (e) {
    console.warn("wild-mystery : combat_du_sujet", e);
    return null;
  }
}
