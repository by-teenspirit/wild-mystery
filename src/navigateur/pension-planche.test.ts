// ════════════════════════════════════════════════════════════════════
//  Ce que la planche de la pension DÉCIDE, sans navigateur.
//
//  CE QUI SE MESURE ICI : la lecture de `ma_pension`, le rangement des
//  Pokémon sous leur titre, les deux fragments, et les phrases qui
//  disent l'état d'un séjour. Ce qui s'affiche se mesure dans
//  `outils/pension.mjs`, sur une vraie page.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { actionDe } from "../domaine/action.ts";
import { lireLaReprise } from "../domaine/depot-en-pension.ts";
import {
  fragmentDEclore,
  fragmentDeConfier,
  fragmentDeLaDemande,
  fragmentDeReprendre,
  fragmentDesConfies,
  groupesAConfier,
  joursFactures,
  lireLEclosion,
  lireLeReprendre,
  lireLesConfies,
  lireMaPension,
  messageDEclosion,
  messageDeLaDemande,
  messageDeReprendre,
  messageDesDepots,
  nomsDEspeces,
  phraseDesPlaces,
  placesRestantes,
  type PokemonAConfier,
  type PokemonADeposer,
  prixDeLaReprise,
  type SejourEnCours,
} from "./pension-planche.ts";

const ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const ID2 = "11111111-2222-3333-4444-555555555555";
const ID3 = "99999999-8888-7777-6666-555544443333";

function pk(reste: Partial<PokemonAConfier> = {}): PokemonAConfier {
  return {
    id: ID,
    especeId: 25,
    surnom: null,
    niveau: 12,
    sexe: null,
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
  assertEquals(lireLesConfies(fragmentDeConfier(ID)), [ID]);
  assertEquals(lireLeReprendre(fragmentDeReprendre(ID2)), ID2);
});

Deno.test("UN FRAGMENT DE REPRISE N'EST PAS UN FRAGMENT DE DÉPÔT", () => {
  //  CELUI-LÀ COMPTE : un fragment de reprise lu par le dépôt écrirait
  //  le mauvais marqueur, et le joueur l'enverrait sans comprendre.
  assertEquals(lireLesConfies(fragmentDeReprendre(ID)), []);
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
    assertEquals(lireLesConfies(faux), [], faux);
  }
});

Deno.test("LA REPRISE GARDE SA LIGNE, LE DÉPÔT NE L'A PLUS", () => {
  //  ── CE QUI A CHANGÉ LE 17 DÉCEMBRE, ET CE QUI N'A PAS CHANGÉ ──────
  //
  /*  ── « LA REPRISE LA GARDE » : J'AVAIS ÉCRIT ÇA ICI ──────────────

      Mot pour mot : « On n'a demandé que le dépôt, et changer le
      message de reprise au passage serait changer un texte que
      personne n'a demandé de changer. »

      La prudence était défendable, le résultat non : la ligne morte
      est restée dans UN des deux chemins, et la joueuse l'a lue dans
      son éditeur en cliquant sur « Reprendre » — « Lien vers la carte
      dresseur : réponse ici. » au-dessus d'un marqueur, sans rien qui
      dise de quel Pokémon il s'agit.

      LA LEÇON N'EST PAS « IL FALLAIT TOUT CHANGER TOUT DE SUITE »,
      c'est qu'une ligne retirée d'un seul côté se signale. Les deux
      messages ont la même forme depuis le 18 décembre : une phrase qui
      nomme, puis le marqueur.  */
  assertEquals(
    messageDeReprendre(ID2, "Pika").includes("Lien vers la carte dresseur"),
    false,
  );
  assertStringIncludes(messageDeReprendre(ID2, "Pika"), "Je souhaite reprendre Pika.");
  assertEquals(
    messageDesDepots([P1], NOM).includes("Lien vers la carte dresseur"),
    false,
  );
  assertStringIncludes(
    messageDesDepots([P1], NOM),
    `[[WM-PENSION:${ID}@25:23:m:]]`,
  );
  /*  ── CE QUE CET ESSAI AFFIRMAIT, ET QUI ÉTAIT FAUX ──────────────

      Il exigeait `[[WM-ACTION:reprendre:<uuid>]]`, donc il tenait en
      place le défaut au lieu de l'attraper : `actionDe` refuse
      « reprendre » avec un argument et rend `null`, et un message sans
      action n'est jamais traité. La reprise ne marchait pas, et
      l'essai était vert.

      ON MESURE DÉSORMAIS CE QUI COMPTE : que le serveur sache lire le
      message. C'est `actionDe` qui le dit, pas la forme du texte.  */
  assertEquals(
    actionDe(messageDeReprendre(ID2, "Pika")),
    { type: "reprendre" },
  );
  //  ET LE MARQUEUR DÉCORATIF PORTE LE POKÉMON, quand on le connaît.
  const avec = messageDeReprendre(ID2, "Pika", {
    especeId: 25,
    niveau: 23,
    surnom: "Pika",
  });
  assertEquals(actionDe(avec), { type: "reprendre" });
  assertStringIncludes(avec, `[[WM-REPRISE:${ID2}@25:23::Pika]]`);
  assertEquals(lireLaReprise(avec)?.depots[0].especeId, 25);
  //  SANS LUI, LE MESSAGE PART QUAND MÊME : la reprise ne dépend pas
  //  de l'image.
  assertEquals(messageDeReprendre(ID2, "Pika").includes("WM-REPRISE"), false);
});

Deno.test("LE PRIX EST CELUI QUE LA BASE PRENDRA", () => {
  //  On paie ce qu'on a obtenu : zéro niveau, zéro pokédollar. Le
  //  bouton doit dire la même chose que `rendre_pension` fera, sinon
  //  le joueur découvre le prix après avoir envoyé.
  assertStringIncludes(prixDeLaReprise(sejour({ niveaux: 0 })), "Gratuit");
  assertStringIncludes(prixDeLaReprise(sejour({ accepte: false })), "Gratuit");
  /*  ── CENT PAR JOUR, DEPUIS LE 18 DÉCEMBRE ───────────────────────

      Le tarif n'est plus une somme forfaitaire : c'est un prix PAR
      JOUR de garde. Vingt-trois jours à 100, c'est 2 300 ₽.  */
  /*  ON COMPARE SANS LES ESPACES : `toLocaleString("fr-FR")` sépare
      les milliers par une insécable étroite selon la plateforme, et un
      essai qui code en dur laquelle mesure le navigateur, pas le
      prix. */
  const sansEspaces = (x: string) => x.replace(/\s|\u202f|\u00a0/g, "");
  assertEquals(
    sansEspaces(prixDeLaReprise(sejour({ niveaux: 2, jours: 23, tarif: 100 }), 10, 10)),
    "2300₽",
  );
  /*  ET LE COMPTEUR S'ARRÊTE AU PLAFOND : dix niveaux chez Aulne,
      c'est cent jours. Un séjour oublié six mois coûte ces cent
      jours-là, pas cent quatre-vingts.  */
  assertEquals(
    sansEspaces(prixDeLaReprise(sejour({ niveaux: 10, jours: 180, tarif: 100 }), 10, 10)),
    "10000₽",
  );
  assertEquals(joursFactures(sejour({ niveaux: 10, jours: 180 }), 10, 10), 100);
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

// ════════════════════════════════════════════════════════════════════
//  LE DÉPÔT MULTIPLE ET SA CARD — 17 décembre
// ════════════════════════════════════════════════════════════════════

const P1: PokemonADeposer = {
  id: ID,
  especeId: 25,
  surnom: null,
  niveau: 23,
  sexe: "m",
};
const P2: PokemonADeposer = {
  id: "8c71f0d2-6e3a-4b91-9d47-2f8a0c6b1e35",
  especeId: 133,
  surnom: "Bouboule",
  niveau: 17,
  sexe: "f",
};
const NOM = (p: PokemonADeposer) => p.surnom ?? (p.especeId === 25 ? "Pikachu" : "Évoli");

Deno.test("UN SEUL DÉPÔT : LA PHRASE, PUIS LE MARQUEUR", () => {
  const m = messageDesDepots([P1], NOM);
  //  LA LIGNE DE LA CARTE DRESSEUR N'Y EST PLUS. Elle disait « réponse
  //  ici » et n'a jamais porté de lien.
  assertEquals(m.includes("Lien vers la carte dresseur"), false);
  assertStringIncludes(m, "Je souhaite déposer Pikachu en pension.");
  //  ── ET PLUS UNE BALISE (18 décembre) ─────────────────────────────
  //
  //  « Pourquoi est-ce que j'ai autant de choses quand je veux rajouter
  //  un pokémon en pension ? » — le HTML des cards s'affichait en clair
  //  dans l'éditeur pendant qu'elle écrivait. L'encart n'est pas perdu :
  //  il se dessine à l'affichage, depuis le marqueur.
  assertEquals(/<[a-z]/i.test(m), false, "aucune balise dans le message");
  //  LE MARQUEUR EN DERNIER, après une ligne vide : un joueur qui écrit
  //  sous le texte ne doit pas écrire entre la phrase et le bloc.
  assertEquals(m.endsWith(`[[WM-PENSION:${ID}@25:23:m:]]`), true);
  assertStringIncludes(m, `\n\n[[WM-PENSION:`);
});

Deno.test("DEUX DÉPÔTS : LA LISTE CHIFFRÉE, COMME LE PANIER", () => {
  //  « Comme les fossiles » — donc la forme du panier : une phrase au
  //  singulier, une liste chiffrée au-delà. Le nombre est ce que le
  //  staff doit voir en premier.
  const m = messageDesDepots([P1, P2], NOM);
  assertStringIncludes(m, "Je souhaite déposer 2 pokémons en pension :");
  assertStringIncludes(m, "— Pikachu, niveau 23.");
  assertStringIncludes(m, "— Bouboule, niveau 17.");
  assertEquals(/<[a-z]/i.test(m), false, "aucune balise dans le message");
  //  L'ORDRE EST CELUI DES COCHES, et c'est à lui que « le dépôt 2 a
  //  été refusé » renverra.
  assertEquals(m.indexOf("Pikachu") < m.indexOf("Bouboule"), true);
  assertEquals(
    m.endsWith(`[[WM-PENSION:${ID}@25:23:m:|${P2.id}@133:17:f:Bouboule]]`),
    true,
  );
});

Deno.test("LE NOM ET LE NIVEAU NE SONT PAS ÉCRITS DEUX FOIS", () => {
  //  Le défaut du 18 décembre : la liste disait « Absol, niveau 20 » et
  //  la card redisait « Absol / Niveau 20 » juste en dessous. Une
  //  information, une place.
  const m = messageDesDepots([P1, P2], NOM);
  assertEquals((m.match(/Pikachu/g) ?? []).length, 1);
  assertEquals((m.match(/niveau 23/gi) ?? []).length, 1);
});

Deno.test("UN SURNOM NE PEUT PLUS RIEN INJECTER, PUISQU'IL N'Y A PLUS DE HTML", () => {
  //  Tant que le message portait des balises, un surnom devait être
  //  échappé — et l'avoir oublié dans la phrase était une vraie faille
  //  le 17 décembre. En texte pur, la question ne se pose plus : le
  //  surnom est du texte parmi du texte.
  //
  //  L'ESSAI RESTE, parce que c'est la REGLE qu'il garde : si quelqu'un
  //  remet une balise ici, il tombe.
  const vilain: PokemonADeposer = {
    ...P1,
    surnom: '<img src=x onerror="alert(1)">',
  };
  const m = messageDesDepots([vilain], (p) => p.surnom ?? "");
  assertEquals(m.includes("<img"), true, "le surnom est recopié tel quel…");
  assertEquals(
    m.startsWith('Je souhaite déposer <img src=x onerror="alert(1)"> en pension.'),
    true,
    "…dans du texte, que l'éditeur échappera lui-même",
  );
});

Deno.test("AUCUN DÉPÔT N'ÉCRIT RIEN", () => {
  //  Et pas une phrase vide suivie d'un marqueur vide, qui serait un
  //  message posté pour rien dans le sujet du gérant.
  assertEquals(messageDesDepots([], NOM), "");
});

Deno.test("LE FRAGMENT PORTE PLUSIEURS IDENTIFIANTS, ET LES RELIT", () => {
  assertEquals(lireLesConfies(fragmentDesConfies([ID, P2.id])), [ID, P2.id]);
  //  UN SEUL GARDE LA FORME D'AVANT : un lien ouvert dans un onglet
  //  continue de marcher.
  assertEquals(lireLesConfies(fragmentDeConfier(ID)), [ID]);
  //  UN ABÎMÉ N'EMPORTE PAS LES AUTRES, même règle que le marqueur.
  assertEquals(lireLesConfies(`#wm-confier=pas-un-uuid,${P2.id}`), [P2.id]);
  //  LE MÊME DEUX FOIS NE COMPTE QU'UNE : sans ça le message
  //  demanderait deux dépôts du même Pokémon et la base refuserait le
  //  second avec « il est déjà en pension ».
  assertEquals(lireLesConfies(`#wm-confier=${ID},${ID.toUpperCase()}`), [ID]);
  //  ET UN FRAGMENT DE REPRISE NE SE LIT PAS COMME UN DÉPÔT.
  assertEquals(lireLesConfies(fragmentDeReprendre(ID)), []);
});

Deno.test("LES PLACES QUI RESTENT, ET LA PHRASE QUAND IL N'Y EN A PLUS", () => {
  const base = { aConfier: [], joursParNiveau: 10, tarif: 0, plafond: 10 };
  const sejour = (id: string): SejourEnCours => ({
    pensionId: id,
    pokemonId: id,
    especeId: 25,
    surnom: null,
    niveau: 20,
    tarif: 0,
    publique: true,
    gerant: null,
    accepte: true,
    jours: 3,
    niveaux: 0,
    reprenableIci: true,
  });

  assertEquals(placesRestantes({ ...base, sejours: [], depotsMax: 2 }), 2);
  assertEquals(placesRestantes({ ...base, sejours: [sejour("a")], depotsMax: 2 }), 1);
  assertEquals(
    placesRestantes({ ...base, sejours: [sejour("a"), sejour("b")], depotsMax: 2 }),
    0,
  );
  //  JAMAIS NÉGATIF : un séjour de plus que le plafond est possible —
  //  une ligne posée à la main, un plafond baissé — et « −1 place »
  //  n'aurait aucun sens à l'écran.
  assertEquals(
    placesRestantes({
      ...base,
      sejours: [sejour("a"), sejour("b"), sejour("c")],
      depotsMax: 2,
    }),
    0,
  );
  //  SANS `depotsMax`, ON NE SAIT PAS : une base pas encore migrée ne
  //  le rend pas, et bloquer sur une clef absente empêcherait un dépôt
  //  légitime. La base refusera, avec sa phrase.
  assertEquals(placesRestantes({ ...base, sejours: [], depotsMax: null }), null);

  assertEquals(phraseDesPlaces({ ...base, sejours: [], depotsMax: 2 }), null);
  assertEquals(phraseDesPlaces({ ...base, sejours: [sejour("a")], depotsMax: 2 }), null);
  assertEquals(
    phraseDesPlaces({ ...base, sejours: [sejour("a"), sejour("b")], depotsMax: 2 }),
    "Tu as déjà 2 Pokémon en pension, c'est le maximum. " +
      "Reprends-en au moins un pour en déposer un autre.",
  );
  assertEquals(phraseDesPlaces({ ...base, sejours: [sejour("a")], depotsMax: null }), null);
});

// ════════════════════════════════════════════════════════════════════
//  REPRENDRE ET DÉPOSER DANS LE MÊME MESSAGE — 22 décembre 2026
// ════════════════════════════════════════════════════════════════════

Deno.test("LE FRAGMENT PORTE LES DEUX CLÉS, ET CHACUNE SE RELIT", () => {
  const f = fragmentDeLaDemande({ reprendre: ID2, confier: [ID, ID3] });
  assertEquals(f, `#wm-reprendre=${ID2}&wm-confier=${ID},${ID3}`);
  //  LA REPRISE EST RELUE MÊME EN PREMIÈRE PLACE, le dépôt même en
  //  seconde : c'est tout l'objet du changement, `lire` cherchait sa
  //  clé en tête du fragment.
  assertEquals(lireLeReprendre(f), ID2);
  assertEquals(lireLesConfies(f), [ID, ID3]);
});

Deno.test("LES FRAGMENTS À UNE SEULE CLÉ GARDENT LEUR FORME D'AVANT", () => {
  /*  Un lien déjà ouvert dans un onglet doit continuer de marcher. La
      même précaution qu'à l'arrivée de la virgule le 18 décembre.  */
  assertEquals(fragmentDeLaDemande({ reprendre: ID2 }), `#wm-reprendre=${ID2}`);
  assertEquals(fragmentDeLaDemande({ confier: [ID] }), `#wm-confier=${ID}`);
  assertEquals(fragmentDeLaDemande({ confier: [ID] }), fragmentDeConfier(ID));
  assertEquals(fragmentDeLaDemande({ reprendre: ID2 }), fragmentDeReprendre(ID2));
  //  RIEN DE DEMANDÉ, RIEN D'ÉCRIT : pas un `#` orphelin, qui ferait
  //  sauter la page en haut sans rien demander.
  assertEquals(fragmentDeLaDemande({}), "");
  assertEquals(fragmentDeLaDemande({ reprendre: null, confier: [] }), "");
});

Deno.test("UNE CLÉ ABSENTE NE SE CONFOND PAS AVEC L'AUTRE", () => {
  //  `wm-confier=` et `wm-reprendre=` ne se préfixent pas l'une
  //  l'autre, mais c'est le genre de chose qu'on croit jusqu'à ce
  //  qu'un nom change.
  assertEquals(lireLeReprendre(`#wm-confier=${ID}`), null);
  assertEquals(lireLesConfies(`#wm-reprendre=${ID2}`), []);
});

Deno.test("LE MESSAGE DIT LES DEUX DEMANDES, DANS CET ORDRE", () => {
  const m = messageDeLaDemande({
    reprise: { pensionId: ID2, nom: "Lilia" },
    repris: { especeId: 359, niveau: 5, surnom: "Lilia" },
    depots: [{ id: ID, especeId: 25, niveau: 12, surnom: null }],
  }, () => "Pikachu");

  //  LA REPRISE D'ABORD : c'est l'ordre où la relève les traite, et le
  //  seul qui se lise — « je reprends puis je dépose ».
  assertEquals(m.indexOf("reprendre Lilia") < m.indexOf("déposer Pikachu"), true, m);
  //  LES DEUX MARQUEURS SONT LÀ, celui que le serveur lit et celui qui
  //  décore.
  assertStringIncludes(m, "[[WM-ACTION:reprendre]]");
  assertStringIncludes(m, `[[WM-REPRISE:${ID2}@359:5::Lilia]]`);
  assertStringIncludes(m, `[[WM-PENSION:${ID}@25:12::]]`);
  //  ET LE MARQUEUR DE LA REPRISE NE PORTE TOUJOURS PAS D'IDENTIFIANT :
  //  `actionDe` le refuserait, et le message ne serait pas traité.
  assertEquals(m.includes("reprendre:"), false, m);
});

Deno.test("UNE SEULE DEMANDE DONNE LE MÊME MESSAGE QU'AVANT", () => {
  const depots = [{ id: ID, especeId: 25, niveau: 12, surnom: null }];
  assertEquals(
    messageDeLaDemande({ depots }, () => "Pikachu"),
    messageDesDepots(depots, () => "Pikachu"),
  );
  assertEquals(
    messageDeLaDemande({ reprise: { pensionId: ID2, nom: "Lilia" } }, () => ""),
    messageDeReprendre(ID2, "Lilia"),
  );
  assertEquals(messageDeLaDemande({}, () => ""), "");
});

Deno.test("LE FRAGMENT PORTE LES TROIS GESTES", () => {
  /*  « je veux pouvoir reprendre ou déposer un pokémon dans le même
      sujet, et même faire éclore un oeuf si je veux » — 22 décembre.

      La grammaire du matin était faite pour ça : `lire` cherche sa clé
      parmi les autres, donc la troisième n'a rien demandé de neuf.  */
  const f = fragmentDeLaDemande({ reprendre: ID2, confier: [ID], eclore: ID3 });
  assertEquals(f, `#wm-reprendre=${ID2}&wm-confier=${ID}&wm-eclore=${ID3}`);
  assertEquals(lireLeReprendre(f), ID2);
  assertEquals(lireLesConfies(f), [ID]);
  assertEquals(lireLEclosion(f), ID3);
});

Deno.test("CHAQUE GESTE SEUL GARDE SA FORME", () => {
  assertEquals(fragmentDeLaDemande({ eclore: ID3 }), `#wm-eclore=${ID3}`);
  assertEquals(fragmentDeLaDemande({ eclore: ID3 }), fragmentDEclore(ID3));
  //  ET LES CLÉS NE SE CONFONDENT PAS ENTRE ELLES.
  assertEquals(lireLEclosion(`#wm-reprendre=${ID2}`), null);
  assertEquals(lireLEclosion(`#wm-confier=${ID}`), null);
  assertEquals(lireLeReprendre(`#wm-eclore=${ID3}`), null);
  assertEquals(lireLesConfies(`#wm-eclore=${ID3}`), []);
});

Deno.test("LE MESSAGE DIT LES TROIS, DANS L'ORDRE DE LA RELÈVE", () => {
  const m = messageDeLaDemande({
    reprise: { pensionId: ID2, nom: "Lilia" },
    repris: { especeId: 359, niveau: 5, surnom: "Lilia" },
    depots: [{ id: ID, especeId: 25, niveau: 12, surnom: null }],
    eclore: { oeufId: ID3, nom: "mon œuf de la Plage de Grain de Sel" },
  }, () => "Pikachu");

  /*  REPRISE → DÉPÔT → ÉCLOSION. Chaque geste prépare le suivant : la
      reprise libère une place à la pension, le dépôt en libère une dans
      l'équipe, et l'éclosion vient la prendre. C'est aussi l'ordre où
      `executerSur` les traite.  */
  assertEquals(
    m.indexOf("reprendre Lilia") < m.indexOf("déposer Pikachu") &&
      m.indexOf("déposer Pikachu") < m.indexOf("faire éclore"),
    true,
    m,
  );
  assertStringIncludes(m, "[[WM-ACTION:reprendre]]");
  assertStringIncludes(m, `[[WM-PENSION:${ID}@25:12::]]`);
  assertStringIncludes(m, `[[WM-OEUF:${ID3}]]`);
});

Deno.test("UNE ÉCLOSION SEULE DONNE SON MESSAGE À ELLE", () => {
  const m = messageDeLaDemande({
    eclore: { oeufId: ID3, nom: "mon œuf" },
  }, () => "");
  assertEquals(m, `Je souhaite faire éclore mon œuf.\n\n[[WM-OEUF:${ID3}]]`);
});

Deno.test("LA DEMANDE D'ÉCLOSION SEULE : la phrase, une ligne vide, le marqueur", () => {
  const id = "cccccccc-0000-4000-8000-000000000001";
  assertEquals(
    messageDEclosion(id, "mon œuf sauvage (Forêt Marécageuse)"),
    `Je souhaite faire éclore mon œuf sauvage (Forêt Marécageuse).\n\n[[WM-OEUF:${id}]]`,
  );
  //  ET LA DEMANDE COMPOSÉE L'ÉCRIT À L'IDENTIQUE : une seule phrase.
  assertStringIncludes(
    messageDeLaDemande({ eclore: { oeufId: id, nom: "mon œuf mystère" } }, () => ""),
    messageDEclosion(id, "mon œuf mystère"),
  );
});
