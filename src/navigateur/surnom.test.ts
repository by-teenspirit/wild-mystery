import { assert, assertEquals } from "@std/assert";
import {
  aChange,
  demandeDeRenommage,
  motDuRenommage,
  restant,
  SURNOM_MAXIMUM,
  surnomAffiche,
  surnomPropre,
  trop,
} from "./surnom.ts";

Deno.test("LA BORNE DE L'ÉCRAN EST CELLE DE LA BASE", async () => {
  /*  ── LE CONTRÔLE QUI TIENT LES DEUX CÔTÉS ───────────────────────

      Le navigateur borne la saisie pour que le joueur voie son
      compteur descendre ; la base refuse pour de bon. Si les deux
      nombres divergent, c'est l'ÉCRAN qui ment : il laisse taper
      trente-deux caractères et la base les refuse après coup, ou il
      bloque à vingt-huit un surnom parfaitement valable.

      ON NE RECOPIE DONC PAS LE NOMBRE ICI. On ouvre la migration et on
      lit le sien. Changer `surnom_maximum()` sans toucher
      `SURNOM_MAXIMUM` fait tomber ce contrôle, et c'est exactement ce
      qu'on veut qu'il dise. */
  const sql = await Deno.readTextFile("supabase/migrations/0121_le_surnom_s_ecrit.sql");
  const trouve = /create or replace function surnom_maximum\(\)[\s\S]*?select\s+(\d+)::smallint/
    .exec(sql);
  assert(trouve !== null, "`surnom_maximum()` est introuvable dans la 0121");
  assertEquals(
    Number(trouve[1]),
    SURNOM_MAXIMUM,
    "la borne de la base et celle de l'écran ont divergé",
  );
});

Deno.test("LE MÉNAGE EST CELUI DE LA BASE, CAS PAR CAS", () => {
  //  LES MÊMES CHAÎNES QUE `garanties-surnom.sql`, délibérément : les
  //  deux ménages doivent rendre la même chose, et c'est en leur
  //  donnant les mêmes entrées qu'on s'en aperçoit.
  assertEquals(surnomPropre("  Lilia  "), "Lilia");
  assertEquals(surnomPropre("Lilia   la   grande"), "Lilia la grande");
  assertEquals(surnomPropre("Li\nlia"), "Li lia");
  assertEquals(surnomPropre("Li\tlia"), "Li lia");
  assertEquals(surnomPropre("​​"), null);
  assertEquals(surnomPropre("Lilia la　grande"), "Lilia la grande");
  assertEquals(surnomPropre(""), null);
  assertEquals(surnomPropre("     "), null);
  assertEquals(surnomPropre(null), null);
  assertEquals(surnomPropre(undefined), null);
});

Deno.test("UN SAUT DE LIGNE DEVIENT UNE ESPACE, ET NE S'EFFACE PAS", () => {
  //  « Li<saut>lia » qui donnerait « Lilia » serait un mot que le
  //  joueur n'a pas écrit.
  assert(surnomPropre("Li\nlia") !== "Lilia");
});

Deno.test("LES ACCENTS, TIRETS ET APOSTROPHES TRAVERSENT INTACTS", () => {
  //  Une expression de nettoyage trop large les emporterait, et la
  //  moitié des surnoms français avec.
  assertEquals(surnomPropre("Œil-de-Lynx d'Aulne"), "Œil-de-Lynx d'Aulne");
  assertEquals(surnomPropre("Crème Brûlée"), "Crème Brûlée");
  assertEquals(surnomPropre("Pokémon n°1"), "Pokémon n°1");
});

Deno.test("LE MÉNAGE NE TRONQUE PAS", () => {
  //  LA LONGUEUR EST UN REFUS, PAS UNE CORRECTION SILENCIEUSE : couper
  //  à trente sans le dire laisserait le joueur croire que tout a été
  //  enregistré.
  assertEquals(surnomPropre("a".repeat(80))?.length, 80);
});

Deno.test("LE COMPTEUR SE CALCULE SUR LE TEXTE NETTOYÉ", () => {
  assertEquals(restant(""), SURNOM_MAXIMUM);
  assertEquals(restant("Lili"), SURNOM_MAXIMUM - 4);
  //  CINQ ESPACES N'ONT PAS CONSOMMÉ CINQ CARACTÈRES. Un compteur qui
  //  les décompterait ferait paniquer pour rien.
  assertEquals(restant("Lili     "), SURNOM_MAXIMUM - 4);
  assertEquals(restant(null), SURNOM_MAXIMUM);
});

Deno.test("LE COMPTEUR PEUT ÊTRE NÉGATIF, ET C'EST VOULU", () => {
  //  Bloqué à zéro, il ne dirait pas de combien on dépasse — et c'est
  //  précisément ce qu'on veut lire quand on vient de coller un nom
  //  trop long.
  assertEquals(restant("a".repeat(35)), -5);
});

Deno.test("LA BORNE EST INCLUSIVE, DES DEUX CÔTÉS", () => {
  assertEquals(trop("a".repeat(SURNOM_MAXIMUM)), false);
  assertEquals(trop("a".repeat(SURNOM_MAXIMUM + 1)), true);
  //  ET TRENTE SUIVIS D'ESPACES PASSENT : la longueur se compte après
  //  le ménage. C'est le même contrôle que `garanties-surnom.sql`.
  assertEquals(trop("a".repeat(SURNOM_MAXIMUM) + "     "), false);
});

Deno.test("ON N'APPELLE PAS LA BASE POUR RIEN", () => {
  //  LE CAS QUI COMPTE : on ouvre le champ, on ne tape rien, on
  //  referme. Sans ce contrôle, chaque ouverture écrirait.
  assertEquals(aChange("Lili", "Lili"), false);
  assertEquals(aChange("  Lili  ", "Lili"), false);
  assertEquals(aChange("", null), false);
  assertEquals(aChange("   ", null), false);
  assertEquals(aChange(null, null), false);

  assertEquals(aChange("Lili", null), true);
  assertEquals(aChange("", "Lili"), true);
  assertEquals(aChange("Lili", "Lilou"), true);
});

Deno.test("LA DEMANDE PORTE LE TEXTE BRUT, PAS LE NÔTRE", () => {
  //  LA BASE REFAIT LE MÉNAGE DE TOUTE FAÇON, et lui envoyer notre
  //  version la priverait de ce que le joueur a tapé. C'est elle qui
  //  tranche.
  assertEquals(
    demandeDeRenommage("p-1", "  Lili  "),
    { pokemonId: "p-1", surnom: "  Lili  " },
  );
});

Deno.test("EFFACER ENVOIE NULL, PAS UNE CHAÎNE VIDE", () => {
  //  La colonne est nullable, et c'est `null` qui fait revenir le nom
  //  d'espèce.
  assertEquals(demandeDeRenommage("p-1", "").surnom, null);
  assertEquals(demandeDeRenommage("p-1", "   ").surnom, null);
  assertEquals(demandeDeRenommage("p-1", null).surnom, null);
});

Deno.test("LE MOT NOMME LE RÉSULTAT, PAS LE GESTE", () => {
  //  « Il s'appelle Lili. » et pas « Enregistré. » tout court : c'est
  //  la seule façon de voir qu'un surnom a été nettoyé par la base.
  assertEquals(motDuRenommage("Lilia", "Lili"), "Il s'appelle Lili. Enregistré.");
  assertEquals(
    motDuRenommage("Lilia", null),
    "Le surnom est retiré : c'est de nouveau Lilia. Enregistré.",
  );
});

Deno.test("ET IL DIT QUE C'EST ENREGISTRÉ", () => {
  //  « Tu peux préciser qu'il y a une sauvegarde automatique » —
  //  la règle du 14 décembre vaut pour le surnom comme pour les
  //  déplacements : il n'y a pas de bouton « valider » non plus ici.
  for (const s of ["Lili", null]) {
    assert(motDuRenommage("Lilia", s).includes("Enregistré."));
  }
});

Deno.test("À L'AFFICHAGE : une majuscule au début, pas de point à la fin", () => {
  assertEquals(surnomAffiche("oxiz"), "Oxiz");
  assertEquals(surnomAffiche(" élio. "), "Élio");
  assertEquals(surnomAffiche("la Grande Lili"), "La Grande Lili");
  assertEquals(surnomAffiche("attends..."), "Attends...");
  for (const vide of [null, undefined, "", "."]) assertEquals(surnomAffiche(vide), "");
});
