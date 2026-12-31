import { assertEquals } from "@std/assert";
import { FauneEnFichiers } from "./fichiers.ts";
import { parentsDepuis } from "../../navigateur/faune.ts";

Deno.test("L'ANNEXE ANNONCE CE QUE LA RELÈVE FAIT ÉCLORE, zone par zone", async () => {
  //  Deux lectures de data/evolutions.json : si l'une change sans
  //  l'autre, la page promet un Pokémon qu'aucun œuf ne donne.
  const racine = new URL("../../../", import.meta.url);
  const lire = (c: string) => Deno.readTextFile(new URL(c, racine));
  const releve = new FauneEnFichiers(lire, "");
  const parents = parentsDepuis(JSON.parse(await lire("data/evolutions.json")));
  const { zones } = JSON.parse(await lire("data/zones.json")) as {
    zones: { forumId: number }[];
  };
  const ecarts: number[] = [];
  for (const z of zones) {
    const { conditions } = JSON.parse(await lire(`data/faune/${z.forumId}.json`)) as {
      conditions: { jour: { espece: number }[] };
    };
    for (const e of conditions.jour) {
      let ici: number | null = e.espece;
      while (ici !== null) {
        const avant: number | null = await releve.prevolutionDe(ici);
        if ((parents.get(ici) ?? null) !== avant) ecarts.push(ici);
        ici = avant;
      }
    }
  }
  assertEquals(zones.length, 17);
  assertEquals(ecarts, []);
});
