import { assert, assertEquals } from "@std/assert";
import {
  FAMILLE_FOSSILE,
  fossilesDepuis,
  imageDuFossile,
  imageDuMorceau,
  objetsDesFossiles,
} from "./fossiles-du-sac.ts";
import { FAMILLES_DU_SAC, sacRange } from "./carnet.ts";

const VRAI = JSON.parse(await Deno.readTextFile("data/fossiles.json"));

Deno.test("LES QUINZE FOSSILES SE RELISENT DU VRAI FICHIER", () => {
  const fossiles = fossilesDepuis(VRAI);
  assertEquals(fossiles.length, 15);
  //  LE PREMIER, EN ENTIER : si `data/fossiles.json` change de forme,
  //  c'est ici qu'on le voit, pas dans une case vide du sac.
  assertEquals(fossiles[0], {
    clef: "racine",
    id: 991001,
    slug: "root-fossil",
    objet: "Fossile Racine",
    morceauId: 991101,
    espece: "Lilia",
  });
});

Deno.test("LES TRENTE OBJETS PORTENT LES NOMS DU SEED, UN À UN", async () => {
  /*  ── LE CONTRÔLE QUI TIENT TOUT LE RESTE ────────────────────────

      Le sac ne doit JAMAIS montrer un nom que la base n'a pas : un
      joueur qui lit « Morceau de Nautile » dans son carnet et
      « Morceau d'Amonita » dans un message du Maître du Jeu croit à
      deux objets.

      ON NE RECOPIE DONC PAS LES TRENTE NOMS ICI. On relit le seed —
      `supabase/seeds/fossiles.sql`, dérivé de `data/fossiles.json` par
      `outils/fossiles.py` — et on compare ligne à ligne. Renommer un
      fossile sans régénérer le seed fait tomber ce contrôle, et c'est
      exactement ce qu'on veut qu'il dise. */
  const seed = await Deno.readTextFile("supabase/seeds/fossiles.sql");
  const duSeed = new Map<number, { slug: string; nom: string; famille: string }>();
  for (const l of seed.split("\n")) {
    const t = /^\s*\((99\d{4}),\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',/.exec(l);
    if (t !== null) {
      duSeed.set(Number(t[1]), { slug: t[2], nom: t[3], famille: t[4] });
    }
  }
  assertEquals(duSeed.size, 30, "le seed ne porte pas trente objets-fossiles");

  const objets = objetsDesFossiles(fossilesDepuis(VRAI));
  assertEquals(objets.length, 30);
  for (const o of objets) {
    const attendu = duSeed.get(o.id);
    assert(attendu !== undefined, `l'objet ${o.id} (${o.nom}) n'est pas dans le seed`);
    assertEquals(o.nom, attendu.nom, `nom divergent pour ${o.id}`);
    assertEquals(o.slug, attendu.slug, `slug divergent pour ${o.id}`);
    assertEquals(o.famille, attendu.famille, `famille divergente pour ${o.id}`);
  }
});

Deno.test("CHAQUE OBJET PORTE UNE IMAGE DU DÉPÔT, ET ELLE EXISTE", async () => {
  //  PAS DE VIGNETTE POKÉAPI POUR LES FOSSILES : la carte des
  //  vignettes ne les connaît pas, et les quatre de Galar n'ont pas
  //  d'image au commit épinglé. C'est tout l'objet du champ `image`.
  //
  //  ET ON OUVRE LE DOSSIER : un chemin bien formé qui pointe sur
  //  rien, c'est trente cadres vides — la panne qu'on répare.
  for (const o of objetsDesFossiles(fossilesDepuis(VRAI))) {
    assert(o.image !== undefined && o.image !== "", `${o.nom} n'a pas d'image`);
    assert(
      o.image.startsWith("img/fossiles/"),
      `${o.nom} : image hors du dossier — ${o.image}`,
    );
    assert(!o.image.startsWith("/"), `${o.nom} : le chemin doit être relatif — ${o.image}`);
    const etat = await Deno.stat(o.image).catch(() => null);
    assert(etat !== null && etat.isFile, `${o.nom} : ${o.image} n'existe pas dans le dépôt`);
  }
});

Deno.test("LE FOSSILE MONTRE L'ENTIER, LE MORCEAU MONTRE UN MORCEAU", () => {
  assertEquals(imageDuFossile("racine"), "img/fossiles/racine/entier.png");
  assertEquals(imageDuMorceau("racine"), "img/fossiles/racine/1.png");
  const objets = objetsDesFossiles(fossilesDepuis(VRAI));
  assertEquals(objets.find((o) => o.id === 991001)?.image, "img/fossiles/racine/entier.png");
  assertEquals(objets.find((o) => o.id === 991101)?.image, "img/fossiles/racine/1.png");
});

Deno.test("LE FOSSILE NOMME SON ESPÈCE, LE MORCEAU DIT CE QU'IL MANQUE", () => {
  const objets = objetsDesFossiles(fossilesDepuis(VRAI));
  assertEquals(
    objets.find((o) => o.id === 991001)?.aQuoiCaSert,
    "Le laboratoire peut en tirer Lilia.",
  );
  assertEquals(
    objets.find((o) => o.id === 991101)?.aQuoiCaSert,
    "Trois morceaux font un fossile entier.",
  );
});

Deno.test("ILS TOMBENT DANS LA POCHE DES FOSSILES, PLUS DANS LES INCONNUS", () => {
  /*  LE DÉFAUT DU 14 DÉCEMBRE, REPRODUIT PUIS MESURÉ. Relevé dans son
      sac : « Objet n° 991003 », sans image, sous « Pas encore au
      catalogue ». La poche « Les fossiles » existait et restait vide. */
  const sac = [
    { objetId: 991003, quantite: 1 },
    { objetId: 991104, quantite: 2 },
  ];
  const sansEux = sacRange(sac, []);
  assertEquals(sansEux[0].famille, "inconnu", "le décor du défaut n'est plus le bon");
  assert(sansEux[0].lignes[0].objet.nom.startsWith("Objet n°"));

  const avecEux = sacRange(sac, objetsDesFossiles(fossilesDepuis(VRAI)));
  assertEquals(avecEux.length, 1);
  assertEquals(avecEux[0].famille, FAMILLE_FOSSILE);
  assertEquals(avecEux[0].titre, "Les fossiles");
  assertEquals(
    avecEux[0].lignes.map((l) => l.objet.nom).sort(),
    ["Morceau de Fossile Dôme", "Nautile"],
  );
});

Deno.test("LA POCHE DES FOSSILES EXISTE DANS LE RANGEMENT DU SAC", () => {
  //  Sans elle, les trente auraient un nom et retomberaient quand même
  //  dans « Pas encore au catalogue » : `sacRange` ne sort que les
  //  familles qu'il connaît.
  assert(
    FAMILLES_DU_SAC.some((f) => f.famille === FAMILLE_FOSSILE),
    "la famille des fossiles a disparu de FAMILLES_DU_SAC",
  );
});

Deno.test("UNE LIGNE INCOMPLÈTE EST ÉCARTÉE, PAS RÉPARÉE", () => {
  const brut = {
    fossiles: [
      { clef: "", id: 1, slug: "a", objet: "A", morceauId: 2, espece: "X" },
      { clef: "b", id: 1, slug: "", objet: "A", morceauId: 2, espece: "X" },
      { clef: "c", id: 1, slug: "a", objet: "", morceauId: 2, espece: "X" },
      { clef: "d", id: "1", slug: "a", objet: "A", morceauId: 2, espece: "X" },
      { clef: "e", id: 1, slug: "a", objet: "A", morceauId: 0, espece: "X" },
      { clef: "f", id: 1, slug: "a", objet: "A", morceauId: 2, espece: "X" },
    ],
  };
  const lus = fossilesDepuis(brut);
  assertEquals(lus.length, 1);
  assertEquals(lus[0].clef, "f");
});

Deno.test("UN FICHIER ABSENT OU CASSÉ NE REND RIEN, ET NE LÈVE PAS", () => {
  //  UNE PANNE DE RÉSEAU N'EST PAS UNE PANNE DE PAGE : sans les
  //  fossiles, il manque une poche au sac — avec une exception, c'est
  //  tout le carnet qui tombe.
  for (const cas of [null, undefined, 42, "fossiles", {}, { fossiles: "oui" }, []]) {
    assertEquals(
      fossilesDepuis(cas).length,
      0,
      `${JSON.stringify(cas)} a produit des fossiles`,
    );
  }
});

Deno.test("UNE ESPÈCE MANQUANTE NE FAIT PAS UNE PHRASE BOITEUSE", () => {
  const objets = objetsDesFossiles([
    {
      clef: "x",
      id: 991999,
      slug: "x-fossil",
      objet: "Fossile X",
      morceauId: 991998,
      espece: "",
    },
  ]);
  assertEquals(objets[0].aQuoiCaSert, "Le laboratoire peut le ramener à la vie.");
});
