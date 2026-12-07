// ════════════════════════════════════════════════════════════════════
//  src/navigateur/pension.test.ts
//
//  Ce que le tableau du sujet de pension dit, et ce qu'il ne dit pas.
//
//  LES CHIFFRES VIENNENT DE LA BASE, pas d'ici : `pensionnaires_du_sujet`
//  (0106) refait l'arithmétique de `rendre_pension` et un essai de
//  contrat les tient d'accord. Ce qui se mesure ici est la MISE EN
//  PHRASE — et le seul calcul qui reste, « dans combien de jours le
//  prochain », qui n'est écrit nulle part ailleurs.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import {
  gainEnClair,
  ligneDePensionnaire,
  type Pensionnaire,
  pensionnairesDepuis,
  tableauDesPensionnaires,
} from "./pension.ts";

const AULNE = { joursParNiveau: 10, plafond: 10 };

const PRIS: Pensionnaire = {
  pensionId: "dddd1111-0000-0000-0000-0000000000a1",
  pseudo: "Anna",
  especeId: 25,
  espece: "Pikachu",
  surnom: "Pika",
  niveauAuDepot: 12,
  deposeLe: "2026-10-30T10:00:00+00",
  acceptePar: "2026-10-30T11:00:00+00",
  jours: 35,
  niveauxGagnes: 3,
  tarif: 500,
};

Deno.test("une ligne prise dit son séjour, son gain et son niveau", () => {
  const l = ligneDePensionnaire(PRIS, AULNE);
  assertEquals(l.sejour, "35 jours");
  assertEquals(l.niveauxGagnes, 3);
  //  12 + 3 : le niveau qu'il vaudra au retrait.
  assertEquals(l.niveau, 15);
  assertEquals(l.enAttente, false);
});

Deno.test("LE PROCHAIN NIVEAU EST CE QUI RESTE DU PAS, pas le pas entier", () => {
  //  Trente-cinq jours à dix par niveau : trois niveaux pris, et cinq
  //  jours jusqu'au quatrième. Annoncer dix serait annoncer un pas
  //  qui n'a pas commencé.
  assertEquals(ligneDePensionnaire(PRIS, AULNE).joursAvantLeProchain, 5);
  //  Pile sur un multiple : le pas entier, parce qu'on vient de le
  //  gagner.
  assertEquals(
    ligneDePensionnaire({ ...PRIS, jours: 30, niveauxGagnes: 3 }, AULNE)
      .joursAvantLeProchain,
    10,
  );
});

Deno.test("un pas absurde n'annonce rien plutôt qu'un infini", () => {
  //  Le rythme arrive du réseau. À zéro, la division rendrait
  //  `Infinity`, et le tableau dirait « dans Infinity jours ».
  assertEquals(
    ligneDePensionnaire(PRIS, { joursParNiveau: 0, plafond: 10 })
      .joursAvantLeProchain,
    null,
  );
});

Deno.test("UN DÉPÔT QUI ATTEND N'A RIEN GAGNÉ, et le tableau le dit", () => {
  //  Le séjour commence à la PRISE (0065). Trente jours de dépôt sans
  //  prise valent zéro, et `rendre_pension` refuse même de le rendre.
  const l = ligneDePensionnaire(
    { ...PRIS, acceptePar: null, jours: 0, niveauxGagnes: 0 },
    AULNE,
  );
  assertEquals(l.enAttente, true);
  assertEquals(l.sejour, "en attente");
  assertEquals(l.joursAvantLeProchain, null);
  //  ET PAS « 0 niveau » : un zéro à côté de « en attente » se lit
  //  comme un échec plutôt que comme un séjour qui n'a pas commencé.
  assertEquals(gainEnClair(l), "pas encore pris");
});

Deno.test("au plafond, on ne promet plus de suivant", () => {
  const l = ligneDePensionnaire({ ...PRIS, jours: 150, niveauxGagnes: 10 }, AULNE);
  assertEquals(l.auPlafond, true);
  assertEquals(l.joursAvantLeProchain, null);
  assertEquals(gainEnClair(l), "10 niveaux — c'est le plafond");
});

Deno.test("le niveau ne dépasse jamais 100, comme rendre_pension", () => {
  const l = ligneDePensionnaire(
    { ...PRIS, niveauAuDepot: 98, niveauxGagnes: 7 },
    AULNE,
  );
  assertEquals(l.niveau, 100);
  assertEquals(l.auPlafond, true);
});

Deno.test("le singulier est respecté", () => {
  assertEquals(ligneDePensionnaire({ ...PRIS, jours: 1 }, AULNE).sejour, "1 jour");
  assertEquals(ligneDePensionnaire({ ...PRIS, jours: 0 }, AULNE).sejour, "0 jour");
  assertEquals(
    gainEnClair(ligneDePensionnaire({ ...PRIS, jours: 19, niveauxGagnes: 1 }, AULNE)),
    "1 niveau — le suivant dans 1 jour",
  );
});

Deno.test("sans gain encore, on dit quand tombe le premier", () => {
  assertEquals(
    gainEnClair(ligneDePensionnaire({ ...PRIS, jours: 3, niveauxGagnes: 0 }, AULNE)),
    "aucun niveau — le premier dans 7 jours",
  );
});

Deno.test("LE SURNOM EST LE NOM, et l'espèce reste à côté", () => {
  assertEquals(ligneDePensionnaire(PRIS, AULNE).nom, "Pika");
  //  Sans surnom, c'est l'espèce qui sert de nom — et jamais une case
  //  vide.
  const sans = ligneDePensionnaire({ ...PRIS, surnom: "" }, AULNE);
  assertEquals(sans.nom, "Pikachu");
  assertEquals(sans.espece, "Pikachu");
});

// ── CE QUE LA BASE REND, RELU ───────────────────────────────────────

Deno.test("une liste vide reste une liste vide", () => {
  assertEquals(pensionnairesDepuis([]), []);
  assertEquals(pensionnairesDepuis(null), []);
  assertEquals(pensionnairesDepuis("[]"), []);
  assertEquals(pensionnairesDepuis({ pensionnaires: [] }), []);
});

Deno.test("UNE LIGNE QU'ON NE COMPREND PAS EST ÉCARTÉE, pas devinée", () => {
  //  Un tableau à qui il manque une ligne se remarque ; un tableau
  //  avec une ligne inventée ne se remarque pas.
  const lu = pensionnairesDepuis([
    { pensionId: "a1", pseudo: "Anna", especeId: 25, espece: "Pikachu" },
    { pensionId: "", pseudo: "Boris" },
    { pseudo: "Chloé" },
    null,
    "a2",
  ]);
  assertEquals(lu.length, 1);
  assertEquals(lu[0].pseudo, "Anna");
});

Deno.test("les manques prennent une valeur sûre, jamais `undefined`", () => {
  const [l] = pensionnairesDepuis([{ pensionId: "a1", pseudo: "Anna" }]);
  assertEquals(l.surnom, "");
  assertEquals(l.jours, 0);
  assertEquals(l.niveauxGagnes, 0);
  assertEquals(l.acceptePar, null);
  //  Et la mise en phrase tient quand même.
  assertEquals(ligneDePensionnaire(l, AULNE).sejour, "en attente");
});

Deno.test("le tableau garde l'ordre de la base", () => {
  //  Le plus anciennement déposé d'abord — c'est aussi l'ordre dans
  //  lequel le gérant les prendra, `prendre_en_pension` servant le
  //  plus ancien.
  const t = tableauDesPensionnaires(
    [{ ...PRIS, pseudo: "Anna" }, { ...PRIS, pensionId: "b", pseudo: "Boris" }],
    AULNE,
  );
  assertEquals(t.map((l) => l.pseudo), ["Anna", "Boris"]);
});
