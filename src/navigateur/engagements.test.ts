import { assertEquals } from "@std/assert";
import {
  type Engagement,
  engagementsDepuis,
  libres,
  lignesDuSujet,
  listeDesSujets,
  manquera,
  nomDuSujet,
  phraseDuSujet,
  phrasesDuSac,
} from "./engagements.ts";

const MONT = { sujetId: 1040, quantite: 1, titre: "Au sommet du Mont", zone: "Mont Bataille" };
const FORET = { sujetId: 1052, quantite: 2, titre: "", zone: "Forêt d'Émeraude" };
const NU = { sujetId: 1060, quantite: 1, titre: "", zone: "" };

const BALL: Engagement = { objetId: 4, enSac: 1, engage: 3, sujets: [MONT, FORET] };
const POTION: Engagement = { objetId: 17, enSac: 5, engage: 1, sujets: [MONT] };
const BAIE: Engagement = { objetId: 30, enSac: 2, engage: 2, sujets: [MONT, NU] };

const carte = (...e: Engagement[]) => new Map(e.map((x) => [x.objetId, x]));

Deno.test("la réponse de la base se lit telle quelle", () => {
  const lu = engagementsDepuis({ objets: [BALL, POTION] });
  assertEquals(lu, carte(BALL, POTION));
});

Deno.test("RIEN À MONTRER rend null : compte inconnu, réponse illisible", () => {
  for (const brut of [null, undefined, "x", 3, {}, { objets: "non" }]) {
    assertEquals(engagementsDepuis(brut), null, JSON.stringify(brut ?? null));
  }
});

Deno.test("UNE LIGNE ABÎMÉE EST SAUTÉE, pas toute la liste", () => {
  const lu = engagementsDepuis({
    objets: [
      { objetId: "4", enSac: 1, engage: 1, sujets: [MONT] },
      { objetId: 5, enSac: -1, engage: 1, sujets: [MONT] },
      { objetId: 6, enSac: 0, engage: 0, sujets: [MONT] },
      { objetId: 7, enSac: 0, engage: 1, sujets: [{ sujetId: 0, quantite: 1 }] },
      null,
      POTION,
    ],
  });
  assertEquals([...(lu?.keys() ?? [])], [17]);
});

Deno.test("un titre ou une zone absents deviennent des chaînes vides", () => {
  const lu = engagementsDepuis({
    objets: [{ objetId: 9, enSac: 0, engage: 1, sujets: [{ sujetId: 3, quantite: 1 }] }],
  });
  assertEquals(lu?.get(9)?.sujets, [{ sujetId: 3, quantite: 1, titre: "", zone: "" }]);
});

Deno.test("ce qui manquera et ce qui reste libre", () => {
  assertEquals([manquera(BALL), libres(BALL)], [2, 0]);
  assertEquals([manquera(POTION), libres(POTION)], [0, 4]);
  assertEquals([manquera(BAIE), libres(BAIE)], [0, 0]);
});

Deno.test("le nom d'un sujet : son titre, sinon sa zone, sinon son numéro", () => {
  assertEquals([nomDuSujet(MONT), nomDuSujet(FORET), nomDuSujet(NU)], [
    "Au sommet du Mont",
    "Forêt d'Émeraude",
    "sujet n° 1060",
  ]);
  assertEquals(listeDesSujets([MONT, FORET]), "Au sommet du Mont ×1 · Forêt d'Émeraude ×2");
});

Deno.test("LA FICHE DU SAC dit l'engagement, puis le manque ou ce qui reste", () => {
  assertEquals(phrasesDuSac(undefined), []);
  assertEquals(phrasesDuSac(BALL), [
    "Engagé dans tes sujets ouverts : 3.",
    "Il en manquera 2 : la première clôture prendra ce qu'il y a, les suivantes attendront un rachat.",
  ]);
  assertEquals(phrasesDuSac(POTION), ["Engagé dans tes sujets ouverts : 1.", "Libres : 4."]);
});

Deno.test("L'ENCART DU SUJET ne garde que ce qui est engagé ailleurs ou manquera", () => {
  const lignes = lignesDuSujet(carte(BALL, POTION, BAIE), MONT.sujetId);
  //  La Potion n'est engagée qu'ici, et il y en a assez : elle ne sort
  //  pas. La Ball manquera : elle passe en tête.
  assertEquals(lignes.map((l) => [l.objetId, l.ici, l.ailleurs.length, l.manquera]), [
    [4, 1, 1, 2],
    [30, 1, 1, 0],
  ]);
});

Deno.test("un sujet qui n'engage rien n'a pas d'encart", () => {
  assertEquals(lignesDuSujet(carte(BALL, POTION), 9999), []);
});

Deno.test("un objet engagé ici seul mais qui manquera sort quand même", () => {
  const seul: Engagement = {
    objetId: 8,
    enSac: 0,
    engage: 2,
    sujets: [{ ...MONT, quantite: 2 }],
  };
  assertEquals(lignesDuSujet(carte(seul), MONT.sujetId).map((l) => l.manquera), [2]);
});

Deno.test("LA PHRASE DE L'ENCART", () => {
  const [ball, baie] = lignesDuSujet(carte(BALL, BAIE), MONT.sujetId);
  assertEquals(
    phraseDuSujet(ball, "Hyper Ball"),
    "Hyper Ball : 1 ici · Forêt d'Émeraude ×2 ailleurs · 1 dans ton sac. Il en manquera 2 : la première clôture prendra ce qu'il y a, les suivantes attendront un rachat.",
  );
  assertEquals(
    phraseDuSujet(baie, "Baie Oran"),
    "Baie Oran : 1 ici · sujet n° 1060 ×1 ailleurs · 2 dans ton sac.",
  );
});
