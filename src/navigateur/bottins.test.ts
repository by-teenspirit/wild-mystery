import { assertEquals } from "@std/assert";
import {
  arenesDepuis,
  bottinDesHabitations,
  bottinDesMetiers,
  bottinDesMulticomptes,
  bottinDesNoms,
  bottinDesPrenoms,
  bottinDesVisages,
  chercherPartout,
  cleDuNom,
  immeubleDe,
  jourEnClair,
  logementsDepuis,
  motDeLEtat,
  nomsGardesDepuis,
  nomsReservesDepuis,
  parLettre,
  repond,
  reservationsDepuis,
  reservesDepuis,
  retenusDepuis,
  SANS_LOGEMENTS,
  type Savoir,
  toutesLesLignes,
  typesDeLaVille,
  verdictDeLAdresse,
  verdictDuNom,
  verdictDuVisage,
  villesDepuis,
  villesHabitables,
} from "./bottins.ts";
import { type PersonnageDuRepertoire, personnagesDepuis } from "./repertoire.ts";
import { rolesDepuis } from "./roles.ts";

const p = (nom: string, reste: Record<string, unknown> = {}): PersonnageDuRepertoire =>
  personnagesDepuis([{ nom, ...reste }])[0];
const chez = (ville: string, type: string, numero: number) => ({
  lieuDeVie: ville,
  typeDeLogement: type,
  numeroDeLogement: numero,
});

const VILLES = [
  {
    nom: "Pyrite",
    lieux: [{ nom: "Le Ronflex Resort", genre: "hôtel" }, {
      nom: "Le Galopa Doré",
      genre: "saloon",
    }],
  },
  {
    nom: "Port-Amarée",
    lieux: [{ nom: "Le Club Krabby", genre: "bar" }, {
      nom: "Le Ronflex Resort",
      genre: "hôtel",
    }],
  },
];
const TYPES = [{ nom: "Maison", pluriel: "Maisons" }, {
  nom: "Caravane",
  pluriel: "Caravanes",
}];

const NORA = p("Nora Vasseur", {
  forumUserId: 21,
  faceclaim: "Florence Pugh",
  metier: "Barmaid",
  lieuDuMetier: "Le Club Krabby",
  villeDuMetier: "Port-Amarée",
  pseudoDeLaJoueuse: "noctali",
  ...chez("Port-Amarée", "Maison", 7),
});
const ELIO = p("Élio Vasseur", {
  forumUserId: 22,
  metier: "Pianiste",
  lieuDuMetier: "Le Club Krabby",
  villeDuMetier: "Port-Amarée",
  pseudoDeLaJoueuse: "Noctali",
  ...chez("Port-Amarée", "Maison", 7),
});
const JAKE = p("Jake Dalziel", {
  forumUserId: 4,
  faceclaim: "Boyd Holbrook",
  metier: "ranger",
  lieuDeVie: "Samaragd",
});
const SIMON = p("Simon", { forumUserId: 23, ...chez("Port-Amarée", "Maison", 1) });
const GENS = [NORA, ELIO, JAKE, SIMON];

const SAVOIR: Savoir = {
  personnages: GENS,
  retenus: [
    { faceclaim: "Finn Cole", personnage: "Lou Ferreri", jusquAu: "2026-12-30T10:00:00Z" },
    { faceclaim: "boyd  holbrook", personnage: "Un double", jusquAu: "" },
    { faceclaim: "Casey Deidrick", personnage: "", jusquAu: "" },
  ],
  reservations: [
    { faceclaim: "Finn Cole", pseudo: "Plumtys" },
    { faceclaim: "Florence Pugh", pseudo: "mangue." },
    { faceclaim: "Timothée Chalamet", pseudo: "Mysterylight" },
  ],
  villes: VILLES,
  logements: { types: TYPES, demandes: "/t995-demandes" },
};

// ── les fichiers ────────────────────────────────────────────────────

const lire = async (f: string) => JSON.parse(await Deno.readTextFile(f));

Deno.test("LES TROIS VRAIS FICHIERS SE LISENT", async () => {
  const villes = villesDepuis(await lire("data/lieux.json"));
  assertEquals(villes.length, 6);
  assertEquals(villes.every((v) => v.lieux.length > 0), true);
  const logements = logementsDepuis(await lire("data/logements.json"));
  assertEquals(logements.types[0], { nom: "Maison", pluriel: "Maisons" });
  assertEquals(logements.demandes, "/t995-demandes");
  const reservations = reservationsDepuis(await lire("data/reservations-avatars.json"));
  assertEquals(reservations.length > 0 && reservations.every((r) => r.pseudo !== ""), true);
});

Deno.test("UNE FORME ABÎMÉE REND UNE LISTE VIDE, elle ne plante pas", () => {
  for (const x of [null, 3, "x", [], {}, { villes: 3, types: "a", reservations: {} }]) {
    assertEquals(villesDepuis(x), []);
    assertEquals(logementsDepuis(x), SANS_LOGEMENTS);
    assertEquals(reservationsDepuis(x), []);
    assertEquals(retenusDepuis(x), []);
  }
  assertEquals(villesDepuis({ villes: [{ nom: "" }, null, { nom: "Pyrite" }] }), [{
    nom: "Pyrite",
    lieux: [],
  }]);
});

Deno.test("LES ÉCURIES DU GRAND PRIX SONT DES LIEUX, avec leurs métiers possibles", async () => {
  const villes = villesDepuis(await lire("data/lieux.json"));
  const region = await lire("data/region.json");
  const ecuries = region.evenements.blocs[0].disciplines.flatMap(
    (d: { equipes: { nom: string; ville: string; encadrement: { role: string }[] }[] }) =>
      d.equipes,
  );
  assertEquals(ecuries.length, 6);
  for (const ec of ecuries) {
    const lieu = villes.find((v) => v.nom === ec.ville)?.lieux.find((l) => l.nom === ec.nom);
    assertEquals(
      lieu?.metiers,
      [
        "Premier pilote",
        "Second pilote",
        ...ec.encadrement.map((r: { role: string }) => r.role),
      ],
      `${ec.nom} est un lieu de ${ec.ville}, avec ses métiers`,
    );
  }
  assertEquals(
    new Set(ecuries.map((e: { ville: string }) => e.ville)).size,
    6,
    "une écurie par ville",
  );
});

Deno.test("UN LIEU SANS MÉTIERS EN A ZÉRO, et un tableau abîmé ne garde que les mots", () => {
  const [v] = villesDepuis({
    villes: [{
      nom: "Pyrite",
      lieux: [{ nom: "A" }, { nom: "B", metiers: ["Pilote", 3, ""] }],
    }],
  });
  assertEquals(v.lieux.map((l) => l.metiers), [[], ["Pilote"]]);
});

Deno.test("l'adresse des demandes ne peut être qu'un sujet du forum", () => {
  assertEquals(logementsDepuis({ demandes: "javascript:alert(1)" }).demandes, "");
});

// ── chercher et ranger ──────────────────────────────────────────────

Deno.test("la clé d'un nom est celle de la base", () => {
  //  LES MÊMES CAS QUE `garanties-visages-retenus.sql`.
  assertEquals(cleDuNom("  Timothée   CHALAMET "), cleDuNom("timothee chalamet"));
  assertEquals(cleDuNom("Lupita Nyong'o"), cleDuNom("Lupita Nyong’o"));
});

Deno.test("la recherche veut tous les mots, dans n'importe quel ordre", () => {
  assertEquals(repond("amaree 7", "Maison 7, Port-Amarée"), true);
  assertEquals(repond("amaree 8", "Maison 7, Port-Amarée"), false);
  assertEquals(repond("  ", "n'importe quoi"), true);
});

Deno.test("les lignes se rangent sous leur lettre, sans accent", () => {
  const rangees = parLettre(bottinDesPrenoms(GENS));
  assertEquals(rangees.map((g) => g.lettre), ["E", "J", "N", "S"]);
  assertEquals(rangees[0].lignes[0].quoi, "Élio");
  assertEquals(parLettre([{ quoi: "50 Cent" }, { quoi: "…" }]).map((g) => g.lettre), ["#"]);
});

// ── les noms ────────────────────────────────────────────────────────

Deno.test("UNE LIGNE PAR FAMILLE, avec tous ses membres", () => {
  assertEquals(bottinDesNoms(GENS), [
    { quoi: "Dalziel", qui: "Jake", compte: 4 },
    { quoi: "Vasseur", qui: "Élio, Nora", compte: 0 },
  ], "Simon n'a pas de nom de famille, on ne lui en invente pas");
});

// ── les visages ─────────────────────────────────────────────────────

Deno.test("UN VISAGE, UNE LIGNE : joué, puis en cours, puis réservé", () => {
  assertEquals(bottinDesVisages(SAVOIR).map((v) => [v.quoi, v.etat, v.qui]), [
    ["Boyd Holbrook", "joue", "Jake Dalziel"],
    ["Casey Deidrick", "en-cours", "présentation postée"],
    ["Finn Cole", "en-cours", "Lou Ferreri · jusqu'au 30 décembre"],
    ["Florence Pugh", "joue", "Nora Vasseur"],
    ["Timothée Chalamet", "reserve", "gardé pour Mysterylight"],
  ]);
  assertEquals(motDeLEtat("en-cours"), "En cours");
});

Deno.test("une réservation sans pseudo se lit quand même", () => {
  const s = { ...SAVOIR, retenus: [], reservations: [{ faceclaim: "Dev Patel", pseudo: "" }] };
  assertEquals(bottinDesVisages(s).find((v) => v.etat === "reserve")?.qui, "gardé");
});

Deno.test("le jour se dit à l'heure de Paris", () => {
  assertEquals(jourEnClair("2026-12-31T23:30:00Z"), "1er janvier");
  assertEquals(jourEnClair("bientôt"), "");
});

// ── les métiers ─────────────────────────────────────────────────────

Deno.test("PLUSIEURS PERSONNES AU MÊME ENDROIT SONT TOUTES LÀ", () => {
  const krabby = bottinDesMetiers(GENS, VILLES)[1].lieux[0];
  assertEquals(krabby.gens.map((g) => g.nom), ["Élio Vasseur", "Nora Vasseur"]);
});

Deno.test("les lieux vides restent, et une chaîne ne prête pas son personnel", () => {
  const paul = p("Paul", {
    metier: "Portier",
    lieuDuMetier: "Le Ronflex Resort",
    villeDuMetier: "Pyrite",
  });
  const v = bottinDesMetiers([paul], VILLES);
  assertEquals(v[0].lieux.map((l) => l.gens.length), [1, 0]);
  assertEquals(v[1].lieux.map((l) => l.gens.length), [0, 0]);
});

Deno.test("UN MÉTIER SANS LIEU CONNU NE DISPARAÎT PAS", () => {
  const perdu = p("Ana", {
    metier: "Fleuriste",
    lieuDuMetier: "La Serre",
    villeDuMetier: "Pyrite",
  });
  const v = bottinDesMetiers([JAKE, perdu, SIMON], VILLES);
  assertEquals(v.at(-1)?.nom, "Ailleurs");
  assertEquals(v.at(-1)?.lieux.map((l) => [l.nom, l.gens.map((g) => g.nom)]), [
    ["La Serre, Pyrite", ["Ana"]],
    ["Sans lieu précis", ["Jake Dalziel"]],
  ]);
  assertEquals(bottinDesMetiers([NORA], VILLES).length, 2, "et le bloc ne paraît qu'au besoin");
});

Deno.test("« PARTOUT, AILLEURS » EST « PARTOUT » : la ville Ailleurs ne fait pas une case de plus", () => {
  const xaden = p("Xaden", { metier: "Chanteur", lieuDuMetier: "Partout", villeDuMetier: "" });
  const phineas = p("Phineas", {
    metier: "Ranger",
    lieuDuMetier: "Partout",
    villeDuMetier: "Ailleurs",
  });
  const v = bottinDesMetiers([xaden, phineas], VILLES);
  assertEquals(v.at(-1)?.lieux.map((l) => [l.nom, l.gens.map((g) => g.nom)]), [
    ["Partout", ["Phineas", "Xaden"]],
  ]);
});

// ── les habitations ─────────────────────────────────────────────────

Deno.test("LES COLOCATAIRES SONT SOUS LE MÊME NUMÉRO", () => {
  const [port] = bottinDesHabitations(GENS, VILLES, TYPES);
  assertEquals(port.nom, "Port-Amarée", "les villes habitées d'abord");
  assertEquals(port.habitants, 3);
  assertEquals(
    port.types.map((t) => [
      t.type.pluriel,
      t.libre,
      t.logements.map((l) => [l.numero, l.gens.map((g) => g.nom)]),
    ]),
    [["Maisons", 2, [[1, ["Simon"]], [7, ["Élio Vasseur", "Nora Vasseur"]]]]],
  );
});

Deno.test("QUI N'A QUE SA VILLE EST À PRÉCISER, dans une ville ajoutée s'il le faut", () => {
  const v = bottinDesHabitations(GENS, VILLES, TYPES);
  assertEquals(v.map((x) => x.nom), ["Port-Amarée", "Samaragd", "Pyrite"]);
  assertEquals(v[1].aPreciser.map((g) => g.nom), ["Jake Dalziel"]);
  assertEquals([v[2].habitants, v[2].types.length], [0, 0]);
});

Deno.test("un type retiré de la liste garde ses habitants", () => {
  const [v] = bottinDesHabitations([p("Ana", chez("Pyrite", "Phare", 2))], VILLES, TYPES);
  assertEquals(v.types.map((t) => [t.type.pluriel, t.libre]), [["Phare", 1]]);
});

// ── les multicomptes ────────────────────────────────────────────────

Deno.test("LES MULTICOMPTES SONT CEUX QUI SE DÉCLARENT, à deux ou plus", () => {
  assertEquals(
    bottinDesMulticomptes(GENS).map((m) => [m.pseudo, m.personnages.map((x) => x.nom)]),
    [["noctali", ["Élio Vasseur", "Nora Vasseur"]]],
  );
});

// ── la recherche complète ───────────────────────────────────────────

Deno.test("LA RECHERCHE COMPLÈTE TRAVERSE LES SEPT BOTTINS", () => {
  const tout = toutesLesLignes({
    ...SAVOIR,
    roles: rolesDepuis([{
      cle: "ombre:sbires",
      famille: "ombre",
      groupe: "Sbires",
      titre: "Sbires",
      plusieurs: true,
      tenus: [{ id: 1, etat: "joue", qui: "Nora Vasseur", compte: 12 }],
    }]),
  });
  assertEquals([...tout].map(([k, l]) => [k, l.length]), [
    ["faceclaims", 5],
    ["noms", 2],
    ["prenoms", 4],
    ["metiers", 3],
    ["habitations", 4],
    ["multicomptes", 1],
    ["roles", 1],
  ]);
  assertEquals(chercherPartout("nora", tout).map((r) => [r.bottin, r.quoi]), [
    ["faceclaims", "Florence Pugh"],
    ["noms", "Vasseur"],
    ["prenoms", "Nora"],
    ["metiers", "Barmaid"],
    ["habitations", "Maison 7, Port-Amarée"],
    ["multicomptes", "Noctali"],
    ["roles", "Sbires"],
  ]);
  assertEquals(chercherPartout("  ", tout), []);
  assertEquals(chercherPartout("zzz", tout), []);
});

// ── ce que la fiche en dit ──────────────────────────────────────────

Deno.test("la fiche dit si le visage est libre, et qui l'a", () => {
  const v = bottinDesVisages(SAVOIR);
  const dit = (visage: string, moi = "Ana") => verdictDuVisage(visage, moi, v);
  assertEquals(dit(" "), null);
  assertEquals(dit("Dev Patel")?.libre, true);
  assertEquals(dit("boyd holbrook"), {
    libre: false,
    mot: "Déjà pris, joué par Jake Dalziel.",
  });
  assertEquals(dit("Finn Cole")?.libre, false);
  assertEquals(
    dit("Timothee Chalamet")?.mot,
    "Réservé, gardé pour Mysterylight. Si c'est toi, tu peux continuer.",
  );
});

Deno.test("SON PROPRE VISAGE N'EST PAS « PRIS » quand on rouvre sa fiche", () => {
  const v = bottinDesVisages(SAVOIR);
  assertEquals(verdictDuVisage("Finn Cole", "lou ferreri", v), {
    libre: true,
    mot: "Il est retenu pour toi jusqu'au 30 décembre.",
  });
  assertEquals(verdictDuVisage("Boyd Holbrook", "Jake Dalziel", v)?.libre, true);
  //  UN PERSONNAGE SANS NOM NE SE RECONNAÎT EN PERSONNE.
  assertEquals(verdictDuVisage("Casey Deidrick", "", v)?.libre, false);
});

Deno.test("UN NUMÉRO PRIS EST REFUSÉ, et l'adresse dit qui y vit", () => {
  const dit = (ville: string, type: string, numero: string, moi = "Ana") =>
    verdictDeLAdresse({ ville, type, numero }, moi, GENS)?.mot ?? null;
  assertEquals(
    dit("Port-Amarée", "Maison", "7"),
    "Nora Vasseur et Élio Vasseur habitent déjà ici. " +
      "Choisis un autre numéro, ou dis au staff que vous vivez ensemble.",
  );
  assertEquals(
    dit("Port-Amarée", "Maison", "7", "Nora Vasseur"),
    "Élio Vasseur habite déjà ici. " +
      "Choisis un autre numéro, ou dis au staff que vous vivez ensemble.",
  );
  assertEquals(
    dit("Port-Amarée", "Maison", "2"),
    "Personne n'habite encore à cette adresse.",
  );
  assertEquals([dit("", "Maison", "2"), dit("Pyrite", "", "2"), dit("Pyrite", "Maison", "")], [
    null,
    null,
    null,
  ]);
  assertEquals(
    verdictDeLAdresse(
      { ville: "Port-Amarée", type: "Maison", numero: "7" },
      "Ana",
      GENS,
    )?.libre,
    false,
  );
});

Deno.test("DANS UN IMMEUBLE, c'est la porte qui compte, pas le type", async () => {
  const l = logementsDepuis(await lire("data/logements.json"));
  const voisin = {
    ...GENS[0],
    nom: "Zed",
    lieuDeVie: "Port-Amarée",
    typeDeLogement: "Loft",
    numeroDeLogement: 1007,
    appartementDeLogement: 7,
  };
  const dit = (type: string, numero: string, appartement: string) =>
    verdictDeLAdresse({ ville: "Port-Amarée", type, numero, appartement }, "Ana", [voisin], l);
  assertEquals(dit("Appartement", "1007", "7")?.libre, false);
  assertEquals(dit("Appartement", "1007", "8")?.libre, true);
  //  SANS PORTE, ON NE JUGE PAS ENCORE.
  assertEquals(dit("Appartement", "1007", ""), null);
  //  UNE MAISON 1007 N'EST PAS DANS L'IMMEUBLE 1007.
  assertEquals(dit("Villa", "1007", "")?.libre, true);
});

Deno.test("CHAQUE VILLE PERMET SES TYPES, et Ténèbra aucun", async () => {
  const l = logementsDepuis(await lire("data/logements.json"));
  const noms = (v: string) => typesDeLaVille(l, v).map((t) => t.nom);
  assertEquals(noms("Samaragd"), ["Maison", "Chalet", "Ferme", "Logement de fonction"]);
  assertEquals(noms("Île Ténèbra"), []);
  assertEquals(noms("Ailleurs").length, l.types.length);
  assertEquals(immeubleDe(l, "Chambre d'hôtel")?.porte, "Chambre");
  assertEquals(immeubleDe(l, "Maison"), null);
  const habitables = villesHabitables([{ nom: "Pyrite", lieux: [] }], l);
  assertEquals(habitables.includes("Station Service"), true);
  assertEquals(habitables.includes("Île Ténèbra"), false);
});

Deno.test("UN VISAGE S'ÉCRIT PROPREMENT dans le bottin, sans toucher au profil", async () => {
  const { visageEnClair } = await import("./bottins.ts");
  const cas: readonly [string, string][] = [
    ["boyd holbrook", "Boyd Holbrook"],
    ["Boyd Holbrook.", "Boyd Holbrook"],
    ["  florence   pugh , ", "Florence Pugh"],
    ["ZENDAYA", "Zendaya"],
    ["jean-luc picard", "Jean-Luc Picard"],
    ["dylan o'brien", "Dylan O'Brien"],
    ["leonardo DiCaprio", "Leonardo DiCaprio"],
    ["james McAvoy", "James McAvoy"],
    ["ana de armas", "Ana de Armas"],
    ["dick van dyke", "Dick van Dyke"],
    ["de niro", "De Niro"],
    ["élodie yung", "Élodie Yung"],
    ["", ""],
  ];
  for (const [brut, attendu] of cas) assertEquals(visageEnClair(brut), attendu, brut);
});

Deno.test("LE BOTTIN DES VISAGES MONTRE LA FORME HARMONISÉE", () => {
  const lignes = bottinDesVisages({
    ...SAVOIR,
    personnages: [{ ...SAVOIR.personnages[0], faceclaim: "florence pugh." }],
    retenus: [],
    reservations: [],
  });
  assertEquals(lignes.map((l) => l.quoi), ["Florence Pugh"]);
});

Deno.test("LES VISAGES RÉSERVÉS PAR LE STAFF ENTRENT DANS LE BOTTIN (0201)", () => {
  const r = reservesDepuis([
    { faceclaim: "Florence Pugh", pour: "lune", jusquAu: "2027-01-05T10:00:00Z" },
    { faceclaim: "", pour: "x" },
  ]);
  assertEquals(r, [{ faceclaim: "Florence Pugh", pseudo: "lune" }]);
  assertEquals(reservesDepuis(null), []);
});

// ── les noms gardés par le staff (0204) ─────────────────────────────

const GARDES = nomsReservesDepuis([
  { sorte: "prenom", nom: "lune", pour: "ekko", jusquAu: "2027-01-05T10:00:00Z" },
  { sorte: "famille", nom: "Dalziel", pour: "ana", jusquAu: "2027-01-05T10:00:00Z" },
  { sorte: "surnom", nom: "Zed", pour: "x" },
  { sorte: "prenom", nom: "" },
]);

Deno.test("UN NOM GARDÉ A SA LIGNE ET SA PASTILLE, à côté de ceux qui sont portés", () => {
  assertEquals(GARDES.length, 2);
  const p = bottinDesPrenoms([], GARDES);
  assertEquals([p[0].quoi, p[0].qui, p[0].etat, p.length], [
    "Lune",
    "gardé pour ekko · jusqu'au 5 janvier",
    "reserve",
    1,
  ]);
  const n = bottinDesNoms(GENS, GARDES);
  assertEquals(n.length, bottinDesNoms(GENS).length + 1);
});

Deno.test("LA FICHE PRÉVIENT QUI ÉCRIT UN NOM GARDÉ, sauf la personne attendue", () => {
  assertEquals(verdictDuNom("Lùne Martin", [], GARDES)?.libre, false);
  assertEquals(verdictDuNom("Lune Martin", ["Ekko"], GARDES), null);
  assertEquals(
    verdictDuNom("Lune Dalziel", [], GARDES)?.mot,
    "Le prénom Lune est gardé pour ekko. Le nom Dalziel est gardé pour ana. " +
      "Si c'est toi, tu peux continuer.",
  );
  assertEquals(verdictDuNom("Jeanne", [], GARDES), null);
  assertEquals(verdictDuNom("", [], GARDES), null);
  assertEquals(nomsGardesDepuis([{ sorte: "prenom", nom: "Lune", pour: "x" }]), []);
});

Deno.test("UN CHAMPION EST DANS SON ARÈNE, même écrite à la main sur sa fiche", async () => {
  const brut = await lire("data/lieux.json");
  const arenes = arenesDepuis(brut);
  assertEquals(arenes.length, 8, "les six villes, la Station-Service et l'Île Ténèbra");
  const ozias = p("Ozias", {
    metier: "Champion de l'Arène Ténèbres",
    lieuDuMetier: "Arène, Île Ténébra",
    villeDuMetier: "",
  });
  const v = bottinDesMetiers([ozias, NORA], villesDepuis(brut), arenes);
  assertEquals(v.map((x) => x.nom), [
    "Pyrite",
    "Tour Titanite",
    "Phénacit",
    "Suerebe",
    "Port-Amarée",
    "Samaragd",
    "Station-Service",
    "Île Ténèbra",
  ]);
  assertEquals(v.at(-1)?.lieux.map((l) => [l.nom, l.gens.map((g) => g.nom)]), [
    ["L'arène Ténèbres", ["Ozias"]],
  ]);
  assertEquals(v[0]?.lieux.at(-1)?.nom, "L'arène Roche");
});
