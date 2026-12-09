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

Deno.test("les dernières trient aussi dans l'autre sens", () => {
  //  LE SENS INVERSE, ET CE N'EST PAS DU REMPLISSAGE : le comparateur
  //  a deux branches, et jusqu'ici une seule tournait. Une comparaison
  //  dont la moitié n'a jamais servi est une comparaison dont la
  //  moitié n'est pas vérifiée — « la plus récente d'abord » se dit
  //  aussi quand la plus récente arrive première dans le catalogue.
  const inverse = new Map([["a", "2026-11-24"], ["evenement", "2026-11-12"]]);
  const d = lesDernieres(cat(), inverse, 5);
  assertEquals(d.map((x) => x.medaille.slug), ["a", "evenement"]);
});

Deno.test("les plaintes attrapent une catégorie inconnue", () => {
  //  LE CAS EST ARRIVÉ PAR L'AUTRE BOUT : ce n'est pas la médaille qui
  //  change de rayon, c'est le rayon qui disparaît du sujet. La
  //  médaille reste rangée dans « capture », et plus personne ne sait
  //  ce que c'est — elle ne s'affiche nulle part.
  const c: Catalogue = {
    ...cat(),
    categories: [{ clef: "speciale", nom: "Spéciales", note: "" }],
    medailles: [m("a")],
  };
  assert(plaintes(c, new Set()).some((p) => p.includes("catégorie inconnue")));
});

Deno.test("les plaintes attrapent une condition vide", () => {
  //  Sans condition, la ligne du sujet est muette : le joueur voit une
  //  médaille sans savoir comment l'obtenir.
  for (const vide of ["", "   ", "\n"]) {
    const c: Catalogue = { ...cat(), medailles: [m("a", { condition: vide })] };
    assert(
      plaintes(c, new Set()).some((p) => p.includes("n'a pas de condition")),
      JSON.stringify(vide),
    );
  }
});

Deno.test("les plaintes attrapent une quantité absurde", () => {
  //  ZÉRO, NÉGATIF, À VIRGULE : `decerner()` écrirait une ligne de
  //  sac que personne ne sait lire, ou rien du tout en silence.
  for (const quantite of [0, -1, 1.5, Number.NaN]) {
    const c: Catalogue = {
      ...cat(),
      medailles: [m("a", { objets: [{ slug: "poke-ball", quantite }] })],
    };
    assert(
      plaintes(c, new Set(["poke-ball"])).some((p) => p.includes("quantité absurde")),
      String(quantite),
    );
  }
});

Deno.test("les plaintes attrapent des pokédollars absurdes", () => {
  //  Zéro est permis — une médaille peut ne verser qu'un objet. Ce qui
  //  ne l'est pas, c'est un nombre que la base refusera.
  for (const pokedollars of [-1, 1.5, Number.NaN]) {
    const c: Catalogue = { ...cat(), medailles: [m("a", { pokedollars })] };
    assert(
      plaintes(c, new Set()).some((p) => p.includes("pokédollars absurdes")),
      String(pokedollars),
    );
  }
  assertEquals(
    plaintes({ ...cat(), medailles: [m("a", { pokedollars: 0 })] }, new Set()),
    [],
  );
});
