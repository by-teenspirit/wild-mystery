import { assert, assertEquals, assertThrows } from "@std/assert";
import {
  type Engage,
  type GesteDouble,
  GesteRefuse,
  resoudreUnTourDouble,
} from "./combat-double.ts";

const CHARGE = { id: 33, nom: "Charge", type: "normal", puissance: 40, precision: 100 };
const bete = (
  pokemonId: string,
  position: number,
  pv = 40,
  x: Partial<Engage> = {},
): Engage => ({
  pokemonId,
  position,
  especeId: 1,
  nom: pokemonId.toUpperCase(),
  surnom: null,
  niveau: 12,
  types: ["normal"],
  pv,
  pvMax: 40,
  attaque: 20,
  defense: 20,
  capacites: [CHARGE],
  ...x,
});
const attaque = (cible: 1 | 2): GesteDouble => ({ quoi: "attaque", capacite: 33, cible });
const jouer = (x: Partial<Parameters<typeof resoudreUnTourDouble>[0]> = {}) =>
  resoudreUnTourDouble({
    miens: [bete("a", 1), bete("b", 2), bete("c", 3)],
    siens: [bete("x", 1), bete("y", 2), bete("z", 3)],
    miennes: ["a", "b"],
    leurs: ["x", "y"],
    gestes: [attaque(1), attaque(2)],
    sac: [{ objetId: 9, quantite: 1, slug: "potion", nom: "Potion" }],
    table: { normal: {} },
    graine: "15600|1",
    ...x,
  });

Deno.test("deux attaques, deux cibles, et personne d'autre ne perd de PV", () => {
  const t = jouer();
  assertEquals(t.faits.length, 2);
  assert(t.pv.get("x")! < 40 && t.pv.get("y")! < 40);
  assertEquals([t.pv.get("a"), t.pv.get("z")], [40, 40]);
  assertEquals(t.gagne, false);
});

Deno.test("la cible tombée sous le premier, le second frappe l'autre", () => {
  const t = jouer({ siens: [bete("x", 1, 1), bete("y", 2)], gestes: [attaque(1), attaque(1)] });
  assertEquals(t.faits.map((f) => f.quoi === "attaque" ? f.sur : f.quoi), ["x", "y"]);
  assertEquals(t.leurs, [null, "y"]);
});

Deno.test("le suivant entre après les deux gestes", () => {
  const t = jouer({ siens: [bete("x", 1, 1), bete("y", 2), bete("z", 3)] });
  assertEquals(t.leurs, ["z", "y"]);
  assertEquals(t.faits.at(-1), { quoi: "entree", entre: "z" });
  assertEquals(t.pv.get("z"), 40);
});

Deno.test("plus personne en face : c'est gagné", () => {
  assert(jouer({ siens: [bete("x", 1, 1), bete("y", 2, 1)] }).gagne);
});

Deno.test("un objet et un changement comptent chacun pour une action", () => {
  const t = jouer({
    miens: [bete("a", 1, 10), bete("b", 2), bete("c", 3)],
    gestes: [{ quoi: "objet", objetId: 9 }, { quoi: "change", position: 3 }],
  });
  assertEquals(t.pv.get("a"), 30);
  assertEquals(t.miennes, ["a", "c"]);
});

Deno.test("CE QUI EST REFUSÉ L'EST AVEC UNE PHRASE", () => {
  const blesses = [bete("a", 1, 10), bete("b", 2, 10), bete("c", 3, 0)];
  const potion: GesteDouble = { quoi: "objet", objetId: 9 };
  for (
    const [x, mot] of [
      [{ gestes: [attaque(1), null] }, "choisis aussi"],
      [
        { gestes: [{ quoi: "attaque", capacite: 1, cible: 1 }, attaque(1)] },
        "pas une de celles",
      ],
      //  UNE SEULE POTION NE SOIGNE PAS DEUX POKÉMON.
      [{ miens: blesses, gestes: [potion, potion] }, "assez grand nombre"],
      [{ gestes: [potion, attaque(1)] }, "déjà au maximum"],
      [{ gestes: [{ quoi: "change", position: 2 }, attaque(1)] }, "se bat déjà"],
      [{ gestes: [{ quoi: "change", position: 6 }, attaque(1)] }, "pas engagé"],
      [{ miens: blesses, gestes: [{ quoi: "change", position: 3 }, attaque(1)] }, "à terre"],
    ] as [Partial<Parameters<typeof resoudreUnTourDouble>[0]>, string][]
  ) assertThrows(() => jouer(x), GesteRefuse, mot);
});

Deno.test("seul debout, il joue seul et l'autre place n'a rien à dire", () => {
  const t = jouer({ miennes: ["a", null], gestes: [attaque(2), null] });
  assertEquals(t.faits.length, 1);
});

Deno.test("EN FACE D'UN BRAVE : le premier tombé tient à un PV, un seul", () => {
  const siens = [bete("x", 1, 1), bete("y", 2, 1)];
  const t = jouer({ siens, enFaceTient: true });
  assertEquals([t.tenu, t.pv.get("x"), t.pv.get("y"), t.gagne], ["x", 1, 0, false]);
  assertEquals(t.faits.map((f) => f.quoi === "attaque" && f.ko), [false, true]);
  assertEquals(jouer({ siens }).tenu, null);
});

Deno.test("plus personne à frapper : le second geste ne fait rien", () => {
  const t = jouer({
    siens: [bete("x", 1, 1)],
    leurs: ["x", null],
    gestes: [attaque(1), attaque(2)],
  });
  assertEquals(t.faits.length, 1);
  assert(t.gagne);
});

Deno.test("une attaque qui rate se dit, et n'enlève rien", () => {
  const maladroit = bete("a", 1, 40, { capacites: [{ ...CHARGE, precision: 0 }] });
  const t = jouer({ miens: [maladroit, bete("b", 2)] });
  const rate = t.faits[0];
  assert(rate.quoi === "attaque" && !rate.touche && rate.degats === null);
  assertEquals(t.pv.get("x"), 40);
});

Deno.test("une Poké Ball ne se lance pas ici, et une place inconnue ne joue pas", () => {
  const ball = { objetId: 4, quantite: 1, slug: "poke-ball", nom: "Poké Ball" };
  assertThrows(
    () => jouer({ sac: [ball], gestes: [{ quoi: "objet", objetId: 4 }, attaque(1)] }),
    GesteRefuse,
    "ne s'utilise pas en combat",
  );
  assertEquals(jouer({ miennes: ["a", "fantome"] }).faits.length, 1);
});
