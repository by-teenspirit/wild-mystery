import { assertEquals } from "@std/assert";
import { assert } from "@std/assert";
import {
  aideDuRaccourci,
  ICONE_DU_BOUTON,
  iconeDuRaccourci,
  NOM_DU_BOUTON,
} from "./raccourcis.ts";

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

Deno.test("chacun des quatre raccourcis a son icône, et elles sont toutes différentes", () => {
  const ids = ["newposts", "egosearch", "unanswered", "activetopics"];
  const icones = ids.map((id) => iconeDuRaccourci(`/search?search_id=${id}`));
  for (const icone of icones) assert(icone !== null && icone.length > 0);
  assertEquals(new Set(icones.map((i) => i?.join(" "))).size, 4);
});

Deno.test("une adresse inconnue n'a pas d'icône, et un nom d'Object non plus", () => {
  assertEquals(iconeDuRaccourci("/search?search_id=watchsearch"), null);
  assertEquals(iconeDuRaccourci("/search"), null);
  assertEquals(iconeDuRaccourci("/search?search_id=constructor"), null);
});

Deno.test("chaque tracé est un chemin SVG qui commence par un déplacement", () => {
  const tous = [
    ...ICONE_DU_BOUTON,
    ...["newposts", "egosearch", "unanswered", "activetopics"]
      .flatMap((id) => iconeDuRaccourci(`/search?search_id=${id}`) ?? []),
  ];
  for (const d of tous) assert(/^M[\d.]/.test(d), d);
});
