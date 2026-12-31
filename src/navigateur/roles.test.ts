import { assertEquals } from "@std/assert";
import {
  arenesDepuis,
  avecLesInscrits,
  chercherUnMembre,
  cleDeRole,
  cleDuPosteParAdresse,
  etatDuRole,
  finEnClair,
  lignesDesRoles,
  motDuPoste,
  quiTient,
  rangees,
  refusDesRoles,
  type Role,
  rolesDepuis,
  tenueDeLaPlace,
  villeEtService,
  visagesReservesDepuis,
} from "./roles.ts";

//  LA FORME DE `les_roles()`, relevée sur la 0201 contre PostgreSQL.
const BRUT = [
  {
    cle: "champion:eau",
    famille: "champion",
    groupe: "Palier 1",
    titre: "Arène Eau",
    sousTitre: "Port-Amarée",
    pnj: false,
    plusieurs: false,
    tenus: [{ id: 1, etat: "reserve", qui: "", compte: null }],
  },
  {
    cle: "ombre:boss",
    famille: "ombre",
    groupe: "Boss",
    titre: "Boss",
    sousTitre: "Identité inconnue",
    pnj: true,
    plusieurs: false,
    tenus: [],
  },
  {
    cle: "ombre:admin-premier",
    famille: "ombre",
    groupe: "Admins",
    titre: "Admin Premier",
    sousTitre: "",
    pnj: false,
    plusieurs: false,
    tenus: [{ id: 5, etat: "joue", qui: "Erin Kavanagh", compte: 5 }],
  },
  {
    cle: "ombre:admin-second",
    famille: "ombre",
    groupe: "Admins",
    titre: "Admin Second",
    sousTitre: "",
    pnj: false,
    plusieurs: false,
    tenus: [],
  },
  {
    cle: "ombre:sbires",
    famille: "ombre",
    groupe: "Sbires",
    titre: "Sbires",
    sousTitre: "",
    pnj: false,
    plusieurs: true,
    tenus: [{ id: 7, etat: "joue", qui: "Zed", compte: null }],
  },
  {
    cle: "pre-lien:canyon:journalistes",
    famille: "pre-lien",
    groupe: "Les Meurtres du Canyon",
    titre: "Journalistes",
    sousTitre: "",
    pnj: false,
    plusieurs: true,
    tenus: [],
  },
  { cle: "", famille: "ombre", titre: "Sans clé" },
  { cle: "x:y", famille: "inconnue", titre: "Mauvaise famille" },
];

Deno.test("UNE PLACE MAL FORMÉE EST LAISSÉE DE CÔTÉ", () => {
  assertEquals(rolesDepuis(BRUT).length, 6);
  assertEquals(rolesDepuis(null), []);
});

Deno.test("CHAQUE PLACE A SON ÉTAT", () => {
  const r = rolesDepuis(BRUT);
  assertEquals(r.map(etatDuRole), ["reserve", "pnj", "joue", "libre", "ouvert", "ouvert"]);
});

Deno.test("ON DIT POUR QUI ON RÉSERVE, PAR QUI ON JOUE, ET RIEN QUAND ON NE SAIT PAS", () => {
  const r = rolesDepuis(BRUT);
  assertEquals(quiTient(r[0].tenus[0]), "");
  assertEquals(quiTient(r[2].tenus[0]), "par Erin Kavanagh");
  assertEquals(quiTient({ id: 1, etat: "reserve", qui: "Plumtys", compte: 0 }), "pour Plumtys");
});

Deno.test("L'ORGANIGRAMME SE RANGE PAR RANG, DANS L'ORDRE REÇU", () => {
  const r = rolesDepuis(BRUT);
  assertEquals(rangees(r, "ombre").map((x) => [x.groupe, x.roles.length]), [
    ["Boss", 1],
    ["Admins", 2],
    ["Sbires", 1],
  ]);
});

Deno.test("LA RECHERCHE TROUVE QUI TIENT QUOI", () => {
  const l = lignesDesRoles(rolesDepuis(BRUT));
  assertEquals(l.map((x) => [x.quoi, x.qui, x.compte]), [
    ["Arène Eau", "", 0],
    ["Admin Premier", "Erin Kavanagh", 5],
    ["Sbires", "Zed", 0],
  ]);
});

Deno.test("UN REFUS DE LA BASE SE DIT EN FRANÇAIS", () => {
  assertEquals(
    refusDesRoles("VISAGE_JOUE"),
    "Ce visage est déjà joué : il n'est plus à réserver.",
  );
  assertEquals(
    refusDesRoles("P0001: ROLE_PNJ"),
    "Cette place est tenue par le staff, elle ne se donne pas.",
  );
  assertEquals(refusDesRoles("HTTP_500"), "HTTP_500");
});

Deno.test("LES VISAGES RÉSERVÉS PAR LE STAFF SE LISENT, et une ligne sans visage tombe", () => {
  const v = visagesReservesDepuis([
    {
      id: 3,
      faceclaim: "Florence Pugh",
      pour: "lune",
      motif: "Fiche en cours",
      jusquAu: "2027-01-05T10:00:00Z",
    },
    { id: 4, faceclaim: "", pour: "x" },
  ]);
  assertEquals(v.map((x) => [x.id, x.faceclaim, x.pour]), [[3, "Florence Pugh", "lune"]]);
  assertEquals(finEnClair(v[0].jusquAu), "jusqu'au 5 janvier");
  assertEquals(finEnClair("pas une date"), "");
});

const GENS = [
  {
    forumUserId: 4,
    nom: "Jake Dalziel",
    avatar: "",
    faceclaim: "Boyd Holbrook",
    pseudoDeLaJoueuse: "teenspirit",
  },
  {
    forumUserId: 5,
    nom: "Erin Kavanagh",
    avatar: "",
    faceclaim: "Elizabeth Olsen",
    pseudoDeLaJoueuse: "Plumtys",
  },
  {
    forumUserId: 6,
    nom: "Xaden Dalziel",
    avatar: "",
    faceclaim: "Andy Biersack",
    pseudoDeLaJoueuse: "Ekko",
  },
  { forumUserId: 7, nom: "Élio Vasseur", avatar: "", faceclaim: "", pseudoDeLaJoueuse: "" },
  { forumUserId: 0, nom: "Sans compte", avatar: "", faceclaim: "", pseudoDeLaJoueuse: "" },
];
const noms = (q: string) => chercherUnMembre(q, GENS).map((m) => m.nom);

Deno.test("LA RECHERCHE DE QUI : sans accents, sans majuscules, mot par mot", () => {
  assertEquals(noms("elio"), ["Élio Vasseur"]);
  assertEquals(noms("ERI kav"), ["Erin Kavanagh"]);
});

Deno.test("UNE LETTRE regarde le début des mots, UN CHAMP VIDE montre les noms", () => {
  assertEquals(noms("d"), ["Jake Dalziel", "Xaden Dalziel"]);
  assertEquals(noms("a"), []);
  assertEquals(noms("").length, Math.min(8, GENS.filter((g) => g.forumUserId > 0).length));
});

Deno.test("UN INSCRIT PAS ENCORE VALIDÉ se trouve aussi, et personne n'est en double", () => {
  const tous = avecLesInscrits(GENS, [
    { forumUserId: 12, pseudo: "Spark Flickerman", avatar: null },
    ...GENS.map((g) => ({ forumUserId: g.forumUserId, pseudo: g.nom })),
  ]);
  assertEquals(tous.length, GENS.length + 1);
  assertEquals(chercherUnMembre("spa", tous).map((m) => m.forumUserId), [12]);
});

Deno.test("LE DÉBUT DU NOM PASSE AVANT LE DÉBUT D'UN MOT", () => {
  assertEquals(noms("dal"), ["Jake Dalziel", "Xaden Dalziel"]);
  assertEquals(noms("xa"), ["Xaden Dalziel"]);
});

Deno.test("LE PSEUDO DE LA JOUEUSE ET LE VISAGE TROUVENT AUSSI, et on dit pourquoi", () => {
  const r = chercherUnMembre("plumtys", GENS);
  assertEquals(r.map((m) => [m.nom, m.aussi]), [["Erin Kavanagh", "joué par Plumtys"]]);
  assertEquals(chercherUnMembre("holbrook", GENS).map((m) => [m.nom, m.aussi]), [[
    "Jake Dalziel",
    "Boyd Holbrook",
  ]]);
  assertEquals(noms("sans"), []);
});

Deno.test("LA CLÉ D'UN NOM est celle qu'écrit outils/roles.py", () => {
  assertEquals(cleDeRole("Émilie"), "emilie");
  assertEquals(cleDeRole("Prof. Syrus"), "prof-syrus");
  assertEquals(cleDeRole("Les Meurtres du Canyon"), "les-meurtres-du-canyon");
  assertEquals(cleDeRole("Témoins et habitués du Canyon"), "temoins-et-habitues-du-canyon");
});

Deno.test("UN POSTE DIT les mots du sujet des champions", () => {
  const [eau] = rolesDepuis(BRUT);
  const vide = { ...eau, tenus: [] };
  assertEquals(motDuPoste(vide), { mot: "poste vacant", reserve: false });
  const joue = { ...eau, tenus: [{ id: 1, etat: "joue" as const, qui: "Ondine", compte: 4 }] };
  assertEquals(motDuPoste(joue), { mot: "poste pris", reserve: false });
  const pris = { ...eau, tenus: [{ id: 2, etat: "reserve" as const, qui: "", compte: 0 }] };
  assertEquals(motDuPoste(pris), { mot: "poste réservé", reserve: true });
});

Deno.test("UN LIEN DÉJÀ COLLÉ DIT SON POSTE par le numéro de son forum", () => {
  const arenes = arenesDepuis({
    arenes: [
      { slug: "eau", forum: "/f23-arene-eau" },
      { slug: "feu", forum: "/f19-arene-feu" },
      {
        slug: 3,
      },
    ],
  });
  assertEquals(arenes.length, 2);
  assertEquals(cleDuPosteParAdresse("/f23-arene-eau", arenes), "champion:eau");
  assertEquals(
    cleDuPosteParAdresse("https://mysteryinrhode.forumactif.com/f19-un-autre-titre", arenes),
    "champion:feu",
  );
  assertEquals(cleDuPosteParAdresse("/f230-autre", arenes), null);
  assertEquals(cleDuPosteParAdresse("/t1002-les-champions", arenes), null);
  assertEquals(arenesDepuis(null), []);
});

Deno.test("UNE PLACE DE LA PROTECTION dit sa ville et son service, et qui la tient (0212)", () => {
  assertEquals(villeEtService("Pyrite · Le bureau du shérif"), {
    ville: "Pyrite",
    service: "Le bureau du shérif",
  });
  const place = (plusieurs: boolean, tenus: unknown[]): Role =>
    rolesDepuis([{
      cle: "protection:pyrite:police:sherif",
      famille: "protection",
      groupe: "Pyrite · Le bureau du shérif",
      titre: "Shérif",
      sousTitre: "",
      pnj: false,
      plusieurs,
      tenus,
    }])[0]!;
  assertEquals(tenueDeLaPlace(place(false, [])).etat, "libre");
  assertEquals(tenueDeLaPlace(place(true, [])).mot, "Ouvert");
  assertEquals(
    tenueDeLaPlace(place(false, [{ id: 1, etat: "joue", qui: "Winnifred", compte: 7 }])).qui,
    ["par Winnifred"],
  );
});
