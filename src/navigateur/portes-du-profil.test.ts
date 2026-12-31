import { assertEquals } from "@std/assert";
import { portesDepuis } from "./portes-du-profil.ts";

Deno.test("LES PORTES DU PROFIL : présentation, fiche, carte, seulement celles qui existent", () => {
  assertEquals(
    portesDepuis({ presentation: { sujet: 1101, validee: true }, fiche: 1301, carte: 1201 })
      .map((p) => [
        p.cle,
        p.href,
        p.dit,
      ]),
    [
      ["presentation", "/t1101-", "validée"],
      ["fiche", "/t1301-", "liens, RP, famille"],
      ["carte", "/t1201-", "équipe, sac, badges"],
    ],
  );
  assertEquals(
    portesDepuis({ presentation: { sujet: 1102, validee: false }, fiche: null, carte: null })
      .map((p) => p.dit),
    ["en cours de validation"],
  );
  assertEquals(portesDepuis({ presentation: { sujet: -3 }, fiche: "12", carte: 0 }), []);
  assertEquals(portesDepuis(null), []);
});
