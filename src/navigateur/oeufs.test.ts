import { assertEquals } from "../../vendoreur/std-assert/mod.ts";
import {
  AUCUN_OEUF,
  lireMesOeufs,
  nomDansLaDemande,
  nomsDeZones,
  type OeufDuJoueur,
  pourquoiPasEncore,
  provenanceDeLOeuf,
  titreDeLOeuf,
  trouveLe,
} from "./oeufs.ts";

const ID = "b79b60a1-ac25-44b8-8716-b182052afb91";
const NOMS = {
  zone: (id: number) => (id === 9 ? "Forêt Marécageuse" : null),
  espece: (id: number) => (id === 25 ? "Pikachu" : null),
};
const sauvage: OeufDuJoueur = {
  id: ID,
  origine: "sauvage",
  zoneId: 9,
  mereEspeceId: null,
  trouveLe: "2026-12-22T19:06:24Z",
};
const elevage: OeufDuJoueur = {
  ...sauvage,
  origine: "elevage",
  zoneId: null,
  mereEspeceId: 25,
};
const mystere: OeufDuJoueur = { ...sauvage, origine: "mystere", zoneId: null };

Deno.test("la réponse de mes_oeufs se relit", () => {
  const mes = lireMesOeufs({
    oeufs: [{
      id: ID.toUpperCase(),
      origine: "sauvage",
      zoneId: 9,
      mereEspeceId: null,
      trouveLe: "2026-12-22T19:06:24Z",
    }],
    peutEclore: true,
    joursAvantLaProchaine: 0,
  });
  assertEquals(mes.oeufs.length, 1);
  assertEquals(mes.oeufs[0].id, ID);
  assertEquals(mes.peutEclore, true);
});

Deno.test("UN ŒUF ILLISIBLE EST LAISSÉ, LES AUTRES RESTENT", () => {
  const mes = lireMesOeufs({
    oeufs: [{ id: "pas-un-uuid", origine: "sauvage" }, { id: ID, origine: "dragon" }, {
      id: ID,
      origine: "mystere",
    }],
  });
  assertEquals(mes.oeufs.map((o) => o.origine), ["mystere"]);
  assertEquals(mes.peutEclore, false);
});

Deno.test("une réponse absente donne aucun œuf", () => {
  assertEquals(lireMesOeufs(null), AUCUN_OEUF);
  assertEquals(lireMesOeufs("panne"), AUCUN_OEUF);
});

Deno.test("le titre et la provenance de chaque sorte d'œuf", () => {
  assertEquals(titreDeLOeuf(sauvage), "Œuf sauvage");
  assertEquals(provenanceDeLOeuf(sauvage, NOMS), "Forêt Marécageuse");
  assertEquals(provenanceDeLOeuf(elevage, NOMS), "Mère : Pikachu");
  assertEquals(provenanceDeLOeuf(mystere, NOMS), null);
  assertEquals(provenanceDeLOeuf({ ...sauvage, zoneId: 77 }, NOMS), null);
});

Deno.test("LA DEMANDE NOMME L'ŒUF, puisqu'il n'a pas de nom", () => {
  assertEquals(nomDansLaDemande(sauvage, NOMS), "mon œuf sauvage (Forêt Marécageuse)");
  assertEquals(nomDansLaDemande(elevage, NOMS), "mon œuf d'élevage (Pikachu)");
  assertEquals(nomDansLaDemande(mystere, NOMS), "mon œuf mystère");
  assertEquals(nomDansLaDemande({ ...sauvage, zoneId: 77 }, NOMS), "mon œuf sauvage");
});

Deno.test("UN PAR SEMAINE : le délai se dit", () => {
  const semaine = { oeufs: [sauvage], peutEclore: false, joursAvantLaProchaine: 3 };
  assertEquals(pourquoiPasEncore(sauvage, semaine), "Prochaine éclosion dans 3 jours.");
  assertEquals(
    pourquoiPasEncore(sauvage, { ...semaine, joursAvantLaProchaine: 1 }),
    "Prochaine éclosion demain.",
  );
  assertEquals(pourquoiPasEncore(sauvage, { ...semaine, peutEclore: true }), null);
});

Deno.test("L'ŒUF MYSTÈRE N'A PAS DE BOUTON, la relève ne saurait pas quoi en faire", () => {
  const libre = { oeufs: [mystere], peutEclore: true, joursAvantLaProchaine: 0 };
  assertEquals(pourquoiPasEncore(mystere, libre), "Pas encore d'éclosion pour un œuf mystère.");
});

Deno.test("la date de découverte, et rien si elle est illisible", () => {
  assertEquals(trouveLe(sauvage), "Trouvé le 22 déc.");
  assertEquals(trouveLe({ ...sauvage, trouveLe: "hier" }), null);
  assertEquals(trouveLe({ ...sauvage, trouveLe: null }), null);
});

Deno.test("LES NOMS DE ZONES SE LISENT DANS LE VRAI data/zones.json", async () => {
  const brut = JSON.parse(
    await Deno.readTextFile(new URL("../../data/zones.json", import.meta.url)),
  );
  const noms = nomsDeZones(brut);
  assertEquals(noms.get(9), "Forêt Marécageuse");
  assertEquals(noms.size >= 17, true);
  assertEquals(nomsDeZones(null).size, 0);
});

Deno.test("UN ŒUF DE BRÈCHE DIT SA RÉGION, pas la zone (0193)", () => {
  const [o] = lireMesOeufs({ oeufs: [{ ...sauvage, region: "galar" }] }).oeufs;
  assertEquals(provenanceDeLOeuf(o, NOMS), "Brèche vers Galar");
  assertEquals(nomDansLaDemande(o, NOMS), "mon œuf sauvage (brèche vers Galar)");
  assertEquals(
    lireMesOeufs({ oeufs: [{ ...sauvage, region: "kanto" }] }).oeufs[0].region,
    undefined,
  );
});
