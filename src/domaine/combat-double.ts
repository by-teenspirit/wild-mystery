// ════════════════════════════════════════════════════════════════════
//  src/domaine/combat-double.ts
//  Un tour de combat en 2v2.
//
//  COUCHE DOMAINE : des fonctions pures.
//
//  « Le combat en 2v2 fonctionne lui aussi en tour par tour. Vous
//  choisissez 2 actions par tour, soit un objet, un changement de
//  pokémon ou les attaques de vos 2 pokémons en jeu. » — Callista,
//  26 décembre 2026.
//
//  UN GESTE PAR PLACE. Les deux se jouent dans l'ordre des places. Si
//  la cible du second vient de tomber sous le premier, il frappe
//  l'autre : une attaque ne se perd pas sur un Pokémon déjà à terre.
//
//  LES REMPLAÇANTS ENTRENT APRÈS LES DEUX GESTES, tout seuls, dans
//  l'ordre de l'équipe — la règle du 1v1 (0159). Une place reste vide
//  quand il n'y a plus personne.
// ════════════════════════════════════════════════════════════════════

import { graineDepuis, suiteAleatoire } from "./alea.ts";
import {
  type Capacite,
  type Combattant,
  type Degats,
  degatsDe,
  type TableDesTypes,
} from "./combat.ts";
import { estUnSoin, soigner } from "./soin.ts";

export type GesteDouble =
  | { readonly quoi: "attaque"; readonly capacite: number; readonly cible: 1 | 2 }
  | { readonly quoi: "objet"; readonly objetId: number }
  | { readonly quoi: "change"; readonly position: number };

export type Engage = Combattant & {
  readonly pokemonId: string;
  readonly position: number | null;
  readonly especeId: number;
  readonly surnom: string | null;
  readonly capacites: readonly Capacite[];
};

export type Places = readonly [string | null, string | null];

export type ObjetEnMain = {
  readonly objetId: number;
  readonly quantite: number;
  readonly slug: string;
  readonly nom: string;
};

/** Ce qui s'est passé, dans l'ordre. */
export type FaitDouble =
  | {
    readonly quoi: "attaque";
    readonly par: string;
    readonly sur: string;
    readonly capacite: string;
    readonly touche: boolean;
    readonly degats: Degats | null;
    readonly ko: boolean;
  }
  | {
    readonly quoi: "objet";
    readonly sur: string;
    readonly objetId: number;
    readonly nom: string;
    readonly rendus: number;
  }
  | { readonly quoi: "change"; readonly sort: string; readonly entre: string }
  | { readonly quoi: "entree"; readonly entre: string };

export type TourDouble = {
  readonly faits: readonly FaitDouble[];
  readonly pv: ReadonlyMap<string, number>;
  readonly miennes: Places;
  readonly leurs: Places;
  /** Plus personne en face. */
  readonly gagne: boolean;
  /** Le Pokémon d'un Brave qui aurait dû tomber (0183). */
  readonly tenu: string | null;
};

/** Un geste que le jeu refuse, avec la phrase que le joueur lira. */
export class GesteRefuse extends Error {
  constructor(raison: string) {
    super(raison);
    this.name = "GesteRefuse";
  }
}

export function nomDe(e: { readonly nom: string; readonly surnom: string | null }): string {
  return e.surnom ?? e.nom;
}

export function resoudreUnTourDouble(d: {
  readonly miens: readonly Engage[];
  readonly siens: readonly Engage[];
  readonly miennes: Places;
  readonly leurs: Places;
  readonly gestes: readonly [GesteDouble | null, GesteDouble | null];
  readonly sac: readonly ObjetEnMain[];
  readonly table: TableDesTypes;
  readonly graine: string;
  /** Le dresseur d'en face est Brave et n'a pas encore tenu dans ce
   *  sujet : son premier Pokémon mis K.O. garde un PV. */
  readonly enFaceTient?: boolean;
}): TourDouble {
  let tenu: string | null = null;
  const tous = new Map([...d.miens, ...d.siens].map((e) => [e.pokemonId, e]));
  const pv = new Map([...tous.values()].map((e) => [e.pokemonId, e.pv]));
  const debout = (id: string | null): id is string => id !== null && (pv.get(id) ?? 0) > 0;
  //  APPELÉ SUR DES POKÉMON DEBOUT, donc connus : `debout` rend faux pour
  //  un identifiant qu'on n'a pas.
  const de = (id: string): Engage => ({
    ...(tous.get(id) as Engage),
    pv: pv.get(id) as number,
  });

  const miennes: [string | null, string | null] = [...d.miennes];
  const leurs: [string | null, string | null] = [...d.leurs];
  const faits: FaitDouble[] = [];
  const depenses = new Map<number, number>();
  const tirer = suiteAleatoire(graineDepuis(d.graine));

  for (const place of [0, 1] as const) {
    const id = miennes[place];
    if (!debout(id)) continue;
    const moi = de(id);
    const geste = d.gestes[place];
    if (geste === null) {
      throw new GesteRefuse(`choisis aussi une action pour ${nomDe(moi)}`);
    }

    if (geste.quoi === "attaque") {
      const capacite = moi.capacites.find((c) => c.id === geste.capacite);
      if (capacite === undefined) {
        throw new GesteRefuse(`cette attaque n'est pas une de celles de ${nomDe(moi)}`);
      }
      const visee = leurs[geste.cible - 1];
      const cible = debout(visee) ? visee : leurs.find(debout) ?? null;
      //  LES DÉS SE TIRENT MÊME SANS CIBLE : le second geste garde les
      //  siens, quoi qu'ait fait le premier.
      const [precision, alea] = [tirer(), tirer()];
      if (cible === null) continue;
      const touche = precision * 100 < capacite.precision;
      const degats = touche ? degatsDe(moi, de(cible), capacite, d.table, alea) : null;
      let reste = Math.max(0, (pv.get(cible) as number) - (degats?.points ?? 0));
      if (reste === 0 && d.enFaceTient === true && tenu === null) {
        tenu = cible;
        reste = 1;
      }
      pv.set(cible, reste);
      faits.push({
        quoi: "attaque",
        par: id,
        sur: cible,
        capacite: capacite.nom,
        touche,
        degats,
        ko: reste === 0,
      });
      continue;
    }

    if (geste.quoi === "objet") {
      const objet = d.sac.find((o) => o.objetId === geste.objetId);
      const deja = depenses.get(geste.objetId) ?? 0;
      if (objet === undefined || objet.quantite <= deja) {
        throw new GesteRefuse("tu n'as pas cet objet en assez grand nombre dans ton sac");
      }
      if (!estUnSoin(objet.slug)) {
        throw new GesteRefuse(`${objet.nom} ne s'utilise pas en combat`);
      }
      const g = soigner(objet.slug, moi.pv, moi.pvMax);
      if (g.rendus === 0) {
        throw new GesteRefuse(`${nomDe(moi)} est déjà au maximum de ses PV`);
      }
      depenses.set(geste.objetId, deja + 1);
      pv.set(id, g.pv);
      faits.push({
        quoi: "objet",
        sur: id,
        objetId: objet.objetId,
        nom: objet.nom,
        rendus: g.rendus,
      });
      continue;
    }

    const entrant = d.miens.find((e) => e.position === geste.position);
    if (entrant === undefined) {
      throw new GesteRefuse(
        "ce Pokémon n'est pas engagé dans ce combat : chaque dresseur se bat avec autant " +
          "de Pokémon que l'autre, les premiers de son équipe",
      );
    }
    if (miennes.includes(entrant.pokemonId)) {
      throw new GesteRefuse(`${nomDe(entrant)} se bat déjà`);
    }
    if (!debout(entrant.pokemonId)) {
      throw new GesteRefuse(`${nomDe(entrant)} est à terre, il ne peut pas entrer`);
    }
    miennes[place] = entrant.pokemonId;
    faits.push({ quoi: "change", sort: id, entre: entrant.pokemonId });
  }

  for (const place of [0, 1] as const) {
    if (debout(leurs[place])) continue;
    const suivant = d.siens.find((e) => debout(e.pokemonId) && !leurs.includes(e.pokemonId));
    leurs[place] = suivant?.pokemonId ?? null;
    if (suivant !== undefined) faits.push({ quoi: "entree", entre: suivant.pokemonId });
  }

  return { faits, pv, miennes, leurs, gagne: !leurs.some(debout), tenu };
}
