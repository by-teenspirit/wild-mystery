import { assert, assertEquals } from "@std/assert";
import { type CarteDeCouverture, Sprites } from "./sprites.ts";
import {
  adresseDansLeStyle,
  adresseDeLApercu,
  BASE_POKEAPI,
  ESPECE_DE_L_APERCU,
  lireLeSprite,
  STYLES_PROPOSES,
} from "./style-des-sprites.ts";

const CARTE = JSON.parse(
  await Deno.readTextFile("data/sprites-couverture.json"),
) as CarteDeCouverture;
const sprites = new Sprites(CARTE);
const DEPOT = "https://by-teenspirit.github.io/wild-mystery/";
const B = CARTE.base;

Deno.test("on reconnaît un sprite figé du dépôt, dans les trois styles", () => {
  assertEquals(lireLeSprite(`${DEPOT}assets/sprites-figes/forum/359.png`), {
    especeId: 359,
    anime: false,
  });
  assertEquals(lireLeSprite(`${DEPOT}assets/sprites-figes/retro/359.png`), {
    especeId: 359,
    anime: false,
  });
  assertEquals(lireLeSprite(`${DEPOT}assets/sprites-figes/gba-ds/359.png`), {
    especeId: 359,
    anime: false,
  });
});

Deno.test("on reconnaît un gif animé de PokeAPI, et un png fixe de PokeAPI", () => {
  assertEquals(lireLeSprite(`${B}/versions/generation-vii/ultra-sun-ultra-moon/580.gif`), {
    especeId: 580,
    anime: true,
  });
  assertEquals(lireLeSprite(`${B}/versions/generation-iii/emerald/133.png`), {
    especeId: 133,
    anime: false,
  });
  assertEquals(lireLeSprite(`${B}/other/showdown/1000.gif`), { especeId: 1000, anime: true });
});

Deno.test("LE CHROMATIQUE N'EST PAS UN STYLE : il n'est jamais réécrit", () => {
  assertEquals(lireLeSprite(`${DEPOT}assets/sprites-figes/forum-chromatique/359.png`), null);
  assertEquals(
    lireLeSprite(`${B}/versions/generation-vii/ultra-sun-ultra-moon/shiny/359.gif`),
    null,
  );
  assertEquals(lireLeSprite(`${B}/other/showdown/shiny/1000.gif`), null);
});

Deno.test("ni les objets, ni les illustrations, ni les avatars", () => {
  assertEquals(lireLeSprite(`${B}/other/official-artwork/133.png`), null);
  assertEquals(lireLeSprite(`${B}/other/home/133.png`), null);
  assertEquals(
    lireLeSprite(
      "https://raw.githubusercontent.com/PokeAPI/sprites/x/sprites/items/potion.png",
    ),
    null,
  );
  assertEquals(lireLeSprite("https://i.servimg.com/u/f62/20/14/133.png"), null);
});

Deno.test("un figé du forum devient le figé du style choisi", () => {
  assertEquals(
    adresseDansLeStyle(`${DEPOT}assets/sprites-figes/forum/133.png`, sprites, "retro", DEPOT),
    `${DEPOT}assets/sprites-figes/retro/133.png`,
  );
  assertEquals(
    adresseDansLeStyle(`${DEPOT}assets/sprites-figes/forum/133.png`, sprites, "gba-ds", DEPOT),
    `${B}/versions/generation-iii/emerald/133.png`,
  );
});

Deno.test("un animé reste animé si le style bouge, et devient fixe sinon", () => {
  const anime = `${B}/versions/generation-vii/ultra-sun-ultra-moon/133.gif`;
  assertEquals(
    adresseDansLeStyle(anime, sprites, "retro", DEPOT),
    `${B}/versions/generation-v/black-white/animated/133.gif`,
  );
  assertEquals(
    adresseDansLeStyle(anime, sprites, "gba-ds", DEPOT),
    `${B}/versions/generation-iii/emerald/133.png`,
  );
});

Deno.test("revenir au style du forum depuis un autre style", () => {
  assertEquals(
    adresseDansLeStyle(`${DEPOT}assets/sprites-figes/retro/133.png`, sprites, "forum", DEPOT),
    `${DEPOT}assets/sprites-figes/forum/133.png`,
  );
});

Deno.test("déjà dans le bon style : rien à changer", () => {
  assertEquals(
    adresseDansLeStyle(`${DEPOT}assets/sprites-figes/forum/133.png`, sprites, "forum", DEPOT),
    null,
  );
});

Deno.test("MOINS DE MOUVEMENT : un animé devient figé, quel que soit le style", () => {
  const calme = new Sprites(CARTE, true);
  assertEquals(
    adresseDansLeStyle(
      `${B}/versions/generation-vii/ultra-sun-ultra-moon/133.gif`,
      calme,
      "retro",
      DEPOT,
    ),
    `${DEPOT}assets/sprites-figes/retro/133.png`,
  );
});

Deno.test("LES ADRESSES DE L'APERÇU sont celles que la carte donnerait", () => {
  assertEquals(BASE_POKEAPI, CARTE.base);
  for (const { style } of STYLES_PROPOSES) {
    for (const anime of [true, false]) {
      const attendu = sprites.adresse(ESPECE_DE_L_APERCU, style, anime ? "zone" : "pokedex");
      assert(attendu !== null);
      const complet = attendu.startsWith("assets/") ? `${DEPOT}${attendu}` : attendu;
      assertEquals(
        adresseDeLApercu(style, anime, DEPOT),
        complet,
        `${style} ${anime ? "animé" : "figé"}`,
      );
    }
  }
});

Deno.test("les trois styles proposés sont les trois que la carte connaît", () => {
  assertEquals(STYLES_PROPOSES.map((s) => s.style).sort(), ["forum", "gba-ds", "retro"]);
  for (const { style } of STYLES_PROPOSES) assert(CARTE.styles[style] !== undefined);
});
