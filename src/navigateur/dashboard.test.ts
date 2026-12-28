import { assertEquals } from "@std/assert";
import type { Arene, PokemonDuCarnet } from "./carnet.ts";
import {
  ceQuiAttend,
  leJour,
  leProchainDefi,
  lesDefis,
  partVersLeSuivant,
  prochainNiveauEnPension,
  quandEnMots,
} from "./dashboard.ts";
import { lireLesEvolutions } from "./evolutions.ts";

Deno.test("la jauge va du seuil du niveau à celui du suivant", () => {
  assertEquals(partVersLeSuivant(1, 0), 0);
  assertEquals(partVersLeSuivant(1, 150), 50);
  assertEquals(partVersLeSuivant(10, 5500), 0);
  assertEquals(partVersLeSuivant(10, 6050), 50);
  //  Un niveau donné par le staff ou un Super Bonbon laisse l'expérience
  //  en dessous du seuil : la jauge est vide, pas négative.
  assertEquals(partVersLeSuivant(10, 0), 0);
  assertEquals(partVersLeSuivant(10, 99999), 100);
});

Deno.test("PAS DE JAUGE AU NIVEAU 100, ni sur un chiffre illisible", () => {
  assertEquals(partVersLeSuivant(100, 505000), null);
  assertEquals(partVersLeSuivant(0, 0), null);
  assertEquals(partVersLeSuivant(12.5, 0), null);
  assertEquals(partVersLeSuivant(12, Number.NaN), null);
});

Deno.test("la pension dit le prochain niveau et son jour", () => {
  const s = { deposeLe: "2026-12-12T10:00:00Z", niveauAuDepot: 22 };
  const p = prochainNiveauEnPension(s, new Date("2026-12-27T10:00:00Z"));
  assertEquals([p?.niveau, p?.gagnes], [24, 1]);
  assertEquals(p?.le.toISOString(), "2027-01-01T10:00:00.000Z");
});

Deno.test("elle se tait au plafond de dix niveaux, au niveau 100 et sans date", () => {
  const le = new Date("2026-12-27T10:00:00Z");
  assertEquals(
    prochainNiveauEnPension({ deposeLe: "2026-08-01T10:00:00Z", niveauAuDepot: 5 }, le),
    null,
  );
  assertEquals(
    prochainNiveauEnPension({ deposeLe: "2026-12-26T10:00:00Z", niveauAuDepot: 100 }, le),
    null,
  );
  assertEquals(prochainNiveauEnPension({ deposeLe: "hier", niveauAuDepot: 5 }, le), null);
});

const ARENES: Arene[] = [
  { nom: "Arène Feu", slug: "feu", type: "feu", ville: "", genre: "arene", niveau: 15 },
  {
    nom: "Colosseum de Targare",
    slug: "electrik",
    type: "",
    ville: "",
    genre: "colosseum",
    niveau: 18,
  },
  {
    nom: "Arène Eau",
    slug: "eau",
    type: "",
    ville: "",
    genre: "arene",
    niveau: 10,
    forum: "/f1",
  },
  { nom: "Arène Neuve", slug: "neuve", type: "", ville: "", genre: "arene" },
];

Deno.test("LES DÉFIS SONT DANS L'ORDRE DES NIVEAUX, colosseums mêlés", () => {
  const d = lesDefis([{ arene: "Arène Eau", obtenuLe: "2026-10-01" }], ARENES);
  assertEquals(d.map((x) => x.court), ["Eau", "Feu", "Targare", "Neuve"]);
  assertEquals(d.map((x) => x.niveau), [10, 15, 18, null]);
  assertEquals(leProchainDefi(d)?.nom, "Arène Feu");
  assertEquals(d[0].forum, "/f1");
});

Deno.test("quand tout est gagné, il n'y a plus de prochain défi", () => {
  const tous = ARENES.map((a) => ({ arene: a.nom, obtenuLe: "2026-10-01" }));
  assertEquals(leProchainDefi(lesDefis(tous, ARENES)), null);
});

const pok = (p: Partial<PokemonDuCarnet>): PokemonDuCarnet => ({
  id: "p1",
  especeId: 7,
  surnom: null,
  niveau: 21,
  xp: 0,
  sexe: null,
  obscur: false,
  etoiles: null,
  emplacement: "equipe",
  boite: 0,
  place: 1,
  captureLe: null,
  captureDans: null,
  enPension: false,
  ...p,
});
const ATTAQUE = {
  id: 33,
  nom: "Lame de Roc",
  type: "roche",
  puissance: 100,
  pp: 5,
  precision: 80,
  categorie: "physique",
  niveau: 26,
  proposeLe: "2026-12-20",
};
const nom = (p: PokemonDuCarnet) => p.surnom ?? `N° ${p.especeId}`;

Deno.test("ce qui attend : les réponses, puis les attaques à choisir", () => {
  const nouvelle = {
    sujetId: 1,
    titre: "La brume",
    quoi: "rp" as const,
    qui: "Erin",
    quand: "2026-12-26",
    adresse: "/t1-#9",
    clef: "t1#9",
  };
  const quatre = [1, 2, 3, 4].map((position) => ({ ...ATTAQUE, position }));
  const l = ceQuiAttend(
    [nouvelle, { ...nouvelle, quoi: "fiche", clef: "t2#3" }],
    [
      pok({ surnom: "Onix", enAttente: [ATTAQUE], capacites: quatre }),
      pok({ id: "p2", enAttente: [ATTAQUE] }),
      pok({ id: "p3", enPension: true, enAttente: [ATTAQUE] }),
    ],
    lireLesEvolutions(null),
    nom,
    new Set(["att:p2:33"]),
  );
  assertEquals(l.map((x) => x.geste?.mot), ["Répondre", "Lire", "Choisir"]);
  assertEquals(l[2].titre, "Onix peut apprendre Lame de Roc");
  assertEquals(l[2].dit, "Ses quatre attaques sont prises, à toi de choisir.");
});

Deno.test("UNE ÉVOLUTION ÉCARTÉE REVIENT AU NIVEAU SUIVANT", async () => {
  const carte = lireLesEvolutions(
    JSON.parse(await Deno.readTextFile(new URL("../../data/evolutions.json", import.meta.url))),
  );
  const a = (niveau: number, ecartees: string[] = []) =>
    ceQuiAttend([], [pok({ niveau })], carte, nom, new Set(ecartees)).map((x) => x.clef);
  assertEquals(a(21), ["evo:p1:21"]);
  assertEquals(a(21, ["evo:p1:21"]), []);
  assertEquals(a(22, ["evo:p1:21"]), ["evo:p1:22"]);
});

Deno.test("L'ÉVOLUTION SE FAIT DANS MES BOÎTES, et la base dit ce qui est prêt (0189)", () => {
  const pretes = new Map([["p1", [{ vers: 3, nom: "Florizarre" }]]]);
  const l = ceQuiAttend(
    [],
    [pok({ niveau: 5 }), pok({ id: "p2", niveau: 99 })],
    lireLesEvolutions(null),
    nom,
    new Set(),
    pretes,
  );
  //  LA BASE TRANCHE : p2 a beau être au niveau 99, elle ne l'a pas dit prêt.
  assertEquals(l.map((x) => x.clef), ["evo:p1:5"]);
  assertEquals(l[0].geste, { mot: "Faire évoluer", vers: "#mes-boites" });
  assertEquals(l[0].titre.endsWith("peut évoluer en Florizarre"), true);
});

Deno.test("les jours se disent en mots", () => {
  const la = new Date(2027, 0, 2, 9);
  assertEquals(leJour(new Date(2027, 0, 1)), "le 1er janvier");
  assertEquals(quandEnMots(new Date(2027, 0, 2, 1).toISOString(), la), "aujourd'hui");
  assertEquals(quandEnMots(new Date(2027, 0, 1, 23).toISOString(), la), "hier");
  assertEquals(quandEnMots(new Date(2026, 11, 25).toISOString(), la), "le 25 décembre");
  assertEquals(quandEnMots(null, la), "");
  assertEquals(quandEnMots("jadis", la), "");
});
