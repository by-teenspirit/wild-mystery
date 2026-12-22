import { assertEquals } from "@std/assert";
import { aideDuRaccourci, NOM_DU_BOUTON } from "./raccourcis.ts";

Deno.test("chacun des quatre raccourcis du gabarit a sa ligne d'aide", () => {
  assertEquals(aideDuRaccourci("/search?search_id=newposts"), "depuis ta dernière visite");
  assertEquals(aideDuRaccourci("/search?search_id=egosearch"), "tout ce que tu as posté");
  assertEquals(
    aideDuRaccourci("/search?search_id=unanswered"),
    "les sujets qui attendent quelqu'un",
  );
  assertEquals(aideDuRaccourci("/search?search_id=activetopics"), "ce qui a bougé aujourd'hui");
});

Deno.test("l'adresse décide, pas sa forme : majuscules et autres paramètres", () => {
  assertEquals(
    aideDuRaccourci("/search?mode=x&search_id=NewPosts"),
    "depuis ta dernière visite",
  );
  assertEquals(
    aideDuRaccourci(
      "https://mysteryinrhode.forumactif.com/search?search_id=unanswered&start=0",
    ),
    "les sujets qui attendent quelqu'un",
  );
});

Deno.test("une adresse inconnue ou sans search_id n'a pas d'aide", () => {
  assertEquals(aideDuRaccourci("/search?search_id=watchsearch"), null);
  assertEquals(aideDuRaccourci("/search"), null);
  assertEquals(aideDuRaccourci(""), null);
  assertEquals(aideDuRaccourci("/search?xsearch_id=newposts"), null);
});

Deno.test("un nom hérité d'Object n'est pas une aide", () => {
  assertEquals(aideDuRaccourci("/search?search_id=constructor"), null);
  assertEquals(aideDuRaccourci("/search?search_id=toString"), null);
});

Deno.test("le bouton s'appelle « Raccourcis »", () => {
  assertEquals(NOM_DU_BOUTON, "Raccourcis");
});
