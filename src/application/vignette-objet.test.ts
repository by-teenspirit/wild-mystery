// ════════════════════════════════════════════════════════════════════
//  src/application/vignette-objet.test.ts
//
//  **On ne demande que ce qui existe.** Les images d'objets vivent
//  chez PokeAPI, à un commit épinglé, et toutes n'y sont pas :
//  `sweet-apple` manque au commit en cours. Une adresse écrite au
//  hasard coûterait une requête ratée par vignette absente, chez
//  chaque visiteur, à chaque page.
//
//  **Et une carte à moitié lue ne sert pas.** Elle ferait des adresses
//  à moitié justes — une image cassée est pire que pas d'image.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  adresseDeLaVignette,
  adresseDesPokedollars,
  adresseParIdentifiant,
  composerLesAdresses,
  lireLaCarteDesVignettes,
} from "./vignette-objet.ts";
import type { Fossile } from "../domaine/fossile.ts";

const BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/abc123/sprites/items";
const CARTE = {
  base: BASE,
  slugs: ["poke-ball", "potion"],
  parIdentifiant: new Map([[990001, "poke-ball"], [990010, "potion"]]),
};

Deno.test("L'ADRESSE SE COMPOSE DU DOSSIER ET DU SLUG", () => {
  assertEquals(adresseDeLaVignette(CARTE, "potion"), `${BASE}/potion.png`);
});

Deno.test("UN OBJET SANS IMAGE N'A PAS D'ADRESSE", () => {
  //  `sweet-apple` est le cas réel : il est au catalogue et pas au
  //  commit épinglé. C'est exactement ce que la carte sert à savoir.
  assertEquals(adresseDeLaVignette(CARTE, "sweet-apple"), null);
});

Deno.test("   ni un slug absent, ni une carte absente", () => {
  //  Le slug manque quand la base n'a pas la 0100 ; la carte manque
  //  quand le fichier n'a pas pu être chargé. Les deux donnent le
  //  même écran : pas d'image, et le nom tout seul.
  assertEquals(adresseDeLaVignette(CARTE, undefined), null);
  assertEquals(adresseDeLaVignette(CARTE, "   "), null);
  assertEquals(adresseDeLaVignette(null, "potion"), null);
});

Deno.test("LA CARTE SE RELIT, ET SA BARRE FINALE NE SE DOUBLE PAS", () => {
  const lue = lireLaCarteDesVignettes({ base: `${BASE}/`, slugs: ["potion"] });
  assertEquals(lue?.base, BASE);
  assertEquals(adresseDeLaVignette(lue, "potion"), `${BASE}/potion.png`);
});

Deno.test("   et une carte abîmée ne se lit pas à moitié", () => {
  assertEquals(lireLaCarteDesVignettes(null), null);
  assertEquals(lireLaCarteDesVignettes("une chaîne"), null);
  assertEquals(lireLaCarteDesVignettes({ slugs: ["potion"] }), null);
  assertEquals(lireLaCarteDesVignettes({ base: BASE }), null);
  assertEquals(lireLaCarteDesVignettes({ base: "", slugs: ["potion"] }), null);
  //  UNE LISTE VIDE N'EST PAS UNE CARTE : elle dirait « aucun objet
  //  n'a d'image », ce qui est faux, et on ne pourrait pas la
  //  distinguer d'un fichier tronqué.
  assertEquals(lireLaCarteDesVignettes({ base: BASE, slugs: [] }), null);
});

Deno.test("   les entrées qui ne sont pas des textes sont écartées", () => {
  const lue = lireLaCarteDesVignettes({ base: BASE, slugs: ["potion", 7, null, ""] });
  assertEquals(lue?.slugs, ["potion"]);
});

Deno.test("LA RELÈVE DEMANDE PAR IDENTIFIANT, ET ELLE A SA PORTE", () => {
  //  Le registre compte par identifiant d'objet, et le bilan posté
  //  est composé à partir de lui. Lui faire traduire id → slug
  //  voudrait dire une lecture de plus en base, par objet, à chaque
  //  bilan — pour une donnée qui ne change jamais.
  assertEquals(adresseParIdentifiant(CARTE, 990010), `${BASE}/potion.png`);
  //  UN IDENTIFIANT ABSENT DE LA TABLE SE LIT « PAS DE VIGNETTE » :
  //  seuls ceux qui ont une image y entrent.
  assertEquals(adresseParIdentifiant(CARTE, 991002), null);
  assertEquals(adresseParIdentifiant(CARTE, null), null);
  assertEquals(adresseParIdentifiant(null, 990010), null);
});

Deno.test("   et la table se relit du fichier, clés en texte comprises", () => {
  //  JSON n'a pas de clé numérique : la table arrive avec des clés en
  //  texte, et c'est la lecture qui les convertit.
  const lue = lireLaCarteDesVignettes({
    base: BASE,
    slugs: ["potion"],
    parIdentifiant: { "990010": "potion", "pas-un-nombre": "x", "990011": 7 },
  });
  assertEquals(adresseParIdentifiant(lue, 990010), `${BASE}/potion.png`);
  assertEquals(lue?.parIdentifiant.size, 1);
});

Deno.test("   une carte sans table reste une carte", () => {
  //  Le navigateur n'en a pas besoin : il reçoit les slugs dans
  //  `mon_sujet`.
  const lue = lireLaCarteDesVignettes({ base: BASE, slugs: ["potion"] });
  assertEquals(lue === null, false);
  assertEquals(lue?.parIdentifiant.size, 0);
});

// ── LES DEUX SOURCES, RÉUNIES ───────────────────────────────────────
//
//  `composerLesAdresses` existe parce que « affiche les sprites de ce
//  qu'on trouve au sol » (11 décembre) a été livré faux pour deux des
//  cinq issues : le fossile entier et son morceau n'affichaient rien.
//  `parIdentifiant` ne couvre que la plage 990001+ du catalogue, et
//  les images de fossile ne sont pas chez PokéAPI du tout.
//
//  CHAQUE SOURCE PEUT MANQUER SEULE, et un manque ne coûte que les
//  images qu'elle portait. C'est ce qui se mesure le plus ici : on ne
//  perd pas les objets parce que les fossiles n'ont pas répondu.

const DEPOT = "https://by-teenspirit.github.io/wild-mystery/";

const DEUX_FOSSILES: Fossile[] = [
  {
    clef: "plaque",
    objet: "Fossile Plaque",
    id: 991008,
    morceauId: 991108,
    especeId: 348,
    espece: "Carapagos",
  },
  {
    clef: "nautile",
    objet: "Nautile",
    id: 991003,
    morceauId: 991103,
    especeId: 138,
    espece: "Amonita",
  },
];

Deno.test("UN OBJET DU CATALOGUE VA CHEZ POKÉAPI", () => {
  const adresse = composerLesAdresses(CARTE, DEUX_FOSSILES, DEPOT);
  assertEquals(adresse(990010), `${BASE}/potion.png`);
});

Deno.test("UN FOSSILE ENTIER VA DANS LE DÉPÔT", () => {
  const adresse = composerLesAdresses(CARTE, DEUX_FOSSILES, DEPOT);
  assertEquals(adresse(991008), `${DEPOT}img/fossiles/plaque/entier.png`);
  assertEquals(adresse(991003), `${DEPOT}img/fossiles/nautile/entier.png`);
});

Deno.test("UN MORCEAU VA SUR LE PREMIER DES TROIS, CENTRÉ", () => {
  const adresse = composerLesAdresses(CARTE, DEUX_FOSSILES, DEPOT);
  //  `centre-1.png`, pas `1.png` : le second est découpé à sa place
  //  dans le fossile entier et pendrait dans un coin, montré seul.
  assertEquals(adresse(991108), `${DEPOT}img/fossiles/plaque/centre-1.png`);
  assertEquals(adresse(991103), `${DEPOT}img/fossiles/nautile/centre-1.png`);
});

Deno.test("UNE RACINE SANS BARRE FINALE EN REÇOIT UNE", () => {
  //  `WM_RACINE_DONNEES` en porte une, mais rien ne l'impose, et une
  //  adresse en « …wild-mysteryimg/fossiles/… » ne se remarquerait
  //  qu'en production.
  const adresse = composerLesAdresses(
    CARTE,
    DEUX_FOSSILES,
    "https://by-teenspirit.github.io/wild-mystery",
  );
  assertEquals(adresse(991008), `${DEPOT}img/fossiles/plaque/entier.png`);
});

Deno.test("CHAQUE SOURCE PEUT MANQUER SEULE SANS EMPORTER L'AUTRE", () => {
  //  SANS FOSSILES : les objets restent.
  const sansFossiles = composerLesAdresses(CARTE, null, DEPOT);
  assertEquals(sansFossiles(990010), `${BASE}/potion.png`);
  assertEquals(sansFossiles(991008), null);

  //  SANS CATALOGUE : les fossiles restent.
  const sansCatalogue = composerLesAdresses(null, DEUX_FOSSILES, DEPOT);
  assertEquals(sansCatalogue(991008), `${DEPOT}img/fossiles/plaque/entier.png`);
  assertEquals(sansCatalogue(990010), null);

  //  SANS RACINE : les fossiles tombent, pas le catalogue — leurs
  //  images vivent dans le dépôt, et sans racine on ne sait pas où.
  for (const racine of [null, ""]) {
    const sansRacine = composerLesAdresses(CARTE, DEUX_FOSSILES, racine);
    assertEquals(sansRacine(990010), `${BASE}/potion.png`);
    assertEquals(sansRacine(991008), null);
  }
});

Deno.test("CE QUE PERSONNE NE CONNAÎT REND NULL, Y COMPRIS RIEN DU TOUT", () => {
  const adresse = composerLesAdresses(CARTE, DEUX_FOSSILES, DEPOT);
  assertEquals(adresse(990777), null, "un objet absent des deux sources");
  assertEquals(adresse(991999), null, "un fossile absent de la table");
  assertEquals(adresse(null), null);
  assertEquals(adresse(undefined), null);
  //  ET LE COMPOSEUR VIDE EXISTE : sans aucune source il rend null
  //  pour tout, plutôt que de lever au premier appel.
  const rien = composerLesAdresses(null, null, null);
  assertEquals(rien(990010), null);
  assertEquals(rien(991008), null);
});

Deno.test("LA PIÈCE DES POKÉDOLLARS VIT DANS LE DÉPÔT, PAS CHEZ POKÉAPI", () => {
  //  ── « CE SERAIT BIEN D'AVOIR UNE IMAGE MÊME SI C'EST DES
  //  POKÉDOLLARS » (17 décembre) ───────────────────────────────────
  //
  //  Elle ne passe par aucune des deux sources : des pokédollars ne
  //  sont pas un objet du catalogue et n'ont pas d'identifiant. C'est
  //  un dessin à moi, à une adresse fixe, d'où cette fonction à part.
  assertEquals(
    adresseDesPokedollars("https://exemple.test/wild-mystery/"),
    "https://exemple.test/wild-mystery/img/fouille/pokedollars.svg",
  );
  //  LA BARRE FINALE EST POSÉE SI ELLE MANQUE. `WM_RACINE_DONNEES` est
  //  écrite à la main dans les secrets, et s'écrit des deux façons ;
  //  sans ça une racine sur deux donnerait « …wild-mysteryimg/ ».
  assertEquals(
    adresseDesPokedollars("https://exemple.test/wild-mystery"),
    "https://exemple.test/wild-mystery/img/fouille/pokedollars.svg",
  );
  //  SANS RACINE, PAS D'ADRESSE — et non une adresse relative, qui
  //  serait résolue contre le forum et n'y trouverait rien.
  assertEquals(adresseDesPokedollars(null), null);
  assertEquals(adresseDesPokedollars(""), null);
});
