import { assert, assertEquals } from "@std/assert";
import { TRACES } from "./module-icones-des-annexes.ts";

Deno.test("CHAQUE ICÔNE ÉCRITE DANS UNE ANNEXE A SON TRACÉ", async () => {
  //  Sans lui, le mot s'affichait par-dessus le texte (31 décembre 2026).
  const pages = new URL("../../../pages/", import.meta.url);
  const sans: string[] = [];
  let vues = 0;
  for (const f of Deno.readDirSync(pages)) {
    if (!/^annexe.*\.html$/.test(f.name)) continue;
    const page = await Deno.readTextFile(new URL(f.name, pages));
    for (const [, mot] of page.matchAll(/material-symbols-outlined"[^>]*>([^<]*)</g)) {
      vues++;
      if (TRACES[mot.trim()] === undefined) sans.push(`${f.name} : ${mot}`);
    }
  }
  assert(vues > 0);
  assertEquals(sans, []);
});
