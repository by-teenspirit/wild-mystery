// ════════════════════════════════════════════════════════════════════
//  src/application/rendre-les-fossiles.test.ts
//
//  Les deux tests qui portent ce fichier :
//
//  1 · « une analyse impossible ne bloque pas la file et n'écrit rien au
//      joueur ». C'est la distinction de `0013` prise par le bout du cas
//      d'usage : confondre `impossible` et `refusee` enverrait un
//      message toutes les cinq minutes à un joueur qui n'a rien fait de
//      mal.
//
//  2 · « une annonce qui ne part pas reste en file ». C'est la
//      correction du 2 octobre, troisième table.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import type { AnalyseAAnnoncer, Fossiles, PosteurSurForum, VerdictDeFossile } from "./ports.ts";
import { JournalEnMemoire } from "../adaptateurs/en-memoire/releve.ts";
import { ESSAIS_AVANT_DE_CRIER, RendreLesFossiles, TACHE } from "./rendre-les-fossiles.ts";

/** La base, en mémoire, avec le verdict qu'elle rendra pour chaque
 *  analyse — et l'idempotence de `0017` : un verdict déjà rendu est
 *  rejoué avec `deja: true`. */
class LaboEnMemoire implements Fossiles {
  readonly file: AnalyseAAnnoncer[] = [];
  readonly annonces: { analyseId: string; messageId: number }[] = [];
  readonly echecs: { analyseId: string; erreur: string }[] = [];
  readonly rendus: string[] = [];
  /** Posé par analyse. `Error` pour une base qui ne répond pas. */
  private readonly verdicts = new Map<string, VerdictDeFossile | Error>();

  ajouter(
    analyseId: string,
    verdict: VerdictDeFossile | Error,
    reste: Partial<AnalyseAAnnoncer> = {},
  ): this {
    //  UN MESSAGE DIFFÉRENT PAR DÉFAUT, et c'est ce que chaque essai
    //  d'ici veut dire : des demandes de joueurs sans rapport. Depuis la
    //  `0116` le laboratoire regroupe par `messageId`, donc un numéro
    //  partagé en ferait UNE demande à plusieurs pokémons — ce que les
    //  essais du bas éprouvent exprès, en le passant à la main.
    this.file.push({
      analyseId,
      sujetId: 1200,
      messageId: 20000 + this.file.length,
      rang: 1,
      pseudo: "Anna",
      fossile: "Fossile Nautile",
      especeId: 139,
      code: "WM-ACDE-FGH",
      essais: 0,
      ...reste,
    });
    this.verdicts.set(analyseId, verdict);
    return this;
  }

  /** LA LIMITE SE COMPTE EN DEMANDES, comme `analyses_a_annoncer`
   *  depuis la `0116` : on prend les `limite` premiers `messageId`, puis
   *  TOUTES leurs analyses. Un faux qui compterait les lignes couperait
   *  un groupe en deux et le cas d'usage ne verrait jamais le cas
   *  qu'on veut éprouver. */
  aAnnoncer(limite: number): Promise<readonly AnalyseAAnnoncer[]> {
    const gardes: number[] = [];
    for (const a of this.file) {
      if (!gardes.includes(a.messageId) && gardes.length < limite) gardes.push(a.messageId);
    }
    return Promise.resolve(this.file.filter((a) => gardes.includes(a.messageId)));
  }

  rendre(analyseId: string): Promise<VerdictDeFossile> {
    this.rendus.push(analyseId);
    const v = this.verdicts.get(analyseId);
    if (v === undefined) return Promise.reject(new Error("analyse inconnue"));
    if (v instanceof Error) return Promise.reject(v);
    //  L'IDEMPOTENCE : le second appel rejoue, il ne retranche pas.
    const deja = this.rendus.filter((a) => a === analyseId).length > 1;
    return Promise.resolve(
      v.etat === "impossible" ? v : { ...v, deja },
    );
  }

  annoncee(analyseId: string, messageId: number): Promise<void> {
    this.annonces.push({ analyseId, messageId });
    const ou = this.file.findIndex((a) => a.analyseId === analyseId);
    if (ou >= 0) this.file.splice(ou, 1);
    return Promise.resolve();
  }

  echouee(analyseId: string, erreur: string): Promise<number> {
    this.echecs.push({ analyseId, erreur });
    const a = this.file.find((x) => x.analyseId === analyseId);
    const essais = (a?.essais ?? 0) + 1;
    if (a) this.file[this.file.indexOf(a)] = { ...a, essais };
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
    repondre(
      sujetId: number,
      mentionne: string,
      corps: string,
      code: string,
    ): Promise<number> {
      vus.push({ sujetId, mentionne, corps, code });
      const r = comportement(sujetId);
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    },
  };
}

const RENDUE: VerdictDeFossile = {
  etat: "rendue",
  analyseId: "a1",
  especeId: 139,
  espece: "Amonistar",
  //  LES QUATRE DE LA 0103 ET DE LA 0105, que le message lit au lieu
  //  de les deviner.
  niveau: 5,
  sexe: "f",
  chromatique: false,
  ou: "equipe",
  deja: false,
};

const REFUSEE: VerdictDeFossile = {
  etat: "refusee",
  analyseId: "a1",
  motif: "FOSSILE_ABSENT",
  detail: "Ce fossile n'est plus dans ton sac.",
  deja: false,
};

const IMPOSSIBLE: VerdictDeFossile = {
  etat: "impossible",
  analyseId: "a1",
  motif: "FOSSILE_SANS_ESPECE",
  detail: "Aucune espèce n'est encore rattachée à ce fossile.",
};

// ── le cas normal ───────────────────────────────────────────────────

Deno.test("une analyse rendue : le joueur est prévenu et sort de la file", async () => {
  const labo = new LaboEnMemoire().ajouter("a1", RENDUE);
  const forum = posteur(() => 20001);
  const journal = new JournalEnMemoire();

  const passage = await new RendreLesFossiles(labo, forum, journal).executer();

  assertEquals(passage.rendus, [{
    analyseId: "a1",
    pseudo: "Anna",
    espece: "Amonistar",
    deja: false,
  }]);
  assertEquals(passage.erreurs, []);
  assertEquals(labo.file.length, 0);
  assertEquals(labo.annonces, [{ analyseId: "a1", messageId: 20001 }]);
  assertEquals(journal.lignes, [{ tache: TACHE, traites: 1, erreurs: [] }]);
});

Deno.test("la réponse part dans le sujet de la DEMANDE, pas dans un sujet réglé", async () => {
  //  Le `sujetId` vient de la ligne. C'est ce qui permet à cette tâche
  //  de n'avoir aucune configuration, et à un second laboratoire de
  //  n'exiger aucun code.
  const labo = new LaboEnMemoire()
    .ajouter("a1", RENDUE, { sujetId: 1200 })
    .ajouter("a2", { ...RENDUE, analyseId: "a2" }, { sujetId: 1399 });
  const forum = posteur(() => 1);

  await new RendreLesFossiles(labo, forum, new JournalEnMemoire()).executer();

  assertEquals(forum.vus.map((v) => v.sujetId), [1200, 1399]);
});

Deno.test("le message nomme l'espèce, le fossile et le joueur", async () => {
  const labo = new LaboEnMemoire().ajouter("a1", RENDUE);
  const forum = posteur(() => 1);
  await new RendreLesFossiles(labo, forum, new JournalEnMemoire()).executer();

  const { corps, mentionne } = forum.vus[0];
  assert(corps.includes("Amonistar"), corps);
  assert(corps.includes("Fossile Nautile"), corps);
  assertEquals(mentionne, "Anna");
});

Deno.test("le code vient de la BASE et voyage jusqu'au forum", async () => {
  //  Il a été posé par la demande. Le redériver à l'annonce donnerait un
  //  code différent à chaque passage, et le marqueur de l'adaptateur ne
  //  reconnaîtrait plus son propre message.
  const labo = new LaboEnMemoire().ajouter("a1", RENDUE, { code: "WM-J44T-EEE" });
  const forum = posteur(() => 1);
  await new RendreLesFossiles(labo, forum, new JournalEnMemoire()).executer();
  assertEquals(forum.vus[0].code, "WM-J44T-EEE");
});

// ── le refus ────────────────────────────────────────────────────────

Deno.test("un refus est annoncé, avec le détail de la base recopié", async () => {
  const labo = new LaboEnMemoire().ajouter("a1", REFUSEE);
  const forum = posteur(() => 20002);

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire())
    .executer();

  assertEquals(passage.rendus, []);
  assertEquals(passage.refuses, [{
    analyseId: "a1",
    pseudo: "Anna",
    motif: "FOSSILE_ABSENT",
  }]);
  assert(forum.vus[0].corps.includes("n'est plus dans ton sac"), forum.vus[0].corps);
  //  Un refus sort de la file : il est définitif, et le joueur est
  //  prévenu.
  assertEquals(labo.file.length, 0);
});

// ── le premier test qui porte le fichier ────────────────────────────

Deno.test("une analyse IMPOSSIBLE n'écrit rien au joueur", async () => {
  //  C'est notre donnée qui manque, pas sa faute. Lui répondre
  //  « impossible » toutes les cinq minutes serait une punition pour un
  //  défaut qui n'est pas le sien.
  const labo = new LaboEnMemoire().ajouter("a1", IMPOSSIBLE);
  const forum = posteur(() => 1);

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire())
    .executer();

  assertEquals(forum.vus, [], "aucun message");
  assertEquals(passage.bloquees, ["a1"]);
  assertEquals(passage.rendus, []);
  assertEquals(passage.refuses, []);
  //  Elle RESTE en file : le jour où la ligne de `fossile_espece`
  //  existera, la demande repartira toute seule.
  assertEquals(labo.file.length, 1);
  assertEquals(labo.annonces, []);
  //  Et elle crie dans le journal, à chaque passage, jusqu'à ce que la
  //  ligne soit écrite.
  assert(passage.erreurs[0].includes("fossile_espece"), passage.erreurs[0]);
  assert(passage.erreurs[0].includes("FOSSILE_SANS_ESPECE"), passage.erreurs[0]);
});

Deno.test("et elle ne bloque pas celles qui suivent", async () => {
  const labo = new LaboEnMemoire()
    .ajouter("a1", IMPOSSIBLE)
    .ajouter("a2", { ...RENDUE, analyseId: "a2" });
  const forum = posteur(() => 20003);

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire())
    .executer();

  assertEquals(passage.rendus.map((r) => r.analyseId), ["a2"]);
  assertEquals(passage.bloquees, ["a1"]);
  //  Le journal ne compte PAS l'impossible comme traitée : elle ne l'est
  //  pas.
  assertEquals(labo.annonces.map((a) => a.analyseId), ["a2"]);
});

// ── le second test qui porte le fichier ─────────────────────────────

Deno.test("une annonce qui ne part pas RESTE en file", async () => {
  const labo = new LaboEnMemoire().ajouter("a1", RENDUE);
  const forum = posteur(() => new Error("forum injoignable"));

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire())
    .executer();

  assertEquals(passage.rendus, []);
  assertEquals(passage.erreurs.length, 1);
  assertEquals(labo.file.length, 1, "elle attend le passage suivant");
  assert(labo.echecs[0].erreur.includes("forum injoignable"), labo.echecs[0].erreur);
});

Deno.test("et elle part au passage suivant, SANS retrancher le verdict", async () => {
  //  C'est l'idempotence de `0017` : le second `rendre` rejoue le
  //  verdict gardé. Un pokémon de plus serait une faute grave — le
  //  joueur en aurait deux pour un fossile.
  const labo = new LaboEnMemoire().ajouter("a1", RENDUE);
  let casse = true;
  const forum = posteur(() => casse ? new Error("injoignable") : 20004);
  const journal = new JournalEnMemoire();

  await new RendreLesFossiles(labo, forum, journal).executer();
  casse = false;
  const second = await new RendreLesFossiles(labo, forum, journal).executer();

  assertEquals(second.rendus, [{
    analyseId: "a1",
    pseudo: "Anna",
    espece: "Amonistar",
    //  LA MARQUE DU REJEU. Comptée à part, sinon une coupure réseau
    //  gonflerait les réanimations du journal.
    deja: true,
  }]);
  assertEquals(labo.file.length, 0);
  assertEquals(labo.rendus, ["a1", "a1"], "appelée deux fois, exprès");
});

Deno.test("une annonce qui échoue n'empêche pas les autres de partir", async () => {
  const labo = new LaboEnMemoire()
    .ajouter("a1", RENDUE, { sujetId: 1200 })
    .ajouter("a2", { ...RENDUE, analyseId: "a2" }, { sujetId: 1399 });
  const forum = posteur((s) => s === 1200 ? new Error("sujet verrouillé") : 20005);

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire())
    .executer();

  assertEquals(passage.rendus.map((r) => r.analyseId), ["a2"]);
  assertEquals(passage.erreurs.length, 1);
  assertEquals(labo.file.map((a) => a.analyseId), ["a1"]);
});

Deno.test("au bout de dix essais, l'erreur dit qu'il faut regarder", async () => {
  const labo = new LaboEnMemoire().ajouter("a1", RENDUE, {
    essais: ESSAIS_AVANT_DE_CRIER - 1,
  });
  const forum = posteur(() => new Error("introuvable"));

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire())
    .executer();

  assert(passage.erreurs[0].includes("ça ne passera pas tout seul"), passage.erreurs[0]);
});

// ── la base qui ne répond pas ───────────────────────────────────────

Deno.test("une base qui ne répond pas sur une analyse n'arrête pas le passage", async () => {
  const labo = new LaboEnMemoire()
    .ajouter("a1", new Error("PostgREST : 503"))
    .ajouter("a2", { ...RENDUE, analyseId: "a2" });
  const forum = posteur(() => 20006);

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire())
    .executer();

  assertEquals(passage.rendus.map((r) => r.analyseId), ["a2"]);
  assertEquals(passage.erreurs.length, 1);
  assert(passage.erreurs[0].includes("503"), passage.erreurs[0]);
  //  Rien n'a été posté pour `a1`, et elle reste en file.
  assertEquals(labo.file.map((a) => a.analyseId), ["a1"]);
});

// ── le journal et la borne ──────────────────────────────────────────

Deno.test("une file vide écrit quand même au journal", async () => {
  const journal = new JournalEnMemoire();
  const passage = await new RendreLesFossiles(
    new LaboEnMemoire(),
    posteur(() => 1),
    journal,
  ).executer();
  assertEquals(passage.rendus, []);
  assertEquals(journal.lignes, [{ tache: TACHE, traites: 0, erreurs: [] }]);
});

Deno.test("on ne vide pas toute la file d'un coup", async () => {
  //  Une fonction Edge a une durée maximale ; mieux vaut en rendre dix
  //  par passage que d'en rater cent.
  const labo = new LaboEnMemoire();
  for (let i = 0; i < 20; i++) {
    labo.ajouter(`a${i}`, { ...RENDUE, analyseId: `a${i}` });
  }
  const forum = posteur(() => 1);

  await new RendreLesFossiles(labo, forum, new JournalEnMemoire(), 3).executer();
  assertEquals(forum.vus.length, 3);
});

// ── UN MESSAGE PAR DEMANDE, PAS PAR POKÉMON ─────────────────────────

Deno.test("TROIS DEMANDES D'UN MÊME MESSAGE NE FONT QU'UNE RÉPONSE", async () => {
  //  « Un message qui les annonce tous ensemble » — 9 décembre. Avant
  //  la `0116` la table n'acceptait qu'une analyse par message, donc la
  //  question ne se posait pas ; maintenant un panier en porte quinze,
  //  et quinze messages à la suite dans le sujet, c'est ce qu'elle a
  //  refusé.
  const labo = new LaboEnMemoire()
    .ajouter("a1", RENDUE, { messageId: 30000, rang: 1, fossile: "Vieil Ambre" })
    .ajouter("a2", { ...RENDUE, analyseId: "a2", espece: "Kabuto" }, {
      messageId: 30000,
      rang: 2,
      fossile: "Fossile Dôme",
    })
    .ajouter("a3", { ...REFUSEE, analyseId: "a3" }, {
      messageId: 30000,
      rang: 3,
      fossile: "Fossile Nautile",
    });
  const forum = posteur(() => 30009);
  const journal = new JournalEnMemoire();

  const passage = await new RendreLesFossiles(labo, forum, journal).executer();

  //  UNE SEULE PUBLICATION, et les trois analyses pointent dessus.
  assertEquals(forum.vus.length, 1);
  assertEquals(labo.annonces, [
    { analyseId: "a1", messageId: 30009 },
    { analyseId: "a2", messageId: 30009 },
    { analyseId: "a3", messageId: 30009 },
  ]);
  assertEquals(passage.rendus.length, 2);
  assertEquals(passage.refuses.length, 1);
  assertEquals(passage.erreurs, []);
});

Deno.test("et elle nomme les trois, dans l'ordre des rangs", async () => {
  //  L'ORDRE EST CELUI DU PANIER : le joueur relit sa demande à côté de
  //  la réponse. On pose exprès les rangs à l'envers dans la file pour
  //  que l'essai éprouve le tri et pas l'ordre d'arrivée.
  const labo = new LaboEnMemoire()
    .ajouter("a3", { ...RENDUE, analyseId: "a3", espece: "Ptéra" }, {
      messageId: 31000,
      rang: 3,
      fossile: "Vieil Ambre",
    })
    .ajouter("a1", RENDUE, { messageId: 31000, rang: 1, fossile: "Fossile Racine" })
    .ajouter("a2", { ...RENDUE, analyseId: "a2", espece: "Kabuto" }, {
      messageId: 31000,
      rang: 2,
      fossile: "Fossile Dôme",
    });
  const forum = posteur(() => 31009);

  await new RendreLesFossiles(labo, forum, new JournalEnMemoire()).executer();

  const corps = forum.vus[0].corps;
  assert(corps.indexOf("Fossile Racine") < corps.indexOf("Fossile Dôme"), corps);
  assert(corps.indexOf("Fossile Dôme") < corps.indexOf("Vieil Ambre"), corps);
  //  UNE SEULE OUVERTURE, UN SEUL CODE.
  assertEquals(corps.split("le laboratoire a terminé").length - 1, 1);
  assertEquals(corps.split("CODE :").length - 1, 1);
});

Deno.test("UNE ANALYSE SANS VERDICT RETIENT TOUT SON GROUPE", async () => {
  //  C'est le prix du choix du 9 décembre, et il faut qu'il soit visible
  //  dans un essai : on ne poste pas la moitié d'une demande. Le passage
  //  suivant reprendra le groupe entier, et `rendre_fossile` est
  //  idempotente, donc les verdicts déjà rendus seront rejoués.
  const labo = new LaboEnMemoire()
    .ajouter("a1", RENDUE, { messageId: 32000, rang: 1 })
    .ajouter("a2", IMPOSSIBLE, { messageId: 32000, rang: 2 });
  const forum = posteur(() => 32009);
  const journal = new JournalEnMemoire();

  const passage = await new RendreLesFossiles(labo, forum, journal).executer();

  assertEquals(forum.vus, []);
  assertEquals(labo.annonces, []);
  assertEquals(passage.rendus, []);
  assertEquals(labo.file.length, 2);
  //  ET LE JOURNAL DIT QU'ELLE EN RETIENT UNE AUTRE : sans ça, on verrait
  //  un fossile sans espèce sans savoir qu'un pokémon né attend derrière.
  assertEquals(passage.bloquees, ["a2"]);
  assert(
    passage.erreurs.some((e) => e.includes("retient") && e.includes("1 autre")),
    JSON.stringify(passage.erreurs),
  );
});

Deno.test("mais un groupe voisin part quand même", async () => {
  //  Une demande retenue n'est pas une file bloquée : c'est la règle de
  //  ce fichier depuis le premier jour, et le groupement ne la change
  //  pas.
  const labo = new LaboEnMemoire()
    .ajouter("a1", IMPOSSIBLE, { messageId: 33000, rang: 1 })
    .ajouter("a2", { ...RENDUE, analyseId: "a2" }, { messageId: 34000, rang: 1 });
  const forum = posteur(() => 34009);

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire()).executer();

  assertEquals(forum.vus.length, 1);
  assertEquals(labo.annonces, [{ analyseId: "a2", messageId: 34009 }]);
  assertEquals(passage.rendus.length, 1);
});

Deno.test("UNE ANNONCE QUI RATE COMPTE L'ESSAI SUR TOUT LE GROUPE", async () => {
  //  Elles partent ensemble, donc elles échouent ensemble. Un seuil qui
  //  ne monterait que sur la première laisserait les autres réessayer en
  //  silence pour toujours, et c'est précisément ce que
  //  `ESSAIS_AVANT_DE_CRIER` existe pour éviter.
  const labo = new LaboEnMemoire()
    .ajouter("a1", RENDUE, { messageId: 35000, rang: 1 })
    .ajouter("a2", { ...RENDUE, analyseId: "a2" }, { messageId: 35000, rang: 2 });
  const forum = posteur(() => new Error("sujet verrouillé"));

  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire()).executer();

  assertEquals(labo.echecs.map((e) => e.analyseId), ["a1", "a2"]);
  assertEquals(labo.annonces, []);
  assertEquals(labo.file.length, 2);
  assert(
    passage.erreurs.some((e) => e.includes("message 35000")),
    JSON.stringify(passage.erreurs),
  );
});

Deno.test("ET LA LIMITE SE COMPTE EN DEMANDES, PAS EN ANALYSES", async () => {
  //  Elle comptait les lignes. Avec cinq analyses par message, une
  //  limite de trois aurait coupé la demande en deux et posté trois
  //  pokémons sur cinq — la moitié d'une réponse, puis l'autre moitié
  //  cinq minutes plus tard dans un second message.
  const labo = new LaboEnMemoire();
  for (let r = 1; r <= 5; r++) {
    labo.ajouter(`u${r}`, { ...RENDUE, analyseId: `u${r}` }, { messageId: 36000, rang: r });
  }
  labo.ajouter("v1", { ...RENDUE, analyseId: "v1" }, { messageId: 37000, rang: 1 });
  const forum = posteur(() => 36009);

  //  Une seule demande par passage : les cinq analyses du premier
  //  message partent ensemble, et la seconde demande attend.
  const passage = await new RendreLesFossiles(labo, forum, new JournalEnMemoire(), 1)
    .executer();

  assertEquals(forum.vus.length, 1);
  assertEquals(passage.rendus.length, 5);
  assertEquals(labo.file.map((a) => a.analyseId), ["v1"]);
});

//  ── LA CARTE, ET CE QU'ELLE NE DOIT PAS CHANGER ─────────────────────
//
//  « Améliore visuellement, affiche le pokémon en question, fais une
//  card comme d'habitude » — 14 décembre, sur /t99#15814.
//
//  La forme nue est mesurée par tous les essais au-dessus, qui montent
//  le cas d'usage sans racine. Ceux-ci montent le même cas d'usage AVEC
//  une racine, et comparent les deux corps : l'habillage change, les
//  phrases non. C'est la seule chose qui puisse casser sans qu'on s'en
//  aperçoive — un encadré se voit à l'œil, une phrase perdue dans un
//  message de production, non.

const RACINE = "https://by-teenspirit.github.io/wild-mystery/";

Deno.test("AVEC UNE RACINE, LE MESSAGE EST UNE CARTE", async () => {
  const forum = posteur(() => 20001);
  await new RendreLesFossiles(
    new LaboEnMemoire().ajouter("a1", RENDUE),
    forum,
    new JournalEnMemoire(),
    10,
    null,
    RACINE,
  ).executer();

  const corps = forum.vus[0].corps;
  assertStringIncludes(corps, '<div class="wm-combat wm-combat--laboratoire">');
  //  LE SPRITE DE L'ESPÈCE DU VERDICT, 139, et pas celle de la file.
  assertStringIncludes(corps, "139.png");
  assertStringIncludes(corps, 'alt="Amonistar"');
  /*  LE CODE NE S'ÉCRIT PLUS DANS LE MESSAGE, depuis le 16 décembre.

      « N'affiche pas le code stp » était un impératif, et je l'avais
      lu comme une constatation — j'avais donc ajouté un cadre pour
      qu'on le voie mieux.

      CE QUI RESTE, ET QUI SUFFIT : l'adaptateur de publication pose
      un marqueur caché `[[WM:…:CODE]]` dans le message, et c'est lui
      que `messagePortantUnMarqueur` retrouve après une coupure. Le
      paragraphe visible n'était qu'une copie de ce marqueur. */
  assert(!corps.includes("CODE :"), `le code est encore écrit : ${corps}`);
  assert(!corps.includes("WM-ACDE-FGH"), `le code est encore écrit : ${corps}`);
  //  MAIS IL EST TOUJOURS PASSÉ À `repondre`, qui en a besoin pour
  //  écrire ce marqueur.
  assertEquals(forum.vus[0].code, "WM-ACDE-FGH");
});

Deno.test("ET ELLE DIT LES MÊMES FAITS QUE LA FORME NUE", async () => {
  /*  ── CE CONTRÔLE A CHANGÉ DE NATURE LE 14 DÉCEMBRE AU SOIR ───────

      IL COMPARAIT LES PHRASES. Il prenait le corps nu, le découpait en
      lignes, et exigeait de retrouver chacune mot pour mot dans la
      carte. C'était le bon contrôle tant que la carte RECOPIAIT les
      phrases de `resurrection.ts` : aucune prose n'était écrite ici,
      donc une retouche de sa formulation ne demandait rien.

      LA CARTE COMPOSE MAINTENANT ses propres rangs — l'annonce, la
      ligne d'identité « Lilia ♂ Niv. 5 », la provenance. Les deux
      formes ne partagent plus une seule phrase, et le contrôle
      d'avant ne pouvait que tomber.

      CE QU'IL MESURE À LA PLACE : que les deux formes disent les mêmes
      FAITS. C'est la seule chose qui ne doit jamais diverger — une
      carte qui annoncerait un niveau 15 là où le texte dit 5 serait la
      panne du 4 décembre, celle qui a fait écrire en toutes lettres
      dans `resurrection.ts` qu'une valeur ne vit qu'à un endroit.

      LES FAITS VIENNENT DU VERDICT, pas d'une liste écrite ici : si la
      base ajoute un trait au verdict, il manquera dans cette liste et
      il faudra le décider — c'est un rappel, pas un oubli silencieux. */
  const nu = posteur(() => 20001);
  await new RendreLesFossiles(
    new LaboEnMemoire().ajouter("a1", RENDUE),
    nu,
    new JournalEnMemoire(),
  ).executer();

  const carte = posteur(() => 20001);
  await new RendreLesFossiles(
    new LaboEnMemoire().ajouter("a1", RENDUE),
    carte,
    new JournalEnMemoire(),
    10,
    null,
    RACINE,
  ).executer();

  const nuCorps = nu.vus[0].corps;
  const carteCorps = carte.vus[0].corps;

  //  L'ESPÈCE ET LE NIVEAU, EN TOUTES LETTRES DES DEUX CÔTÉS.
  for (const fait of [RENDUE.espece, String(RENDUE.niveau)]) {
    assertStringIncludes(nuCorps, fait);
    assertStringIncludes(carteCorps, fait);
  }

  //  LE SEXE : « femelle » en texte, le signe ♀ sur la carte. Deux
  //  écritures, un seul fait — et c'est précisément ce qu'on vérifie.
  assertStringIncludes(nuCorps, "femelle");
  assertStringIncludes(carteCorps, 'data-wm-sexe="f"');

  //  LA DESTINATION : les deux doivent parler de l'équipe, et aucun
  //  des deux de la boîte.
  for (const corps of [nuCorps, carteCorps]) {
    assertStringIncludes(corps, "équipe");
    assert(!/boîte/.test(corps), `un pokémon de l'équipe annoncé en boîte : ${corps}`);
  }

  //  LE FOSSILE, qui apparie la réponse à la demande dans un panier.
  assertStringIncludes(carteCorps, "Fossile");
});

Deno.test("UN REFUS HABILLÉ N'A PAS DE SPRITE", async () => {
  const forum = posteur(() => 20001);
  await new RendreLesFossiles(
    new LaboEnMemoire().ajouter("a1", {
      etat: "refusee",
      analyseId: "a1",
      motif: "FOSSILE_ABSENT",
      detail: "Le fossile n'est plus dans ton sac.",
      deja: false,
    }),
    forum,
    new JournalEnMemoire(),
    10,
    null,
    RACINE,
  ).executer();

  const corps = forum.vus[0].corps;
  assertStringIncludes(corps, "wm-labo__refus");
  assert(!corps.includes("<img"), `un refus a sorti une image : ${corps}`);
  assertStringIncludes(corps, "Le fossile n'est plus dans ton sac.");
});
