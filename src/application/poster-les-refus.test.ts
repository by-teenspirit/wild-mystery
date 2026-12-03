// ════════════════════════════════════════════════════════════════════
//  src/application/poster-les-refus.test.ts
//
//  **Un refus qui ne part pas reste en file.** Même défaut, même
//  remède que les trois autres files : lire le message et poster la
//  réponse ne sont pas atomiques.
//
//  **Et le message DIT que rien n'a été dépensé.** C'est la moitié qui
//  manquait le plus : « j'ai utilisé une potion dans ce sujet, c'est
//  marqué nulle part. Elle est toujours dans "mon sac" » — le joueur
//  ne savait pas si sa potion était perdue ou si son clic n'avait
//  rien fait.
//
//  **Le code dérive du message du joueur, pas de l'instant.** C'est ce
//  qui rend un reposté reconnaissable par le marqueur de l'adaptateur.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import type {
  PosteurSurForum,
  RefusEnAttente,
  RefusEnAttenteFile,
  Signataire,
} from "./ports.ts";
import { JournalEnMemoire } from "../adaptateurs/en-memoire/releve.ts";
import { ESSAIS_AVANT_DE_CRIER, PosterLesRefus, TACHE } from "./poster-les-refus.ts";

class FileEnMemoire implements RefusEnAttenteFile {
  readonly restants: RefusEnAttente[] = [];
  readonly postes: { messageId: number; posteMessageId: number }[] = [];
  readonly echecs: { messageId: number; erreur: string }[] = [];

  ajouter(r: Partial<RefusEnAttente> & { messageId: number }): this {
    this.restants.push({
      sujetId: 1020,
      mentionne: "Jake Dalziel",
      essais: 0,
      motif: "attaquer",
      phrase: "tu n'as pas de combat ouvert dans ce sujet",
      ...r,
    });
    return this;
  }

  aPoster(combien: number): Promise<readonly RefusEnAttente[]> {
    return Promise.resolve(this.restants.slice(0, combien));
  }

  postee(messageId: number, posteMessageId: number): Promise<void> {
    this.postes.push({ messageId, posteMessageId });
    const ou = this.restants.findIndex((r) => r.messageId === messageId);
    if (ou >= 0) this.restants.splice(ou, 1);
    return Promise.resolve();
  }

  echouee(messageId: number, erreur: string): Promise<number> {
    this.echecs.push({ messageId, erreur });
    const r = this.restants.find((x) => x.messageId === messageId);
    const essais = (r?.essais ?? 0) + 1;
    if (r) this.restants[this.restants.indexOf(r)] = { ...r, essais };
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

/** Une empreinte qui DIFFUSE : un faux constant ne prouverait rien sur
 *  un code qui n'en lit que sept caractères. */
const SIGNATAIRE: Signataire = {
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

Deno.test("UN REFUS SE DIT, SOUS LE MESSAGE QUI L'A PROVOQUÉ", async () => {
  const file = new FileEnMemoire().ajouter({ messageId: 15761 });
  const forum = posteur(() => 15799);
  const journal = new JournalEnMemoire();

  const r = await new PosterLesRefus(file, forum, SIGNATAIRE, journal).executer();

  assertEquals(r.publies.length, 1);
  assertEquals(r.publies[0], { sujetId: 1020, refusMessageId: 15761, messageId: 15799 });
  assertEquals(forum.vus[0].sujetId, 1020);
  assertEquals(forum.vus[0].mentionne, "Jake Dalziel");
  //  LA RAISON EST DANS LE MESSAGE, dans ses mots à elle.
  assertStringIncludes(forum.vus[0].corps, "tu n'as pas de combat ouvert dans ce sujet");
  //  ET L'ESSENTIEL : rien n'a été dépensé. C'est la question que le
  //  joueur se pose, et le silence y répondait mal.
  assertStringIncludes(forum.vus[0].corps, "Rien n'a été dépensé");
  assertEquals(file.restants.length, 0);
  assertEquals(journal.lignes[0].tache, TACHE);
});

Deno.test("UN REFUS QUI NE PART PAS RESTE EN FILE", async () => {
  const file = new FileEnMemoire().ajouter({ messageId: 15761 });
  const forum = posteur(() => new Error("sujet verrouillé"));

  const r = await new PosterLesRefus(file, forum, SIGNATAIRE, new JournalEnMemoire())
    .executer();

  assertEquals(r.publies.length, 0);
  assertEquals(file.restants.length, 1);
  assertEquals(file.echecs[0].messageId, 15761);
  assertStringIncludes(r.erreurs[0], "sujet verrouillé");
});

Deno.test("   et au bout de dix essais, la tâche crie", async () => {
  const file = new FileEnMemoire().ajouter({
    messageId: 15761,
    essais: ESSAIS_AVANT_DE_CRIER - 1,
  });
  const forum = posteur(() => new Error("refusé"));

  const r = await new PosterLesRefus(file, forum, SIGNATAIRE, new JournalEnMemoire())
    .executer();

  assertStringIncludes(r.erreurs[0], "ça ne passera pas tout seul");
});

Deno.test("UN REFUS EN ÉCHEC N'EMPÊCHE PAS LE SUIVANT", async () => {
  const file = new FileEnMemoire()
    .ajouter({ messageId: 15761, sujetId: 1020 })
    .ajouter({ messageId: 15762, sujetId: 1021 });
  const forum = posteur((s) => s === 1020 ? new Error("verrouillé") : 15800);

  const r = await new PosterLesRefus(file, forum, SIGNATAIRE, new JournalEnMemoire())
    .executer();

  assertEquals(r.publies.length, 1);
  assertEquals(r.publies[0].refusMessageId, 15762);
  assertEquals(r.erreurs.length, 1);
});

Deno.test("LE CODE DÉRIVE DU MESSAGE DU JOUEUR, donc un reposté porte le même", async () => {
  const unPassage = async (messageId: number) => {
    const file = new FileEnMemoire().ajouter({ messageId });
    const forum = posteur(() => 15799);
    await new PosterLesRefus(file, forum, SIGNATAIRE, new JournalEnMemoire()).executer();
    return forum.vus[0].code;
  };
  const a = await unPassage(15761);
  const b = await unPassage(15761);
  const autre = await unPassage(15762);
  assertEquals(a, b);
  assert(a !== autre, "deux messages différents ne doivent pas porter le même code");
});
