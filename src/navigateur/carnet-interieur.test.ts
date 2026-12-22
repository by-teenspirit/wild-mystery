// ════════════════════════════════════════════════════════════════════
//  src/navigateur/carnet-interieur.test.ts
//
//  Ce que le carnet lit, la DERNIÈRE version de `carnet_interieur` doit
//  le rendre.
//
//  POURQUOI CE TEST. La 0119 a réécrit la fonction pour y ajouter
//  `boites`, en partant de la version de la 0084. Elle a effacé sans
//  bruit ce que la 0091 et la 0109 y avaient mis : les quatre cases,
//  ce qui attend une place, les CT possibles, les réponses du
//  Dashboard. Le carnet, prudent, n'affiche rien quand une clé manque —
//  et c'est exactement pour ça que personne ne l'a vu pendant une
//  semaine. Relevé par Callista le 22 décembre : la fiche d'Absol
//  n'avait plus de bloc « Ses attaques ».
//
//  `create or replace` remplace TOUT le corps : chaque nouvelle
//  version doit reprendre la précédente en entier. Ce test lit la
//  dernière définition dans l'ordre des migrations et vérifie qu'elle
//  rend encore chaque clé que le carnet attend.
// ════════════════════════════════════════════════════════════════════

import { assert } from "@std/assert";

const DOSSIER = "supabase/migrations";

/** Les clés que le carnet lit, et la migration qui les a apportées. */
const CLES: readonly [string, string][] = [
  ["avatar", "0084"],
  ["capacites", "0091"],
  ["enAttente", "0091"],
  ["ctPossibles", "0091"],
  ["reponses", "0109"],
  ["boites", "0119"],
];

async function derniereDefinition(): Promise<{ fichier: string; corps: string }> {
  const noms: string[] = [];
  for await (const e of Deno.readDir(DOSSIER)) {
    if (e.isFile && e.name.endsWith(".sql")) noms.push(e.name);
  }
  noms.sort();
  let trouve: { fichier: string; corps: string } | null = null;
  for (const nom of noms) {
    const sql = await Deno.readTextFile(`${DOSSIER}/${nom}`);
    const debut = sql.search(/create or replace function carnet_interieur\s*\(/i);
    if (debut === -1) continue;
    const fin = sql.indexOf("$$ language", debut);
    assert(fin !== -1, `${nom} : fin de carnet_interieur introuvable`);
    trouve = { fichier: nom, corps: sql.slice(debut, fin) };
  }
  assert(trouve !== null, "aucune migration ne définit carnet_interieur");
  return trouve;
}

for (const [cle, depuis] of CLES) {
  Deno.test(`carnet_interieur rend encore « ${cle} » (depuis la ${depuis})`, async () => {
    const { fichier, corps } = await derniereDefinition();
    assert(
      corps.includes(`'${cle}'`),
      `${fichier} redéfinit carnet_interieur sans '${cle}' : elle est repartie d'une ` +
        `version antérieure à la ${depuis}`,
    );
  });
}
