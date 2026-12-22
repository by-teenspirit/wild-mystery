import { assertEquals } from "@std/assert";
import { affichageNet, estUnSprite } from "./sprite-net.ts";

const t = (largeur: number, hauteur: number) => ({ largeur, hauteur });

Deno.test("un sprite plus petit que sa case garde ×1, et c'est net partout", () => {
  const a = affichageNet(t(48, 50), t(56, 56), 1);
  assertEquals(a?.echelle, 1);
  assertEquals(a?.nette, true);
});

Deno.test("JAMAIS AGRANDI : un petit sprite dans une grande case reste à ×1", () => {
  const a = affichageNet(t(40, 44), t(96, 96), 2);
  assertEquals([a?.largeur, a?.hauteur, a?.echelle, a?.nette], [40, 44, 1, true]);
});

Deno.test("jamais agrandi, quelle que soit la densité de l'écran", () => {
  for (const d of [1, 1.25, 1.5, 2, 3]) {
    for (
      const [image, case_] of [[t(60, 60), t(96, 96)], [t(20, 20), t(200, 200)], [
        t(38, 38),
        t(48, 48),
      ]]
    ) {
      const a = affichageNet(image, case_, d);
      assertEquals(a !== null && a.echelle <= 1, true, `×${a?.echelle} à la densité ${d}`);
    }
  }
});

Deno.test("Absol recadré (57 × 92) dans une case de 46 : ½ net, car il ne perd presque rien", () => {
  const a = affichageNet(t(57, 92), t(46, 46), 2);
  assertEquals([a?.echelle, a?.nette], [0.5, true]);
});

Deno.test("KRANIDOS À LA PENSION (48 × 68 dans 64) : on garde 94 %, ½ le rapetisserait", () => {
  const a = affichageNet(t(48, 68), t(56, 64), 2);
  assertEquals(a?.nette, false);
  assertEquals(Math.round((a?.echelle ?? 0) * 100), 94);
});

Deno.test("½ n'est pas net sur un écran ordinaire", () => {
  assertEquals(affichageNet(t(57, 92), t(46, 46), 1)?.nette, false);
});

Deno.test("un zoom du navigateur à 1,5 : le sprite reste à ×1", () => {
  const a = affichageNet(t(20, 20), t(56, 56), 1.5);
  assertEquals(a?.echelle, 1);
});

Deno.test("une case dont on ne connaît pas la taille, ou une image pas chargée : rien", () => {
  assertEquals(affichageNet(t(0, 0), t(56, 56), 2), null);
  assertEquals(affichageNet(t(40, 40), t(0, 56), 2), null);
});

Deno.test("une image bien trop grande pour sa case n'est pas réduite en timbre-poste", () => {
  assertEquals(affichageNet(t(512, 512), t(56, 56), 2), null);
});

Deno.test("seuls les sprites sont concernés", () => {
  assertEquals(
    estUnSprite(
      "https://by-teenspirit.github.io/wild-mystery/assets/sprites-figes/forum/359.png",
    ),
    true,
  );
  assertEquals(
    estUnSprite(
      "https://cdn.jsdelivr.net/gh/PokeAPI/sprites@abc/sprites/pokemon/versions/generation-vii/ultra-sun-ultra-moon/580.gif",
    ),
    true,
  );
  assertEquals(estUnSprite("https://i.servimg.com/u/f62/20/14/avatar.gif"), false);
  assertEquals(
    estUnSprite("https://by-teenspirit.github.io/wild-mystery/img/medailles/or.png"),
    false,
  );
});
