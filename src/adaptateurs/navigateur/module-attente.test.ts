// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-attente.test.ts
//
//  LE DOM EST DANS `outils/attente.mjs`, pas ici. C'est la règle du
//  dépôt : un module de navigateur se vérifie dans un navigateur, et
//  seules les fonctions qui s'en passent descendent dans un test.
//
//  Il n'en reste qu'une, et elle vaut son test : `user_id` vaut **-1**
//  pour un invité de Forumactif, jamais `null`. Pris tel quel, -1
//  passerait pour un numéro de membre et serait comparé à l'auteur du
//  dernier message. La comparaison échouerait toujours, donc la ligne
//  ne se poserait jamais pour personne — et en silence. C'est le défaut
//  du 23 novembre, par un autre chemin.
//
//  Les deux décisions du compte à rebours sont testées ailleurs, et
//  sans navigateur : `domaine/horaire-de-releve.test.ts` pour le calcul
//  et la phrase, `navigateur/attente-de-releve.test.ts` pour le choix
//  du message qui attend.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { moiDansLaPage } from "./module-attente.ts";

/** Une fenêtre réduite à ce que ce module lui demande. */
function fenetre(donnees: unknown): Window {
  return { _userdata: donnees } as unknown as Window;
}

Deno.test("L'INVITÉ DE FORUMACTIF VAUT -1, PAS NULL", () => {
  assertEquals(moiDansLaPage(fenetre({ user_id: 4 })), 4);
  assertEquals(moiDansLaPage(fenetre({ user_id: -1 })), null);
});

Deno.test("UN NUMÉRO ÉCRIT EN TEXTE EST ACCEPTÉ", () => {
  //  Forumactif sert `_userdata` en JavaScript dans la page, et son
  //  type n'est pas garanti d'une version de template à l'autre.
  assertEquals(moiDansLaPage(fenetre({ user_id: "4" })), 4);
});

Deno.test("TOUT LE RESTE REND NULL, SANS LEVER", () => {
  //  Un module qui lève ici arrêterait la suite du paquet, et le reste
  //  du forum avec. La ligne d'attente ne vaut pas ça.
  for (const quoi of [{}, { user_id: null }, { user_id: "nawak" }, { user_id: 0 }]) {
    assertEquals(moiDansLaPage(fenetre(quoi)), null, JSON.stringify(quoi));
  }
  assertEquals(moiDansLaPage({} as unknown as Window), null);
  assertEquals(moiDansLaPage(null), null);
});
