import { assert, assertEquals } from "@std/assert";
import {
  aLaMain,
  type Catalogue,
  lesDernieres,
  type Medaille,
  parRayons,
  plaintes,
  score,
  seCompte,
} from "./medailles.ts";

function m(slug: string, p: Partial<Medaille> = {}): Medaille {
  return {
    slug,
    nom: slug,
    categorie: "capture",
    condition: "Posséder 5 Pokémon",
    recompense: "100 Pokédollars",
    pokedollars: 100,
    objets: [],
    mesure: "pokemon_possedes",
    seuil: 5,
    ...p,
  };
}

function cat(): Catalogue {
  return {
    categories: [
      { clef: "capture", nom: "Capture", note: "" },
      { clef: "speciale", nom: "Spéciales", note: "" },
    ],
    medailles: [
      m("a"),
      m("b"),
      m("evenement", { categorie: "speciale", mesure: null, seuil: null }),
      m("legendaire", { categorie: "speciale", mesure: null, seuil: null }),
    ],
  };
}

const rien = new Map<string, string>();
const deux = new Map([["a", "2026-11-12"], ["evenement", "2026-11-24"]]);

Deno.test("une médaille sans mesure ne se compte pas toute seule", () => {
  assertEquals(seCompte(m("a")), true);
  assertEquals(seCompte(m("a", { mesure: null, seuil: null })), false);
});

Deno.test("les rayons suivent l'ordre du sujet et comptent chacun le sien", () => {
  const r = parRayons(cat(), deux);
  assertEquals(r.map((x) => x.categorie), ["capture", "speciale"]);
  assertEquals(r[0].obtenues, 1);
  assertEquals(r[0].total, 2);
  assertEquals(r[1].obtenues, 1);
});

Deno.test("une médaille pas encore obtenue reste dans son rayon", () => {
  //  Le carnet montre le trou : c'est ce qui donne envie d'aller la
  //  chercher. Une liste des seules obtenues ne dirait rien.
  const r = parRayons(cat(), rien);
  assertEquals(r[0].medailles.length, 2);
  assert(r[0].medailles.every((x) => x.obtenueLe === null));
});

Deno.test("le score compte le catalogue, pas la carte", () => {
  //  Une médaille retirée du sujet laisse sa ligne en base. Sans cette
  //  garde, un joueur afficherait 3 / 4 pour deux médailles.
  const fantome = new Map([...deux, ["retiree-du-sujet", "2026-10-01"]]);
  assertEquals(score(cat(), fantome), { obtenues: 2, total: 4 });
});

Deno.test("les dernières sortent la plus récente d'abord", () => {
  const d = lesDernieres(cat(), deux, 5);
  assertEquals(d.map((x) => x.medaille.slug), ["evenement", "a"]);
});

Deno.test("les dernières se coupent au nombre demandé", () => {
  assertEquals(lesDernieres(cat(), deux, 1).length, 1);
});

Deno.test("le formulaire du staff ne propose que ce que la base ne voit pas", () => {
  //  Lui présenter les soixante-quatre l'inviterait à décerner une
  //  médaille que la relève allait poser la nuit même.
  assertEquals(aLaMain(cat(), rien).map((x) => x.slug), ["evenement", "legendaire"]);
});

Deno.test("le formulaire du staff retire celles déjà obtenues", () => {
  assertEquals(aLaMain(cat(), deux).map((x) => x.slug), ["legendaire"]);
});

Deno.test("les plaintes attrapent une mesure sans seuil", () => {
  const c: Catalogue = {
    ...cat(),
    medailles: [m("a", { seuil: null })],
  };
  assert(plaintes(c, new Set()).some((p) => p.includes("mesure sans seuil")));
});

Deno.test("les plaintes attrapent un objet absent du catalogue", () => {
  //  C'est l'erreur qui coûte le plus cher : decerner() lève
  //  OBJET_INCONNU et annule tout, en production.
  const c: Catalogue = {
    ...cat(),
    medailles: [m("a", { objets: [{ slug: "bonbon-imaginaire", quantite: 1 }] })],
  };
  assert(plaintes(c, new Set(["poke-ball"])).some((p) => p.includes("absent du catalogue")));
});

Deno.test("les plaintes attrapent une clef en double", () => {
  const c: Catalogue = { ...cat(), medailles: [m("a"), m("a")] };
  assert(plaintes(c, new Set()).some((p) => p.includes("deux médailles")));
});

// ── LES DONNÉES LIVRÉES ───────────────────────────────────────────────

async function livre(): Promise<Catalogue> {
  return JSON.parse(
    await Deno.readTextFile(new URL("../../data/medailles.json", import.meta.url)),
  ) as Catalogue;
}

async function slugsDesObjets(): Promise<Set<string>> {
  const d = JSON.parse(
    await Deno.readTextFile(new URL("../../data/objets.json", import.meta.url)),
  ) as { objets: { slug: string }[]; horsBoutique?: { slug: string }[] };
  return new Set([...d.objets, ...(d.horsBoutique ?? [])].map((o) => o.slug));
}

Deno.test("le catalogue livré ne porte aucune plainte", async () => {
  assertEquals(plaintes(await livre(), await slugsDesObjets()), []);
});

Deno.test("le catalogue livré compte ce que t1012 annonce", async () => {
  //  Vingt-six, dix-neuf, douze, sept. Relevé le 26 novembre 2026.
  //  Ce test est là pour qu'un changement du sujet se voie ici.
  const c = await livre();
  assertEquals(c.medailles.length, 64);
  const n = (k: string) => c.medailles.filter((m) => m.categorie === k).length;
  assertEquals([n("capture"), n("progression"), n("rp"), n("speciale")], [26, 19, 12, 7]);
});

Deno.test("treize médailles restent au staff, et pas une de plus", async () => {
  //  Ce nombre est le coût du formulaire. L'écrire ici le rend
  //  visible : chaque médaille que la relève apprend à compter le fait
  //  descendre, et personne ne l'apprend par hasard.
  const c = await livre();
  assertEquals(c.medailles.filter((m) => !seCompte(m)).length, 13);
});

Deno.test("chaque médaille livrée verse quelque chose", async () => {
  const c = await livre();
  assert(c.medailles.every((m) => m.pokedollars > 0 || m.objets.length > 0));
});
