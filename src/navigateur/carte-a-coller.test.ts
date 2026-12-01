// ════════════════════════════════════════════════════════════════════
//  Le code de la carte dresseur, celui que le gabarit et le bouton de
//  `/f45` écrivent tous les deux.
//
//  CE QUI SE TESTE ICI : que le code soit JUSTE. Qu'il soit le même que
//  le gabarit est mesuré par `deno task carte-a-coller --verifier`, et
//  qu'il se remplisse vraiment sur une page par `outils/tcard.mjs`.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import {
  A_REMPLIR,
  type ArenePourLaCarte,
  arenesPourLaCarte,
  codeDeLaCarte,
  degraisser,
  numeroDeDresseur,
  titreDuSujet,
} from "./carte-a-coller.ts";

const ONZE: ArenePourLaCarte[] = [
  { nom: "Arène Feu", type: "feu", genre: "arene" },
  { nom: "Arène Plante", type: "plante", genre: "arene" },
  { nom: "Arène Eau", type: "eau", genre: "arene" },
  { nom: "Arène Acier", type: "acier", genre: "arene" },
  { nom: "Arène Roche", type: "roche", genre: "arene" },
  { nom: "Arène Vol", type: "vol", genre: "arene" },
  { nom: "Arène Ténèbres", type: "tenebres", genre: "arene" },
  { nom: "Colosseum de Rhode", type: "fee", genre: "colosseum" },
  { nom: "Colosseum de Phenacit", type: "spectre", genre: "colosseum" },
  { nom: "Colosseum de Targare", type: "electrik", genre: "colosseum" },
  { nom: "Colosseum de Titanite", type: "dragon", genre: "colosseum" },
];

Deno.test("LE MARQUEUR EST LÀ, et c'est lui qui fait tout le reste", () => {
  //  Sans `data-wm-tcard`, `module-tcard` ne voit pas la carte et elle
  //  reste sur ses valeurs d'attente pour toujours.
  const code = codeDeLaCarte(A_REMPLIR, ONZE);
  assert(code.includes('<div class="wm-tcard" data-wm-tcard>'), code.slice(0, 120));
  //  ET LES CINQ COQUILLES QUE LE SCRIPT REMPLIT.
  for (
    const m of [
      "data-wm-tcard-palier",
      "data-wm-tcard-argent",
      "data-wm-tcard-compte",
      "data-wm-tcard-equipe",
      "data-wm-tcard-badges",
      "data-wm-tcard-dex",
      "data-wm-tcard-dex-grille",
    ]
  ) {
    assert(code.includes(m), `${m} manque`);
  }
});

Deno.test("SIX PLACES LIBRES, ONZE BADGES ÉTEINTS", () => {
  //  « Une carte sans JavaScript montre une équipe vide, ce qui est
  //  vrai, plutôt qu'un bloc absent » — 28 octobre.
  const code = codeDeLaCarte(A_REMPLIR, ONZE);
  assertEquals(code.split("wm-tcard__pkmn--libre").length - 1, 6);
  assertEquals(code.split("data-wm-badge=").length - 1, 11);
  assertEquals(code.split("wm-tcard__badge--agagner").length - 1, 11);
  //  LE COMPTEUR DIT LE TOTAL RÉEL, et pas un onze écrit en dur : le
  //  jour où une arène s'ajoute, il suit.
  assert(code.includes("0 / 11"), "le compteur de badges ne dit pas 0 / 11");
});

Deno.test("LES BADGES SONT RANGÉS PAR GENRE, pas par le début de leur nom", () => {
  //  `genre` vient de `data/arenes.json`. Deviner sur « Colosseum … »
  //  casserait le jour où quelqu'un renomme une arène.
  const code = codeDeLaCarte(A_REMPLIR, ONZE);
  const arenes = code.indexOf(">Arènes<");
  const colos = code.indexOf(">Colosseums<");
  assert(arenes > 0 && colos > arenes, JSON.stringify({ arenes, colos }));
  //  SEPT D'UN CÔTÉ, QUATRE DE L'AUTRE.
  const premiere = code.slice(arenes, colos);
  assertEquals(premiere.split("data-wm-badge=").length - 1, 7);
  assertEquals(code.slice(colos).split("data-wm-badge=").length - 1, 4);
  //  ET UN SEUL `data-wm-tcard-badges`, sur la liste des arènes : deux
  //  feraient repeindre deux fois à `poserLesBadges`.
  assertEquals(code.split("data-wm-tcard-badges").length - 1, 1);
  assert(premiere.includes("data-wm-tcard-badges"), "le marqueur n'est pas sur les arènes");
});

Deno.test("UNE FAMILLE VIDE N'A PAS DE TITRE", () => {
  //  Un titre « Colosseums » sans badge dessous dirait qu'il y en a et
  //  qu'ils ne s'affichent pas.
  const code = codeDeLaCarte(A_REMPLIR, ONZE.filter((a) => a.genre === "arene"));
  assert(!code.includes(">Colosseums<"), "un titre de famille vide est resté");
  assert(code.includes("0 / 7"), "le compteur ne suit pas le nombre réel");
});

Deno.test("LE NUMÉRO DE DRESSEUR EST SUR QUATRE CHIFFRES", () => {
  //  Maquette `301:88`. Un « nº 4 » à côté d'un « nº 1024 » ne
  //  s'aligne pas.
  assertEquals(numeroDeDresseur(4), "0004");
  assertEquals(numeroDeDresseur(1024), "1024");
  assertEquals(numeroDeDresseur(null), "0000");
  //  AU-DELÀ DE QUATRE CHIFFRES, on l'écrit en entier plutôt que de
  //  le couper : un numéro tronqué ne désigne plus personne.
  assertEquals(numeroDeDresseur(12345), "12345");
  //  ET CE QUI N'EST PAS UN NUMÉRO RETOMBE SUR LES ZÉROS DU GABARIT.
  for (const faux of [0, -3, 1.5, NaN]) {
    assertEquals(numeroDeDresseur(faux), "0000", String(faux));
  }
});

Deno.test("L'IDENTITÉ DU JOUEUR REMPLACE CELLE DU GABARIT", () => {
  const code = codeDeLaCarte(
    { pseudo: "Jake Dalziel", numero: 4, avatar: "https://exemple.test/jake.jpg" },
    ONZE,
  );
  assert(code.includes(">Jake Dalziel<"), "le pseudo n'est pas écrit");
  assert(code.includes("Dresseur nº 0004"), "le numéro n'est pas écrit");
  assert(code.includes('src="https://exemple.test/jake.jpg"'), "l'avatar n'est pas écrit");
  //  ET PLUS AUCUNE VALEUR D'ATTENTE : une carte qui dirait encore
  //  « TON PERSONNAGE » serait partie telle quelle dans un message.
  assert(!code.includes("TON PERSONNAGE"), "une valeur d'attente est restée");
  assert(!code.includes("ADRESSE DE TON AVATAR"), "une valeur d'attente est restée");
});

Deno.test("SANS AVATAR, LE CADRE RESTE VIDE — pas d'adresse inventée", () => {
  const code = codeDeLaCarte({ pseudo: "Erin", numero: 5, avatar: "" }, ONZE);
  assert(code.includes('src=""'), "l'image devrait avoir une adresse vide");
  assert(!code.includes("ADRESSE DE TON AVATAR"), "la valeur d'attente est revenue");
});

Deno.test("UN PSEUDO N'OUVRE PAS DE BALISE", () => {
  //  Un pseudo de forum peut porter n'importe quoi, et ce code part
  //  dans un message où le HTML est actif. `<` non échappé y
  //  ouvrirait une balise, et `"` casserait l'attribut `src`.
  const code = codeDeLaCarte(
    { pseudo: '<b>Jake</b> & "co"', numero: 4, avatar: 'x" onerror="alert(1)' },
    ONZE,
  );
  assert(!code.includes("<b>Jake</b>"), "le pseudo a ouvert une balise");
  assert(code.includes("&lt;b&gt;Jake&lt;/b&gt; &amp; &quot;co&quot;"), code);
  assert(!code.includes('onerror="'), "l'avatar est sorti de son attribut");
});

Deno.test("LE CODE N'A QUE DES BALISES QUE LES JOUEURS PEUVENT ÉCRIRE", () => {
  //  La liste blanche du HTML protégé de Forumactif (doc 03 §9.6). Ce
  //  code est collé — ou envoyé — par des JOUEURS, pas par un admin :
  //  un `<button>` ou un `<details>` y serait filtré, et le bloc
  //  disparaîtrait sans que personne sache pourquoi.
  const code = codeDeLaCarte(A_REMPLIR, ONZE);
  const permises = new Set([
    "div",
    "span",
    "p",
    "h4",
    "ul",
    "li",
    "img",
    "section",
    "b",
  ]);
  const vues = new Set(
    [...code.matchAll(/<([a-z][a-z0-9]*)\b/g)].map((m) => m[1]),
  );
  const interdites = [...vues].filter((t) => !permises.has(t));
  assertEquals(interdites, [], `balises hors de la liste : ${interdites.join(", ")}`);
});

Deno.test("LE VRAI data/arenes.json DONNE LES ONZE BADGES", async () => {
  //  LE FICHIER, PAS UN FAUX. Les dix tests du dessus prouvent la
  //  règle ; celui-ci prouve qu'elle s'applique aux vraies données —
  //  c'est exactement ce qui manquait au contrôle des sprites, qui
  //  comparait l'adresse écrite par le module à l'adresse écrite par
  //  le module.
  const brut = JSON.parse(
    await Deno.readTextFile(new URL("../../data/arenes.json", import.meta.url)),
  );
  const lues = arenesPourLaCarte(brut);
  assertEquals(lues.length, 11);
  assertEquals(lues.filter((a) => a.genre === "colosseum").length, 4);
  const code = codeDeLaCarte(A_REMPLIR, lues);
  assertEquals(code.split("data-wm-badge=").length - 1, 11);
  //  AUCUN TYPE EN DOUBLE : `data-wm-badge` est la clé par laquelle
  //  `poserLesBadges` retrouve chaque vignette, et deux badges du même
  //  type en allumeraient un pour l'autre.
  const types = [...code.matchAll(/data-wm-badge="([^"]+)"/g)].map((m) => m[1]);
  assertEquals(new Set(types).size, types.length, JSON.stringify(types));
});

Deno.test("UNE ARÈNE MAL FORMÉE EST ÉCARTÉE, pas devinée", () => {
  const lues = arenesPourLaCarte({
    arenes: [
      { nom: "Arène Feu", type: "feu", genre: "arene" },
      { nom: "", type: "eau", genre: "arene" },
      { nom: "Arène Sans Type", genre: "arene" },
      { nom: "Arène Sans Genre", type: "glace" },
      "pas un objet",
      null,
    ],
  });
  assertEquals(lues.map((a) => a.nom), ["Arène Feu", "Arène Sans Genre"]);
  //  SANS `genre`, C'EST UNE ARÈNE : c'est le cas le plus courant, et
  //  un badge rangé du mauvais côté se voit tout de suite — là où un
  //  badge écarté ne se voit pas du tout.
  assertEquals(lues[1].genre, "arene");
});

Deno.test("UN FICHIER ILLISIBLE NE DONNE PAS UNE DEMI-CARTE", () => {
  //  Le bouton refuse d'écrire sur une liste vide : une carte sans ses
  //  badges se collerait et resterait sans badges pour toujours — le
  //  script les allume, il ne les crée pas.
  for (const faux of [null, undefined, "", 42, {}, { arenes: "pas une liste" }]) {
    assertEquals(arenesPourLaCarte(faux), [], JSON.stringify(faux));
  }
});

Deno.test("LE TITRE DU SUJET PORTE SES MOTS", () => {
  //  « Il faudrait aussi pré-remplir le titre : Trainer Card de Jake
  //  Dalziel » — 1er décembre. Le module posait le pseudo tout seul.
  assertEquals(titreDuSujet("Jake Dalziel"), "Trainer Card de Jake Dalziel");
  assertEquals(titreDuSujet("  Erin Kavanagh  "), "Trainer Card de Erin Kavanagh");
  //  SANS PSEUDO, PAS DE « de » ORPHELIN : « Trainer Card de » se
  //  lirait comme un titre coupé.
  for (const rien of ["", "   "]) {
    assertEquals(titreDuSujet(rien), "Trainer Card", JSON.stringify(rien));
  }
});

Deno.test("DÉGRAISSÉ, LE CODE EST EXACTEMENT LE GABARIT `.min`", async () => {
  //  « Le code doit être en .min sinon ça donne trop d'espaces » —
  //  1er décembre, mesuré sur `/t1021` : 121 rafales d'espaces.
  //
  //  CE TEST MESURE L'ACCORD DE DEUX DÉGRAISSEURS, et c'est son
  //  intérêt. Le gabarit `.min` est produit par
  //  `outils/minifier-le-code.py` ; le bouton, lui, dégraisse en
  //  TypeScript dans le navigateur. Deux mises en œuvre de la même
  //  règle finissent par diverger — et le jour où elles divergent, la
  //  carte collée à la main et la carte écrite par le bouton ne sont
  //  plus le même objet.
  const brut = await Deno.readTextFile(
    new URL("../../templates/carte-dresseur.a-coller.min.html", import.meta.url),
  );
  const arenes = arenesPourLaCarte(
    JSON.parse(await Deno.readTextFile(new URL("../../data/arenes.json", import.meta.url))),
  );
  assertEquals(degraisser(codeDeLaCarte(A_REMPLIR, arenes)), brut.trim());
});

Deno.test("LE DÉGRAISSAGE GARDE UNE ESPACE ENTRE DEUX ÉLÉMENTS EN LIGNE", () => {
  //  Le mot de l'outil Python, et la raison est la même : « entre deux
  //  éléments EN LIGNE, l'espace qui les sépare est du rendu ». Tout
  //  réduire à rien recollait « TON PERSONNAGE » et « Dresseur nº
  //  0000 » en un seul mot.
  assertEquals(
    degraisser("<span>a</span>\n   <span>b</span>"),
    "<span>a</span> <span>b</span>",
  );
  //  LES COMMENTAIRES PARTENT, AVEC LES BALISES D'EXEMPLE QU'ILS
  //  PORTENT : les retirer après aurait fait sortir ces exemples.
  assertEquals(degraisser("<p>a</p><!-- <b>pas ça</b> --><p>b</p>"), "<p>a</p><p>b</p>");
  //  ET LE TEXTE N'EST PAS TOUCHÉ DANS SON MOT.
  assertEquals(degraisser("<p>deux  mots</p>"), "<p>deux mots</p>");
});
