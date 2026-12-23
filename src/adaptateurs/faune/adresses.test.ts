// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/adresses.test.ts
//
//  Ce que ces tests protègent.
//
//  **Que les deux sources tombent indépendamment.** C'est la raison
//  d'être de cet adaptateur : les objets du catalogue viennent de
//  PokéAPI, les fossiles du dépôt, et un fichier illisible ne doit
//  emporter que ses propres images. Le `catch` est posé PAR LECTURE,
//  pas autour des deux — c'est une ligne de code, et c'est tout l'écart
//  entre « pas de sprite de fossile » et « plus un seul sprite ».
//
//  **Que rien ne soit lu deux fois dans un passage.** Dix fouilles dans
//  le même tour, c'est dix messages et deux lectures. La règle de
//  `VignettesEnFichiers` et de `ButinEnFichiers`, pour la même raison.
//
//  **Qu'un échec complet ne lève pas.** Le composeur rend `null`, le
//  message part sans image. Une fouille qui resterait en file parce
//  qu'un sprite manque serait le défaut du 3 décembre repris par
//  l'autre bout.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { AdressesEnFichiers } from "./adresses.ts";
import { VignettesEnFichiers } from "./vignettes.ts";
import type { Fossile, ReglesDeFossile } from "../../domaine/fossile.ts";
import type { TableDesFossiles } from "../../application/ports.ts";

const BASE = "https://raw.githubusercontent.com/PokeAPI/sprites/abc123/sprites/items";
const DEPOT = "https://by-teenspirit.github.io/wild-mystery/";

//  LE VRAI FOSSILE PLAQUE, numéros compris : ils viennent de
//  `data/fossiles.json`, pas d'une invention.
const PLAQUE: Fossile = {
  clef: "plaque",
  objet: "Fossile Plaque",
  id: 991008,
  morceauId: 991108,
  especeId: 348,
  espece: "Carapagos",
};

function carteBrute(): string {
  return JSON.stringify({
    base: BASE,
    slugs: ["potion"],
    parIdentifiant: { "990020": "potion" },
  });
}

/** La table des fossiles, et le compte de ses lectures. */
class TableEnMemoire implements TableDesFossiles {
  lectures = 0;
  constructor(private readonly quoi: readonly Fossile[] | Error) {}
  fossiles(): Promise<readonly Fossile[]> {
    this.lectures++;
    return this.quoi instanceof Error ? Promise.reject(this.quoi) : Promise.resolve(this.quoi);
  }
  regles(): Promise<ReglesDeFossile> {
    throw new Error("le composeur d'adresses n'a pas à lire les règles");
  }
}

/** Le lecteur de texte, et le compte de ses appels. */
function lecteur(quoi: string | Error): {
  lire: (chemin: string) => Promise<string>;
  appels: string[];
} {
  const appels: string[] = [];
  return {
    appels,
    lire: (chemin: string) => {
      appels.push(chemin);
      return quoi instanceof Error ? Promise.reject(quoi) : Promise.resolve(quoi);
    },
  };
}

Deno.test("LES DEUX SOURCES SERVENT, CHACUNE POUR LA SIENNE", async () => {
  const l = lecteur(carteBrute());
  const a = new AdressesEnFichiers(
    new VignettesEnFichiers(l.lire),
    new TableEnMemoire([PLAQUE]),
    DEPOT,
  );
  const adresse = await a.composer();
  assert(adresse !== null);
  assertEquals(adresse(990020), `${BASE}/potion.png`);
  assertEquals(adresse(991008), `${DEPOT}img/fossiles/plaque/entier.png`);
  assertEquals(adresse(991108), `${DEPOT}img/fossiles/plaque/centre-1.png`);
});

Deno.test("UN CATALOGUE ILLISIBLE NE COÛTE QUE SES OBJETS", async () => {
  const l = lecteur(new Error("HTTP 404"));
  const a = new AdressesEnFichiers(
    new VignettesEnFichiers(l.lire),
    new TableEnMemoire([PLAQUE]),
    DEPOT,
  );
  const adresse = await a.composer();
  assert(adresse !== null, "les fossiles sont partis avec le catalogue");
  assertEquals(adresse(990020), null);
  assertEquals(adresse(991008), `${DEPOT}img/fossiles/plaque/entier.png`);
});

Deno.test("UNE TABLE DE FOSSILES ILLISIBLE NE COÛTE QUE LES FOSSILES", async () => {
  const l = lecteur(carteBrute());
  const a = new AdressesEnFichiers(
    new VignettesEnFichiers(l.lire),
    new TableEnMemoire(new Error("HTTP 500")),
    DEPOT,
  );
  const adresse = await a.composer();
  assert(adresse !== null, "le catalogue est parti avec les fossiles");
  assertEquals(adresse(990020), `${BASE}/potion.png`);
  assertEquals(adresse(991008), null);
});

Deno.test("LES DEUX ILLISIBLES RENDENT NULL, SANS LEVER", async () => {
  //  C'est ce qui fait qu'une fouille part sans image au lieu de
  //  rester en file.
  const l = lecteur(new Error("HTTP 404"));
  const a = new AdressesEnFichiers(
    new VignettesEnFichiers(l.lire),
    new TableEnMemoire(new Error("HTTP 500")),
    DEPOT,
  );
  assertEquals(await a.composer(), null);
});

Deno.test("TOUT EST LU UNE FOIS, MÊME POUR DIX FOUILLES", async () => {
  const l = lecteur(carteBrute());
  const table = new TableEnMemoire([PLAQUE]);
  const a = new AdressesEnFichiers(new VignettesEnFichiers(l.lire), table, DEPOT);

  //  Dix appels d'affilée, comme dix fouilles du même passage — et en
  //  parallèle, parce que c'est ainsi que la tâche les enchaînerait si
  //  elle se mettait à le faire.
  const tous = await Promise.all(Array.from({ length: 10 }, () => a.composer()));

  assertEquals(l.appels.length, 1, `le catalogue lu ${l.appels.length} fois`);
  assertEquals(table.lectures, 1, `les fossiles lus ${table.lectures} fois`);
  //  ET LES DIX RENDENT LE MÊME COMPOSEUR : c'est la promesse qui est
  //  gardée, pas son résultat recalculé à chaque fois.
  assertEquals(new Set(tous).size, 1);
});

Deno.test("LE CHEMIN DEMANDÉ PORTE LA RACINE", async () => {
  //  Même piège que la règle 41 du garde-fou : un `data/` oublié ne se
  //  voit qu'en production, toutes les cinq minutes.
  const l = lecteur(carteBrute());
  const a = new AdressesEnFichiers(
    new VignettesEnFichiers(l.lire, DEPOT),
    new TableEnMemoire([PLAQUE]),
    DEPOT,
  );
  await a.composer();
  assertEquals(l.appels, [`${DEPOT}data/vignettes-objets.json`]);
});

Deno.test("LA PIÈCE ET L'ŒUF NE LISENT RIEN : leurs dessins sont dans le dépôt", () => {
  //  Ni le catalogue ni la table des fossiles ne sont lus, même s'ils
  //  sont illisibles : ces deux adresses tiennent les jours où les
  //  autres sources tombent.
  const l = lecteur(new Error("HTTP 404"));
  const a = new AdressesEnFichiers(
    new VignettesEnFichiers(l.lire),
    new TableEnMemoire([PLAQUE]),
    DEPOT,
  );
  assertEquals(a.pokedollars(), `${DEPOT}img/fouille/pokedollars.svg`);
  assertEquals(a.oeuf(), `${DEPOT}img/fouille/oeuf.svg`);
  assertEquals(l.appels, []);
});
