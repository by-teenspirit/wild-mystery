// ════════════════════════════════════════════════════════════════════
//  src/navigateur/miracle.ts
//
//  L'échange miracle, vu de la page : relire ce que la base rend,
//  écrire la demande dans la réponse, et choisir les mots. Aucun DOM.
// ════════════════════════════════════════════════════════════════════

import { type CarteDuMiracle, ecrireLaDemande, lireLaDemande } from "../domaine/miracle.ts";
import { lireMonMarche, type MonPokemon, nomDe } from "./marche.ts";

export type MonMiracle = {
  readonly pokemon: readonly MonPokemon[];
  /** Le jour où le prochain échange s'ouvre, en ISO, ou `null` s'il
   *  l'est déjà. */
  readonly prochain: string | null;
};

/** `mon_miracle`, relu. LA LISTE A LA FORME DE `mon_marche`, et se lit
 *  donc par la même fonction : une seule façon de lire un Pokémon. */
export function lireMonMiracle(brut: unknown): MonMiracle | null {
  const mien = lireMonMarche(brut);
  if (mien === null) return null;
  const prochain = (brut as { prochain?: unknown }).prochain;
  return {
    pokemon: mien.pokemon,
    prochain: typeof prochain === "string" && prochain !== "" ? prochain : null,
  };
}

/** « le 7 janvier », à l'heure de Rhode. La même phrase que le Maître
 *  du Jeu : la page et la réponse disent le même jour. */
export function jourDit(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "dans quinze jours";
  return "le " + d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Paris",
  });
}

/** Le mot court sous une carte qui ne peut pas partir. */
export function pourquoiPas(code: string): string {
  switch (code) {
    case "DERNIER":
      return "ton dernier Pokémon";
    case "OBSCUR":
      return "Obscur";
    case "EN_PENSION":
      return "en pension";
    case "EN_COMBAT":
      return "au combat";
    case "AU_MARCHE":
      return "annoncé au marché";
    default:
      return "indisponible";
  }
}

/** La phrase entière, quand on clique quand même. */
export function erreurPour(p: MonPokemon): string {
  const nom = nomDe(p);
  switch (p.empeche) {
    case "DERNIER":
      return `${nom} est ton dernier Pokémon : tu ne peux pas t'en séparer.`;
    case "OBSCUR":
      return `${nom} est un Pokémon Obscur : il ne s'échange pas.`;
    case "EN_PENSION":
      return `${nom} est en pension : reprends-le d'abord.`;
    case "EN_COMBAT":
      return `${nom} est en plein combat : attends la fin.`;
    case "AU_MARCHE":
      return `${nom} est annoncé au marché : retire son annonce d'abord.`;
    default:
      return `${nom} n'est pas disponible pour l'instant.`;
  }
}

/** La phrase lisible qui accompagne le marqueur dans le message. Elle
 *  est pour les lecteurs sans le script : la carte la remplace. */
export function phraseDeLaDemande(nom: string): string {
  return `J'envoie ${nom} à l'échange miracle.`;
}

const MARQUEUR = /\[\[WM-MIRACLE:[^\]]*\]\]/g;

/** La réponse, avec CETTE demande et aucune autre.
 *
 *  CHOISIR UN AUTRE POKÉMON REMPLACE LE PREMIER : la base n'en lit
 *  qu'une par message, et deux demandes dans la réponse feraient croire
 *  à deux échanges. La phrase de l'ancienne part avec elle ; ce que le
 *  joueur a écrit autour reste. */
export function avecLaDemande(
  texte: string,
  pokemonId: string,
  carte: CarteDuMiracle,
  nom: string,
): string {
  const sans = sansLaDemande(texte);
  const demande = `${phraseDeLaDemande(nom)}\n${ecrireLaDemande({ pokemonId, carte })}`;
  return sans === "" ? demande : `${sans}\n\n${demande}`;
}

/** La réponse, sans demande d'échange miracle. */
export function sansLaDemande(texte: string): string {
  return texte
    .replace(/J'envoie [^\n]* à l'échange miracle\.\n?(?=\[\[WM-MIRACLE:)/g, "")
    .replace(MARQUEUR, "")
    .trim();
}

/** Le Pokémon que la réponse demande d'envoyer, ou `null`. */
export function pokemonDeLaReponse(texte: string): string | null {
  const d = lireLaDemande(texte);
  return d === null || d === "illisible" ? null : d.pokemonId;
}
