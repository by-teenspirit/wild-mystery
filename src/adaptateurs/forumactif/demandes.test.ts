// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/forumactif/demandes.test.ts
//
//  Deux erreurs possibles, et elles ne coûtent pas la même chose.
//
//  Ne pas reconnaître une demande : le joueur reclique, agacé.
//  Reconnaître une demande qui n'existe pas : un sujet se clôture alors que
//  personne ne l'a voulu, l'inventaire est débité, et c'est irréversible.
//
//  D'où l'asymétrie assumée : tolérant sur la casse, les accents et les
//  espaces ; intransigeant sur tout ce qui n'est pas le mot seul entre
//  crochets.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import {
  actionsDemandees,
  demandeLaCloture,
  demandesDeCloture,
  demandesDeMiracle,
  demandesDeRpDes,
  demandesDuRefuge,
  depotsEnPension,
  gestesDuMarche,
  paniersPoses,
} from "./demandes.ts";

// ── ce qui compte comme une demande ─────────────────────────────────

Deno.test("les formes que le bouton et les doigts produisent", () => {
  for (
    const forme of [
      "[cloture]",
      "[clôture]",
      "[Cloture]",
      "[CLÔTURE]",
      "[ cloture ]",
      '<div class="postbody">Voilà, c\'est fini.<br>[cloture]</div>',
      "[b][cloture][/b]",
    ]
  ) {
    assert(demandeLaCloture(forme), `devrait compter : ${forme}`);
  }
});

// ── ce qui ne compte pas ────────────────────────────────────────────

Deno.test("une phrase qui parle de clôture ne clôture rien", () => {
  for (
    const forme of [
      "J'aimerais bien la cloture de ce sujet",
      "on fera la clôture demain",
      "cloture",
      "[clotures]",
      "[cloture=hier]",
      "[cloturer]",
      "[/cloture]",
      "[clo ture]",
      "",
    ]
  ) {
    assertEquals(demandeLaCloture(forme), false, `ne devrait pas compter : ${forme}`);
  }
});

Deno.test("le marqueur du serveur n'est pas une demande du joueur", () => {
  // `[[WM:…]]` est écrit par la relève. Si elle le prenait pour une
  // demande, chaque bilan posté relancerait une clôture.
  assertEquals(demandeLaCloture("[[WM:eyJhIjoxfQ:WM-7K4P-9QX]]"), false);
});

// ── une seule demande par passage ───────────────────────────────────

type MessageDeTest = {
  readonly id: number;
  readonly auteurId: number;
  readonly auteurPseudo: string;
  readonly corps: string;
};

function message(
  id: number,
  auteurId: number,
  pseudo: string,
  corps: string,
): MessageDeTest {
  return { id, auteurId, auteurPseudo: pseudo, corps };
}

Deno.test("aucune demande dans le sujet : liste vide", () => {
  assertEquals(
    demandesDeCloture([
      message(8001, 3, "Anna", "Elle avance dans les hautes herbes."),
      message(8002, 4, "Boris", "Il la suit."),
    ]),
    [],
  );
});

Deno.test("une demande rend son message, son auteur et son pseudo", () => {
  assertEquals(
    demandesDeCloture([
      message(8001, 3, "Anna", "Elle avance."),
      message(8002, 4, "Boris", "Bon, on arrête là. [cloture]"),
    ]),
    [{ messageId: 8002, auteurId: 4, auteurPseudo: "Boris" }],
  );
});

Deno.test("deux joueurs qui cliquent : seule la PREMIÈRE demande compte", () => {
  // Répondre deux fois produirait deux bilans contradictoires dans le fil.
  assertEquals(
    demandesDeCloture([
      message(8003, 4, "Boris", "[cloture]"),
      message(8002, 3, "Anna", "[cloture]"),
    ]),
    [{ messageId: 8002, auteurId: 3, auteurPseudo: "Anna" }],
  );
});

Deno.test("l'ordre des identifiants prime sur l'ordre de la liste", () => {
  const r = demandesDeCloture([
    message(9000, 5, "Tard", "[cloture]"),
    message(8000, 6, "Tot", "[clôture]"),
    message(8500, 7, "Milieu", "[cloture]"),
  ]);
  assertEquals(r.length, 1);
  assertEquals(r[0].auteurPseudo, "Tot");
});

// ── les actions, tranchées le 2 octobre ─────────────────────────────

Deno.test("une action est rattachée à son message et à son auteur", () => {
  // `messageId` est la graine du tirage : s'il se perd ici, la rencontre
  // n'est plus rejouable et une contestation ne se tranche plus.
  const lues = actionsDemandees([
    { id: 15546, auteurId: 4, auteurPseudo: "Compte de test", corps: "Elle avance." },
    {
      id: 15547,
      auteurId: 4,
      auteurPseudo: "Compte de test",
      corps: "Elle fouille les herbes.\n\n[[WM-ACTION:fouiller]]",
    },
  ]);
  assertEquals(lues.length, 1);
  assertEquals(lues[0], {
    messageId: 15547,
    auteurId: 4,
    auteurPseudo: "Compte de test",
    action: { type: "fouiller" },
    //  LES MOTS DU MESSAGE, sans le marqueur : toujours comptés, même
    //  sans minimum pour une rencontre (1er janvier 2027).
    mots: 4,
  });
});

Deno.test("les actions sortent dans l'ordre où elles ont été postées", () => {
  const lues = actionsDemandees([
    { id: 30, auteurId: 7, auteurPseudo: "C", corps: "[[WM-ACTION:fouiller]]" },
    { id: 10, auteurId: 5, auteurPseudo: "A", corps: "[[WM-ACTION:chercher:berge-est]]" },
    { id: 20, auteurId: 6, auteurPseudo: "B", corps: "[[WM-ACTION:fouiller]]" },
  ]);
  assertEquals(lues.map((l) => l.messageId), [10, 20, 30]);
});

Deno.test("un message qui ne demande rien ne déclenche rien", () => {
  assertEquals(
    actionsDemandees([
      { id: 1, auteurId: 4, auteurPseudo: "A", corps: "Le vent se lève." },
    ]),
    [],
  );
});

Deno.test("une demande de clôture n'est pas une action, et réciproquement", () => {
  // Les deux blocs cohabitent dans un sujet. Les confondre ferait
  // clôturer une fouille, ou fouiller une clôture.
  const messages = [
    { id: 1, auteurId: 4, auteurPseudo: "A", corps: "[cloture]" },
    { id: 2, auteurId: 4, auteurPseudo: "A", corps: "[[WM-ACTION:fouiller]]" },
  ];
  assertEquals(actionsDemandees(messages).map((l) => l.messageId), [2]);
  assertEquals(demandesDeCloture(messages).map((d) => d.messageId), [1]);
});

// ── les paniers de boutique ─────────────────────────────────────────

Deno.test("un panier posé est rattaché à son auteur", () => {
  const lus = paniersPoses([
    {
      id: 15551,
      auteurId: 7,
      auteurPseudo: "Anna",
      corps: "Je prends ça. [[WM-PANIER:990080x2;990020x3]]",
    },
  ]);

  assertEquals(lus.length, 1);
  assertEquals(lus[0].messageId, 15551);
  assertEquals(lus[0].auteurId, 7);
  assertEquals(lus[0].auteurPseudo, "Anna");
  assert(lus[0].panier.type === "panier");
  assertEquals(lus[0].panier.lignes, [
    { objetId: 990080, quantite: 2 },
    { objetId: 990020, quantite: 3 },
  ]);
});

Deno.test("un message sans bloc n'est pas une commande", () => {
  assertEquals(
    paniersPoses([
      { id: 1, auteurId: 4, auteurPseudo: "A", corps: "Bonjour la boutique !" },
    ]),
    [],
  );
});

Deno.test("UN PANIER ILLISIBLE REMONTE, lui", () => {
  //  C'est la distinction que l'en-tête de `domaine/panier.ts` pose
  //  exprès : rater une fouille coûte un tour, rater une commande laisse
  //  un joueur attendre des objets qui n'arriveront jamais. Le silence
  //  n'est donc pas une option.
  const lus = paniersPoses([
    { id: 15551, auteurId: 7, auteurPseudo: "Anna", corps: "[[WM-PANIER:990080xdeux]]" },
  ]);

  assertEquals(lus.length, 1);
  assert(lus[0].panier.type === "illisible");
  assert(lus[0].panier.motif.length > 0, "un refus sans motif ne sert à rien");
});

Deno.test("les paniers sortent dans l'ordre des messages", () => {
  //  L'ORDRE EST CONTRACTUEL ICI, pas un confort : la relève avance son
  //  curseur message par message et s'arrête au premier reçu qui ne part
  //  pas. Traiter le 15 552 d'abord perdrait le reçu du 15 551.
  const lus = paniersPoses([
    { id: 15553, auteurId: 7, auteurPseudo: "C", corps: "[[WM-PANIER:990020x1]]" },
    { id: 15551, auteurId: 5, auteurPseudo: "A", corps: "[[WM-PANIER:990080x1]]" },
    { id: 15552, auteurId: 6, auteurPseudo: "B", corps: "[[WM-PANIER:990021x1]]" },
  ]);
  assertEquals(lus.map((l) => l.messageId), [15551, 15552, 15553]);
});

Deno.test("un panier n'est ni une action ni une clôture", () => {
  //  Les trois blocs peuvent cohabiter dans un même sujet de service.
  //  Les confondre ferait facturer une fouille.
  const messages = [
    { id: 1, auteurId: 4, auteurPseudo: "A", corps: "[cloture]" },
    { id: 2, auteurId: 4, auteurPseudo: "A", corps: "[[WM-ACTION:fouiller]]" },
    { id: 3, auteurId: 4, auteurPseudo: "A", corps: "[[WM-PANIER:990020x1]]" },
  ];
  assertEquals(paniersPoses(messages).map((l) => l.messageId), [3]);
  assertEquals(actionsDemandees(messages).map((l) => l.messageId), [2]);
  assertEquals(demandesDeCloture(messages).map((d) => d.messageId), [1]);
});

// ── les dépôts en pension (17 décembre) ─────────────────────────────

Deno.test("depotsEnPension · L'ORDRE EST CELUI DU SUJET, PAS CELUI DE LA LISTE", () => {
  //  La relève avance son curseur message par message et s'arrête au
  //  premier qui a eu un incident. Les rendre dans le désordre ferait
  //  avancer le curseur par-dessus un message pas encore traité, et la
  //  demande d'un joueur disparaîtrait sans trace — la forme exacte de
  //  la panne du 17 décembre au matin.
  const A = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
  const B = "8c71f0d2-6e3a-4b91-9d47-2f8a0c6b1e35";
  const lus = depotsEnPension([
    { id: 120, auteurId: 4, auteurPseudo: "Jake", corps: `x [[WM-PENSION:${B}]]` },
    { id: 90, auteurId: 5, auteurPseudo: "Erin", corps: `y [[WM-PENSION:${A}]]` },
    { id: 100, auteurId: 6, auteurPseudo: "Xaden", corps: "rien à demander ici" },
  ]);
  assertEquals(lus.map((d) => d.messageId), [90, 120]);
  //  LE MARQUEUR PART ENTIER, et la grammaire se lit dans le domaine :
  //  cette couche sait OÙ il est, pas ce qu'il veut dire.
  assertEquals(lus[0].marqueur, `[[WM-PENSION:${A}]]`);
  assertEquals(lus[0].auteurPseudo, "Erin");
});

Deno.test("depotsEnPension · UN MESSAGE SANS MARQUEUR N'APPARAÎT PAS", () => {
  //  La plupart des messages d'un sujet de pension sont des réponses
  //  de joueurs. Les faire remonter obligerait la couche au-dessus à
  //  les écarter une seconde fois.
  assertEquals(
    depotsEnPension([
      { id: 1, auteurId: 4, auteurPseudo: "Jake", corps: "bonjour" },
      { id: 2, auteurId: 4, auteurPseudo: "Jake", corps: "[[WM-ACTION:confier:1]]" },
    ]),
    [],
  );
});

Deno.test("depotsEnPension · UN SEUL MARQUEUR PAR MESSAGE, LE SECOND EST IGNORÉ", () => {
  //  La planche écrit UN marqueur, qui porte lui-même plusieurs
  //  identifiants. Deux marqueurs veulent dire que quelqu'un a écrit le
  //  message à la main : le second est ignoré plutôt qu'interprété.
  const A = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
  const B = "8c71f0d2-6e3a-4b91-9d47-2f8a0c6b1e35";
  const lus = depotsEnPension([{
    id: 7,
    auteurId: 4,
    auteurPseudo: "Jake",
    corps: `[[WM-PENSION:${A}]] et aussi [[WM-PENSION:${B}]]`,
  }]);
  assertEquals(lus.length, 1);
  assertEquals(lus[0].marqueur, `[[WM-PENSION:${A}]]`);
});

// ── le marché ───────────────────────────────────────────────────────

const GOUPIX_ANNONCE = "[[WM-MARCHE:retire,b1400000-0000-0000-0000-0000000000a1,37,14,f,]]";

Deno.test("LE MARCHÉ : dans l'ordre des messages, et sans ceux qui n'en parlent pas", () => {
  const lus = gestesDuMarche([
    { id: 12, auteurId: 4, auteurPseudo: "Jake", corps: GOUPIX_ANNONCE },
    { id: 11, auteurId: 5, auteurPseudo: "Erin", corps: "<p>Coucou</p>" },
    { id: 10, auteurId: 5, auteurPseudo: "Erin", corps: "[[WM-MARCHE:abîmé]]" },
  ]);
  assertEquals(lus.map((l) => l.messageId), [10, 12]);
  assertEquals(lus[0].geste, "illisible");
});

Deno.test("CITER UNE ANNONCE NE LA REPOSTE PAS, même citée dans une citation", () => {
  const cite =
    `<blockquote><cite>Erin</cite><blockquote class="x">${GOUPIX_ANNONCE}</blockquote>` +
    `${GOUPIX_ANNONCE}</blockquote>Elle est encore là ?`;
  const lire = (corps: string) =>
    gestesDuMarche([{ id: 1, auteurId: 4, auteurPseudo: "Jake", corps }]);
  assertEquals(lire(cite), []);
  assertEquals(lire(cite + GOUPIX_ANNONCE).length, 1);
  assertEquals(
    lire(GOUPIX_ANNONCE + cite + GOUPIX_ANNONCE).map((l) => l.rang),
    [1, 2],
    "DEUX GESTES DANS UN MESSAGE ONT CHACUN LEUR RANG",
  );
});

// ── l'échange miracle ───────────────────────────────────────────────

const MIRACLE = "[[WM-MIRACLE:b1490000-0000-0000-0000-0000000000a1,37,14,f,]]";

Deno.test("L'ÉCHANGE MIRACLE : une demande par message, dans l'ordre, abîmée comprise", () => {
  const lus = demandesDeMiracle([
    { id: 12, auteurId: 4, auteurPseudo: "Jake", corps: MIRACLE + MIRACLE },
    { id: 11, auteurId: 5, auteurPseudo: "Erin", corps: "<p>Coucou</p>" },
    { id: 10, auteurId: 5, auteurPseudo: "Erin", corps: "[[WM-MIRACLE:abîmé]]" },
  ]);
  assertEquals(lus.map((l) => [l.messageId, l.auteurPseudo]), [[10, "Erin"], [12, "Jake"]]);
  assertEquals(lus[0].demande, "illisible");
  const d = lus[1].demande;
  assertEquals(d === "illisible" ? null : d.carte.especeId, 37);
});

Deno.test("CITER UNE DEMANDE D'ÉCHANGE MIRACLE NE LA REPOSTE PAS", () => {
  const lire = (corps: string) =>
    demandesDeMiracle([{ id: 1, auteurId: 4, auteurPseudo: "Jake", corps }]);
  assertEquals(lire(`<blockquote><cite>Erin</cite>${MIRACLE}</blockquote>Bien joué !`), []);
  assertEquals(lire(`<blockquote>${MIRACLE}</blockquote>${MIRACLE}`).length, 1);
});

// ── le refuge (t215) ────────────────────────────────────────────────

const ADOPTION = "[[WM-REFUGE:0c1f5ab2-1d2e-4f3a-8b9c-0d1e2f3a4b5c,4,1]]";

Deno.test("LE REFUGE : une demande par message, dans l'ordre, abîmée comprise, citée exclue", () => {
  const lus = demandesDuRefuge([
    { id: 22, auteurId: 4, auteurPseudo: "Jake", corps: ADOPTION + ADOPTION },
    { id: 21, auteurId: 5, auteurPseudo: "Erin", corps: "<p>Il est mignon !</p>" },
    { id: 20, auteurId: 5, auteurPseudo: "Erin", corps: "[[WM-REFUGE:abîmé]]" },
    {
      id: 23,
      auteurId: 6,
      auteurPseudo: "Ozias",
      corps: `<blockquote>${ADOPTION}</blockquote>Bravo`,
    },
  ]);
  assertEquals(lus.map((l) => [l.messageId, l.auteurPseudo]), [[20, "Erin"], [22, "Jake"]]);
  assertEquals(lus[0].demande, "illisible");
  const d = lus[1].demande;
  assertEquals(d === "illisible" ? null : d.especeId, 4);
});

// ── les demandes de RP (t311) ───────────────────────────────────────

const UNE_DEMANDE = "[[WM-PARTENAIRE:partenaire,combat,0,,]]";

Deno.test("LES DEMANDES DE RP : une par message, dans l'ordre, et pas celles qui sont citées", () => {
  const lus = demandesDeRpDes([
    { id: 12, auteurId: 4, auteurPseudo: "Jake", corps: `Je cherche !<br>${UNE_DEMANDE}` },
    { id: 11, auteurId: 5, auteurPseudo: "Erin", corps: "<p>Moi, je veux bien.</p>" },
    {
      id: 13,
      auteurId: 6,
      auteurPseudo: "Xaden",
      corps: `<blockquote><cite>Jake</cite>${UNE_DEMANDE}</blockquote>Moi aussi !`,
    },
    { id: 10, auteurId: 5, auteurPseudo: "Erin", corps: "[[WM-PARTENAIRE:abîmé]]" },
  ]);
  assertEquals(lus.map((l) => l.messageId), [10, 12]);
  assertEquals(lus[0].demande, "illisible");
  assertEquals(lus[1].auteurId, 4);
});

Deno.test("UNE DEMANDE DE RP N'EST PAS UNE DEMANDE DE MIRACLE, ni l'inverse", () => {
  const miracle = "[[WM-MIRACLE:b1490000-0000-0000-0000-0000000000a1,37,14,f,]]";
  const lus = [{ id: 1, auteurId: 4, auteurPseudo: "Jake", corps: UNE_DEMANDE }];
  assertEquals(demandesDeMiracle(lus), []);
  assertEquals(demandesDeRpDes([{ ...lus[0], corps: miracle }]), []);
});
