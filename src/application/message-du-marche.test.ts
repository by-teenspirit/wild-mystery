import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { porteUneAnnonce } from "./annonce.ts";
import { aPrevenir, phraseDuRefus, redigerLaReponseDuMarche } from "./message-du-marche.ts";

const GOUPIX = { especeId: 37, espece: "Goupix", surnom: "<b>Braise", niveau: 14 };
const PTERA = { especeId: 142, espece: "Ptéra", surnom: null, niveau: 5 };
const RACINE = "https://exemple.fr/wm/";

const refus = (motif: string, plus = {}) => ({
  etat: "refus" as const,
  motif,
  carte: PTERA,
  prix: null,
  solde: null,
  ...plus,
});

Deno.test("le reçu d'un échange dit où chacun est parti, et prévient celui qui a proposé", () => {
  const v = {
    etat: "echange" as const,
    de: "Erin",
    a: "Jake",
    carte: GOUPIX,
    ou: { equipe: false, boite: 3 },
    carteRecue: PTERA,
    ouRecue: { equipe: true, boite: 1 },
  };
  const html = redigerLaReponseDuMarche([v], RACINE);
  assertEquals(aPrevenir(v), "Jake");
  assertStringIncludes(html, "chez Jake, boîte 3");
  assertStringIncludes(html, "chez Erin, dans l'équipe");
  assertStringIncludes(html, "/142.png");
  assert(porteUneAnnonce(html));
  assert(!html.includes("<b>Braise"), "UN SURNOM NE PEUT PAS POSER DE BALISE");
  assert(!html.includes("\n"), "Forumactif ferait un <br> de chaque retour");
});

Deno.test("le reçu d'une vente prévient le vendeur, et dit le prix", () => {
  const v = {
    etat: "vendu" as const,
    carte: PTERA,
    prix: 1200,
    boite: 1,
    de: "Erin",
    a: "Jake",
  };
  assertEquals(aPrevenir(v), "Erin");
  assertStringIncludes(redigerLaReponseDuMarche([v], RACINE).replace(/\s/g, " "), "1 200 ₽");
  assert(!redigerLaReponseDuMarche([{ ...v, etat: "donne", prix: 0 }], RACINE).includes("₽"));
});

Deno.test("SON DERNIER POKÉMON : le refus le nomme et dit quoi faire", () => {
  const dit = phraseDuRefus(refus("DERNIER"));
  assertStringIncludes(dit, "Ptéra est ton dernier Pokémon");
  assertStringIncludes(dit, "Attrapes-en un autre");
});

Deno.test("ce qui manque est calculé pour le joueur", () => {
  assertStringIncludes(
    phraseDuRefus(refus("ARGENT_INSUFFISANT", { prix: 300, solde: 5 })),
    "il te manque 295 ₽",
  );
});

Deno.test("TOUS LES MOTIFS DE LA BASE ONT LEUR PHRASE", async () => {
  const sql = await Deno.readTextFile(
    new URL("../../supabase/migrations/0140_le_marche_des_dresseurs.sql", import.meta.url),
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

Deno.test("DEUX GESTES POUR LA MÊME PERSONNE : un seul message, deux encadrés titrés", () => {
  const html = redigerLaReponseDuMarche([
    { etat: "vendu", carte: PTERA, prix: 40, boite: 1, de: "Erin", a: "Jake" },
    refus("PAS_LE_TIEN"),
  ], RACINE);
  assertEquals(html.split("wm-mj__titre").length, 2);
  assertStringIncludes(html, ">Jake t'achète Ptéra.</p>");
  assertStringIncludes(html, ">Ce Pokémon n'est pas à toi");
});
