// ════════════════════════════════════════════════════════════════════
//  src/navigateur/style-des-sprites.ts
//
//  Le style de sprites que le joueur choisit, appliqué à TOUT le forum.
//
//  « j'aimerai laisser la possibilité aux joueurs de choisir la version
//  des sprites qu'ils veulent afficher (et d'avoir un aperçu avec un
//  pokémon), pour tout le forum » — Callista, 22 décembre.
//
//  ── CE QUI EXISTAIT ─────────────────────────────────────────────────
//
//  Le réglage existait depuis octobre (`Preferences.styleDeSprite`),
//  mais aucun écran ne permettait de le choisir, et seuls quatre
//  modules le lisaient : la faune, le carnet, la carte de dresseur et
//  le combat. La pension, l'équipe du profil, les dépôts et les
//  messages du Maître du Jeu restaient en style forum, écrit en dur —
//  et ils ne peuvent pas faire autrement : un message posté est écrit
//  une fois, pour tout le monde (voir `src/application/sprite.ts`).
//
//  ── D'OÙ UNE RÉÉCRITURE, À LA LECTURE ───────────────────────────────
//
//  Plutôt que de faire lire le réglage à douze modules, on reconnaît
//  le sprite d'un Pokémon À SON ADRESSE, quel que soit le style dans
//  lequel il a été écrit, et on le remplace par celui du style choisi.
//  `Sprites.especeDe` avait été écrit pour ça le 2 octobre ; il ne
//  servait pas encore.
//
//  CE QU'ON NE TOUCHE PAS :
//    · le chromatique — l'éclat appartient à l'individu, pas au lecteur
//      (voir l'en-tête de `Sprites.adresse`) ;
//    · les objets, les illustrations officielles, les avatars ;
//    · l'animation : un sprite figé reste figé, un animé reste animé
//      si le style choisi l'est. C'est l'endroit qui en décide.
//
//  PURE : ni DOM, ni réseau.
// ════════════════════════════════════════════════════════════════════

import type { Sprites, StyleDeSprite } from "./sprites.ts";

/** Ce qu'on lit dans l'adresse d'un sprite de Pokémon. */
export type SpriteLu = { especeId: number; anime: boolean };

/** Les dossiers de sources que la carte de couverture utilise, et eux
 *  seuls : `other/official-artwork`, `other/home` ou `items` ne sont
 *  pas des sprites de style, et ne doivent pas être réécrits. */
const SOURCES =
  /\/sprites\/pokemon\/((?:versions\/[^?#]+?)|other\/showdown)\/(\d+)\.(gif|png)(?:[?#].*)?$/;
const FIGES = /\/assets\/sprites-figes\/(forum|retro|gba-ds)\/(\d+)\.png(?:[?#].*)?$/;

/** Le Pokémon et le mouvement d'une adresse de sprite, ou `null` si ce
 *  n'est pas un sprite de style (chromatique compris). */
export function lireLeSprite(adresse: string): SpriteLu | null {
  const f = FIGES.exec(adresse);
  if (f !== null) return { especeId: Number(f[2]), anime: false };
  const s = SOURCES.exec(adresse);
  if (s === null) return null;
  //  LE CHROMATIQUE RESTE CHROMATIQUE : son dossier porte `/shiny`.
  if (/(^|\/)shiny(\/|$)/.test(s[1])) return null;
  return { especeId: Number(s[2]), anime: s[3] === "gif" };
}

/**
 *  L'adresse du même sprite dans le style voulu, ou `null` quand il n'y
 *  a rien à changer (ce n'est pas un sprite de style, l'espèce manque,
 *  ou c'est déjà la bonne adresse).
 *
 *  `depot` est la racine du dépôt servi (`…/wild-mystery/`) : les
 *  images figées que nous produisons y vivent, les autres chez PokeAPI.
 */
export function adresseDansLeStyle(
  adresse: string,
  sprites: Sprites,
  style: StyleDeSprite,
  depot: string,
): string | null {
  const lu = lireLeSprite(adresse);
  if (lu === null) return null;
  //  L'EMPLACEMENT DÉCIDE DU MOUVEMENT : « zone » bouge si le style
  //  bouge, « pokedex » est toujours figé. Un sprite déjà figé reste
  //  donc figé, un animé suit le style.
  const chemin = sprites.adresse(lu.especeId, style, lu.anime ? "zone" : "pokedex");
  if (chemin === null) return null;
  const neuve = chemin.startsWith("assets/") ? `${depot}${chemin}` : chemin;
  return neuve === adresse ? null : neuve;
}

/** Les styles proposés au joueur, dans l'ordre du panneau. */
export const STYLES_PROPOSES: readonly {
  readonly style: StyleDeSprite;
  readonly nom: string;
  readonly detail: string;
}[] = [
  { style: "forum", nom: "Ultra-Soleil", detail: "3D animée" },
  { style: "retro", nom: "Noir et Blanc", detail: "pixel art animé" },
  { style: "gba-ds", nom: "Émeraude", detail: "pixel art fixe" },
];

/** Le Pokémon de l'aperçu. Évoli : il existe dans les trois styles
 *  sans repli, et il ne dit rien de l'équipe de personne. */
export const ESPECE_DE_L_APERCU = 133;

/** Le dépôt de sprites épinglé, le même que `data/sprites-couverture.json`
 *  (`base`). L'essai compare les deux : un commit avancé d'un côté et
 *  pas de l'autre se verrait tout de suite. */
export const BASE_POKEAPI =
  "https://raw.githubusercontent.com/PokeAPI/sprites/bfb75391935310368065096fa08c51e8970bc43e/sprites/pokemon";

/*  LES ADRESSES DE L'APERÇU, ÉCRITES ICI ET NON CALCULÉES : le panneau
    doit montrer les trois styles dès qu'il s'ouvre, sans aller chercher
    600 Ko de carte pour trois images. L'essai les recalcule depuis la
    carte et refuse le moindre écart. */
const APERCU: Readonly<Record<StyleDeSprite, { anime: string; fige: string }>> = {
  "forum": {
    anime: "versions/generation-vii/ultra-sun-ultra-moon/133.gif",
    fige: "assets/sprites-figes/forum/133.png",
  },
  "retro": {
    anime: "versions/generation-v/black-white/animated/133.gif",
    fige: "assets/sprites-figes/retro/133.png",
  },
  "gba-ds": {
    anime: "versions/generation-iii/emerald/133.png",
    fige: "versions/generation-iii/emerald/133.png",
  },
};

/** L'adresse de l'aperçu d'un style. Animé sauf si le joueur a demandé
 *  moins de mouvement — la même règle que partout ailleurs. */
export function adresseDeLApercu(style: StyleDeSprite, anime: boolean, depot: string): string {
  const chemin = anime ? APERCU[style].anime : APERCU[style].fige;
  return chemin.startsWith("assets/") ? `${depot}${chemin}` : `${BASE_POKEAPI}/${chemin}`;
}
