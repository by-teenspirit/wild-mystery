// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/duels.ts
//  Refuser un défi, arrêter un combat, jouer un 2v2 (migration 0178).
// ════════════════════════════════════════════════════════════════════

import type { DoubleEnCours, Duels, GesteDeDuel, TourJoue } from "../../application/ports.ts";
import type { Engage, Places } from "../../domaine/combat-double.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

type Objet = Record<string, unknown>;

const QUOI = ["refuse", "retire", "propose", "arrete"] as const;

/** UN CHIFFRE ABSENT LÈVE : il deviendrait `NaN` au milieu d'un calcul de
 *  dégâts, et le tour partirait dans le sujet avec un résultat absurde. */
function nombre(o: Objet, clef: string, ou: string): number {
  const v = o[clef];
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new AppelEchoue("double_pour_jouer", `${ou}.${clef} : nombre attendu`);
  }
  return v;
}

function texte(o: Objet, clef: string, ou: string): string {
  const v = o[clef];
  if (typeof v !== "string" || v === "") {
    throw new AppelEchoue("double_pour_jouer", `${ou}.${clef} : texte attendu`);
  }
  return v;
}

const liste = (v: unknown): readonly Objet[] => Array.isArray(v) ? v as Objet[] : [];

function engage(o: Objet): Engage {
  return {
    pokemonId: texte(o, "pokemonId", "camp"),
    position: typeof o.position === "number" ? o.position : null,
    especeId: nombre(o, "especeId", "camp"),
    nom: texte(o, "nom", "camp"),
    surnom: typeof o.surnom === "string" && o.surnom.trim() !== "" ? o.surnom : null,
    niveau: nombre(o, "niveau", "camp"),
    types: liste(o.types).map(String),
    pv: nombre(o, "pv", "camp"),
    pvMax: nombre(o, "pvMax", "camp"),
    attaque: nombre(o, "attaque", "camp"),
    defense: nombre(o, "defense", "camp"),
    capacites: liste(o.capacites).map((c) => ({
      id: nombre(c, "id", "capacite"),
      nom: texte(c, "nom", "capacite"),
      type: texte(c, "type", "capacite"),
      puissance: nombre(c, "puissance", "capacite"),
      precision: nombre(c, "precision", "capacite"),
    })),
  };
}

function places(v: unknown): Places {
  const t = Array.isArray(v) ? v : [];
  const un = (x: unknown) => typeof x === "string" ? x : null;
  return [un(t[0]), un(t[1])];
}

export function lireUnDouble(brut: unknown): DoubleEnCours | null {
  if (brut === null || brut === undefined || typeof brut !== "object") return null;
  const o = brut as Objet;
  const p = (o.places ?? {}) as Objet;
  const c = (o.camps ?? {}) as Objet;
  return {
    combatId: texte(o, "combatId", "double"),
    sujetId: nombre(o, "sujetId", "double"),
    tour: nombre(o, "tour", "double"),
    joueurId: texte(o, "joueurId", "double"),
    adverseJoueurId: texte(o, "adverseJoueurId", "double"),
    aQui: texte(o, "aQui", "double"),
    defieur: texte(o, "defieur", "double"),
    adverse: texte(o, "adverse", "double"),
    places: { joueur: places(p.joueur), adverse: places(p.adverse) },
    camps: { joueur: liste(c.joueur).map(engage), adverse: liste(c.adverse).map(engage) },
    equipe: liste(o.equipe).map((m) => ({
      pokemonId: texte(m, "pokemonId", "equipe"),
      niveau: nombre(m, "niveau", "equipe"),
    })),
    sac: liste(o.sac).map((x) => ({
      objetId: nombre(x, "objetId", "sac"),
      quantite: nombre(x, "quantite", "sac"),
      slug: texte(x, "slug", "sac"),
      nom: texte(x, "nom", "sac"),
    })),
  };
}

export class DuelsSupabase implements Duels {
  constructor(private readonly appeler: AppelSql) {}

  refuser(d: Parameters<Duels["refuser"]>[0]): Promise<GesteDeDuel> {
    return this.#geste("refuser_un_defi", d);
  }

  arreter(d: Parameters<Duels["arreter"]>[0]): Promise<GesteDeDuel> {
    return this.#geste("arreter_un_duel", d);
  }

  async double(combatId: string, joueurId: string | null): Promise<DoubleEnCours | null> {
    return lireUnDouble(await this.appeler("double_pour_jouer", { combatId, joueurId }));
  }

  async jouerLeDouble(t: Parameters<Duels["jouerLeDouble"]>[0]): Promise<TourJoue> {
    const recu = await this.appeler("jouer_un_tour_double", t);
    if (recu === null || typeof recu !== "object") {
      throw new AppelEchoue(
        "jouer_un_tour_double",
        `objet attendu, reçu ${JSON.stringify(recu)}`,
      );
    }
    const o = recu as Objet;
    return {
      tourId: typeof o.tourId === "string" ? o.tourId : null,
      joue: o.joue === true,
      raison: typeof o.raison === "string" ? o.raison : null,
    };
  }

  async #geste(nom: string, argument: unknown): Promise<GesteDeDuel> {
    const recu = await this.appeler(nom, argument);
    if (recu === null || typeof recu !== "object") {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const o = recu as Objet;
    return {
      fait: o.fait === true,
      quoi: QUOI.find((q) => q === o.quoi) ?? null,
      raison: typeof o.raison === "string" ? o.raison : null,
      autre: typeof o.autre === "string" ? o.autre : null,
    };
  }
}
