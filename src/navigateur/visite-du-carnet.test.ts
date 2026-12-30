import { assertEquals } from "@std/assert";
import { ARRETS } from "./visite-du-carnet.ts";

Deno.test("SIX ARRÊTS, CHACUN SUR UN ONGLET QUI EXISTE DANS LE CARNET", async () => {
  const page = await Deno.readTextFile(new URL("../../pages/carnet.html", import.meta.url));
  assertEquals(ARRETS.length, 6);
  for (const a of ARRETS) {
    assertEquals([a.onglet, page.includes(`data-wm-carnet-onglet="${a.onglet}"`)], [
      a.onglet,
      true,
    ]);
    assertEquals(a.dit.length < 120, true);
  }
});

Deno.test("LES ARRÊTS SUIVENT L'ORDRE DE LA BARRE", async () => {
  const page = await Deno.readTextFile(new URL("../../pages/carnet.html", import.meta.url));
  const places = ARRETS.map((a) => page.indexOf(`data-wm-carnet-onglet="${a.onglet}"`));
  assertEquals(places, [...places].sort((x, y) => x - y));
});
