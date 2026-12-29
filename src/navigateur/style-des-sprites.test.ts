import { assert, assertEquals } from "@std/assert";
import { type CarteDeCouverture, Sprites, STYLES_DE_SPRITE } from "./sprites.ts";
import {
  adresseDansLeStyle,
  adresseDeLApercu,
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
    //  UN STYLE FIXE SERT SA COPIE RECADRÉE, plus l'image de PokeAPI et
    //  son vide (22 décembre).
    `${DEPOT}assets/sprites-figes/gba-ds/133.png`,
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
    `${DEPOT}assets/sprites-figes/gba-ds/133.png`,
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

Deno.test("CHAQUE APERÇU EXISTE, animé et figé, pour chaque style proposé", async () => {
  for (const { style } of STYLES_PROPOSES) {
    for (const anime of [true, false]) {
      const adresse = adresseDeLApercu(style, anime, DEPOT);
      const fichier = adresse.replace(DEPOT, "");
      const info = await Deno.stat(fichier);
      assert(info.isFile && info.size > 0, fichier);
    }
  }
});

Deno.test("UN APERÇU ANIMÉ BOUGE : le gif ou l'APNG a plus d'une image", async () => {
  //  On compte les images sans décoder : un gif porte un bloc 0x2C par
  //  image, un APNG un tronçon `fcTL` par image.
  for (const style of ["forum", "gen2", "gen3", "gen4", "retro", "showdown"] as const) {
    const octets = await Deno.readFile(adresseDeLApercu(style, true, DEPOT).replace(DEPOT, ""));
    const texte = new TextDecoder("latin1").decode(octets);
    const images = texte.startsWith("GIF")
      ? texte.split("\x00\x2c").length - 1
      : texte.split("fcTL").length - 1;
    assert(images > 1, `${style} : ${images} image(s)`);
  }
});

const TOUTES_LES_ESPECES = Object.keys(
  JSON.parse(Deno.readTextFileSync(new URL("../../data/especes.json", import.meta.url)))
    .especes,
).length;

Deno.test("LE PANNEAU PROPOSE TOUS LES STYLES, et la carte les connaît tous", () => {
  assertEquals(
    STYLES_PROPOSES.map((s) => s.style).sort(),
    [...STYLES_DE_SPRITE].sort(),
  );
  for (const { style } of STYLES_PROPOSES) {
    assert(CARTE.styles[style] !== undefined, style);
    //  AUCUN TROU : le repli couvre chaque espèce du Pokédex, formes
    //  comprises (994 depuis le 29 décembre) — compté dans le fichier
    //  des espèces, pas écrit à la main.
    assertEquals(Object.keys(CARTE.styles[style].especes).length, TOUTES_LES_ESPECES, style);
  }
});

Deno.test("UN APNG D'ÉMERAUDE est un sprite animé, et il se fige dans son style", () => {
  const apng = `${B}/versions/generation-iii/emerald/animated/133.png`;
  assertEquals(lireLeSprite(apng), { especeId: 133, anime: true });
  assertEquals(
    adresseDansLeStyle(`${DEPOT}assets/sprites-figes/gen3/133.png`, sprites, "forum", DEPOT),
    `${DEPOT}assets/sprites-figes/forum/133.png`,
  );
  assertEquals(
    adresseDansLeStyle(apng, sprites, "gen4", DEPOT),
    `${B}/versions/generation-iv/platinum/animated/133.png`,
  );
});

Deno.test("LE REPLI RESTE DANS LE PIXEL ART : Carchacrok en Rouge / Bleu", () => {
  //  Rouge/Bleu n'a que 151 Pokémon. Carchacrok (445) passe au pixel
  //  art de Platine, pas à la 3D de Showdown — et il est servi recadré.
  const entree = CARTE.styles["gen1"].especes["445"];
  assertEquals(entree.source, "versions/generation-iv/platinum/445.png");
  assertEquals(sprites.adresse(445, "gen1", "pokedex"), "assets/sprites-figes/gen1/445.png");
});
