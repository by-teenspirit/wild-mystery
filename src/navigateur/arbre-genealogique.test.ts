import { assert, assertEquals } from "@std/assert";
import {
  type Arbre,
  arbreDepuis,
  cadreDuClan,
  ceQuiManque,
  familleDepuis,
  initiales,
  liaisonsDe,
  lignesDuClan,
  motCourtDeLaLiaison,
  motDeLaLiaison,
  type Personne,
  personneDeLaProposition,
  personnesDepuis,
  placesDuClan,
  pourLaBase,
  propositionsDepuis,
  rangeesDeLArbre,
  refusDeLArbre,
} from "./arbre-genealogique.ts";

const P = (nom: string, generation: number, etiquette: string, cote = ""): Personne => ({
  nom,
  generation,
  etiquette,
  cote,
  image: "",
  cible: null,
  aUnArbre: false,
  parti: false,
});

const ARBRE: Arbre = {
  pseudo: "Jake Dalziel",
  avatar: "https://exemple.fr/jake.png",
  personnes: [
    P("Albert Dalziel", -2, "grand-père", "Côté père"),
    P("Yves Lune", -2, "grand-père", "Côté mère"),
    P("Henri Dalziel", -1, "père", "Côté père"),
    P("Erin Kavanagh", 0, "demi-sœur", "Fratrie"),
    P("Xaden Dalziel", 0, "frère", "Fratrie"),
    P("Tim Dalziel", 1, "fils"),
  ],
};

Deno.test("LA BASE SE LIT PRUDEMMENT : sans nom ou hors de l'arbre, une ligne tombe", () => {
  const lues = personnesDepuis([
    { nom: "Henri", generation: -1, etiquette: "père", image: "http://pas-sur", cible: 0 },
    { nom: "", generation: 0, etiquette: "x" },
    { nom: "Loin", generation: 7, etiquette: "x" },
    "rien",
  ]);
  assertEquals(lues.length, 1);
  assertEquals([lues[0].image, lues[0].cible], ["", null]);
  assertEquals(arbreDepuis({ pseudo: "Jake", personnes: [] }), null);
  assertEquals(arbreDepuis(null), null);
});

Deno.test("LES INITIALES d'un rond sans image", () => {
  assertEquals(initiales("Albert Dalziel †"), "AD");
  assertEquals(initiales("Jean-Pierre de la Tour"), "JT");
  assertEquals(initiales("Émile"), "É");
});

Deno.test("LES RANGÉES vont des plus anciens aux plus jeunes, par côté", () => {
  const r = rangeesDeLArbre(ARBRE);
  assertEquals(r.map((x) => x.titre), [
    "Grands-parents",
    "Parents",
    "Sa génération",
    "Enfants",
  ]);
  assertEquals(r[0].cotes.map((c) => c.titre), ["Côté père", "Côté mère"]);
  //  LUI, AU MILIEU DE SA FRATRIE.
  const fratrie = r[2].cotes.find((c) => c.titre === "Fratrie")!;
  assertEquals(fratrie.visibles.map((p) => p.nom), [
    "Erin Kavanagh",
    "Jake Dalziel",
    "Xaden Dalziel",
  ]);
  assertEquals(fratrie.visibles[1].lui, true);
  assertEquals(fratrie.visibles[1].image, "https://exemple.fr/jake.png");
});

Deno.test("SANS FRATRIE NI PERSONNE DE SA GÉNÉRATION, il a quand même sa rangée", () => {
  const r = rangeesDeLArbre({ ...ARBRE, personnes: [P("Henri", -1, "père")] });
  assertEquals(r.map((x) => x.titre), ["Parents", "Sa génération"]);
  assertEquals(r[1].cotes[0].visibles.map((p) => p.lui), [true]);
});

Deno.test("UN ARBRE CHARGÉ : les ronds rétrécissent au-delà de six, la fin se replie au-delà de dix", () => {
  const cousins = Array.from(
    { length: 13 },
    (_, i) => P(`Cousin ${i + 1}`, 0, "cousin", "Cousins"),
  );
  const r = rangeesDeLArbre({ ...ARBRE, personnes: [...ARBRE.personnes, ...cousins] });
  const gen = r.find((x) => x.generation === 0)!;
  assert(gen.serree);
  const c = gen.cotes.find((x) => x.titre === "Cousins")!;
  assertEquals([c.visibles.length, c.replies.length], [8, 5]);
  assert(!r.find((x) => x.generation === -2)!.serree);
});

const FAMILLE = familleDepuis({
  noeuds: [
    { forumUserId: 1, pseudo: "Jake Dalziel", pas: 0 },
    { forumUserId: 2, pseudo: "Erin Kavanagh", pas: 1, aUnArbre: true },
    { forumUserId: 3, pseudo: "Moira Kavanagh", pas: 2 },
    { forumUserId: 4, pseudo: "Nora Vasquez", pas: 1 },
  ],
  traits: [
    { de: 1, vers: 2, etiquette: "demi-sœur", generation: 0 },
    { de: 2, vers: 1, etiquette: "demi-frère", generation: 0 },
    { de: 2, vers: 3, etiquette: "mère", generation: -1 },
    { de: 1, vers: 4, etiquette: "cousine", generation: 0 },
    { de: 4, vers: 1, etiquette: "oncle", generation: -1 },
    { de: 1, vers: 99, etiquette: "hors famille", generation: 0 },
  ],
})!;

Deno.test("LA VUE RELIÉE réunit les deux sens, et sait quand ils se répondent", () => {
  const l = liaisonsDe(FAMILLE);
  assertEquals(l.length, 3);
  const erin = l.find((x) => x.b === 2)!;
  //  « DEMI-SŒUR » ET « DEMI-FRÈRE » DISENT LA MÊME CHOSE : même génération.
  assert(erin.accord);
  const nora = l.find((x) => x.b === 4)!;
  assert(!nora.accord, "cousine d'un côté, oncle de l'autre : pas d'accord");
  assert(!l.find((x) => x.b === 3)!.accord, "un seul l'a dit");
  const noms = new Map(FAMILLE.noeuds.map((n) => [n.forumUserId, n.pseudo]));
  assertEquals(motDeLaLiaison(erin, 1, noms), "demi-sœur");
  assertEquals(motDeLaLiaison(nora, 1, noms), "cousine / oncle selon Nora Vasquez");
  assertEquals(
    motDeLaLiaison(l.find((x) => x.b === 3)!, 3, noms),
    "« mère » selon Erin Kavanagh",
  );
});

Deno.test("LA VUE RELIÉE se pose toujours pareil, le personnage au centre", () => {
  const a = placesDuClan(FAMILLE, 1);
  const b = placesDuClan(FAMILLE, 1);
  assertEquals([...a.entries()], [...b.entries()]);
  assertEquals(a.get(1), { x: 360, y: 210 });
  assertEquals(a.size, 4);
  for (const { x, y } of a.values()) assert(x >= 0 && x <= 720 && y >= 0 && y <= 420);
  //  DEUX VOISINS SE POSENT À GAUCHE ET À DROITE, pas en colonne.
  assert(a.get(2)!.x < 360 && a.get(4)!.x > 360);
  //  AUCUN ROND N'EN CHEVAUCHE UN AUTRE.
  const tous = [...a.values()];
  for (const [i, p] of tous.entries()) {
    for (const q of tous.slice(i + 1)) assert(Math.hypot(p.x - q.x, p.y - q.y) > 70);
  }
});

Deno.test("AU TÉLÉPHONE, la vue reliée se lit en lignes", () => {
  const { directes, autres } = lignesDuClan(FAMILLE, 1);
  assertEquals(directes, [
    "Demi-sœur : Erin Kavanagh",
    "Cousine / oncle selon Nora Vasquez : Nora Vasquez",
  ]);
  assertEquals(autres, ["Dans l'arbre de Erin Kavanagh : Moira Kavanagh, mère"]);
});

Deno.test("UNE FAMILLE D'UN SEUL, OU SANS TRAIT, NE SE DESSINE PAS", () => {
  assertEquals(familleDepuis({ noeuds: [{ forumUserId: 1 }], traits: [] }), null);
  assertEquals(familleDepuis(null), null);
});

Deno.test("LA RÉCIPROQUE PROPOSÉE : génération inverse, mot de départ à corriger", () => {
  const [p] = propositionsDepuis([
    { forumUserId: 8, pseudo: "Henri Dalziel", etiquette: "fils", generation: 1, avatar: "" },
  ]);
  const personne = personneDeLaProposition(p);
  assertEquals([personne.generation, personne.etiquette, personne.cible], [-1, "parent", 8]);
  const cousin = personneDeLaProposition({ ...p, etiquette: "cousine", generation: 0 });
  assertEquals([cousin.generation, cousin.etiquette], [0, "cousin·e"]);
  assertEquals(
    personneDeLaProposition({ ...p, etiquette: "épouse", generation: 0 }).etiquette,
    "conjoint·e",
  );
  assertEquals(
    personneDeLaProposition({ ...p, etiquette: "demi-sœur", generation: 0 }).etiquette,
    "frère ou sœur",
  );
});

Deno.test("CE QUI MANQUE avant l'envoi, et ce que disent les refus", () => {
  assertEquals(ceQuiManque(P("", 0, "frère")), "Il manque son nom.");
  assertEquals(ceQuiManque(P("Xaden", 0, " ")), "Il manque sa place.");
  assertEquals(
    ceQuiManque({ ...P("Xaden", 0, "frère"), image: "http://a" }),
    "L'image doit être une adresse en https://.",
  );
  assertEquals(ceQuiManque(P("Xaden", 0, "frère")), null);
  assert(refusDeLArbre("TROP_DE_LIGNES").includes("40"));
  assert(refusDeLArbre("rien").includes("Réessaie"));
  assertEquals(pourLaBase(P(" Xaden ", 0, " frère ")).nom, "Xaden");
});

Deno.test("SUR LE TRAIT, UN MOT COURT ; la boîte tient juste les ronds", () => {
  const l = liaisonsDe(FAMILLE);
  assertEquals(motCourtDeLaLiaison(l.find((x) => x.b === 4)!, 1), "cousine / oncle");
  assertEquals(motCourtDeLaLiaison(l.find((x) => x.b === 3)!, 2), "mère");
  const c = cadreDuClan(new Map([[1, { x: 100, y: 200 }], [2, { x: 300, y: 200 }]]));
  assertEquals(c, { x: 20, y: 160, largeur: 360, hauteur: 96 });
});
