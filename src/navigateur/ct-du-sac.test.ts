// ════════════════════════════════════════════════════════════════════
//  src/navigateur/ct-du-sac.test.ts
//
//  **Une CT dans le sac doit avoir un nom.** Elle tombait dans la
//  section « hors catalogue » avec son numéro d'objet, parce que
//  `objets.json` ne porte pas les cent CT — elles sont dans
//  `ct.json`, avec leur capacité et leur type.
//
//  **Et le numéro doit être le bon.** 992000 + le numéro : un décalage
//  d'un rang ferait apprendre une autre attaque que celle du bouton.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  COMBIEN_DE_CT,
  ctDepuis,
  FAMILLE_CT,
  numeroDeCt,
  numeroEnClair,
  objetsDesCt,
  PREMIER_OBJET_DE_CT,
  slugDeLaCt,
} from "./ct-du-sac.ts";

Deno.test("LE NUMÉRO SE LIT DANS L'IDENTIFIANT, ET SEULEMENT DANS LA PLAGE", () => {
  assertEquals(numeroDeCt(992000), 0);
  assertEquals(numeroDeCt(992095), 95);
  assertEquals(numeroDeCt(992099), 99);
  //  CENT CT, PAS CENT UNE.
  assertEquals(numeroDeCt(992100), null);
  //  ── LES FOSSILES SONT JUSTE EN DESSOUS ──────────────────────────
  //
  //  991001…991011 sont les onze fossiles entiers, et 991000 était la
  //  première plage des CT : elles les écrasaient. Vu en base le
  //  3 décembre, après avoir semé.
  assertEquals(numeroDeCt(991008), null);
  assertEquals(numeroDeCt(990001), null, "la Poké Ball n'est pas une CT");
});

Deno.test("LE NUMÉRO S'ÉCRIT SUR DEUX CHIFFRES, comme dans les jeux", () => {
  assertEquals(numeroEnClair(0), "CT00");
  assertEquals(numeroEnClair(7), "CT07");
  assertEquals(numeroEnClair(95), "CT95");
});

Deno.test("LES CENT OBJETS SE DÉRIVENT DU CATALOGUE DES CT", () => {
  const objets = objetsDesCt([
    {
      numero: 0,
      capaciteId: 5,
      nom: "Ultimapoing",
      type: "normal",
      effet: "Un coup de poing.",
    },
    { numero: 95, capaciteId: 314, nom: "Lame d'Air", type: "vol" },
  ]);
  assertEquals(objets.length, 2);
  assertEquals(objets[0].id, PREMIER_OBJET_DE_CT);
  //  LE DISQUE PORTE LA COULEUR DU TYPE, et pas le numéro : PokéAPI
  //  n'a pas cent images de CT, il en a dix-huit. `tm95.png` rend 404,
  //  `tm-flying.png` rend 200 — mesuré le 3 décembre.
  assertEquals(objets[0].slug, "tm-normal");
  assertEquals(objets[0].nom, "CT00 — Ultimapoing");
  assertEquals(objets[0].famille, FAMILLE_CT);
  //  L'EFFET DE POKEAPI DEVIENT LA PHRASE DU SAC : on n'en écrit pas
  //  une seconde à tenir d'accord avec la boutique.
  assertEquals(objets[0].aQuoiCaSert, "Un coup de poing.");
  //  ET SANS EFFET, PAS DE PHRASE INVENTÉE.
  assertEquals("aQuoiCaSert" in objets[1], false);
  assertEquals(objets[1].id, PREMIER_OBJET_DE_CT + 95);
  assertEquals(objets[1].slug, "tm-flying");
});

Deno.test("UN NUMÉRO HORS PLAGE NE DEVIENT PAS UN OBJET", () => {
  const objets = objetsDesCt([
    { numero: -1, capaciteId: 1, nom: "Avant", type: "normal" },
    { numero: COMBIEN_DE_CT, capaciteId: 1, nom: "Après", type: "normal" },
    { numero: 3.5, capaciteId: 1, nom: "Entre deux", type: "normal" },
  ]);
  assertEquals(objets, []);
});

Deno.test("LE FICHIER SE RELIT SANS LUI FAIRE CONFIANCE", () => {
  assertEquals(ctDepuis(null), []);
  assertEquals(ctDepuis({}), []);
  assertEquals(ctDepuis({ ct: "pas un tableau" }), []);
  const lu = ctDepuis({
    ct: [
      { numero: 1, capaciteId: 25, nom: "Ultimawashi", type: "normal", pp: 5 },
      { nom: "sans numéro" },
      { numero: 2 },
      null,
    ],
  });
  assertEquals(lu.length, 1);
  assertEquals(lu[0].nom, "Ultimawashi");
  assertEquals(lu[0].pp, 5);
});

Deno.test("UN TYPE INCONNU NE DONNE PAS D'IMAGE CASSÉE", () => {
  assertEquals(slugDeLaCt("feu"), "tm-fire");
  assertEquals(slugDeLaCt("tenebres"), "tm-dark");
  //  VIDE ET PAS `tm-undefined` : le sac pose alors les deux premières
  //  lettres du nom, ce qui se distingue d'un carré vide.
  assertEquals(slugDeLaCt("lumiere"), "");
  assertEquals(slugDeLaCt(""), "");
});

Deno.test("LE VRAI FICHIER EN PORTE CENT, ET LES CENT SE DÉRIVENT", async () => {
  //  LE FICHIER LUI-MÊME, et pas un faux : c'est lui que le navigateur
  //  télécharge, et un changement de forme s'y verrait ici d'abord.
  const brut = JSON.parse(
    await Deno.readTextFile(new URL("../../data/ct.json", import.meta.url)),
  );
  const ct = ctDepuis(brut);
  assertEquals(ct.length, COMBIEN_DE_CT);
  const objets = objetsDesCt(ct);
  assertEquals(objets.length, COMBIEN_DE_CT);
  //  AUCUN DOUBLON D'IDENTIFIANT : deux CT sur le même objet feraient
  //  disparaître l'une des deux du sac.
  assertEquals(new Set(objets.map((o) => o.id)).size, COMBIEN_DE_CT);
  //  ET CHACUN SE RELIT DANS L'AUTRE SENS.
  for (const o of objets) assertEquals(numeroDeCt(o.id) !== null, true, o.nom);
  //  LES DIX-HUIT TYPES SONT TRADUITS : une CT sans vignette se
  //  reconnaîtrait à ses deux lettres, ce qui marche mais se voit.
  for (const o of objets) assertEquals(o.slug.startsWith("tm-"), true, o.nom);
  //  ET LES DIX-HUIT SLUGS SONT DANS LA COUVERTURE DES VIGNETTES :
  //  sans ça, `adresseDObjet` rend null et les cent CT sont nues.
  const couverture = JSON.parse(
    await Deno.readTextFile(new URL("../../data/sprites-couverture.json", import.meta.url)),
  );
  const connus: string[] = couverture.objets?.slugs ?? [];
  for (const slug of new Set(objets.map((o) => o.slug))) {
    assertEquals(connus.includes(slug), true, `${slug} manque à sprites-couverture.json`);
  }
});
