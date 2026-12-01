// ════════════════════════════════════════════════════════════════════
//  La nature écrite sur la carte dresseur.
//
//  LE RESTE DU MODULE EST DU DOM, et c'est `outils/tcard.mjs` qui le
//  mesure, sur de vraies cartes rendues par le vrai paquet. Ici on
//  tient les deux règles qui se raisonnent sans navigateur : quelles
//  natures la FEUILLE sait habiller, et ce que le script écrit quand
//  la base lui donne autre chose.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { NATURES_HABILLEES, poserLaNature, poserLAvatar } from "./module-tcard.ts";

/** Juste assez d'élément pour la décision qu'on teste.
 *
 *  LE PROJET N'A PAS DE DOM DANS SES TESTS UNITAIRES — c'est un choix,
 *  et les harnais de navigateur sont là pour ça. `poserLaNature` ne
 *  touche qu'à trois méthodes d'attribut : les voici, et rien de plus.
 *  Un faux plus gros laisserait croire qu'on mesure le rendu. */
/** Une carte avec son image, juste assez pour `poserLAvatar`. */
function fausseCarteAvecAvatar(src: string): Element {
  const attributs = new Map<string, string>([["src", src]]);
  const img = {
    getAttribute: (n: string) => attributs.get(n) ?? null,
    setAttribute: (n: string, v: string) => void attributs.set(n, v),
  };
  return {
    querySelector: (s: string) => (s === ".wm-dresseur__avatar" ? img : null),
  } as unknown as Element;
}

function srcDe(carte: Element): string | null {
  return carte.querySelector(".wm-dresseur__avatar")?.getAttribute("src") ?? null;
}

function fausseCarte(nature?: string): Element {
  const attributs = new Map<string, string>();
  if (nature !== undefined) attributs.set("data-wm-nature", nature);
  return {
    setAttribute: (n: string, v: string) => void attributs.set(n, v),
    getAttribute: (n: string) => attributs.get(n) ?? null,
    hasAttribute: (n: string) => attributs.has(n),
  } as unknown as Element;
}

Deno.test("LA FEUILLE HABILLE EXACTEMENT LES NATURES QUE LE SCRIPT ÉCRIT", async () => {
  //  « Ce serait possible d'avoir le fond du groupe aussi ? » —
  //  1er décembre. Le fond EXISTAIT depuis le 18 novembre ; son
  //  commentaire disait ce qui manquait — « en attendant, une joueuse
  //  peut l'écrire à la main ». Personne ne l'écrivait.
  //
  //  ON COMPARE LA LISTE À LA FEUILLE, et pas à `data/groupes.json` :
  //  ce qui compte est ce que le CSS sait habiller. Un groupe écrit
  //  dans l'attribut sans image dans la feuille EFFACERAIT le bandeau
  //  — `--tcard-mascotte` vide rend le `background-image` invalide, et
  //  le dégradé d'origine part avec. C'est le défaut que le
  //  commentaire de `18-carte-dresseur.css` raconte, mesuré le
  //  18 novembre sur un jeton manquant.
  const feuille = await Deno.readTextFile(
    new URL("../../../css/18-carte-dresseur.css", import.meta.url),
  );
  const habillees = [...feuille.matchAll(/data-wm-nature="([a-z]+)"/g)].map((m) => m[1]);
  assertEquals([...NATURES_HABILLEES].sort(), [...new Set(habillees)].sort());
});

Deno.test("UNE NATURE INCONNUE NE TOUCHE PAS AU BANDEAU", () => {
  for (const faux of [null, undefined, "", "   ", "septieme", "HARDI!"]) {
    const carte = fausseCarte();
    assertEquals(poserLaNature(carte, faux), false, JSON.stringify(faux));
    assertEquals(carte.hasAttribute("data-wm-nature"), false, JSON.stringify(faux));
  }
});

Deno.test("LA CASSE ET LES BLANCS NE COMPTENT PAS", () => {
  //  La base peut porter « Hardi » un jour ; le CSS ne connaît que
  //  « hardi ».
  const carte = fausseCarte();
  assertEquals(poserLaNature(carte, "  Hardi "), true);
  assertEquals(carte.getAttribute("data-wm-nature"), "hardi");
});

Deno.test("UN ATTRIBUT ÉCRIT À LA MAIN SURVIT À UNE BASE SANS GROUPE", () => {
  //  Des cartes portent déjà `data-wm-nature`, posé à la main avant que
  //  le script sache le faire. Un joueur dont la base ne connaît pas le
  //  groupe ne doit pas perdre son bandeau pour autant.
  const carte = fausseCarte("brave");
  assertEquals(poserLaNature(carte, null), false);
  assertEquals(carte.getAttribute("data-wm-nature"), "brave");
});

Deno.test("LES SIX NATURES PASSENT", () => {
  for (const cle of NATURES_HABILLEES) {
    const carte = fausseCarte();
    assertEquals(poserLaNature(carte, cle), true, cle);
    assertEquals(carte.getAttribute("data-wm-nature"), cle);
  }
});

Deno.test("L'AVATAR DE LA BASE REMPLACE CELUI DU MESSAGE", () => {
  //  « Est-ce que tu peux actualiser la trainer card de Jake ? » —
  //  1er décembre. L'image était la seule chose fausse sur `/t1021`,
  //  parce qu'elle est écrite dans le message au moment où on le poste.
  const carte = fausseCarteAvecAvatar("https://exemple.test/vieille.gif");
  assertEquals(poserLAvatar(carte, "https://exemple.test/neuve.png"), true);
  assertEquals(srcDe(carte), "https://exemple.test/neuve.png");
  //  DEUX FOIS NE REFAIT RIEN : le module repasse, et réécrire la même
  //  adresse relancerait une requête d'image à chaque peinture.
  assertEquals(poserLAvatar(carte, "https://exemple.test/neuve.png"), false);
});

Deno.test("SANS AVATAR EN BASE, CELUI DU MESSAGE RESTE", () => {
  //  Un joueur a pu coller une bonne adresse à la main sans jamais
  //  remplir « Mon jeu ». La remplacer par du vide lui retirerait son
  //  image pour une colonne qu'il ne sait pas exister.
  for (const rien of [null, undefined, "", "   "]) {
    const carte = fausseCarteAvecAvatar("https://exemple.test/la-sienne.png");
    assertEquals(poserLAvatar(carte, rien), false, JSON.stringify(rien));
    assertEquals(srcDe(carte), "https://exemple.test/la-sienne.png");
  }
});
