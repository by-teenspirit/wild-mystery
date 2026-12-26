import { assert, assertEquals } from "@std/assert";
import {
  adresseDImage,
  BASCULES,
  champsDeLaChronologie,
  champsDesImages,
  champsDuBandeau,
  CHOIX,
  colonnesDuFond3,
  direLeChangement,
  fond3,
  FORME_PAR_DEFAUT,
  formeDepuis,
  reglagesDuBandeau,
  valeurPermise,
} from "./forme-de-la-fiche.ts";

Deno.test("les listes sont celles de la base", async () => {
  //  TROIS ENDROITS, UNE VÉRITÉ : si la table accepte une valeur que le
  //  carnet ignore, le joueur ne peut pas la choisir ; dans l'autre sens,
  //  il choisirait une valeur que la base refuse.
  //  LA DERNIÈRE DÉFINITION COMPTE : la 0163 redéfinit le check du
  //  bandeau et ajoute le côté et le fond.
  let sql = "";
  for (
    const fichier of [
      "0158_la_fiche_de_liens_prend_forme.sql",
      "0163_un_gif_seul_et_le_fond_au_choix.sql",
      "0167_la_fiche_dans_l_ordre_de_la_fiche.sql",
      "0168_la_fiche_se_remplit_comme_la_presentation.sql",
      "0172_les_images_de_la_chronologie.sql",
      "0174_mes_onglets_et_la_gestion_des_liens.sql",
      "0175_les_images_de_l_histoire_et_du_journal.sql",
    ]
  ) {
    sql += await Deno.readTextFile(
      new URL(`../../supabase/migrations/${fichier}`, import.meta.url),
    );
  }
  for (const [cle, valeurs] of Object.entries(CHOIX)) {
    const toutes = [...sql.matchAll(new RegExp(`check \\(${cle} in \\(([^)]*)\\)\\)`, "g"))];
    const m = toutes.at(-1);
    assert(m !== undefined, `pas de check pour ${cle}`);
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
  assertEquals(champsDuBandeau("gifs"), ["gif_un", "gif_deux"]);
  assertEquals(champsDuBandeau("gif"), ["gif_un"]);
  assertEquals(champsDuBandeau("avatar"), ["portrait"]);
  assertEquals(reglagesDuBandeau({ bandeau: "gif", fond: "image" }), {
    cote: true,
    fondImage: true,
    nomDuPremierGif: "Ton gif",
  });
  assertEquals(reglagesDuBandeau({ bandeau: "gifs", fond: "teinte" }).fondImage, false);
  assertEquals(direLeChangement("fond_flou", false), "Fond : net");
  assertEquals(direLeChangement("gif_cote", "droite"), "Côté du gif : à droite");
});

Deno.test("LE FOND EN UN SEUL CHOIX, SUR DEUX COLONNES", () => {
  //  « Image floue / Image nette / Teinte unie » (planche T, 0167).
  assertEquals(fond3({ fond: "image", fond_flou: true }), "floue");
  assertEquals(fond3({ fond: "image", fond_flou: false }), "nette");
  assertEquals(fond3({ fond: "teinte", fond_flou: false }), "teinte");
  assertEquals(colonnesDuFond3("nette"), { fond: "image", fond_flou: false });
  assertEquals(colonnesDuFond3("teinte").fond, "teinte");
});

Deno.test("UN BANDEAU, DEUX GIFS, TROIS VIGNETTES au-dessus de la chronologie", () => {
  assertEquals(champsDeLaChronologie("bandeau"), ["chronologie_image"]);
  assertEquals(champsDeLaChronologie("gifs"), ["chronologie_image", "chronologie_image_deux"]);
  assertEquals(champsDeLaChronologie("rond").length, 3);
  assertEquals(champsDeLaChronologie("carre").length, 3);
  assertEquals(FORME_PAR_DEFAUT.chronologie_disposition, "bandeau");
  assertEquals(FORME_PAR_DEFAUT.journal_style, "relie");
});

Deno.test("L'HISTOIRE ET LE JOURNAL ONT LEURS IMAGES, COMME LA CHRONOLOGIE (0175)", () => {
  assertEquals(champsDesImages("histoire", "bandeau"), ["histoire_image"]);
  assertEquals(champsDesImages("journal", "gifs"), ["journal_image", "journal_image_deux"]);
  assertEquals(champsDesImages("journal", "carre").length, 3);
  assertEquals(FORME_PAR_DEFAUT.histoire_disposition, "bandeau");
  assertEquals(FORME_PAR_DEFAUT.journal_disposition, "bandeau");
});
