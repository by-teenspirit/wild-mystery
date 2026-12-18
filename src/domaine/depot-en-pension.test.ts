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
  type DepotDemande,
  DEPOTS_PAR_MESSAGE_MAX,
  lireLaReprise,
  lireLesDepots,
  marqueurDeDepotPose,
} from "./depot-en-pension.ts";
/** Un dépôt dont le marqueur ne portait pas de carte.
 *
 *  LES TROIS `null` SONT LE POINT, pas du bruit : un vieux marqueur
 *  — ceux déjà postés sur le forum — n'a ni niveau, ni sexe, ni
 *  surnom, et la lecture doit le rendre entier quand même. */
function sansCarte(
  rang: number,
  pokemonId: string,
  especeId: number | null = null,
): DepotDemande {
  return { rang, pokemonId, especeId, niveau: null, sexe: null, surnom: null };
}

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
    depots: [sansCarte(1, A)],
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
      sansCarte(1, A),
      sansCarte(2, B),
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
  assertEquals(lu?.depots, [sansCarte(1, B)]);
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
  assertEquals(lu?.depots, [sansCarte(1, A)]);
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
      sansCarte(1, A, 359),
      sansCarte(2, B, 408),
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

// ────────────────────────────────────────────────────────────────────
//  LA CARTE DANS LE MARQUEUR (18 décembre)
//
//  « affiche plutôt la carte comme pour quand on reçoit un fossile :
//  nom en avant, niveau actuel, sexe, surnom si y'en a un ». Les
//  quatre morceaux voyagent avec le message, parce que celui qui lit
//  n'a pas le droit de les demander à la base.
// ────────────────────────────────────────────────────────────────────

Deno.test("LA CARTE COMPLÈTE SE RELIT MORCEAU PAR MORCEAU", () => {
  const lu = lireLesDepots(`[[WM-PENSION:${A}@25:17:f:Pika]]`);
  assertEquals(lu?.depots, [{
    rang: 1,
    pokemonId: A,
    especeId: 25,
    niveau: 17,
    sexe: "f",
    surnom: "Pika",
  }]);
});

Deno.test("UN VIEUX MARQUEUR SE LIT ENCORE, SANS SA CARTE", () => {
  //  ── CE N'EST PAS DE LA COMPATIBILITÉ POUR LA FORME ───────────────
  //
  //  Le dépôt du 18 décembre à 10:53 est POSTÉ, avec `@25` et rien de
  //  plus, et il attend toujours son passage. Si cette lecture-là
  //  cassait, la première chose que ferait la nouvelle tâche serait de
  //  l'écarter. Un message posté ne se réécrit pas.
  assertEquals(lireLesDepots(`[[WM-PENSION:${A}@25]]`)?.depots, [
    sansCarte(1, A, 25),
  ]);
  assertEquals(lireLesDepots(`[[WM-PENSION:${A}]]`)?.depots, [sansCarte(1, A)]);
});

Deno.test("UN MORCEAU ABÎMÉ N'EMPORTE PAS LES AUTRES", () => {
  //  Chaque morceau tombe tout seul : un niveau illisible laisse le
  //  sexe, un sexe inventé laisse le surnom. C'est une image, et une
  //  image à moitié juste vaut mieux qu'un dépôt refusé.
  const lu = lireLesDepots(`[[WM-PENSION:${A}@25:abc:hélicoptère:Pika]]`);
  assertEquals(lu?.depots[0].especeId, 25);
  assertEquals(lu?.depots[0].niveau, null);
  assertEquals(lu?.depots[0].sexe, null);
  assertEquals(lu?.depots[0].surnom, "Pika");
  assertEquals(lu?.ecartees, [], "le dépôt lui-même passe");
});

Deno.test("UN SURNOM N'A PAS DE QUOI CASSER LA GRAMMAIRE", () => {
  //  ── LE SURNOM EST DU TEXTE QUE LE JOUEUR CHOISIT ─────────────────
  //
  //  « Pika:17|x@y » dans un surnom écrirait un second dépôt, ou
  //  fermerait le marqueur. `encodeURIComponent` échappe les cinq
  //  caractères de la grammaire, donc il n'y a rien à échapper deux
  //  fois ailleurs.
  const vilain = "Pika:17|x@y]]";
  const lu = lireLesDepots(
    `[[WM-PENSION:${A}@25:17:m:${encodeURIComponent(vilain)}]]`,
  );
  assertEquals(lu?.depots.length, 1, "un seul dépôt, pas deux");
  assertEquals(lu?.depots[0].surnom, vilain);
  assertEquals(lu?.depots[0].niveau, 17, "la grammaire a tenu");
});

Deno.test("UN ENCODAGE ABÎMÉ NE FAIT PAS TOMBER LE DÉPÔT", () => {
  //  `decodeURIComponent("%E0")` JETTE. Non rattrapé, il emporterait la
  //  lecture du marqueur entière — et donc un dépôt valide, pour un
  //  surnom.
  const lu = lireLesDepots(`[[WM-PENSION:${A}@25:17:m:%E0]]`);
  assertEquals(lu?.depots[0].surnom, null);
  assertEquals(lu?.depots[0].niveau, 17);
});

Deno.test("ON COUPE À LA PREMIÈRE AROBASE, PAS À LA DERNIÈRE", () => {
  /*  ── L'ESSAI QUE J'AVAIS ÉCRIT À L'ENVERS ────────────────────────

      J'avais asserté que `<uuid>@x@25:17` était écarté. Il ne l'est
      pas, et il a raison de ne pas l'être : l'IDENTIFIANT y est
      parfaitement valide, c'est la CARTE qui est abîmée. Écarter le
      dépôt reviendrait à perdre un Pokémon pour une image.

      Ce que la règle protège vraiment, c'est l'autre sens : une
      arobase AVANT l'identifiant. Couper à la dernière ferait passer
      `x@<uuid>` pour un dépôt de `<uuid>`, en silence.  */
  const bonId = lireLesDepots(`[[WM-PENSION:${A}@x@25:17]]`);
  assertEquals(bonId?.depots.length, 1, "l'identifiant est bon");
  assertEquals(bonId?.depots[0].especeId, null, "la carte, non");

  const mauvaisId = lireLesDepots(`[[WM-PENSION:x@${A}@25]]`);
  assertEquals(mauvaisId?.depots, []);
  assertEquals(mauvaisId?.ecartees.length, 1);
});

Deno.test("UN SURNOM VIDE EST UN PAS-DE-SURNOM", () => {
  //  La planche écrit toujours les quatre places pour garder les rangs
  //  alignés ; un Pokémon sans surnom laisse la sienne vide. L'encart
  //  doit alors montrer l'espèce, pas un titre blanc.
  assertEquals(lireLesDepots(`[[WM-PENSION:${A}@25:17:m:]]`)?.depots[0].surnom, null);
});

Deno.test("LA REPRISE SE LIT DANS LA MÊME GRAMMAIRE QUE LE DÉPÔT", () => {
  /*  Un seul lecteur pour les deux marqueurs : le jour où la grammaire
      du dépôt gagne une place, la reprise la gagne aussi, sans que
      personne ait à y penser. C'était la raison de les fondre.  */
  const lu = lireLaReprise(`Je souhaite reprendre Pika.

[[WM-ACTION:reprendre]]
[[WM-REPRISE:${A}@25:23::Pika]]`);
  assertEquals(lu?.depots.length, 1);
  assertEquals(lu?.depots[0].pokemonId, A);
  assertEquals(lu?.depots[0].especeId, 25);
  assertEquals(lu?.depots[0].niveau, 23);
  assertEquals(lu?.depots[0].surnom, "Pika");
  //  LE SEXE MANQUE ET C'EST NORMAL : `ma_pension` ne le rend pas pour
  //  un séjour, et on n'invente pas un sexe pour faire joli.
  assertEquals(lu?.depots[0].sexe, null);
});

Deno.test("LES DEUX MARQUEURS NE SE CONFONDENT PAS", () => {
  //  Un message de dépôt ne doit pas dessiner un encart de reprise, ni
  //  l'inverse : c'est le même corps de grammaire, pas le même jeton.
  const depot = `[[WM-PENSION:${A}@25:23:m:]]`;
  const reprise = `[[WM-REPRISE:${A}@25:23::]]`;
  assertEquals(lireLaReprise(depot), null);
  assertEquals(lireLesDepots(reprise), null);
  assertEquals(lireLaReprise(reprise)?.depots.length, 1);
  assertEquals(lireLesDepots(depot)?.depots.length, 1);
});
