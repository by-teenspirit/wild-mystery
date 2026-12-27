import { AvantagesEnMemoire } from "../adaptateurs/en-memoire/avantages.ts";
import { assert, assertEquals } from "@std/assert";
import type { Engage } from "../domaine/combat-double.ts";
import type { ActionLue, DoubleEnCours, Duels, TableDesTypesEnJeu } from "./ports.ts";
import { JouerUnDouble } from "./jouer-un-double.ts";
import { redigerLeTour } from "./message-de-tour.ts";

const TYPES: TableDesTypesEnJeu = { efficacite: () => Promise.resolve({ normal: {} }) };
const LUE: ActionLue = {
  sujetId: 996,
  messageId: 15600,
  auteurId: 4,
  auteurPseudo: "Jake",
  action: { type: "fuir" },
};

const bete = (pokemonId: string, position: number, pv = 40): Engage => ({
  pokemonId,
  position,
  especeId: position,
  nom: pokemonId.toUpperCase(),
  surnom: null,
  niveau: 12,
  types: ["normal"],
  pv,
  pvMax: 40,
  attaque: 20,
  defense: 20,
  capacites: [{ id: 33, nom: "Charge", type: "normal", puissance: 40, precision: 100 }],
});

function etat(p: Partial<DoubleEnCours> = {}): DoubleEnCours {
  return {
    combatId: "c",
    sujetId: 996,
    tour: 0,
    joueurId: "jake",
    adverseJoueurId: "erin",
    aQui: "jake",
    defieur: "Jake",
    adverse: "Erin",
    places: { joueur: ["a", "b"], adverse: ["x", "y"] },
    camps: { joueur: [bete("a", 1), bete("b", 2)], adverse: [bete("x", 1), bete("y", 2)] },
    equipe: [
      { pokemonId: "a", niveau: 12 },
      { pokemonId: "b", niveau: 12 },
      { pokemonId: "c", niveau: 12 },
    ],
    sac: [{ objetId: 9, quantite: 2, slug: "potion", nom: "Potion" }],
    ...p,
  };
}

type Joue = Parameters<Duels["jouerLeDouble"]>[0];

function monter(raison: string | null = null): { duels: Duels; joues: Joue[] } {
  const joues: Joue[] = [];
  const rien = { fait: false, quoi: null, raison: null, autre: null };
  return {
    joues,
    duels: {
      refuser: () => Promise.resolve(rien),
      arreter: () => Promise.resolve(rien),
      double: () => Promise.resolve(null),
      jouerLeDouble: (t) => {
        joues.push(t);
        return Promise.resolve({ tourId: "t", joue: raison === null, raison });
      },
    },
  };
}

const attaque = (cible: 1 | 2) => ({ quoi: "attaque" as const, capacite: 33, cible });
const DEUX = { type: "double" as const, un: attaque(1), deux: attaque(2) };

Deno.test("TOUTE L'ÉQUIPE GAGNE UNE SEULE LIGNE CHACUN, même en frappant deux fois", async () => {
  const m = monter();
  const erreurs: string[] = [];
  const e = await new JouerUnDouble(m.duels, TYPES).executer(
    etat(),
    LUE,
    DEUX,
    "jake",
    erreurs,
  );
  assertEquals(erreurs, []);
  assertEquals(e.map((x) => x.type === "xp" ? x.pokemonId : x.type).sort(), ["a", "b", "c"]);
  assertEquals(m.joues[0].fin, null);
});

Deno.test("DEUX K.O., LA VICTOIRE ET L'ARGENT DES DEUX", async () => {
  const m = monter();
  const d = etat({
    camps: { joueur: etat().camps.joueur, adverse: [bete("x", 1, 1), bete("y", 2, 1)] },
  });
  const e = await new JouerUnDouble(m.duels, TYPES).executer(d, LUE, DEUX, "jake", []);
  assertEquals(m.joues[0].fin, "victoire");
  assertEquals(e.at(-1), { type: "pokedollars", montant: 96 });
  const texte = redigerLeTour({
    tourId: "t",
    combatId: "c",
    sujetId: 996,
    messageId: 15600,
    numero: 1,
    demande: "double",
    detail: null,
    recit: m.joues[0].recit,
    fin: "victoire",
    essais: 0,
    mentionne: "Erin",
    genre: "duel",
    defieur: "Jake",
    adverse: "Erin",
    sauvage: { especeId: 1, nom: "X", pv: 0, pvMax: 40 },
    combattant: null,
  }, "/r/");
  for (const mot of ["Combat en 2v2", "Jake remporte le combat", "96 ₽", "0/40 PV"]) {
    assert(texte.includes(mot), `${mot} — ${texte}`);
  }
});

Deno.test("CELUI QUI A ACCEPTÉ JOUE AUSSI, et sa victoire est la défaite du défieur", async () => {
  const m = monter();
  const d = etat({
    aQui: "erin",
    camps: { joueur: [bete("a", 1, 1), bete("b", 2, 1)], adverse: etat().camps.adverse },
  });
  await new JouerUnDouble(m.duels, TYPES).executer(d, LUE, DEUX, "erin", []);
  assertEquals(m.joues[0].fin, "defaite");
  assertEquals(m.joues[0].places, { joueur: [null, null], adverse: ["x", "y"] });
});

Deno.test("deux Potions dépensent deux Potions, sur une ligne", async () => {
  const m = monter();
  const d = etat({
    camps: { joueur: [bete("a", 1, 5), bete("b", 2, 5)], adverse: etat().camps.adverse },
  });
  const potion = { quoi: "objet" as const, objetId: 9 };
  const e = await new JouerUnDouble(m.duels, TYPES)
    .executer(d, LUE, { type: "double", un: potion, deux: potion }, "jake", []);
  assertEquals(e, [{ type: "objet_utilise", objetId: 9, quantite: 2 }]);
});

Deno.test("UN REFUS SE DIT, ET NE DONNE RIEN", async () => {
  for (
    const [d, qui, action, raison, mot] of [
      [etat(), "erin", DEUX, null, "pas ton tour"],
      [etat(), "jake", { ...DEUX, deux: null }, null, "choisis aussi une action pour B"],
      [etat(), "jake", DEUX, "HORS_DU_DUEL", "HORS_DU_DUEL"],
    ] as const
  ) {
    const erreurs: string[] = [];
    const e = await new JouerUnDouble(monter(raison).duels, TYPES)
      .executer(d, LUE, action, qui, erreurs);
    assertEquals(e, []);
    assert(erreurs[0].includes(mot), erreurs[0]);
  }
  //  RELIRE UN MESSAGE DÉJÀ JOUÉ N'EST PAS UNE FAUTE.
  const erreurs: string[] = [];
  await new JouerUnDouble(monter("DEJA_JOUE").duels, TYPES)
    .executer(etat(), LUE, DEUX, "jake", erreurs);
  assertEquals(erreurs, []);
});

Deno.test("BRAVE EN 2V2 : c'est le groupe de celui qui encaisse, une fois par sujet", async () => {
  const d = etat({
    camps: { joueur: etat().camps.joueur, adverse: [bete("x", 1, 1), bete("y", 2, 1)] },
  });
  const a = new AvantagesEnMemoire({ erin: "brave", jake: "brave" });
  const m = monter();
  await new JouerUnDouble(m.duels, TYPES, a).executer(d, LUE, DEUX, "jake", []);
  assertEquals(m.joues[0].fin, null);
  assertEquals(a.notes.map((n) => [n.joueurId, n.detail]), [["erin", { pokemon: "X" }]]);
  await new JouerUnDouble(m.duels, TYPES, a)
    .executer(d, { ...LUE, messageId: 15700 }, DEUX, "jake", []);
  assertEquals(m.joues[1].fin, "victoire");
});
