import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { redigerLaFouille } from "./message-de-fouille.ts";
import type { FouilleEnAttente } from "./ports.ts";
import type { Fossile } from "../domaine/fossile.ts";
import { composerLesAdresses } from "./vignette-objet.ts";

const BASE: FouilleEnAttente = {
  messageId: 15756,
  sujetId: 1020,
  mentionne: "Jake Dalziel",
  essais: 0,
  zone: "Steppes Arides",
  issue: "bredouille",
};

//  ── CE QU'ON MESURE, ET POURQUOI ────────────────────────────────────
//
//  « La fouille ne fonctionne pas » — 3 décembre. Elle fonctionnait :
//  elle ne disait rien. Ces contrôles tiennent donc UNE chose avant
//  toutes les autres : les cinq issues produisent un message, bredouille
//  comprise. Une issue qui rendrait du vide ramènerait exactement le
//  défaut qu'on répare.

Deno.test("LES CINQ ISSUES DISENT QUELQUE CHOSE, BREDOUILLE COMPRISE", () => {
  const cas: FouilleEnAttente[] = [
    { ...BASE, issue: "bredouille" },
    { ...BASE, issue: "pokedollars", montant: 60 },
    { ...BASE, issue: "objet", objet: "Potion" },
    { ...BASE, issue: "morceau", objet: "Morceau de Fossile Plaque" },
    { ...BASE, issue: "fossile", objet: "Fossile Plaque", espece: "Carapagos" },
  ];
  for (const f of cas) {
    const m = redigerLaFouille(f);
    assert(m.length > 60, `${f.issue} : message trop court — ${m}`);
    assertStringIncludes(m, "Fouille");
    //  LA ZONE EST NOMMÉE DANS LES CINQ : c'est ce qui rattache la
    //  réponse au geste, dans un sujet qui en contient dix.
    assertStringIncludes(m, "Steppes Arides");
  }
});

Deno.test("LA BREDOUILLE LE DIT, ET NE PROMET RIEN", () => {
  const m = redigerLaFouille({ ...BASE, issue: "bredouille" });
  assertStringIncludes(m, "ne trouves rien");
  //  PAS DE RAPPEL DE CRÉDIT : il n'y a rien à créditer, et la phrase
  //  « le gain est inscrit au registre » sous « tu ne trouves rien »
  //  serait une contradiction.
  assertEquals(m.includes("inscrit au registre"), false);
  //  ET ELLE DIT QUE ÇA SE REJOUE, sinon « rien » se lit comme une
  //  porte fermée.
  assertStringIncludes(m, "refouille");
});

Deno.test("LES POKÉDOLLARS S'ÉCRIVENT COMME DANS LE BILAN", () => {
  assertStringIncludes(
    redigerLaFouille({ ...BASE, issue: "pokedollars", montant: 60 }),
    "60 ₽",
  );
  //  AU-DESSUS DE MILLE, le séparateur est une espace, pas une
  //  virgule : c'est la forme de `bilan.ts`, et deux façons d'écrire
  //  un prix dans le même forum se remarquent.
  const gros = redigerLaFouille({ ...BASE, issue: "pokedollars", montant: 12400 });
  assertStringIncludes(gros, "12 400 ₽");
  assertEquals(gros.includes("12,400"), false);
});

Deno.test("UN OBJET SE NOMME SANS ARTICLE INVENTÉ", () => {
  const m = redigerLaFouille({ ...BASE, issue: "objet", objet: "Potion" });
  //  « Tu trouves : Potion. » plutôt que « une Potion » : le genre d'un
  //  nom français ne se devine pas, et « un Potion » est pire qu'un
  //  deux-points.
  assertStringIncludes(m, "Tu trouves : Potion.");
  assertEquals(/un Potion|une Potion/.test(m), false);
  //  ET LE RAPPEL EST LÀ : ce n'est pas encore dans le sac.
  assertStringIncludes(m, "clôture du sujet");
});

Deno.test("UN MORCEAU DIT LA RÈGLE DES TROIS", () => {
  const m = redigerLaFouille({
    ...BASE,
    issue: "morceau",
    objet: "Morceau de Fossile Plaque",
  });
  assertStringIncludes(m, "Morceau de Fossile Plaque");
  //  TROIS MORCEAUX FONT UN FOSSILE : ça ne se devine pas en regardant
  //  l'objet, et c'est la seule occasion de le dire.
  assertStringIncludes(m, "Trois morceaux");
});

Deno.test("UN FOSSILE ENTIER NOMME SON ESPÈCE, ET SE TAIT SANS ELLE", () => {
  const avec = redigerLaFouille({
    ...BASE,
    issue: "fossile",
    objet: "Fossile Plaque",
    espece: "Carapagos",
  });
  assertStringIncludes(avec, "Carapagos");
  //  SANS ESPÈCE CONNUE, PAS DE PHRASE INVENTÉE — et surtout pas
  //  « peut en tirer un null ».
  const sans = redigerLaFouille({ ...BASE, issue: "fossile", objet: "Fossile Plaque" });
  assertStringIncludes(sans, "Fossile Plaque");
  assertEquals(sans.includes("laboratoire"), false);
  assertEquals(/null|undefined/.test(sans), false);
});

Deno.test("CE QUI VIENT DE LA BASE EST ÉCHAPPÉ", () => {
  //  Le nom d'une zone et celui d'un objet traversent la base ; un
  //  chevron qui passerait casserait la mise en page du sujet.
  const m = redigerLaFouille({
    ...BASE,
    zone: 'Zone <b>"test"</b>',
    issue: "objet",
    objet: "Objet & <script>",
  });
  assertEquals(m.includes("<b>"), false);
  assertEquals(m.includes("<script>"), false);
  assertStringIncludes(m, "&lt;b&gt;");
  assertStringIncludes(m, "Objet &amp; &lt;script&gt;");
});

Deno.test("LE MESSAGE EST DANS LE CADRE DU MAÎTRE DU JEU", () => {
  //  La même enveloppe que la carte de rencontre : deux encadrés
  //  différents pour deux réponses du même Maître du Jeu se
  //  remarqueraient.
  const m = redigerLaFouille({ ...BASE, issue: "pokedollars", montant: 60 });
  assertStringIncludes(m, '<div class="wm-combat wm-combat--fouille">');
  assertStringIncludes(m, "</div>");
});

// ── LA VIGNETTE DE CE QU'ON TROUVE AU SOL ───────────────────────────
//
//  « Affiche les sprites de ce qu'on trouve au sol » — 11 décembre.
//
//  CE QUI SE MESURE PASSE PAR LE VRAI COMPOSEUR, pas par une carte
//  posée à la main. Ce qui compte n'est pas que la fonction sache
//  écrire une balise `img` — c'est que les cinq issues montrent la
//  bonne image, et il y a DEUX SOURCES : les objets du catalogue chez
//  PokéAPI, les fossiles dans le dépôt. Une carte feinte mesurerait la
//  moitié du problème, et c'est exactement ce que la première version
//  de ces contrôles faisait.
//
//  L'AUTRE DÉCISION TENUE ICI : aucune balise quand on ne sait pas où
//  vit l'image. Poser l'adresse et compter sur `onerror` coûterait une
//  requête ratée par message, chez chaque lecteur du sujet.

const BASE_POKEAPI = "https://raw.githubusercontent.com/PokeAPI/sprites/abc123/sprites/items";
const DEPOT = "https://by-teenspirit.github.io/wild-mystery/";

const CARTE = {
  base: BASE_POKEAPI,
  slugs: ["poke-ball", "potion"],
  parIdentifiant: new Map([[990001, "poke-ball"], [990020, "potion"]]),
};

//  LE VRAI FOSSILE PLAQUE DE `data/fossiles.json`, numéros compris.
//  Un numéro inventé rendrait ces contrôles verts sur un fossile qui
//  n'existe pas — et c'est exactement la faute que le harnais du
//  combat a attrapée, montée avec 991008 au lieu de 991008.
const FOSSILES: Fossile[] = [{
  clef: "plaque",
  objet: "Fossile Plaque",
  id: 991008,
  morceauId: 991108,
  especeId: 348,
  espece: "Carapagos",
}];

const ADRESSE = composerLesAdresses(CARTE, FOSSILES, DEPOT);

Deno.test("UN OBJET DU CATALOGUE PORTE SON SPRITE POKÉAPI", () => {
  const m = redigerLaFouille(
    { ...BASE, issue: "objet", objet: "Potion", objetId: 990020 },
    ADRESSE,
  );
  assertStringIncludes(m, `${BASE_POKEAPI}/potion.png`);
  assertStringIncludes(m, 'class="wm-combat__vignette"');
  //  LE NOM RESTE ÉCRIT : l'image illustre, elle ne remplace pas.
  assertStringIncludes(m, "Tu trouves : Potion.");
});

Deno.test("UN FOSSILE ENTIER PORTE LE DESSIN DU DÉPÔT, PAS POKÉAPI", () => {
  //  C'est le défaut que ce composeur répare : les quinze fossiles
  //  n'ont aucune image chez PokéAPI au commit épinglé, et les quatre
  //  de Galar n'en ont pas du tout. Les leurs sont dans `img/fossiles/`.
  const m = redigerLaFouille(
    {
      ...BASE,
      issue: "fossile",
      objet: "Fossile Plaque",
      objetId: 991008,
      espece: "Kabuto",
    },
    ADRESSE,
  );
  assertStringIncludes(m, `${DEPOT}img/fossiles/plaque/entier.png`);
  assertEquals(m.includes(BASE_POKEAPI), false, "un fossile est allé chez PokéAPI");
});

Deno.test("UN MORCEAU PORTE LE PREMIER DES TROIS, CENTRÉ", () => {
  //  LA BASE NE COMPTE QUE DES QUANTITÉS — « deux morceaux de
  //  Nautile », pas « le 1 et le 3 ». La planche de t99 montre déjà
  //  « les n premiers » ; un morceau trouvé, c'est n = 1.
  //
  //  `centre-1.png` ET PAS `1.png` : le second est découpé à sa place
  //  dans le fossile entier, et montré seul il pendrait dans un coin.
  const m = redigerLaFouille(
    { ...BASE, issue: "morceau", objet: "Morceau de Fossile Plaque", objetId: 991108 },
    ADRESSE,
  );
  assertStringIncludes(m, `${DEPOT}img/fossiles/plaque/centre-1.png`);
  assertEquals(m.includes("/1.png"), false, "le morceau à sa place, pas centré");
});

Deno.test("L'IMAGE EST DÉCORATIVE, ET DIMENSIONNÉE DANS LA BALISE", () => {
  const m = redigerLaFouille(
    { ...BASE, issue: "objet", objet: "Potion", objetId: 990020 },
    ADRESSE,
  );
  //  `alt=""` parce que le nom est déjà lu juste à côté ; le répéter
  //  le ferait dire deux fois par un lecteur d'écran.
  assertStringIncludes(m, 'alt=""');
  //  LES DIMENSIONS SONT DANS LA BALISE : ModernBB pose `height: auto`
  //  sur les images d'un message, et sans largeur ni hauteur la ligne
  //  saute quand l'image arrive.
  assertStringIncludes(m, 'width="64"');
  assertStringIncludes(m, 'height="64"');
  assertStringIncludes(m, 'loading="lazy"');
});

Deno.test("SANS COMPOSEUR, SANS IDENTIFIANT OU SANS IMAGE : AUCUNE BALISE", () => {
  const cas: { quoi: string; m: string }[] = [
    {
      quoi: "pas de composeur — les deux fichiers ont échoué",
      m: redigerLaFouille({ ...BASE, issue: "objet", objet: "Potion", objetId: 990020 }),
    },
    {
      quoi: "pas d'identifiant — une base d'avant la 0095",
      m: redigerLaFouille({ ...BASE, issue: "objet", objet: "Potion" }, ADRESSE),
    },
    {
      quoi: "un objet qu'aucune des deux sources ne connaît",
      m: redigerLaFouille(
        { ...BASE, issue: "objet", objet: "Pomme Sucrée", objetId: 990777 },
        ADRESSE,
      ),
    },
  ];
  for (const c of cas) {
    assertEquals(c.m.includes("<img"), false, `${c.quoi} : une balise est passée`);
    //  ET LE MESSAGE RESTE ENTIER : l'image manquante ne doit pas
    //  emporter la trouvaille avec elle.
    assertStringIncludes(c.m, "Tu trouves :");
  }
});

Deno.test("LA BREDOUILLE ET LES POKÉDOLLARS N'ONT PAS DE VIGNETTE", () => {
  //  Un identifiant posé sur une bredouille n'a pas de sens, mais la
  //  base pourrait en rendre un ; le message ne doit pas afficher le
  //  sprite d'un objet qu'on n'a pas trouvé.
  const bredouille = redigerLaFouille(
    { ...BASE, issue: "bredouille", objetId: 990020 },
    ADRESSE,
  );
  assertEquals(bredouille.includes("<img"), false);
  const sous = redigerLaFouille(
    { ...BASE, issue: "pokedollars", montant: 60, objetId: 990020 },
    ADRESSE,
  );
  assertEquals(sous.includes("<img"), false);
});
