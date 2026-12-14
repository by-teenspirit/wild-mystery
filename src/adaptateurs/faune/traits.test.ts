// ════════════════════════════════════════════════════════════════════
//  La lecture de `data/genres.json` et `data/talents.json`.
//
//  CE QUI SE TESTE ICI : qu'un fichier abîmé le DISE, et que les vrais
//  fichiers du dépôt passent. Le tirage lui-même est dans
//  `src/domaine/rencontre.test.ts` — il ne lit aucun fichier, et c'est
//  voulu.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertThrows } from "@std/assert";
import {
  genresDepuis,
  talentsDepuis,
  TraitsEnFichiers,
  TraitsIllisibles,
  typesDepuis,
} from "./traits.ts";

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

//  ── LES TYPES, POUR L'INFOBULLE DU LABORATOIRE (14 décembre) ────────
//
//  « Tu peux mettre une infobulle au pokémon qu'on récupère ? »
//
//  CE TROISIÈME FICHIER EST LU À PART des deux autres, exprès : il ne
//  sert qu'à l'affichage, et son absence ne doit pas empêcher le sexe
//  et le talent de se tirer. C'est la première chose que ces contrôles
//  éprouvent.

Deno.test("LES VRAIS TYPES DU DÉPÔT SE LISENT", async () => {
  const traits = new TraitsEnFichiers(vraiLecteur);
  //  LILIA, 345 : l'espèce du réveil qui a demandé cette bulle.
  const lilia = await traits.typesDe(345);
  assert(lilia.length > 0, "Lilia n'a aucun type");
  //  ON NE RECOPIE PAS LES TYPES ICI : on vérifie qu'ils viennent bien
  //  du fichier, et qu'ils ont la forme attendue par le message
  //  (minuscules sans espace, comme les pastilles les écrivent).
  for (const t of lilia) assert(/^[a-z]+$/.test(t), `type mal formé : ${t}`);
});

Deno.test("UN NUMÉRO QUI N'EST PAS UNE ESPÈCE REND UNE LISTE VIDE", async () => {
  const traits = new TraitsEnFichiers(vraiLecteur);
  assertEquals(await traits.typesDe(0), []);
  assertEquals(await traits.typesDe(-3), []);
  assertEquals(await traits.typesDe(1.5), []);
  //  `Debugant` vit hors du Pokédex : pas de fiche, pas de types, pas
  //  de bulle — et surtout pas d'erreur.
  assertEquals(await traits.typesDe(999999), []);
});

Deno.test("DES FICHES ILLISIBLES NE CASSENT PAS LE TIRAGE", async () => {
  //  C'EST LE CONTRÔLE QUI JUSTIFIE LA LECTURE SÉPARÉE. Le fichier des
  //  fiches échoue, les deux autres passent : le sexe et le talent
  //  doivent continuer de se tirer, et seule la bulle y perd.
  const traits = new TraitsEnFichiers((chemin) =>
    chemin.includes("especes-fiches") ? Promise.reject(new Error("404")) : vraiLecteur(chemin)
  );
  assertEquals(await traits.typesDe(345), []);
  const tirer = await traits.pourLeTirage();
  assert(tirer(345) !== null, "le tirage est tombé avec les fiches");
  assert(
    (await traits.nomDuTalent(65)).length > 0,
    "le nom du talent est tombé avec les fiches",
  );
});

Deno.test("LE FICHIER DES FICHES N'EST LU QU'UNE FOIS", async () => {
  //  MÊME DISCIPLINE QUE LES DEUX AUTRES : la promesse est gardée, pas
  //  son résultat, donc deux appels simultanés partagent UNE lecture.
  //  C'est la règle du dossier, celle que `comptoirs.ts` ne suivait pas
  //  et qu'on a corrigée le 13 décembre.
  const vus: string[] = [];
  const traits = new TraitsEnFichiers((chemin) => {
    vus.push(chemin);
    return vraiLecteur(chemin);
  });
  const [a, b] = await Promise.all([traits.typesDe(345), traits.typesDe(347)]);
  await traits.typesDe(1);
  assertEquals(vus.filter((c) => c.includes("especes-fiches")).length, 1, vus.join(" | "));
  assert(a.length > 0 && b.length > 0);
});

Deno.test("UNE FICHE ABÎMÉE EST SAUTÉE, LES AUTRES PASSENT", () => {
  const par = typesDepuis(JSON.stringify({
    fiches: {
      "1": { types: ["plante", "poison"] },
      "2": { types: "plante" },
      "3": { types: [] },
      "4": null,
      "zero": { types: ["feu"] },
      "-5": { types: ["eau"] },
      "6": { types: ["acier", 42, "  "] },
    },
  }));
  assertEquals(par.get(1), ["plante", "poison"]);
  //  CE QUI N'EST PAS UNE LISTE, CE QUI EST VIDE, CE QUI N'EST PAS UN
  //  NUMÉRO D'ESPÈCE : sauté, pas rejeté. Une entrée abîmée ne doit pas
  //  priver les 954 autres de leur bulle.
  assertEquals(par.get(2), undefined);
  assertEquals(par.get(3), undefined);
  assertEquals(par.get(4), undefined);
  assertEquals(par.get(-5), undefined);
  //  ET LES BRIBES D'UNE LISTE MIXTE SONT GARDÉES, nettoyées.
  assertEquals(par.get(6), ["acier"]);
});

Deno.test("UN FICHIER DE FICHES SANS SA CLEF SE PLAINT", () => {
  assertThrows(() => typesDepuis(JSON.stringify({ autre: {} })), TraitsIllisibles);
  assertThrows(() => typesDepuis("pas du json"), TraitsIllisibles);
});
