// ════════════════════════════════════════════════════════════════════
//  src/application/parcourir-les-zones.test.ts
//
//  Ce qu'on vérifie ici, c'est l'ORCHESTRATION — pas les règles, qui sont
//  testées dans le domaine, ni la base, qui est testée en pgTAP.
//
//  Les deux tests qui portent le fichier :
//    · « un sujet illisible n'empêche pas les autres de se clôturer » ;
//    · « après un incident, le curseur n'avance pas ».
//  Le second est contre-intuitif : ne pas avancer fait relire. Mais relire
//  est gratuit (la clôture est idempotente) tandis qu'avancer trop tôt perd
//  la demande d'un joueur pour toujours.
// ════════════════════════════════════════════════════════════════════

import { assert, assertEquals } from "@std/assert";
import {
  CatalogueEnMemoire,
  ClotureEnMemoire,
  EtatDuJeuEnMemoire,
  ForumEnMemoire,
  SignataireDeTest,
} from "../adaptateurs/en-memoire/jeu.ts";
import { RegistreEnMemoire } from "../adaptateurs/en-memoire/registre.ts";
import {
  FauneEnMemoire,
  HeuresEnMemoire,
  JournalEnMemoire,
  SuiviEnMemoire,
} from "../adaptateurs/en-memoire/releve.ts";
import type {
  DemandeDeClotureLue,
  LecteurDeDemandes,
  RefusARelire,
  TableDeButin,
  TableDesFossiles,
  ZoneSauvage,
} from "./ports.ts";
import { CombatsEnMemoire } from "../adaptateurs/en-memoire/combat.ts";
import { JouerUnTour } from "./jouer-un-tour.ts";
import { REGLES_PAR_DEFAUT } from "../domaine/fossile.ts";
import { CloturerUnSujet } from "./cloturer-un-sujet.ts";
import {
  LireLesNouveauxMessages,
  TACHE as TACHE_MESSAGES,
} from "./lire-les-nouveaux-messages.ts";
import { ParcourirLesZones, TACHE } from "./parcourir-les-zones.ts";

/** AUCUN FOSSILE : cette suite teste le parcours des zones, pas la
 *  rareté. Une table vide rend `null` à chaque fouille — c'est le cas
 *  normal du jeu, donc le décor le plus honnête ici. Le tirage des
 *  fossiles a sa suite à lui. */
const sansFossiles: TableDesFossiles = {
  fossiles: () => Promise.resolve([]),
  regles: () => Promise.resolve(REGLES_PAR_DEFAUT),
};

/** UNE FOUILLE QUI REND TOUJOURS DES POKÉDOLLARS : cette suite teste le
 *  parcours des zones, pas le butin. Les quatre autres parts à zéro, et
 *  rien à tirer dans la table d'objets — le décor le plus silencieux, et
 *  les lignes écrites restent celles que ces tests attendent. */
const butinMuet: TableDeButin = {
  taux: () =>
    Promise.resolve({ bredouille: 0, fossileEntier: 0, morceauDeFossile: 0, objet: 0 }),
  ctDe: () => Promise.resolve([]),
  butinDe: () => Promise.resolve([]),
};

const ANNA = "11111111-1111-1111-1111-111111111111";
const COMPTE_ANNA = 3;
const BALL = 1;

const FORET: ZoneSauvage = {
  forumId: 9,
  nom: "Forêt Marécageuse",
  palier: 1,
  parentId: 96,
  aUneFaune: true,
};
const PLAGE: ZoneSauvage = {
  forumId: 32,
  nom: "Plage Grain de Sel",
  palier: 1,
  parentId: 96,
  aUneFaune: true,
};

type Chantier = {
  readonly tache: ParcourirLesZones;
  readonly forum: ForumEnMemoire;
  readonly registre: RegistreEnMemoire;
  readonly suivi: SuiviEnMemoire;
  readonly journal: JournalEnMemoire;
  readonly cloture: ClotureEnMemoire;
};

function monter(
  zones: readonly ZoneSauvage[] = [FORET],
  demandes?: LecteurDeDemandes,
  curseurs: ReadonlyMap<number, number> = new Map(),
  refus: RefusARelire | null = null,
): Chantier {
  const forum = new ForumEnMemoire();
  const registre = new RegistreEnMemoire();
  const jeu = new EtatDuJeuEnMemoire();
  const cloture = new ClotureEnMemoire();
  const suivi = new SuiviEnMemoire(curseurs);
  const journal = new JournalEnMemoire();

  jeu.lier(COMPTE_ANNA, ANNA);
  jeu.poser(ANNA, { sac: new Map([[BALL, 5]]), placesEnBoite: 30, pokedollars: 1000 });

  const cloturer = new CloturerUnSujet(
    registre,
    jeu,
    cloture,
    forum,
    new CatalogueEnMemoire().objet(BALL, "Poké Ball"),
    new SignataireDeTest(),
  );

  const faune = new FauneEnMemoire(zones);
  //  UN POKÉMON À CROISER, pour qui relit un message corrigé.
  if (refus !== null) {
    faune.conditionsDe = () => Promise.resolve(["jour"]);
    faune.tableDe = () =>
      Promise.resolve([{
        especeId: 129,
        pourcentage: 100,
        rarete: "commun",
        niveauMin: 5,
        niveauMax: 7,
      }]);
  }
  const lecture = new LireLesNouveauxMessages(
    faune,
    forum,
    jeu,
    new HeuresEnMemoire(),
    registre,
    { maintenant: () => new Date("2026-10-03T12:00:00Z") },
    new SignataireDeTest(),
    sansFossiles,
    butinMuet,
    new CombatsEnMemoire(),
    new JouerUnTour(
      new CombatsEnMemoire(),
      { efficacite: () => Promise.resolve({ feu: { feu: 0.5 } }) },
      { heureLocaleDe: () => Promise.resolve(12) },
    ),
  );

  const tache = new ParcourirLesZones(
    faune,
    forum,
    demandes ?? forum,
    suivi,
    jeu,
    cloturer,
    lecture,
    journal,
    null,
    refus,
  );

  return { tache, forum, registre, suivi, journal, cloture };
}

// ── le cas qui marche ───────────────────────────────────────────────

// ── le premier passage ──────────────────────────────────────────────

Deno.test("au PREMIER passage, la relève ne lit rien et pose son curseur", async () => {
  // Sans ce cas, elle irait lire chaque sujet jamais écrit dans les
  // dix-sept zones, dépasserait la durée maximale d'une fonction Edge, et
  // clôturerait des sujets clos à la main il y a des mois.
  const c = monter();
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({
    id: 8001,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "[cloture]",
  });

  const bilan = await c.tache.executer();

  assertEquals(bilan.issues, [], "rien n'est traité au premier passage");
  assertEquals(c.suivi.curseurs.get(9), 8001, "mais le curseur est posé");

  //  ET ELLE LE DIT. « Quand je veux faire apparaître un Pokémon, il
  //  ne se passe rien », 17 novembre : le forum venait d'être pris en
  //  charge, le message de Callista était le plus récent, et c'est lui
  //  qui a posé le curseur — donc il n'a jamais été lu. Le
  //  comportement est bon ; son SILENCE ne l'était pas. Le journal
  //  notait « 0 traité · aucune erreur », ce qui se lit « rien à
  //  faire » au lieu de « j'ai sauté tout ce qui précède, exprès ».
  assertEquals(bilan.erreurs.length, 1, "elle annonce sa prise en charge");
  const dit = bilan.erreurs[0];
  assertEquals(dit.includes("PRISE EN CHARGE"), true, dit);
  assertEquals(dit.includes("pas une erreur"), true, dit);
  //  LE NUMÉRO DU MESSAGE EST DEDANS : c'est lui qui permet de
  //  comprendre, en lisant le journal, que son propre message était
  //  celui-là.
  assertEquals(dit.includes("8001"), true, dit);
});

Deno.test("une zone vide au premier passage ne pose pas de curseur", async () => {
  const c = monter();
  const bilan = await c.tache.executer();
  assertEquals(c.suivi.avances, []);
  //  ET ELLE N'ANNONCE RIEN : il n'y a rien à sauter. Une ligne par
  //  zone vide et par passage noierait la seule qui compte.
  assertEquals(bilan.erreurs, []);
});

Deno.test("au passage SUIVANT, elle traite ce qui est arrivé depuis", async () => {
  const c = monter();
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({ id: 8001, sujetId: 7000, auteurId: COMPTE_ANNA, auteurPseudo: "Anna" });
  await c.tache.executer(); // premier passage : pose le curseur à 8001

  await c.registre.inscrire(7000, ANNA, 8002, {
    type: "croise",
    especeId: 37,
  }, "WM-ACDE-FGH");
  c.forum.ajouter({
    id: 8002,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "[cloture]",
  });

  const second = await c.tache.executer();
  assertEquals(second.issues, [{ sujetId: 7000, issue: "close" }]);
});

// ── le cas qui marche ───────────────────────────────────────────────

Deno.test("une demande de clôture dans une zone sauvage est traitée", async () => {
  const c = monter([FORET], undefined, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({ id: 8001, sujetId: 7000, auteurId: COMPTE_ANNA, auteurPseudo: "Anna" });
  await c.registre.inscrire(7000, ANNA, 8001, {
    type: "objet_trouve",
    objetId: BALL,
    quantite: 1,
  }, "WM-ACDE-FGH");
  c.forum.ajouter({
    id: 8002,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "Voilà, on s'arrête là. [cloture]",
  });

  const bilan = await c.tache.executer();

  assertEquals(bilan.erreurs, []);
  assertEquals(bilan.issues, [{ sujetId: 7000, issue: "close" }]);
  //  Deux lignes de journal, une par tâche : le parcours fait les deux.
  assertEquals(c.journal.lignes, [
    { tache: TACHE_MESSAGES, traites: 0, erreurs: [] },
    { tache: TACHE, traites: 1, erreurs: [] },
  ]);
  assertEquals(c.suivi.curseurs.get(9), 8002, "le curseur avance jusqu'au dernier message");
  //  Le parcours ne poste plus : il applique, et laisse le bilan en file.
  //  C'est `PosterLesBilans` qui publie, dans le même passage de la relève
  //  mais dans une seule et même tâche — un publicateur, pas deux.
  assertEquals(c.forum.postes.length, 0, "le parcours ne publie pas lui-même");
  assert((c.cloture.bilan(7000) ?? "").length > 0, "mais le bilan est bien en file");
});

Deno.test("un sujet sans demande ne déclenche rien, mais fait avancer le curseur", async () => {
  const c = monter([FORET], undefined, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({
    id: 8001,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "Elle avance dans les hautes herbes.",
  });

  const bilan = await c.tache.executer();
  assertEquals(bilan.issues, []);
  assertEquals(bilan.erreurs, []);
  assertEquals(c.suivi.curseurs.get(9), 8001);
});

Deno.test("un message déjà lu au passage précédent n'est pas relu", async () => {
  const c = monter([FORET], undefined, new Map([[9, 8002]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({
    id: 8002,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "[cloture]",
  });

  const bilan = await c.tache.executer();
  assertEquals(bilan.issues, [], "rien de neuf depuis le dernier passage");
  assertEquals(c.suivi.avances, [], "et donc rien à avancer");
});

Deno.test("seuls les sujets des zones sauvages sont parcourus", async () => {
  // Une demande postée en ville ne doit rien déclencher : le jeu ne s'y
  // joue pas, et `data/zones.json` est la seule source de cette liste.
  const c = monter([FORET], undefined, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 12); // f12 = Pyrite, une ville
  c.forum.ajouter({
    id: 8001,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "[cloture]",
  });

  const bilan = await c.tache.executer();
  assertEquals(bilan.issues, []);
});

// ── les deux tests qui portent le fichier ───────────────────────────

Deno.test("un sujet illisible n'empêche pas les autres de se clôturer", async () => {
  const forumQuiCasse: LecteurDeDemandes = {
    demandesDeCloture(sujetId: number): Promise<readonly DemandeDeClotureLue[]> {
      if (sujetId === 7000) return Promise.reject(new Error("page illisible"));
      return Promise.resolve([{
        sujetId,
        messageId: 8102,
        auteurId: COMPTE_ANNA,
        auteurPseudo: "Anna",
      }]);
    },
  };

  const c = monter([FORET], forumQuiCasse, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.forumDuSujet.set(7001, 9);
  c.forum.ajouter({ id: 8001, sujetId: 7000, auteurId: COMPTE_ANNA, auteurPseudo: "Anna" });
  c.forum.ajouter({ id: 8102, sujetId: 7001, auteurId: COMPTE_ANNA, auteurPseudo: "Anna" });
  await c.registre.inscrire(7001, ANNA, 8102, { type: "croise", especeId: 37 }, "WM-ACDE-FGJ");

  const bilan = await c.tache.executer();

  assertEquals(bilan.issues, [{ sujetId: 7001, issue: "close" }], "le sain passe");
  assertEquals(bilan.erreurs.length, 1, "le malade est signalé");
  assert(bilan.erreurs[0].includes("7000"), bilan.erreurs[0]);
  assert(bilan.erreurs[0].includes("Forêt Marécageuse"), bilan.erreurs[0]);
});

Deno.test("après un incident, le curseur n'avance PAS", async () => {
  // Contre-intuitif mais voulu : ne pas avancer fait relire au prochain
  // passage, et relire est gratuit puisque la clôture est idempotente.
  // Avancer après un échec perdrait la demande pour toujours.
  const quiCasse: LecteurDeDemandes = {
    demandesDeCloture(): Promise<readonly DemandeDeClotureLue[]> {
      return Promise.reject(new Error("page illisible"));
    },
  };
  const c = monter([FORET], quiCasse, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({ id: 8001, sujetId: 7000, auteurId: COMPTE_ANNA, auteurPseudo: "Anna" });

  await c.tache.executer();
  assertEquals(c.suivi.avances, [], "aucun avancement demandé");
  assertEquals(c.suivi.curseurs.get(9), 8000, "le curseur est resté où il était");
});

Deno.test("relire un sujet déjà clos ne poste rien une seconde fois", async () => {
  // C'est ce qui rend la prudence du test précédent gratuite.
  const c = monter([FORET], undefined, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({ id: 8001, sujetId: 7000, auteurId: COMPTE_ANNA, auteurPseudo: "Anna" });
  await c.registre.inscrire(7000, ANNA, 8001, { type: "croise", especeId: 37 }, "WM-ACDE-FGH");
  c.forum.ajouter({
    id: 8002,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "[cloture]",
  });

  await c.tache.executer();
  const postesApresLePremier = c.forum.postes.length;

  // Second passage, curseur remis en arrière comme si l'on relisait. Pas
  // à zéro : zéro voudrait dire « premier passage », et la relève ne
  // remonte pas le temps.
  c.suivi.curseurs.set(9, 8000);
  const second = await c.tache.executer();

  assertEquals(second.issues, [{ sujetId: 7000, issue: "deja close" }]);
  assertEquals(c.forum.postes.length, postesApresLePremier, "aucun second bilan posté");
});

// ── les cas limites ─────────────────────────────────────────────────

Deno.test("une zone injoignable n'emporte pas les autres", async () => {
  const c = monter([FORET, PLAGE], undefined, new Map([[9, 8000], [32, 8000]]));
  // La Forêt casse à la lecture des sujets remués, pas à celle d'un sujet.
  const vraiSujetsRemues = c.forum.sujetsRemues.bind(c.forum);
  c.forum.sujetsRemues = (forums) => {
    if (forums.includes(9)) return Promise.reject(new Error("forum injoignable"));
    return vraiSujetsRemues(forums);
  };
  c.forum.forumDuSujet.set(7001, 32);
  c.forum.ajouter({ id: 8101, sujetId: 7001, auteurId: COMPTE_ANNA, auteurPseudo: "Anna" });
  await c.registre.inscrire(7001, ANNA, 8101, { type: "croise", especeId: 37 }, "WM-ACDE-FGJ");
  c.forum.ajouter({
    id: 8102,
    sujetId: 7001,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "[cloture]",
  });

  const bilan = await c.tache.executer();
  assertEquals(bilan.issues, [{ sujetId: 7001, issue: "close" }]);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("Forêt Marécageuse"), bilan.erreurs[0]);
});

Deno.test("une demande d'un compte non lié est signalée, pas exécutée", async () => {
  const c = monter([FORET], undefined, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({
    id: 8001,
    sujetId: 7000,
    auteurId: 99,
    auteurPseudo: "Inconnu",
    corps: "[cloture]",
  });

  const bilan = await c.tache.executer();
  assertEquals(bilan.issues, []);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("Inconnu"), bilan.erreurs[0]);
  // Ce n'est pas une panne de la zone : le curseur avance quand même.
  assertEquals(c.suivi.curseurs.get(9), 8001);
});

Deno.test("UN SUJET SANS REGISTRE SE CLÔT, sans erreur (23 décembre)", async () => {
  const c = monter([FORET], undefined, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({
    id: 8001,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "[cloture]",
  });

  const bilan = await c.tache.executer();
  assertEquals(bilan.issues.map((i) => [i.sujetId, i.issue]), [[7000, "close"]]);
  assertEquals(bilan.erreurs, []);
});

Deno.test("le journal est écrit même quand il n'y a rien eu à faire", async () => {
  // Sinon on ne saurait pas distinguer « la relève n'a rien trouvé » de
  // « la relève n'a pas tourné ».
  const c = monter();
  const bilan = await c.tache.executer();
  assertEquals(bilan.traitees, 0);
  assertEquals(c.journal.lignes, [
    { tache: TACHE_MESSAGES, traites: 0, erreurs: [] },
    { tache: TACHE, traites: 0, erreurs: [] },
  ]);
});

// ── les deux tâches, et leur ordre ──────────────────────────────────

Deno.test("une fouille du même passage est inscrite AVANT la clôture", async () => {
  //  LE TEST QUI PORTE LE BRANCHEMENT. Fouiller puis clôturer dans le
  //  même passage de relève est le cas normal en fin de RP. Si la clôture
  //  passait d'abord, elle verserait un registre auquel il manque la
  //  dernière action — et la clôture efface le registre, donc l'action
  //  serait perdue pour toujours.
  const c = monter([FORET], undefined, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({
    id: 8001,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "Elle écarte les roseaux.\n\n[[WM-ACTION:fouiller]]",
  });
  c.forum.ajouter({
    id: 8002,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: "On s'arrête là. [cloture]",
  });

  const bilan = await c.tache.executer();

  assertEquals(bilan.erreurs, []);
  assertEquals(bilan.inscrites, 1, "la fouille a été inscrite");
  assertEquals(bilan.issues, [{ sujetId: 7000, issue: "close" }]);
  //  Et la preuve que l'ordre a tenu : le bilan versé parle des
  //  Pokédollars trouvés.
  const verse = c.cloture.bilan(7000) ?? "";
  assert(/okédollar/i.test(verse), `le bilan devrait mentionner la trouvaille : ${verse}`);
});

Deno.test("une action d'un joueur sans fiche va dans le journal des messages, pas des clôtures", async () => {
  //  Les deux tâches ont leur ligne : mélanger leurs erreurs ferait croire
  //  à une panne de clôture là où quelqu'un a seulement cliqué sans fiche.
  const c = monter([FORET], undefined, new Map([[9, 8000]]));
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({
    id: 8001,
    sujetId: 7000,
    auteurId: 999,
    auteurPseudo: "Inconnu",
    corps: "[[WM-ACTION:fouiller]]",
  });

  await c.tache.executer();

  const messages = c.journal.lignes.find((l) => l.tache === TACHE_MESSAGES);
  const clotures = c.journal.lignes.find((l) => l.tache === TACHE);
  assertEquals(messages?.erreurs.length, 1);
  assert(messages?.erreurs[0].includes("n'est lié à aucun joueur"));
  assertEquals(clotures?.erreurs, []);
});

// ── un message trop court, puis corrigé (0211) ──────────────────────

/** La file des refus à relire, réduite à un message. */
function unARelire(
  messageId: number,
  sujetId: number,
): RefusARelire & { relus: number[] } {
  const relus: number[] = [];
  return {
    relus,
    aRelire: () => Promise.resolve(relus.length > 0 ? [] : [{ messageId, sujetId }]),
    relu: (id: number) => {
      relus.push(id);
      return Promise.resolve();
    },
  };
}

function unMessage(c: Chantier, mots: number): void {
  c.forum.forumDuSujet.set(7000, 9);
  c.forum.ajouter({
    id: 8001,
    sujetId: 7000,
    auteurId: COMPTE_ANNA,
    auteurPseudo: "Anna",
    corps: `${"mot ".repeat(mots)}[[WM-ACTION:chercher]]`,
  });
}

Deno.test("UN MESSAGE CORRIGÉ APRÈS UN REFUS SE RELIT, même si rien n'a bougé", async () => {
  //  « J'ai relancé comme si de rien était et il ne veut plus passer » —
  //  31 décembre. Le curseur est DÉJÀ sur ce message.
  const refus = unARelire(8001, 7000);
  const c = monter([FORET], undefined, new Map([[9, 8001]]), refus);
  unMessage(c, 150);

  await c.tache.executer();
  assertEquals(refus.relus, [8001]);
  assertEquals((await c.registre.lignesDuSujet(7000, ANNA)).length, 1);

  //  UNE SEULE FOIS : le passage d'après n'y revient pas.
  await c.tache.executer();
  assertEquals((await c.registre.lignesDuSujet(7000, ANNA)).length, 1);
});

Deno.test("   et un ancien refus pour manque de mots est repris tel quel", async () => {
  //  Plus de minimum depuis le 1er janvier 2027 : un message refusé dans
  //  les trois jours d'avant sort au passage suivant, même court.
  const refus = unARelire(8001, 7000);
  const c = monter([FORET], undefined, new Map([[9, 8001]]), refus);
  unMessage(c, 4);
  const bilan = await c.tache.executer();
  assertEquals(refus.relus, [8001]);
  assertEquals((await c.registre.lignesDuSujet(7000, ANNA)).length, 1);
  assertEquals(bilan.erreurs, []);
});

Deno.test("   et une base sans la 0211 n'arrête pas la relève", async () => {
  const c = monter([FORET], undefined, new Map([[9, 8000]]), {
    aRelire: () => Promise.reject(new Error("refus_a_relire n'existe pas")),
    relu: () => Promise.resolve(),
  });
  unMessage(c, 150);
  const bilan = await c.tache.executer();
  assertEquals((await c.registre.lignesDuSujet(7000, ANNA)).length, 1);
  assertEquals(bilan.erreurs.length, 1);
});
