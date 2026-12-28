// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/oeuf.ts
//
//  LES ŒUFS, CÔTÉ BASE.
//
//  Deux appels, et pas un de plus : lire UN œuf dont on vérifie qu'il
//  est bien à ce joueur, et le faire éclore.
//
//  PAS `mes_oeufs` : celle-là lit `joueur_courant()`, c'est-à-dire la
//  session du NAVIGATEUR. La relève tourne en service role et y
//  recevrait une liste vide sans la moindre erreur. `oeuf_du_joueur`,
//  posée par la 0133, prend les deux identifiants. Les fonctions sont de la 0131 ; l'annonce au Maître
//  du Jeu est posée par la 0133, à l'intérieur de `faire_eclore`, donc
//  rien ici n'a à s'en occuper.
//
//  ── CE QUE CET ADAPTATEUR NE FAIT PAS ───────────────────────────────
//
//  Il NE CHOISIT PAS L'ESPÈCE. Elle arrive décidée, tirée par le domaine
//  dans la table de la zone puis remontée au stade 1. C'est la même
//  répartition que pour la rencontre, et c'est elle qui permet de
//  rejouer une éclosion sans retirer au sort.
//
//  Il NE COMPTE PAS LES SEPT JOURS. `faire_eclore` les vérifie, et c'est
//  volontaire : deux relèves qui se chevauchent laisseraient passer deux
//  éclosions dans la même semaine si le contrôle vivait dans le code.
// ════════════════════════════════════════════════════════════════════

import type { EclosionFaite, OeufEnAttente, Oeufs } from "../../application/ports.ts";
import { estUneRegion } from "../../domaine/breche.ts";
import type { AppelSql } from "./appel.ts";

/** Les origines que la base connaît. Tout le reste est une donnée qu'on
 *  ne comprend pas, et on ne la devine pas. */
const ORIGINES = ["sauvage", "elevage", "mystere"] as const;

function origineDe(dit: unknown): OeufEnAttente["origine"] | null {
  return ORIGINES.find((o) => o === dit) ?? null;
}

function entierOuNul(dit: unknown): number | null {
  const n = typeof dit === "string" ? Number(dit) : dit;
  return typeof n === "number" && Number.isInteger(n) ? n : null;
}

export class OeufsSupabase implements Oeufs {
  constructor(private readonly appeler: AppelSql) {}

  async oeufDuJoueur(
    oeufId: string,
    joueurId: string,
  ): Promise<OeufEnAttente | null> {
    const brut = await this.appeler("oeuf_du_joueur", { oeufId, joueurId });
    if (typeof brut !== "object" || brut === null) return null;
    const o = brut as Record<string, unknown>;

    const id = typeof o.id === "string" ? o.id : null;
    const origine = origineDe(o.origine);
    /*  UN ŒUF QU'ON NE SAIT PAS LIRE EST REFUSÉ, pas deviné : il
        restera posé, et la demande dira « pas dans les tiens ». Mieux
        vaut un refus qu'une éclosion de travers — un Pokémon mal né ne
        se réécrit pas.  */
    if (id === null || origine === null) return null;

    return {
      id,
      origine,
      zoneId: entierOuNul(o.zoneId),
      mereEspeceId: entierOuNul(o.mereEspeceId),
      region: estUneRegion(o.region) ? o.region : null,
    };
  }

  async faireEclore(d: {
    readonly oeufId: string;
    readonly joueurId: string;
    readonly especeId: number;
    readonly sexe: string;
    readonly chromatique: boolean;
    readonly nature: string;
    readonly talentId: number;
    readonly messageId: number;
    readonly sujetId?: number;
  }): Promise<EclosionFaite> {
    const brut = await this.appeler("faire_eclore", d);
    const o = (typeof brut === "object" && brut !== null)
      ? brut as Record<string, unknown>
      : {};

    if (o.eclos !== true) {
      /*  LE REFUS LE PLUS COURANT EST « UN PAR SEMAINE », et ce n'est
          pas une panne : c'est la règle. On le rend tel quel, avec les
          jours restants que la base a calculés — les recalculer ici
          ferait deux horloges à tenir d'accord.  */
      return {
        quoi: "refus",
        code: typeof o.raison === "string" ? o.raison : "REFUS_SANS_RAISON",
        joursRestants: entierOuNul(o.joursAvantLaProchaine) ?? 0,
      };
    }

    const pokemonId = typeof o.pokemonId === "string" ? o.pokemonId : "";
    const ou = o.ou === "boite" ? "boite" : "equipe";
    return {
      quoi: "eclos",
      ou,
      //  DANS LA BOÎTE, `place` EST NUL côté base : il n'y a pas de
      //  position numérotée. Zéro dit « pas de place à annoncer », et
      //  le message du gérant ne l'écrit pas.
      place: entierOuNul(o.place) ?? 0,
      pokemonId,
    };
  }
}
