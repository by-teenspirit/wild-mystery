// ════════════════════════════════════════════════════════════════════
//  src/application/sprite.test.ts
//
//  Deux choses à garder, et une seule compte vraiment : **le chemin
//  écrit ici doit être celui où les fichiers sont**. Une barre en trop
//  ou un dossier mal orthographié donne 955 images cassées dans les
//  messages du Maître du Jeu, et rien ne le dirait avant de regarder
//  un sujet.
//
//  C'est pour ça qu'un essai lit `data/sprites-couverture.json` plutôt
//  que de répéter le chemin : la couverture est produite par
//  `outils/sprites.py` depuis les fichiers réels du dépôt. Si les deux
//  se séparent, c'est cet essai qui le dit — et il vit dans
//  `src/adaptateurs/systeme/fichiers-derives.test.ts`, parce qu'ouvrir
//  un fichier demande une permission qu'un cas d'usage n'a pas.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { adresseDuSpriteFige } from "./sprite.ts";

Deno.test("l'adresse se construit sur le numéro d'espèce", () => {
  assertEquals(
    adresseDuSpriteFige("https://exemple.test/wm/", 37),
    "https://exemple.test/wm/assets/sprites-figes/forum/37.png",
  );
});

Deno.test("une racine sans barre finale en reçoit une", () => {
  //  `WM_RACINE_DONNEES` est saisie à la main dans les secrets de
  //  Supabase : les deux formes circulent, et deux barres de suite
  //  donnent un 404 chez GitHub Pages.
  assertEquals(
    adresseDuSpriteFige("https://exemple.test/wm", 37),
    "https://exemple.test/wm/assets/sprites-figes/forum/37.png",
  );
  assertEquals(
    adresseDuSpriteFige("https://exemple.test/wm/", 37),
    adresseDuSpriteFige("https://exemple.test/wm", 37),
  );
});

Deno.test("un numéro qui n'est pas un numéro d'espèce ne rend rien", () => {
  //  LE CAS ARRIVE : l'espèce de test `Debugant` vit hors du Pokédex,
  //  et une image cassée se voit plus qu'une image absente.
  for (const faux of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assertEquals(adresseDuSpriteFige("https://exemple.test/", faux), null, String(faux));
  }
});

Deno.test("une racine vide ne rend rien", () => {
  assertEquals(adresseDuSpriteFige("", 37), null);
  assertEquals(adresseDuSpriteFige("   ", 37), null);
});
