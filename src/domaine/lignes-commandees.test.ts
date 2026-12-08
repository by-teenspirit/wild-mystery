// ════════════════════════════════════════════════════════════════════
//  La forme commune à l'achat et à la vente.
//
//  CE QUI SE TESTE ICI, ET PAS DANS `panier.test.ts` NI DANS
//  `revente.test.ts` : ce qui ne dépend d'aucun des deux sens. Les
//  deux autres fichiers vérifient ce que leur mot fait de ce module ;
//  celui-ci vérifie le module lui-même, y compris pour un mot qu'aucun
//  des deux n'emploie — parce qu'un troisième rayon se greffera un
//  jour, et que les règles doivent tenir avant lui.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  ecrireUnBloc,
  fusionner,
  LIGNES_MAX,
  lireUnBloc,
  QUANTITE_MAX,
  sansLesBlocs,
} from "./lignes-commandees.ts";

Deno.test("LE MOT FAIT LE BLOC", () => {
  assertEquals(
    ecrireUnBloc("ESSAI", [{ objetId: 7, quantite: 2 }]),
    "[[WM-ESSAI:7x2]]",
  );
  assertEquals(lireUnBloc("ESSAI", "l'essai", "[[WM-ESSAI:7x2]]"), {
    type: "lignes",
    lignes: [{ objetId: 7, quantite: 2 }],
  });
});

Deno.test("UN MOT NE LIT PAS LE BLOC D'UN AUTRE", () => {
  //  LA RÈGLE QUI PERMET AUX RAYONS DE COHABITER. Sans elle, le
  //  comptoir de rachat lirait le panier du catalogue posé au-dessus
  //  de lui dans le même message.
  assertEquals(lireUnBloc("ESSAI", "l'essai", "[[WM-AUTRE:7x2]]").type, "aucun");
});

Deno.test("LE PREMIER BLOC L'EMPORTE", () => {
  //  Sans cette règle, coller le bloc cinquante fois demanderait
  //  cinquante fois, et la limite de lignes ne servirait à rien.
  assertEquals(lireUnBloc("ESSAI", "l'essai", "[[WM-ESSAI:1x1]][[WM-ESSAI:2x9]]"), {
    type: "lignes",
    lignes: [{ objetId: 1, quantite: 1 }],
  });
});

Deno.test("LE NOM DE LA CHOSE ENTRE DANS LE REFUS", () => {
  //  « le panier est vide » à qui vendait est un message qu'on relit
  //  trois fois.
  const lu = lireUnBloc("ESSAI", "la vente", "[[WM-ESSAI:]]");
  assertEquals(lu.type === "illisible" ? lu.motif : "", "la vente est vide");
});

Deno.test("CE QUI NE SE LIT PAS EST REFUSÉ, PAS DEVINÉ", () => {
  for (const corps of ["abc", "7", "7x", "x2", "7y2", "-1x2", "7x-2"]) {
    assertEquals(
      lireUnBloc("ESSAI", "l'essai", `[[WM-ESSAI:${corps}]]`).type,
      "illisible",
      corps,
    );
  }
});

Deno.test("NI OBJET NUL NI QUANTITÉ NULLE", () => {
  assertEquals(lireUnBloc("ESSAI", "l'essai", "[[WM-ESSAI:0x2]]").type, "illisible");
  assertEquals(lireUnBloc("ESSAI", "l'essai", "[[WM-ESSAI:7x0]]").type, "illisible");
});

Deno.test("LES BORNES TIENNENT, MÊME DÉDOUBLÉES", () => {
  const juste = `7x${QUANTITE_MAX}`;
  assertEquals(lireUnBloc("ESSAI", "l'essai", `[[WM-ESSAI:${juste}]]`).type, "lignes");
  //  LA FUSION PEUT FAIRE DÉPASSER UNE LIGNE QUI NE DÉPASSAIT PAS.
  //  Sans la seconde vérification, la borne se contournerait en
  //  dédoublant la ligne — et c'est le genre de contournement qu'on
  //  trouve en jouant, pas en relisant.
  assertEquals(
    lireUnBloc("ESSAI", "l'essai", `[[WM-ESSAI:7x${QUANTITE_MAX};7x1]]`).type,
    "illisible",
  );
});

Deno.test("PAS PLUS DE LIGNES QUE LA BORNE", () => {
  const trop = Array.from({ length: LIGNES_MAX + 1 }, (_, i) => `${i + 1}x1`).join(";");
  assertEquals(lireUnBloc("ESSAI", "l'essai", `[[WM-ESSAI:${trop}]]`).type, "illisible");
});

Deno.test("LES DOUBLONS S'ADDITIONNENT, DANS L'ORDRE DE PREMIÈRE APPARITION", () => {
  //  L'ORDRE EST STABLE EXPRÈS : la réponse de la boutique les
  //  énumère, et une liste qui change d'ordre d'un passage à l'autre
  //  donne l'impression que le serveur hésite.
  assertEquals(
    fusionner([
      { objetId: 9, quantite: 1 },
      { objetId: 3, quantite: 2 },
      { objetId: 9, quantite: 4 },
    ]),
    [{ objetId: 9, quantite: 5 }, { objetId: 3, quantite: 2 }],
  );
});

Deno.test("ÉCRIRE FUSIONNE AUSSI", () => {
  //  PostgreSQL refuse qu'un même `insert … on conflict` touche deux
  //  fois la même ligne : deux lignes pour le même objet feraient
  //  échouer la transaction entière.
  assertEquals(
    ecrireUnBloc("ESSAI", [
      { objetId: 7, quantite: 2 },
      { objetId: 7, quantite: 3 },
    ]),
    "[[WM-ESSAI:7x5]]",
  );
});

Deno.test("LE NETTOYAGE NE TOUCHE QUE SON MOT", () => {
  assertEquals(
    sansLesBlocs("ESSAI", "a [[WM-ESSAI:1x1]] b [[WM-AUTRE:2x2]] c"),
    "a  b [[WM-AUTRE:2x2]] c",
  );
});

Deno.test("DEUX LECTURES DU MÊME MOT NE SE MARCHENT PAS DESSUS", () => {
  //  UNE EXPRESSION `g` PORTE SON `lastIndex`. Gardée dans une
  //  constante de module, elle reprenait là où la lecture précédente
  //  s'était arrêtée : le deuxième appel ne trouvait rien. La forme
  //  est donc construite à chaque appel.
  const texte = "[[WM-ESSAI:4x1]]";
  assertEquals(lireUnBloc("ESSAI", "l'essai", texte).type, "lignes");
  assertEquals(lireUnBloc("ESSAI", "l'essai", texte).type, "lignes");
});
