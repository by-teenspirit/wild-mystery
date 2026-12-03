// ════════════════════════════════════════════════════════════════════
//  src/application/message-de-refus.test.ts
//
//  **Le message dit POURQUOI, dans les mots de l'application.** Ces
//  phrases existaient déjà — elles partaient au journal.
//
//  **Et il dit que RIEN N'A ÉTÉ DÉPENSÉ.** C'est la moitié qui
//  manquait le plus : « j'ai utilisé une potion dans ce sujet, c'est
//  marqué nulle part. Elle est toujours dans "mon sac" » — le joueur
//  ne savait pas si sa potion était perdue ou si son clic n'avait
//  rien fait, et les deux se ressemblent beaucoup quand rien ne
//  s'affiche.
//
//  **La mention reste un trou.** `QUI` est rempli par l'adaptateur de
//  publication : la forme `@"Pseudo"` est une convention de
//  Forumactif, pas une règle du jeu.
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertStringIncludes } from "@std/assert";
import type { RefusEnAttente } from "./ports.ts";
import { redigerLeRefus } from "./message-de-refus.ts";
import { porteUneAnnonce, QUI, TITRES } from "./annonce.ts";

function refus(p: Partial<RefusEnAttente> = {}): RefusEnAttente {
  return {
    messageId: 15761,
    sujetId: 1020,
    mentionne: "Jake Dalziel",
    essais: 0,
    motif: "objet",
    phrase: "tu n'as pas cet objet (9901) dans ton sac",
    ...p,
  };
}

Deno.test("LE MESSAGE PORTE SON TITRE ET SA PHRASE", () => {
  const html = redigerLeRefus(refus());
  assertStringIncludes(html, TITRES.refus);
  assertStringIncludes(html, "tu n'as pas cet objet (9901) dans ton sac");
  //  LA TÊTE EST CELLE DES AUTRES MESSAGES DU MAÎTRE DU JEU : un
  //  message du MJ qui ne s'annonce pas comme tel se lit comme un
  //  message de joueur.
  assertEquals(porteUneAnnonce(html), true);
});

Deno.test("ET LA MENTION RESTE UN TROU, que l'adaptateur remplit", () => {
  //  Le pseudo n'est PAS écrit ici : la forme `@\"Pseudo\"` est une
  //  convention de Forumactif, et elle n'a rien à faire dans une
  //  règle du jeu.
  const html = redigerLeRefus(refus());
  assertStringIncludes(html, QUI);
  assertEquals(html.includes("Jake Dalziel"), false);
});

Deno.test("IL DIT QUE RIEN N'A ÉTÉ DÉPENSÉ", () => {
  //  « J'ai utilisé une potion dans ce sujet, c'est marqué nulle
  //  part. Elle est toujours dans "mon sac". » Le silence laissait
  //  croire que la potion était partie en fumée.
  const html = redigerLeRefus(refus({ phrase: "ce combat n'est pas le tien" }));
  assertStringIncludes(html, "Rien n'a été dépensé");
  assertStringIncludes(html, "ton sac et ton équipe n'ont pas bougé");
  //  ET IL PROPOSE UNE SUITE : un refus sans suite est une impasse.
  assertStringIncludes(html, "reposter ton action");
});

Deno.test("LE MOTIF NE SE RÉPÈTE PAS DANS LE TEXTE", () => {
  //  Il porte le verbe demandé — « attaquer », « objet », « defier » —
  //  et le mettre dans la phrase ferait répéter au joueur ce qu'il
  //  vient d'écrire. Il reste dans la table, pour compter.
  const html = redigerLeRefus(refus({ motif: "attaquer", phrase: "ce n'est pas ton tour" }));
  assertEquals(html.includes("attaquer"), false);
});

Deno.test("UNE PHRASE À BALISES NE DEVIENT PAS DU BALISAGE", () => {
  //  La phrase vient de l'application, mais elle contient des noms
  //  d'objets et de Pokémon qui viennent, eux, de la base — donc de
  //  ce qu'un joueur a pu écrire un jour. Elle s'échappe.
  const html = redigerLeRefus(refus({ phrase: 'tu n\'as pas <b>"ça"</b> dans ton sac' }));
  assertEquals(html.includes("<b>"), false);
  assertStringIncludes(html, "&lt;b&gt;");
});
