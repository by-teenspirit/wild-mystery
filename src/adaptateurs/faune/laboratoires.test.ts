// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/laboratoires.test.ts
//
//  Ce que ces tests protègent.
//
//  **Que le vrai fichier se relise.** `data/laboratoires.json` dit à la
//  relève où aller chercher les paniers d'analyse. Mal écrit, elle lit
//  le sujet 0 : zéro panier trouvé, curseur avancé, journal vert, et
//  les joueurs attendent une réponse qui ne viendra jamais. C'est la
//  panne la plus coûteuse de ce fichier, parce qu'elle ne fait aucun
//  bruit — le laboratoire est resté muet du 12 octobre au 11 décembre
//  pour une raison de cette famille.
//
//  **Qu'un refus soit nommé.** Chaque message d'erreur porte la ligne
//  fautive et ce qu'on attendait : c'est ce qu'on lira à trois heures
//  du matin, pas ce fichier.
//
//  **Que le doublon soit refusé.** La mise en file est idempotente, donc
//  rien ne casserait ; mais le bilan compterait les demandes en double,
//  et un journal qui ment est une panne qu'on cherche ailleurs.
// ════════════════════════════════════════════════════════════════════

import { assertEquals, assertThrows } from "@std/assert";
import { DonneesIllisibles } from "./fichiers.ts";
import { laboratoiresDepuis, LaboratoiresEnFichiers } from "./laboratoires.ts";

Deno.test("LE VRAI FICHIER DU DÉPÔT SE RELIT", async () => {
  //  PAS UN EXEMPLE : celui que la relève lira. Un fichier qu'on
  //  n'ouvre jamais dans un test est un fichier qu'on découvre cassé en
  //  production, toutes les cinq minutes.
  const texte = await Deno.readTextFile("data/laboratoires.json");
  const lus = laboratoiresDepuis(texte);
  assertEquals(lus.length, 1);
  assertEquals(lus[0].sujetId, 99);
});

Deno.test("CHAQUE LABORATOIRE EST HORS DE « MES RP » : il a sa ligne dans `sujet_hors_rp`", async () => {
  //  « Ramener un fossile à la vie ne doit pas non plus apparaître dans
  //  "Mes RP" » — 23 décembre. Un laboratoire est rangé dans un forum de
  //  ville (f25, sous Samaragd), donc dans un forum de RP : seule sa
  //  ligne dans `sujet_hors_rp` (0145) l'empêche d'entrer dans le
  //  carnet. Un laboratoire ajouté au fichier sans sa ligne y entrerait
  //  en silence.
  const lus = laboratoiresDepuis(await Deno.readTextFile("data/laboratoires.json"));
  let sql = "";
  for await (const f of Deno.readDir("supabase/migrations")) {
    if (f.name.endsWith(".sql")) {
      sql += await Deno.readTextFile(`supabase/migrations/${f.name}`);
    }
  }
  const horsRp = new Set<number>();
  for (const bloc of sql.matchAll(/insert into sujet_hors_rp[^;]*;/gi)) {
    for (const m of bloc[0].matchAll(/\(\s*(\d+)\s*,/g)) horsRp.add(Number(m[1]));
  }
  assertEquals(lus.filter((l) => !horsRp.has(l.sujetId)), []);
});

Deno.test("un laboratoire se lit", () => {
  assertEquals(
    laboratoiresDepuis('{"laboratoires":[{"sujetId":99,"nom":"Le musée"}]}'),
    [{ sujetId: 99 }],
  );
});

Deno.test("plusieurs laboratoires se lisent, dans l'ordre", () => {
  //  Deux dans le même forum est permis ici, et c'est la différence
  //  avec les comptoirs : le curseur est tenu par sujet depuis la 0117.
  assertEquals(
    laboratoiresDepuis('{"laboratoires":[{"sujetId":99},{"sujetId":1040}]}'),
    [{ sujetId: 99 }, { sujetId: 1040 }],
  );
});

Deno.test("une liste vide se lit, et ne fait rien", () => {
  //  C'est la façon de fermer le laboratoire sans toucher au code.
  assertEquals(laboratoiresDepuis('{"laboratoires":[]}'), []);
});

Deno.test("un JSON cassé est refusé en le disant", () => {
  const e = assertThrows(
    () => laboratoiresDepuis("{pas du json"),
    DonneesIllisibles,
  );
  assertEquals(String(e).includes("JSON illisible"), true);
});

Deno.test("une liste absente ou mal typée est refusée", () => {
  for (const texte of ['{"laboratoires":{}}', "{}", '{"laboratoires":"t99"}', "null"]) {
    const e = assertThrows(() => laboratoiresDepuis(texte), DonneesIllisibles);
    assertEquals(String(e).includes("doit être un tableau"), true, texte);
  }
});

Deno.test("UN SUJET ABSENT, NUL OU NÉGATIF EST REFUSÉ", () => {
  //  LE CAS QUI COMPTE. Sans ce refus, `sujetId` vaudrait `undefined`,
  //  l'appel lirait le sujet 0, et tout aurait l'air de marcher.
  for (
    const quoi of [
      "{}",
      '{"sujetId":0}',
      '{"sujetId":-99}',
      '{"sujetId":"99"}',
      '{"sujetId":9.5}',
      '{"sujetId":null}',
    ]
  ) {
    const e = assertThrows(
      () => laboratoiresDepuis(`{"laboratoires":[${quoi}]}`),
      DonneesIllisibles,
    );
    assertEquals(String(e).includes("laboratoires[0].sujetId"), true, quoi);
    assertEquals(String(e).includes("entier positif attendu"), true, quoi);
  }
});

Deno.test("une entrée qui n'est pas un objet est refusée", () => {
  for (const quoi of ["99", "null", '"t99"', "[]"]) {
    if (quoi === "[]") continue; //  un tableau EST un objet : il tombe sur sujetId
    const e = assertThrows(
      () => laboratoiresDepuis(`{"laboratoires":[${quoi}]}`),
      DonneesIllisibles,
    );
    assertEquals(String(e).includes("laboratoires[0] : objet attendu"), true, quoi);
  }
});

Deno.test("LE MÊME SUJET DEUX FOIS EST REFUSÉ", () => {
  const e = assertThrows(
    () => laboratoiresDepuis('{"laboratoires":[{"sujetId":99},{"sujetId":99}]}'),
    DonneesIllisibles,
  );
  assertEquals(String(e).includes("laboratoires[1]"), true);
  assertEquals(String(e).includes("en double"), true);
});

Deno.test("LE FICHIER EST LU UNE FOIS PAR PASSAGE", async () => {
  //  La liste ne change pas en cours de passage, et la relire par
  //  laboratoire ferait un appel réseau de plus pour la même réponse.
  const demandes: string[] = [];
  const labos = new LaboratoiresEnFichiers((chemin) => {
    demandes.push(chemin);
    return Promise.resolve('{"laboratoires":[{"sujetId":99}]}');
  }, "https://exemple.invalid/");

  const tous = await Promise.all([
    labos.laboratoires(),
    labos.laboratoires(),
    labos.laboratoires(),
  ]);

  assertEquals(demandes, ["https://exemple.invalid/data/laboratoires.json"]);
  //  ET LA RACINE EST DANS LE CHEMIN : un `data/` oublié ne se voit
  //  qu'en production. C'est la règle 41 du garde-fou, mesurée ici.
  assertEquals(tous[0], [{ sujetId: 99 }]);
  assertEquals(tous[1], tous[0]);
});
