import { assertEquals, assertStringIncludes } from "@std/assert";
import {
  phraseDuRefus,
  redigerLaReponseDuRefuge,
  redigerLesPensionnaires,
} from "./message-du-refuge.ts";
import { moisDit } from "../domaine/refuge.ts";
import type { OffreDuRefuge, VerdictDuRefuge } from "./ports.ts";

type Refus = Extract<VerdictDuRefuge, { etat: "refus" }>;
const CARTE = { especeId: 4, espece: "Salamèche", niveau: 7, prix: 1500, palier: 2 };
const refus = (motif: string, plus: Partial<Refus> = {}): Refus => ({
  etat: "refus",
  motif,
  carte: CARTE,
  par: null,
  palier: null,
  solde: null,
  ...plus,
});

Deno.test("LE MOIS SE DIT EN TOUTES LETTRES", () => {
  assertEquals(moisDit("2026-12-01"), "décembre");
  assertEquals(moisDit("2027-01-01"), "janvier");
  assertEquals(moisDit("n'importe quoi"), "ce mois-ci");
});

Deno.test("LES PENSIONNAIRES DU MOIS, PALIER PAR PALIER, AVEC LEUR PRIX", () => {
  const o = (palier: 1 | 2 | 3, especeId: number, espece: string): OffreDuRefuge => ({
    id: `${especeId}`,
    palier,
    rang: 1,
    especeId,
    espece,
    niveau: 5,
    prix: palier * 100 + 50,
  });
  const t = redigerLesPensionnaires(
    "2026-12-01",
    [o(1, 4, "Salamèche"), o(1, 7, "Carapuce"), o(3, 25, "<Pika>")],
    "/r/",
  );
  assertStringIncludes(t, "les pensionnaires de décembre sont arrivés au refuge.");
  assertStringIncludes(t, '<p class="wm-depot__surtitre">Palier 1 · 150 ₽</p>');
  assertStringIncludes(t, "Palier 3 · 350 ₽");
  assertEquals((t.match(/wm-depot--pensionnaires/g) ?? []).length, 2);
  assertEquals(t.includes("Palier 2"), false);
  assertStringIncludes(t, "&lt;Pika&gt;");
  assertEquals(t.includes("wm-depot__apres"), false);
  assertStringIncludes(t, "Le refuge de Rhode");
});

Deno.test("L'ADOPTION DIT QUI PART, OÙ, ET CE QUI RESTE", () => {
  const v: VerdictDuRefuge = {
    etat: "adoption",
    recu: { especeId: 4, espece: "Salamèche", surnom: null, niveau: 7, chromatique: true },
    prix: 1500,
    solde: 185,
    ou: { equipe: false, boite: 3 },
  };
  const t = redigerLaReponseDuRefuge(v, "/r/");
  assertStringIncludes(t, "Salamèche part avec toi.");
  assertStringIncludes(t, "boîte 3");
  assertStringIncludes(t, "chromatique");
  assertStringIncludes(t, "1\u202f500 ₽ payés · il te reste 185 ₽.");
  const e = redigerLaReponseDuRefuge({
    ...v,
    recu: { ...v.recu, chromatique: false },
    ou: { equipe: true, boite: 0 },
  }, "/r/");
  assertStringIncludes(e, "dans ton équipe");
  assertEquals(e.includes("chromatique"), false);
});

Deno.test("UN REFUS DIT POURQUOI, ET QUE RIEN N'A ÉTÉ PAYÉ", () => {
  const t = redigerLaReponseDuRefuge(refus("DEJA_CE_MOIS"), "/r/");
  assertStringIncludes(t, "une adoption par mois");
  assertStringIncludes(t, "Rien n'a été payé.");
});

Deno.test("CHAQUE MOTIF A SA PHRASE", () => {
  assertEquals(
    phraseDuRefus(refus("DEJA_ADOPTE", { par: "Anna" })),
    "Salamèche a déjà été adopté par Anna.",
  );
  assertEquals(phraseDuRefus(refus("DEJA_ADOPTE")), "Salamèche a déjà été adopté.");
  assertEquals(
    phraseDuRefus(refus("TROP_HAUT", { palier: 1 })),
    "Salamèche attend un dresseur du palier 2 : tu es au palier 1.",
  );
  assertEquals(
    phraseDuRefus(refus("TROP_HAUT", { carte: null })),
    "ce Pokémon attend un dresseur du palier au-dessus : tu es au palier 1.",
  );
  assertEquals(
    phraseDuRefus(refus("PAS_ASSEZ", { solde: 50 })),
    "Salamèche coûte 1\u202f500 ₽, et tu as 50 ₽.",
  );
  assertEquals(
    phraseDuRefus(refus("PAS_ASSEZ", { carte: null })),
    "ce Pokémon coûte 0 ₽, et tu as 0 ₽.",
  );
  for (
    const [motif, bout] of [
      ["MOIS_PASSE", "du mois dernier"],
      ["PLUS_UNE_PLACE", "toutes tes boîtes sont pleines"],
      ["OFFRE_INCONNUE", "n'est pas au refuge"],
      ["COMPTE_NON_LIE", "Demande au staff"],
      ["ILLISIBLE", "Recommence depuis le bouton"],
      ["AUTRE", "(AUTRE)"],
    ]
  ) assertStringIncludes(phraseDuRefus(refus(motif)), bout);
});
