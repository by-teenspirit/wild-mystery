//  UNE ESPÈCE DU CATALOGUE DOIT AVOIR SA MIGRATION.
//
//  « Il ne reconnaît pas le starter Rocabot Tempo Perso » (30 décembre).
//  Les 39 formes de la veille n'étaient que dans `supabase/seeds/`, que
//  personne ne rejoue : la page les proposait, la base les refusait, et
//  tout était vert parce que la base des tests, elle, sème tout.
import { assertEquals } from "@std/assert";

const RACINE = new URL("../../", import.meta.url);

/** Les espèces que la vraie base avait avant la 0205, relevées le 30
 *  décembre 2026. Ce nombre ne bouge plus : une nouvelle espèce passe
 *  par une migration. */
const DEJA_LA = 955;

Deno.test("CHAQUE ESPÈCE DU CATALOGUE arrive dans la vraie base par une migration", async () => {
  const lu = JSON.parse(await Deno.readTextFile(new URL("data/especes.json", RACINE)));
  const catalogue = new Set(Object.keys(lu.especes).map(Number));
  const migrees = new Set<number>();
  for await (const f of Deno.readDir(new URL("supabase/migrations/", RACINE))) {
    const sql = await Deno.readTextFile(new URL(`supabase/migrations/${f.name}`, RACINE));
    for (const bloc of sql.matchAll(/insert into espece \([^;]*;/g)) {
      for (const [, id] of bloc[0].matchAll(/^\s*\((\d+), '/gm)) migrees.add(Number(id));
    }
  }
  assertEquals([...migrees].filter((id) => !catalogue.has(id)), []);
  assertEquals(
    catalogue.size - migrees.size,
    DEJA_LA,
    "une espèce ajoutée à data/especes.json n'a pas sa migration : voir la 0205",
  );
});
