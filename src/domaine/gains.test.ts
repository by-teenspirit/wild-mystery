import { assertEquals } from "@std/assert";
import { experienceDeLEquipe, prime } from "./gains.ts";

const A = { pokemonId: "a", niveau: 5 };
const B = { pokemonId: "b", niveau: 5 };
const C = { pokemonId: "c", niveau: 45 };

Deno.test("TOUTE L'ÉQUIPE GAGNE, celui qui se bat en tête et en entier", () => {
  assertEquals(experienceDeLEquipe(10, A, [B, A, C], null), [
    { type: "xp", pokemonId: "a", gain: 40 },
    { type: "xp", pokemonId: "b", gain: 20 },
    //  Le barème suit le niveau de CHACUN : ×1 à 45, pas ×4.
    { type: "xp", pokemonId: "c", gain: 5 },
  ]);
});

Deno.test("un vaincu ajoute son niveau à tout le monde", () => {
  assertEquals(experienceDeLEquipe(10, A, [A, B], 12).map((g) => g.gain), [160, 80]);
});

Deno.test("sans dégâts ni vaincu, personne ne gagne rien", () => {
  assertEquals(experienceDeLEquipe(0, A, [A, B], null), []);
});

Deno.test("une capture sans combattant paie quand même l'équipe", () => {
  assertEquals(experienceDeLEquipe(0, null, [B], 10), [
    { type: "xp", pokemonId: "b", gain: 50 },
  ]);
});

Deno.test("la prime suit le niveau du vaincu", () => {
  assertEquals([5, 30, 60].map(prime), [20, 120, 240]);
});
