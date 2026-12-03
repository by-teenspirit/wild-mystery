import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { annoncer, avecAnnonce, porteUneAnnonce, QUI, TITRES } from "./annonce.ts";
import { redigerLaFouille } from "./message-de-fouille.ts";
import type { FouilleEnAttente } from "./ports.ts";

//  ── CE QU'ON MESURE, ET POURQUOI ────────────────────────────────────
//
//  « J'aime bien un titre : Apparition d'un nouveau pokémon, combat
//  avec un pokémon sauvage. Fouille d'une zone. Et en dessous, un
//  petit texte : @Jake Dalziel, un nouveau pokémon est apparu. […] en
//  dessous encore, l'encadré que tu mets d'habitude. » — 3 décembre.
//
//  Trois choses, donc, et dans cet ordre. C'est l'ordre qu'on tient
//  ici : un encadré au-dessus de son titre serait exactement le genre
//  de défaut qu'un test de contenu laisserait passer.

Deno.test("UNE ANNONCE DIT SON TITRE, PUIS SA PHRASE", () => {
  const [titre, dit] = annoncer("rencontre", "un nouveau pokémon est apparu.");
  assertEquals(
    titre,
    '<p class="wm-mj__titre">Apparition d\'un nouveau pokémon</p>',
  );
  assertEquals(
    dit,
    '<p class="wm-mj__dit"><wm-qui></wm-qui>, un nouveau pokémon est apparu.</p>',
  );
});

Deno.test("LES TROIS TITRES QU'ELLE A ÉCRITS SONT ÉCRITS AU MOT PRÈS", () => {
  //  Ils ne sont pas devinés : elle les a donnés, et une reformulation
  //  « plus claire » est une reformulation non demandée.
  assertEquals(TITRES.rencontre, "Apparition d'un nouveau pokémon");
  assertEquals(TITRES.combat, "Combat avec un pokémon sauvage");
  assertEquals(TITRES.fouille, "Fouille d'une zone");
});

Deno.test("LA VIRGULE EST POSÉE ICI, PAS PAR L'APPELANT", () => {
  //  Sinon un appelant l'oublie, et la phrase se lit
  //  « @Jake Dalziel tu as trouvé » — une faute à chaque message.
  const [, dit] = annoncer("fouille", "tu as trouvé quelque chose au sol !");
  assertStringIncludes(dit, `${QUI}, tu as trouvé`);
});

Deno.test("L'ENCADRÉ PASSE SOUS LA TÊTE, JAMAIS AU-DESSUS", () => {
  const html = avecAnnonce(
    "fouille",
    "tu as trouvé quelque chose au sol !",
    "<div>ENCADRÉ</div>",
  );
  assert(html.indexOf("wm-mj__titre") < html.indexOf("wm-mj__dit"), html);
  assert(html.indexOf("wm-mj__dit") < html.indexOf("ENCADRÉ"), html);
});

Deno.test("UN CORPS SANS TÊTE SE RECONNAÎT", () => {
  //  L'adaptateur s'en sert pour savoir s'il doit encore poser
  //  l'ancien tag. Se tromper ici, c'est poser deux noms de joueur
  //  l'un sur l'autre.
  assert(porteUneAnnonce(avecAnnonce("combat", "ton tour a été joué.", "")));
  assert(!porteUneAnnonce('<div class="wm-combat wm-combat--tour"></div>'));
  assert(!porteUneAnnonce(""));
});

// ── LES DEUX PHRASES DE LA FOUILLE, DANS SES MOTS ───────────────────

function fouille(issue: FouilleEnAttente["issue"]): FouilleEnAttente {
  return {
    messageId: 15756,
    sujetId: 1020,
    mentionne: "Jake Dalziel",
    essais: 0,
    zone: "les Steppes Arides",
    issue,
    montant: 420,
    objet: "Potion",
    espece: null,
  };
}

Deno.test("UNE BREDOUILLE LE DIT AVEC SES MOTS", () => {
  const html = redigerLaFouille(fouille("bredouille"));
  assertStringIncludes(
    html,
    '<p class="wm-mj__dit"><wm-qui></wm-qui>, malheureusement tu es revenu bredouille.</p>',
  );
  assertStringIncludes(html, '<p class="wm-mj__titre">Fouille d\'une zone</p>');
});

Deno.test("ET LES QUATRE AUTRES ISSUES ANNONCENT UNE TROUVAILLE", () => {
  //  Une phrase pour quatre issues : le QUOI est l'affaire de
  //  l'encadré juste dessous. Si l'une d'elles sortait bredouille, un
  //  joueur qui vient de gagner 420 ₽ lirait qu'il n'a rien trouvé.
  for (const issue of ["pokedollars", "objet", "morceau", "fossile"] as const) {
    const html = redigerLaFouille(fouille(issue));
    assertStringIncludes(
      html,
      `<p class="wm-mj__dit">${QUI}, tu as trouvé quelque chose au sol !</p>`,
      issue,
    );
    assert(!html.includes("bredouille"), issue);
  }
});
