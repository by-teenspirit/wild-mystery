// ════════════════════════════════════════════════════════════════════
//  src/navigateur/balises.test.ts
//
//  **Le sujet d'aide doit dire ce que le serveur honore, et rien
//  d'autre.** `data/balises.json` liste les actions que les joueurs
//  peuvent écrire dans un message ; `VERBES`, dans le domaine, liste
//  celles que la relève sait lire.
//
//  Les deux se séparent dans les deux sens, et les deux font mal :
//
//    · un verbe ajouté au domaine et absent du sujet, personne ne
//      saura qu'il existe ;
//    · un verbe retiré du domaine et resté dans le sujet, un joueur
//      l'écrira, n'obtiendra rien, et croira à une panne.
//
//  Le second est le pire : il ne se voit pas en relisant le code, il
//  se voit quand quelqu'un se plaint.
// ════════════════════════════════════════════════════════════════════

import { assertEquals } from "@std/assert";
import { VERBES } from "../domaine/action.ts";

type Entree = { readonly code: string; readonly quoi: string };
type Onglet = {
  readonly clef: string;
  readonly titre: string;
  readonly entrees: readonly Entree[];
};

const balises = JSON.parse(
  await Deno.readTextFile(new URL("../../data/balises.json", import.meta.url)),
) as { readonly onglets: readonly Onglet[] };

const ongletDes = (clef: string) => {
  const o = balises.onglets.find((x) => x.clef === clef);
  if (o === undefined) throw new Error(`onglet « ${clef} » absent de data/balises.json`);
  return o;
};

/** Le verbe d'une ligne : `[[WM-ACTION:confier:<1 à 6>]]` → `confier`. */
function verbeDe(code: string): string | null {
  const m = /^\[\[WM-ACTION:([a-z]+)/.exec(code);
  return m === null ? null : m[1];
}

Deno.test("LES ACTIONS DU SUJET SONT CELLES DU DOMAINE, EXACTEMENT", () => {
  const dits = ongletDes("actions").entrees
    .map((e) => verbeDe(e.code))
    .filter((v): v is string => v !== null);
  //  TRIÉS POUR COMPARER, mais pas dans le fichier : l'ordre du sujet
  //  est celui où on les rencontre en jouant, pas l'alphabet.
  //
  //  `breche` ET `sonder` MANQUENT EXPRÈS : les brèches attendent la V2, et ce sujet
  //  est lu par les membres. Le jour où `data/breches.json` les allume,
  //  on ajoute la ligne au sujet et on retire ce filtre.
  //
  //  `evoluer` ET `purifier` MANQUENT EXPRÈS AUSSI (27 décembre) : le
  //  domaine les lit encore, mais la relève n'en fait rien. L'évolution
  //  se fait dans Mes boîtes (0189) ; la purification attend l'annexe
  //  07. Les annoncer, ce serait le défaut que ce test existe pour
  //  empêcher : un joueur l'écrit, n'obtient rien, et croit à une panne.
  const TUS = new Set(["breche", "sonder", "evoluer", "purifier"]);
  assertEquals([...dits].sort(), VERBES.filter((v) => !TUS.has(v)).sort());
});

Deno.test("CHAQUE ACTION EST ÉCRITE UNE SEULE FOIS", () => {
  const dits = ongletDes("actions").entrees.map((e) => verbeDe(e.code));
  assertEquals(dits.length, new Set(dits).size);
});

Deno.test("CHAQUE LIGNE DIT CE QU'ELLE FAIT", () => {
  //  Une ligne sans description est une ligne qu'on a ajoutée en se
  //  disant qu'on y reviendrait.
  for (const o of balises.onglets) {
    for (const e of o.entrees) {
      assertEquals(e.quoi.trim() === "", false, `${o.clef} / ${e.code}`);
    }
  }
});

Deno.test("LES ACTIONS À ARGUMENT L'ANNONCENT", () => {
  //  LA FORME DU DOMAINE EST `[[WM-ACTION:<verbe>:<arg>]]`, et un
  //  joueur qui lit `[[WM-ACTION:confier]]` dans l'aide l'écrira tel
  //  quel. Les verbes à argument doivent donc porter un gabarit entre
  //  chevrons, et ceux sans argument ne doivent pas en porter.
  const A_ARGUMENT = new Set([
    "attaquer",
    "ball",
    "objet",
    "changer",
    "gerer",
    "confier",
    "double",
  ]);
  for (const e of ongletDes("actions").entrees) {
    const v = verbeDe(e.code);
    if (v === null) continue;
    assertEquals(
      /<[^>]+>/.test(e.code),
      A_ARGUMENT.has(v),
      `${e.code} — ${A_ARGUMENT.has(v) ? "devrait" : "ne devrait pas"} porter un argument`,
    );
  }
});

Deno.test("LE 2V2 EST LE SEUL À DEUX ARGUMENTS", () => {
  //  C'est écrit dans `action.ts` : « LE SEUL VERBE À DEUX ARGUMENTS,
  //  et les deux sont nécessaires ». Si un second apparaît un jour, ce
  //  test tombe et la phrase du domaine est à corriger aussi.
  const deux = ongletDes("actions").entrees
    .filter((e) => (e.code.match(/<[^>]+>/g) ?? []).length === 2)
    .map((e) => verbeDe(e.code));
  //  `double` depuis le 26 décembre : deux Pokémon, deux gestes.
  assertEquals(deux.sort(), ["double"]);
});

Deno.test("LES PASSAGES À RÉÉCRIRE SONT MARQUÉS, ET REPÉRABLES", () => {
  //  « par contre, je veux pas que le texte soit fait par IA pour ce
  //  qu'on va faire » — 7 décembre. Les chapôs sont de moi et
  //  attendent les siens ; ils portent tous le même signe, pour
  //  qu'une recherche de « ⟨ » les trouve tous.
  //
  //  CE TEST TOMBERA QUAND ELLE LES AURA ÉCRITS, et c'est voulu : il
  //  faudra alors le retirer, ce qui est la façon la plus courte de
  //  se souvenir qu'ils ont été écrits.
  //
  //  DEPUIS LE 27 DÉCEMBRE, UN SEUL : « encadre moi tout ça d'un bloc où
  //  je peux écrire un petit texte ». Les onglets n'ont plus de chapô.
  const intro = (balises as unknown as { intro: { texte: string } }).intro;
  assertEquals(intro.texte.includes("⟨"), true);
});

Deno.test("CHAQUE BALISE MONTRÉE A SON APERÇU, sauf les vidéos et les actions", () => {
  for (const o of balises.onglets) {
    if (o.clef === "actions") continue;
    for (const e of o.entrees as readonly (Entree & { apercu?: unknown })[]) {
      const sansApercu = /youtube|dailymotion/.test(e.code);
      assertEquals(e.apercu === false, sansApercu, `${o.clef} / ${e.code}`);
    }
  }
});

Deno.test("LE CODE AFFICHÉ NE S'INTERPRÈTE PAS : ses crochets sont des entités", async () => {
  const page = await Deno.readTextFile(
    new URL("../../templates/codes-balises.a-coller.html", import.meta.url),
  );
  const codes = [...page.matchAll(/<code>(.*?)<\/code>/g)].map((m) => m[1]);
  assertEquals(codes.length > 40, true);
  for (const c of codes) assertEquals(/[\[\]]/.test(c), false, c);
});
