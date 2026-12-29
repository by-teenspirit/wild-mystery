// ════════════════════════════════════════════════════════════════════
//  src/navigateur/balises.test.ts — le sujet des codes et balises, t1030
//
//  28 décembre 2026 : « enlève Les actions » · « le moins possible de
//  BB code (sauf quote, citation, code, spoiler et hide) » · « des
//  fiches de rp jolies comme les fiches de liens ». Trois onglets :
//  les fiches, nos balises, les classiques.
//
//  LES ACTIONS NE SONT PLUS DANS L'AIDE. Les barres et les planches du
//  forum les écrivent pour le joueur ; le test qui comparait leur liste
//  aux VERBES du domaine est parti avec l'onglet.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";

type Entree = { readonly nom: string; readonly code: string; readonly quoi: string };
type Onglet = {
  readonly clef: string;
  readonly titre: string;
  readonly fiches?: boolean;
  readonly entrees?: readonly Entree[];
};

const balises = JSON.parse(
  await Deno.readTextFile(new URL("../../data/balises.json", import.meta.url)),
) as { readonly onglets: readonly Onglet[]; readonly intro: { readonly texte: string } };

const page = await Deno.readTextFile(
  new URL("../../templates/codes-balises.a-coller.html", import.meta.url),
);

Deno.test("TROIS ONGLETS : les fiches, nos balises, les classiques — plus d'actions", () => {
  assertEquals(balises.onglets.map((o) => o.clef), ["fiches", "maison", "classiques"]);
  assertEquals(page.includes("WM-ACTION"), false);
});

Deno.test("LES CLASSIQUES SONT LES QUATRE QU'ELLE A GARDÉS, et seuls à être du BBCode", () => {
  const classiques = balises.onglets.find((o) => o.clef === "classiques")?.entrees ?? [];
  assertEquals(
    classiques.map((e) => /^\[([a-z]+)/.exec(e.code)?.[1]),
    ["quote", "code", "spoiler", "hide"],
  );
  for (const o of balises.onglets.filter((x) => x.clef !== "classiques")) {
    for (const e of o.entrees ?? []) {
      assertEquals(/\[[a-z*]+[=\]]/i.test(e.code), false, e.code);
    }
  }
});

Deno.test("CHAQUE LIGNE DIT CE QU'ELLE FAIT", () => {
  for (const o of balises.onglets) {
    for (const e of o.entrees ?? []) {
      assert(e.quoi.trim() !== "" && e.nom.trim() !== "", e.code);
    }
  }
});

Deno.test("LES HUIT FICHES SONT DANS LE SUJET, rendues et en code", () => {
  assertEquals((page.match(/class="wm-codes-fiche"/g) ?? []).length, 8);
  assertEquals((page.match(/<details class="wm-codes-code">/g) ?? []).length, 8);
  assertEquals((page.match(/<div class="wm-rpf wm-rpf--/g) ?? []).length, 8);
});

Deno.test("LE PASSAGE À RÉÉCRIRE EST MARQUÉ : son petit texte d'introduction", () => {
  //  « je veux pas que le texte soit fait par IA » — 7 décembre. Ce
  //  test tombera quand elle l'aura écrit : il faudra alors le retirer.
  assertEquals(balises.intro.texte.includes("⟨"), true);
});

Deno.test("LE CODE AFFICHÉ NE S'INTERPRÈTE PAS : ses crochets sont des entités", () => {
  const codes = [...page.matchAll(/<code[^>]*>(.*?)<\/code>/g)].map((m) => m[1]);
  assert(codes.length >= 24, String(codes.length));
  for (const c of codes) assertEquals(/[\[\]<>]/.test(c), false, c);
});

Deno.test("LE MESSAGE TIENT DANS UN MESSAGE FORUMACTIF", async () => {
  const min = await Deno.readTextFile(
    new URL("../../templates/codes-balises.a-coller.min.html", import.meta.url),
  );
  assert(min.length < 65535, String(min.length));
});
