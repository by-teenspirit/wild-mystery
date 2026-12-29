//  ICI ET PAS DANS `src/application/` : ce contrôle LIT une migration,
//  et la CI lance les cas d'usage sans droit de lecture. Il y échouait
//  à chaque push (29 décembre).
import { assert, assertStringIncludes } from "@std/assert";
import {
  phraseDuRefus,
  redigerLaReponseDuMarche,
} from "../../application/message-du-marche.ts";

const RACINE = "https://exemple.fr/wm/";
const refus = (motif: string) => ({
  etat: "refus" as const,
  motif,
  carte: { especeId: 142, espece: "Ptéra", surnom: null, niveau: 5 },
  prix: null,
  solde: null,
});

Deno.test("TOUS LES MOTIFS DE LA BASE ONT LEUR PHRASE", async () => {
  const sql = await Deno.readTextFile(
    new URL("../../../supabase/migrations/0140_le_marche_des_dresseurs.sql", import.meta.url),
  );
  const motifs = new Set([
    ...[...sql.matchAll(/marche_refus\('([A-Z_]+)'/g)].map((m) => m[1]),
    ...[...sql.matchAll(/return '([A-Z_]+)';/g)].map((m) => m[1]),
  ]);
  assert(motifs.size >= 15, [...motifs].join(" "));
  for (const m of motifs) {
    assert(!phraseDuRefus(refus(m)).includes("Préviens le staff"), m);
  }
  assertStringIncludes(redigerLaReponseDuMarche([refus("DERNIER")], RACINE), "Rien n'a bougé");
});
