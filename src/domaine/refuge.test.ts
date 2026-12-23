import { assertEquals, assertNotEquals, assertThrows } from "@std/assert";
import {
  bornesDuNiveau,
  ecrireLaDemande,
  lireLaDemande,
  moisDit,
  PAR_PALIER,
  RefugeTropPetit,
  tirerLAdoption,
  tirerLesOffres,
} from "./refuge.ts";
import type { TableDeZone } from "./miracle.ts";

const OFFRE = "0c1f5ab2-1d2e-4f3a-8b9c-0d1e2f3a4b5c";

Deno.test("LE MARQUEUR SE RELIT TEL QU'IL S'ÉCRIT", () => {
  const d = { offreId: OFFRE, especeId: 140, palier: 2 as const };
  assertEquals(lireLaDemande(`Je l'adopte !<br>${ecrireLaDemande(d)}`), d);
  assertEquals(lireLaDemande(`[[WM-REFUGE:${OFFRE.toUpperCase()},140,2]]`), d);
});

Deno.test("SANS MARQUEUR, RIEN ; UN MARQUEUR ABÎMÉ EST ILLISIBLE", () => {
  assertEquals(lireLaDemande("Bonjour"), null);
  for (
    const m of [
      "[[WM-REFUGE:]]",
      "[[WM-REFUGE:pas-un-uuid,140,1]]",
      `[[WM-REFUGE:${OFFRE},abc,1]]`,
      `[[WM-REFUGE:${OFFRE},0,1]]`,
      `[[WM-REFUGE:${OFFRE},140,4]]`,
      `[[WM-REFUGE:${OFFRE},140]]`,
    ]
  ) assertEquals(lireLaDemande(m), "illisible", m);
});

const ZONES: TableDeZone[] = [
  {
    palier: 1,
    table: [
      { especeId: 10, pourcentage: 60, niveauMin: 2, niveauMax: 6, rarete: "commun" },
      { especeId: 20, pourcentage: 40, niveauMin: 8, niveauMax: 12, rarete: "commun" },
    ],
  },
  {
    palier: 2,
    table: [{ especeId: 30, pourcentage: 100, niveauMin: 20, niveauMax: 30, rarete: "commun" }],
  },
  {
    palier: 3,
    table: [
      { especeId: 10, pourcentage: 50, niveauMin: 40, niveauMax: 45, rarete: "commun" },
      { especeId: 40, pourcentage: 50, niveauMin: 36, niveauMax: 60, rarete: "rare" },
    ],
  },
];

Deno.test("LE NIVEAU : LA ZONE DU PALIER, SINON UNE AUTRE ZONE, SINON LE PALIER", () => {
  assertEquals(bornesDuNiveau(ZONES, 10, 3), { min: 40, max: 45 });
  assertEquals(bornesDuNiveau(ZONES, 10, 1), { min: 2, max: 6 });
  assertEquals(bornesDuNiveau(ZONES, 30, 1), { min: 20, max: 30 });
  assertEquals(bornesDuNiveau(ZONES, 40, 2), { min: 36, max: 60 });
  assertEquals(bornesDuNiveau(ZONES, 999, 1), { min: 2, max: 12 });
  assertEquals(bornesDuNiveau(ZONES, 999, 3), { min: 36, max: 60 });
  assertEquals(bornesDuNiveau([], 999, 2), { min: 1, max: 1 });
});

const ESPECES = Array.from({ length: 40 }, (_, i) => i + 1);
const PRIX = { 1: 150, 2: 250, 3: 350 } as const;

Deno.test("HUIT PAR PALIER, AU PRIX DU PALIER, SANS ESPÈCE EN DOUBLE", () => {
  const o = tirerLesOffres("2026-12-01", ESPECES, ZONES, PRIX);
  assertEquals(o.length, PAR_PALIER * 3);
  for (const p of [1, 2, 3] as const) {
    const siennes = o.filter((x) => x.palier === p);
    assertEquals(siennes.map((x) => x.rang), [1, 2, 3, 4, 5, 6, 7, 8]);
    assertEquals(new Set(siennes.map((x) => x.prix)), new Set([PRIX[p]]));
  }
  assertEquals(new Set(o.map((x) => x.especeId)).size, o.length);
  for (const x of o) {
    const b = bornesDuNiveau(ZONES, x.especeId, x.palier);
    assertEquals(x.niveau >= b.min && x.niveau <= b.max, true, JSON.stringify(x));
  }
});

Deno.test("LE MÊME MOIS DONNE LES MÊMES ; UN AUTRE MOIS, D'AUTRES", () => {
  const a = tirerLesOffres("2026-12-01", ESPECES, ZONES, PRIX);
  assertEquals(tirerLesOffres("2026-12-01", [...ESPECES].reverse(), ZONES, PRIX), a);
  assertNotEquals(tirerLesOffres("2027-01-01", ESPECES, ZONES, PRIX), a);
});

Deno.test("TROP PEU D'ESPÈCES : ON LE DIT, ON N'EN DONNE PAS MOINS", () => {
  assertThrows(() => tirerLesOffres("2026-12-01", [1, 2, 3, 3], ZONES, PRIX), RefugeTropPetit);
});

Deno.test("L'ADOPTION TIRE SEXE, ÉCLAT, TALENT ET NATURE, FIGÉS AU MESSAGE", () => {
  const traits = () => ({ tauxDeGenre: 8, talents: [65] });
  const a = tirerLAdoption(15900, 4, traits);
  assertEquals(a, tirerLAdoption(15900, 4, traits));
  assertEquals(a.sexe, "f");
  assertEquals(a.talentId, 65);
  assertEquals(typeof a.nature, "string");
  assertEquals(typeof tirerLAdoption(15901, 4).chromatique, "boolean");
});

Deno.test("LE MOIS SE DIT EN TOUTES LETTRES", () => {
  assertEquals(moisDit("2026-12-01"), "décembre");
  assertEquals(moisDit("2027-01-01"), "janvier");
  assertEquals(moisDit("n'importe quoi"), "ce mois-ci");
});
