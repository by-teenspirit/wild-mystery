/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-marche.test.ts
//
//  QUELS MESSAGES SONT DU MARCHÉ. Tout le reste — le tableau, les
//  boutons, ce qu'ils écrivent — se mesure dans un vrai navigateur, par
//  outils/marche.mjs.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { messagesDuMarche } from "./module-marche.ts";

const RETIRE = "[[WM-MARCHE:retire,b1400000-0000-0000-0000-0000000000a1,37,14,f,]]";

type Faux = { readonly id: string; readonly marqueurs: readonly [string, boolean][] };

function page(messages: readonly Faux[]): Document {
  return {
    querySelectorAll: () =>
      messages.map((m) => ({
        closest: () => ({ id: m.id }),
        querySelectorAll: () =>
          m.marqueurs.map(([textContent, cite]) => ({
            textContent,
            closest: () => cite ? {} : null,
          })),
      })),
  } as unknown as Document;
}

const lus = (...m: readonly Faux[]): readonly number[] =>
  messagesDuMarche(page(m)).map((x) => x.id);

Deno.test("un message du marché est reconnu, avec son numéro", () => {
  assertEquals(lus({ id: "p15870", marqueurs: [[RETIRE, false]] }), [15870]);
});

Deno.test("UNE ANNONCE CITÉE N'EST PAS UNE ANNONCE", () => {
  assertEquals(lus({ id: "p1", marqueurs: [[RETIRE, true]] }), []);
  assertEquals(lus({ id: "p1", marqueurs: [[RETIRE, true], [RETIRE, false]] }), [1]);
  assertEquals(
    messagesDuMarche(
      page([{
        id: "p1",
        marqueurs: [[RETIRE, false], ["[[WM-MARCHE:x]]", false], [RETIRE, false]],
      }]),
    )
      .map((x) => x.rang),
    [1, 3],
    "PLUSIEURS GESTES, et un marqueur abîmé garde sa place",
  );
});

Deno.test("ni un autre marqueur, ni un marqueur abîmé, ni un bloc sans numéro", () => {
  assertEquals(
    lus(
      { id: "p1", marqueurs: [["[[WM-PANIER:990001x1]]", false]] },
      { id: "p2", marqueurs: [["[[WM-MARCHE:retire,x]]", false]] },
      { id: "apercu", marqueurs: [[RETIRE, false]] },
    ),
    [],
  );
});
