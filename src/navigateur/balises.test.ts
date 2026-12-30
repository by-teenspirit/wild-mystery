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

Deno.test("QUATRE ONGLETS : les fiches, les signatures, nos balises, les classiques — plus d'actions", () => {
  assertEquals(balises.onglets.map((o) => o.clef), [
    "fiches",
    "signatures",
    "maison",
    "classiques",
  ]);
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

Deno.test("LE CODE AFFICHÉ NE S'INTERPRÈTE PAS : ses crochets sont des entités", () => {
  const codes = [...page.matchAll(/<code[^>]*>(.*?)<\/code>/g)].map((m) => m[1]);
  assert(codes.length >= 24, String(codes.length));
  for (const c of codes) assertEquals(/[\[\]<>]/.test(c), false, c);
});

Deno.test("LE MESSAGE TIENT DANS UN MESSAGE FORUMACTIF, au compte de Forumactif", async () => {
  const min = await Deno.readTextFile(
    new URL("../../templates/codes-balises.a-coller.min.html", import.meta.url),
  );
  //  Forumactif compte chaque caractère au-delà de l'ASCII comme son
  //  entité HTML. 65 225 a été refusé, 64 921 est passé (29 décembre).
  const compte = [...min].reduce(
    (n, c) => n + (c.codePointAt(0)! > 127 ? `&#${c.codePointAt(0)};`.length : 1),
    0,
  );
  assert(compte <= 64900, String(compte));
});

Deno.test("LES VINGT SIGNATURES : un rendu chacune, un code vide que le module remplit", () => {
  assertEquals((page.match(/class="wm-codes-sig"/g) ?? []).length, 20);
  assertEquals(
    (page.match(/<div class="wm-codes-sig__rendu"><div class="wm-sig wm-sig--/g) ?? []).length,
    20,
  );
  assertEquals((page.match(/<code><\/code><\/pre><\/details><\/div>/g) ?? []).length, 20);
  //  Le champ signature de Forumactif n'accepte pas tout : on reste sur
  //  des balises qu'il garde, sans figure ni tableau.
  assertEquals(/<(figure|figcaption|table|style|script)\b/.test(page), false);
});
