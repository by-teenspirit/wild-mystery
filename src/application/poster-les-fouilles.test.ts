// ════════════════════════════════════════════════════════════════════
//  src/application/poster-les-fouilles.test.ts
//
//  **Une fouille qui ne part pas reste en file.** C'est le défaut du
//  2 octobre sur les bilans, et celui du 3 décembre sur la fouille,
//  dans l'autre sens : là, rien ne partait DU TOUT.
//
//  **La bredouille part comme les autres.** C'est la raison d'être de
//  toute la chaîne : une fouille sur cinq ne trouve rien, et le silence
//  se lit comme une panne.
//
//  **Le code dérive du message du joueur, pas de l'instant.** C'est ce
//  qui rend un reposté reconnaissable par le marqueur de l'adaptateur.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import type {
  AdressesDObjets,
  FouilleEnAttente,
  FouillesEnAttente,
  PosteurSurForum,
  Signataire,
} from "./ports.ts";
import { type AdresseDUnObjet, composerLesAdresses } from "./vignette-objet.ts";
import { JournalEnMemoire } from "../adaptateurs/en-memoire/releve.ts";
import { ESSAIS_AVANT_DE_CRIER, PosterLesFouilles, TACHE } from "./poster-les-fouilles.ts";

class FileEnMemoire implements FouillesEnAttente {
  readonly restantes: FouilleEnAttente[] = [];
  readonly postees: { messageId: number; posteMessageId: number }[] = [];
  readonly echecs: { messageId: number; erreur: string }[] = [];

  ajouter(f: Partial<FouilleEnAttente> & { messageId: number }): this {
    this.restantes.push({
      sujetId: 1020,
      mentionne: "Jake Dalziel",
      essais: 0,
      zone: "Steppes Arides",
      issue: "bredouille",
      ...f,
    });
    return this;
  }

  aPoster(combien: number): Promise<readonly FouilleEnAttente[]> {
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

/** La même empreinte qui diffuse que dans le test des rencontres : un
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
): { journal: JournalEnMemoire; poster: PosterLesFouilles } {
  const journal = new JournalEnMemoire();
  return { journal, poster: new PosterLesFouilles(file, forum, signataire, journal) };
}

Deno.test("UNE BREDOUILLE EST POSTÉE COMME LES AUTRES", async () => {
  const file = new FileEnMemoire().ajouter({ messageId: 15756 });
  const forum = posteur(() => 15800);
  const { poster, journal } = tache(file, forum);

  const r = await poster.executer();

  assertEquals(r.publiees.length, 1);
  assertEquals(r.erreurs, []);
  assertEquals(forum.vus.length, 1);
  assertEquals(forum.vus[0].sujetId, 1020);
  assertEquals(forum.vus[0].mentionne, "Jake Dalziel");
  assertStringIncludes(forum.vus[0].corps, "ne trouves rien");
  //  LA FILE SE VIDE, sinon le message repart à chaque passage.
  assertEquals(file.postees, [{ messageId: 15756, posteMessageId: 15800 }]);
  assertEquals(file.restantes.length, 0);
  assertEquals(journal.lignes.at(-1)?.tache, TACHE);
  assertEquals(journal.lignes.at(-1)?.traites, 1);
});

Deno.test("CHAQUE ISSUE PART AVEC SON TEXTE", async () => {
  const file = new FileEnMemoire()
    .ajouter({ messageId: 1, issue: "pokedollars", montant: 60 })
    .ajouter({ messageId: 2, issue: "objet", objet: "Potion" })
    .ajouter({ messageId: 3, issue: "morceau", objet: "Morceau de Fossile Plaque" });
  let n = 15900;
  const forum = posteur(() => ++n);
  const { poster } = tache(file, forum);

  const r = await poster.executer();

  assertEquals(r.publiees.length, 3);
  assertStringIncludes(forum.vus[0].corps, "60 ₽");
  assertStringIncludes(forum.vus[1].corps, "Potion");
  assertStringIncludes(forum.vus[2].corps, "Trois morceaux");
});

Deno.test("LE CODE DÉRIVE DU MESSAGE DU JOUEUR, DONC IL EST STABLE", async () => {
  const code = async (): Promise<string> => {
    const file = new FileEnMemoire().ajouter({ messageId: 15756 });
    const forum = posteur(() => 15800);
    await tache(file, forum).poster.executer();
    return forum.vus[0].code;
  };
  //  DEUX PASSAGES, LE MÊME CODE : c'est ce qui permet au marqueur de
  //  reconnaître un message déjà posté après un envoi sans réponse.
  assertEquals(await code(), await code());

  //  ET DEUX MESSAGES DIFFÉRENTS, DEUX CODES.
  const file = new FileEnMemoire()
    .ajouter({ messageId: 15756 })
    .ajouter({ messageId: 15757 });
  const forum = posteur(() => 15800);
  await tache(file, forum).poster.executer();
  assert(forum.vus[0].code !== forum.vus[1].code);
});

Deno.test("UNE FOUILLE QUI ÉCHOUE RESTE EN FILE, ET N'EMPÊCHE PAS LES AUTRES", async () => {
  const file = new FileEnMemoire()
    .ajouter({ messageId: 1, sujetId: 900 })
    .ajouter({ messageId: 2, sujetId: 901 });
  const forum = posteur((sujetId) => sujetId === 900 ? new Error("sujet verrouillé") : 15801);
  const { poster } = tache(file, forum);

  const r = await poster.executer();

  assertEquals(r.publiees.length, 1);
  assertEquals(r.publiees[0].fouilleMessageId, 2);
  assertEquals(r.erreurs.length, 1);
  assertStringIncludes(r.erreurs[0], "sujet verrouillé");
  //  CELLE QUI A ÉCHOUÉ EST ENCORE LÀ.
  assertEquals(file.restantes.map((x) => x.messageId), [1]);
  assertEquals(file.echecs.length, 1);
});

Deno.test("AU-DELÀ DE DIX ESSAIS, ON LE DIT", async () => {
  const file = new FileEnMemoire().ajouter({
    messageId: 1,
    essais: ESSAIS_AVANT_DE_CRIER - 1,
  });
  const forum = posteur(() => new Error("toujours non"));
  const { poster } = tache(file, forum);

  const r = await poster.executer();

  assertStringIncludes(r.erreurs[0], "il faut regarder");
});

Deno.test("ON NE PREND QUE CE QU'ON A DEMANDÉ", async () => {
  const file = new FileEnMemoire();
  for (let i = 1; i <= 7; i++) file.ajouter({ messageId: i });
  let n = 16000;
  const forum = posteur(() => ++n);
  const journal = new JournalEnMemoire();
  const poster = new PosterLesFouilles(file, forum, signataire, journal, 3);

  const r = await poster.executer();

  assertEquals(r.publiees.length, 3);
  assertEquals(file.restantes.length, 4);
});

//  ── LE COMPOSEUR D'ADRESSES D'IMAGES ────────────────────────────────
//
//  « Affiche les sprites de ce qu'on trouve au sol » — 11 décembre.
//
//  Deux choses à tenir, et une seule des deux est visible à l'écran.
//
//  UNE SEULE LECTURE PAR PASSAGE. Le fichier des vignettes ne change
//  jamais entre deux fouilles du même passage ; le lire une fois par
//  fouille voudrait dire dix requêtes là où une suffit, à chaque tour
//  de cinq minutes.
//
//  UNE CARTE QUI NE CHARGE PAS NE BLOQUE RIEN. C'est une illustration.
//  Une fouille qui resterait en file parce qu'un sprite manque serait
//  exactement le défaut du 3 décembre, repris par l'autre bout.

class AdressesEnMemoire implements AdressesDObjets {
  appels = 0;
  constructor(
    private readonly quoi: AdresseDUnObjet | null | Error,
    readonly motifs: readonly string[] = [],
  ) {}
  composer(): Promise<AdresseDUnObjet | null> {
    this.appels++;
    return this.quoi instanceof Error ? Promise.reject(this.quoi) : Promise.resolve(this.quoi);
  }
}

//  LE VRAI COMPOSEUR, PAS UNE FONCTION FEINTE : une feinte prouverait
//  seulement que la tâche appelle ce qu'on lui donne, et pas que ce
//  qu'elle en fait arrive dans le message.
const ADRESSE = composerLesAdresses(
  {
    base: "https://raw.githubusercontent.com/PokeAPI/sprites/abc123/sprites/items",
    slugs: ["potion"],
    parIdentifiant: new Map([[990020, "potion"]]),
  },
  null,
  null,
);

Deno.test("LE COMPOSEUR D'ADRESSES EST FAIT UNE FOIS PAR PASSAGE", async () => {
  const file = new FileEnMemoire()
    .ajouter({ messageId: 15756, issue: "objet", objet: "Potion", objetId: 990020 })
    .ajouter({ messageId: 15757, issue: "objet", objet: "Potion", objetId: 990020 })
    .ajouter({ messageId: 15758, issue: "objet", objet: "Potion", objetId: 990020 });
  const forum = posteur(() => 15800);
  const adresses = new AdressesEnMemoire(ADRESSE);
  const poster = new PosterLesFouilles(
    file,
    forum,
    signataire,
    new JournalEnMemoire(),
    10,
    adresses,
  );

  await poster.executer();

  assertEquals(forum.vus.length, 3);
  assertEquals(adresses.appels, 1, "le composeur a été refait par fouille");
  //  ET LES TROIS MESSAGES LA PORTENT, sinon « lue une fois » voudrait
  //  seulement dire « jamais servie ».
  for (const v of forum.vus) assertStringIncludes(v.corps, "/potion.png");
});

Deno.test("UN COMPOSEUR QUI ÉCHOUE LAISSE PARTIR LA FOUILLE", async () => {
  const file = new FileEnMemoire()
    .ajouter({ messageId: 15756, issue: "objet", objet: "Potion", objetId: 990020 });
  const forum = posteur(() => 15800);
  const adresses = new AdressesEnMemoire(new Error("HTTP 404"));
  const poster = new PosterLesFouilles(
    file,
    forum,
    signataire,
    new JournalEnMemoire(),
    10,
    adresses,
  );

  const r = await poster.executer();

  assertEquals(r.publiees.length, 1);
  assertEquals(file.echecs.length, 0, "la fouille est restée en file pour une image");
  assertEquals(forum.vus[0].corps.includes("<img"), false);
  assertStringIncludes(forum.vus[0].corps, "Tu trouves : Potion.");

  //  ── ET ELLE DIT POURQUOI, 17 DÉCEMBRE ───────────────────────────
  //
  //  Cet essai exigeait `erreurs.length === 0` : le silence était
  //  GARANTI. Deux fouilles sont parties sans sprite les 16 et 17
  //  décembre, et rien dans le journal ne disait laquelle des deux
  //  sources était tombée — ni même qu'il en manquait une.
  //
  //  LA FOUILLE PART TOUJOURS, c'était le bon choix et il ne change
  //  pas. Mais poster sans image est un fait, et un fait se note.
  assertEquals(r.erreurs.length, 1, `le motif manque : ${JSON.stringify(r.erreurs)}`);
  assertStringIncludes(r.erreurs[0], "aucune image");
  assertStringIncludes(r.erreurs[0], "HTTP 404");
});

Deno.test("UNE FOURNÉE SANS RIEN À MONTRER NE GRONDE PAS", async () => {
  //  Ni l'une ni l'autre n'attend d'image du composeur : la
  //  bredouille n'a rien à montrer, et la pièce des pokédollars vit
  //  dans le dépôt, à une adresse qui ne peut pas échouer.
  //
  //  Gronder pour elles noierait le journal cinq minutes sur cinq —
  //  et un journal qu'on n'ouvre plus ne sert à rien, ce qui est
  //  exactement comment `staff : LISTE_VIDE` a tenu des jours.
  const file = new FileEnMemoire()
    .ajouter({ messageId: 15757, issue: "bredouille" })
    .ajouter({ messageId: 15758, issue: "pokedollars", montant: 40 });
  const forum = posteur(() => 15801);
  const poster = new PosterLesFouilles(
    file,
    forum,
    signataire,
    new JournalEnMemoire(),
    10,
    new AdressesEnMemoire(new Error("HTTP 404")),
  );

  const r = await poster.executer();

  assertEquals(r.publiees.length, 2);
  assertEquals(r.erreurs, [], "rien à montrer, rien à signaler");
});

Deno.test("L'ŒUF TROUVÉ AU SOL PART AVEC SON DESSIN", async () => {
  //  23 décembre : le message savait montrer l'œuf, mais la tâche ne
  //  lui passait jamais son adresse. L'œuf partait sans image alors que
  //  `img/fouille/oeuf.svg` était dans le dépôt.
  const file = new FileEnMemoire().ajouter({ messageId: 15760, issue: "oeuf" });
  const forum = posteur(() => 15803);
  const adresses = Object.assign(new AdressesEnMemoire(ADRESSE), {
    oeuf: () => "https://exemple.test/img/fouille/oeuf.svg",
  });
  const poster = new PosterLesFouilles(
    file,
    forum,
    signataire,
    new JournalEnMemoire(),
    10,
    adresses,
  );

  const r = await poster.executer();

  assertEquals(r.erreurs, []);
  assertStringIncludes(forum.vus[0].corps, 'src="https://exemple.test/img/fouille/oeuf.svg"');
});

Deno.test("UN COMPOSEUR QUI REND `null` DIT SES MOTIFS", async () => {
  //  LE CAS QUI A VRAIMENT EU LIEU : `composer()` ne jette pas, il
  //  rend `null` — ses deux lectures sont tombées, et chacune avait
  //  son propre `catch(() => null)`. L'appelant ne voyait donc
  //  AUCUNE exception, et son `try` ne servait à rien.
  const file = new FileEnMemoire()
    .ajouter({ messageId: 15759, issue: "fossile", objet: "Fossile Nautile", objetId: 991001 });
  const forum = posteur(() => 15802);
  const poster = new PosterLesFouilles(
    file,
    forum,
    signataire,
    new JournalEnMemoire(),
    10,
    new AdressesEnMemoire(null, ["table des fossiles : HTTP 404"]),
  );

  const r = await poster.executer();

  assertEquals(r.publiees.length, 1);
  assertEquals(r.erreurs.length, 1);
  assertStringIncludes(r.erreurs[0], "table des fossiles : HTTP 404");
});

Deno.test("SANS COMPOSEUR, LE MESSAGE EST CELUI D'AVANT", async () => {
  //  La relève tournait sans carte jusqu'au 11 décembre, et le
  //  paramètre est en dernier justement pour que les appels d'avant
  //  continuent de dire la même chose.
  const file = new FileEnMemoire()
    .ajouter({ messageId: 15756, issue: "objet", objet: "Potion", objetId: 990020 });
  const forum = posteur(() => 15800);
  const { poster } = tache(file, forum);

  await poster.executer();

  assertEquals(forum.vus[0].corps.includes("<img"), false);
  assertStringIncludes(forum.vus[0].corps, "Tu trouves : Potion.");
});
