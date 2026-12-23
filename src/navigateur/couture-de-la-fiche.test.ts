// ════════════════════════════════════════════════════════════════════
//  Ce que ces tests protègent : aux deux bouts, une seule image se voit,
//  et la poignée reste attrapable quelle que soit la largeur du cadre.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { coudre, glisser } from "./couture-de-la-fiche.ts";

Deno.test("à 0, la nuit a disparu", () => {
  const c = coudre(0, 580, 322);
  assertEquals(c.decoupe, 'path("M0 0 H0 C0 103 0 186.8 0 322 H0 Z")');
  assertEquals(c.nuit, false);
});

Deno.test("à 100, la nuit couvre toute la largeur", () => {
  const c = coudre(100, 580, 322);
  assertEquals(c.decoupe, 'path("M0 0 H580 C580 103 580 186.8 580 322 H0 Z")');
  assertEquals(c.nuit, true);
});

Deno.test("le trait suit le bord de la découpe", () => {
  const c = coudre(45, 580, 322);
  const bord = c.decoupe.slice('path("M0 0 H'.length, -' H0 Z")'.length);
  assertEquals(c.trait, `M${bord.replace(" ", " 0 ")}`);
});

Deno.test("la poignée ne sort jamais du cadre", () => {
  for (const largeur of [280, 360, 580]) {
    for (const p of [0, 50, 100]) {
      const { poignee } = coudre(p, largeur, 200);
      assert(poignee >= 24 && poignee <= largeur - 24, `${p} sur ${largeur} : ${poignee}`);
    }
  }
});

Deno.test("une position hors bornes ou illisible est ramenée dans le cadre", () => {
  assertEquals(coudre(-20, 580, 322), coudre(0, 580, 322));
  assertEquals(coudre(300, 580, 322), coudre(100, 580, 322));
  assertEquals(coudre(NaN, 580, 322), coudre(0, 580, 322));
});

Deno.test("le thème bascule passé la moitié", () => {
  assertEquals(coudre(50, 580, 322).nuit, false);
  assertEquals(coudre(50.5, 580, 322).nuit, true);
});

Deno.test("le glissement part du départ et finit exactement au but", () => {
  assertEquals(glisser(20, 100, 0, 600), 20);
  assertEquals(glisser(20, 100, 600, 600), 100);
  assertEquals(glisser(20, 100, 9000, 600), 100);
  assertEquals(glisser(20, 100, 10, 0), 100);
});

Deno.test("le glissement avance toujours dans le même sens", () => {
  let avant = 100;
  for (let t = 60; t <= 600; t += 60) {
    const ici = glisser(100, 0, t, 600);
    assert(ici < avant);
    avant = ici;
  }
});
