import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  appliquerUnModele,
  habiller,
  habillerLeTexte,
  lireUneMiseEnPage,
  MISE_EN_PAGE_DE_DEPART,
  type MiseEnPage,
  TOUT_LE_GROUPE,
  visagesMontres,
} from "./mise-en-page.ts";
import { actionDuBrouillon, avecAction } from "./redaction.ts";

const M: MiseEnPage = {
  ...MISE_EN_PAGE_DE_DEPART,
  tete: {
    titre: "",
    lieu: "Le refuge",
    quand: "du 3 au 5 brumaire",
    heure: "5 h 40",
    tw: "froid",
    image: "",
    surtitre: "",
    citation: "",
  },
  voix: [
    { cle: "moi", nom: "Jake", image: "", couleur: "#8b4725", forme: "gras" },
    {
      cle: "autre",
      nom: "Murphy",
      image: "https://i.servimg.com/u/f1/m.gif",
      couleur: "#275e7a",
      forme: "barre",
    },
    { cle: "pnj", nom: "La gardienne", image: "", couleur: "#3d5523", forme: "bulle" },
  ],
};

Deno.test("mise en page — une réplique prend la forme de sa voix", () => {
  assertEquals(
    habillerLeTexte('Il dit <span data-wm-voix="moi">« Oui. »</span>', M),
    'Il dit <span class="wm-rpm__voix wm-rpm__voix--gras" style="color:#8b4725;--rp-voix:#8b4725">« Oui. »</span>',
  );
});

Deno.test("mise en page — une bulle porte le visage de qui parle", () => {
  const h = habillerLeTexte('<span data-wm-voix="pnj">« Fermez. »</span>', M);
  assertStringIncludes(
    h,
    '<span class="wm-rpm__bulle"><span class="wm-rpm__bulle-visage wm-rpm__bulle-visage--initiales"',
  );
  assertStringIncludes(h, ">LG</span>");
  assert(h.endsWith("« Fermez. »</span></span>"));
});

Deno.test("mise en page — une voix inconnue redevient du texte", () => {
  assertEquals(
    habillerLeTexte('<span data-wm-voix="pnj:7">« Qui ? »</span> fin', {
      ...M,
      voix: M.voix.slice(0, 2),
    }),
    "« Qui ? » fin",
  );
});

Deno.test("mise en page — pensée, note et scène ont leurs classes", () => {
  assertEquals(
    habillerLeTexte(
      '<span data-wm-pensee="">a</span><span data-wm-hrp="">b</span><div data-wm-scene="">* * *</div>',
      M,
    ),
    '<span class="wm-rpm__pensee">a</span><span class="wm-rpm__hrp">b</span><div class="wm-rpm__scene">* * *</div>',
  );
});

Deno.test("mise en page — l'habillage tient sur une ligne, le texte garde ses retours", () => {
  const h = habiller("Un.\nDeux.", M, { titre: "La brume" });
  assertEquals(h.split("\n").length, 2);
  assertStringIncludes(h, '">La brume</p>');
  assertStringIncludes(h, '<p class="wm-rpm__titre" style="font-family:Fraunces');
  assertStringIncludes(h, "Le refuge</span>");
  assertStringIncludes(h, '<p class="wm-rpm__tw">TW : froid</p>');
  assert(h.startsWith('<div class="wm-rpm wm-rpm--bandeau wm-rpm--lac"'));
});

Deno.test("mise en page — ce qui est éteint ne sort pas", () => {
  const h = habiller("x", { ...M, montre: { ...M.montre, tw: false, heure: false } }, {
    titre: "T",
  });
  assert(!h.includes("TW :"));
  assert(!h.includes("5 h 40"));
  assertStringIncludes(h, "du 3 au 5 brumaire");
});

Deno.test("mise en page — le texte des champs est échappé", () => {
  const h = habiller("x", { ...M, tete: { ...M.tete, lieu: '<b onclick="x">ici</b>' } }, {
    titre: "T",
  });
  assertStringIncludes(h, "&lt;b onclick=&quot;x&quot;&gt;ici&lt;/b&gt;");
});

Deno.test("mise en page — l'action de zone reste à la fin, hors de l'habillage", () => {
  const corps = avecAction("Elle fouille.", { type: "fouiller" });
  const h = habiller(corps, M, { titre: "T" });
  assertEquals(actionDuBrouillon(h)?.type, "fouiller");
  assert(h.indexOf("</div></div>") < h.lastIndexOf("[[WM-ACTION"));
});

Deno.test("mise en page — les visages : les premiers, ou tout le groupe", () => {
  assertEquals(visagesMontres(M).map((v) => v.nom), ["Jake", "Murphy"]);
  assertEquals(
    visagesMontres({ ...M, visages: { nombre: TOUT_LE_GROUPE, forme: "rond" } }).length,
    3,
  );
  assertEquals(visagesMontres({ ...M, visages: { nombre: 0, forme: "rond" } }).length, 0);
});

Deno.test("mise en page — ce que la base rend est remis d'aplomb", () => {
  assertEquals(lireUneMiseEnPage(null), null);
  assertEquals(lireUneMiseEnPage("x"), null);
  const lue = lireUneMiseEnPage({
    forme: "inconnue",
    teinte: "nuit",
    visages: { nombre: 5 },
    tete: { image: "javascript:alert(1)", lieu: "Ici" },
    voix: [{ cle: "moi", nom: "J", couleur: "rouge", forme: "bulle" }, { cle: "x", nom: "?" }],
  });
  assertEquals(lue?.forme, "bandeau");
  assertEquals(lue?.teinte, "nuit");
  assertEquals(lue?.visages.nombre, 2);
  assertEquals(lue?.tete.image, "");
  assertEquals(lue?.tete.lieu, "Ici");
  assertEquals(lue?.voix.map((v) => [v.cle, v.couleur, v.forme]), [[
    "moi",
    "#4e3b30",
    "bulle",
  ]]);
});

Deno.test("mise en page — un modèle change la forme, pas la scène", () => {
  const modele: MiseEnPage = {
    ...MISE_EN_PAGE_DE_DEPART,
    forme: "nuit",
    voix: [{ cle: "moi", nom: "", image: "", couleur: "#f0a97f", forme: "bulle" }],
  };
  const r = appliquerUnModele(M, modele);
  assertEquals(r.forme, "nuit");
  assertEquals(r.tete.lieu, "Le refuge");
  assertEquals(r.voix[0], { ...M.voix[0], couleur: "#f0a97f", forme: "bulle" });
  assertEquals(r.voix[1], M.voix[1]);
});
