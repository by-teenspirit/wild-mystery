import { assertEquals } from "@std/assert";
import {
  COMPTES_QUI_PARLENT_EN_PNJ,
  entierEntre,
  lesPnj,
  lignesDeMission,
  lireLApparition,
  nomDuGardien,
  numeroDeMission,
  peutParlerEnPnj,
  photoDuBandeau,
  pnjDeLaCle,
  slugDeVille,
} from "./pnj.ts";

const lire = async (f: string) => JSON.parse(await Deno.readTextFile(f));
const attrs = (o: Record<string, string>) => (n: string) => o[n] ?? null;

Deno.test("SEULS ARCEUS ET LE MAÎTRE DU JEU PARLENT EN PNJ", () => {
  assertEquals(COMPTES_QUI_PARLENT_EN_PNJ, [1, 3]);
  assertEquals([1, 3].map(peutParlerEnPnj), [true, true]);
  assertEquals([2, 12, 0, null].map(peutParlerEnPnj), [false, false, false, false]);
});

Deno.test("LES VRAIS FICHIERS DONNENT LES PNJ, les gardiens et le Conseil 4", async () => {
  const pnj = lesPnj(
    await lire("data/pnj.json"),
    await lire("data/arenes.json"),
    await lire("data/equipes-de-champions.json"),
  );
  const cles = pnj.map((p) => p.cle);
  for (const c of ["boss", "michael", "syrus", "aulne", "refuge"]) {
    assertEquals(cles.includes(c), true, c);
  }
  const arenes = (await lire("data/arenes.json")).arenes as { slug: string }[];
  assertEquals(
    arenes.every((a) => cles.includes(`gardien-${a.slug}`)),
    true,
    "un gardien par arène et par colosseum",
  );
  for (const t of ["psy", "combat", "poison", "glace"]) {
    assertEquals(cles.includes(`conseil-${t}`), true, `conseil-${t}`);
  }
  assertEquals(new Set(cles).size, cles.length, "aucune clé en double");

  const feu = pnjDeLaCle(pnj, "gardien-feu");
  assertEquals(feu?.nom, "Le gardien de l’Arène Feu");
  assertEquals(feu?.theme, "type-feu");
  assertEquals(feu?.equipe.length, 6, "l'équipe de l'arène, entière");
  assertEquals(feu?.emblemes, feu?.equipe.slice(0, 1), "son emblème est son premier Pokémon");
  assertEquals(pnjDeLaCle(pnj, "michael")?.equipe, [], "Michael ne montre pas d'équipe");
  assertEquals(pnjDeLaCle(pnj, "conseil-psy")?.equipe.length, 6, "le Conseil 4 a la sienne");
  assertEquals(pnjDeLaCle(pnj, "syrus")?.mission, "Mission du laboratoire");
  assertEquals(pnjDeLaCle(pnj, "boss")?.mission, "Ordre de mission");
  assertEquals(pnjDeLaCle(pnj, "aulne")?.mission, null, "Aulne ne donne pas de mission");
  assertEquals(pnjDeLaCle(pnj, "syrus")?.decor, "samaragd");
  assertEquals(feu?.decor, "station-service", "le gardien prend la ville de son arène");
  assertEquals(pnjDeLaCle(pnj, "conseil-glace")?.decor, "mont-bataille");
  //  CHAQUE DÉCOR EST UNE PHOTO QUI EXISTE : un nom faux donnerait une
  //  bulle sans fond, sans que rien ne le dise.
  for (const p of pnj) {
    if (p.decor === null) continue;
    const stat = await Deno.stat(`assets/zones/${p.decor}.jpg`).catch(() => null);
    assertEquals(stat?.isFile, true, `${p.cle} : assets/zones/${p.decor}.jpg`);
  }
});

Deno.test("le nom d'une ville donne celui de sa photo", () => {
  assertEquals(slugDeVille("Station Service"), "station-service");
  assertEquals(slugDeVille("Port-Amarée"), "port-amaree");
  assertEquals(slugDeVille("Île Ténèbra"), "ile-tenebra");
});

Deno.test("le nom d'un gardien suit son lieu", () => {
  assertEquals(nomDuGardien("Arène Eau"), "Le gardien de l’Arène Eau");
  assertEquals(nomDuGardien("Colosseum de Rhode"), "Le gardien du Colosseum de Rhode");
});

Deno.test("UNE ENTRÉE ABÎMÉE TOMBE SEULE, et un portrait n'est qu'une adresse https", () => {
  const pnj = lesPnj(
    {
      pnj: [
        { cle: "ok", nom: "Ok", theme: "labo", portrait: "javascript:alert(1)", decor: "../x" },
        { cle: "sans-nom", theme: "labo" },
        { cle: "Mauvaise Clé", nom: "X", theme: "labo" },
        { cle: "couleur", nom: "X", theme: "fuchsia" },
        { cle: "ok", nom: "Doublon", theme: "ombre" },
        {
          cle: "image",
          nom: "Img",
          theme: "type-eau",
          portrait: "https://i.servimg.com/a.png",
        },
      ],
    },
    null,
    null,
  );
  assertEquals(pnj.map((p) => p.cle), ["ok", "image"]);
  assertEquals(pnj[0].portrait, null);
  assertEquals(pnj[0].decor, null, "un décor qui n'est pas un nom de photo tombe");
  assertEquals(pnj[0].signature, "Ok", "sans signature, le nom signe");
  assertEquals(pnj[1].portrait, "https://i.servimg.com/a.png");
  assertEquals(lesPnj(null, 3, "x"), []);
});

Deno.test("la clé d'un message se lit sans casse ni espaces", () => {
  const pnj = lesPnj(
    { pnj: [{ cle: "syrus", nom: "Prof. Syrus", theme: "labo" }] },
    null,
    null,
  );
  assertEquals(pnjDeLaCle(pnj, " Syrus ")?.nom, "Prof. Syrus");
  assertEquals(pnjDeLaCle(pnj, "inconnu"), null);
  assertEquals(pnjDeLaCle(pnj, null), null);
});

Deno.test("UN NOMBRE TAPÉ DANS UN ATTRIBUT est borné, ou ignoré", () => {
  assertEquals(entierEntre("32", 1, 100), 32);
  assertEquals(entierEntre(" 5 ", 0, 5), 5);
  assertEquals(["101", "-3", "3.5", "abc", "", null].map((x) => entierEntre(x, 1, 100)), [
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
});

Deno.test("UNE APPARITION SANS ESPÈCE N'EN EST PAS UNE", () => {
  assertEquals(
    lireLApparition(attrs({
      "data-wm-obscur": "359",
      "data-wm-niveau": "32",
      "data-wm-etoiles": "4",
      "data-wm-lieu": " Île Ténèbra ",
    })),
    { espece: 359, niveau: 32, etoiles: 4, lieu: "Île Ténèbra" },
  );
  assertEquals(
    lireLApparition(attrs({ "data-wm-obscur": "359", "data-wm-etoiles": "9" })),
    { espece: 359, niveau: null, etoiles: null, lieu: "" },
  );
  assertEquals(lireLApparition(attrs({ "data-wm-obscur": "absol" })), null);
});

Deno.test("une mission ne montre que ses lignes remplies, dans l'ordre", () => {
  assertEquals(
    lignesDeMission(attrs({
      "data-wm-gain": "500 ₽",
      "data-wm-pour": "Linus",
      "data-wm-ou": "  ",
    })),
    [{ mot: "Pour", valeur: "Linus" }, { mot: "Ce que ça rapporte", valeur: "500 ₽" }],
  );
  assertEquals(numeroDeMission("014"), "014");
  assertEquals(numeroDeMission("<b>1</b>"), null);
});

Deno.test("le bandeau d'une annonce est un nom de photo, jamais une adresse", () => {
  assertEquals(photoDuBandeau("Phenacit"), "phenacit");
  assertEquals(photoDuBandeau("mont-bataille"), "mont-bataille");
  assertEquals(photoDuBandeau("https://exemple.test/x.jpg"), null);
  assertEquals(photoDuBandeau("../x"), null);
  assertEquals(photoDuBandeau(null), null);
});
