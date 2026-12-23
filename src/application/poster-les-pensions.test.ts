// ════════════════════════════════════════════════════════════════════
//  src/application/poster-les-pensions.test.ts
//
//  **Un accusé qui ne part pas reste en file.** C'est le défaut du
//  2 octobre sur les bilans, et la règle des trois files qui l'ont
//  suivi. Le dépôt, lui, est déjà fait : l'horloge tourne, et le joueur
//  voit son séjour dans son carnet.
//
//  **Le code dérive du message du joueur, pas de l'instant.** C'est ce
//  qui rend un reposté reconnaissable par le marqueur de l'adaptateur,
//  donc ce qui empêche deux accusés sous le même message.
//
//  **Un geste inconnu ne poste rien.** Le cas arrive quand la base a
//  une migration en avance sur la fonction Edge, et un encadré vide
//  posté dans un sujet ne se retire plus.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import type {
  PensionEnAttente,
  PensionsEnAttente,
  PosteurSurForum,
  Signataire,
} from "./ports.ts";
import { JournalEnMemoire } from "../adaptateurs/en-memoire/releve.ts";
import { ESSAIS_AVANT_DE_CRIER, PosterLesPensions, TACHE } from "./poster-les-pensions.ts";

class FileEnMemoire implements PensionsEnAttente {
  readonly restantes: PensionEnAttente[] = [];
  readonly postees: { messageId: number; posteMessageId: number }[] = [];
  readonly echecs: { messageId: number; erreur: string }[] = [];

  ajouter(p: Partial<PensionEnAttente> & { messageId: number }): this {
    this.restantes.push({
      sujetId: 1028,
      mentionne: "Jake Dalziel",
      essais: 0,
      quoi: "confie",
      charge: {
        pokemon: "Pikuchu",
        espece: "Pikachu",
        niveau: 12,
        tarif: 500,
        joursParNiveau: 10,
        plafond: 10,
        publique: true,
      },
      ...p,
    });
    return this;
  }

  aPoster(combien: number): Promise<readonly PensionEnAttente[]> {
    return Promise.resolve(this.restantes.slice(0, combien));
  }

  postee(messageId: number, posteMessageId: number): Promise<void> {
    this.postees.push({ messageId, posteMessageId });
    const ou = this.restantes.findIndex((r) => r.messageId === messageId);
    if (ou >= 0) this.restantes.splice(ou, 1);
    return Promise.resolve();
  }

  echouee(messageId: number, erreur: string): Promise<number> {
    this.echecs.push({ messageId, erreur });
    const r = this.restantes.find((x) => x.messageId === messageId);
    const essais = (r?.essais ?? 0) + 1;
    if (r) this.restantes[this.restantes.indexOf(r)] = { ...r, essais };
    return Promise.resolve(essais);
  }
}

function posteur(
  comportement: (sujetId: number) => number | Error,
): PosteurSurForum & {
  vus: { sujetId: number; mentionne: string; corps: string; code: string }[];
} {
  const vus: { sujetId: number; mentionne: string; corps: string; code: string }[] = [];
  return {
    vus,
    repondre(sujetId: number, mentionne: string, corps: string, code: string): Promise<number> {
      vus.push({ sujetId, mentionne, corps, code });
      const quoi = comportement(sujetId);
      return quoi instanceof Error ? Promise.reject(quoi) : Promise.resolve(quoi);
    },
  };
}

/** La même empreinte qui diffuse que dans les trois autres files : un
 *  faux sans diffusion ne prouve rien sur un code qui ne lit que sept
 *  octets. */
const signataire: Signataire = {
  empreinte(message: string): Promise<Uint8Array> {
    const octets = new Uint8Array(16);
    let melange = 0x811c9dc5;
    for (let i = 0; i < message.length; i++) {
      melange = (melange ^ message.charCodeAt(i)) * 0x01000193 >>> 0;
    }
    for (let i = 0; i < 16; i++) {
      melange = (melange ^ (i + 1)) * 0x01000193 >>> 0;
      octets[i] = (melange >>> 24) & 0xff;
    }
    return Promise.resolve(octets);
  },
};

function tache(
  file: FileEnMemoire,
  forum: PosteurSurForum,
): { journal: JournalEnMemoire; poster: PosterLesPensions } {
  const journal = new JournalEnMemoire();
  return { journal, poster: new PosterLesPensions(file, forum, signataire, journal) };
}

Deno.test("L'ACCUSÉ PART SOUS LE MESSAGE DU JOUEUR", async () => {
  const file = new FileEnMemoire().ajouter({ messageId: 15900 });
  const forum = posteur(() => 15901);
  const { poster, journal } = tache(file, forum);

  const r = await poster.executer();

  assertEquals(r.publiees.length, 1);
  assertEquals(r.erreurs, []);
  assertEquals(r.publiees[0].pensionMessageId, 15900);
  assertEquals(r.publiees[0].messageId, 15901);
  //  LA MENTION EST CELLE DU JOUEUR : un accusé qui ne mentionne
  //  personne se perd dans un sujet de trente messages.
  assertEquals(forum.vus[0].mentionne, "Jake Dalziel");
  assertStringIncludes(forum.vus[0].corps, "Pikuchu (Pikachu) est en pension");
  assertEquals(file.postees, [{ messageId: 15900, posteMessageId: 15901 }]);
  assertEquals(journal.lignes.at(-1)?.tache, TACHE);
  assertEquals(journal.lignes.at(-1)?.traites, 1);
});

Deno.test("LE CODE DÉRIVE DU MESSAGE DU JOUEUR, DONC IL EST STABLE", async () => {
  //  CE QUI REND UN REPOSTÉ SANS DANGER. L'adaptateur de publication
  //  relit le sujet pour voir si son marqueur y est ; si le code
  //  changeait d'un passage à l'autre, il ne reconnaîtrait pas son
  //  propre message et on publierait deux accusés.
  const codes: string[] = [];
  for (let i = 0; i < 2; i++) {
    const file = new FileEnMemoire().ajouter({ messageId: 15900 });
    const forum = posteur(() => 15901);
    await tache(file, forum).poster.executer();
    codes.push(forum.vus[0].code);
  }
  assertEquals(codes[0], codes[1]);

  //  ET IL DIFFÈRE D'UN AUTRE MESSAGE : deux accusés du même sujet ne
  //  doivent pas se reconnaître l'un l'autre.
  const autre = new FileEnMemoire().ajouter({ messageId: 15902 });
  const forum = posteur(() => 15903);
  await tache(autre, forum).poster.executer();
  assert(forum.vus[0].code !== codes[0], "deux messages, deux codes");
});

Deno.test("UN ACCUSÉ QUI NE PART PAS RESTE EN FILE", async () => {
  const file = new FileEnMemoire().ajouter({ messageId: 15900 });
  const forum = posteur(() => new Error("sujet verrouillé"));
  const { poster } = tache(file, forum);

  const r = await poster.executer();

  assertEquals(r.publiees, []);
  assertEquals(r.erreurs.length, 1);
  assertStringIncludes(r.erreurs[0], "sujet verrouillé");
  assertEquals(file.echecs.length, 1);
  //  IL EST TOUJOURS LÀ : le passage suivant le reprendra.
  assertEquals(file.restantes.length, 1);
  assertEquals(file.postees, []);
});

Deno.test("UN ACCUSÉ QUI ÉCHOUE N'EMPÊCHE PAS LES AUTRES", async () => {
  //  Le forum peut refuser un sujet verrouillé et accepter le suivant.
  const file = new FileEnMemoire()
    .ajouter({ messageId: 15900, sujetId: 1028 })
    .ajouter({ messageId: 15910, sujetId: 1099, quoi: "rendu" });
  const forum = posteur((sujetId) => sujetId === 1028 ? new Error("verrouillé") : 15911);
  const { poster } = tache(file, forum);

  const r = await poster.executer();

  assertEquals(r.publiees.length, 1);
  assertEquals(r.publiees[0].sujetId, 1099);
  assertEquals(r.erreurs.length, 1);
});

Deno.test("AU-DELÀ DE DIX ESSAIS, LA TÂCHE CRIE", async () => {
  //  Un message qui a échoué dix fois ne passera pas à la onzième sans
  //  intervention. Il reste en file, mais il est signalé à chaque
  //  passage — sinon il réessaie en silence pour l'éternité.
  const file = new FileEnMemoire().ajouter({
    messageId: 15900,
    essais: ESSAIS_AVANT_DE_CRIER - 1,
  });
  const forum = posteur(() => new Error("toujours non"));
  const { poster } = tache(file, forum);

  const r = await poster.executer();

  assertStringIncludes(r.erreurs[0], "il faut regarder");
});

Deno.test("UN GESTE INCONNU NE POSTE RIEN, ET SE SIGNALE", async () => {
  //  LE CAS D'UNE BASE EN AVANCE SUR LA FONCTION EDGE. Poster un
  //  encadré vide dans un sujet serait pire : il y resterait.
  const file = new FileEnMemoire().ajouter({ messageId: 15900 });
  file.restantes[0] = {
    ...file.restantes[0],
    quoi: "transmute" as PensionEnAttente["quoi"],
  };
  const forum = posteur(() => 15901);
  const { poster } = tache(file, forum);

  const r = await poster.executer();

  assertEquals(forum.vus, [], "rien n'a été posté");
  assertEquals(r.publiees, []);
  assertStringIncludes(r.erreurs[0], "transmute");
  //  ET IL RESTE EN FILE : le jour où la fonction rattrape, il part.
  assertEquals(file.restantes.length, 1);
  assertEquals(file.echecs, [], "ce n'est pas un échec d'envoi");
});

Deno.test("LA TÂCHE S'ARRÊTE À CE QU'ON LUI DEMANDE", async () => {
  const file = new FileEnMemoire();
  for (let i = 0; i < 5; i++) file.ajouter({ messageId: 15900 + i });
  const forum = posteur(() => 16000);
  const journal = new JournalEnMemoire();
  const poster = new PosterLesPensions(file, forum, signataire, journal, 2);

  const r = await poster.executer();

  assertEquals(r.publiees.length, 2);
  assertEquals(file.restantes.length, 3);
});

Deno.test("UNE ÉCLOSION EST POSTÉE, PAS ÉCARTÉE", async () => {
  /*  LA PANNE DU 23 DÉCEMBRE 2026, EN UN ESSAI.

      « eclosion » manquait dans GESTES alors que le message savait
      l'écrire. La porte au-dessus l'a donc écartée à chaque passage, en
      laissant cette ligne dans le journal :

        « eclosion » n'est pas un geste que cette relève sait écrire

      Et pendant ce temps l'œuf de Callista était consommé, le Pokémon
      né, le Maître du Jeu muet. Quatre jours.

      L'essai voisin, « UN GESTE INCONNU NE POSTE RIEN », poussait un
      FAUX geste et vérifiait le refus : la porte avait l'air juste
      pendant qu'elle rejetait un vrai geste. Celui-ci pousse un VRAI
      geste et vérifie qu'il passe. C'est l'autre moitié, celle qui
      manquait, et c'est elle qui compte : un refus bien testé ne dit
      rien de ce qui doit entrer.  */
  const file = new FileEnMemoire().ajouter({
    messageId: 15860,
    quoi: "eclosion",
    charge: {
      pokemon: "Tournegrin",
      espece: "Tournegrin",
      niveau: 1,
      sexe: "f",
      nature: "Jovial",
      chromatique: false,
      ou: "equipe",
      place: 2,
    },
  });
  const forum = posteur(() => 15861);
  const { poster } = tache(file, forum);

  const r = await poster.executer();

  assertEquals(r.erreurs, [], "aucune erreur : le geste est connu");
  assertEquals(r.publiees.length, 1, "l'annonce est partie");
  assertEquals(file.restantes.length, 0, "elle ne reste pas en file");
  assertStringIncludes(forum.vus[0].corps, "ton œuf a éclos");
  assertStringIncludes(forum.vus[0].corps, "Tournegrin");
});
