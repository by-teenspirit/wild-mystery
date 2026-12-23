// ════════════════════════════════════════════════════════════════════
//  src/navigateur/vue-du-bilan.ts
//
//  Ce que le bilan d'un joueur montre, rangé pour l'écran de fin de
//  combat — la piste C, choisie le 22 décembre.
//
//  À gauche, l'équipe : chaque Pokémon qui a gagné de l'expérience,
//  avec son niveau et sa jauge. À droite, quatre sections dans cet
//  ordre : capturé, gagné, dépensé, croisé.
//
//  ── LES SECTIONS SONT CELLES DU BILAN POSTÉ ─────────────────────────
//
//  Le choix de ce qui va sous « croisé » (une espèce capturée n'y
//  reparaît pas, une espèce vue deux fois n'y est qu'une fois) et les
//  adresses des objets viennent de `sectionsDuBilan`, la fonction du
//  message posté. Deux façons de choisir finiraient par ne plus dire la
//  même chose.
//
//  ── LA JAUGE N'EXISTE QUE POUR SON PROPRE ÉQUIPE ────────────────────
//
//  `mon_sujet` ne rend que l'équipe du joueur qui regarde, avec le
//  niveau et l'expérience de chacun. Dans la colonne d'un autre joueur,
//  le gain s'écrit sans jauge : on ne sait ni son niveau ni où il en
//  est, et une barre inventée serait pire que pas de barre.
// ════════════════════════════════════════════════════════════════════

import {
  legendeDeCapture,
  type LigneEnAttente,
  type ObjetDessine,
  pokedollars,
  sectionsDuBilan,
  type SpriteDuBilan,
} from "../application/bilan.ts";
import type { AdresseDUnObjet } from "../application/vignette-objet.ts";
import { type JaugeDuGain, jaugeDuGain, type SegmentDeJauge } from "./jauge-d-experience.ts";
import { type MembreDuRecap, nomDuMembre } from "./recap.ts";

export type PokemonGagnant = {
  readonly nom: string;
  readonly especeId: number | null;
  readonly gain: number;
  /** `null` quand on ne sait pas où il en est : un Pokémon d'un autre
   *  joueur, ou un des siens sorti de l'équipe depuis. */
  readonly jauge: JaugeDuGain | null;
};

export type CaptureDuBilan = {
  readonly nom: string;
  readonly especeId: number | null;
  /** « niv. 12 · ♀ » — le sexe seulement quand l'espèce en a un. */
  readonly legende: string;
};

export type VueDuBilan = {
  readonly pseudo: string;
  readonly gains: readonly PokemonGagnant[];
  readonly captures: readonly CaptureDuBilan[];
  readonly gagne: readonly ObjetDessine[];
  readonly depense: readonly ObjetDessine[];
  /** L'écart en attente, positif ou négatif. Rien n'est versé avant la
   *  clôture : ce n'est pas un solde. */
  readonly pokedollars: number;
  readonly croises: readonly SpriteDuBilan[];
  /** Rien du tout à montrer pour ce joueur. */
  readonly vide: boolean;
};

/** Ce qu'on écrit d'un Pokémon qu'on n'a pas su nommer, dans la
 *  colonne d'UN AUTRE joueur. « Ton Pokémon » y serait faux : ce n'est
 *  pas le tien. */
export const POKEMON_D_UN_AUTRE = "un de ses Pokémon";

/** La légende d'une capture vient du bilan posté : les deux vues
 *  l'écrivent pareil. Réexportée pour les appelants d'ici. */
export { legendeDeCapture };

/**
 * La vue d'un joueur.
 *
 * `equipe` est celle que `mon_sujet` rend, et ne sert que pour `mien` :
 * c'est l'équipe de la personne qui regarde, pas celle de la colonne.
 */
export function vueDuBilan(
  ligne: LigneEnAttente,
  equipe: readonly MembreDuRecap[] | null,
  adresse: AdresseDUnObjet,
  mien: boolean,
  /** L'image de l'œuf, ou `null`. */
  imageDeLOeuf: string | null = null,
): VueDuBilan {
  const sections = sectionsDuBilan(ligne, adresse, imageDeLOeuf);
  const section = (titre: string) => sections.find((s) => s.titre === titre);

  const gains = ligne.experience
    .filter((x) => x.gain > 0)
    .map((x): PokemonGagnant => {
      const membre = mien && x.pokemonId !== undefined
        ? equipe?.find((m) => m.pokemonId === x.pokemonId)
        : undefined;
      if (membre !== undefined) {
        return {
          nom: nomDuMembre(membre),
          especeId: membre.especeId,
          gain: x.gain,
          jauge: membre.xp === undefined ? null : jaugeDuGain(membre.niveau, membre.xp, x.gain),
        };
      }
      return {
        nom: !mien && x.especeId === null ? POKEMON_D_UN_AUTRE : x.nom,
        especeId: x.especeId,
        gain: x.gain,
        jauge: null,
      };
    })
    //  LE PLUS GROS GAIN EN HAUT. `sort` est stable : deux gains égaux
    //  gardent l'ordre du registre.
    .sort((a, b) => b.gain - a.gain);

  const captures = ligne.captures.map((c) => ({
    nom: c.nom,
    especeId: c.especeId,
    legende: legendeDeCapture(c.niveau, c.sexe),
  }));

  const gagne = section("TROUVÉ")?.objets ?? [];
  const depense = section("UTILISÉ")?.objets ?? [];
  const croises = section("CROISÉ")?.pokemons ?? [];

  return {
    pseudo: ligne.pseudo,
    gains,
    captures,
    gagne,
    depense,
    pokedollars: ligne.pokedollars,
    croises,
    vide: gains.length === 0 && captures.length === 0 && gagne.length === 0 &&
      depense.length === 0 && croises.length === 0 && ligne.pokedollars === 0,
  };
}

// ── Les mots de la vue ──────────────────────────────────────────────
//
//  ICI ET PAS DANS LE MODULE, pour qu'un essai les lise sans page. Le
//  module ne fait que les poser.

/** « niv. 20 → 22 », ou « niv. 5 » quand le gain ne fait pas changer de
 *  niveau. `null` sans jauge : on ne connaît pas le niveau. */
export function niveauxDuGain(j: JaugeDuGain | null): string | null {
  if (j === null) return null;
  return j.niveauxGagnes === 0
    ? `niv. ${j.niveauAvant}`
    : `niv. ${j.niveauAvant} → ${j.niveauApres}`;
}

/** « +1 niveau », « +2 niveaux », ou rien. */
export function pastilleDuGain(j: JaugeDuGain | null): string | null {
  if (j === null || j.niveauxGagnes === 0) return null;
  return j.niveauxGagnes === 1 ? "+1 niveau" : `+${j.niveauxGagnes} niveaux`;
}

/** Le gain en clair, puis ce qui reste avant le niveau d'après.
 *
 *  LES MILLIERS COMME LES POKÉDOLLARS : `pokedollars()` ne fait que
 *  grouper les chiffres, et le bilan n'a pas à avoir deux séparateurs. */
export function suiteDuGain(g: PokemonGagnant): string {
  const gain = `+${pokedollars(g.gain)} XP`;
  if (g.jauge === null) return gain;
  if (g.jauge.resteAvantLeSuivant === null) return `${gain} · niveau maximum`;
  return `${gain} · encore ${pokedollars(g.jauge.resteAvantLeSuivant)} XP avant le niveau ${
    g.jauge.niveauApres + 1
  }`;
}

/** Le numéro sous un segment : « 20 », ou « 3–7 » pour un segment plié. */
export function etiquetteDuSegment(s: SegmentDeJauge): string {
  return s.jusqua === undefined ? String(s.niveau) : `${s.niveau}–${s.jusqua}`;
}

/** Ce que lit un lecteur d'écran à la place des segments. */
export function jaugeEnMots(g: PokemonGagnant): string | null {
  const niveaux = niveauxDuGain(g.jauge);
  return niveaux === null ? null : `${g.nom}, ${niveaux}, ${suiteDuGain(g)}`;
}

/** « +30 ₽ » ou « −120 ₽ ». Le signe moins est le vrai, pas un tiret. */
export function ecartDePokedollars(n: number): string {
  return `${n > 0 ? "+" : "−"}${pokedollars(Math.abs(n))} ₽`;
}

// ── Les onglets ─────────────────────────────────────────────────────
//
//  « Code la D » — 22 décembre. À deux joueurs ou plus, un onglet par
//  joueur. « Si je suis le joueur, je vois MON onglet en premier,
//  ouvert. »

/** Les joueurs dans l'ordre de leurs onglets : le sien d'abord, les
 *  autres dans l'ordre où ils sont entrés dans le sujet. Le premier est
 *  celui qui s'ouvre.
 *
 *  UN VISITEUR OU LE MAÎTRE DU JEU, qui n'a pas de colonne, voit l'ordre
 *  d'entrée tel quel, et le premier joueur ouvert. */
export function ordreDesOnglets<T extends { readonly pseudo: string }>(
  vues: readonly T[],
  moi: string | null,
): readonly T[] {
  const mienne = vues.find((v) => moi !== null && v.pseudo === moi);
  return mienne === undefined ? vues : [mienne, ...vues.filter((v) => v !== mienne)];
}

/** La lettre de la bulle quand le personnage n'a pas d'avatar sur la
 *  page : la première lettre de son pseudo, en capitale. */
export function initialeDe(pseudo: string): string {
  const premiere = [...pseudo.trim()][0];
  return premiere === undefined ? "?" : premiere.toLocaleUpperCase("fr-FR");
}

function pluriel(n: number, un: string, plusieurs: string): string {
  return `${pokedollars(n)} ${n > 1 ? plusieurs : un}`;
}

/** La ligne sous le nom d'un onglet : ce qu'il y a dedans, en deux
 *  morceaux au plus, pour savoir où cliquer sans ouvrir.
 *
 *  L'ORDRE DIT CE QUI COMPTE : une capture d'abord, puis ce que
 *  l'équipe a gagné — en niveaux quand on les connaît, en XP sinon —,
 *  puis les trouvailles, puis les espèces croisées. */
export function resumeDuJoueur(v: VueDuBilan, mien: boolean): string {
  return resumeDesComptes({
    captures: v.captures.length,
    niveaux: v.gains.reduce((n, g) => n + (g.jauge?.niveauxGagnes ?? 0), 0),
    xp: v.gains.reduce((n, g) => n + g.gain, 0),
    trouvailles: v.gagne.reduce((n, o) => n + o.quantite, 0),
    croises: v.croises.length,
  }, mien);
}

/** Ce que compte un onglet. Le message de clôture n'a pas de vue : il
 *  se relit dans la page, et ses comptes viennent de là. */
export type ComptesDUnJoueur = {
  readonly captures: number;
  readonly niveaux: number;
  readonly xp: number;
  readonly trouvailles: number;
  readonly croises: number;
};

export function resumeDesComptes(c: ComptesDUnJoueur, mien: boolean): string {
  const morceaux = [
    c.captures > 0 ? pluriel(c.captures, "capture", "captures") : null,
    c.niveaux > 0
      ? `+${pluriel(c.niveaux, "niveau", "niveaux")}`
      : c.xp > 0
      ? `+${pokedollars(c.xp)} XP`
      : null,
    c.trouvailles > 0 ? pluriel(c.trouvailles, "trouvaille", "trouvailles") : null,
    c.croises > 0 ? pluriel(c.croises, "croisé", "croisés") : null,
  ].filter((m): m is string => m !== null).slice(0, 2);
  const dit = morceaux.length === 0 ? "rien à verser" : morceaux.join(" · ");
  return mien ? `toi · ${dit}` : dit;
}

/** « +3 750 XP » ou « × 2 » relus dans une carte : le nombre, ou 0. */
export function nombreLu(texte: string | null | undefined): number {
  const chiffres = (texte ?? "").replace(/[^\d]/g, "");
  return chiffres === "" ? 0 : Number(chiffres);
}
