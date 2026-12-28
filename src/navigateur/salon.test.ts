import { assertEquals } from "@std/assert";
import {
  aMontrer,
  cleDeVie,
  estUneSuite,
  fondreLesMessages,
  lireLeSalon,
  lireLesNouvelles,
  morceaux,
  poserLeTag,
  reactionsPour,
  tagEnCours,
  tagsDuTexte,
} from "./salon.ts";
import type { LigneDeVie } from "./vie.ts";

const A = "aaaaaaaa-0000-0000-0000-000000000001";
const B = "bbbbbbbb-0000-0000-0000-000000000002";

Deno.test("salon — ce que la base rend est remis d'aplomb, et un refus ne donne rien", () => {
  const v = lireLeSalon({
    ou: "salon:2",
    moi: { id: A, pseudo: "Jake Dalziel", staff: false },
    salons: [{ id: 2, nom: "Chercher un RP", description: "d", nonLus: 3 }, { nom: "sans id" }],
    deux: [{ avec: B, pseudo: "Erin", avatar: "javascript:alert(1)", nonLus: 1 }, {
      avec: "pas-un-uuid",
    }],
    annonces: [{ id: 1, texte: "Bonjour", pseudo: "Arceus", le: "2026-12-28T10:00:00Z" }],
    reactions: { "vie:x": { bravo: { n: 2, moi: true }, enfin: { n: "3" } } },
    reglages: { vie: false, salonsCoupes: [1, "2"] },
    messages: [{
      id: 5,
      auteur: B,
      pseudo: "Erin",
      texte: "Coucou",
      le: "2026-12-28T10:00:00Z",
    }],
  })!;
  assertEquals(v.salons.length, 1);
  assertEquals(v.deux[0].avatar, null);
  assertEquals(v.deux.length, 1);
  assertEquals(v.reactions["vie:x"], { bravo: { n: 2, moi: true } });
  assertEquals(v.reglages, { vie: false, annonces: true, salonsCoupes: [1] });
  assertEquals(lireLeSalon({ erreur: "pas-de-personnage" }), null);
});

Deno.test("salon — les messages se fondent sans doublon et oublient ce qui a 30 jours", () => {
  const m = (id: number, jours: number) => ({
    id,
    auteur: A,
    pseudo: "J",
    avatar: null,
    texte: "t",
    repondA: null,
    mentions: [],
    le: new Date(Date.UTC(2026, 11, 28) - jours * 86_400_000).toISOString(),
  });
  const maintenant = Date.UTC(2026, 11, 28);
  assertEquals(
    fondreLesMessages([m(1, 31), m(2, 2)], [m(2, 2), m(3, 0)], maintenant).map((x) => x.id),
    [2, 3],
  );
});

Deno.test("salon — une ligne de la vie de Rhode a toujours la même clé, sans les millisecondes", () => {
  const l = {
    quoi: "capture",
    compte: 7,
    especeId: 133,
    quand: new Date("2026-12-28T10:00:00.123Z"),
  } as LigneDeVie;
  assertEquals(cleDeVie(l), "vie:capture:7:133:2026-12-28T10:00:00Z");
  assertEquals(/^(vie|annonce):[A-Za-z0-9:._-]{1,120}$/.test(cleDeVie(l)), true);
});

Deno.test("salon — chaque ligne propose ses réactions, un RP ouvert propose l'intérêt", () => {
  assertEquals(reactionsPour("capture").map((r) => r.mot), ["bravo", "chanceux"]);
  assertEquals(reactionsPour("palier").map((r) => r.mot), ["bravo", "enfin"]);
  assertEquals(reactionsPour("rp_libre").map((r) => r.mot), ["interesse"]);
  assertEquals(reactionsPour("bienvenue")[0].dit, "Bienvenue");
});

Deno.test("salon — le tag en cours se reconnaît et se pose", () => {
  assertEquals(tagEnCours("Tu viens @er", 12), { debut: 9, mot: "er" });
  assertEquals(tagEnCours("mail@exemple", 12), null);
  assertEquals(poserLeTag("Tu viens @er ?", 12, "Erin Kavanagh"), {
    valeur: "Tu viens @Erin Kavanagh  ?",
    curseur: 24,
  });
});

Deno.test("salon — les tags du texte : le pseudo le plus long gagne, sans accent ni majuscule", () => {
  const connues = [
    { id: A, pseudo: "Jake", avatar: null },
    { id: B, pseudo: "Jake Dalziel", avatar: null },
    { id: "c", pseudo: "Élodie", avatar: null },
  ];
  assertEquals(tagsDuTexte("Coucou @jake dalziel et @elodie", connues).sort(), [B, "c"].sort());
  assertEquals(tagsDuTexte("@Jakeline n'existe pas", connues), []);
});

Deno.test("salon — un message se coupe en texte, tags et liens de sujets", () => {
  const m = morceaux("Viens @Erin sur https://mysteryinrhode.forumactif.com/t40-le-port !", [
    "Erin",
  ], "Jake");
  assertEquals(m.map((x) => x.genre), ["texte", "tag", "texte", "sujet", "texte"]);
  assertEquals(m[3], { genre: "sujet", texte: "le sujet 40", adresse: "/t40-le-port" });
  assertEquals(morceaux("Salut @jake", ["Jake"], "Jake")[1], {
    genre: "tag",
    texte: "@jake",
    moi: true,
  });
});

Deno.test("salon — la bulle montre les tags d'abord, trois au plus", () => {
  assertEquals(lireLesNouvelles({}), null);
  const n = lireLesNouvelles({
    maintenant: "2026-12-28T10:06:00Z",
    nouvelles: [
      { genre: "message", le: "2026-12-28T10:03:00Z" },
      { genre: "vie", le: "2026-12-28T10:04:00Z" },
      { genre: "mention", le: "2026-12-28T10:01:00Z" },
      { genre: "annonce", le: "2026-12-28T10:02:00Z" },
      { genre: "pirate", le: "2026-12-28T10:05:00Z" },
    ],
  })!;
  assertEquals(n.nouvelles.length, 4);
  assertEquals(aMontrer(n.nouvelles).map((x) => x.genre), ["mention", "vie", "message"]);
});

Deno.test("salon — un message du même auteur dans les cinq minutes est une suite", () => {
  const m = (id: number, min: number, auteur = A, repondA: number | null = null) => ({
    id,
    auteur,
    pseudo: "",
    avatar: null,
    texte: "",
    repondA,
    mentions: [],
    le: new Date(Date.UTC(2026, 11, 28, 10, min)).toISOString(),
  });
  assertEquals(estUneSuite(m(1, 0), m(2, 3)), true);
  assertEquals(estUneSuite(m(1, 0), m(2, 9)), false);
  assertEquals(estUneSuite(m(1, 0), m(2, 1, B)), false);
  assertEquals(estUneSuite(m(1, 0), m(2, 1, A, 1)), false);
});
