// ════════════════════════════════════════════════════════════════════
//  src/application/jouer-un-double.ts
//  Un tour de combat en 2v2 : lire l'état, laisser le domaine jouer,
//  écrire le résultat et les gains.
//
//  LE RÉCIT PORTE SES PHRASES. Un tour de 2v2 a jusqu'à deux gestes et
//  deux entrées, sur quatre Pokémon : le recomposer au moment de poster
//  demanderait de relire un état qui aura bougé.
// ════════════════════════════════════════════════════════════════════

import type { Action } from "../domaine/action.ts";
import type { Evenement } from "../domaine/cloture.ts";
import {
  type Engage,
  type FaitDouble,
  GesteRefuse,
  type Places,
  resoudreUnTourDouble,
  type TourDouble,
} from "../domaine/combat-double.ts";
import { experienceDeLEquipe, prime } from "../domaine/gains.ts";
import { efficaciteEnMots } from "./message-de-tour.ts";
import { nomDuCombattant } from "./carte-de-rencontre.ts";
import type {
  ActionLue,
  Avantages,
  DoubleEnCours,
  Duels,
  PlaceAffichee,
  RecitDouble,
  TableDesTypesEnJeu,
} from "./ports.ts";

/** Les gains d'un tour : chaque attaque compte comme en 1v1, et un
 *  Pokémon qui gagne deux fois n'a qu'une ligne. */
export function gainsDuDouble(d: DoubleEnCours, t: TourDouble): {
  readonly evenements: readonly Evenement[];
  readonly argent: number;
} {
  const niveaux = new Map(
    [...d.camps.joueur, ...d.camps.adverse].map((e) => [e.pokemonId, e.niveau]),
  );
  const xp = new Map<string, number>();
  const evenements: Evenement[] = [];
  let argent = 0;
  for (const f of t.faits) {
    if (f.quoi === "objet") {
      const deja = evenements.findIndex((e) =>
        e.type === "objet_utilise" && e.objetId === f.objetId
      );
      if (deja < 0) {
        evenements.push({ type: "objet_utilise", objetId: f.objetId, quantite: 1 });
      } else evenements[deja] = { type: "objet_utilise", objetId: f.objetId, quantite: 2 };
    }
    if (f.quoi !== "attaque") continue;
    const vaincu = f.ko ? niveaux.get(f.sur) ?? 1 : null;
    if (vaincu !== null) argent += prime(vaincu);
    const gains = experienceDeLEquipe(
      f.degats?.points ?? 0,
      { pokemonId: f.par, niveau: niveaux.get(f.par) ?? 1 },
      d.equipe,
      vaincu,
    );
    for (const g of gains) xp.set(g.pokemonId, (xp.get(g.pokemonId) ?? 0) + g.gain);
  }
  for (const [pokemonId, gain] of xp) evenements.push({ type: "xp", pokemonId, gain });
  if (argent > 0) evenements.push({ type: "pokedollars", montant: argent });
  return { evenements, argent };
}

function phrasesDe(
  f: FaitDouble,
  nom: (id: string) => string,
  moi: string,
  lui: string,
): string {
  if (f.quoi === "objet") {
    return `${moi} utilise une ${f.nom} : ${nom(f.sur)} reprend ${f.rendus} PV.`;
  }
  if (f.quoi === "change") return `${moi} rappelle ${nom(f.sort)} et envoie ${nom(f.entre)}.`;
  if (f.quoi === "entree") return `${lui} envoie ${nom(f.entre)} au combat.`;
  if (!f.touche || f.degats === null) {
    return `${nom(f.par)} lance ${f.capacite} sur ${nom(f.sur)}… et manque sa cible.`;
  }
  if (f.degats.efficacite === 0) {
    return `${nom(f.par)} utilise ${f.capacite} sur ${nom(f.sur)}. Ça n'a aucun effet.`;
  }
  const mots = efficaciteEnMots(f.degats.efficacite);
  return `${nom(f.par)} utilise ${f.capacite} sur ${nom(f.sur)} : ${f.degats.points} dégâts ` +
    `(aléa ${f.degats.de} %).` + (mots === null ? "" : ` ${mots}`) +
    (f.ko ? ` ${nom(f.sur)} est K.O.` : "");
}

export class JouerUnDouble {
  constructor(
    private readonly duels: Duels,
    private readonly types: TableDesTypesEnJeu,
    private readonly avantages: Avantages | null = null,
  ) {}

  async executer(
    d: DoubleEnCours,
    lue: ActionLue,
    action: Extract<Action, { readonly type: "double" }>,
    joueurId: string,
    erreurs: string[],
  ): Promise<readonly Evenement[]> {
    const refus = (raison: string): readonly Evenement[] => {
      erreurs.push(`message ${lue.messageId} : ${raison}`);
      return [];
    };
    if (d.aQui !== joueurId) return refus("ce n'est pas ton tour dans ce combat");

    const defieur = d.joueurId === joueurId;
    const [miens, siens] = defieur
      ? [d.camps.joueur, d.camps.adverse]
      : [d.camps.adverse, d.camps.joueur];
    const [mesPlaces, sesPlaces] = defieur
      ? [d.places.joueur, d.places.adverse]
      : [d.places.adverse, d.places.joueur];
    const [moi, lui] = defieur ? [d.defieur, d.adverse] : [d.adverse, d.defieur];

    //  BRAVE (0183) : c'est le groupe de celui qui encaisse.
    const autre = defieur ? d.adverseJoueurId : d.joueurId;
    const prise = {
      sujetId: lue.sujetId,
      joueurId: autre,
      messageId: lue.messageId,
      nature: "brave" as const,
    };
    const enFaceTient = this.avantages !== null &&
      await this.avantages.natureDe(autre).catch(() => null) === "brave" &&
      await this.avantages.disponible(prise).catch(() => false);

    let t: TourDouble;
    try {
      t = resoudreUnTourDouble({
        miens,
        siens,
        miennes: mesPlaces,
        leurs: sesPlaces,
        gestes: [action.un, action.deux],
        sac: d.sac,
        table: await this.types.efficacite(),
        //  LE NUMÉRO DU MESSAGE EST LA GRAINE, comme partout : relire
        //  le même message rejoue les mêmes dés.
        graine: `${lue.messageId}|${d.tour + 1}`,
        enFaceTient,
      });
    } catch (e) {
      if (e instanceof GesteRefuse) return refus(e.message);
      throw e;
    }

    const tous = new Map([...miens, ...siens].map((e) => [e.pokemonId, e]));
    const nom = (id: string) => {
      const e = tous.get(id);
      return e === undefined ? "un Pokémon" : nomDuCombattant(e.nom, e.surnom);
    };
    const { evenements, argent } = gainsDuDouble(d, t);
    const phrases = t.faits.map((f) => phrasesDe(f, nom, moi, lui));
    if (t.gagne) phrases.push(`${lui} n'a plus de Pokémon : ${moi} remporte le combat.`);
    if (argent > 0) {
      phrases.push(
        `${moi} gagne ${argent} ₽ et toute son équipe de l'expérience, à la clôture du sujet.`,
      );
    }

    //  UN TOMBÉ SANS REMPLAÇANT RESTE AFFICHÉ, à zéro : la place vide
    //  se lirait comme un oubli.
    const affiche = (apres: Places, avant: Places, camp: readonly Engage[]) =>
      apres.map((id, i): PlaceAffichee | null => {
        const e = camp.find((x) => x.pokemonId === (id ?? avant[i]));
        return e === undefined ? null : {
          especeId: e.especeId,
          nom: e.nom,
          surnom: e.surnom,
          pv: t.pv.get(e.pokemonId) ?? 0,
          pvMax: e.pvMax,
        };
      });
    const mes = affiche(t.miennes, mesPlaces, miens);
    const ses = affiche(t.leurs, sesPlaces, siens);
    const double: RecitDouble = {
      phrases,
      joueur: defieur ? mes : ses,
      adverse: defieur ? ses : mes,
    };

    const joue = await this.duels.jouerLeDouble({
      combatId: d.combatId,
      messageId: lue.messageId,
      numero: d.tour + 1,
      joueurId,
      recit: { frappes: [], double },
      fin: t.gagne ? (defieur ? "victoire" : "defaite") : null,
      pv: [...t.pv].map(([pokemonId, pv]) => ({ pokemonId, pv })),
      places: defieur
        ? { joueur: t.miennes, adverse: t.leurs }
        : { joueur: t.leurs, adverse: t.miennes },
    });
    if (!joue.joue) {
      return joue.raison === "DEJA_JOUE"
        ? []
        : refus(`tour refusé (${joue.raison ?? "sans raison"})`);
    }
    if (t.tenu !== null) {
      await this.avantages?.noter(prise, { pokemon: nom(t.tenu) }).catch(() => {});
    }
    return evenements;
  }
}
