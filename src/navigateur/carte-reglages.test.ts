// Les réglages de la carte : ce qui se relit, ce qui se filtre, ce qui
// se compte. Chaque cas est un cas qui peut se tromper en silence.

import { assertEquals } from "@std/assert";
import type { Comptage, Lieu } from "./carte.ts";
import {
  chaleur,
  compteParFiltre,
  estAccessible,
  estNonLu,
  FILTRES,
  garde,
  ilYA,
  initiales,
  joursDepuis,
  motDuFiltre,
  parActivite,
  REGLAGES_PAR_DEFAUT,
  reglagesDepuis,
  sujetsMax,
  texteDesReglages,
} from "./carte-reglages.ts";

const lieu = (forumId: number, type: Lieu["type"], palier?: 1 | 2 | 3): Lieu => ({
  forumId,
  nom: `Lieu ${forumId}`,
  type,
  ...(palier === undefined ? {} : { palier }),
  niveau: "",
  description: "",
  ancre: { x: 0, y: 0 },
});

const VILLE = lieu(14, "ville");
const P1 = lieu(36, "zone", 1);
const P2 = lieu(37, "zone", 2);
const P3 = lieu(103, "zone", 3);
const LIGUE = lieu(65, "ligue", 3);
const TOUS = [VILLE, P1, P2, P3, LIGUE];

const compte = (sujets: number | null): Comptage => ({ sujets, messages: null });

// ── les réglages enregistrés ────────────────────────────────────────

Deno.test("rien d'enregistré : les noms et les nouveaux messages, le reste éteint", () => {
  assertEquals(reglagesDepuis(null), REGLAGES_PAR_DEFAUT);
  assertEquals(REGLAGES_PAR_DEFAUT.noms, true);
  assertEquals(REGLAGES_PAR_DEFAUT.nouveaux, true);
  assertEquals(REGLAGES_PAR_DEFAUT.activite, false);
  assertEquals(REGLAGES_PAR_DEFAUT.qui, false);
  assertEquals(REGLAGES_PAR_DEFAUT.monPalier, false);
  assertEquals(REGLAGES_PAR_DEFAUT.filtre, "tout");
});

Deno.test("ce qu'on enregistre se relit à l'identique", () => {
  const r = {
    filtre: "palier2",
    noms: false,
    nouveaux: false,
    activite: true,
    qui: true,
    monPalier: true,
    vue: "activite",
    tri: "actifs",
  } as const;
  assertEquals(reglagesDepuis(texteDesReglages(r)), r);
});

Deno.test("un champ trafiqué coûte ce champ, pas les autres", () => {
  const lu = reglagesDepuis(
    JSON.stringify({ filtre: "palier9", noms: "oui", activite: true, vue: 3, tri: "actifs" }),
  );
  assertEquals(lu.filtre, "tout");
  assertEquals(lu.noms, true);
  assertEquals(lu.activite, true);
  assertEquals(lu.vue, "lieux");
  assertEquals(lu.tri, "actifs");
});

Deno.test("ce qui n'est pas un objet JSON rend les défauts", () => {
  for (const brut of ["", "{", "null", "[]", "42", '"tout"']) {
    assertEquals(reglagesDepuis(brut), REGLAGES_PAR_DEFAUT, brut);
  }
});

// ── les filtres ─────────────────────────────────────────────────────

Deno.test("« Tout » garde tout, chaque famille ne garde qu'elle", () => {
  assertEquals(TOUS.filter((l) => garde(l, "tout")).length, 5);
  assertEquals(TOUS.filter((l) => garde(l, "ville")), [VILLE]);
  assertEquals(TOUS.filter((l) => garde(l, "palier1")), [P1]);
  assertEquals(TOUS.filter((l) => garde(l, "palier3")), [P3]);
  //  La Ligue a un palier, mais elle reste la Ligue.
  assertEquals(TOUS.filter((l) => garde(l, "ligue")), [LIGUE]);
});

Deno.test("chaque filtre a son mot, « Villes » au pluriel", () => {
  assertEquals(FILTRES.map(motDuFiltre), [
    "Tout",
    "Villes",
    "Palier 1",
    "Palier 2",
    "Palier 3",
    "Ligue",
  ]);
});

Deno.test("le compte de chaque filtre, et pas de filtre qui ne garde rien", () => {
  const n = compteParFiltre([VILLE, VILLE, P1]);
  assertEquals(n.get("tout"), 3);
  assertEquals(n.get("ville"), 2);
  assertEquals(n.get("palier1"), 1);
  assertEquals(n.has("palier2"), false);
  assertEquals(n.has("ligue"), false);
});

// ── l'activité ──────────────────────────────────────────────────────

Deno.test("le plus actif se lit en sujets, et un relevé absent compte pour rien", () => {
  assertEquals(sujetsMax([compte(2), compte(null), compte(6), compte(0)]), 6);
  assertEquals(sujetsMax([]), 0);
});

Deno.test("la teinte se cale sur le plus actif, en quarts", () => {
  assertEquals(chaleur(0, 6), 0);
  assertEquals(chaleur(null, 6), 0);
  assertEquals(chaleur(undefined, 6), 0);
  assertEquals(chaleur(1, 6), 1);
  assertEquals(chaleur(3, 6), 2);
  assertEquals(chaleur(4, 6), 3);
  assertEquals(chaleur(6, 6), 4);
  //  Quand le forum grandit, la même zone pâlit : c'est le but.
  assertEquals(chaleur(6, 60), 1);
  assertEquals(chaleur(5, 0), 0);
});

Deno.test("du plus actif au moins actif, sans les lieux vides, à égalité dans l'ordre", () => {
  const c = new Map<number, Comptage>([
    [14, compte(4)],
    [36, compte(1)],
    [37, compte(4)],
    [103, compte(0)],
  ]);
  assertEquals(parActivite(TOUS, c).map((l) => l.forumId), [14, 37, 36]);
});

// ── ce que le relevé dit d'autre ────────────────────────────────────

Deno.test("l'icône de la ligne dit si c'est lu", () => {
  assertEquals(
    estNonLu("WILD MYSTERY No-new", "https://2img.net/i.postimg.cc/x/no-new.png"),
    false,
  );
  assertEquals(estNonLu("No new posts", ""), false);
  assertEquals(estNonLu("WILD MYSTERY New", "https://2img.net/x/new.png"), true);
  assertEquals(estNonLu("Nouveaux messages", ""), true);
  assertEquals(estNonLu("", ""), false);
  assertEquals(estNonLu("Verrouillé", "locked.png"), false);
});

Deno.test("LES ICÔNES DU FORUM : 33ccpnu4 est du neuf, ydbknr7n du lu (30 décembre)", () => {
  //  Ce que Forumactif sert depuis que les icônes sont des liens courts :
  //  le texte de remplacement est la catégorie suivie du nom du fichier.
  assertEquals(estNonLu("Zones Palier 1 33ccpnu4", "https://tinyurl.com/33ccpnu4"), true);
  assertEquals(estNonLu("Zones Palier 1 Ydbknr7n", "https://tinyurl.com/ydbknr7n"), false);
  //  Et une image dont le nom CONTIENT le code ne compte pas.
  assertEquals(estNonLu("", "https://tinyurl.com/x33ccpnu4x"), false);
});

Deno.test("les initiales sautent les petits mots", () => {
  assertEquals(initiales("Maître du Jeu"), "MJ");
  assertEquals(initiales("Jake Dalziel"), "JD");
  assertEquals(initiales("Arceus"), "A");
  assertEquals(initiales("Émile de la Tour"), "ÉT");
  assertEquals(initiales("teenspirit"), "T");
  assertEquals(initiales(""), "");
});

Deno.test("une ville est ouverte, une zone demande son palier", () => {
  assertEquals(estAccessible(VILLE, 1), true);
  assertEquals(estAccessible(P1, 1), true);
  assertEquals(estAccessible(P2, 1), false);
  assertEquals(estAccessible(P2, 2), true);
  assertEquals(estAccessible(LIGUE, 2), false);
  assertEquals(estAccessible(LIGUE, 3), true);
  assertEquals(estAccessible(lieu(1, "zone"), 1), true);
});

const LE_22 = new Date(2026, 11, 22, 15, 0);

Deno.test("la date d'un dernier message se lit dans les trois formes du forum", () => {
  assertEquals(joursDepuis("Mer 9 Déc 2026 - 16:08", LE_22), 13);
  assertEquals(joursDepuis("Aujourd'hui à 12:35", LE_22), 0);
  assertEquals(joursDepuis("Hier à 9:02", LE_22), 1);
  assertEquals(joursDepuis("Sam 28 Nov 2020 - 19:25", LE_22), 2215);
  assertEquals(joursDepuis("Lun 9 Nov 2026 - 12:23", LE_22), 43);
  assertEquals(joursDepuis("Jeu 1 Janv 2026 - 8:00", LE_22), 355);
  assertEquals(joursDepuis("Dim 2 Août 2026 - 8:00", LE_22), 142);
});

Deno.test("une date qu'on ne sait pas lire ne vaut rien, plutôt qu'un âge faux", () => {
  assertEquals(joursDepuis("", LE_22), null);
  assertEquals(joursDepuis(undefined, LE_22), null);
  assertEquals(joursDepuis("9 Brumaire 2026", LE_22), null);
});

Deno.test("l'âge se dit en court", () => {
  assertEquals(ilYA(0), "aujourd'hui");
  assertEquals(ilYA(1), "hier");
  assertEquals(ilYA(4), "il y a 4 j");
  assertEquals(ilYA(13), "il y a 13 j");
  assertEquals(ilYA(21), "il y a 3 sem.");
  assertEquals(ilYA(90), "il y a 3 mois");
  assertEquals(ilYA(400), "il y a 1 an");
  assertEquals(ilYA(2215), "il y a 6 ans");
});
