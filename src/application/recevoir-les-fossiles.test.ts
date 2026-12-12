// ════════════════════════════════════════════════════════════════════
//  src/application/recevoir-les-fossiles.test.ts
//
//  Ce que ces essais tiennent, et pourquoi chacun existe :
//
//  1 · UN PANIER DE CINQ FAIT CINQ DEMANDES, un rang chacune, et UN
//      SEUL CODE. C'est la décision du 9 décembre — « un message qui
//      les annonce tous ensemble » — prise par l'autre bout : cinq
//      codes dans une réponse qui n'en vérifie qu'une n'aurait pas de
//      sens.
//
//  2 · LE CURSEUR N'AVANCE PAS AU-DELÀ D'UN INCIDENT. Un curseur qui
//      saute un message le perd pour toujours ; un curseur qui piétine
//      ne coûte qu'une relecture, et la mise en file est idempotente.
//
//  3 · CE QUE LE DOMAINE ÉCARTE EST NOMMÉ. Un panier à moitié
//      malformé met en file ce qui est lisible et DIT le reste, au lieu
//      de le laisser disparaître en silence.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import type { Fossile } from "../domaine/fossile.ts";
import type {
  CurseurDeSujet,
  DemandeDeFossileLue,
  DemandesDeFossile,
  LecteurDeDemandesDeFossile,
  Signataire,
  TableDesFossiles,
} from "./ports.ts";
import { RecevoirLesFossiles } from "./recevoir-les-fossiles.ts";

const T99 = 99;

/** Quatre fossiles, assez pour un panier et une clef inconnue. */
const TABLE: readonly Fossile[] = [
  {
    clef: "ambre",
    objet: "Vieil ambre",
    id: 9001,
    morceauId: 9101,
    especeId: 142,
    espece: "Ptéra",
  },
  {
    clef: "oiseau",
    objet: "Fossile Oiseau",
    id: 9002,
    morceauId: 9102,
    especeId: 142,
    espece: "Ptéra",
  },
  {
    clef: "dragon",
    objet: "Fossile Dragon",
    id: 9003,
    morceauId: 9103,
    especeId: 696,
    espece: "Ptyranidur",
  },
  {
    clef: "nautile",
    objet: "Fossile Nautile",
    id: 9004,
    morceauId: 9104,
    especeId: 138,
    espece: "Amonita",
  },
];

class TableEnMemoire implements TableDesFossiles {
  fossiles(): Promise<readonly Fossile[]> {
    return Promise.resolve(TABLE);
  }
  regles(): Promise<never> {
    throw new Error("le comptoir n'a pas à lire les règles");
  }
}

class LecteurEnMemoire implements LecteurDeDemandesDeFossile {
  constructor(private readonly lus: readonly DemandeDeFossileLue[]) {}
  readonly demande: { sujetId: number; depuis: number }[] = [];
  demandesDuSujet(
    sujetId: number,
    depuisMessageId: number,
  ): Promise<readonly DemandeDeFossileLue[]> {
    this.demande.push({ sujetId, depuis: depuisMessageId });
    return Promise.resolve(this.lus.filter((l) => l.messageId > depuisMessageId));
  }
}

class CurseurEnMemoire implements CurseurDeSujet {
  constructor(public valeur = 0) {}
  ou(): Promise<number> {
    return Promise.resolve(this.valeur);
  }
  avance(_sujetId: number, dernierMessageId: number): Promise<void> {
    this.valeur = dernierMessageId;
    return Promise.resolve();
  }
}

/** Ce qu'on a posé en file, DÉRIVÉ DU PORT et non recopié à la main.
 *
 *  ── POURQUOI ÇA COMPTE, ET CE QUE ÇA A COÛTÉ ───────────────────────
 *
 *  Cette forme était écrite à la main, champ par champ. Elle était donc
 *  un SOUS-ENSEMBLE du port — et une méthode qui accepte moins est
 *  acceptée là où on en demande plus : TypeScript n'a rien eu à dire.
 *
 *  Le port a gagné `forumUserId` le 12 décembre parce qu'il manquait
 *  depuis le début : sans lui, `demander_une_analyse` lève
 *  `COMPTE_NON_LIE null` et AUCUNE demande n'aboutit. Ces essais
 *  passaient au vert pendant ce temps, parce que leur doublure
 *  acceptait n'importe quelle forme. C'est le contrat contre une vraie
 *  base qui l'a dit.
 *
 *  Dérivée du port, elle suit : le jour où un champ s'ajoute, la
 *  doublure le reçoit, et un essai peut le vérifier. */
type Posee = Parameters<DemandesDeFossile["demander"]>[0];

class FileEnMemoire implements DemandesDeFossile {
  readonly posees: Posee[] = [];
  /** Les `(messageId, rang)` qui doivent refuser. */
  readonly refuse = new Set<string>();
  demander(d: Posee): Promise<void> {
    if (this.refuse.has(`${d.messageId}:${d.rang}`)) {
      return Promise.reject(new Error("la base ne répond pas"));
    }
    this.posees.push(d);
    return Promise.resolve();
  }
}

/** Une empreinte déterminée par le message : deux appels sur le même
 *  message rendent le même code, et c'est ce qu'on veut éprouver.
 *
 *  ELLE DIFFUSE SUR TOUS LES OCTETS, et ce n'est pas un détail de
 *  confort. `codeDepuisEmpreinte` ne lit que les premiers ; une somme
 *  par position, comme je l'avais écrite d'abord, rendait le MÊME code
 *  pour deux messages qui ne différaient qu'à la fin — et l'essai du
 *  bas tombait sur un faux qui ne ressemblait à aucune vraie empreinte.
 *  Un double qui ment sur la propriété qu'on éprouve ne vaut rien. */
const SIGNATAIRE: Signataire = {
  empreinte(message: string): Promise<Uint8Array> {
    //  DEUX PASSES, et c'est la deuxième qui compte. En une seule, les
    //  premiers octets ne dépendent que des premiers caractères — or
    //  `fossile|99|500|4` et `fossile|99|700|5` partagent leurs onze
    //  premiers, et `codeDepuisEmpreinte` ne lit que le début. On replie
    //  donc le message entier dans un accumulateur, puis on en tire les
    //  seize octets : changer un caractère, n'importe lequel, change
    //  tout le code.
    let accumulateur = 7;
    for (let i = 0; i < message.length; i++) {
      accumulateur = (accumulateur * 31 + message.charCodeAt(i) * (i + 1)) % 65521;
    }
    const octets = new Uint8Array(16);
    for (let i = 0; i < 16; i++) {
      accumulateur = (accumulateur * 1103515245 + 12345) % 2147483648;
      octets[i] = accumulateur % 256;
    }
    return Promise.resolve(octets);
  },
};

function panier(messageId: number, marqueur: string): DemandeDeFossileLue {
  return { messageId, auteurId: 4, auteurPseudo: "Jake Dalziel", marqueur };
}

function comptoir(
  lus: readonly DemandeDeFossileLue[],
  curseur = new CurseurEnMemoire(),
  file = new FileEnMemoire(),
): {
  quoi: RecevoirLesFossiles;
  lecteur: LecteurEnMemoire;
  curseur: CurseurEnMemoire;
  file: FileEnMemoire;
} {
  const lecteur = new LecteurEnMemoire(lus);
  return {
    quoi: new RecevoirLesFossiles(lecteur, curseur, new TableEnMemoire(), file, SIGNATAIRE),
    lecteur,
    curseur,
    file,
  };
}

Deno.test("UN PANIER DE CINQ FAIT CINQ DEMANDES, ET UN SEUL CODE", async () => {
  const c = comptoir([
    panier(
      500,
      "[[WM-FOSSILE:ambre:entier|oiseau:morceaux|dragon:entier|nautile:morceaux|ambre:morceaux]]",
    ),
  ]);
  const bilan = await c.quoi.passer(T99);

  assertEquals(bilan.demandes, 5);
  assertEquals(bilan.messages, 1);
  assertEquals(bilan.erreurs, []);
  assertEquals(c.file.posees.map((p) => p.rang), [1, 2, 3, 4, 5]);

  const codes = new Set(c.file.posees.map((p) => p.code));
  assertEquals(codes.size, 1, "les cinq demandes d'un message partagent son code");
  assert(c.file.posees[0].code.length > 0);
});

Deno.test("et « entier » prend l'objet, « morceaux » prend le morceau", async () => {
  const c = comptoir([panier(500, "[[WM-FOSSILE:ambre:entier|oiseau:morceaux]]")]);
  await c.quoi.passer(T99);

  assertEquals(c.file.posees[0].objetId, 9001, "l'ambre entier");
  assertEquals(c.file.posees[0].objetId2, null);
  assertEquals(c.file.posees[1].objetId, 9102, "le morceau d'oiseau");
});

Deno.test("et une paire pose ses deux objets", async () => {
  const c = comptoir([panier(500, "[[WM-FOSSILE:oiseau:entier;dragon:morceaux]]")]);
  await c.quoi.passer(T99);

  assertEquals(c.file.posees.length, 1);
  assertEquals(c.file.posees[0].objetId, 9002);
  assertEquals(c.file.posees[0].objetId2, 9103);
});

Deno.test("LE CURSEUR AVANCE JUSQU'AU DERNIER MESSAGE TRAITÉ", async () => {
  const c = comptoir([
    panier(500, "[[WM-FOSSILE:ambre:entier]]"),
    panier(700, "[[WM-FOSSILE:dragon:entier]]"),
  ]);
  await c.quoi.passer(T99);

  assertEquals(c.curseur.valeur, 700);
  assertEquals(c.lecteur.demande[0].depuis, 0, "le premier passage lit tout le sujet");
});

Deno.test("ET IL NE DÉPASSE PAS UN MESSAGE QUI A EU UN INCIDENT", async () => {
  const file = new FileEnMemoire();
  file.refuse.add("700:1");
  const c = comptoir(
    [
      panier(500, "[[WM-FOSSILE:ambre:entier]]"),
      panier(700, "[[WM-FOSSILE:dragon:entier]]"),
      panier(900, "[[WM-FOSSILE:nautile:entier]]"),
    ],
    new CurseurEnMemoire(),
    file,
  );
  const bilan = await c.quoi.passer(T99);

  assertEquals(c.curseur.valeur, 500, "on repassera sur 700");
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("700"));
  //  LE 900 EST TOUT DE MÊME TRAITÉ : il n'y est pour rien, et la mise
  //  en file est idempotente, donc le repasser ne crée pas de doublon.
  assertEquals(c.file.posees.map((p) => p.messageId), [500, 900]);
});

Deno.test("et repasser sur le même message ne redemande rien de neuf", async () => {
  const lus = [panier(500, "[[WM-FOSSILE:ambre:entier]]")];
  const curseur = new CurseurEnMemoire();
  const file = new FileEnMemoire();
  await comptoir(lus, curseur, file).quoi.passer(T99);
  const second = await comptoir(lus, curseur, file).quoi.passer(T99);

  assertEquals(second.demandes, 0, "le curseur a dépassé le message");
  assertEquals(file.posees.length, 1);
});

Deno.test("CE QUE LE DOMAINE ÉCARTE EST NOMMÉ, AVEC SON MESSAGE", async () => {
  const c = comptoir([
    panier(500, "[[WM-FOSSILE:ambre:entier|n-importe-quoi|dragon:entier]]"),
  ]);
  const bilan = await c.quoi.passer(T99);

  assertEquals(bilan.demandes, 2, "les deux lisibles passent");
  assertEquals(bilan.ecartees.length, 1);
  assert(bilan.ecartees[0].includes("500"), "l'écart dit de quel message il vient");
});

Deno.test("et un fossile que la table ne connaît pas est dit, pas tu", async () => {
  const c = comptoir([panier(500, "[[WM-FOSSILE:licorne:entier|ambre:entier]]")]);
  const bilan = await c.quoi.passer(T99);

  assertEquals(bilan.demandes, 1);
  assertEquals(bilan.ecartees.length, 1);
  assert(bilan.ecartees[0].includes("inconnu"));
  assertEquals(bilan.erreurs, [], "un fossile inconnu n'est pas un incident");
});

Deno.test("un sujet sans panier neuf ne touche à rien", async () => {
  const c = comptoir([]);
  const bilan = await c.quoi.passer(T99);

  assertEquals(bilan, { messages: 0, demandes: 0, ecartees: [], erreurs: [] });
  assertEquals(c.curseur.valeur, 0, "rien lu, rien à avancer");
});

Deno.test("deux joueurs différents ont deux codes différents", async () => {
  const c = comptoir([
    panier(500, "[[WM-FOSSILE:ambre:entier]]"),
    {
      messageId: 700,
      auteurId: 5,
      auteurPseudo: "Erin",
      marqueur: "[[WM-FOSSILE:ambre:entier]]",
    },
  ]);
  await c.quoi.passer(T99);

  assertEquals(c.file.posees.length, 2);
  assert(
    c.file.posees[0].code !== c.file.posees[1].code,
    "le code tient au message et à son auteur",
  );
});

Deno.test("LE COMPTE DU FORUM DE L'AUTEUR EST TRANSMIS", async () => {
  //  AJOUTÉ LE 12 DÉCEMBRE, après que le contrat contre une vraie base
  //  l'a attrapé : `demander_une_analyse` retrouve le joueur par
  //  `forum_user_id`, et sans lui elle lève `COMPTE_NON_LIE null`.
  //  Aucune demande n'aurait jamais abouti — le laboratoire serait
  //  resté muet après qu'on l'ait « réparé ».
  //
  //  PAS LE PROPRIÉTAIRE DU SUJET : t99 est commun, et chacun y poste
  //  son propre panier. Deux auteurs dans le même passage doivent donc
  //  donner deux comptes différents.
  const { quoi, file } = comptoir([
    {
      messageId: 15900,
      auteurId: 4,
      auteurPseudo: "Jake",
      marqueur: "[[WM-FOSSILE:ambre:entier]]",
    },
    {
      messageId: 15901,
      auteurId: 7,
      auteurPseudo: "Erin",
      marqueur: "[[WM-FOSSILE:oiseau:entier]]",
    },
  ]);

  await quoi.passer(99);

  assertEquals(file.posees.length, 2);
  assertEquals(file.posees.map((p) => p.forumUserId), [4, 7]);
});
