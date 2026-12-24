import { assert, assertEquals } from "@std/assert";
import {
  adresseDImage,
  BASCULES,
  champsDuBandeau,
  CHOIX,
  direLeChangement,
  FORME_PAR_DEFAUT,
  formeDepuis,
  ongletsPossibles,
  valeurPermise,
} from "./forme-de-la-fiche.ts";

Deno.test("les listes sont celles de la base", async () => {
  //  TROIS ENDROITS, UNE VÉRITÉ : si la table accepte une valeur que le
  //  carnet ignore, le joueur ne peut pas la choisir ; dans l'autre sens,
  //  il choisirait une valeur que la base refuse.
  const sql = await Deno.readTextFile(
    new URL(
      "../../supabase/migrations/0158_la_fiche_de_liens_prend_forme.sql",
      import.meta.url,
    ),
  );
  for (const [cle, valeurs] of Object.entries(CHOIX)) {
    const m = new RegExp(`check \\(${cle} in \\(([^)]*)\\)\\)`).exec(sql);
    assert(m !== null, `pas de check pour ${cle}`);
    const enBase = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort();
    assertEquals(enBase, [...valeurs].sort(), cle);
  }
  for (const b of BASCULES) assert(sql.includes(`${b} `), b);
});

Deno.test("les défauts sont ceux du 24 décembre", () => {
  assertEquals(FORME_PAR_DEFAUT.mise_en_page, "identite-onglets");
  assertEquals(FORME_PAR_DEFAUT.bandeau, "avatar");
});

Deno.test("une forme lue en base reprend les défauts là où elle détonne", () => {
  const f = formeDepuis({
    mise_en_page: "suite",
    teinte: "rose-fluo",
    liens_ronde: "oui",
    gif_un: "javascript:alert(1)",
    icone: "https://img.test/i.png",
    citation: "x".repeat(300),
  });
  assertEquals(f.mise_en_page, "suite");
  assertEquals(f.teinte, "lac");
  assertEquals(f.liens_ronde, false);
  assertEquals(f.gif_un, "");
  assertEquals(f.icone, "https://img.test/i.png");
  assertEquals(f.citation.length, 200);
  assertEquals(formeDepuis(null), { ...FORME_PAR_DEFAUT });
});

Deno.test("une adresse d'image, comme fiche_image en base", () => {
  assertEquals(adresseDImage(" https://a.b/c.gif "), "https://a.b/c.gif");
  assertEquals(adresseDImage("http://a.b/c.gif"), "");
  assertEquals(adresseDImage('https://a.b/c.gif" onerror="x'), "");
  assertEquals(valeurPermise("bandeau", "gifs"), "gifs");
  assertEquals(valeurPermise("bandeau", "bannière"), null);
});

Deno.test("la phrase du changement", () => {
  assertEquals(direLeChangement("mise_en_page", "suite"), "Mise en page : sans onglet");
  assertEquals(direLeChangement("liens_ronde", true), "Petite image ronde : affichée");
  assertEquals(direLeChangement("gif_un", ""), "Premier gif : retiré");
});

Deno.test("ce qu'une mise en page et un bandeau demandent", () => {
  assertEquals(ongletsPossibles("suite"), []);
  assertEquals(ongletsPossibles("identite-onglets"), ["liens", "rp"]);
  assertEquals(ongletsPossibles("onglets"), ["identite", "liens", "rp"]);
  assertEquals(champsDuBandeau("gifs"), ["gif_un", "gif_deux"]);
  assertEquals(champsDuBandeau("avatar"), []);
});
