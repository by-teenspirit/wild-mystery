import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { type Geste, lireLeGeste } from "../domaine/marche.ts";
import {
  ajouter,
  avisSur,
  contreQuoi,
  correspond,
  ecrireLesGestes,
  erreurPour,
  especeDite,
  etatDit,
  faitsDe,
  gestesDeLaReponse,
  lireLeMarche,
  lireMonMarche,
  texteDuGeste,
} from "./marche.ts";

const A = "b1400000-0000-0000-0000-0000000000a1";
const GOUPIX = {
  especeId: 37,
  espece: "Goupix",
  types: ["feu"],
  surnom: "Braise",
  niveau: 14,
  sexe: "f",
  chromatique: false,
};
//  LA FORME DE `marche_du_sujet` (0140).
const BRUT = {
  annonces: [
    {
      id: A,
      messageId: 9001,
      sorte: "echange",
      pseudo: "Erin",
      forumUserId: 12,
      carte: GOUPIX,
      voeuEspeceId: 140,
      voeuEspece: "Kabuto",
      voeuNiveau: 5,
      voeuType: null,
      prix: null,
      mot: "",
      jusquAu: "2027-01-22T10:00:00Z",
      propositions: 2,
    },
    { id: "abîmée" },
  ],
  messages: [{ messageId: 9012, etat: "attend", reponseDe: 12 }],
};
const [ANNONCE] = lireLeMarche(BRUT).annonces;
const nom = (id: number): string | null => id === 37 ? "Goupix" : "Kabuto";

Deno.test("UNE LIGNE ABÎMÉE N'EMPORTE PAS LE TABLEAU", () => {
  const lu = lireLeMarche(BRUT);
  assertEquals(lu.annonces.length, 1);
  assertEquals(lu.messages.get("9012:1"), { etat: "attend", reponseDe: 12 });
  assertEquals(lireLeMarche(null).annonces, []);
});

Deno.test("SANS CONNEXION, PAS DE MARCHÉ À MOI — et ce n'est pas « zéro Pokémon »", () => {
  assertEquals(lireMonMarche(null), null);
  assertEquals(lireMonMarche(undefined), null);
  assertEquals(lireMonMarche({ pokedollars: 5, pokemon: [] }), {
    pokedollars: 5,
    pokemon: [],
  });
  const lu = lireMonMarche({
    pokedollars: 305,
    pokemon: [
      { ...GOUPIX, id: A, ou: "boite", boite: 3, empeche: null },
      { ...GOUPIX, id: A, ou: "equipe", boite: 0, empeche: "DERNIER" },
    ],
  });
  assertEquals(lu?.pokemon.map((p) => p.rang), ["Boîte 3", "Équipe"]);
  assertStringIncludes(erreurPour(lu!.pokemon[1]), "Braise est ton dernier Pokémon");
});

Deno.test("les faits d'un Pokémon : l'espèce revient quand un surnom la cache", () => {
  assertEquals(faitsDe(ANNONCE.carte), "Goupix, Niv. 14, femelle, Feu");
  assertEquals(
    faitsDe({ ...ANNONCE.carte, surnom: null, sexe: "inconnu", types: ["roche", "eau"] }),
    "Niv. 14, Roche et Eau",
  );
});

Deno.test("ce qu'on cherche se compare, sans jamais interdire", () => {
  const kabuto = { ...ANNONCE.carte, especeId: 140, espece: "Kabuto", surnom: null };
  assertEquals(correspond(ANNONCE, { ...kabuto, niveau: 5 }), true);
  assertEquals(correspond(ANNONCE, { ...kabuto, niveau: 4 }), false, "SOUS LE NIVEAU DEMANDÉ");
  const parType = { ...ANNONCE, voeuEspeceId: null, voeuEspece: null, voeuType: "roche" };
  assertEquals(correspond(parType, { ...kabuto, types: ["roche", "eau"] }), true);
  assertEquals(correspond({ ...parType, voeuType: null }, kabuto), null);
  assertStringIncludes(
    avisSur(ANNONCE, { ...kabuto, niveau: 4 }),
    "Tu peux le proposer quand même",
  );
});

Deno.test("la colonne de droite dit le prix, le souhait ou le don", () => {
  assertEquals(contreQuoi(ANNONCE), { quoi: "Kabuto", detail: "à partir du niveau 5" });
  assertStringIncludes(contreQuoi({ ...ANNONCE, sorte: "vente", prix: 300 }).quoi, "300");
  assertEquals(contreQuoi({ ...ANNONCE, sorte: "don" }).quoi, "Rien");
});

const CARTE = { especeId: 37, niveau: 14, sexe: "f", surnom: null } as const;
const RETIRE: Geste = { quoi: "retire", annonceId: A, carte: CARTE };
const PROPOSE: Geste = {
  quoi: "propose",
  annonceId: A,
  pokemonId: A,
  carte: { ...CARTE, especeId: 140 },
  contre: CARTE,
  pseudo: "Erin Kavanagh",
};

Deno.test("LA PROPOSITION PRÉVIENT LE PROPRIÉTAIRE, et se relit", () => {
  const texte = texteDuGeste(PROPOSE, nom);
  assert(texte.startsWith('@"Erin Kavanagh" Je te propose Kabuto contre Goupix.'), texte);
  assertEquals(lireLeGeste(texte), PROPOSE);
});

Deno.test("PLUSIEURS GESTES DANS UNE RÉPONSE, et le texte du joueur reste", () => {
  const un = ecrireLesGestes("Bonjour à tous !", [RETIRE], nom);
  const deux = ecrireLesGestes(un, [...gestesDeLaReponse(un), PROPOSE], nom);
  assertEquals(gestesDeLaReponse(deux), [RETIRE, PROPOSE]);
  assert(deux.startsWith("Bonjour à tous !\n\nJe retire"), deux);
  const moins = ecrireLesGestes(deux, [PROPOSE], nom);
  assert(!moins.includes("Je retire"), "la phrase part avec son marqueur");
  assertEquals(ecrireLesGestes(deux, [], nom), "Bonjour à tous !");
});

Deno.test("CE QUE LE JOUEUR CITE N'EST NI COMPTÉ, NI ABÎMÉ", () => {
  const cite = `[quote="Erin"]${texteDuGeste(RETIRE, nom)}[/quote]\nElle est encore là ?`;
  assertEquals(gestesDeLaReponse(cite), []);
  assert(ecrireLesGestes(cite, [PROPOSE], nom).startsWith(cite));
});

const vente = (n: number, prix = 10): Geste => ({
  quoi: "annonce",
  sorte: "vente",
  pokemonId: A.slice(0, -1) + n,
  carte: CARTE,
  voeu: { quoi: "tout" },
  prix,
  mot: "",
});
const MIEN = {
  pokedollars: 305,
  pokemon: [1, 2].map((n) => ({
    ...ANNONCE.carte,
    id: A.slice(0, -1) + n,
    rang: "Équipe",
    empeche: null,
  })),
};

Deno.test("CHANGER D'AVIS REMPLACE, un autre Pokémon s'ajoute", () => {
  const un = ajouter([], vente(1, 10), null) as readonly Geste[];
  assertEquals(ajouter(un, vente(1, 20), null), [vente(1, 20)]);
  assertEquals((ajouter(un, vente(2), null) as readonly Geste[]).length, 2);
});

Deno.test("VENDRE TOUS SES POKÉMON DANS UN MESSAGE EST ARRÊTÉ AVANT L'ENVOI", () => {
  assertStringIncludes(ajouter([vente(1)], vente(2), MIEN) as string, "ton dernier Pokémon");
  assertEquals((ajouter([], vente(2), MIEN) as readonly Geste[]).length, 1);
});

Deno.test("L'ARGENT SE COMPTE SUR TOUT LE MESSAGE", () => {
  const achat = (annonceId: string, prix: number): Geste => ({
    quoi: "prend",
    annonceId,
    carte: CARTE,
    prix,
    pseudo: "Erin",
  });
  assertStringIncludes(
    ajouter([achat("a", 300)], achat("b", 10), MIEN) as string,
    "il te manque 5 ₽",
  );
});

Deno.test("dix demandes au plus", () => {
  const dix = Array.from({ length: 10 }, (_, i) => vente(i));
  assert(typeof ajouter(dix, RETIRE, null) === "string");
  assert(typeof ajouter(dix, vente(3, 99), null) !== "string", "en remplacer une reste permis");
});

Deno.test("chaque état a ses mots, y compris avant le passage du Maître du Jeu", () => {
  assertStringIncludes(etatDit(PROPOSE, null), "prochain passage");
  for (const e of ["attend", "acceptee", "refusee", "caduque", "refus"]) {
    assert(etatDit(PROPOSE, e) !== "", e);
  }
});

Deno.test("l'espèce se tape sans accent", () => {
  const noms = new Map([[133, "Évoli"], [142, "Ptéra"]]);
  assertEquals(especeDite(" evoli ", noms), 133);
  assertEquals(especeDite("Mewtwo", noms), null);
  assertEquals(especeDite("", noms), null);
});
