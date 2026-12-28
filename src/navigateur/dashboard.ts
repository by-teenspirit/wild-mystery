// ════════════════════════════════════════════════════════════════════
//  src/navigateur/dashboard.ts
//  Ce que le Dashboard du carnet calcule. Pur : ni DOM, ni réseau.
//
//  Proposition A de la maquette, choisie le 27 décembre 2026 : ce qui
//  attend, l'équipe, la prochaine arène, les chiffres.
// ════════════════════════════════════════════════════════════════════
import { NIVEAU_MAX, seuil } from "../domaine/experience.ts";
import type { Arene, Badge, LigneDePension, PokemonDuCarnet } from "./carnet.ts";
import { type CarteDesEvolutions, formesEnClair, pretsAEvoluer } from "./evolutions.ts";
import type { Nouvelle } from "./notifications.ts";

/** Où il en est vers le niveau suivant, de 0 à 100. `null` au niveau
 *  100, ou quand les chiffres ne se tiennent pas : une jauge fausse est
 *  pire que pas de jauge. */
export function partVersLeSuivant(niveau: number, xp: number): number | null {
  if (!Number.isInteger(niveau) || niveau < 1 || niveau >= NIVEAU_MAX) return null;
  if (!Number.isFinite(xp)) return null;
  const debut = seuil(niveau);
  const part = (xp - debut) / (seuil(niveau + 1) - debut);
  return Math.round(Math.min(1, Math.max(0, part)) * 100);
}

const JOUR = 24 * 60 * 60 * 1000;
/** « Un niveau tous les dix jours, dix au plafond » (0065). */
const JOURS_PAR_NIVEAU = 10;
const NIVEAUX_AU_PLUS = 10;

/** Le prochain niveau gagné en pension : lequel, et quel jour. `null`
 *  quand il n'en gagnera plus. */
export function prochainNiveauEnPension(
  s: Pick<LigneDePension, "deposeLe" | "niveauAuDepot">,
  maintenant: Date,
): { niveau: number; le: Date; gagnes: number } | null {
  const depot = new Date(s.deposeLe).getTime();
  if (Number.isNaN(depot)) return null;
  const passes = Math.max(
    0,
    Math.floor((maintenant.getTime() - depot) / (JOURS_PAR_NIVEAU * JOUR)),
  );
  const niveau = s.niveauAuDepot + passes + 1;
  if (passes >= NIVEAUX_AU_PLUS || niveau > NIVEAU_MAX) return null;
  return {
    niveau,
    le: new Date(depot + (passes + 1) * JOURS_PAR_NIVEAU * JOUR),
    gagnes: passes,
  };
}

export type Defi = {
  readonly nom: string;
  /** « Eau » pour l'Arène Eau, « Targare » pour son Colosseum. */
  readonly court: string;
  readonly slug: string;
  readonly niveau: number | null;
  readonly forum: string | null;
  readonly obtenuLe: string | null;
};

/** Les onze défis, du plus bas niveau au plus haut. */
export function lesDefis(badges: readonly Badge[], arenes: readonly Arene[]): Defi[] {
  return [...arenes]
    .sort((a, b) => (a.niveau ?? Infinity) - (b.niveau ?? Infinity))
    .map((a) => ({
      nom: a.nom,
      court: a.nom.replace(/^Arène\s+|^Colosseum\s+de\s+/i, ""),
      slug: a.slug,
      niveau: a.niveau ?? null,
      forum: a.forum ?? null,
      obtenuLe: badges.find((b) => b.arene === a.nom)?.obtenuLe ?? null,
    }));
}

export function leProchainDefi(defis: readonly Defi[]): Defi | null {
  return defis.find((d) => d.obtenuLe === null) ?? null;
}

export type AFaire = {
  readonly clef: string;
  readonly quoi: "rp" | "fiche" | "evolution" | "attaque";
  readonly titre: string;
  readonly dit: string;
  readonly quand: string | null;
  /** Le Pokémon concerné, pour son image. */
  readonly especeId: number | null;
  readonly geste: { readonly mot: string; readonly vers: string } | null;
};

/** Tout ce qui attend la personne : les réponses d'abord, puis son
 *  équipe. Ce qu'elle a écarté n'y est plus — une évolution écartée
 *  revient au niveau suivant, comme une nouvelle à la réponse suivante. */
export function ceQuiAttend(
  nouvelles: readonly Nouvelle[],
  pokemon: readonly PokemonDuCarnet[],
  evolutions: CarteDesEvolutions,
  nom: (p: PokemonDuCarnet) => string,
  ecartees: ReadonlySet<string> = new Set(),
  /** Ce que la base dit prêt (`mes_evolutions_pretes`, 0189) : le
   *  bonheur, l'attaque, la pierre du sac et l'heure compris. Absent, on
   *  retombe sur le niveau seul, lu dans `data/evolutions.json`. */
  pretes:
    | ReadonlyMap<string, readonly { readonly vers: number; readonly nom: string }[]>
    | null = null,
): AFaire[] {
  const reponses = nouvelles.map((n): AFaire => ({
    clef: n.clef,
    quoi: n.quoi,
    titre: n.titre,
    dit: `${n.qui} t'a répondu`,
    quand: n.quand,
    especeId: null,
    geste: { mot: n.quoi === "rp" ? "Répondre" : "Lire", vers: n.adresse },
  }));
  const chezLui = pokemon.filter((p) => !p.enPension);
  //  « l'annonce dans le dashboard et l'action dans mes boîtes » — 27
  //  décembre. Le bouton mène aux boîtes, où se fait l'évolution.
  const enBoites = { mot: "Faire évoluer", vers: "#mes-boites" };
  const prets = pretes === null
    ? pretsAEvoluer(chezLui, evolutions).map(({ bete, formes }): AFaire => ({
      clef: `evo:${bete.id}:${bete.niveau}`,
      quoi: "evolution",
      titre: `${nom(bete)} peut évoluer en ${formesEnClair(formes)}`,
      dit: "Il a le niveau. Ça se fait dans Mes boîtes, sur sa fiche.",
      quand: null,
      especeId: bete.especeId,
      geste: enBoites,
    }))
    : chezLui.flatMap((bete): AFaire[] => {
      const formes = pretes.get(bete.id) ?? [];
      if (formes.length === 0) return [];
      return [{
        clef: `evo:${bete.id}:${bete.niveau}`,
        quoi: "evolution",
        titre: `${nom(bete)} peut évoluer en ${formesEnClair(formes)}`,
        dit: "Tout est réuni. Ça se fait dans Mes boîtes, sur sa fiche.",
        quand: null,
        especeId: bete.especeId,
        geste: enBoites,
      }];
    });
  const attaques = chezLui.flatMap((p) =>
    (p.enAttente ?? []).map((a): AFaire => ({
      clef: `att:${p.id}:${a.id}`,
      quoi: "attaque",
      titre: `${nom(p)} peut apprendre ${a.nom}`,
      dit: (p.capacites ?? []).length >= 4
        ? "Ses quatre attaques sont prises, à toi de choisir."
        : "Il lui reste une place.",
      quand: null,
      especeId: p.especeId,
      geste: { mot: "Choisir", vers: "#mes-boites" },
    }))
  );
  return [...reponses, ...prets, ...attaques].filter((x) => !ecartees.has(x.clef));
}

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

/** « le 1er janvier ». À la main, comme partout ici : `toLocaleString`
 *  suit la langue de l'ordinateur. */
export function leJour(d: Date): string {
  const n = d.getDate();
  return `le ${n === 1 ? "1er" : n} ${MOIS[d.getMonth()]}`;
}

/** « aujourd'hui », « hier », ou « le 25 décembre ». Vide quand la date
 *  ne se lit pas. */
export function quandEnMots(iso: string | null, maintenant: Date): string {
  if (iso === null) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const minuit = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const jours = Math.round((minuit(maintenant) - minuit(d)) / JOUR);
  return jours === 0 ? "aujourd'hui" : jours === 1 ? "hier" : leJour(d);
}
