// ════════════════════════════════════════════════════════════════════
//  src/domaine/oeuf.test.ts
//
//  Ce que ces essais gardent, c'est ce qu'on ne peut pas réparer après
//  coup : un œuf déjà éclos ne se réécrit pas, et une lignée remontée
//  de travers fait naître le mauvais Pokémon chez un joueur.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertThrows } from "@std/assert";
import {
  DELAI_ENTRE_DEUX_ECLOSIONS,
  eclore,
  joursAvantLaProchaine,
  natureDePokemonDepuis,
  NATURES_DE_POKEMON,
  OeufInvalide,
  peutEclore,
  remonterAuStade1,
  tirerLaNature,
} from "./oeuf.ts";
import type { TraitsDEspece } from "./rencontre.ts";

//  Bulbizarre → Herbizarre → Florizarre, et Évoli qui n'évolue de rien.
const PARENTS: Record<number, number> = { 2: 1, 3: 2, 5: 4, 6: 5 };
const parentDe = (id: number): number | null => PARENTS[id] ?? null;

const MOITIE: TraitsDEspece = { tauxDeGenre: 4, talents: [65, 34] };

// ────────────────────────────────────────────────────────────────────
//  REMONTER LA LIGNÉE
// ────────────────────────────────────────────────────────────────────

Deno.test("UNE LIGNÉE REMONTE JUSQU'À SA BASE", () => {
  /*  « Si ce pokémon est trouvé dans les zones sauvages de palier 2 ou
      3, on fera éclore son stade 1 d'évolution et pas sa dernière
      évolution. »

      MESURÉ SUR LES DIX-SEPT ZONES : le palier 1 porte 392 espèces de
      stade 1, le palier 2 en porte 332 de stade 2, le palier 3 en porte
      116 de stade 3. Remonter jusqu'au stade 1 donne donc exactement ce
      qu'elle décrit, sans avoir à lire le palier.  */
  assertEquals(remonterAuStade1(3, parentDe), 1, "Florizarre → Bulbizarre");
  assertEquals(remonterAuStade1(2, parentDe), 1, "Herbizarre → Bulbizarre");
  assertEquals(remonterAuStade1(6, parentDe), 4, "Dracaufeu → Salamèche");
});

Deno.test("UNE BASE RESTE ELLE-MÊME", () => {
  //  Le cas du palier 1, et celui d'une espèce sans évolution du tout.
  assertEquals(remonterAuStade1(1, parentDe), 1);
  assertEquals(remonterAuStade1(133, parentDe), 133);
});

Deno.test("UN CYCLE DANS LES DONNÉES NE BLOQUE PAS LA RELÈVE", () => {
  /*  ── POURQUOI CET ESSAI EXISTE ────────────────────────────────────

      `data/evolutions.json` vient de PokéAPI. Une donnée d'origine
      extérieure peut porter un cycle — A évolue en B, B en A — par une
      faute qui ne se voit nulle part ailleurs.

      SANS BORNE, LA RELÈVE TOURNERAIT À L'INFINI sur un seul œuf, et
      elle ne poserait plus jamais aucune réponse, pour personne. Un œuf
      perdu vaut mieux qu'un Maître du Jeu muet : on s'arrête où on a
      repéré le cycle, et on ne lève pas.  */
  const boucle = (id: number): number | null => (id === 10 ? 11 : 10);
  const sorti = remonterAuStade1(10, boucle);
  assert(sorti === 10 || sorti === 11, `sorti du cycle sur ${sorti}`);
});

Deno.test("UNE CHAÎNE PLUS LONGUE QUE DIX S'ARRÊTE QUAND MÊME", () => {
  //  La plus longue lignée des jeux fait trois. Dix pas est une borne
  //  large, et ce qui compte est qu'elle existe.
  const longue = (id: number): number | null => (id > 1 ? id - 1 : null);
  assertEquals(remonterAuStade1(50, longue), 40, "dix pas, pas un de plus");
});

Deno.test("UNE ESPÈCE IMPOSSIBLE EST REFUSÉE TOUT DE SUITE", () => {
  assertThrows(() => remonterAuStade1(0, parentDe), OeufInvalide);
  assertThrows(() => remonterAuStade1(-3, parentDe), OeufInvalide);
  assertThrows(() => remonterAuStade1(1.5, parentDe), OeufInvalide);
});

Deno.test("UN PARENT ABSURDE ARRÊTE LA REMONTÉE SANS LEVER", () => {
  //  Même raison que le cycle : la donnée vient d'ailleurs.
  assertEquals(remonterAuStade1(2, () => 0), 2);
  assertEquals(remonterAuStade1(2, () => -1), 2);
});

// ────────────────────────────────────────────────────────────────────
//  UN ŒUF PAR SEMAINE, SEPT JOURS GLISSANTS
// ────────────────────────────────────────────────────────────────────

const LUNDI = new Date("2026-12-14T10:00:00Z");

Deno.test("LE PREMIER ŒUF N'ATTEND PERSONNE", () => {
  assertEquals(peutEclore(null, LUNDI), true);
  assertEquals(joursAvantLaProchaine(null, LUNDI), 0);
});

Deno.test("SEPT JOURS GLISSANTS, PAS LA SEMAINE DU CALENDRIER", () => {
  /*  Son choix du 18 décembre. La conséquence qu'il faut garder : un
      joueur qui éclôt le dimanche ne redevient pas libre le lundi
      matin — il attend sept jours pleins.  */
  const samedi = new Date(LUNDI.getTime() + 5 * 24 * 3600 * 1000);
  assertEquals(peutEclore(LUNDI, samedi), false);
  assertEquals(joursAvantLaProchaine(LUNDI, samedi), 2);

  const pile = new Date(LUNDI.getTime() + DELAI_ENTRE_DEUX_ECLOSIONS);
  assertEquals(peutEclore(LUNDI, pile), true, "à la seconde près, c'est bon");
  assertEquals(joursAvantLaProchaine(LUNDI, pile), 0);
});

Deno.test("LE RESTE S'ARRONDIT AU-DESSUS", () => {
  //  « reviens dans 1 jour » quand il reste deux heures vaut mieux que
  //  « reviens dans 0 jour », qui ferait réessayer pour rien.
  const presque = new Date(LUNDI.getTime() + DELAI_ENTRE_DEUX_ECLOSIONS - 2 * 3600 * 1000);
  assertEquals(peutEclore(LUNDI, presque), false);
  assertEquals(joursAvantLaProchaine(LUNDI, presque), 1);
});

// ────────────────────────────────────────────────────────────────────
//  CE QUI SORT DE L'ŒUF
// ────────────────────────────────────────────────────────────────────

Deno.test("UN ŒUF DONNE TOUJOURS UN NIVEAU 1", () => {
  assertEquals(eclore("oeuf-1", 25, MOITIE).niveau, 1);
  assertEquals(eclore("oeuf-2", 133, null).niveau, 1);
});

Deno.test("LE MÊME ŒUF DONNE TOUJOURS LE MÊME POKÉMON", () => {
  /*  ── C'EST UNE GARANTIE, PAS UNE COMMODITÉ ────────────────────────

      La relève peut relire un message déjà traité — c'est même le cas
      normal quand un passage échoue à mi-chemin. Si le tirage changeait
      d'un passage à l'autre, un joueur verrait le Maître du Jeu lui
      annoncer deux Pokémon différents pour le même œuf.  */
  const a = eclore("3f2a9c4e", 25, MOITIE);
  const b = eclore("3f2a9c4e", 25, MOITIE);
  assertEquals(a, b);
});

Deno.test("DEUX ŒUFS NE DONNENT PAS LA MÊME CHOSE", () => {
  //  La graine est l'identifiant : deux œufs posés à la même seconde
  //  sur la même espèce doivent pouvoir diverger.
  const natures = new Set<string>();
  for (let i = 0; i < 60; i += 1) natures.add(eclore(`o-${i}`, 25, MOITIE).nature);
  assert(natures.size > 5, `${natures.size} natures distinctes sur 60 œufs`);
});

Deno.test("SANS TRAITS CONNUS, NI SEXE NI TALENT NE SONT INVENTÉS", () => {
  //  `inconnu` et `0` sont ce que la base attend, exactement comme à la
  //  capture. Inventer « mâle » serait pire que ne rien dire.
  const e = eclore("oeuf-sans-traits", 201, null);
  assertEquals(e.sexe, "inconnu");
  assertEquals(e.talentId, 0);
  //  LA NATURE, ELLE, SE TIRE QUAND MÊME : elle ne dépend pas de
  //  l'espèce.
  assert(NATURES_DE_POKEMON.includes(e.nature));
});

Deno.test("UN ŒUF SANS IDENTIFIANT OU SANS ESPÈCE EST REFUSÉ", () => {
  assertThrows(() => eclore("", 25, MOITIE), OeufInvalide);
  assertThrows(() => eclore("   ", 25, MOITIE), OeufInvalide);
  assertThrows(() => eclore("oeuf", 0, MOITIE), OeufInvalide);
  assertThrows(() => eclore("oeuf", -1, MOITIE), OeufInvalide);
  assertThrows(() => eclore("oeuf", 2.5, MOITIE), OeufInvalide);
});

Deno.test("LE CHROMATIQUE RESTE RARE", () => {
  //  Même chance qu'à la rencontre et qu'à la réanimation : 1 sur 512.
  //  Un œuf chromatique plus facile ferait de la fouille la meilleure
  //  façon d'en avoir un, ce que personne n'a demandé.
  let combien = 0;
  for (let i = 0; i < 5120; i += 1) {
    if (eclore(`chrome-${i}`, 25, MOITIE).chromatique) combien += 1;
  }
  assert(combien >= 1 && combien <= 30, `${combien} chromatiques sur 5120`);
});

// ────────────────────────────────────────────────────────────────────
//  LES NATURES
// ────────────────────────────────────────────────────────────────────

Deno.test("LES VINGT-CINQ NATURES, ET AUCUN DOUBLON", () => {
  assertEquals(NATURES_DE_POKEMON.length, 25);
  assertEquals(new Set(NATURES_DE_POKEMON).size, 25);
});

Deno.test("SIX DE CES MOTS SONT AUSSI DES NATURES DE SUJET", () => {
  /*  ── CE N'EST PAS UN DÉFAUT, C'EST UN PIÈGE D'AFFICHAGE ───────────

      `nature.ts` porte six natures de SUJET — hardi, sérieux, malin,
      doux, brave, jovial — qui modifient les taux de fouille. Ce sont
      LES MÊMES MOTS, pas des voisins.

      Le code ne les confond pas : deux types, deux modules. Cet essai
      est là pour que personne ne « corrige » un jour l'un en croyant
      réparer l'autre.  */
  const duSujet = ["Hardi", "Sérieux", "Malin", "Doux", "Brave", "Jovial"];
  for (const mot of duSujet) {
    assert(
      NATURES_DE_POKEMON.includes(mot as typeof NATURES_DE_POKEMON[number]),
      `${mot} devrait être dans les vingt-cinq`,
    );
  }
});

Deno.test("LE TIRAGE COUVRE TOUTE LA LISTE, ET NE DÉBORDE PAS", () => {
  //  Les bornes sont ce qui casse : un tirage à 1 exactement sortirait
  //  de la liste et rendrait `undefined`.
  assertEquals(tirerLaNature(0), NATURES_DE_POKEMON[0]);
  assertEquals(tirerLaNature(1), NATURES_DE_POKEMON[24]);
  assertEquals(tirerLaNature(1.5), NATURES_DE_POKEMON[24]);
  assertEquals(tirerLaNature(-0.4), NATURES_DE_POKEMON[0]);
  const vues = new Set<string>();
  for (let i = 0; i < 25; i += 1) vues.add(tirerLaNature(i / 25 + 0.001));
  assertEquals(vues.size, 25, "les vingt-cinq sont atteignables");
});

Deno.test("UNE NATURE VENUE DE LA BASE SE RELIT, OU SE REFUSE", () => {
  assertEquals(natureDePokemonDepuis("Jovial"), "Jovial");
  assertEquals(natureDePokemonDepuis("  Jovial  "), "Jovial");
  //  PAS DE RATTRAPAGE SUR LA CASSE : « jovial » minuscule n'est pas ce
  //  qu'on écrit, et l'accepter masquerait une écriture fautive.
  assertEquals(natureDePokemonDepuis("jovial"), null);
  assertEquals(natureDePokemonDepuis("Pressé2"), null);
  assertEquals(natureDePokemonDepuis(""), null);
  assertEquals(natureDePokemonDepuis(null), null);
  assertEquals(natureDePokemonDepuis(42), null);
});
