// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/vignettes.test.ts
//
//  Ce que ces tests protègent.
//
//  **Qu'un fichier d'images illisible ne coûte que les images.** C'est
//  l'inverse du butin, qui refuse : une table de butin cassée veut dire
//  qu'on ne sait plus ce qu'une fouille rend, et il faut s'arrêter. Une
//  carte de vignettes absente ne veut dire que « pas d'image » — et un
//  passage de relève qui ne clôturerait aucun sujet parce qu'un fichier
//  de décoration n'a pas répondu paierait la décoration au prix du jeu.
//
//  **Que le fichier ne soit lu qu'une fois par passage.** Quatre
//  clôtures dans le même passage, c'est quatre fois le même fichier ;
//  et c'est la règle de `ButinEnFichiers`, pour la même raison.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { VignettesEnFichiers } from "./vignettes.ts";
import {
  adresseDeLaVignette,
  adresseParIdentifiant,
} from "../../application/vignette-objet.ts";

const BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/abc123/sprites/items";

function fichier(): string {
  return JSON.stringify({
    base: BASE,
    slugs: ["poke-ball", "potion"],
    parIdentifiant: { "990001": "poke-ball", "990010": "potion" },
  });
}

Deno.test("LA CARTE SE LIT, ET SES DEUX PORTES SERVENT", async () => {
  const v = new VignettesEnFichiers(() => Promise.resolve(fichier()));
  const carte = await v.carte();
  assertEquals(adresseDeLaVignette(carte, "potion"), `${BASE}/potion.png`);
  assertEquals(adresseParIdentifiant(carte, 990001), `${BASE}/poke-ball.png`);
});

Deno.test("LE FICHIER N'EST LU QU'UNE FOIS, MÊME POUR QUATRE CLÔTURES", async () => {
  let appels = 0;
  const v = new VignettesEnFichiers(() => {
    appels++;
    return Promise.resolve(fichier());
  });
  await Promise.all([v.carte(), v.carte(), v.carte()]);
  await v.carte();
  assertEquals(appels, 1, "une lecture par passage, pas une par bilan");
});

Deno.test("LA RACINE EST PRÉFIXÉE AU CHEMIN", async () => {
  const demandes: string[] = [];
  const v = new VignettesEnFichiers((c) => {
    demandes.push(c);
    return Promise.resolve(fichier());
  }, "https://by-teenspirit.github.io/wild-mystery/");
  await v.carte();
  assertEquals(demandes, [
    "https://by-teenspirit.github.io/wild-mystery/data/vignettes-objets.json",
  ]);
});

Deno.test("UNE LECTURE QUI ÉCHOUE REND null, ELLE NE LÈVE PAS", async () => {
  //  LE BILAN S'ÉCRIT ALORS SANS VIGNETTES, comme avant le 3 décembre.
  const absent = new VignettesEnFichiers(() => Promise.reject(new Error("404")));
  assertEquals(await absent.carte(), null);

  const abime = new VignettesEnFichiers(() => Promise.resolve("{ pas du json"));
  assertEquals(await abime.carte(), null);

  //  ET UNE CARTE À MOITIÉ LUE N'EN EST PAS UNE : `lireLaCarte…` refuse,
  //  l'adaptateur le répète.
  const vide = new VignettesEnFichiers(() =>
    Promise.resolve('{"base":"' + BASE + '","slugs":[]}')
  );
  assertEquals(await vide.carte(), null);
});
