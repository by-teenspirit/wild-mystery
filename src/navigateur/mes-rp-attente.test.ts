import { assertEquals } from "@std/assert";
import type { LigneDeRp } from "./tableau-des-rp.ts";
import {
  initiales,
  type Lieu,
  lieuDuRp,
  quandEnMots,
  rangerParAttente,
  tonJeu,
  trouveDansLeProjet,
  trouveDansLeRp,
} from "./mes-rp-attente.ts";

const rp = (o: Partial<LigneDeRp> & { sujetId: number }): LigneDeRp => ({
  titre: `RP ${o.sujetId}`,
  forumId: 0,
  forumNom: "",
  reponses: 0,
  dernierLe: null,
  dernierAuteur: "",
  dernierMessage: null,
  extrait: "",
  etat: "en-cours",
  ordre: 0,
  description: "",
  ...o,
});

const LIEUX = new Map<number, Lieu>([
  [34, { forumId: 34, nom: "Montagnes Embrumées", image: "m.jpg", type: "zone" }],
  [5, { forumId: 5, nom: "Phenacit", image: "p.jpg", type: "ville" }],
]);

Deno.test("à toi d'écrire : le plus ancien d'abord ; chez les autres : le plus récent", () => {
  const r = rangerParAttente([
    rp({ sujetId: 1, dernierAuteur: "Erin", dernierLe: "2026-12-24T10:00:00Z" }),
    rp({ sujetId: 2, dernierAuteur: "Noor", dernierLe: "2026-12-20T10:00:00Z" }),
    rp({ sujetId: 3, dernierAuteur: "Jake", dernierLe: "2026-12-21T10:00:00Z" }),
    rp({ sujetId: 4, dernierAuteur: "Jake", dernierLe: "2026-12-25T10:00:00Z" }),
    rp({ sujetId: 5 }),
    rp({ sujetId: 6, etat: "cloture", dernierAuteur: "Erin" }),
    rp({ sujetId: 7, etat: "prevu" }),
    rp({ sujetId: 8, etat: "solo", dernierAuteur: "Arceus" }),
  ], "Jake");
  assertEquals(r.aMoi.map((l) => l.sujetId), [2, 1, 5]);
  assertEquals(r.chezLesAutres.map((l) => l.sujetId), [4, 3]);
  assertEquals(r.reste.cloture.map((l) => l.sujetId), [6]);
  assertEquals(r.reste.prevu.map((l) => l.sujetId), [7]);
  assertEquals(r.reste.solo.map((l) => l.sujetId), [8]);
});

Deno.test("le lieu du forum gagne sur le lieu choisi", () => {
  assertEquals(lieuDuRp({ forumId: 0, lieuChoisi: 5 }, LIEUX)?.nom, "Phenacit");
  assertEquals(lieuDuRp({ forumId: 34, lieuChoisi: 5 }, LIEUX)?.nom, "Montagnes Embrumées");
  assertEquals(lieuDuRp({ forumId: 999 }, LIEUX), null);
});

Deno.test("la recherche lit le titre, le lieu et les partenaires, sans accents", () => {
  const l = rp({ sujetId: 1, titre: "La brume ne lève pas", forumId: 34 });
  assertEquals(trouveDansLeRp(l, "leve", [], LIEUX), true);
  assertEquals(trouveDansLeRp(l, "embrumees", [], LIEUX), true);
  assertEquals(trouveDansLeRp(l, "érin", ["Erin Kavanagh"], LIEUX), true);
  assertEquals(trouveDansLeRp(l, "noor", ["Erin Kavanagh"], LIEUX), false);
  assertEquals(
    trouveDansLeProjet(
      { id: "x", titre: "Un café", lieu: 5, note: "", avec: [] },
      "phena",
      LIEUX,
    ),
    true,
  );
});

Deno.test("ton jeu compte ce que la base sait, et Arceus n'est pas un partenaire", () => {
  const avec: Record<number, string[]> = {
    1: ["Erin Kavanagh", "Arceus"],
    2: ["Erin Kavanagh"],
    3: ["Noor Halim"],
  };
  const j = tonJeu(
    [
      rp({ sujetId: 1, forumId: 34, reponses: 12, etat: "cloture", titre: "Long" }),
      rp({ sujetId: 2, forumId: 34, reponses: 3 }),
      rp({ sujetId: 3, forumId: 5, reponses: 4, etat: "solo" }),
    ],
    (id) => avec[id] ?? [],
    LIEUX,
  );
  assertEquals(j.clotures, 1);
  assertEquals(j.enCours, 2);
  assertEquals(j.partenaires, 2);
  assertEquals(j.partenaireFrequent, { pseudo: "Erin Kavanagh", rp: 2 });
  assertEquals(j.lieuFrequent?.lieu.nom, "Montagnes Embrumées");
  assertEquals(j.lieuFrequent?.rp, 2);
  assertEquals([j.lieuxVisites, j.lieuxEnTout], [2, 2]);
  assertEquals(j.plusLong, { titre: "Long", reponses: 12 });
  assertEquals(j.reponses, 19);
});

Deno.test("sans RP, ton jeu ne dit rien de faux", () => {
  const j = tonJeu([], () => [], LIEUX);
  assertEquals([j.partenaireFrequent, j.lieuFrequent, j.plusLong], [null, null, null]);
});

Deno.test("les initiales et le quand", () => {
  assertEquals(initiales("Erin Kavanagh"), "EK");
  assertEquals(initiales("Arceus"), "A");
  const maintenant = new Date("2026-12-26T12:00:00");
  assertEquals(quandEnMots("2026-12-26T08:00:00", maintenant), "aujourd'hui");
  assertEquals(quandEnMots("2026-12-25T08:00:00", maintenant), "hier");
  assertEquals(quandEnMots("2026-12-20T08:00:00", maintenant), "le 20 décembre");
  assertEquals(quandEnMots("2025-12-20T08:00:00", maintenant), "le 20 décembre 2025");
  assertEquals(quandEnMots(null, maintenant), "");
});

import { tourDuRp, trierLesRp } from "./mes-rp-attente.ts";

Deno.test("« à jour » quand j'ai écrit en dernier, « à répondre » sinon, et rien pour un prévu", () => {
  assertEquals(tourDuRp({ etat: "en-cours", dernierAuteur: "Jake" }, "Jake"), "a-jour");
  assertEquals(tourDuRp({ etat: "en-cours", dernierAuteur: "Erin" }, "Jake"), "a-repondre");
  assertEquals(tourDuRp({ etat: "en-cours", dernierAuteur: "" }, "Jake"), "a-repondre");
  assertEquals(tourDuRp({ etat: "solo", dernierAuteur: "Arceus" }, "Jake"), "a-repondre");
  assertEquals(tourDuRp({ etat: "en-pause", dernierAuteur: "Jake" }, "Jake"), "a-jour");
  assertEquals(tourDuRp({ etat: "prevu", dernierAuteur: "" }, "Jake"), null);
  assertEquals(tourDuRp({ etat: "cloture", dernierAuteur: "Erin" }, "Jake"), null);
});

Deno.test("les tris : de A à Z, dernière réponse récente ou ancienne, les muets à la fin", () => {
  const l = [
    rp({ sujetId: 1, titre: "Été brûlant", dernierLe: "2026-12-20T10:00:00Z" }),
    rp({ sujetId: 2, titre: "aube", dernierLe: "2026-12-24T10:00:00Z" }),
    rp({ sujetId: 3, titre: "Brume" }),
  ];
  assertEquals(trierLesRp(l, "alpha").map((x) => x.sujetId), [2, 3, 1]);
  assertEquals(trierLesRp(l, "recent").map((x) => x.sujetId), [2, 1, 3]);
  assertEquals(trierLesRp(l, "ancien").map((x) => x.sujetId), [1, 2, 3]);
  assertEquals(trierLesRp(l, "defaut").map((x) => x.sujetId), [1, 2, 3]);
});
