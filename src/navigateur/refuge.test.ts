import { assertEquals } from "@std/assert";
import {
  avecLaDemande,
  empechement,
  erreurPour,
  lireLeRefuge,
  lireMonRefuge,
  moisDit,
  type OffreDeLaPage,
  offreDeLaReponse,
  pourquoiPas,
  sansLaDemande,
} from "./refuge.ts";

const ID = "0c1f5ab2-1d2e-4f3a-8b9c-0d1e2f3a4b5c";
const BRUT = {
  id: ID,
  palier: 2,
  especeId: 4,
  espece: "Salamèche",
  niveau: 22,
  prix: 250,
  adoptee: false,
  adopteePar: null,
};
const O: OffreDeLaPage = { ...BRUT, palier: 2 };

Deno.test("LE REFUGE SE RELIT ; UNE OFFRE ABÎMÉE EST LAISSÉE DE CÔTÉ", () => {
  assertEquals(
    lireLeRefuge({
      mois: "2026-12-01",
      offres: [BRUT, { ...BRUT, palier: 4 }, null, {
        ...BRUT,
        id: "x",
        adoptee: true,
        adopteePar: "Anna",
      }],
    }),
    {
      mois: "2026-12-01",
      offres: [O, { ...O, id: "x", adoptee: true, adopteePar: "Anna" }],
    },
  );
  assertEquals(lireLeRefuge(null), null);
  assertEquals(lireLeRefuge({ mois: 3, offres: [] }), null);
  assertEquals(moisDit("2026-12-01"), "décembre");
});

Deno.test("MON REFUGE SE RELIT", () => {
  assertEquals(lireMonRefuge({ palier: 2, pokedollars: 300, adopteCeMois: true }), {
    palier: 2,
    pokedollars: 300,
    adopteCeMois: true,
  });
  assertEquals(lireMonRefuge(null), null);
  assertEquals(lireMonRefuge({ palier: 5, pokedollars: 3 }), null);
});

Deno.test("CE QUI EMPÊCHE, DANS L'ORDRE OÙ LA BASE REFUSE, ET LES MOTS POUR LE DIRE", () => {
  const moi = { palier: 2 as const, pokedollars: 300, adopteCeMois: false };
  assertEquals(empechement(O, moi), null);
  assertEquals(pourquoiPas(O, null), "niv. 22 · 250 ₽");

  const prise = { ...O, adoptee: true, adopteePar: "Anna" };
  assertEquals(empechement(prise, { ...moi, palier: 1 }), "ADOPTEE");
  assertEquals(pourquoiPas(prise, "ADOPTEE"), "adopté par Anna");
  assertEquals(pourquoiPas({ ...prise, adopteePar: null }, "ADOPTEE"), "adopté");
  assertEquals(erreurPour(prise, "ADOPTEE", moi), "Salamèche a déjà été adopté par Anna.");
  assertEquals(
    erreurPour({ ...prise, adopteePar: null }, "ADOPTEE", moi),
    "Salamèche a déjà été adopté.",
  );

  assertEquals(empechement(O, { ...moi, palier: 1 }), "PALIER");
  assertEquals(pourquoiPas(O, "PALIER"), "palier 2");
  assertEquals(
    erreurPour(O, "PALIER", { ...moi, palier: 1 }),
    "Salamèche attend un dresseur du palier 2 : tu es au palier 1.",
  );

  assertEquals(empechement(O, { ...moi, adopteCeMois: true, pokedollars: 0 }), "DEJA");
  assertEquals(pourquoiPas(O, "DEJA"), "niv. 22 · 250 ₽");
  assertEquals(
    erreurPour(O, "DEJA", moi),
    "Tu as déjà adopté ce mois-ci : reviens le mois prochain.",
  );

  assertEquals(empechement(O, { ...moi, pokedollars: 100 }), "ARGENT");
  assertEquals(pourquoiPas(O, "ARGENT"), "250 ₽ · trop cher");
  assertEquals(
    erreurPour(O, "ARGENT", { ...moi, pokedollars: 100 }),
    "Salamèche coûte 250 ₽, et tu as 100 ₽.",
  );
});

Deno.test("LA DEMANDE S'ÉCRIT, SE REMPLACE ET SE RELIT", () => {
  const une = avecLaDemande("Il est trop mignon !", O);
  assertEquals(
    une,
    `Il est trop mignon !\n\nJ'adopte Salamèche au refuge.\n[[WM-REFUGE:${ID},4,2]]`,
  );
  assertEquals(offreDeLaReponse(une), ID);
  const autre = avecLaDemande(une, {
    ...O,
    id: "1c1f5ab2-1d2e-4f3a-8b9c-0d1e2f3a4b5c",
    espece: "Carapuce",
    especeId: 7,
  });
  assertEquals((autre.match(/WM-REFUGE/g) ?? []).length, 1);
  assertEquals(autre.includes("Salamèche"), false);
  assertEquals(autre.startsWith("Il est trop mignon !"), true);
  assertEquals(avecLaDemande("", O), `J'adopte Salamèche au refuge.\n[[WM-REFUGE:${ID},4,2]]`);
  assertEquals(sansLaDemande(une), "Il est trop mignon !");
  assertEquals(offreDeLaReponse("rien"), null);
  assertEquals(offreDeLaReponse("[[WM-REFUGE:abîmé]]"), null);
});
