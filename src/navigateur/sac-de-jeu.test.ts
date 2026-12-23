import { assertEquals } from "@std/assert";
import type { ObjetDuCatalogue, SectionDuSac } from "./carnet.ts";
import {
  casesVides,
  jaugeDuSac,
  legendeDuSac,
  lignesDeLOnglet,
  marqueDeLaFamille,
  ongletsDuSac,
  ongletVoisin,
  soldeDuSac,
  TOUT,
} from "./sac-de-jeu.ts";

const objet = (id: number, nom: string, famille: string): ObjetDuCatalogue => ({
  id,
  slug: "",
  nom,
  famille,
});

const SECTIONS: SectionDuSac[] = [
  {
    famille: "ball",
    titre: "Pour attraper",
    lignes: [
      { objet: objet(1, "Poké Ball", "ball"), quantite: 10 },
      { objet: objet(2, "Super Ball", "ball"), quantite: 1 },
    ],
  },
  {
    famille: "soin",
    titre: "Pour soigner",
    lignes: [{ objet: objet(3, "Potion", "soin"), quantite: 3 }],
  },
  {
    famille: "fossile",
    titre: "Les fossiles",
    lignes: [{ objet: objet(4, "Fossile Plume", "fossile"), quantite: 1 }],
  },
];

Deno.test("LES ONGLETS : Tout, puis chaque poche du jeu, même vide", () => {
  const o = ongletsDuSac(SECTIONS);
  assertEquals(o.map((x) => `${x.mot}:${x.n}`), [
    "Tout:4",
    "Attraper:2",
    "Soigner:1",
    "Statuts:0",
    "Ranimer:0",
    "Cailloux:0",
    "À tenir:0",
    "CT:0",
    "Fossiles:1",
  ]);
});

Deno.test("« Hors catalogue » n'est un onglet que s'il y a quelque chose dedans", () => {
  const avec = [...SECTIONS, {
    famille: "inconnu",
    titre: "Pas encore au catalogue",
    lignes: [{ objet: objet(9, "Objet n° 9", "inconnu"), quantite: 1 }],
  }];
  assertEquals(ongletsDuSac(avec).at(-1), { cle: "inconnu", mot: "Hors catalogue", n: 1 });
  assertEquals(ongletsDuSac(SECTIONS).some((o) => o.cle === "inconnu"), false);
});

Deno.test("un onglet montre sa poche ; « Tout » montre tout, dans l'ordre des poches", () => {
  assertEquals(lignesDeLOnglet(SECTIONS, TOUT).map((l) => l.objet.nom), [
    "Poké Ball",
    "Super Ball",
    "Potion",
    "Fossile Plume",
  ]);
  assertEquals(lignesDeLOnglet(SECTIONS, "soin").map((l) => l.objet.nom), ["Potion"]);
  assertEquals(lignesDeLOnglet(SECTIONS, "ct"), []);
});

Deno.test("LES FLÈCHES SAUTENT LES POCHES VIDES, et le tour reboucle", () => {
  const o = ongletsDuSac(SECTIONS);
  assertEquals(ongletVoisin(o, TOUT, 1), "ball");
  assertEquals(ongletVoisin(o, "soin", 1), "fossile");
  assertEquals(ongletVoisin(o, "fossile", 1), TOUT);
  assertEquals(ongletVoisin(o, TOUT, -1), "fossile");
  assertEquals(ongletVoisin(o, "inconnue", 1), "ball");
  assertEquals(ongletVoisin([{ cle: TOUT, mot: "Tout", n: 0 }], TOUT, 1), TOUT);
});

Deno.test("LA GRILLE VA AU BOUT DE SA LIGNE, et fait au moins quatre lignes", () => {
  assertEquals(casesVides(10, 5), 10);
  assertEquals(casesVides(0, 5), 20);
  assertEquals(casesVides(23, 5), 2);
  assertEquals(casesVides(25, 5), 0);
  assertEquals(casesVides(3, 0), 1);
  assertEquals(casesVides(3, 4, 1), 1);
});

Deno.test("UNE MARQUE PAR POCHE, en forme ; les soins partagent la leur", () => {
  assertEquals(marqueDeLaFamille("ball").forme, "rond");
  assertEquals(marqueDeLaFamille("statut"), marqueDeLaFamille("soin"));
  assertEquals(marqueDeLaFamille("zzz"), { forme: "point", mot: "hors catalogue" });
  assertEquals(
    legendeDuSac([
      ...lignesDeLOnglet(SECTIONS, TOUT),
      { objet: objet(5, "Antidote", "statut"), quantite: 1 },
    ]).map((m) => m.mot),
    ["attraper", "soigner", "fossile"],
  );
});

Deno.test("LA JAUGE : tout libre sans engagement, engagé et libre, ou ce qui manquera", () => {
  assertEquals(jaugeDuSac(10, undefined), {
    engagees: 0,
    libres: 10,
    manque: 0,
    part: 0,
    texte: "10 libres",
  });
  assertEquals(jaugeDuSac(1, undefined).texte, "1 libre");
  const une = { objetId: 1, enSac: 10, engage: 1, sujets: [] };
  assertEquals(jaugeDuSac(10, une), {
    engagees: 1,
    libres: 9,
    manque: 0,
    part: 0.1,
    texte: "1 engagé · 9 libres",
  });
  const trop = { objetId: 1, enSac: 4, engage: 6, sujets: [] };
  assertEquals(jaugeDuSac(4, trop), {
    engagees: 4,
    libres: 0,
    manque: 2,
    part: 1,
    texte: "4 engagés · il en manquera 2",
  });
  assertEquals(jaugeDuSac(0, trop).libres, 0);
  assertEquals(
    jaugeDuSac(2, { objetId: 1, enSac: 2, engage: 1, sujets: [] }).texte,
    "1 engagé · 1 libre",
  );
});

Deno.test("le solde", () => {
  assertEquals(soldeDuSac(1335, 10), "1\u202f335 ₽ · 10 objets");
  assertEquals(soldeDuSac(0, 1), "0 ₽ · 1 objet");
});
