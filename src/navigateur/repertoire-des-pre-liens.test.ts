import champions from "../../data/champions.json" with { type: "json" };
import arenes from "../../data/arenes.json" with { type: "json" };
import personnages from "../../data/personnages.json" with { type: "json" };
import preLiens from "../../data/pre-liens.json" with { type: "json" };
import { assert, assertEquals } from "@std/assert";
import { personneVide, preLienVide, publier } from "./pre-lien.ts";
import { rolesDepuis } from "./roles.ts";
import {
  avecLesRoles,
  combienDuStaff,
  debutDe,
  preLienDuSujet,
  preLiensDuStaff,
} from "./repertoire-des-pre-liens.ts";

const SUJET = { adresse: "/t1024-1f-soeur", titre: "1F - Soeur" };

Deno.test("UN PRÉ-LIEN CLASSIQUE DONNE SON TITRE, SON AVATAR, SON ÂGE ET SON DÉBUT", () => {
  const html = publier({
    ...preLienVide(),
    titre: "Soeur",
    avatar: "https://i.exemple.test/a.png",
    identite: { "i-age": "21 ans" },
    histoire: { mode: "pave", texte: "Elle a <b>raccroché</b>.\n\nPuis plus rien." },
  });
  assertEquals(preLienDuSujet(html, SUJET), {
    adresse: SUJET.adresse,
    titre: "Soeur",
    histoire: "Elle a raccroché . Puis plus rien.",
    image: "https://i.exemple.test/a.png",
    age: "21 ans",
    groupe: null,
  });
});

Deno.test("UN GROUPE DONNE SES PERSONNAGES, sans les blocs restés vides", () => {
  const html = publier({
    ...preLienVide("groupe"),
    titre: "Le Goéland",
    histoire: {
      mode: "chronologie",
      moments: [
        { date: "2019", texte: "", image: "", credit: "" },
        { date: "2021", texte: "Le bateau change de main.", image: "", credit: "" },
      ],
    },
    personnes: [
      { ...personneVide(), nom: "Marek", intitule: "le capitaine", description: "Il paie." },
      personneVide(),
      { ...personneVide(), nom: "Lise", image: "javascript:alert(1)" },
    ],
  });
  const lu = preLienDuSujet(html, SUJET);
  assertEquals(lu?.histoire, "2021 : Le bateau change de main.");
  assertEquals(lu?.age, "");
  assertEquals(lu?.groupe, [
    { nom: "Marek", image: null, info: "le capitaine", texte: "Il paie." },
    { nom: "Lise", image: null, info: "", texte: "" },
  ]);
});

Deno.test("sans titre, celui du sujet ; et un message ordinaire n'est pas un pré-lien", () => {
  assertEquals(preLienDuSujet(publier(preLienVide()), SUJET)?.titre, "1F - Soeur");
  assertEquals(preLienDuSujet("<p>Les champions de Rhode</p>", SUJET), null);
});

Deno.test("le début se coupe entre deux mots", () => {
  assertEquals(debutDe("Elle a raccroché, puis rien.", 18), "Elle a raccroché…");
  assertEquals(debutDe("court", 18), "court");
});

Deno.test("LE STAFF, AVEC LES VRAIES DONNÉES DU DÉPÔT", () => {
  const s = preLiensDuStaff({ champions, arenes, personnages, preLiens });
  assertEquals(s.champions.length, 11);
  assert(s.champions.every((c) => c.nom !== "" && c.type !== "" && c.age !== ""));
  //  UN POSTE QUI N'EST PAS LIBRE DIT PAR QUI IL EST PRIS.
  assert(s.champions.every((c) => c.libre === (c.reservePar === null)));
  assertEquals(s.champions[0].type, "eau", "dans l'ordre des niveaux");
  assert(s.jouables.length > 0 && s.jouables.every((p) => p.nom !== "" && p.texte !== ""));
  assert(s.intrigues.every((i) => i.titre !== "" && i.roles.every((r) => r.age !== "")));
  assertEquals(s.intrigues[0].roles[0].age, "F/M, entre 25 et 60 ans");
  assertEquals(combienDuStaff(s), 11 + s.jouables.length + 10);
});

Deno.test("des données illisibles ne cassent rien", () => {
  const vide = preLiensDuStaff({
    champions: null,
    arenes: "x",
    personnages: [],
    preLiens: undefined,
  });
  assertEquals(combienDuStaff(vide), 0);
});

Deno.test("LE BOTTIN DES RÔLES GAGNE sur les données : champion joué, célébrité réservée, rôle pris", () => {
  const s = preLiensDuStaff({ champions, arenes, personnages, preLiens });
  const roles = rolesDepuis([
    {
      cle: "champion:eau",
      famille: "champion",
      groupe: "",
      titre: "Arène Eau",
      sousTitre: "",
      pnj: false,
      plusieurs: false,
      tenus: [{ id: 1, etat: "joue", qui: "Ondine", compte: 4 }],
    },
    {
      cle: "champion:feu",
      famille: "champion",
      groupe: "",
      titre: "Arène Feu",
      sousTitre: "",
      pnj: false,
      plusieurs: false,
      tenus: [],
    },
    {
      cle: "jouable:angeline",
      famille: "jouable",
      groupe: "",
      titre: "Angéline",
      sousTitre: "",
      pnj: false,
      plusieurs: false,
      tenus: [{ id: 2, etat: "reserve", qui: "Lou", compte: 0 }],
    },
    {
      cle: "pre-lien:les-meurtres-du-canyon:journalistes",
      famille: "pre-lien",
      groupe: "",
      titre: "Journalistes",
      sousTitre: "",
      pnj: false,
      plusieurs: true,
      tenus: [{ id: 3, etat: "joue", qui: "Ana", compte: 9 }, {
        id: 4,
        etat: "reserve",
        qui: "Zed",
        compte: null,
      }],
    },
  ]);
  const r = avecLesRoles(s, roles);
  const eau = r.champions.find((c) => c.slug === "eau")!;
  assertEquals([eau.libre, eau.jouePar, eau.reservePar], [false, "Ondine", null]);
  const feu = r.champions.find((c) => c.slug === "feu")!;
  assertEquals([feu.libre, feu.reservePar], [true, null]);
  const angeline = r.jouables.find((p) => p.nom === "Angéline")!;
  assertEquals([angeline.etat, angeline.tenuPar], ["reserve", "Lou"]);
  const journalistes = r.intrigues.find((i) => i.titre === "Les Meurtres du Canyon")!
    .roles.find((x) => x.nom === "Journalistes")!;
  assertEquals(journalistes.pris, ["Ana", "Zed"]);
  //  SANS LE BOTTIN, rien ne bouge.
  assertEquals(avecLesRoles(s, []), s);
});
