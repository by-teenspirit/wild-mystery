// ════════════════════════════════════════════════════════════════════
//  src/domaine/marche.test.ts
//
//  L'aller et le retour : ce que la page écrit, la relève le relit.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import { ecrireLeGeste, type Geste, lireLeGeste, lireLesGestes } from "./marche.ts";

const A = "b1400000-0000-0000-0000-0000000000a1";
const B = "b1400000-0000-0000-0000-0000000000b1";
const GOUPIX = { especeId: 37, niveau: 14, sexe: "f", surnom: "L'amie :) [1]" } as const;
const KABUTO = { especeId: 140, niveau: 5, sexe: "m", surnom: null } as const;

const GESTES: readonly Geste[] = [
  {
    quoi: "annonce",
    sorte: "echange",
    pokemonId: A,
    carte: GOUPIX,
    voeu: { quoi: "espece", especeId: 140, niveau: 5 },
    prix: 0,
    mot: "Elle a peur du noir, « vraiment » : 100 % patience ;)",
  },
  {
    quoi: "annonce",
    sorte: "echange",
    pokemonId: A,
    carte: GOUPIX,
    voeu: { quoi: "type", type: "roche" },
    prix: 0,
    mot: "",
  },
  {
    quoi: "annonce",
    sorte: "vente",
    pokemonId: A,
    carte: GOUPIX,
    voeu: { quoi: "tout" },
    prix: 1200,
    mot: "",
  },
  {
    quoi: "propose",
    annonceId: A,
    pokemonId: B,
    carte: KABUTO,
    contre: GOUPIX,
    pseudo: "Erin Kavanagh",
  },
  { quoi: "prend", annonceId: A, carte: GOUPIX, prix: 0, pseudo: "Erin Kavanagh" },
  {
    quoi: "repond",
    reponse: "refuse",
    propositionId: 15870,
    propositionRang: 2,
    carte: KABUTO,
    contre: GOUPIX,
    pseudo: "Jake Dalziel",
  },
  { quoi: "retire", annonceId: A, carte: GOUPIX },
];

for (const g of GESTES) {
  Deno.test(`« ${g.quoi} » s'écrit et se relit à l'identique`, () => {
    assertEquals(lireLeGeste(`Bonjour !<br>${ecrireLeGeste(g)}<br>À bientôt`), g);
  });
}

Deno.test("RIEN DANS LE MARQUEUR NE PEUT ÊTRE TRANSFORMÉ PAR LE FORUM", () => {
  for (const g of GESTES) {
    const dedans = ecrireLeGeste(g).slice("[[WM-MARCHE:".length, -2);
    //  Ni crochet, ni apostrophe, ni parenthèse, ni deux-points, ni point :
    //  pas de BBCode, pas d'entité, pas de smiley, pas de lien.
    assert(/^[A-Za-z0-9%,-]*$/.test(dedans), dedans);
  }
});

Deno.test("un message sans marqueur n'est pas un geste", () => {
  assertEquals(lireLeGeste("Coucou, il est à vendre ?"), null);
  assertEquals(lireLesGestes("rien"), []);
});

Deno.test("UN MARQUEUR ABÎMÉ EST « illisible », pas absent : on doit répondre", () => {
  for (
    const brut of [
      "[[WM-MARCHE:]]",
      "[[WM-MARCHE:vole," + A + "]]",
      "[[WM-MARCHE:annonce,vente,pas-un-uuid,37,14,f,,0,0,,100,]]",
      `[[WM-MARCHE:annonce,vente,${A},37,14,f,,0,0,,0,]]`,
      `[[WM-MARCHE:annonce,troc,${A},37,14,f,,0,0,,0,]]`,
      `[[WM-MARCHE:repond,oui,12,37,14,f,,140,5,m,,X]]`,
      `[[WM-MARCHE:retire,${A}]]`,
      `[[WM-MARCHE:prend,${A},37,14,f,,-5,X]]`,
      `[[WM-MARCHE:propose,${A},${B},140,5,m,]]`,
    ]
  ) assertEquals(lireLeGeste(brut), "illisible", brut);
});

Deno.test("un surnom mal encodé disparaît, la vente reste", () => {
  const lu = lireLeGeste(`[[WM-MARCHE:retire,${A},37,14,x,%E0]]`);
  assertEquals(lu, {
    quoi: "retire",
    annonceId: A,
    carte: { especeId: 37, niveau: 14, sexe: "inconnu", surnom: null },
  });
});

Deno.test("PLUSIEURS GESTES DANS UN MESSAGE, et un marqueur abîmé garde sa place", () => {
  const texte = [ecrireLeGeste(GESTES[0]), "[[WM-MARCHE:zut]]", ecrireLeGeste(GESTES[2])].join(
    "<br>Et aussi :<br>",
  );
  assertEquals(lireLesGestes(texte), [GESTES[0], "illisible", GESTES[2]]);
});

Deno.test("une réponse écrite avant les rangs vise la première proposition", () => {
  const vieux = ecrireLeGeste(GESTES[5]).replace(/,2\]\]$/, "]]");
  const lu = lireLeGeste(vieux);
  assertEquals(
    lu !== null && lu !== "illisible" && lu.quoi === "repond" && lu.propositionRang,
    1,
  );
});

Deno.test("CE QUI MANQUE OU DÉBORDE DANS UN MARQUEUR se lit sans rien inventer", () => {
  //  Une réponse sans proposition lisible : on ne sait pas à qui répondre.
  for (
    const brut of [
      `[[WM-MARCHE:repond,accepte,0,37,14,f,,140,5,m,,X]]`,
      `[[WM-MARCHE:repond,refuse,12,37,14,f,,140]]`,
      `[[WM-MARCHE:retire]]`,
    ]
  ) assertEquals(lireLeGeste(brut), "illisible", brut);

  //  Un retrait écrit sans le champ du surnom : pas de surnom.
  assertEquals(lireLeGeste(`[[WM-MARCHE:retire,${A},37,14,m]]`), {
    quoi: "retire",
    annonceId: A,
    carte: { especeId: 37, niveau: 14, sexe: "m", surnom: null },
  });

  const voeu = (brut: string) => {
    const lu = lireLeGeste(brut);
    return lu !== null && lu !== "illisible" && lu.quoi === "annonce" ? lu.voeu : lu;
  };
  //  Une espèce voulue sans niveau lisible : le premier niveau.
  assertEquals(voeu(`[[WM-MARCHE:annonce,echange,${A},37,14,f,,140,x,,0,]]`), {
    quoi: "espece",
    especeId: 140,
    niveau: 1,
  });
  //  Un type qui n'en est pas un : l'échange reste ouvert à tout.
  assertEquals(voeu(`[[WM-MARCHE:annonce,echange,${A},37,14,f,,0,0,Roche!,0,]]`), {
    quoi: "tout",
  });
});
