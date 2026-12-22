import { assertEquals } from "@std/assert";
import { seuil } from "../domaine/experience.ts";
import { jaugeDuGain, SEGMENTS_MAX } from "./jauge-d-experience.ts";

//  Les seuils dont on se sert, tirés de la vraie courbe :
//  niv. 5 → 1 500, 6 → 2 100, 7 → 2 800, 20 → 21 000, 21 → 23 100,
//  22 → 25 300, 23 → 27 600.

Deno.test("UN GAIN QUI RESTE DANS LE NIVEAU : un seul segment, gris puis vert", () => {
  //  Kabuto niv. 5, à 1 620 XP (20 % du niveau), gagne 150.
  const j = jaugeDuGain(5, 1620, 150);
  assertEquals(j, {
    niveauAvant: 5,
    niveauApres: 5,
    niveauxGagnes: 0,
    segments: [{ niveau: 5, acquis: 20, gagne: 25 }],
    resteAvantLeSuivant: 2100 - 1770,
  });
});

Deno.test("DEUX NIVEAUX PASSÉS : trois segments, le premier entamé, celui du milieu plein", () => {
  //  Absol niv. 20, à 22 470 XP (70 % du niveau 20), gagne 3 750 :
  //  il finit à 26 220, soit 40 % des 2 300 du niveau 22.
  const j = jaugeDuGain(20, 22470, 3750);
  assertEquals(j?.niveauApres, 22);
  assertEquals(j?.niveauxGagnes, 2);
  assertEquals(j?.segments, [
    { niveau: 20, acquis: 70, gagne: 30 },
    { niveau: 21, acquis: 0, gagne: 100 },
    { niveau: 22, acquis: 0, gagne: 40 },
  ]);
  assertEquals(j?.resteAvantLeSuivant, 27600 - 26220);
});

Deno.test("atteindre pile le seuil fait passer le niveau, avec un segment vide derrière", () => {
  const j = jaugeDuGain(6, 2100, 700);
  assertEquals(j?.niveauApres, 7);
  assertEquals(j?.segments, [
    { niveau: 6, acquis: 0, gagne: 100 },
    { niveau: 7, acquis: 0, gagne: 0 },
  ]);
  assertEquals(j?.resteAvantLeSuivant, seuil(8) - 2800);
});

Deno.test("UN PETIT GAIN NE DISPARAÎT PAS À L'ARRONDI", () => {
  //  3 XP sur les 2 200 du niveau 21 : 0,14 %, arrondi à zéro. La
  //  jauge doit quand même en montrer un peu.
  const j = jaugeDuGain(21, 23100, 3);
  assertEquals(j?.segments, [{ niveau: 21, acquis: 0, gagne: 1 }]);
});

Deno.test("acquis et gagné ensemble ne dépassent jamais cent", () => {
  //  99,9 % déjà acquis, et un gain qui arrondirait à 1.
  const j = jaugeDuGain(20, 23097, 1);
  const s = j?.segments[0];
  assertEquals(s !== undefined && s.acquis + s.gagne <= 100, true);
});

Deno.test("BEAUCOUP DE NIVEAUX D'UN COUP : le milieu se plie en un segment", () => {
  //  Niv. 2 → bien plus loin. Le premier et le dernier restent, les
  //  niveaux entiers du milieu tiennent en un seul segment.
  const j = jaugeDuGain(2, 300, 5000);
  const s = j?.segments ?? [];
  assertEquals(s.length, 3);
  assertEquals(s.length <= SEGMENTS_MAX, true);
  assertEquals(s[0].niveau, 2);
  assertEquals(s[1].niveau, 3);
  assertEquals(s[1].jusqua, (j?.niveauApres ?? 0) - 1);
  assertEquals([s[1].acquis, s[1].gagne], [0, 100]);
  assertEquals(s[2].niveau, j?.niveauApres);
});

Deno.test("jusqu'à quatre segments, rien n'est plié", () => {
  //  Niv. 5 à 1 500 → assez pour finir dans le niveau 8 : quatre
  //  segments, 5, 6, 7 et 8.
  const j = jaugeDuGain(5, 1500, seuil(8) - 1500 + 10);
  assertEquals(j?.segments.map((s) => s.niveau), [5, 6, 7, 8]);
  assertEquals(j?.segments.some((s) => s.jusqua !== undefined), false);
});

Deno.test("AU NIVEAU 100 la jauge est pleine et rien ne reste", () => {
  const j = jaugeDuGain(100, seuil(100) + 500, 285);
  assertEquals(j, {
    niveauAvant: 100,
    niveauApres: 100,
    niveauxGagnes: 0,
    segments: [{ niveau: 100, acquis: 100, gagne: 0 }],
    resteAvantLeSuivant: null,
  });
});

Deno.test("un gain qui mène au niveau 100 s'arrête là", () => {
  const j = jaugeDuGain(99, seuil(99), seuil(100) - seuil(99) + 10_000);
  assertEquals(j?.niveauApres, 100);
  assertEquals(j?.resteAvantLeSuivant, null);
  assertEquals(j?.segments.at(-1), { niveau: 100, acquis: 100, gagne: 0 });
});

Deno.test("une expérience sous le seuil de son niveau ne fait pas de jauge négative", () => {
  //  Une donnée incohérente — une base corrigée à la main — ne doit
  //  pas dessiner une barre à -30 %.
  const j = jaugeDuGain(20, 20000, 500);
  assertEquals(j?.segments[0].acquis, 0);
});

Deno.test("SANS DONNÉES SÛRES, PAS DE JAUGE", () => {
  for (
    const [n, x, g] of [
      [0, 100, 10],
      [101, 100, 10],
      [5.5, 1500, 10],
      [5, -1, 10],
      [5, Number.NaN, 10],
      [5, 1500, 0],
      [5, 1500, -20],
      [5, 1500, Number.POSITIVE_INFINITY],
    ]
  ) {
    assertEquals(jaugeDuGain(n, x, g), null, `${n} ${x} ${g}`);
  }
});
