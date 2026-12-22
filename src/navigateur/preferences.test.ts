import { assertEquals } from "@std/assert";
import {
  CLE_CARTE,
  CLE_CONFORT,
  CLE_SPRITES,
  CLE_TAILLE,
  CLE_THEME,
  Preferences,
  type Stockage,
} from "./preferences.ts";
import { REGLAGES_PAR_DEFAUT } from "./carte-reglages.ts";

class StockageEnMemoire implements Stockage {
  readonly contenu = new Map<string, string>();
  refuseLaLecture = false;
  refuseLEcriture = false;

  lire(cle: string): string | null {
    if (this.refuseLaLecture) throw new Error("stockage inaccessible");
    return this.contenu.get(cle) ?? null;
  }

  ecrire(cle: string, valeur: string): void {
    if (this.refuseLEcriture) throw new Error("stockage en lecture seule");
    this.contenu.set(cle, valeur);
  }
}

function monter(): { stockage: StockageEnMemoire; prefs: Preferences } {
  const stockage = new StockageEnMemoire();
  return { stockage, prefs: new Preferences(stockage) };
}

Deno.test("sans rien d'enregistré, on tombe sur les défauts", () => {
  const { prefs } = monter();
  assertEquals(prefs.theme(), "systeme");
  assertEquals(prefs.styleDeSprite(), "forum");
});

Deno.test("ce qu'on pose se relit", () => {
  const { prefs } = monter();
  prefs.poserTheme("sombre");
  prefs.poserStyleDeSprite("gba-ds");
  assertEquals(prefs.theme(), "sombre");
  assertEquals(prefs.styleDeSprite(), "gba-ds");
});

Deno.test("les deux préférences ne se marchent pas dessus", () => {
  const { stockage, prefs } = monter();
  prefs.poserTheme("clair");
  prefs.poserStyleDeSprite("retro");
  assertEquals(stockage.contenu.get(CLE_THEME), "clair");
  assertEquals(stockage.contenu.get(CLE_SPRITES), "retro");
});

// ── ce qui sort du stockage n'est pas de confiance ───────────────────

Deno.test("une valeur trafiquée retombe sur le défaut au lieu de passer", () => {
  // localStorage s'écrit depuis la console du joueur. Ce qui en sort est
  // une entrée extérieure, au même titre qu'un paramètre d'URL.
  const { stockage, prefs } = monter();
  for (const ordure of ["", "dark", "SOMBRE", "{}", "forum ", "../../etc"]) {
    stockage.contenu.set(CLE_THEME, ordure);
    stockage.contenu.set(CLE_SPRITES, ordure);
    assertEquals(prefs.theme(), "systeme", ordure);
    assertEquals(prefs.styleDeSprite(), "forum", ordure);
  }
});

Deno.test("un stockage qui refuse la lecture ne casse pas la page", () => {
  const { stockage, prefs } = monter();
  stockage.refuseLaLecture = true;
  assertEquals(prefs.theme(), "systeme");
  assertEquals(prefs.styleDeSprite(), "forum");
});

Deno.test("un stockage qui refuse l'écriture ne casse pas la page non plus", () => {
  // Navigation privée : la préférence ne tiendra pas d'une page à
  // l'autre. C'est un désagrément, pas un bogue.
  const { stockage, prefs } = monter();
  stockage.refuseLEcriture = true;
  prefs.poserTheme("sombre");
  assertEquals(prefs.theme(), "systeme");
});

Deno.test("les réglages de la carte se posent et se relisent", () => {
  const { prefs } = monter();
  assertEquals(prefs.reglagesDeCarte(), REGLAGES_PAR_DEFAUT);
  const choisis = { ...REGLAGES_PAR_DEFAUT, filtre: "ville", activite: true } as const;
  prefs.poserReglagesDeCarte(choisis);
  assertEquals(prefs.reglagesDeCarte(), choisis);
});

Deno.test("les réglages de la carte ne touchent ni au thème ni aux sprites", () => {
  const { stockage, prefs } = monter();
  prefs.poserTheme("sombre");
  prefs.poserReglagesDeCarte({ ...REGLAGES_PAR_DEFAUT, noms: false });
  assertEquals(prefs.theme(), "sombre");
  assertEquals(stockage.contenu.has(CLE_CARTE), true);
});

Deno.test("un stockage qui refuse rend les réglages de carte par défaut", () => {
  const { stockage, prefs } = monter();
  stockage.refuseLaLecture = true;
  assertEquals(prefs.reglagesDeCarte(), REGLAGES_PAR_DEFAUT);
  stockage.refuseLaLecture = false;
  stockage.refuseLEcriture = true;
  prefs.poserReglagesDeCarte({ ...REGLAGES_PAR_DEFAUT, qui: true });
  assertEquals(prefs.reglagesDeCarte(), REGLAGES_PAR_DEFAUT);
});

Deno.test("LA TAILLE DU TEXTE se pose et se relit, à part des conforts", () => {
  const { stockage, prefs } = monter();
  assertEquals(prefs.taille(), 1);
  prefs.poserConforts(["liens"]);
  prefs.poserTaille(1.3);
  assertEquals([prefs.taille(), prefs.conforts()], [1.3, ["liens"]]);
  assertEquals(stockage.contenu.get(CLE_TAILLE), "1.3");
});

Deno.test("l'ancien « grossir le texte » coché devient le palier 115 %", () => {
  const { stockage, prefs } = monter();
  stockage.contenu.set(CLE_CONFORT, "animations,texte");
  assertEquals([prefs.taille(), prefs.conforts()], [1.15, ["animations"]]);
});

Deno.test("un stockage qui refuse rend la taille par défaut", () => {
  const { stockage, prefs } = monter();
  stockage.refuseLaLecture = true;
  assertEquals(prefs.taille(), 1);
});
