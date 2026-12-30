// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-recap.test.ts
//
//  L'adresse d'un sprite du récapitulatif.
//
//  **Une adresse fausse ne se voit qu'à l'écran**, et seulement si on
//  regarde : une image cassée dans un panneau replié ressemble à un
//  panneau replié. Celle-ci l'a été pendant deux semaines — « dans
//  "où j'en suis", les sprites des pokémons ne s'affichent pas »,
//  3 décembre — parce que le montage passait la racine des DONNÉES là
//  où il fallait celle du DÉPÔT.
//
//  `assets/` est à la racine du dépôt. `data/` est à côté, pas
//  au-dessus.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { adresseDuSprite, poserLeRecap } from "./module-recap.ts";

const DEPOT = "https://by-teenspirit.github.io/wild-mystery";

Deno.test("L'ADRESSE SE COLLE À LA RACINE DU DÉPÔT", () => {
  assertEquals(
    adresseDuSprite(DEPOT, 359),
    "https://by-teenspirit.github.io/wild-mystery/assets/sprites-figes/forum/359.png",
  );
});

Deno.test("   et une barre finale ne la double pas", () => {
  //  `WM_RACINE_DONNEES` est saisie à la main dans les secrets, et les
  //  deux formes circulent. Deux barres de suite donnent un 404 chez
  //  GitHub Pages.
  assertEquals(adresseDuSprite(`${DEPOT}/`, 359), adresseDuSprite(DEPOT, 359));
});

Deno.test("ET CE N'EST PAS LA RACINE DES DONNÉES", () => {
  //  LE DÉFAUT, ÉCRIT : mesuré sur t1020, les deux sprites de l'équipe
  //  demandaient « …/wild-mystery/data/assets/… », qui n'existe pas.
  //  Ce contrôle ne peut pas empêcher le montage de passer la
  //  mauvaise racine — il NOMME ce qu'une mauvaise racine donne, pour
  //  que la prochaine lecture de ce fichier le voie.
  assertEquals(
    adresseDuSprite(`${DEPOT}/data`, 359),
    "https://by-teenspirit.github.io/wild-mystery/data/assets/sprites-figes/forum/359.png",
  );
});

Deno.test("SANS DÉPÔT, PAS D'ADRESSE — et pas d'image cassée", () => {
  assertEquals(adresseDuSprite(null, 359), null);
});

Deno.test("UN NUMÉRO QUI N'EN EST PAS UN NON PLUS", () => {
  //  Une espèce de test (`Debugant`) vit hors du Pokédex : elle n'a
  //  pas de sprite, et une image cassée serait pire que rien.
  assertEquals(adresseDuSprite(DEPOT, 0), null);
  assertEquals(adresseDuSprite(DEPOT, -1), null);
  assertEquals(adresseDuSprite(DEPOT, 1.5), null);
});

Deno.test("QUI NE JOUE PAS ICI NE LIT PAS « Carnet non relié »", async () => {
  //  « Ça m'affiche toujours carnet non relié sur le côté » — 30
  //  décembre. Le carnet l'était : elle n'avait pas encore écrit dans
  //  ce sujet, et le panneau confondait les deux.
  let pose = false;
  const doc = {
    getElementById: () => null,
    createElement: () => {
      pose = true;
      throw new Error("rien ne doit se dessiner");
    },
  } as unknown as Document;
  const fait = await poserLeRecap({
    doc,
    decor: { depot: DEPOT, vignettes: null },
    lire: () => Promise.resolve(null),
  });
  assertEquals([fait, pose], [false, false]);
});
