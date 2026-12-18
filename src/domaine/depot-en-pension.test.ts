// ════════════════════════════════════════════════════════════════════
//  src/domaine/depot-en-pension.test.ts
//
//  **Un message posté ne se réécrit pas.** Cette grammaire est écrite
//  par la planche et relue par la relève, à des mois d'intervalle, sur
//  des messages déjà sur le forum. Ce qu'elle accepte aujourd'hui, elle
//  devra l'accepter encore — et ce qu'elle écarte, elle doit l'écarter
//  en le NOMMANT.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  DEPOTS_PAR_MESSAGE_MAX,
  lireLesDepots,
  marqueurDeDepotPose,
} from "./depot-en-pension.ts";

const A = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
const B = "8c71f0d2-6e3a-4b91-9d47-2f8a0c6b1e35";

Deno.test("SANS MARQUEUR, C'EST `null` — ET C'EST LE CAS NORMAL", () => {
  //  La plupart des messages d'un sujet de pension sont des réponses de
  //  joueurs. Rendre une lecture vide plutôt que `null` obligerait
  //  l'appelant à distinguer « aucun dépôt demandé » de « un dépôt
  //  demandé et illisible » — ce qui est précisément la confusion
  //  qu'`ecartees` existe pour lever.
  assertEquals(lireLesDepots("Bonjour, je passe par là."), null);
  assertEquals(lireLesDepots(""), null);
  assertEquals(marqueurDeDepotPose("rien ici"), null);
});

Deno.test("UN SEUL DÉPÔT", () => {
  assertEquals(lireLesDepots(`Je souhaite déposer Pikachu.\n[[WM-PENSION:${A}]]`), {
    depots: [{ rang: 1, pokemonId: A, especeId: null }],
    ecartees: [],
  });
});

Deno.test("DEUX DÉPÔTS, DANS L'ORDRE DU MESSAGE", () => {
  //  L'ORDRE EST CELUI QUE LE JOUEUR A CHOISI dans la planche, et le
  //  rang le suit. Les trier ici — par espèce, par niveau — ferait que
  //  « le dépôt 2 a été refusé » ne désignerait pas la deuxième ligne
  //  de son message.
  assertEquals(lireLesDepots(`[[WM-PENSION:${A}|${B}]]`), {
    depots: [
      { rang: 1, pokemonId: A, especeId: null },
      { rang: 2, pokemonId: B, especeId: null },
    ],
    ecartees: [],
  });
});

Deno.test("AU-DELÀ DE DEUX, ON COUPE ET ON LE DIT", () => {
  //  Ce plafond-ci borne la LECTURE d'un message, pas la règle de jeu.
  //  Un message portant trois identifiants a été écrit à la main : la
  //  planche n'en propose jamais plus que ce qui reste.
  const C = "11112222-3333-4444-5555-666677778888";
  const lu = lireLesDepots(`[[WM-PENSION:${A}|${B}|${C}]]`);
  assertEquals(lu?.depots.length, DEPOTS_PAR_MESSAGE_MAX);
  assertEquals(lu?.ecartees, ["dépôt 3 : au-delà des 2 d'un message"]);
});

Deno.test("UN IDENTIFIANT ABÎMÉ EST ÉCARTÉ AVEC SON RANG, PAS ENVOYÉ À LA BASE", () => {
  //  L'éditeur de Forumactif a déjà coupé des blocs. Envoyer « 3f2a » à
  //  `confier_un_pokemon` en ferait revenir un « invalid input syntax
  //  for type uuid », qui ne dit rien au joueur et rien au journal.
  //
  //  ET LE DÉPÔT VALIDE DU MÊME MESSAGE PASSE QUAND MÊME : un joueur
  //  qui en dépose deux et dont un marqueur est abîmé doit obtenir
  //  l'autre, pas un refus des deux.
  const lu = lireLesDepots(`[[WM-PENSION:3f2a|${B}]]`);
  assertEquals(lu?.depots, [{ rang: 1, pokemonId: B, especeId: null }]);
  assertEquals(lu?.ecartees, ["dépôt 1 : « 3f2a » n'est pas un identifiant"]);
});

Deno.test("LE MÊME POKÉMON DEUX FOIS NE PART PAS DEUX FOIS", () => {
  //  La base le refuserait au second appel, par `DEJA_EN_PENSION`.
  //  Mais elle répondrait « il est déjà en pension » à quelqu'un qui
  //  vient de le déposer à la seconde d'avant : une phrase juste et
  //  incompréhensible. On le dit ici, en nommant le rang.
  //
  //  LA CASSE NE SAUVE PAS LE DOUBLON : Postgres compare les uuid par
  //  leur valeur, pas par leur écriture.
  const lu = lireLesDepots(`[[WM-PENSION:${A}|${A.toUpperCase()}]]`);
  assertEquals(lu?.depots, [{ rang: 1, pokemonId: A, especeId: null }]);
  assertEquals(lu?.ecartees, [`dépôt 2 : « ${A.toUpperCase()} » est déjà dans ce message`]);
});

Deno.test("LE MARQUEUR SE RETROUVE ENTIER, POUR QUE L'ADAPTATEUR NE LE RECOPIE PAS", () => {
  const corps = `<p>Je souhaite déposer Pikachu.</p>[[WM-PENSION:${A}|${B}]]<p>fin</p>`;
  assertEquals(marqueurDeDepotPose(corps), `[[WM-PENSION:${A}|${B}]]`);
});

Deno.test("UN MARQUEUR VIDE NE SE LIT PAS COMME UN DÉPÔT", () => {
  //  `[^\]]+` demande au moins un caractère, donc `[[WM-PENSION:]]`
  //  n'est pas un marqueur du tout. C'est voulu : un marqueur vide est
  //  un message abîmé, pas une demande sans contenu.
  assertEquals(lireLesDepots("[[WM-PENSION:]]"), null);
  //  EN REVANCHE, UNE BARRE SEULE EST UNE DEMANDE ILLISIBLE : il y a
  //  bien quelque chose, et ce quelque chose doit être nommé.
  const lu = lireLesDepots("[[WM-PENSION:|]]");
  assertEquals(lu?.depots, []);
  assertEquals(lu?.ecartees.length, 2);
});

// ── l'indication d'espèce (18 décembre) ─────────────────────────────

Deno.test("L'ESPÈCE VOYAGE AVEC LE MARQUEUR, POUR LE SEUL SPRITE", () => {
  //  ── POURQUOI ELLE EST LÀ ──────────────────────────────────────────
  //
  //  L'encart du message est dessiné chez TOUS ceux qui lisent le
  //  sujet, et un visiteur n'a pas le droit d'interroger la base sur
  //  la boîte de quelqu'un d'autre. L'image doit donc voyager avec le
  //  message, sans quoi l'encart serait vide pour tout le monde sauf
  //  l'auteur.
  //
  //  LA RELÈVE NE LA LIT PAS : elle appelle `confier_un_pokemon` avec
  //  l'identifiant, et la base retrouve l'espèce elle-même.
  assertEquals(lireLesDepots(`[[WM-PENSION:${A}@359|${B}@408]]`), {
    depots: [
      { rang: 1, pokemonId: A, especeId: 359 },
      { rang: 2, pokemonId: B, especeId: 408 },
    ],
    ecartees: [],
  });
});

Deno.test("UNE INDICATION ABÎMÉE NE FAIT PAS TOMBER LE DÉPÔT", () => {
  //  C'est une image, pas une donnée de jeu. L'écarter avec son rang
  //  ferait perdre un vrai dépôt pour un sprite manquant — et le rang
  //  des suivants s'en trouverait décalé.
  for (const abimee of ["@", "@zéro", "@-3", "@0", "@999999999999999999999"]) {
    const lu = lireLesDepots(`[[WM-PENSION:${A}${abimee}]]`);
    assertEquals(lu?.depots.length, 1, abimee);
    assertEquals(lu?.depots[0].pokemonId, A, abimee);
    assertEquals(lu?.ecartees, [], abimee);
  }
  //  `@0` ET `@-3` NE SONT PAS DES ESPÈCES : on rend `null` plutôt que
  //  de composer une adresse de sprite qui n'existe pas.
  assertEquals(lireLesDepots(`[[WM-PENSION:${A}@0]]`)?.depots[0].especeId, null);
});

Deno.test("UN MARQUEUR D'AVANT LE 18 DÉCEMBRE SE LIT ENCORE", () => {
  //  Un message posté ne se réécrit pas. Ceux du 17 portent
  //  l'identifiant seul, et ils doivent continuer d'être déposés —
  //  sans sprite dans l'encart, c'est tout.
  const lu = lireLesDepots(`[[WM-PENSION:${A}|${B}]]`);
  assertEquals(lu?.depots.map((d) => d.especeId), [null, null]);
  assertEquals(lu?.depots.map((d) => d.pokemonId), [A, B]);
});
