import { assertEquals } from "@std/assert";
import {
  ancreDe,
  estUnePartie,
  ongletDArrivee,
  ongletVoisin,
  partieDeLAncre,
} from "./fiche-en-onglets.ts";

Deno.test("une ancre de fiche se lit, et rien d'autre", () => {
  assertEquals(partieDeLAncre("#fiche-rp"), "rp");
  assertEquals(partieDeLAncre(ancreDe("liens")), "liens");
  assertEquals(partieDeLAncre("#fiche-journal"), "journal");
  assertEquals(partieDeLAncre("#fiche-histoire"), null);
  assertEquals(partieDeLAncre("#p1234"), null);
  assertEquals(partieDeLAncre(""), null);
  assertEquals(estUnePartie("identite"), true);
  assertEquals(estUnePartie(3), false);
});

Deno.test("l'ancre gagne sur le choix du joueur, si la partie existe", () => {
  assertEquals(ongletDArrivee(["liens", "rp"], "liens", "#fiche-rp"), "rp");
  //  UNE ANCRE VERS UNE PARTIE ABSENTE ne vide pas la fiche.
  assertEquals(ongletDArrivee(["liens", "rp"], "liens", "#fiche-identite"), "liens");
});

Deno.test("le choix du joueur, sinon la première partie présente", () => {
  assertEquals(ongletDArrivee(["identite", "liens", "rp"], "rp", ""), "rp");
  //  UN JOUEUR QUI AVAIT CHOISI « RP » ET N'EN A PLUS.
  assertEquals(ongletDArrivee(["liens"], "rp", ""), "liens");
  assertEquals(ongletDArrivee(["liens"], null, ""), "liens");
  assertEquals(ongletDArrivee(["liens"], "n'importe", ""), "liens");
  assertEquals(ongletDArrivee([], "liens", ""), null);
});

Deno.test("les flèches tournent en boucle", () => {
  const p = ["identite", "liens", "rp"] as const;
  assertEquals(ongletVoisin(p, "rp", 1), "identite");
  assertEquals(ongletVoisin(p, "identite", -1), "rp");
  assertEquals(ongletVoisin(p, "liens", 1), "rp");
  assertEquals(ongletVoisin(["liens"], "rp", 1), "rp");
});
