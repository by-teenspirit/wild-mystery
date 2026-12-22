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
  compteurDuSejour,
  gainEnClair,
  ligneDePensionnaire,
  lireMesOeufs,
  type Pensionnaire,
  pensionnairesDepuis,
  prochainEnClair,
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

// ────────────────────────────────────────────────────────────────────
//  LA BARRE DU SÉJOUR (18 décembre)
//
//  « L'information qu'on vient chercher tient en trois lignes de gris
//  alignées à droite. » La barre la donne d'un coup d'œil — et elle se
//  calcule ici, avec les mêmes nombres que les phrases d'à côté, pour
//  qu'elle ne puisse pas les contredire.
// ────────────────────────────────────────────────────────────────────

Deno.test("AVANT LE PREMIER NIVEAU, LA BARRE COMPTE LES JOURS", () => {
  const neuf = ligneDePensionnaire({ ...PRIS, jours: 0, niveauxGagnes: 0 }, AULNE);
  assertEquals(neuf.jauge, { quoi: "jours", fait: 0, sur: 10 });
  assertEquals(compteurDuSejour(neuf), "0 / 10 j");
  assertEquals(prochainEnClair(neuf), "premier niveau dans 10 jours");

  //  AU SIXIÈME JOUR, SIX DIXIÈMES : la barre avance tous les jours,
  //  pas seulement quand un niveau tombe. C'est ce qui la rend utile
  //  entre deux paliers.
  const encours = ligneDePensionnaire({ ...PRIS, jours: 6, niveauxGagnes: 0 }, AULNE);
  assertEquals(encours.jauge, { quoi: "jours", fait: 6, sur: 10 });
});

Deno.test("DÈS LE PREMIER NIVEAU, ELLE COMPTE LES NIVEAUX", () => {
  //  L'UNITÉ CHANGE EN COURS DE ROUTE, et c'est voulu : à partir du
  //  premier niveau, la limite qui compte est le plafond, pas la
  //  prochaine échéance.
  const l = ligneDePensionnaire({ ...PRIS, jours: 23, niveauxGagnes: 2 }, AULNE);
  assertEquals(l.jauge, { quoi: "niveaux", fait: 2, sur: 10 });
  assertEquals(compteurDuSejour(l), "2 / 10 niv.");
  assertEquals(prochainEnClair(l), "le prochain dans 7 jours");
});

Deno.test("AU PLAFOND, LA BARRE EST PLEINE ET LE TEMPS NE COMPTE PLUS", () => {
  const l = ligneDePensionnaire({ ...PRIS, jours: 400, niveauxGagnes: 10 }, AULNE);
  assertEquals(l.jauge, { quoi: "niveaux", fait: 10, sur: 10 });
  assertEquals(compteurDuSejour(l), "10 / 10 niv.");
  assertEquals(prochainEnClair(l), "plafond atteint, le temps ne compte plus");
});

Deno.test("UN SÉJOUR PAS ENCORE PRIS N'A PAS DE BARRE", () => {
  //  ── UNE BARRE À ZÉRO MENTIRAIT ──────────────────────────────────
  //
  //  L'horloge part de `accepte_le`, pas du dépôt : chez un gérant
  //  joueur, un Pokémon peut attendre des jours avant d'être pris. Une
  //  barre vide se lit « ça a commencé, il ne s'est rien passé », alors
  //  que rien n'a commencé.
  const l = ligneDePensionnaire({ ...PRIS, acceptePar: null }, AULNE);
  assertEquals(l.jauge, null);
  assertEquals(compteurDuSejour(l), "en attente");
  assertEquals(prochainEnClair(l), "pas encore pris");
});

Deno.test("LA BARRE NE CONTREDIT JAMAIS LA PHRASE D'À CÔTÉ", () => {
  /*  LE DANGER DE DEUX CALCULS : une barre pleine sous « le prochain
      dans 3 jours », ou l'inverse. Les deux sortent des mêmes nombres,
      et cet essai le vérifie sur toute la durée d'un séjour plutôt que
      sur trois cas choisis.  */
  for (let jours = 0; jours <= 120; jours += 1) {
    const gagnes = Math.min(AULNE.plafond, Math.floor(jours / AULNE.joursParNiveau));
    const l = ligneDePensionnaire({ ...PRIS, jours, niveauxGagnes: gagnes }, AULNE);
    const j = l.jauge;
    if (j === null) throw new Error(`jour ${jours} : pas de barre`);
    assertEquals(j.fait <= j.sur, true, `jour ${jours} : ${j.fait} sur ${j.sur}`);
    assertEquals(j.fait >= 0, true, `jour ${jours} : ${j.fait}`);
    //  PLEINE SI ET SEULEMENT SI LE TEMPS NE COMPTE PLUS.
    assertEquals(
      j.fait === j.sur && j.quoi === "niveaux",
      l.auPlafond,
      `jour ${jours} : barre ${j.fait}/${j.sur} contre auPlafond=${l.auPlafond}`,
    );
  }
});

Deno.test("LES ŒUFS SE LISENT, ET CE QU'ON NE COMPREND PAS EST SAUTÉ", () => {
  const lu = lireMesOeufs({
    oeufs: [
      { id: "a1", origine: "sauvage", zoneId: 304, mereEspeceId: null },
      { id: "a2", origine: "elevage", zoneId: null, mereEspeceId: 3 },
      //  SAUTÉS : un bouton qui ne marcherait pas, et une origine qu'on
      //  ne sait pas honorer.
      { id: "", origine: "sauvage", zoneId: 304 },
      { id: "a4", origine: "venu-d-ailleurs" },
      "pas un objet",
    ],
    joursAvantLaProchaine: 4,
  });
  assertEquals(lu.oeufs.map((o) => o.id), ["a1", "a2"]);
  assertEquals(lu.oeufs[0].zoneId, 304);
  assertEquals(lu.oeufs[1].mereEspeceId, 3);
  assertEquals(lu.joursAvantLaProchaine, 4);
});

Deno.test("SANS LAISSEZ-PASSER, UNE LISTE VIDE PLUTÔT QU'UNE ERREUR", () => {
  //  `mes_oeufs` rend `{oeufs: [], peutEclore: false}` à qui n'est pas
  //  reconnu. C'est ce qu'un visiteur doit voir.
  assertEquals(lireMesOeufs({ oeufs: [], peutEclore: false }).oeufs, []);
  assertEquals(lireMesOeufs(null).oeufs, []);
  assertEquals(lireMesOeufs("non").oeufs, []);
});

Deno.test("UN DÉLAI ILLISIBLE VAUT ZÉRO, PAS UN BOUTON ÉTEINT", () => {
  /*  Mieux vaut un refus au journal qu'un bouton éteint à tort, qui
      ferait croire à un délai qui n'existe pas.  */
  assertEquals(lireMesOeufs({ oeufs: [] }).joursAvantLaProchaine, 0);
  assertEquals(
    lireMesOeufs({ oeufs: [], joursAvantLaProchaine: "quatre" }).joursAvantLaProchaine,
    0,
  );
  assertEquals(
    lireMesOeufs({ oeufs: [], joursAvantLaProchaine: -2 }).joursAvantLaProchaine,
    0,
  );
});
