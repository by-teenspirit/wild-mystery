import { AvantagesEnMemoire } from "../adaptateurs/en-memoire/avantages.ts";
import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import {
  type HeuresDesJoueurs,
  jourDe,
  LireLesNouveauxMessages,
} from "./lire-les-nouveaux-messages.ts";
import type {
  ActionLue,
  Breches,
  CatalogueDesBreches,
  Combats,
  Defis,
  DemandeDEclosionLue,
  DepotEnPension,
  DepotEnPensionLu,
  Duels,
  EclosionFaite,
  EntreeDansLaBreche,
  EtatDuJeu,
  EtatDuJoueur,
  Faune,
  FouilleResolue,
  FouillesDuJeu,
  GesteDeDuel,
  Horloge,
  LecteurDActions,
  LecteurDeDemandesDEclosion,
  LecteurDeDepotsEnPension,
  LieuDeJeu,
  OeufEnAttente,
  Oeufs,
  OuvertureDeDefi,
  OuvertureDeDuel,
  OuvertureDePension,
  Pensions,
  PokemonNomme,
  PriseEnPension,
  RefusALire,
  RefusDuJeu,
  Registre,
  RepriseDePension,
  Signataire,
  TableDeButin,
  TableDesFossiles,
  TableDesTypesEnJeu,
  ZoneSauvage,
} from "./ports.ts";
import { CombatsEnMemoire, CombatsEnPanne } from "../adaptateurs/en-memoire/combat.ts";
import { JouerUnTour } from "./jouer-un-tour.ts";

/** Un extrait de la vraie table des types : les tours d'ici ne jouent
 *  que du feu et du normal. */
const TYPES_DE_TEST: TableDesTypesEnJeu = {
  efficacite: () => Promise.resolve({ feu: { feu: 0.5 }, normal: { spectre: 0 } }),
};
import { REGLES_PAR_DEFAUT } from "../domaine/fossile.ts";
import type { Evenement, LigneRegistre } from "../domaine/cloture.ts";
import type { EntreeDeTable } from "../domaine/rencontre.ts";
import { codeValide } from "../domaine/code.ts";
import { actionDe } from "../domaine/action.ts";

// ── le décor ────────────────────────────────────────────────────────

const ZONE: ZoneSauvage = {
  forumId: 42,
  nom: "Les Méandres",
  palier: 1,
  parentId: 7,
  aUneFaune: true,
};

const TABLE: readonly EntreeDeTable[] = [
  { especeId: 129, pourcentage: 70, niveauMin: 2, niveauMax: 5, rarete: "commun" },
  { especeId: 54, pourcentage: 30, niveauMin: 3, niveauMax: 6, rarete: "peu commun" },
];

class FauneFixe implements Faune {
  constructor(
    private readonly conditions: readonly string[] = ["jour", "nuit"],
    private readonly table: readonly EntreeDeTable[] = TABLE,
  ) {}
  zonesSauvages(): Promise<readonly ZoneSauvage[]> {
    return Promise.resolve([ZONE]);
  }
  conditionsDe(): Promise<readonly string[]> {
    return Promise.resolve(this.conditions);
  }
  prevolutionDe(_especeId: number): Promise<number | null> {
    return Promise.resolve(null);
  }

  stadeDe(_especeId: number): Promise<number | null> {
    return Promise.resolve(null);
  }

  tableDe(_forumId: number, _condition: string): Promise<readonly EntreeDeTable[]> {
    return Promise.resolve(this.table);
  }
}

class ActionsFixes implements LecteurDActions {
  constructor(private readonly lues: readonly ActionLue[]) {}
  actionsDuSujet(_s: number, depuis: number): Promise<readonly ActionLue[]> {
    return Promise.resolve(this.lues.filter((l) => l.messageId > depuis));
  }
}

const JOUEUR = "11111111-1111-1111-1111-111111111111";

class JeuFixe implements EtatDuJeu {
  constructor(private readonly liens: ReadonlyMap<number, string> = new Map([[3, JOUEUR]])) {}
  etatDe(): Promise<EtatDuJoueur> {
    return Promise.resolve({ sac: new Map(), placesEnBoite: 30, pokedollars: 0 });
  }
  pseudoDe(): Promise<string> {
    return Promise.resolve("Anna");
  }
  //  CE PASSAGE NE NOMME AUCUN POKÉMON : c'est le bilan de clôture qui
  //  le fait. Une table vide est la réponse juste, pas un raccourci.
  pokemonNommes(): Promise<ReadonlyMap<string, PokemonNomme>> {
    return Promise.resolve(new Map());
  }
  joueurDuCompte(compte: number): Promise<string | null> {
    return Promise.resolve(this.liens.get(compte) ?? null);
  }
  /** Les renommages demandés. Un tableau, pour qu'un essai puisse dire
   *  combien de fois on a corrigé le nom, pas seulement qu'on l'a
   *  fait. */
  readonly renommages: { joueurId: string; pseudo: string }[] = [];
  renommer(joueurId: string, pseudo: string): Promise<void> {
    this.renommages.push({ joueurId, pseudo });
    return Promise.resolve();
  }
  estClos(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

class HeuresFixes implements HeuresDesJoueurs {
  constructor(private readonly heure = 14) {}
  heureLocaleDe(): Promise<number> {
    return Promise.resolve(this.heure);
  }
}

class RegistreEspion implements Registre {
  readonly ecrites: {
    sujetId: number;
    joueurId: string;
    messageId: number;
    evenement: Evenement;
    code: string;
  }[] = [];
  lignesDuSujet(): Promise<readonly LigneRegistre[]> {
    return Promise.resolve([]);
  }
  inscrire(
    sujetId: number,
    joueurId: string,
    messageId: number,
    evenement: Evenement,
    code: string,
  ): Promise<void> {
    this.ecrites.push({ sujetId, joueurId, messageId, evenement, code });
    return Promise.resolve();
  }
  joueursDuSujet(): Promise<readonly string[]> {
    return Promise.resolve([]);
  }
  oublier(): Promise<number> {
    return Promise.resolve(0);
  }
}

const HORLOGE: Horloge = { maintenant: () => new Date("2026-10-03T12:00:00Z") };

//  Une empreinte déterministe : le vrai signataire est testé ailleurs, et
//  ce qu'on veut vérifier ici c'est QUE le code est posé, pas comment il
//  est calculé.
const SIGNATAIRE: Signataire = {
  empreinte: (message: string) =>
    Promise.resolve(
      Uint8Array.from({ length: 20 }, (_, i) =>
        (message.charCodeAt(i % message.length) + i) % 256),
    ),
};

function action(messageId: number, a: ActionLue["action"], auteurId = 3): ActionLue {
  return { sujetId: 976, messageId, auteurId, auteurPseudo: "Anna", action: a };
}

type Decor = {
  readonly avantages?: AvantagesEnMemoire;
  readonly breches?: Breches;
  readonly catalogueDesBreches?: CatalogueDesBreches;
  faune?: Faune;
  jeu?: EtatDuJeu;
  heures?: HeuresDesJoueurs;
  zone?: ZoneSauvage;
  fossiles?: TableDesFossiles;
  butin?: TableDeButin;
  combats?: Combats;
  defis?: Defis | null;
  duels?: Duels | null;
  fouilles?: FouillesEspion;
  refus?: RefusEspion;
  pensions?: PensionsEspion | null;
  depots?: LecteurDeDepotsEnPension | null;
  demandesDOeuf?: LecteurDeDemandesDEclosion | null;
  oeufs?: OeufsEspion | null;
};

/** La pension, espionnée.
 *
 *  ELLE N'EST PAS DANS LE DÉCOR PAR DÉFAUT : sans elle, les quatre
 *  verbes partent au journal et rien ne se passe — le comportement du
 *  6 décembre, où la base savait déposer depuis la 0065 et où aucune
 *  ligne du dépôt ne l'appelait. */
class PensionsEspion implements Pensions {
  readonly gestes: { quoi: string; messageId: number }[] = [];
  readonly dits: {
    quoi: string;
    messageId: number;
    pensionId: string | null | undefined;
  }[] = [];

  /*  REFUSER UN SEUL GESTE (22 décembre).
   *
   *  `refus` vaut pour TOUS les appels, et c'est ce qu'il fallait tant
   *  qu'un message ne demandait qu'une chose. Un message qui reprend
   *  ET qui dépose en demande deux : pour mesurer que l'échec de l'une
   *  n'emporte pas l'autre, il faut pouvoir n'en refuser qu'une.
   *
   *  Sans ça, mon premier essai mesurait l'espion et pas le code — il
   *  refusait les deux gestes et je lisais ça comme une dépendance
   *  entre eux.  */
  private seulement: string | null = null;

  /** Ne refuse que ce geste-là. À appeler après le constructeur. */
  refuserSeulement(geste: "ouvrir" | "confier" | "prendre" | "reprendre"): this {
    this.seulement = geste;
    return this;
  }

  /** Le code de refus qui s'applique à ce geste, ou `null`. */
  private refusDe(geste: string): string | null {
    if (this.refus === null) return null;
    if (this.seulement !== null && this.seulement !== geste) return null;
    return this.refus;
  }

  constructor(
    /** Ce que la base répondra : `null` pour un succès, sinon le code
     *  de refus. `DEJA_LU` compte parmi les cas normaux. */
    private readonly refus: string | null = null,
    /** Pour mesurer qu'un accusé qui échoue n'emporte rien. */
    private readonly direLeve: Error | null = null,
  ) {}

  ouvrir(
    d: { sujetId: number; messageId: number; joueurId: string; tarif: number },
  ): Promise<OuvertureDePension> {
    this.gestes.push({ quoi: "ouvrir", messageId: d.messageId });
    return Promise.resolve({
      geranceId: this.refusDe("ouvrir") === null ? "g-1" : null,
      ouverte: this.refusDe("ouvrir") === null,
      raison: this.refusDe("ouvrir"),
    });
  }

  confier(
    d: {
      sujetId: number;
      messageId: number;
      joueurId: string;
      position?: number;
      pokemonId?: string;
    },
  ): Promise<DepotEnPension> {
    //  LA TRACE DIT CE QUI A DÉSIGNÉ LE POKÉMON — la case ou son
    //  identifiant. Les deux chemins passent par ici, et un essai qui
    //  ne les distinguerait pas laisserait passer un dépôt multiple
    //  qui retomberait sur `position`.
    this.gestes.push({
      quoi: d.pokemonId === undefined ? `confier:${d.position}` : `confier-id:${d.pokemonId}`,
      messageId: d.messageId,
    });
    return Promise.resolve({
      pensionId: this.refusDe("confier") === null || this.refusDe("confier") === "DEJA_LU"
        ? "p-1"
        : null,
      confie: this.refusDe("confier") === null,
      raison: this.refusDe("confier"),
      accepte: true,
    });
  }

  prendre(
    d: { sujetId: number; messageId: number; joueurId: string },
  ): Promise<PriseEnPension> {
    this.gestes.push({ quoi: "prendre", messageId: d.messageId });
    return Promise.resolve({
      pensionId: this.refusDe("prendre") === null ? "p-1" : null,
      pris: this.refusDe("prendre") === null,
      raison: this.refusDe("prendre"),
    });
  }

  reprendre(
    d: { sujetId: number; messageId: number; joueurId: string },
  ): Promise<RepriseDePension> {
    this.gestes.push({ quoi: "reprendre", messageId: d.messageId });
    return Promise.resolve({
      pensionId: this.refusDe("reprendre") === null ? "p-1" : null,
      rendu: this.refusDe("reprendre") === null,
      raison: this.refusDe("reprendre"),
      tarif: null,
      solde: null,
    });
  }

  dire(d: {
    sujetId: number;
    messageId: number;
    joueurId: string;
    quoi: "confie" | "pris" | "rendu" | "ouverte";
    pensionId?: string | null;
  }): Promise<void> {
    if (this.direLeve !== null) return Promise.reject(this.direLeve);
    this.dits.push({ quoi: d.quoi, messageId: d.messageId, pensionId: d.pensionId });
    return Promise.resolve();
  }
}

/** La file qui fait parler la fouille.
 *
 *  ELLE N'EST PAS DANS LE DÉCOR PAR DÉFAUT : sans elle, la tâche
 *  inscrit au registre et ne dit rien — le comportement d'avant le
 *  3 décembre. Les tests qui mesurent ce qui est DIT la montent. */
class FouillesEspion implements FouillesDuJeu {
  readonly inscrites: FouilleResolue[] = [];
  constructor(private readonly leve: Error | null = null) {}

  inscrire(f: FouilleResolue): Promise<void> {
    if (this.leve !== null) return Promise.reject(this.leve);
    this.inscrites.push(f);
    return Promise.resolve();
  }
}

/** La file qui fait VOIR le refus (0099).
 *
 *  MÊME RÈGLE QUE LA FOUILLE : elle n'est pas dans le décor par
 *  défaut, parce que sans elle un refus part au journal et rien ne se
 *  voit — le comportement d'avant la 0099. Les tests qui mesurent ce
 *  qui est DIT la montent. */
class RefusEspion implements RefusDuJeu {
  readonly inscrits: RefusALire[] = [];

  inscrire(r: RefusALire): Promise<void> {
    this.inscrits.push(r);
    return Promise.resolve();
  }
}

/** AUCUN FOSSILE, par défaut — et c'est le décor HONNÊTE : la table
 *  rend `null` dans plus de quatre-vingt-dix pour cent des fouilles, et
 *  les suites qui parlent de Pokédollars n'ont pas à composer avec une
 *  deuxième ligne. Les tests du fossile montent leur propre table. */
const SANS_FOSSILES: TableDesFossiles = {
  fossiles: () => Promise.resolve([]),
  regles: () => Promise.resolve(REGLES_PAR_DEFAUT),
};

/** Une table d'un seul fossile. Le GENRE ne se règle plus ici : depuis
 *  le 15 octobre, c'est la table de butin qui dit s'il y a un fossile et
 *  s'il est entier — voir `butinCertain`. */
const UN_SEUL_FOSSILE: TableDesFossiles = {
  fossiles: () =>
    Promise.resolve([{
      clef: "racine",
      objet: "Fossile Racine",
      id: 991001,
      morceauId: 991101,
      especeId: 345,
      espece: "Lilia",
    }]),
  regles: () => Promise.resolve(REGLES_PAR_DEFAUT),
};

const UN_OBJET = 990040;

/** La table de butin du décor : les parts du dépôt au 15 octobre. */
const BUTIN_ORDINAIRE: TableDeButin = {
  taux: () =>
    Promise.resolve({ bredouille: 20, fossileEntier: 0.2, morceauDeFossile: 10, objet: 25 }),
  ctDe: () => Promise.resolve([]),
  butinDe: () =>
    Promise.resolve([{ objetId: UN_OBJET, pourcentage: 16 }, {
      objetId: 990001,
      pourcentage: 9,
    }]),
};

/** Une table de butin qui force UNE issue, pour voir ce que la tâche en
 *  fait sans chercher une graine chanceuse.
 *
 *  On pousse la part à 100 au lieu de « presque 1 » : le domaine accepte
 *  une somme de 100 pile — c'est une table dont une issue est certaine,
 *  ce qui est absurde en jeu mais parfaitement lisible, et aucun test
 *  n'a alors à dépendre d'un tirage. */
function butinCertain(genre: "bredouille" | "entier" | "morceau" | "objet"): TableDeButin {
  const zero = { bredouille: 0, fossileEntier: 0, morceauDeFossile: 0, objet: 0 };
  const taux = {
    bredouille: { ...zero, bredouille: 100 },
    entier: { ...zero, fossileEntier: 100 },
    morceau: { ...zero, morceauDeFossile: 100 },
    objet: { ...zero, objet: 100 },
  }[genre];
  return {
    taux: () => Promise.resolve(taux),
    ctDe: () => Promise.resolve([]),
    butinDe: () =>
      Promise.resolve(genre === "objet" ? [{ objetId: UN_OBJET, pourcentage: 100 }] : []),
  };
}

type Montage = {
  readonly tache: LireLesNouveauxMessages;
  readonly registre: RegistreEspion;
  readonly zone: ZoneSauvage;
};

function monter(lues: readonly ActionLue[], d: Decor = {}): Montage {
  const registre = new RegistreEspion();
  //  LA MÊME INSTANCE pour l'ouverture et pour les tours : un décor où
  //  les deux ne voient pas le même combat ne dirait rien de vrai.
  const combats = d.combats ?? new CombatsEnMemoire();
  const tache = new LireLesNouveauxMessages(
    d.faune ?? new FauneFixe(),
    new ActionsFixes(lues),
    d.jeu ?? new JeuFixe(),
    d.heures ?? new HeuresFixes(),
    registre,
    HORLOGE,
    SIGNATAIRE,
    d.fossiles ?? SANS_FOSSILES,
    d.butin ?? BUTIN_ORDINAIRE,
    d.combats ?? combats,
    new JouerUnTour(combats, TYPES_DE_TEST, d.heures ?? new HeuresFixes()),
    //  `undefined` LAISSE LE DÉFAUT — `null`, pas de défis servis. Le
    //  décor doit pouvoir dire les deux : « cette relève ne sert pas
    //  les défis » est un cas qu'on mesure.
    d.defis,
    //  `null` POUR LES TRAITS : le décor n'en sert pas, et sauter un
    //  paramètre positionnel n'est pas possible.
    null,
    d.fouilles,
    d.refus,
    //  `undefined` LAISSE LE DÉFAUT, comme pour les défis : « cette
    //  relève ne sert pas la pension » est un cas qu'on mesure.
    d.pensions,
    //  `undefined` LAISSE LE DÉFAUT : « cette relève ne lit pas les
    //  dépôts à plusieurs » est un cas qu'on mesure, comme pour les
    //  défis et la pension.
    d.depots,
    d.demandesDOeuf,
    d.oeufs,
    d.duels,
    d.breches,
    d.catalogueDesBreches,
    d.avantages,
  );
  return { tache, registre, zone: d.zone ?? ZONE };
}

// ── la fouille ──────────────────────────────────────────────────────

Deno.test("une fouille devient une ligne de pokédollars", async () => {
  //  Le message 15600 n'est pas bredouille au palier 1 : vérifié par le
  //  domaine, repris ici pour que le test parle d'un cas réel.
  const c = monter([action(15600, { type: "fouiller" })]);
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.traitees, 1);
  assertEquals(bilan.erreurs, []);
  assertEquals(c.registre.ecrites.length, 1);
  assertEquals(c.registre.ecrites[0].evenement.type, "pokedollars");
  assertEquals(c.registre.ecrites[0].joueurId, JOUEUR);
  assertEquals(c.registre.ecrites[0].messageId, 15600);
});

Deno.test("le même message donne toujours le même montant", async () => {
  // La garantie qui permet de trancher une contestation en recalculant.
  const montants = [];
  for (let i = 0; i < 3; i++) {
    const c = monter([action(15600, { type: "fouiller" })]);
    await c.tache.executerSur(c.zone, 976, 0);
    montants.push(c.registre.ecrites[0].evenement);
  }
  assertEquals(montants[0], montants[1]);
  assertEquals(montants[1], montants[2]);
});

Deno.test("une fouille bredouille n'écrit aucune ligne, et ce n'est pas une erreur", async () => {
  //  Une ligne à zéro ne dirait rien au joueur et encombrerait le module.
  //  On cherche un message bredouille plutôt que d'en inventer un.
  let bredouille = -1;
  for (let id = 1; id < 500 && bredouille < 0; id++) {
    const c = monter([action(id, { type: "fouiller" })]);
    await c.tache.executerSur(c.zone, 976, 0);
    if (c.registre.ecrites.length === 0) bredouille = id;
  }
  assert(bredouille > 0, "aucun message bredouille trouvé sur 500 — le tirage est suspect");

  const c = monter([action(bredouille, { type: "fouiller" })]);
  const bilan = await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(bilan.traitees, 0);
  assertEquals(bilan.erreurs, []);
});

// ── ce que la fouille DIT, et c'est le défaut du 3 décembre ─────────
//
//  « La fouille ne fonctionne pas ». Elle fonctionnait : rien n'était
//  jamais posté, et le gain n'apparaissait qu'au bilan, à la clôture du
//  sujet. Les contrôles qui suivent tiennent l'autre moitié du geste.

Deno.test("UNE BREDOUILLE PART QUAND MÊME EN FILE, SANS LIGNE DE REGISTRE", async () => {
  const fouilles = new FouillesEspion();
  const c = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("bredouille"),
    fouilles,
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  //  RIEN À VERSER À LA CLÔTURE…
  assertEquals(c.registre.ecrites.length, 0);
  assertEquals(bilan.erreurs, []);
  //  …ET POURTANT QUELQUE CHOSE À DIRE. C'est tout l'objet de la 0095.
  assertEquals(fouilles.inscrites.length, 1);
  assertEquals(fouilles.inscrites[0].issue, "bredouille");
  assertEquals(fouilles.inscrites[0].messageId, 15600);
  assertEquals(fouilles.inscrites[0].sujetId, 976);
  assertEquals(fouilles.inscrites[0].joueurId, JOUEUR);
  //  LA ZONE EST DÉSIGNÉE PAR SON FORUM : `zone.id` est l'identifiant du
  //  forum, comme pour `registre.zone_id`.
  assertEquals(fouilles.inscrites[0].zoneId, ZONE.forumId);
  assertEquals(fouilles.inscrites[0].montant, undefined);
  assertEquals(fouilles.inscrites[0].objetId, undefined);
});

Deno.test("CHAQUE ISSUE PART EN FILE AVEC CE QU'ELLE A DONNÉ", async () => {
  const dollars = new FouillesEspion();
  const a = monter([action(15600, { type: "fouiller" })], { fouilles: dollars });
  await a.tache.executerSur(a.zone, 976, 0);
  assertEquals(dollars.inscrites[0].issue, "pokedollars");
  //  LE MÊME MONTANT QUE LA LIGNE DE REGISTRE : deux chiffres différents
  //  pour une même fouille, et le joueur compte sur le mauvais.
  const ligne = a.registre.ecrites[0].evenement;
  assert(ligne.type === "pokedollars");
  assertEquals(dollars.inscrites[0].montant, ligne.montant);

  const objets = new FouillesEspion();
  const b = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("objet"),
    fouilles: objets,
  });
  await b.tache.executerSur(b.zone, 976, 0);
  assertEquals(objets.inscrites[0].issue, "objet");
  assertEquals(objets.inscrites[0].objetId, UN_OBJET);
});

Deno.test("UN MORCEAU ET UN FOSSILE ENTIER NE SE DISENT PAS PAREIL", async () => {
  //  Le message d'un morceau rappelle que trois en font un ; celui d'un
  //  fossile entier nomme l'espèce. L'issue doit donc les distinguer.
  const morceaux = new FouillesEspion();
  const a = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("morceau"),
    fossiles: UN_SEUL_FOSSILE,
    fouilles: morceaux,
  });
  await a.tache.executerSur(a.zone, 976, 0);
  assertEquals(morceaux.inscrites[0].issue, "morceau");

  const entiers = new FouillesEspion();
  const b = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("entier"),
    fossiles: UN_SEUL_FOSSILE,
    fouilles: entiers,
  });
  await b.tache.executerSur(b.zone, 976, 0);
  assertEquals(entiers.inscrites[0].issue, "fossile");
  //  ET LES DEUX NE DÉSIGNENT PAS LE MÊME OBJET.
  assert(entiers.inscrites[0].objetId !== morceaux.inscrites[0].objetId);
});

Deno.test("UNE TABLE DE FOSSILES VIDE SE DIT AU JOURNAL, ET LA FOUILLE EST BREDOUILLE", async () => {
  //  Sans cette ligne, plus personne ne trouve de fossile et rien ne le
  //  signale — c'est ainsi qu'un défaut reste trois semaines en place.
  const fouilles = new FouillesEspion();
  const c = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("entier"),
    fossiles: SANS_FOSSILES,
    fouilles,
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(c.registre.ecrites.length, 0);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("table des fossiles est vide"));
  //  LE JOUEUR, LUI, N'A RIEN TROUVÉ — et c'est vrai, donc on le dit.
  assertEquals(fouilles.inscrites[0].issue, "bredouille");
});

Deno.test("UNE MISE EN FILE QUI ÉCHOUE N'EMPORTE PAS LE GAIN", async () => {
  //  L'ordre compte : le registre d'abord, la file ensuite. Dans l'autre
  //  sens, un registre qui échoue ferait poster « tu trouves 60 ₽ » pour
  //  un gain que personne ne créditera jamais.
  const c = monter([action(15600, { type: "fouiller" })], {
    fouilles: new FouillesEspion(new Error("file injoignable")),
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.traitees, 1);
  assertEquals(c.registre.ecrites.length, 1);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("rien ne sera posté"));
});

Deno.test("UNE RECHERCHE ET UN TOUR NE PASSENT PAS PAR LA FILE DES FOUILLES", async () => {
  //  Ils ont la leur : `cartes_a_poster` (0047) et `tours_a_poster`
  //  (0057). Une rencontre qui partirait aussi en fouille se dirait deux
  //  fois dans le sujet.
  const fouilles = new FouillesEspion();
  const c = monter([action(15601, { type: "chercher" })], { fouilles });
  await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(fouilles.inscrites, []);
});

Deno.test("UNE FOUILLE NE DONNE QU'UNE LIGNE", async () => {
  //  CE TEST DISAIT L'INVERSE JUSQU'AU 15 OCTOBRE : « UNE FOUILLE PEUT
  //  DONNER DEUX LIGNES : des pokédollars ET un fossile ». Les deux
  //  tirages étaient indépendants, donc une fouille chanceuse donnait
  //  les deux. La table de butin porte maintenant les cinq parts et
  //  elles font 100 : une fouille rend UNE chose.
  const c = monter([action(15600, { type: "fouiller" })], {
    fossiles: UN_SEUL_FOSSILE,
    butin: butinCertain("entier"),
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.traitees, 1);
  assertEquals(bilan.erreurs, []);
  assertEquals(c.registre.ecrites.map((e) => e.evenement.type), ["objet_trouve"]);
  assertEquals(c.registre.ecrites[0].evenement, {
    type: "objet_trouve",
    objetId: 991001,
    quantite: 1,
  }, "un fossile entier met LE FOSSILE dans le sac");
});

Deno.test("un morceau met le MORCEAU dans le sac, pas le fossile", async () => {
  const c = monter([action(15600, { type: "fouiller" })], {
    fossiles: UN_SEUL_FOSSILE,
    butin: butinCertain("morceau"),
  });
  await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(c.registre.ecrites[0].evenement, {
    type: "objet_trouve",
    objetId: 991101,
    quantite: 1,
  });
});

Deno.test("UN OBJET DE LA TABLE DE LA ZONE ENTRE DANS LE SAC", async () => {
  //  C'est la nouveauté du 15 octobre : fouiller peut rendre un objet du
  //  catalogue, et c'est la zone qui dit lesquels.
  const c = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("objet"),
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.erreurs, []);
  assertEquals(c.registre.ecrites[0].evenement, {
    type: "objet_trouve",
    objetId: UN_OBJET,
    quantite: 1,
  });
});

Deno.test("UNE BREDOUILLE N'ÉCRIT RIEN", async () => {
  //  Une ligne à zéro ne dirait rien au joueur et encombrerait le
  //  registre et le module de bilan.
  const c = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("bredouille"),
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.erreurs, []);
  assertEquals(c.registre.ecrites.length, 0);
  assertEquals(bilan.traitees, 0);
});

Deno.test("UNE LIGNE, UN CODE", async () => {
  //  Un code par ligne, pas par message : un code partagé vérifierait
  //  une ligne avec celui d'une autre, et un joueur qui conteste l'une
  //  remettrait l'autre en cause. Il y en avait deux à vérifier avant le
  //  15 octobre ; il n'y en a plus qu'une, et elle en a un.
  const c = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("objet"),
  });
  await c.tache.executerSur(c.zone, 976, 0);

  const codes = c.registre.ecrites.map((e) => e.code);
  assertEquals(codes.length, 1);
  for (const code of codes) assert(codeValide(code), `code mal formé : ${code}`);
});

Deno.test("SANS TABLE DE FOSSILES, LA FOUILLE EST BREDOUILLE — ELLE NE SE REPLIE PAS", async () => {
  //  Le tirage a dit « fossile » et il n'y en a aucun à donner : le
  //  fichier est injoignable. On ne remplace PAS par des Pokédollars —
  //  ce serait inventer une issue que la table n'a pas tirée — et on ne
  //  lève pas : la relève continue.
  //
  //  CE TEST ATTENDAIT UN JOURNAL VIDE, JUSQU'AU 3 DÉCEMBRE, en disant
  //  que « le symptôme se voit tout seul : plus personne ne trouve de
  //  fossile ». Il ne se voyait pas. C'est exactement ce qui s'est passé
  //  avec la fouille elle-même : un défaut silencieux qu'on a découvert
  //  parce qu'une joueuse a écrit « ça ne fonctionne pas ». La cause est
  //  donc dite au journal, maintenant.
  const c = monter([action(15600, { type: "fouiller" })], {
    butin: butinCertain("entier"),
    fossiles: SANS_FOSSILES,
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("table des fossiles est vide"));
  assertEquals(c.registre.ecrites.length, 0);
});

Deno.test("UNE TABLE DE BUTIN INJOIGNABLE ARRÊTE LA ZONE, ELLE NE DEVINE PAS", async () => {
  //  L'inverse du cas précédent, et c'est voulu : sans la table on ne
  //  sait plus ce qu'une fouille rend. Verser des Pokédollars « au cas
  //  où » écrirait au registre une issue que personne n'a tirée, et le
  //  registre, ça reste. L'erreur est nommée, le curseur ne bouge pas,
  //  les messages seront relus.
  const c = monter([action(15600, { type: "fouiller" })], {
    butin: {
      taux: () => Promise.reject(new Error("HTTP 503")),
      ctDe: () => Promise.resolve([]),
      butinDe: () => Promise.reject(new Error("HTTP 503")),
    },
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(c.registre.ecrites.length, 0);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("HTTP 503"), bilan.erreurs[0]);
});

Deno.test("le palier de la zone change les bornes", async () => {
  //  Même message, deux paliers : le montant doit différer, sinon le
  //  palier ne sert à rien.
  const montant = async (palier: 1 | 2 | 3) => {
    const c = monter([action(15600, { type: "fouiller" })], {
      zone: { ...ZONE, palier },
    });
    await c.tache.executerSur(c.zone, 976, 0);
    const e = c.registre.ecrites[0]?.evenement;
    return e && e.type === "pokedollars" ? e.montant : 0;
  };
  const un = await montant(1);
  const trois = await montant(3);
  assert(trois > un, `palier 3 (${trois}) devrait rapporter plus que palier 1 (${un})`);
});

// ── la recherche ────────────────────────────────────────────────────

Deno.test("une recherche devient une ligne « croisé »", async () => {
  const c = monter([action(15601, { type: "chercher" })]);
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.erreurs, []);
  assertEquals(c.registre.ecrites.length, 1);
  const e = c.registre.ecrites[0].evenement;
  assertEquals(e.type, "croise");
  assert(e.type === "croise" && [129, 54].includes(e.especeId), "espèce hors table");
});

Deno.test("CENT MOTS POUR CROISER UN POKÉMON : en dessous, rien ne sort, et on le dit", async () => {
  //  « Cent mots minimum pour déclencher une rencontre. En dessous, tu
  //  écris quand même, tu ne croises simplement personne. » — le
  //  règlement, porté au jeu le 27 décembre.
  const combats = new CombatsEnMemoire();
  const refus = new RefusEspion();
  const court = { ...action(15601, { type: "chercher" }), mots: 99 };
  const c = monter([court], { combats, refus });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(combats.ouverts.length, 0);
  assertEquals(c.registre.ecrites.length, 0);
  assertEquals(refus.inscrits.length, 1);
  assert(refus.inscrits[0].phrase.includes("100 mots"), refus.inscrits[0].phrase);
  assert(refus.inscrits[0].phrase.includes("99"), refus.inscrits[0].phrase);
  assertEquals(bilan.erreurs.length, 1);
});

Deno.test("CENT MOTS PILE suffisent", async () => {
  const combats = new CombatsEnMemoire();
  const juste = { ...action(15601, { type: "chercher" }), mots: 100 };
  const c = monter([juste], { combats });
  await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(combats.ouverts.length, 1);
});

Deno.test("UNE RECHERCHE OUVRE UN COMBAT, pas seulement une ligne", async () => {
  //  C'est la demande du 17 novembre : « quand je fais apparaître un
  //  pokémon, il faut qu'il s'affiche en dessous de mon message […] et
  //  que ça engage un combat ». Avant, la ligne « croisé » était tout ce
  //  qui se passait — elle crédite le Pokédex à la clôture, et rien à
  //  lire, rien à jouer entre-temps.
  const combats = new CombatsEnMemoire();
  const c = monter([action(15601, { type: "chercher" })], { combats });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.erreurs, []);
  assertEquals(combats.ouverts.length, 1);
  assertEquals(combats.ouverts[0].sujetId, 976);
  assertEquals(combats.ouverts[0].messageId, 15601);
  //  LE COMBAT PORTE L'ESPÈCE ET LE NIVEAU DU MÊME TIRAGE. Si le niveau
  //  était retiré au sort plus tard, ce serait un autre Pokémon que
  //  celui qui est apparu.
  const e = c.registre.ecrites[0].evenement;
  assert(e.type === "croise");
  assertEquals(combats.ouverts[0].especeId, e.especeId);
  assert(combats.ouverts[0].niveau >= 1, "un niveau est tiré");
});

Deno.test("RELIRE LE MÊME MESSAGE N'OUVRE PAS UN SECOND COMBAT", async () => {
  //  La relève relit : le curseur n'avance pas quand une zone a eu un
  //  incident. Sans la garde par message, chaque relecture rouvrirait le
  //  combat à pleine vie.
  const combats = new CombatsEnMemoire();
  const c = monter([action(15601, { type: "chercher" })], { combats });
  await c.tache.executerSur(c.zone, 976, 0);
  await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(combats.ouverts.length, 1);
});

Deno.test("UN COMBAT DÉJÀ EN COURS SE DIT, et la rencontre reste inscrite", async () => {
  //  Le joueur a cliqué pendant qu'un combat tournait dans le même
  //  sujet. Ce n'est pas une panne — mais il faut que ça se VOIE, sinon
  //  il croira que le forum l'a ignoré.
  const combats = new CombatsEnMemoire();
  const c = monter(
    [action(15601, { type: "chercher" }), action(15602, { type: "chercher" })],
    { combats },
  );
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(combats.ouverts.length, 1);
  //  LES DEUX LIGNES SONT ÉCRITES : le Pokédex crédite les deux
  //  rencontres à la clôture, c'est le combat qui est unique, pas la
  //  rencontre.
  assertEquals(c.registre.ecrites.length, 2);
  assertEquals(bilan.erreurs.length, 1);
  assert(
    bilan.erreurs[0].includes("un combat tourne déjà"),
    bilan.erreurs[0],
  );
  //  ── ET LE JOUEUR L'APPREND ──────────────────────────────────────
  //
  //  C'est tout l'objet du 18 novembre : le refus ne partait que dans
  //  les journaux, et le joueur a recliqué trois fois en croyant le
  //  forum cassé. La carte du combat en cours est redemandée, et elle
  //  dit où il en est.
  assertEquals(combats.rappels, [976]);
});

Deno.test("ON NE RAPPELLE PAS LA CARTE QUAND LE COMBAT S'OUVRE", async () => {
  //  Le cas ordinaire. Un rappel ici reposterait la carte deux fois
  //  pour une seule rencontre.
  const combats = new CombatsEnMemoire();
  const c = monter([action(15601, { type: "chercher" })], { combats });
  await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(combats.rappels, []);
});

Deno.test("UN RAPPEL QUI ÉCHOUE N'EMPORTE PAS LA RENCONTRE", async () => {
  //  La ligne du registre est l'essentiel : ne pas réussir à DIRE le
  //  refus est un ennui, pas une raison de perdre ce que le joueur a
  //  gagné.
  const combats = new CombatsEnMemoire();
  combats.rappelerLaCarte = () => Promise.reject(new Error("base injoignable"));
  const c = monter(
    [action(15601, { type: "chercher" }), action(15602, { type: "chercher" })],
    { combats },
  );
  const bilan = await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(c.registre.ecrites.length, 2);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("un combat tourne déjà"), bilan.erreurs[0]);
  //  LE MESSAGE NE PROMET PAS CE QUI N'A PAS EU LIEU.
  assert(!bilan.erreurs[0].includes("redemandée"), bilan.erreurs[0]);
});

Deno.test("une ouverture en panne n'emporte pas les actions suivantes", async () => {
  //  Le joueur d'après n'a rien fait de mal. La ligne du registre de ce
  //  message-là est perdue avec le combat — les deux tombent ensemble,
  //  pour la même cause — mais la fouille du suivant passe.
  const c = monter(
    [action(15601, { type: "chercher" }), action(15602, { type: "fouiller" })],
    { combats: new CombatsEnPanne(), butin: butinCertain("objet") },
  );
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("base injoignable"), bilan.erreurs[0]);
  assertEquals(c.registre.ecrites.length, 1);
  assertEquals(c.registre.ecrites[0].messageId, 15602);
});

Deno.test("UN ANCIEN BLOC AVEC UN LIEU SE JOUE QUAND MÊME", async () => {
  //  CE TEST DISAIT L'INVERSE JUSQU'AU 15 OCTOBRE : un lieu d'une autre
  //  zone était refusé, parce qu'il aurait fait tirer dans la mauvaise
  //  table. Il n'y a plus de table par lieu — « enlève tous les petits
  //  lieux » — donc plus de mauvaise table, et refuser ces messages
  //  reviendrait à effacer ce que des joueurs ont demandé. Un bloc
  //  portant « passe-du-large » dans la Forêt est désormais lu comme un
  //  bloc sans lieu : il tire dans la table de SA zone.
  //
  //  On part du TEXTE du message et pas d'un objet `Action` : le type
  //  n'a plus de champ `lieu`, et c'est bien le point — c'est la lecture
  //  qui laisse tomber le lieu, pas l'écriture qui l'a oublié.
  const lue = actionDe("Elle longe la rivière.\n\n[[WM-ACTION:chercher:passe-du-large]]");
  assertEquals(lue, { type: "chercher" });
  const c = monter([action(15602, lue!)]);
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.erreurs, []);
  assertEquals(c.registre.ecrites.length, 1);
  assertEquals(c.registre.ecrites[0].evenement.type, "croise");
});

Deno.test("une zone sans faune le dit au lieu de tirer dans le vide", async () => {
  const c = monter([action(15603, { type: "chercher" })], {
    zone: { ...ZONE, aUneFaune: false },
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(c.registre.ecrites.length, 0);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("table de faune"));
});

Deno.test("une zone sans table pour la condition est signalée", async () => {
  const c = monter([action(15604, { type: "chercher" })], {
    faune: new FauneFixe(["jour"], []),
  });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(c.registre.ecrites.length, 0);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("n'a pas de table"));
});

Deno.test("l'heure du joueur décide du jour et de la nuit", async () => {
  //  La décision du 2 octobre : jour/nuit suit l'heure du JOUEUR. Deux
  //  joueurs du même sujet peuvent donc tirer dans deux tables.
  const faune = new FauneFixe(["jour", "nuit"], TABLE);
  const vues: string[] = [];
  class FauneMouchardee extends FauneFixe {
    override tableDe(_f: number, condition: string): Promise<readonly EntreeDeTable[]> {
      vues.push(condition);
      return faune.tableDe(_f, condition);
    }
  }

  for (const heure of [14, 23]) {
    const c = monter([action(15605, { type: "chercher" })], {
      faune: new FauneMouchardee(["jour", "nuit"], TABLE),
      heures: new HeuresFixes(heure),
    });
    await c.tache.executerSur(c.zone, 976, 0);
  }

  assertEquals(vues, ["jour", "nuit"]);
});

// ── ce qui ne doit pas casser la tâche ──────────────────────────────

Deno.test("un auteur sans fiche est signalé, les autres passent quand même", async () => {
  const c = monter(
    [
      action(15610, { type: "fouiller" }, 99), // compte non lié
      action(15611, { type: "fouiller" }, 3), // compte lié
    ],
    //  UNE ISSUE CERTAINE, pour que le test compte CETTE erreur-là. Avec
    //  la table ordinaire, 15611 tire un fossile — et le décor n'en
    //  sert aucun, ce qui ajoute au journal une ligne qui n'a rien à
    //  voir avec un compte non lié.
    { butin: butinCertain("objet") },
  );
  const bilan = await c.tache.executerSur(c.zone, 976, 0);

  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("n'est lié à aucun joueur"));
  //  L'important : le second a bien été traité.
  assert(c.registre.ecrites.every((e) => e.messageId !== 15610));
});

Deno.test("une écriture qui lève n'emporte pas les actions suivantes", async () => {
  class RegistreCapricieux extends RegistreEspion {
    override inscrire(
      sujetId: number,
      joueurId: string,
      messageId: number,
      evenement: Evenement,
      code: string,
    ): Promise<void> {
      if (messageId === 15620) return Promise.reject(new Error("réseau coupé"));
      return super.inscrire(sujetId, joueurId, messageId, evenement, code);
    }
  }
  const registre = new RegistreCapricieux();
  const tache = new LireLesNouveauxMessages(
    new FauneFixe(),
    new ActionsFixes([
      action(15620, { type: "fouiller" }),
      action(15600, { type: "fouiller" }),
    ]),
    new JeuFixe(),
    new HeuresFixes(),
    registre,
    HORLOGE,
    SIGNATAIRE,
    SANS_FOSSILES,
    BUTIN_ORDINAIRE,
    new CombatsEnMemoire(),
    new JouerUnTour(new CombatsEnMemoire(), TYPES_DE_TEST, new HeuresFixes()),
  );

  const bilan = await tache.executerSur(ZONE, 976, 0);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("réseau coupé"));
  assertEquals(registre.ecrites.length, 1);
  assertEquals(registre.ecrites[0].messageId, 15600);
});

Deno.test("on ne relit pas ce qui est avant le curseur", async () => {
  const c = monter([
    action(15600, { type: "fouiller" }),
    action(15601, { type: "chercher" }),
  ]);
  await c.tache.executerSur(c.zone, 976, 15600);

  assertEquals(c.registre.ecrites.length, 1);
  assertEquals(c.registre.ecrites[0].messageId, 15601);
});

// ── le code et le journal ───────────────────────────────────────────

Deno.test("chaque ligne porte un code de vérification valide", async () => {
  const c = monter([action(15600, { type: "fouiller" })]);
  await c.tache.executerSur(c.zone, 976, 0);
  assert(codeValide(c.registre.ecrites[0].code), c.registre.ecrites[0].code);
});

Deno.test("deux messages différents n'ont pas le même code", async () => {
  const c = monter([
    action(15600, { type: "fouiller" }),
    action(15601, { type: "chercher" }),
  ]);
  await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(c.registre.ecrites.length, 2);
  assert(c.registre.ecrites[0].code !== c.registre.ecrites[1].code);
});

Deno.test("un sujet sans aucune action rend un bilan vide, sans erreur", () => {
  //  Le cas le plus fréquent de la relève, et il doit être muet : la
  //  plupart des messages d'un RP ne demandent rien.
  return monter([]).tache.executerSur(ZONE, 976, 0).then((b) => {
    //  `dernierLu` RESTE LE CURSEUR D'ENTRÉE quand rien n'a été lu :
    //  un appelant qui porte son propre curseur ne doit pas le voir
    //  reculer à zéro parce que le sujet était calme.
    assertEquals(b, { traitees: 0, erreurs: [], lignes: [], dernierLu: 0 });
  });
});

// ── le jour, pour la météo ──────────────────────────────────────────

Deno.test("le jour est en temps universel, pas dans le fuseau de qui demande", () => {
  //  La météo est tirée une fois par jour et affichée partout : elle doit
  //  être la même pour tout le monde.
  assertEquals(jourDe(new Date("2026-10-03T23:30:00Z")), "2026-10-03");
  assertEquals(jourDe(new Date("2026-10-04T00:30:00Z")), "2026-10-04");
});

// ── le pseudo suit le forum ─────────────────────────────────────────

Deno.test("LE NOM DU JOUEUR SE MET À JOUR À CHAQUE ACTION", () => {
  //  « Pourquoi le Maître du Jeu tague encore le compte de test alors
  //  que j'ai changé de nom ? » — 18 novembre. Le pseudo était posé à
  //  la liaison du carnet et plus rien ne le touchait : les messages
  //  citaient le nom du jour de la liaison, pour toujours.
  //
  //  IL EST DANS LE MESSAGE QU'ON VIENT DE LIRE. Le recopier coûte un
  //  appel et évite une tâche de synchronisation entière.
  const jeu = new JeuFixe();
  const c = monter([action(15601, { type: "fouiller" })], { jeu });
  return c.tache.executerSur(c.zone, 976, 0).then(() => {
    assertEquals(jeu.renommages, [{ joueurId: JOUEUR, pseudo: "Anna" }]);
  });
});

Deno.test("UN AUTEUR SANS FICHE NE RENOMME PERSONNE", () => {
  //  Il n'est lié à aucun joueur : il n'y a pas de fiche à corriger, et
  //  appeler avec un identifiant nul serait une erreur de base.
  const jeu = new JeuFixe(new Map());
  const c = monter([action(15601, { type: "fouiller" })], { jeu });
  return c.tache.executerSur(c.zone, 976, 0).then(() => {
    assertEquals(jeu.renommages, []);
  });
});

Deno.test("UN RENOMMAGE QUI ÉCHOUE N'EMPORTE PAS LA FOUILLE", () => {
  //  Un nom périmé n'empêche pas de jouer. Perdre une rencontre parce
  //  qu'on n'a pas su corriger une étiquette serait absurde.
  const jeu = new JeuFixe();
  jeu.renommer = () => Promise.reject(new Error("base injoignable"));
  const c = monter([action(15601, { type: "fouiller" })], {
    jeu,
    butin: butinCertain("objet"),
  });
  return c.tache.executerSur(c.zone, 976, 0).then((bilan) => {
    assertEquals(bilan.erreurs, []);
    assertEquals(c.registre.ecrites.length, 1);
  });
});

// ── LE DÉFI ET SON ACCEPTATION, 23 novembre ─────────────────────────

/** Un carnet de défis qui note ce qu'on lui demande et rend ce qu'on
 *  lui a dit de rendre. */
class DefisEspion implements Defis {
  readonly lances: unknown[] = [];
  readonly acceptes: unknown[] = [];
  constructor(
    private readonly reponseLancer: { ouvert: boolean; raison: string | null } = {
      ouvert: true,
      raison: null,
    },
    private readonly reponseAccepter: { ouvert: boolean; raison: string | null } = {
      ouvert: true,
      raison: null,
    },
  ) {}
  lancer(d: unknown): Promise<OuvertureDeDefi> {
    this.lances.push(d);
    return Promise.resolve({ defiId: "d1", ...this.reponseLancer });
  }
  accepter(d: unknown): Promise<OuvertureDeDuel> {
    this.acceptes.push(d);
    return Promise.resolve({
      combatId: "c1",
      defieur: "j1",
      adverse: "j2",
      ...this.reponseAccepter,
    });
  }
  retirer(): Promise<boolean> {
    return Promise.resolve(true);
  }
}

Deno.test("UN DÉFI N'ÉCRIT RIEN AU REGISTRE", async () => {
  //  Ce n'est pas un gain, c'est un état du sujet. Une ligne de
  //  registre se verserait à la clôture — et un défi ne se verse pas.
  const defis = new DefisEspion();
  const { tache, registre, zone } = monter([action(15601, { type: "defier" })], { defis });
  const bilan = await tache.executerSur(zone, 976, 15600);
  assertEquals(registre.ecrites.length, 0);
  assertEquals(bilan.erreurs, []);
  assertEquals(defis.lances, [{ sujetId: 976, messageId: 15601, joueurId: JOUEUR }]);
});

Deno.test("ET IL NE LIT AUCUNE TABLE DE FAUNE", async () => {
  //  Comme les verbes du combat : un défi ne dépend pas de la zone. Le
  //  décor sert une zone SANS faune — ce qui est une erreur pour une
  //  recherche — et le défi doit passer quand même.
  const defis = new DefisEspion();
  const { tache } = monter([action(15601, { type: "defier" })], {
    defis,
    faune: { tables: () => Promise.resolve([]) } as unknown as Faune,
  });
  const bilan = await tache.executerSur(ZONE, 976, 15600);
  assertEquals(bilan.erreurs, []);
  assertEquals(defis.lances.length, 1);
});

Deno.test("UN REFUS SE NOTE, ET N'ARRÊTE PAS LE PASSAGE", async () => {
  //  « Un refus que personne ne lit n'existe pas » — la leçon du 18
  //  novembre, payée deux fois dans la journée. Et le message suivant
  //  doit quand même être lu.
  const defis = new DefisEspion({ ouvert: false, raison: "COMBAT_EN_COURS" });
  const { tache, registre, zone } = monter([
    action(15601, { type: "defier" }),
    action(15602, { type: "fouiller" }),
    //  LA FOUILLE TROUVE UN OBJET : le décor des fossiles est vide par
    //  défaut, donc un fossile ne s'écrirait pas et on mesurerait son
    //  absence au lieu de la continuation.
  ], { defis, butin: butinCertain("objet") });
  const bilan = await tache.executerSur(zone, 976, 15600);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("un combat est déjà en cours dans ce sujet"));
  //  La fouille d'après a bien eu lieu.
  assertEquals(registre.ecrites.length, 1);
});

Deno.test("`DEJA_LU` NE SE NOTE PAS — c'est la relève qui relit", async () => {
  //  Elle relit chaque fois qu'un incident l'empêche d'avancer le
  //  curseur, et c'est voulu. Le noter ferait un journal illisible.
  const defis = new DefisEspion({ ouvert: false, raison: "DEJA_LU" });
  const { tache, zone } = monter([action(15601, { type: "defier" })], { defis });
  const bilan = await tache.executerSur(zone, 976, 15600);
  assertEquals(bilan.erreurs, []);
});

Deno.test("UNE ACCEPTATION PASSE PAR L'AUTRE CHEMIN", async () => {
  //  Deux verbes, deux appels : lancer et accepter ne sont pas la même
  //  chose, et confondre les deux ouvrirait un duel là où quelqu'un
  //  voulait défier.
  const defis = new DefisEspion();
  const { tache, zone } = monter([action(15602, { type: "accepter" })], { defis });
  await tache.executerSur(zone, 976, 15600);
  assertEquals(defis.lances, []);
  assertEquals(defis.acceptes, [{ sujetId: 976, messageId: 15602, joueurId: JOUEUR }]);
});

Deno.test("SANS PORT, LA RELÈVE LE DIT PLUTÔT QUE DE SE TAIRE", async () => {
  //  La fonction Edge peut tourner une version en avance sur sa
  //  configuration. Mieux vaut une ligne de journal qu'un joueur qui
  //  défie dans le vide.
  const { tache, zone } = monter([action(15601, { type: "defier" })], { defis: null });
  const bilan = await tache.executerSur(zone, 976, 15600);
  assertEquals(bilan.erreurs.length, 1);
  assert(bilan.erreurs[0].includes("n'est pas servi"));
});

// ── LE REFUS SE VOIT (0099) ─────────────────────────────────────────

Deno.test("UNE ACTION REFUSÉE S'INSCRIT POUR ÊTRE DITE", async () => {
  //  « Le refus existe déjà côté application, mais il part dans une
  //  ligne d'erreur que personne ne lit. » Le cas le plus simple :
  //  une attaque sans combat ouvert.
  const refus = new RefusEspion();
  const { tache } = monter([action(15601, { type: "attaquer", capacite: 1 })], { refus });
  const bilan = await tache.executerSur(ZONE, 976, 0);

  assertEquals(bilan.erreurs.length, 1);
  assertEquals(refus.inscrits.length, 1);
  assertEquals(refus.inscrits[0].messageId, 15601);
  assertEquals(refus.inscrits[0].sujetId, 976);
  assertEquals(refus.inscrits[0].motif, "attaquer");
  //  LA PHRASE PERD SON PRÉFIXE DE JOURNAL : ce qui part dans le sujet
  //  se pose SOUS le message du joueur, qui n'a pas besoin qu'on lui
  //  redonne son propre numéro.
  assertEquals(refus.inscrits[0].phrase.startsWith("message "), false);
  assertStringIncludes(refus.inscrits[0].phrase, "tu n'as pas de combat ouvert");
});

Deno.test("   et une action QUI PASSE n'inscrit aucun refus", async () => {
  const refus = new RefusEspion();
  const { tache } = monter([action(15602, { type: "chercher" })], { refus });
  await tache.executerSur(ZONE, 976, 0);
  assertEquals(refus.inscrits.length, 0);
});

Deno.test("UN REFUS QUI N'A PAS PU S'INSCRIRE N'EMPORTE PAS LA PASSE", async () => {
  //  TROUVÉ LE 3 DÉCEMBRE, en cherchant pourquoi « la fouille n'a
  //  toujours pas fonctionné ». La table `refus` arrive avec la 0099,
  //  la fonction qui l'écrit part au déploiement, et les deux ne sont
  //  pas atomiques : entre les deux, `refus_inscrire` n'existe pas.
  //
  //  Sans garde, l'appel lève, la passe s'arrête au premier message
  //  refusé, et PLUS RIEN NE SE LIT APRÈS dans le sujet — y compris la
  //  fouille du joueur suivant. C'est ce que ce test tient : le refus
  //  redevient muet, et le reste du sujet est traité.
  class RefusCassee extends RefusEspion {
    override inscrire(): Promise<void> {
      return Promise.reject(new Error('relation "refus" does not exist'));
    }
  }
  const { tache, registre } = monter([
    action(15601, { type: "attaquer", capacite: 1 }),
    action(15602, { type: "chercher" }),
  ], { refus: new RefusCassee() });

  const bilan = await tache.executerSur(ZONE, 976, 0);

  //  LA FOUILLE DU MESSAGE SUIVANT EST BIEN PASSÉE. Sans le garde,
  //  `executerSur` lève sur le premier message et ce message-ci n'est
  //  même pas lu — c'est ce que le test attrape.
  assertEquals(registre.ecrites.length >= 1, true, JSON.stringify(registre.ecrites));
  assertEquals(registre.ecrites.some((e) => e.messageId === 15602), true);
  //  ET L'ÉCHEC EST DIT, au journal, plutôt que caché.
  assertStringIncludes(bilan.erreurs.join(" | "), "il restera muet");
});

Deno.test("   sans la file, le refus repart au journal et rien de plus", async () => {
  //  LE COMPORTEMENT D'AVANT, et il doit rester atteignable : la
  //  dizaine de tests qui montent cette classe sans la file ne
  //  doivent pas se mettre à écrire dans une table qu'ils n'ont pas.
  const { tache } = monter([action(15603, { type: "attaquer", capacite: 1 })]);
  const bilan = await tache.executerSur(ZONE, 976, 0);
  assertStringIncludes(bilan.erreurs[0], "tu n'as pas de combat ouvert");
});

// ── la pension ──────────────────────────────────────────────────────
//
//  « Le Maître du Jeu doit passer dans la Pension d'Aulne juste après
//  le message d'un joueur simplement pour l'informer que sa demande a
//  bien été prise en compte. Mais la pension l'accepte toute seule. »
//  — 7 décembre 2026.

Deno.test("confier passe par la base et demande l'accusé", async () => {
  const pensions = new PensionsEspion();
  const { tache, zone } = monter([action(15950, { type: "confier", position: 1 })], {
    pensions,
  });

  const bilan = await tache.executerSur(zone, 976, 15900);

  assertEquals(pensions.gestes, [{ quoi: "confier:1", messageId: 15950 }]);
  //  LE GESTE ANNONCÉ EST L'ÉTAT ATTEINT, pas le verbe demandé : le
  //  joueur lit « ton dépôt est enregistré », pas « confier ».
  assertEquals(pensions.dits, [
    { quoi: "confie", messageId: 15950, pensionId: "p-1" },
  ]);
  assertEquals(bilan.erreurs, []);
  //  AUCUNE LIGNE DE REGISTRE : un séjour n'est pas un gain. Les
  //  niveaux sont écrits sur le Pokémon par `rendre_pension`, pas
  //  versés à la clôture du sujet.
  assertEquals(bilan.lignes, []);
});

Deno.test("les quatre verbes de la pension passent, chacun par sa méthode", async () => {
  const pensions = new PensionsEspion();
  const { tache, zone } = monter([
    action(15960, { type: "gerer", tarif: 300 }),
    action(15961, { type: "confier", position: 2 }),
    action(15962, { type: "prendre" }),
    action(15963, { type: "reprendre" }),
  ], { pensions });

  await tache.executerSur(zone, 976, 15900);

  assertEquals(pensions.gestes.map((g) => g.quoi), [
    "ouvrir",
    "confier:2",
    "prendre",
    "reprendre",
  ]);
  assertEquals(pensions.dits.map((d) => d.quoi), ["ouverte", "confie", "pris", "rendu"]);
});

Deno.test("UN « DÉJÀ LU » N'EST PAS UN REFUS, ET L'ACCUSÉ EST QUAND MÊME DEMANDÉ", async () => {
  //  LE POINT DÉLICAT DE TOUTE LA CHAÎNE. La relève relit un sujet
  //  chaque fois qu'un incident l'empêche d'avancer son curseur, et la
  //  base répond alors `DEJA_LU` : le dépôt est déjà là. Si on ne
  //  demandait l'accusé que sur un succès, celui qui n'était pas parti
  //  au passage d'avant serait perdu pour toujours.
  const pensions = new PensionsEspion("DEJA_LU");
  const { tache, zone } = monter([action(15970, { type: "confier", position: 1 })], {
    pensions,
  });

  const bilan = await tache.executerSur(zone, 976, 15900);

  assertEquals(bilan.erreurs, [], "relire n'est pas une erreur");
  assertEquals(pensions.dits.length, 1, "l'accusé est redemandé");
  assertEquals(pensions.dits[0].pensionId, "p-1");
});

Deno.test("un refus de la pension se dit en français, pas en code", async () => {
  //  `PENSION_PLEINE` posté dans un sujet ne se lit pas. Et la phrase
  //  dit CE QU'IL FAUT FAIRE : « reprends-en un d'abord ».
  const refus = new RefusEspion();
  const pensions = new PensionsEspion("PENSION_PLEINE");
  const { tache, zone } = monter([action(15980, { type: "confier", position: 1 })], {
    pensions,
    refus,
  });

  const bilan = await tache.executerSur(zone, 976, 15900);

  assertEquals(pensions.dits, [], "rien à accuser : rien n'a été fait");
  assertEquals(bilan.erreurs.length, 1);
  assertStringIncludes(bilan.erreurs[0], "reprends-en un d'abord");
  //  ET LE JOUEUR LE VOIT : le refus part en file (0099), pas
  //  seulement au journal.
  assertEquals(refus.inscrits.length, 1);
  assertEquals(refus.inscrits[0].motif, "confier");
  assertStringIncludes(refus.inscrits[0].phrase, "reprends-en un d'abord");
});

Deno.test("un code de refus inconnu n'est pas avalé", async () => {
  //  Un refus muet est exactement le défaut qu'on a passé la journée du
  //  3 décembre à réparer. Mieux vaut un code brut qu'un silence.
  const pensions = new PensionsEspion("QUELQUE_CHOSE_DE_NOUVEAU");
  const { tache, zone } = monter([action(15990, { type: "reprendre" })], { pensions });

  const bilan = await tache.executerSur(zone, 976, 15900);

  assertStringIncludes(bilan.erreurs[0], "QUELQUE_CHOSE_DE_NOUVEAU");
});

Deno.test("sans port de pension, le verbe est noté et rien ne se passe", async () => {
  //  La fonction Edge peut tourner une version en avance sur sa
  //  configuration. Mieux vaut une ligne de journal qu'un joueur qui
  //  dépose dans le vide — et surtout : pas d'exception qui arrêterait
  //  la lecture des messages suivants du sujet.
  const { tache, zone } = monter([
    action(15995, { type: "confier", position: 1 }),
    action(15996, { type: "fouiller" }),
  ], { pensions: null, butin: butinCertain("bredouille") });

  const bilan = await tache.executerSur(zone, 976, 15900);

  assertStringIncludes(bilan.erreurs[0], "n'est pas servi");
  //  ET LE MESSAGE SUIVANT A BIEN ÉTÉ LU : c'est la leçon du
  //  3 décembre, quand un refus qui levait arrêtait tout le sujet.
  assertEquals(bilan.erreurs.length, 1);
});

Deno.test("UN ACCUSÉ QUI NE SE DEMANDE PAS N'EMPORTE PAS LE DÉPÔT", async () => {
  //  La leçon du 3 décembre dans sa forme générale : un ornement qui
  //  échoue coûte l'ornement, jamais la partie. Le dépôt est fait, et
  //  le joueur le voit dans son carnet.
  const pensions = new PensionsEspion(null, new Error("file en panne"));
  const { tache, zone } = monter([action(15997, { type: "confier", position: 1 })], {
    pensions,
  });

  const bilan = await tache.executerSur(zone, 976, 15900);

  assertEquals(pensions.gestes.length, 1, "le dépôt a bien été fait");
  assertEquals(bilan.erreurs.length, 1);
  assertStringIncludes(bilan.erreurs[0], "la pension a bien fait son travail");
});

// ════════════════════════════════════════════════════════════════════
//  LE DÉPÔT À PLUSIEURS — 17 décembre
//
//  « Comme les fossiles, on peut en déposer plusieurs. Max 2. »
// ════════════════════════════════════════════════════════════════════

const PK_A = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
const PK_B = "8c71f0d2-6e3a-4b91-9d47-2f8a0c6b1e35";

/** Un lecteur de dépôts qui rend ce qu'on lui a donné. */
class DepotsFixes implements LecteurDeDepotsEnPension {
  constructor(private readonly lus: readonly DepotEnPensionLu[]) {}
  depotsDuSujet(): Promise<readonly DepotEnPensionLu[]> {
    return Promise.resolve(this.lus);
  }
}

function depotLu(messageId: number, marqueur: string): DepotEnPensionLu {
  //  LE COMPTE 3 EST CELUI QUE `JeuFixe` LIE À UN JOUEUR, comme pour
  //  `action()` : un dépôt posté par un compte sans fiche est un cas à
  //  part, et il a son propre essai.
  return { messageId, auteurId: 3, auteurPseudo: "Anna", marqueur };
}

Deno.test("UN MESSAGE, DEUX DÉPÔTS, DEUX APPELS ET DEUX ACCUSÉS", async () => {
  const pensions = new PensionsEspion();
  const { tache, zone } = monter([], {
    pensions,
    depots: new DepotsFixes([depotLu(16010, `[[WM-PENSION:${PK_A}|${PK_B}]]`)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(bilan.erreurs, []);
  //  PAR IDENTIFIANT, ET PAS PAR CASE. Un Pokémon rangé en boîte n'a
  //  pas de case d'équipe : retomber sur `position` déposerait celui
  //  de la case 1 à sa place, sans rien dire.
  assertEquals(pensions.gestes.map((g) => g.quoi), [
    `confier-id:${PK_A}`,
    `confier-id:${PK_B}`,
  ]);
  //  DEUX ACCUSÉS : la file de la base en met un par dépôt, donc le
  //  Maître du Jeu poste deux messages. C'est assumé — les regrouper
  //  serait un chantier SQL pour peu de gain, et deux cards lisibles
  //  valent mieux qu'une card double.
  assertEquals(pensions.dits.length, 2);
});

Deno.test("UN DÉPÔT REFUSÉ N'EMPORTE PAS L'AUTRE, ET SON RANG LE DÉSIGNE", async () => {
  //  Le plafond ne se compte PAS ici : entre deux appels, le nombre de
  //  séjours change, et `confier_un_pokemon` le relit à chaque fois.
  //  Ce qu'on mesure, c'est que le refus du premier laisse passer le
  //  second — un Pokémon au combat n'a aucune raison d'emporter
  //  l'autre.
  const pensions = new PensionsEspion("PENSION_PLEINE");
  const { tache, zone } = monter([], {
    pensions,
    depots: new DepotsFixes([depotLu(16020, `[[WM-PENSION:${PK_A}|${PK_B}]]`)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(pensions.gestes.length, 2, "les deux ont été tentés");
  assertEquals(pensions.dits, [], "rien à accuser : rien n'a été fait");
  assertEquals(bilan.erreurs.length, 2);
  //  LE RANG DÉSIGNE LA LIGNE DU MESSAGE DU JOUEUR. Sans lui, deux
  //  refus se liraient comme deux fois la même phrase.
  assertStringIncludes(bilan.erreurs[0], "dépôt 1");
  assertStringIncludes(bilan.erreurs[1], "dépôt 2");
  assertStringIncludes(bilan.erreurs[0], "reprends-en un d'abord");
});

Deno.test("RELIRE LE MESSAGE NE DÉPOSE PAS DEUX FOIS", async () => {
  //  La relève relit : un passage coupé au milieu laisse un message
  //  déjà traité dans la fenêtre du suivant. `DEJA_LU` est le cas
  //  NORMAL, donc pas une ligne d'erreur — mais l'accusé est redemandé,
  //  parce qu'on ne sait pas s'il est parti la fois d'avant.
  const pensions = new PensionsEspion("DEJA_LU");
  const { tache, zone } = monter([], {
    pensions,
    depots: new DepotsFixes([depotLu(16030, `[[WM-PENSION:${PK_A}]]`)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(bilan.erreurs, [], "relire n'est pas une erreur");
  assertEquals(pensions.dits.length, 1, "l'accusé est redemandé");
});

Deno.test("UNE DEMANDE ÉCARTÉE EST NOMMÉE, ET L'AUTRE PASSE QUAND MÊME", async () => {
  //  L'éditeur de Forumactif a déjà coupé des blocs. Un identifiant
  //  abîmé doit être dit — pas envoyé à la base pour en revenir en
  //  « invalid input syntax for type uuid », qui ne dit rien au joueur.
  const pensions = new PensionsEspion();
  const { tache, zone } = monter([], {
    pensions,
    depots: new DepotsFixes([depotLu(16040, `[[WM-PENSION:abime|${PK_B}]]`)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(pensions.gestes.map((g) => g.quoi), [`confier-id:${PK_B}`]);
  assertEquals(bilan.erreurs.length, 1);
  assertStringIncludes(bilan.erreurs[0], "n'est pas un identifiant");
});

Deno.test("SANS LECTEUR, LE MARQUEUR N'EST PAS LU — ET RIEN N'EST FAIT À MOITIÉ", async () => {
  //  C'est l'état d'avant le 17 décembre, et il doit rester propre :
  //  une relève qui ne sert pas les dépôts à plusieurs n'en fait aucun,
  //  plutôt que d'en faire un sur deux.
  const pensions = new PensionsEspion();
  const { tache, zone } = monter([], { pensions });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(pensions.gestes, []);
  assertEquals(bilan.erreurs, []);
});

Deno.test("UN DÉPÔT SANS JOUEUR LIÉ EST DIT, PAS TENTÉ", async () => {
  //  Cas normal : quelqu'un sans fiche validée a cliqué. Ce n'est pas
  //  une panne du sujet, et ça ne doit pas partir à la base.
  const pensions = new PensionsEspion();
  const { tache, zone } = monter([], {
    pensions,
    //  UNE TABLE VIDE : aucun compte du forum n'est lié à un joueur.
    jeu: new JeuFixe(new Map()),
    depots: new DepotsFixes([depotLu(16050, `[[WM-PENSION:${PK_A}]]`)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(pensions.gestes, []);
  assertEquals(bilan.erreurs.length, 1);
  assertStringIncludes(bilan.erreurs[0], "n'est lié à aucun joueur");
});

// ════════════════════════════════════════════════════════════════════
//  REPRENDRE ET DÉPOSER DANS LE MÊME MESSAGE — 22 décembre 2026
//
//  « est-ce que tu peux faire en sorte qu'en un seul message je puisse
//  reprendre un pokémon et en déposer un autre si je veux ? »
//
//  LE COMMENTAIRE DE `executerSur` L'AFFIRMAIT DÉJÀ : « un message qui
//  porterait les deux subirait les deux — ce qui est ce qu'il
//  demande ». Une affirmation dans un commentaire n'est pas une mesure.
//  Ces essais la font.
// ════════════════════════════════════════════════════════════════════

Deno.test("UN MESSAGE QUI REPREND ET QUI DÉPOSE FAIT LES DEUX", async () => {
  const pensions = new PensionsEspion();
  const { tache, zone } = monter([action(16020, { type: "reprendre" })], {
    pensions,
    depots: new DepotsFixes([depotLu(16020, `[[WM-PENSION:${PK_A}]]`)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(bilan.erreurs, []);
  /*  L'ORDRE COMPTE, ET IL EST BON. La reprise libère la place, le
      dépôt la prend. Dans l'autre sens, un joueur qui a déjà deux
      Pokémon en pension recevrait `PENSION_PLEINE` — « reprends-en un
      d'abord » — pour un message qui fait précisément ça.

      Ce n'est pas un hasard : les actions sont lues avant les dépôts
      dans `executerSur`. Mais rien ne le disait, donc rien ne
      l'empêchait de s'inverser au prochain remaniement.  */
  assertEquals(pensions.gestes.map((g) => g.quoi), [
    "reprendre",
    `confier-id:${PK_A}`,
  ]);
});

Deno.test("LE CURSEUR N'AVANCE QU'UNE FOIS POUR CE MESSAGE", async () => {
  //  Le même message est lu par les deux boucles. S'il comptait deux
  //  fois, `dernierLu` serait juste — mais `traitees` mentirait, et
  //  c'est ce chiffre qui dit au staff ce qui s'est passé.
  const { tache, zone } = monter([action(16020, { type: "reprendre" })], {
    pensions: new PensionsEspion(),
    depots: new DepotsFixes([depotLu(16020, `[[WM-PENSION:${PK_A}]]`)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(bilan.dernierLu, 16020);
  assertEquals(bilan.erreurs, []);
});

Deno.test("UNE REPRISE REFUSÉE N'EMPORTE PAS LE DÉPÔT", async () => {
  /*  Les deux gestes du message sont INDÉPENDANTS. Si la reprise
      échoue — rien en pension sur ce sujet —, le dépôt doit quand même
      partir : le joueur a demandé deux choses, pas une transaction.

      C'est la même règle que « une action perdue n'emporte pas les
      suivantes », appliquée à l'intérieur d'un message.  */
  const pensions = new PensionsEspion("RIEN_EN_PENSION_ICI").refuserSeulement(
    "reprendre",
  );
  const { tache, zone } = monter([action(16020, { type: "reprendre" })], {
    pensions,
    depots: new DepotsFixes([depotLu(16020, `[[WM-PENSION:${PK_A}]]`)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 16000);

  assertEquals(pensions.gestes.map((g) => g.quoi), [
    "reprendre",
    `confier-id:${PK_A}`,
  ]);
  //  LE REFUS EST DIT, ET IL NE PARLE QUE DE LA REPRISE. Une seule
  //  ligne : le dépôt, lui, est passé.
  assertEquals(bilan.erreurs, [
    "message 16020 : tu n'as rien en pension sur ce sujet",
  ]);
});

// ── les œufs ────────────────────────────────────────────────────────

class DemandesDOeufFixes implements LecteurDeDemandesDEclosion {
  constructor(private readonly lues: readonly DemandeDEclosionLue[]) {}
  demandesDEclosionDuSujet(): Promise<readonly DemandeDEclosionLue[]> {
    return Promise.resolve(this.lues);
  }
}

function demandeDOeuf(messageId: number, oeufId: string): DemandeDEclosionLue {
  return {
    messageId,
    auteurId: 3,
    auteurPseudo: "Anna",
    marqueur: `[[WM-OEUF:${oeufId}]]`,
  };
}

/** Ce que la base a reçu, et ce qu'elle a répondu. */
class OeufsEspion implements Oeufs {
  readonly eclosions: { oeufId: string; especeId: number; messageId: number }[] = [];

  constructor(
    private readonly aMoi: readonly OeufEnAttente[] = [],
    private readonly reponse: EclosionFaite = {
      quoi: "eclos",
      ou: "equipe",
      place: 2,
      pokemonId: "aa000000-0000-0000-0000-000000000001",
    },
  ) {}

  oeufDuJoueur(oeufId: string): Promise<OeufEnAttente | null> {
    //  Le décor fait ce que la requête fait : il ne rend que ce qui est
    //  à lui, et `aMoi` dit ce qui l'est.
    return Promise.resolve(this.aMoi.find((o) => o.id === oeufId) ?? null);
  }

  faireEclore(d: {
    readonly oeufId: string;
    readonly especeId: number;
    readonly messageId: number;
  }): Promise<EclosionFaite> {
    this.eclosions.push({
      oeufId: d.oeufId,
      especeId: d.especeId,
      messageId: d.messageId,
    });
    return Promise.resolve(this.reponse);
  }
}

/*  UNE FAUNE QUI A DES LIGNÉES, contrairement à `FauneFixe` : l'œuf doit
    remonter au stade 1, donc le décor doit porter de quoi remonter. */
class FauneAvecLignees extends FauneFixe {
  override conditionsDe(): Promise<readonly string[]> {
    return Promise.resolve(["jour"]);
  }
  override tableDe(): Promise<readonly EntreeDeTable[]> {
    return Promise.resolve([
      { especeId: 3, niveauMin: 50, niveauMax: 55, rarete: "commun", pourcentage: 100 },
    ]);
  }
  override prevolutionDe(especeId: number): Promise<number | null> {
    const parents: Record<number, number> = { 3: 2, 2: 1 };
    return Promise.resolve(parents[especeId] ?? null);
  }
  override stadeDe(especeId: number): Promise<number | null> {
    const stades: Record<number, number> = { 1: 1, 2: 2, 3: 3 };
    return Promise.resolve(stades[especeId] ?? null);
  }
}

const OEUF = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
const SAUVAGE: OeufEnAttente = {
  id: OEUF,
  zoneId: 304,
  origine: "sauvage",
  mereEspeceId: null,
};

Deno.test("UN ŒUF SAUVAGE ÉCLÔT AU STADE 1 DE SA ZONE", async () => {
  /*  « le pokémon qui sort est Nv. 1 et correspond à un pokémon de la
      zone dans laquelle il a été trouvé. Si ce pokémon est trouvé dans
      les zones sauvages de palier 2 ou 3, on fera éclore son stade 1
      d'évolution et pas sa dernière évolution. »

      La table du décor ne porte QUE l'espèce 3, de stade 3. Ce qui doit
      sortir est 1.  */
  const oeufs = new OeufsEspion([SAUVAGE]);
  const { tache, zone } = monter([], {
    faune: new FauneAvecLignees(),
    demandesDOeuf: new DemandesDOeufFixes([demandeDOeuf(17010, OEUF)]),
    oeufs,
  });

  const bilan = await tache.executerSur(zone, 1028, 17000);

  assertEquals(bilan.erreurs, []);
  assertEquals(oeufs.eclosions, [{ oeufId: OEUF, especeId: 1, messageId: 17010 }]);
  //  LE CURSEUR AVANCE, comme pour les deux autres boucles.
  assertEquals(bilan.dernierLu, 17010);
});

Deno.test("UN ŒUF QUI N'EST PAS LE SIEN N'ÉCLÔT PAS", async () => {
  /*  Un identifiant recopié depuis le message de quelqu'un d'autre
      ferait éclore l'œuf du voisin. La base le refuserait par RLS, mais
      une défense qui n'existe qu'au dernier étage finit par être la
      seule.  */
  const oeufs = new OeufsEspion([]);
  const { tache, zone } = monter([], {
    faune: new FauneAvecLignees(),
    demandesDOeuf: new DemandesDOeufFixes([demandeDOeuf(17010, OEUF)]),
    oeufs,
  });

  const bilan = await tache.executerSur(zone, 1028, 17000);

  assertEquals(oeufs.eclosions, []);
  assertEquals(bilan.erreurs.length, 1);
  assertStringIncludes(bilan.erreurs[0], "pas dans les tiens");
});

Deno.test("UN REFUS DE LA BASE EST DIT, PAS AVALÉ", async () => {
  //  « Les joueurs n'ont le droit de faire éclore qu'un oeuf par
  //  semaine » : le refus le plus courant n'est pas une panne, c'est la
  //  règle. Il part au journal avec les jours restants.
  const oeufs = new OeufsEspion([SAUVAGE], {
    quoi: "refus",
    code: "DEJA_UN_CETTE_SEMAINE",
    joursRestants: 4,
  });
  const { tache, zone } = monter([], {
    faune: new FauneAvecLignees(),
    demandesDOeuf: new DemandesDOeufFixes([demandeDOeuf(17010, OEUF)]),
    oeufs,
  });

  const bilan = await tache.executerSur(zone, 1028, 17000);

  assertEquals(bilan.erreurs.length, 1);
  assertStringIncludes(bilan.erreurs[0], "DEJA_UN_CETTE_SEMAINE");
  assertStringIncludes(bilan.erreurs[0], "4 jour(s)");
});

Deno.test("SANS LE PORT DES ŒUFS, LA DEMANDE EST SIGNALÉE", async () => {
  //  Le comportement d'avant : rien ne se passe, et on le dit. Pas une
  //  éclosion à moitié faite.
  const { tache, zone } = monter([], {
    faune: new FauneAvecLignees(),
    demandesDOeuf: new DemandesDOeufFixes([demandeDOeuf(17010, OEUF)]),
  });

  const bilan = await tache.executerSur(zone, 1028, 17000);

  assertEquals(bilan.erreurs.length, 1);
  assertStringIncludes(bilan.erreurs[0], "pas servis par cette relève");
});

Deno.test("UN ŒUF DE MYSTÈRE SANS ZONE EST SIGNALÉ, PAS DEVINÉ", async () => {
  /*  « soit un oeuf mystère (oeuf donné par le staff à la suite d'un
      évent), il peut faire apparaître n'importe quel pokémon de
      stade 1 » : « n'importe lequel » est une règle qui reste à écrire,
      et on ne la devine pas.  */
  const oeufs = new OeufsEspion([{
    id: OEUF,
    zoneId: null,
    origine: "mystere",
    mereEspeceId: null,
  }]);
  const { tache, zone } = monter([], {
    faune: new FauneAvecLignees(),
    demandesDOeuf: new DemandesDOeufFixes([demandeDOeuf(17010, OEUF)]),
    oeufs,
  });

  const bilan = await tache.executerSur(zone, 1028, 17000);

  assertEquals(oeufs.eclosions, []);
  assertStringIncludes(bilan.erreurs[0], "origine mystere");
});

Deno.test("UN ŒUF D'ÉLEVAGE SORT LE STADE 1 DE SA MÈRE", async () => {
  //  « Si c'est un oeuf d'élevage, il sera identique à sa mère. » La
  //  mère est de stade 3 ici ; ce qui sort est son départ de lignée.
  const oeufs = new OeufsEspion([{
    id: OEUF,
    zoneId: null,
    origine: "elevage",
    mereEspeceId: 3,
  }]);
  const { tache, zone } = monter([], {
    faune: new FauneAvecLignees(),
    demandesDOeuf: new DemandesDOeufFixes([demandeDOeuf(17010, OEUF)]),
    oeufs,
  });

  const bilan = await tache.executerSur(zone, 1028, 17000);

  assertEquals(bilan.erreurs, []);
  assertEquals(oeufs.eclosions[0].especeId, 1);
});

// ── CE QUE DIT L'ANNEXE DU COMBAT, 26 décembre ──────────────────────

class DuelsEspion implements Duels {
  readonly vus: string[] = [];
  constructor(private readonly rend: Partial<GesteDeDuel> = {}) {}
  #geste(quoi: "refuse" | "propose"): Promise<GesteDeDuel> {
    this.vus.push(quoi);
    return Promise.resolve({ fait: true, quoi, raison: null, autre: "j2", ...this.rend });
  }
  refuser(): Promise<GesteDeDuel> {
    return this.#geste("refuse");
  }
  arreter(): Promise<GesteDeDuel> {
    return this.#geste("propose");
  }
  double(): Promise<null> {
    return Promise.resolve(null);
  }
  jouerLeDouble(): Promise<{ tourId: null; joue: boolean; raison: null }> {
    return Promise.resolve({ tourId: null, joue: true, raison: null });
  }
}

const lieu = (genre: LieuDeJeu["genre"]): LieuDeJeu => ({ forumId: 14, nom: "Ici", genre });

Deno.test("UN DÉFI QUI VISE QUELQU'UN LE PRÉVIENT, avec le format", async () => {
  const refus = new RefusEspion();
  const defis = new DefisEspion({ ouvert: true, raison: null, contre: "j2" } as never);
  const { tache } = monter([action(15601, { type: "defier", contre: 12, format: 2 })], {
    defis,
    refus,
  });
  const bilan = await tache.executerSur(null, 976, 15600, lieu("ville"));
  assertEquals(bilan.erreurs, []);
  assertEquals(defis.lances, [
    { sujetId: 976, messageId: 15601, joueurId: JOUEUR, contre: 12, format: 2 },
  ]);
  assertEquals(refus.inscrits.length, 1);
  assertEquals([refus.inscrits[0].joueurId, refus.inscrits[0].motif], [
    "j2",
    "annonce-de-combat",
  ]);
  assert(refus.inscrits[0].phrase.includes("te défie en 2v2"));
});

Deno.test("UNE ARÈNE EST EN 1V1 ET UN COLOSSEUM EN 2V2, quoi que dise le bloc", async () => {
  for (
    const [genre, format] of [["arene", undefined], ["colosseum", 2], ["ligue", 2]] as const
  ) {
    const defis = new DefisEspion();
    const { tache } = monter(
      [action(15601, { type: "defier", ...(genre === "arene" ? { format: 2 as const } : {}) })],
      { defis },
    );
    await tache.executerSur(null, 976, 15600, lieu(genre));
    assertEquals((defis.lances[0] as { format?: number }).format, format, genre);
  }
});

Deno.test("« FIN DU COMBAT » SE PROPOSE À L'AUTRE, sauf en arène et en colosseum", async () => {
  const duels = new DuelsEspion();
  const refus = new RefusEspion();
  const { tache } = monter([action(15601, { type: "arreter" })], { duels, refus });
  assertEquals((await tache.executerSur(null, 976, 15600, lieu("monde"))).erreurs, []);
  assert(refus.inscrits[0].phrase.includes("propose de mettre fin au combat"));

  const bilan = await tache.executerSur(null, 976, 15600, lieu("arene"));
  assertEquals(duels.vus, ["propose"], "en arène, la base n'est même pas appelée");
  assert(bilan.erreurs[0].includes("dans les arènes"));
});

Deno.test("DANS UNE VILLE ON SE BAT, on n'y fouille pas", async () => {
  const duels = new DuelsEspion();
  const { tache, registre } = monter([
    action(15601, { type: "fouiller" }),
    action(15602, { type: "refuser" }),
  ], { duels, refus: new RefusEspion() });
  const bilan = await tache.executerSur(null, 976, 15600, lieu("ville"));
  assertEquals([bilan.erreurs, registre.ecrites.length, duels.vus], [[], 0, ["refuse"]]);
});

// ── les brèches (0180, pour la V2) ──────────────────────────────────

function lesBreches(
  actives: boolean,
  reponse: EntreeDansLaBreche = { entre: true, region: "alola" },
): { d: Decor; demandes: unknown[]; refus: RefusEspion; combats: CombatsEnMemoire } {
  const demandes: unknown[] = [];
  const refus = new RefusEspion();
  const combats = new CombatsEnMemoire();
  return {
    demandes,
    refus,
    combats,
    d: {
      refus,
      combats,
      breches: {
        tenir: () => Promise.resolve(null),
        entrer: (q) => {
          demandes.push(q);
          return Promise.resolve(reponse);
        },
      },
      catalogueDesBreches: {
        reglages: () =>
          Promise.resolve({
            actives,
            jours: 7,
            intervalle: 14,
            entrees: 3,
            oeuf: 25,
            regions: [
              { clef: "alola", nom: "Alola", formes: [{ especeId: 10103, stade: 1 }] },
              { clef: "galar", nom: "Galar", formes: [{ especeId: 10162, stade: 1 }] },
            ],
          }),
      },
    },
  };
}

Deno.test("ÉTEINTES, « ENTRER DANS LA BRÈCHE » NE FAIT RIEN ET NE DIT RIEN", async () => {
  const b = lesBreches(false);
  const c = monter([action(15601, { type: "breche" })], b.d);
  const bilan = await c.tache.executerSur(c.zone, 976, 0);
  assertEquals([bilan.traitees, bilan.erreurs.length], [0, 0]);
  assertEquals([b.demandes.length, b.refus.inscrits.length], [0, 0]);
  //  Et une relève qui ne les connaît pas du tout non plus.
  const sans = monter([action(15601, { type: "breche" })]);
  assertEquals((await sans.tache.executerSur(sans.zone, 976, 0)).erreurs, []);
});

Deno.test("allumées, il en sort une forme de SA région, et le combat s'ouvre", async () => {
  const b = lesBreches(true);
  const c = monter([action(15601, { type: "breche" })], b.d);
  const bilan = await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(bilan.erreurs, []);
  assertEquals(b.demandes, [{
    messageId: 15601,
    sujetId: 976,
    joueurId: JOUEUR,
    zoneId: c.zone.forumId,
    entrees: 3,
  }]);
  const e = c.registre.ecrites[0].evenement;
  assert(e.type === "croise" && e.especeId === 10103);
});

Deno.test("une entrée refusée se lit dans le sujet, et n'ouvre rien", async () => {
  for (
    const [raison, mot] of [
      ["PAS_DE_BRECHE", "aucune brèche"],
      ["PLUS_D_ENTREE", "trois entrées"],
      ["COMBAT_EN_COURS", "combat en cours"],
      ["AUTRE", "AUTRE"],
    ]
  ) {
    const b = lesBreches(true, { entre: false, raison });
    const c = monter([action(15601, { type: "breche" })], b.d);
    await c.tache.executerSur(c.zone, 976, 0);
    assertEquals(c.registre.ecrites.length, 0);
    assert(b.refus.inscrits[0].phrase.includes(mot), b.refus.inscrits[0].phrase);
  }
});

Deno.test("FOUILLER LA BRÈCHE COÛTE UNE ENTRÉE, et l'œuf y tombe une fois sur quatre", async () => {
  const b = lesBreches(true);
  const c = monter(
    Array.from({ length: 400 }, (_, i) => action(16000 + i, { type: "sonder" })),
    b.d,
  );
  const bilan = await c.tache.executerSur(c.zone, 976, 0);
  //  Le décor n'a pas de fossiles : c'est la seule plainte permise.
  assertEquals(bilan.erreurs.filter((e) => !e.includes("table des fossiles")), []);
  assertEquals(b.demandes.length, 400);
  const oeufs = c.registre.ecrites.filter((l) => l.evenement.type === "oeuf_trouve").length;
  assert(oeufs > 75 && oeufs < 125, `${oeufs} œufs sur 400`);
});

Deno.test("ÉTEINTE OU REFUSÉE, FOUILLER LA BRÈCHE NE DONNE RIEN", async () => {
  const eteinte = lesBreches(false);
  const c = monter([action(15601, { type: "sonder" })], eteinte.d);
  await c.tache.executerSur(c.zone, 976, 0);
  assertEquals([
    c.registre.ecrites.length,
    eteinte.demandes.length,
    eteinte.refus.inscrits.length,
  ], [0, 0, 0]);
  const pleine = lesBreches(true, { entre: false, raison: "PLUS_D_ENTREE" });
  const d = monter([action(15601, { type: "sonder" })], pleine.d);
  await d.tache.executerSur(d.zone, 976, 0);
  assertEquals(d.registre.ecrites.length, 0);
  assert(pleine.refus.inscrits[0].phrase.includes("trois entrées"));
});

Deno.test("L'ŒUF D'UNE BRÈCHE DONNE UNE FORME DE BASE DE SA RÉGION, même brèches éteintes", async () => {
  const b = lesBreches(false);
  const oeufs = new OeufsEspion([{ ...SAUVAGE, region: "galar" }]);
  const { tache, zone } = monter([], {
    ...b.d,
    demandesDOeuf: new DemandesDOeufFixes([demandeDOeuf(17010, OEUF)]),
    oeufs,
  });
  assertEquals((await tache.executerSur(zone, 1028, 17000)).erreurs, []);
  assertEquals(oeufs.eclosions.map((e) => e.especeId), [10162]);
});

// ── les avantages des groupes (0183) ────────────────────────────────

Deno.test("HARDI RELANCE UNE FOUILLE BREDOUILLE, une fois par sujet", async () => {
  //  Des taux ordinaires : on cherche deux messages bredouilles dont la
  //  relance du premier trouve quelque chose.
  const vides: number[] = [];
  for (let id = 1; vides.length < 6; id++) {
    const c = monter([action(id, { type: "fouiller" })]);
    await c.tache.executerSur(c.zone, 976, 0);
    if (c.registre.ecrites.length === 0) vides.push(id);
  }
  const a = new AvantagesEnMemoire({ [JOUEUR]: "hardi" });
  const c = monter(vides.map((id) => action(id, { type: "fouiller" })), { avantages: a });
  await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(a.notes.length, 1, "une seule relance dans le sujet");
  assertEquals(a.notes[0].messageId, vides[0]);
  assertEquals(c.registre.ecrites.length, a.notes[0].detail.trouve === true ? 1 : 0);
});

Deno.test("SÉRIEUX ET JOVIAL SONT NOTÉS, les autres tirent comme avant", async () => {
  const noter = async (
    nature: "serieux" | "jovial" | "doux",
    quoi: "chercher" | "fouiller",
  ) => {
    const a = new AvantagesEnMemoire({ [JOUEUR]: nature });
    const c = monter([action(15600, { type: quoi })], { avantages: a });
    assertEquals((await c.tache.executerSur(c.zone, 976, 0)).erreurs, []);
    return a.notes.map((n) => n.nature);
  };
  assertEquals(await noter("serieux", "chercher"), ["serieux"]);
  assertEquals(await noter("serieux", "fouiller"), []);
  assertEquals(await noter("jovial", "fouiller"), ["jovial"]);
  assertEquals(await noter("doux", "fouiller"), []);
});

Deno.test("UN GROUPE ILLISIBLE NE COÛTE PAS LA FOUILLE", async () => {
  const a = new AvantagesEnMemoire();
  a.natureDe = () => Promise.reject(new Error("panne"));
  const c = monter([action(15600, { type: "fouiller" })], { avantages: a });
  const bilan = await c.tache.executerSur(c.zone, 976, 0);
  assertEquals(c.registre.ecrites.length, 1);
  assert(bilan.erreurs[0].includes("groupe illisible"));
});
