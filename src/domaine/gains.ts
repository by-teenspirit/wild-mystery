// ════════════════════════════════════════════════════════════════════
//  src/domaine/gains.ts
//  Ce que rapportent un combat, une capture et une victoire.
//
//  COUCHE DOMAINE : des fonctions pures.
//
//  Callista, 26 décembre 2026 :
//    « Quand les pokémons combattent, toute l'équipe gagne de l'xp. Pas
//      seulement celui qui combat. »
//    « À chaque pokémon capturé, on gagne de l'xp et de l'argent. »
//    « À chaque pokémon battu, on gagne de l'xp et de l'argent. »
//
//  LES TROIS NOMBRES CI-DESSOUS SONT UNE PROPOSITION, elle n'en a pas
//  donné. Les changer se fait ici, en une ligne chacun.
// ════════════════════════════════════════════════════════════════════

import { experienceGagnee } from "./experience.ts";

/** La part de ceux qui regardent. La moitié, comme le Multi Exp des
 *  jeux : combattre doit rester le meilleur moyen de monter. */
export const PART_DE_L_EQUIPE = 0.5;

/** L'expérience d'une victoire ou d'une capture, par niveau du Pokémon
 *  d'en face : 50 pour un niveau 5, 300 pour un niveau 30. */
export const XP_PAR_NIVEAU = 10;

/** Les pokédollars, par niveau aussi : 20 ₽ au niveau 5, 120 au 30, 240
 *  au 60 — l'échelle d'une fouille aux trois paliers. */
export const POKEDOLLARS_PAR_NIVEAU = 4;

export type MembreQuiGagne = { readonly pokemonId: string; readonly niveau: number };

export type GainDExperience = {
  readonly type: "xp";
  readonly pokemonId: string;
  readonly gain: number;
};

/** Les pokédollars d'un Pokémon battu ou capturé. */
export function prime(niveau: number): number {
  return niveau * POKEDOLLARS_PAR_NIVEAU;
}

/**
 * L'expérience de chacun après un tour.
 *
 * LE COMBATTANT EST TOUJOURS LE PREMIER, et il ne compte qu'une fois
 * même s'il figure aussi dans l'équipe. Chacun gagne selon SON niveau :
 * le barème donne moins aux Pokémon déjà hauts.
 *
 * `vaincu` est le niveau du Pokémon battu ou capturé, `null` sinon.
 */
export function experienceDeLEquipe(
  degats: number,
  combattant: MembreQuiGagne | null,
  equipe: readonly MembreQuiGagne[],
  vaincu: number | null,
): readonly GainDExperience[] {
  const bonus = vaincu === null ? 0 : vaincu * XP_PAR_NIVEAU;
  const gains: GainDExperience[] = [];
  const verser = (m: MembreQuiGagne, part: number) => {
    const gain = Math.round((experienceGagnee(degats, m.niveau) + bonus) * part);
    if (gain > 0) gains.push({ type: "xp", pokemonId: m.pokemonId, gain });
  };
  if (combattant !== null) verser(combattant, 1);
  for (const m of equipe) {
    if (m.pokemonId !== combattant?.pokemonId) verser(m, PART_DE_L_EQUIPE);
  }
  return gains;
}
