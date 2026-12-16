// ════════════════════════════════════════════════════════════════════
//  Ce que la planche de la pension DÉCIDE, sans navigateur.
//
//  CE QUI SE MESURE ICI : la lecture de `ma_pension`, le rangement des
//  Pokémon sous leur titre, les deux fragments, et les phrases qui
//  disent l'état d'un séjour. Ce qui s'affiche se mesure dans
//  `outils/pension.mjs`, sur une vraie page.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  etatDuSejour,
  fragmentDeConfier,
  fragmentDeReprendre,
  groupesAConfier,
  lireLeConfier,
  lireLeReprendre,
  lireMaPension,
  messageDeConfier,
  messageDeReprendre,
  nomsDEspeces,
  type PokemonAConfier,
  prixDeLaReprise,
  type SejourEnCours,
} from "./pension-planche.ts";

const ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const ID2 = "11111111-2222-3333-4444-555555555555";

function pk(reste: Partial<PokemonAConfier> = {}): PokemonAConfier {
  return {
    id: ID,
    especeId: 25,
    surnom: null,
    niveau: 12,
    ou: "equipe",
    boite: 0,
    place: 1,
    empeche: null,
    ...reste,
  };
}

function sejour(reste: Partial<SejourEnCours> = {}): SejourEnCours {
  return {
    pensionId: ID,
    pokemonId: ID2,
    especeId: 25,
    surnom: null,
    niveau: 12,
    tarif: 300,
    publique: true,
    gerant: null,
    accepte: true,
    jours: 0,
    niveaux: 0,
    reprenableIci: true,
    ...reste,
  };
}

Deno.test("UNE RÉPONSE VIDE OU ABSURDE NE CASSE RIEN", () => {
  for (const brut of [null, undefined, 42, "non", [], {}]) {
    const m = lireMaPension(brut);
    assertEquals(m.aConfier, []);
    assertEquals(m.sejours, []);
  }
});

Deno.test("UN POKÉMON SANS IDENTIFIANT EST ÉCARTÉ, LES AUTRES PASSENT", () => {
  //  ON NE PEUT RIEN FAIRE d'un pokémon sans identifiant : ni l'écrire
  //  dans un marqueur, ni le ranger sous un titre. Mais il ne doit pas
  //  emporter ses voisins avec lui.
  const m = lireMaPension({
    aConfier: [
      { especeId: 1, ou: "equipe" },
      { id: ID, especeId: 25, ou: "equipe", niveau: 12, place: 1, boite: 0 },
      { id: ID2, especeId: 7, ou: "nulle part" },
      null,
    ],
  });
  assertEquals(m.aConfier.length, 1);
  assertEquals(m.aConfier[0].id, ID);
});

Deno.test("L'ÉQUIPE D'ABORD, PUIS LES BOÎTES DANS L'ORDRE", () => {
  const g = groupesAConfier([
    pk({ id: "b", ou: "boite", boite: 4, place: 2 }),
    pk({ id: "a", ou: "equipe", place: 1 }),
    pk({ id: "c", ou: "boite", boite: 2, place: 9 }),
    pk({ id: "d", ou: "boite", boite: 4, place: 3 }),
  ]);
  assertEquals(g.map((x) => x.titre), ["Ton équipe", "Boîte 2", "Boîte 4"]);
  assertEquals(g[2].pokemon.length, 2);
});

Deno.test("UNE BOÎTE VIDE N'A PAS DE TITRE", () => {
  //  Quinze titres dont treize vides, c'est la page qu'on vient de
  //  refuser pour les onglets du carnet.
  const g = groupesAConfier([pk({ ou: "boite", boite: 7 })]);
  assertEquals(g.map((x) => x.titre), ["Boîte 7"]);
});

Deno.test("SANS ÉQUIPE, PAS DE TITRE D'ÉQUIPE NON PLUS", () => {
  assertEquals(groupesAConfier([]).length, 0);
});

Deno.test("CE QUI NE PEUT PAS PARTIR RESTE DANS LA LISTE", () => {
  //  Un pokémon qui disparaît fait chercher ; un pokémon grisé qui dit
  //  pourquoi répond tout de suite.
  const m = lireMaPension({
    aConfier: [{ id: ID, ou: "equipe", especeId: 25, empeche: "EN_COMBAT" }],
  });
  assertEquals(m.aConfier.length, 1);
  assertEquals(m.aConfier[0].empeche, "EN_COMBAT");
});

Deno.test("LE FRAGMENT PORTE L'IDENTIFIANT, ET SE RELIT", () => {
  assertEquals(lireLeConfier(fragmentDeConfier(ID)), ID);
  assertEquals(lireLeReprendre(fragmentDeReprendre(ID2)), ID2);
});

Deno.test("UN FRAGMENT DE REPRISE N'EST PAS UN FRAGMENT DE DÉPÔT", () => {
  //  CELUI-LÀ COMPTE : un fragment de reprise lu par le dépôt écrirait
  //  le mauvais marqueur, et le joueur l'enverrait sans comprendre.
  assertEquals(lireLeConfier(fragmentDeReprendre(ID)), null);
  assertEquals(lireLeReprendre(fragmentDeConfier(ID)), null);
});

Deno.test("CE QUI N'EST PAS UN UUID NE TRAVERSE PAS", () => {
  for (
    const faux of [
      "#wm-confier=1",
      "#wm-confier=",
      "#wm-confier=<script>",
      "#wm-confier=aaaa-bbbb",
      "#autre=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
      "",
      "#",
    ]
  ) {
    assertEquals(lireLeConfier(faux), null, faux);
  }
});

Deno.test("LES DEUX MESSAGES GARDENT LA LIGNE DU SUJET", () => {
  //  Elle était dans la codebox que la planche remplace, et c'est le
  //  staff qui la lit.
  for (const m of [messageDeConfier(ID), messageDeReprendre(ID2)]) {
    assertStringIncludes(m, "Lien vers la carte dresseur");
  }
  assertStringIncludes(messageDeConfier(ID), `[[WM-ACTION:confier:${ID}]]`);
  assertStringIncludes(messageDeReprendre(ID2), `[[WM-ACTION:reprendre:${ID2}]]`);
});

Deno.test("UN SÉJOUR DIT SES JOURS ET SES NIVEAUX", () => {
  assertStringIncludes(etatDuSejour(sejour({ jours: 23, niveaux: 2 }), 10, 10), "23 jours");
  assertStringIncludes(etatDuSejour(sejour({ jours: 23, niveaux: 2 }), 10, 10), "2 niveaux");
  //  LE SINGULIER AUSSI : « 1 jours » se remarque.
  assertStringIncludes(etatDuSejour(sejour({ jours: 1, niveaux: 0 }), 10, 10), "1 jour ");
});

Deno.test("ZÉRO NIVEAU DIT COMBIEN DE JOURS IL RESTE", () => {
  //  « 3 jours, pas encore de niveau » laisse le joueur compter
  //  lui-même. On compte pour lui.
  const dit = etatDuSejour(sejour({ jours: 3, niveaux: 0 }), 10, 10);
  assertStringIncludes(dit, "encore 7 jours");
});

Deno.test("AU PLAFOND, ON LE DIT", () => {
  //  Sinon c'est un pokémon oublié dans une pension qui ne rapporte
  //  plus rien.
  const dit = etatDuSejour(sejour({ jours: 200, niveaux: 10 }), 10, 10);
  assertStringIncludes(dit, "maximum");
});

Deno.test("UN SÉJOUR PAS ENCORE PRIS LE DIT, ET NE COMPTE RIEN", () => {
  const dit = etatDuSejour(sejour({ accepte: false, jours: 0 }), 7, 10);
  assertStringIncludes(dit, "attente");
  assert(!dit.includes("niveau gagné"));
});

Deno.test("LE PRIX EST CELUI QUE LA BASE PRENDRA", () => {
  //  On paie ce qu'on a obtenu : zéro niveau, zéro pokédollar. Le
  //  bouton doit dire la même chose que `rendre_pension` fera, sinon
  //  le joueur découvre le prix après avoir envoyé.
  assertStringIncludes(prixDeLaReprise(sejour({ niveaux: 0 })), "Gratuit");
  assertStringIncludes(prixDeLaReprise(sejour({ accepte: false })), "Gratuit");
  assertStringIncludes(prixDeLaReprise(sejour({ niveaux: 3, tarif: 1200 })), "₽");
  assertStringIncludes(prixDeLaReprise(sejour({ niveaux: 3, tarif: 1200 })), "1");
});

Deno.test("LES NOMS D'ESPÈCE SE LISENT DU VRAI FICHIER", async () => {
  //  LE VRAI `data/especes.json`, PAS UN DÉCOR. C'est tout l'objet de
  //  cet essai : le décor que j'aurais écrit aurait eu la forme que je
  //  croyais — un tableau de paires — et la planche a affiché
  //  « Pokémon » sur le forum pendant que tout passait au vert.
  const brut = JSON.parse(
    await Deno.readTextFile(new URL("../../data/especes.json", import.meta.url)),
  );
  const noms = nomsDEspeces(brut);
  assert(noms.size > 900, `seulement ${noms.size} espèces`);
  assertEquals(noms.get(1), "Bulbizarre");
  //  LES DEUX DE LA PLANCHE DU FORUM, celles qui disaient « Pokémon ».
  assertEquals(noms.get(359), "Absol");
  assertEquals(noms.get(345), "Lilia");
});

Deno.test("ET LA FORME EN TABLEAU DE PAIRES AUSSI", () => {
  //  Un outil qui régénère ce fichier pourrait choisir l'une ou
  //  l'autre forme ; les deux coûtent la même chose à lire.
  const noms = nomsDEspeces({ especes: [["7", "Carapuce"], ["25", "Pikachu"]] });
  assertEquals(noms.get(7), "Carapuce");
  assertEquals(noms.get(25), "Pikachu");
});

Deno.test("UN FICHIER ABSURDE REND UNE CARTE VIDE, PAS UNE ERREUR", () => {
  for (const brut of [null, 42, "non", {}, { especes: null }, { especes: 7 }]) {
    assertEquals(nomsDEspeces(brut).size, 0);
  }
  //  ET LES ENTRÉES ABÎMÉES SONT SAUTÉES, pas rejetées : une ligne
  //  cassée ne doit pas priver les 954 autres de leur nom.
  const noms = nomsDEspeces({
    especes: { "0": "Rien", "-3": "Non", "7": "", "25": "Pikachu" },
  });
  assertEquals(noms.size, 1);
  assertEquals(noms.get(25), "Pikachu");
});
