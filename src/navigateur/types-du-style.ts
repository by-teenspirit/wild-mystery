// ════════════════════════════════════════════════════════════════════
//  src/navigateur/types-du-style.ts
//
//  Les étiquettes de type suivent le style de sprites du joueur.
//
//  « est-ce que tu peux modifier les types et les mettre et que ça
//  corresponde à la génération » — Callista, 29 décembre. Puis, à la
//  question de la langue : « normalement, elles existent toutes en
//  français aussi ». Elles existent : ce sont celles des jeux français,
//  relevées sur Poképédia (`img/types-fr/`).
//
//  ── CE QUI MANQUE, ET CE QU'ON MET À LA PLACE ───────────────────────
//
//  Poképédia n'a pas les étiquettes françaises de Diamant/Perle/Platine
//  ni de HeartGold/SoulSilver, et les jeux de première et deuxième
//  génération n'en avaient pas du tout. Choix validé le 29 décembre :
//  la gen 2 prend celles de Rubis/Saphir, la gen 4 celles de Noir/Blanc.
//  La Fée, née en sixième génération, prend celle de X/Y partout où le
//  jeu ne l'a pas — c'est la feuille qui s'en charge.
//
//  PURE : ni DOM, ni réseau.
// ════════════════════════════════════════════════════════════════════

import type { StyleDeSprite } from "./sprites.ts";

/** Les jeux dont on a les étiquettes, par leur sigle de Poképédia. */
export const JEUX_DES_TYPES = ["rfvf", "rs", "nb", "xy", "sl", "eb", "ev"] as const;

export type JeuDesTypes = typeof JEUX_DES_TYPES[number];

/** Le jeu dont un style prend les étiquettes. */
export const JEU_DU_STYLE: Readonly<Record<StyleDeSprite, JeuDesTypes>> = {
  //  LE STYLE DU FORUM vient de Soleil/Lune et Ultra-Soleil/Ultra-Lune,
  //  qui ont la même étiquette.
  forum: "sl",
  //  RÉTRO : les sprites de Noir/Blanc.
  retro: "nb",
  //  GBA/DS : la planche de Rubis/Saphir/Émeraude.
  "gba-ds": "rs",
  //  ROUGE/BLEU n'avaient pas d'étiquette : celle de leur remake.
  gen1: "rfvf",
  gen2: "rs",
  gen3: "rs",
  gen4: "nb",
  gen6: "xy",
  gen9: "ev",
  //  SHOWDOWN dessine dans le style d'Épée/Bouclier.
  showdown: "eb",
};

/** Le jeu des étiquettes pour un style, ou celui du forum pour un style
 *  qu'on ne connaît pas (une préférence rangée par une version future). */
export function jeuDesTypes(style: string): JeuDesTypes {
  return (JEU_DU_STYLE as Record<string, JeuDesTypes>)[style] ?? JEU_DU_STYLE.forum;
}
