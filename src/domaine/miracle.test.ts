// ════════════════════════════════════════════════════════════════════
//  src/domaine/miracle.test.ts
//
//  Le marqueur fait l'aller-retour, la table du palier garde les
//  niveaux de chaque zone, et le tirage est figé au message.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertNotEquals } from "@std/assert";
import {
  type DemandeDeMiracle,
  ecrireLaDemande,
  lireLaDemande,
  type TableDeZone,
  tableDuPalier,
  tirerLeMiracle,
} from "./miracle.ts";
import { NATURES_DE_POKEMON } from "./oeuf.ts";
import type { EntreeDeTable } from "./rencontre.ts";

const A = "b1400000-0000-0000-0000-0000000000a1";

const DEMANDE: DemandeDeMiracle = {
  pokemonId: A,
  carte: { especeId: 37, niveau: 14, sexe: "f", surnom: "L'amie, (1) [ok]" },
};

Deno.test("une demande s'écrit et se relit à l'identique, surnom compris", () => {
  const marqueur = ecrireLaDemande(DEMANDE);
  assertEquals(lireLaDemande(`Je l'envoie !<br>${marqueur}`), DEMANDE);
  //  RIEN QUE LE FORUM PUISSE TRANSFORMER : ni virgule, ni crochet, ni
  //  point, ni parenthèse dans le surnom écrit.
  const champs = marqueur.slice("[[WM-MIRACLE:".length, -2).split(",");
  assertEquals(champs.length, 5);
  assert(!/[()[\].]/.test(champs[4]), champs[4]);
});

Deno.test("sans surnom, le marqueur se relit sans surnom", () => {
  const sans = {
    ...DEMANDE,
    carte: { ...DEMANDE.carte, surnom: null, sexe: "inconnu" },
  } as const;
  assertEquals(lireLaDemande(ecrireLaDemande(sans)), sans);
  //  ÉCRIT SANS LE CHAMP DU SURNOM DU TOUT : pas de surnom non plus.
  assertEquals(lireLaDemande(`[[WM-MIRACLE:${A},37,14,f]]`), {
    pokemonId: A,
    carte: { especeId: 37, niveau: 14, sexe: "f", surnom: null },
  });
});

Deno.test("un surnom trop long est coupé à quarante caractères", () => {
  const long = { ...DEMANDE, carte: { ...DEMANDE.carte, surnom: "x".repeat(60) } };
  const lu = lireLaDemande(ecrireLaDemande(long));
  assert(lu !== null && lu !== "illisible");
  assertEquals(lu.carte.surnom, "x".repeat(40));
});

Deno.test("un message sans marqueur ne demande rien", () => {
  assertEquals(lireLaDemande("Bonjour, je voudrais un Évoli."), null);
});

Deno.test("UN MARQUEUR ABÎMÉ EST « illisible » : le joueur attend une réponse", () => {
  for (
    const brut of [
      "[[WM-MIRACLE:]]",
      "[[WM-MIRACLE:pas-un-uuid,37,14,f,]]",
      `[[WM-MIRACLE:${A},0,14,f,]]`,
      `[[WM-MIRACLE:${A},37,101,f,]]`,
      `[[WM-MIRACLE:${A},37]]`,
    ]
  ) assertEquals(lireLaDemande(brut), "illisible", brut);
});

Deno.test("un surnom mal encodé disparaît, la demande reste", () => {
  assertEquals(lireLaDemande(`[[WM-MIRACLE:${A.toUpperCase()},37,14,x,%E0]]`), {
    pokemonId: A,
    carte: { especeId: 37, niveau: 14, sexe: "inconnu", surnom: null },
  });
});

Deno.test("UNE DEMANDE PAR MESSAGE : le premier marqueur compte", () => {
  const autre = ecrireLaDemande({ ...DEMANDE, carte: { ...DEMANDE.carte, especeId: 133 } });
  const lu = lireLaDemande(ecrireLaDemande(DEMANDE) + autre);
  assert(lu !== null && lu !== "illisible");
  assertEquals(lu.carte.especeId, 37);
});

// ── la table du palier ──────────────────────────────────────────────

const entree = (
  especeId: number,
  pourcentage: number,
  niveauMin: number,
  niveauMax: number,
): EntreeDeTable => ({ especeId, pourcentage, niveauMin, niveauMax, rarete: "commun" });

const ZONES: readonly TableDeZone[] = [
  { palier: 1, table: [entree(16, 60, 2, 5), entree(10, 40, 3, 6)] },
  { palier: 1, table: [entree(16, 100, 8, 12)] },
  { palier: 2, table: [entree(25, 100, 20, 30)] },
  //  UNE ZONE SANS FAUNE NE COMPTE PAS : elle ne doit pas diluer les
  //  autres.
  { palier: 1, table: [] },
];

Deno.test("LA TABLE D'UN PALIER : ses zones à part égale, rien des autres paliers", () => {
  const t = tableDuPalier(ZONES, 1);
  assertEquals(t.map((e) => [e.especeId, e.pourcentage]), [[16, 30], [10, 20], [16, 50]]);
  assertEquals(t.reduce((s, e) => s + e.pourcentage, 0), 100);
  assertEquals(tableDuPalier(ZONES, 3), []);
});

Deno.test("UNE ESPÈCE GARDE LE NIVEAU DE SA ZONE : deux zones, deux bornes", () => {
  const t = tableDuPalier(ZONES, 1).filter((e) => e.especeId === 16);
  assertEquals(t.map((e) => [e.niveauMin, e.niveauMax]), [[2, 5], [8, 12]]);
});

// ── le tirage ───────────────────────────────────────────────────────

const PALIER_1 = tableDuPalier(ZONES, 1);

Deno.test("LE TIRAGE EST FIGÉ AU MESSAGE : relire la demande redonne le même Pokémon", () => {
  assertEquals(tirerLeMiracle(15900, 1, PALIER_1), tirerLeMiracle(15900, 1, PALIER_1));
});

Deno.test("le niveau reçu est celui de la zone de l'espèce tirée", () => {
  for (let m = 1; m <= 300; m += 1) {
    const p = tirerLeMiracle(m, 1, PALIER_1);
    assert(
      (p.especeId === 10 && p.niveau >= 3 && p.niveau <= 6) ||
        (p.especeId === 16 && p.niveau >= 2 && p.niveau <= 12),
      JSON.stringify(p),
    );
    assert(NATURES_DE_POKEMON.includes(p.nature));
  }
});

Deno.test("les trois paliers d'un même message ne se suivent pas", () => {
  const seul = [entree(25, 50, 20, 20), entree(26, 50, 20, 20)];
  const tirages = Array.from(
    { length: 40 },
    (_, m) => [tirerLeMiracle(m, 1, seul).especeId, tirerLeMiracle(m, 2, seul).especeId],
  );
  assert(tirages.some(([a, b]) => a !== b), "le palier ne change rien au tirage");
});

Deno.test("le sexe et le talent viennent des traits de l'espèce tirée", () => {
  const seul = [entree(25, 100, 20, 20)];
  const p = tirerLeMiracle(7, 1, seul, () => ({ tauxDeGenre: 8, talents: [9] }));
  assertEquals([p.especeId, p.niveau, p.sexe, p.talentId], [25, 20, "f", 9]);
  //  SANS TRAITS, le Pokémon arrive quand même : sexe inconnu, pas de
  //  talent. C'est la règle de la rencontre.
  const sans = tirerLeMiracle(7, 1, seul);
  assertEquals([sans.sexe, sans.talentId], ["inconnu", 0]);
});

Deno.test("la nature a sa propre graine : deux messages n'ont pas toujours la même", () => {
  const seul = [entree(25, 100, 20, 20)];
  const natures = new Set(
    Array.from({ length: 60 }, (_, m) => tirerLeMiracle(m, 1, seul).nature),
  );
  assertNotEquals(natures.size, 1);
});
