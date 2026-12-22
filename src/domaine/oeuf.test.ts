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
  especeQuiSort,
  joursAvantLaProchaine,
  lireLaDemandeDEclosion,
  marqueurDEclosion,
  natureDePokemonDepuis,
  NATURES_DE_POKEMON,
  OeufInvalide,
  peutEclore,
  remonterAuStade1,
  tirerLaNature,
} from "./oeuf.ts";
import type { EntreeDeTable } from "./rencontre.ts";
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

// ════════════════════════════════════════════════════════════════════
//  L'ESPÈCE QUI SORT, TIRÉE DANS LA ZONE — 22 décembre 2026
// ════════════════════════════════════════════════════════════════════

//  Une table de palier 3 : trois dernières évolutions, dont chacune
//  remonte à un stade 1 différent. C'est le cas que la règle vise —
//  « on fera éclore son stade 1 d'évolution et pas sa dernière
//  évolution ».
const TABLE_P3: readonly EntreeDeTable[] = [
  { especeId: 3, niveauMin: 50, niveauMax: 55, rarete: "commun", pourcentage: 40 },
  { especeId: 6, niveauMin: 50, niveauMax: 55, rarete: "commun", pourcentage: 40 },
  { especeId: 9, niveauMin: 50, niveauMax: 55, rarete: "rare", pourcentage: 20 },
];
//  3←2←1, 6←5←4, 9←8←7 : les trois lignées de départ. Les deux
//  premières sont déjà déclarées en tête de ce fichier ; on les
//  complète plutôt que d'en poser un second jeu, qui divergerait.
const PARENTS_P3: Record<number, number> = { ...PARENTS, 9: 8, 8: 7 };
const parentDeP3 = (id: number): number | null => PARENTS_P3[id] ?? null;

Deno.test("L'ŒUF D'UNE ZONE DE PALIER 3 REND UN STADE 1", () => {
  /*  ON TIRE BEAUCOUP, parce qu'un seul tirage ne dirait pas si la
      remontée marche pour les trois lignées ou seulement celle qu'on
      est tombé dessus.  */
  const sorties = new Set<number>();
  for (let i = 1; i <= 300; i += 1) {
    sorties.add(especeQuiSort(`oeuf-${i}`, TABLE_P3, parentDeP3));
  }
  //  Les trois départs, et RIEN D'AUTRE : jamais un 3, un 6 ni un 9.
  assertEquals([...sorties].sort((a, b) => a - b), [1, 4, 7]);
});

Deno.test("LE MÊME ŒUF REND TOUJOURS LA MÊME ESPÈCE", () => {
  //  L'éclosion peut être rejouée — une relève qui repasse, un
  //  déploiement au milieu. Deux espèces pour un œuf, ce serait deux
  //  Pokémon ou un refus incompréhensible.
  const a = especeQuiSort("3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42", TABLE_P3, parentDeP3);
  const b = especeQuiSort("3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42", TABLE_P3, parentDeP3);
  assertEquals(a, b);
});

Deno.test("L'ESPÈCE NE DÉPEND PAS DES AUTRES TIRAGES DE L'ŒUF", () => {
  /*  LA GRAINE EST SUFFIXÉE `:espece`, à part des quatre nombres que
      `eclore` tire sur `oeuf:<id>`. Si elles partageaient la suite,
      insérer un tirage changerait le sexe d'œufs déjà posés.

      On le mesure en vérifiant que les deux ne bougent pas ensemble :
      deux œufs qui sortent la même espèce n'ont pas forcément le même
      sexe, et réciproquement.  */
  const paires = new Set<string>();
  for (let i = 1; i <= 120; i += 1) {
    const id = `graine-${i}`;
    const espece = especeQuiSort(id, TABLE_P3, parentDeP3);
    //  QUATRE HUITIÈMES, pas 50 : `tirerLeSexe` lit un huitième, et
    //  tout ce qui sort de 0..8 rend « inconnu ». Ma première version
    //  écrivait 50 et mesurait donc trois fois « inconnu » — l'essai
    //  passait à côté de ce qu'il croyait vérifier.
    const ne = eclore(id, espece, { tauxDeGenre: 4, talents: [65, 94] });
    paires.add(`${espece}/${ne.sexe}`);
  }
  //  Trois espèces × deux sexes : si les deux suites étaient liées, on
  //  ne verrait pas les six combinaisons.
  assertEquals(paires.size, 6, [...paires].sort().join(" "));
});

Deno.test("UNE TABLE VIDE OU UN IDENTIFIANT VIDE SONT REFUSÉS", () => {
  //  Mieux vaut un refus bruyant qu'un Pokémon tiré d'une zone qu'on
  //  n'a pas su lire.
  assertThrows(() => especeQuiSort("", TABLE_P3, parentDeP3), OeufInvalide);
  assertThrows(() => especeQuiSort("x", [], parentDeP3), OeufInvalide);
});

Deno.test("UN STADE 1 DE PALIER 1 SORT TEL QUEL", () => {
  /*  Mesuré le 18 décembre : le palier 1 ne contient que des espèces de
      stade 1, à deux exceptions près. La remontée y est donc sans
      effet — c'est pour ça que la règle n'a pas besoin de lire le
      palier.  */
  const table: readonly EntreeDeTable[] = [
    { especeId: 1, niveauMin: 2, niveauMax: 5, rarete: "commun", pourcentage: 100 },
  ];
  assertEquals(especeQuiSort("peu-importe", table, parentDeP3), 1);
});

Deno.test("LE MARQUEUR D'ÉCLOSION S'ÉCRIT ET SE RELIT", () => {
  const id = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
  const m = marqueurDEclosion(id);
  assertEquals(m, `[[WM-OEUF:${id}]]`);
  assertEquals(lireLaDemandeDEclosion(`Je voudrais le faire éclore.\n\n${m}`), id);
});

Deno.test("IL SE LIT EN MAJUSCULES, ET IL S'ÉCRIT EN MINUSCULES", () => {
  /*  Forumactif ne change pas la casse du texte, mais un joueur qui
      recopie un marqueur à la main, ou un éditeur qui met en forme,
      peut la changer. On accepte à la lecture ce qu'on n'écrit pas.  */
  const bas = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
  assertEquals(lireLaDemandeDEclosion(`[[WM-OEUF:${bas.toUpperCase()}]]`), bas);
  assertEquals(marqueurDEclosion(bas.toUpperCase()), `[[WM-OEUF:${bas}]]`);
});

Deno.test("UN MARQUEUR ABÎMÉ NE DEMANDE RIEN", () => {
  /*  Mieux vaut ne rien lire qu'un identifiant tronqué : faire éclore
      le mauvais œuf ne se répare pas.  */
  assertEquals(lireLaDemandeDEclosion("[[WM-OEUF:pas-un-uuid]]"), null);
  assertEquals(lireLaDemandeDEclosion("[[WM-OEUF:]]"), null);
  assertEquals(lireLaDemandeDEclosion("rien du tout"), null);
  //  UN IDENTIFIANT TROP COURT est refusé à l'écriture aussi, plutôt
  //  que posté dans le sujet du gérant.
  assertThrows(() => marqueurDEclosion("trop-court"), OeufInvalide);
});

Deno.test("UN SEUL ŒUF PAR MESSAGE, LE PREMIER", () => {
  /*  La règle des sept jours n'en autorise qu'un par semaine : lire une
      liste ferait écrire une demande dont tout serait refusé sauf le
      premier élément, sans que personne ne comprenne pourquoi.  */
  const a = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
  const b = "8c71f0d2-6e3a-4b91-9d47-2f8a0c6b1e35";
  assertEquals(
    lireLaDemandeDEclosion(`[[WM-OEUF:${a}]]\n[[WM-OEUF:${b}]]`),
    a,
  );
});

Deno.test("UNE LIGNÉE INCOMPLÈTE SORT DU TIRAGE, SA PART AUX AUTRES", () => {
  /*  « rosabyss hors des oeufs » — 22 décembre 2026.

      Mesuré sur la vraie donnée : Rosabyss (368) est dans l'Océan
      Mystérieux à 5,7 %, et sa lignée manque — Coquiperl a deux
      branches, `data/evolutions.json` n'en porte qu'une. Sans ce
      filtre, un œuf de cette zone ferait naître un stade 2 au
      niveau 1.

      ON L'ÉCARTE PLUTÔT QUE DE REFUSER : refuser bloquerait un œuf sur
      dix-sept dans cette zone, pour une espèce que le jeu ne tient pas
      à faire naître.  */
  const table: readonly EntreeDeTable[] = [
    { especeId: 368, niveauMin: 40, niveauMax: 50, rarete: "commun", pourcentage: 50 },
    { especeId: 1, niveauMin: 2, niveauMax: 5, rarete: "commun", pourcentage: 50 },
  ];
  const stadeDe = (id: number): number => (id === 368 ? 2 : 1);
  //  CENT TIRAGES, ET JAMAIS 368 : une part de 50 % qui sortirait
  //  encore se verrait tout de suite.
  const sorties = new Set<number>();
  for (let i = 1; i <= 100; i += 1) {
    sorties.add(especeQuiSort(`oeuf-${i}`, table, () => null, stadeDe));
  }
  assertEquals([...sorties], [1]);
});

Deno.test("LES PROPORTIONS RELATIVES DES AUTRES NE BOUGENT PAS", () => {
  /*  Écarter une espèce remet les pourcentages à l'échelle sur ce qui
      reste. Deux espèces à 10 et 30 restent à un contre trois une fois
      la troisième partie.  */
  const table: readonly EntreeDeTable[] = [
    { especeId: 368, niveauMin: 40, niveauMax: 50, rarete: "commun", pourcentage: 60 },
    { especeId: 1, niveauMin: 2, niveauMax: 5, rarete: "commun", pourcentage: 10 },
    { especeId: 4, niveauMin: 2, niveauMax: 5, rarete: "commun", pourcentage: 30 },
  ];
  const stadeDe = (id: number): number => (id === 368 ? 2 : 1);
  let un = 0, quatre = 0;
  for (let i = 1; i <= 2000; i += 1) {
    const sorti = especeQuiSort(`p-${i}`, table, () => null, stadeDe);
    if (sorti === 1) un += 1;
    else if (sorti === 4) quatre += 1;
  }
  assertEquals(un + quatre, 2000);
  //  Un contre trois, à l'écart d'échantillonnage près.
  const part = quatre / (un + quatre);
  assertEquals(part > 0.7 && part < 0.8, true, `${part}`);
});

Deno.test("UNE ZONE OÙ RIEN NE REMONTE FAIT REFUSER", () => {
  //  Là, il n'y a rien à faire naître : mieux vaut un refus bruyant
  //  qu'un Pokémon tiré d'une table vide.
  const table: readonly EntreeDeTable[] = [
    { especeId: 368, niveauMin: 40, niveauMax: 50, rarete: "commun", pourcentage: 100 },
  ];
  assertThrows(
    () => especeQuiSort("un-oeuf", table, () => null, () => 2),
    OeufInvalide,
    "remonte à un stade 1",
  );
});

Deno.test("SANS LE STADE, ON N'ÉCARTE RIEN", () => {
  //  L'argument est facultatif : les décors qui n'ont pas les fiches
  //  d'espèces ne doivent pas se mettre à filtrer.
  const table: readonly EntreeDeTable[] = [
    { especeId: 368, niveauMin: 40, niveauMax: 50, rarete: "commun", pourcentage: 100 },
  ];
  assertEquals(especeQuiSort("un-oeuf", table, () => null), 368);
});
