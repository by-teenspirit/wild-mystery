/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/mon-combat.ts
//
//  COUVERT PAR : outils/barre.mjs — la barre bascule en combat, sert
//  les cinq boutons, et un sujet sans combat garde les quatre autres.
//
//  Le combat ouvert du sujet, lu avec le laissez-passer du joueur.
//
//  ── POURQUOI LE LAISSEZ-PASSER ET PAS LA CLÉ DE CARNET ──────────────
//
//  `mon_combat` rend l'ÉQUIPE et le SAC. C'est privé, donc il faut une
//  identité — et sur une page de sujet, l'identité du joueur est son
//  laissez-passer : `appelerAvecLeJeton` met son jeton dans
//  `Authorization`, PostgreSQL voit `authenticated`, et
//  `joueur_courant()` rend son identifiant. C'est ce que les neuf
//  politiques de lecture utilisent depuis la `0001`.
//
//  La clé de carnet, elle, sert aux politiques des tables que la relève
//  lit. Deux chemins d'identification pour la même question seraient
//  deux façons de se tromper.
//
//  ── SILENCE SUR TOUT REFUS ──────────────────────────────────────────
//
//  Même règle que `dex-du-joueur.ts` : cette lecture est un BONUS sur
//  une page publique. Pas de laissez-passer, pas de réseau, pas de
//  combat — la barre sert ses quatre boutons habituels et personne ne
//  lit une phrase sur un combat qu'il n'a pas. Les refus partent dans
//  la console et nulle part ailleurs.
// ════════════════════════════════════════════════════════════════════

import { type ConfigSupabase } from "./registre.ts";
import { avecLeLaissez, type Rouages } from "./laissez-utilisable.ts";
import { lireUnDouble } from "../supabase/duels.ts";
import type { DonneesDeCombat } from "./barre-d-actions.ts";

export type { Rouages };

function nombre(o: Record<string, unknown>, clef: string): number | null {
  const v = o[clef];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Ce que la barre affiche, relu depuis la réponse.
 *
 *  ON RELIT, ET ON REND `null` AU PREMIER MANQUE. Un menu qui
 *  afficherait « undefined — undefined, undefined » est pire qu'un
 *  menu absent : le joueur cliquerait, enverrait un bloc abîmé, et la
 *  relève le refuserait sans qu'il comprenne pourquoi. */
export function lireMonCombat(brut: unknown): DonneesDeCombat | null {
  if (brut === null || typeof brut !== "object") return null;
  const o = brut as Record<string, unknown>;

  const capacites: DonneesDeCombat["capacites"][number][] = [];
  for (const c of Array.isArray(o.capacites) ? o.capacites : []) {
    const k = c as Record<string, unknown>;
    const id = nombre(k, "id");
    const puissance = nombre(k, "puissance");
    if (id === null || puissance === null) return null;
    if (typeof k.nom !== "string" || typeof k.type !== "string") return null;
    capacites.push({ id, nom: k.nom, type: k.type, puissance });
  }

  const equipe: DonneesDeCombat["equipe"][number][] = [];
  for (const m of Array.isArray(o.equipe) ? o.equipe : []) {
    const k = m as Record<string, unknown>;
    const pv = nombre(k, "pv");
    const pvMax = nombre(k, "pvMax");
    if (pv === null || pvMax === null || typeof k.nom !== "string") return null;
    equipe.push({
      //  LA CASE PEUT ÊTRE NULLE : la base l'autorise, et la barre
      //  laisse ces Pokémon hors du menu — on ne clique pas sur une
      //  case qui n'a pas de numéro.
      position: nombre(k, "position"),
      nom: k.nom,
      surnom: typeof k.surnom === "string" && k.surnom.trim() !== "" ? k.surnom : null,
      pv,
      pvMax,
      combat: k.combat === true,
    });
  }

  const sac: DonneesDeCombat["sac"][number][] = [];
  for (const x of Array.isArray(o.sac) ? o.sac : []) {
    const k = x as Record<string, unknown>;
    const objetId = nombre(k, "objetId");
    const quantite = nombre(k, "quantite");
    if (objetId === null || quantite === null) return null;
    if (typeof k.nom !== "string" || typeof k.famille !== "string") return null;
    sac.push({ objetId, nom: k.nom, famille: k.famille, quantite });
  }

  //  ── CE QUI DÉCIDE DU JEU DE BOUTONS ───────────────────────────────
  //
  //  Trois champs rendus par la `0062`, et tous les trois FACULTATIFS :
  //  une base d'avant cette migration n'en rend aucun, et l'absence se
  //  lit comme un combat sauvage — le cas qui marchait.
  //
  //  `aMoi` NE VAUT `false` QU'ÉCRIT NOIR SUR BLANC. Un champ manquant
  //  ou abîmé laisserait croire au joueur qu'il attend son tour, dans
  //  un combat où personne ne frappera jamais à sa place.
  const genre = o.genre === "duel" ? "duel" : o.genre === "sauvage" ? "sauvage" : undefined;
  const aMoi = o.aMoi === false ? false : o.aMoi === true ? true : undefined;
  const adverse = typeof o.adverse === "string" && o.adverse.trim() !== "" ? o.adverse : null;

  return { genre, aMoi, adverse, capacites, equipe, sac };
}

/** Le combat ouvert du sujet, ou `null`.
 *
 *  `null` couvre tout : pas de laissez-passer, réseau en panne, aucun
 *  combat, ou un combat qui n'est pas le sien — la base rend `null`
 *  dans ce dernier cas, et c'est elle qui tranche, pas nous. */
/** Le 2v2, ou null. Une réponse abîmée vaut une absence. */
export function lireMonDouble(brut: unknown): DonneesDeCombat["double"] | null {
  try {
    const d = lireUnDouble(brut);
    if (d === null) return null;
    const cote = (brut as Record<string, unknown>).monCote;
    return cote === "joueur" || cote === "adverse" ? { ...d, monCote: cote } : null;
  } catch {
    return null;
  }
}

export async function monCombat(
  sujetId: number,
  acces: ConfigSupabase,
  r: Rouages = {},
): Promise<DonneesDeCombat | null> {
  const combat = lireMonCombat(await avecLeLaissez(acces, "mon_combat", { sujetId }, r));
  if (combat === null || combat.genre !== "duel") return combat;
  //  UN DUEL PEUT ÊTRE EN 2V2 (0178). La seconde lecture ne part que
  //  dans ce cas ; en panne, la barre garde le jeu du 1v1, que la relève
  //  refuse en disant pourquoi.
  const brut = await avecLeLaissez(acces, "mon_double", { sujetId }, r);
  const double = lireMonDouble(brut);
  return double === null ? combat : { ...combat, double };
}
