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
  adresseParIdentifiant,
  lireLaCarteDesVignettes,
} from "./vignette-objet.ts";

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

Deno.test("LE FICHIER DU DÉPÔT SE LIT", async () => {
  //  CELUI-LÀ, ET PAS UN FAUX : c'est le fichier que la relève et la
  //  page iront chercher, et il est DÉRIVÉ par un outil. Un dérivé
  //  qui change de forme sans que personne le lise est précisément
  //  ce qu'un essai doit attraper.
  const brut = JSON.parse(await Deno.readTextFile("data/vignettes-objets.json"));
  const carte = lireLaCarteDesVignettes(brut);
  assertEquals(carte === null, false);
  assertEquals(adresseDeLaVignette(carte, "poke-ball")?.endsWith("/poke-ball.png"), true);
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

Deno.test("ET LE FICHIER DU DÉPÔT PORTE LA TABLE", async () => {
  const brut = JSON.parse(await Deno.readTextFile("data/vignettes-objets.json"));
  const carte = lireLaCarteDesVignettes(brut);
  //  LA POKÉ BALL EST LE CAS DE RÉFÉRENCE : 990001 depuis le premier
  //  jour, et son image existe.
  assertEquals(
    adresseParIdentifiant(carte, 990001)?.endsWith("/poke-ball.png"),
    true,
  );
});
