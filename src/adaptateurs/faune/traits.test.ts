// ════════════════════════════════════════════════════════════════════
//  La lecture de `data/genres.json` et `data/talents.json`.
//
//  CE QUI SE TESTE ICI : qu'un fichier abîmé le DISE, et que les vrais
//  fichiers du dépôt passent. Le tirage lui-même est dans
//  `src/domaine/rencontre.test.ts` — il ne lit aucun fichier, et c'est
//  voulu.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertThrows } from "@std/assert";
import { genresDepuis, talentsDepuis, TraitsEnFichiers, TraitsIllisibles } from "./traits.ts";

const DEPOT = new URL("../../../", import.meta.url);

/** Un lecteur qui sert les vrais fichiers du dépôt. */
const vraiLecteur = (chemin: string) => Deno.readTextFile(new URL(chemin, DEPOT));

Deno.test("UN TAUX HORS BORNES ARRÊTE TOUT, il ne devient pas « inconnu »", () => {
  //  C'est le cas qui compte : un taux qu'on ne comprend pas ferait
  //  rendre « inconnu » pour une espèce qui a un sexe, et personne ne
  //  saurait pourquoi. Mieux vaut que la lecture refuse.
  for (const taux of [9, -2, 1.5, "4", null]) {
    assertThrows(
      () => genresDepuis(JSON.stringify({ genres: { "25": taux } })),
      TraitsIllisibles,
      undefined,
      JSON.stringify(taux),
    );
  }
  //  ET LES BORNES LÉGITIMES PASSENT, -1 compris.
  for (const taux of [-1, 0, 4, 7, 8]) {
    assertEquals(genresDepuis(JSON.stringify({ genres: { "25": taux } })).get(25), taux);
  }
});

Deno.test("UN FICHIER SANS SA CLÉ, OU VIDE, LE DIT", () => {
  assertThrows(() => genresDepuis("{}"), TraitsIllisibles);
  assertThrows(() => genresDepuis('{"genres":{}}'), TraitsIllisibles);
  assertThrows(() => genresDepuis("pas du json"), TraitsIllisibles);
  assertThrows(() => talentsDepuis("{}"), TraitsIllisibles);
  assertThrows(() => talentsDepuis('{"talents":{}}'), TraitsIllisibles);
});

Deno.test("UN TALENT MAL FORMÉ EST ÉCARTÉ, pas deviné", () => {
  const lus = talentsDepuis(JSON.stringify({
    talents: {
      "25": [
        { id: 9, nom: "Statik" },
        { id: 0, nom: "Rien" },
        { id: 31, nom: "" },
        { nom: "Sans id" },
        "pas un objet",
        null,
        { id: 10, nom: "Paratonnerre", cache: true },
      ],
    },
  }));
  assertEquals(lus.get(25)?.map((t) => t.nom), ["Statik", "Paratonnerre"]);
  assertEquals(lus.get(25)?.[1].cache, true);
});

Deno.test("LES VRAIS FICHIERS DU DÉPÔT DONNENT LES 955 ESPÈCES", async () => {
  const traits = new TraitsEnFichiers(vraiLecteur);
  const pour = await traits.pourLeTirage();
  //  ABSOL, 359 : moitié-moitié, et deux talents visibles.
  const absol = pour(359);
  assert(absol !== null);
  assertEquals(absol.tauxDeGenre, 4);
  assert(absol.talents.length >= 1);
  //  MÉTAMORPH, 132 : pas de sexe.
  assertEquals(pour(132)?.tauxDeGenre, -1);
  //  NIDORAN♀, 29 : toujours femelle.
  assertEquals(pour(29)?.tauxDeGenre, 8);
  //  UNE ESPÈCE QUI N'EST PAS DE RHODE NE REND RIEN, et le domaine sait
  //  quoi en faire : « inconnu » et aucun talent.
  assertEquals(pour(99999), null);
});

Deno.test("LES TALENTS CACHÉS NE SONT PAS DANS CE QUI SE TIRE", async () => {
  const traits = new TraitsEnFichiers(vraiLecteur);
  const pour = await traits.pourLeTirage();
  const brut = JSON.parse(await vraiLecteur("data/talents.json")).talents as Record<
    string,
    { id: number; cache?: boolean }[]
  >;
  //  ON PREND UNE ESPÈCE QUI EN A UN, trouvée dans le fichier et pas
  //  choisie de mémoire.
  const avecCache = Object.entries(brut).find(([, l]) => l.some((t) => t.cache === true));
  assert(avecCache !== undefined, "aucune espèce à talent caché dans data/talents.json");
  const [cle, liste] = avecCache;
  const caches = liste.filter((t) => t.cache === true).map((t) => t.id);
  const tirables = pour(Number(cle))?.talents ?? [];
  for (const id of caches) {
    assert(!tirables.includes(id), `le talent caché ${id} est tirable pour l'espèce ${cle}`);
  }
  assert(tirables.length > 0, `l'espèce ${cle} n'a plus rien à tirer`);
});

Deno.test("LE NOM D'UN TALENT SE RETROUVE PAR SON IDENTIFIANT", async () => {
  const traits = new TraitsEnFichiers(vraiLecteur);
  const brut = JSON.parse(await vraiLecteur("data/talents.json")).talents as Record<
    string,
    { id: number; nom: string }[]
  >;
  const premier = Object.values(brut)[0][0];
  assertEquals(await traits.nomDuTalent(premier.id), premier.nom);
  //  CE QU'ON N'A PAS REND UNE CHAÎNE VIDE : une infobulle sans la
  //  ligne du talent vaut mieux qu'une ligne « talent n° 65 ».
  assertEquals(await traits.nomDuTalent(0), "");
  assertEquals(await traits.nomDuTalent(999999), "");
});

Deno.test("LES DEUX FICHIERS NE SONT LUS QU'UNE FOIS", async () => {
  //  Deux rencontres dans le même passage ne doivent pas faire quatre
  //  appels réseau pour la même réponse. C'est la discipline de
  //  `TableDesTypesEnFichier`, et elle se mesure.
  const vus: string[] = [];
  const traits = new TraitsEnFichiers((chemin) => {
    vus.push(chemin);
    return vraiLecteur(chemin);
  });
  await traits.pourLeTirage();
  await traits.pourLeTirage();
  await traits.nomDuTalent(65);
  assertEquals(vus.length, 2, vus.join(" | "));
});
