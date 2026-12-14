// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/traits.ts
//
//  Le taux de genre et les talents de chaque espèce, lus dans
//  `data/genres.json` et `data/talents.json`.
//
//  ── POURQUOI DEUX FICHIERS DERRIÈRE UN SEUL OBJET ───────────────────
//
//  Parce qu'ils servent au même geste. « Il faut afficher aussi le
//  talent du pokémon, son sexe » — 1er décembre : les deux se tirent à
//  la rencontre, dans la même fonction, à la suite l'un de l'autre. Les
//  apporter séparément obligerait chaque appelant à les recoller, et à
//  gérer deux fois le cas « l'un est là, l'autre pas ».
//
//  Ils restent DEUX fichiers sur le disque, parce qu'ils sont dérivés
//  par deux outils de deux tables de PokéAPI différentes
//  (`pokemon_species.csv` pour le genre, `pokemon_abilities.csv` pour
//  les talents) et qu'ils ne se régénèrent pas ensemble.
//
//  ── LES TALENTS CACHÉS SONT ÉCARTÉS ICI, ET PAS DANS LE DOMAINE ─────
//
//  `tirerLeTalent` tire parmi ce qu'on lui donne ; c'est cette couche
//  qui décide ce qu'elle lui donne. La raison est dans
//  `outils/talents.py` : « dans les jeux il demande un Pokémon trouvé
//  d'une certaine façon ; ici rien ne l'impose encore, et Callista n'a
//  rien tranché là-dessus. » La donnée garde `cache: true` pour le jour
//  où la règle s'écrira — ce fichier-ci sera le seul à changer.
//
//  AUCUNE DES 955 ESPÈCES N'A QUE DES TALENTS CACHÉS : mesuré le
//  1er décembre, et un test du domaine le revérifie sur les vrais
//  fichiers. Écarter les cachés ne laisse donc personne sans talent.
//
//  ── ET LE NOM, PARCE QUE L'INFOBULLE LE MONTRE ──────────────────────
//
//  La base ne garde que l'identifiant du talent : `pokemon.talent_id`
//  est un entier, et `talent` n'est pas une table SQL. Le nom vit dans
//  `data/talents.json`, donc c'est ici qu'on le retrouve — et c'est
//  pour ça que cet objet rend aussi `nomDuTalent`.
// ════════════════════════════════════════════════════════════════════

import type { LecteurDeTexte } from "./fichiers.ts";
import type { TraitsDEspece } from "../../domaine/rencontre.ts";

const GENRES = "data/genres.json";
const TALENTS = "data/talents.json";
const FICHES = "data/especes-fiches.json";

export class TraitsIllisibles extends Error {
  constructor(fichier: string, detail: string) {
    super(`${fichier} : ${detail}`);
    this.name = "TraitsIllisibles";
  }
}

/** Un talent, tel que `data/talents.json` le porte. */
export type TalentDUneEspece = {
  readonly id: number;
  readonly nom: string;
  readonly cache?: boolean;
};

type Charge = {
  readonly genres: ReadonlyMap<number, number>;
  readonly talents: ReadonlyMap<number, readonly TalentDUneEspece[]>;
  readonly noms: ReadonlyMap<number, string>;
};

function racine(fichier: string, texte: string): Record<string, unknown> {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch (e) {
    throw new TraitsIllisibles(fichier, `JSON invalide (${(e as Error).message})`);
  }
  if (brut === null || typeof brut !== "object") {
    throw new TraitsIllisibles(fichier, "la racine n'est pas un objet");
  }
  return brut as Record<string, unknown>;
}

export function genresDepuis(texte: string): ReadonlyMap<number, number> {
  const brut = racine(GENRES, texte).genres;
  if (brut === null || typeof brut !== "object") {
    throw new TraitsIllisibles(GENRES, "pas de clé « genres »");
  }
  const sortie = new Map<number, number>();
  for (const [cle, taux] of Object.entries(brut as Record<string, unknown>)) {
    const espece = Number(cle);
    if (!Number.isInteger(espece) || espece <= 0) {
      throw new TraitsIllisibles(GENRES, `« ${cle} » n'est pas un numéro d'espèce`);
    }
    //  LES HUIT HUITIÈMES ET LE -1, ET RIEN D'AUTRE. Un chiffre hors
    //  bornes viendrait d'une table de PokéAPI qui a changé de forme, et
    //  il ferait un tirage silencieusement faux — `tirerLeSexe` rendrait
    //  « inconnu » pour une espèce qui a un sexe, et personne ne saurait
    //  pourquoi.
    if (!Number.isInteger(taux) || (taux as number) < -1 || (taux as number) > 8) {
      throw new TraitsIllisibles(GENRES, `espèce ${espece} : taux ${JSON.stringify(taux)}`);
    }
    sortie.set(espece, taux as number);
  }
  if (sortie.size === 0) throw new TraitsIllisibles(GENRES, "aucune espèce");
  return sortie;
}

/** Les types de chaque espèce, lus dans `data/especes-fiches.json`.
 *
 *  LE FICHIER PORTE BIEN PLUS QUE ÇA — les PV, l'attaque, la défense,
 *  le taux de capture, le stade. On n'en garde que les types : c'est
 *  tout ce que l'infobulle du laboratoire montre, et garder le reste
 *  ferait vivre en mémoire 955 fiches entières pour deux mots.
 *
 *  UNE ESPÈCE SANS TYPES LISIBLES EST SAUTÉE, pas rejetée. Le fichier
 *  est dérivé de PokéAPI par un outil ; une entrée malformée ne doit
 *  pas priver les 954 autres de leur infobulle. */
export function typesDepuis(texte: string): ReadonlyMap<number, readonly string[]> {
  const brut = racine(FICHES, texte).fiches;
  if (brut === null || typeof brut !== "object") {
    throw new TraitsIllisibles(FICHES, "la clef « fiches » manque ou n'est pas un objet");
  }
  const par = new Map<number, readonly string[]>();
  for (const [clef, fiche] of Object.entries(brut as Record<string, unknown>)) {
    const id = Number(clef);
    if (!Number.isInteger(id) || id <= 0) continue;
    if (fiche === null || typeof fiche !== "object") continue;
    const types = (fiche as { types?: unknown }).types;
    if (!Array.isArray(types)) continue;
    const propres = types.filter((t): t is string => typeof t === "string" && t.trim() !== "");
    if (propres.length > 0) par.set(id, propres);
  }
  return par;
}

export function talentsDepuis(
  texte: string,
): ReadonlyMap<number, readonly TalentDUneEspece[]> {
  const brut = racine(TALENTS, texte).talents;
  if (brut === null || typeof brut !== "object") {
    throw new TraitsIllisibles(TALENTS, "pas de clé « talents »");
  }
  const sortie = new Map<number, readonly TalentDUneEspece[]>();
  for (const [cle, liste] of Object.entries(brut as Record<string, unknown>)) {
    const espece = Number(cle);
    if (!Number.isInteger(espece) || espece <= 0) {
      throw new TraitsIllisibles(TALENTS, `« ${cle} » n'est pas un numéro d'espèce`);
    }
    if (!Array.isArray(liste)) {
      throw new TraitsIllisibles(TALENTS, `espèce ${espece} : la liste n'est pas un tableau`);
    }
    const propres: TalentDUneEspece[] = [];
    for (const t of liste) {
      if (t === null || typeof t !== "object") continue;
      const o = t as Record<string, unknown>;
      if (!Number.isInteger(o.id) || (o.id as number) <= 0) continue;
      if (typeof o.nom !== "string" || o.nom === "") continue;
      propres.push({
        id: o.id as number,
        nom: o.nom,
        ...(o.cache === true ? { cache: true } : {}),
      });
    }
    sortie.set(espece, propres);
  }
  if (sortie.size === 0) throw new TraitsIllisibles(TALENTS, "aucune espèce");
  return sortie;
}

/** Les traits des espèces, lus une fois et gardés.
 *
 *  Les deux fichiers ne changent pas en cours de passage, et les relire
 *  à chaque rencontre ferait deux appels réseau par message pour la
 *  même réponse. Même discipline que `TableDesTypesEnFichier`. */
export class TraitsEnFichiers {
  #lus: Promise<Charge> | null = null;

  constructor(
    private readonly lire: LecteurDeTexte,
    private readonly racineDesDonnees = "",
  ) {}

  #charger(): Promise<Charge> {
    if (this.#lus === null) {
      this.#lus = Promise.all([
        this.lire(this.racineDesDonnees + GENRES).then(genresDepuis),
        this.lire(this.racineDesDonnees + TALENTS).then(talentsDepuis),
      ]).then(([genres, talents]) => {
        const noms = new Map<number, string>();
        for (const liste of talents.values()) {
          for (const t of liste) noms.set(t.id, t.nom);
        }
        return { genres, talents, noms };
      });
    }
    return this.#lus;
  }

  /** De quoi tirer : une fonction que `tirerUneRencontre` appelle.
   *
   *  ON REND UNE FONCTION SYNCHRONE, et c'est pour ça qu'on charge
   *  avant : le domaine ne fait pas d'attente, et il n'a pas à savoir
   *  qu'il y a des fichiers derrière. */
  async pourLeTirage(): Promise<(especeId: number) => TraitsDEspece | null> {
    const { genres, talents } = await this.#charger();
    return (especeId: number) => {
      const taux = genres.get(especeId);
      if (taux === undefined) return null;
      const visibles = (talents.get(especeId) ?? [])
        .filter((t) => t.cache !== true)
        .map((t) => t.id);
      return { tauxDeGenre: taux, talents: visibles };
    };
  }

  /** Le nom d'un talent, pour l'infobulle. Vide quand on ne l'a pas :
   *  une infobulle sans la ligne du talent vaut mieux qu'une ligne qui
   *  dit « talent n° 65 ». */
  async nomDuTalent(id: number): Promise<string> {
    if (!Number.isInteger(id) || id <= 0) return "";
    const { noms } = await this.#charger();
    return noms.get(id) ?? "";
  }

  /*  ── LES TYPES, POUR L'INFOBULLE DU LABORATOIRE (14 décembre) ────

      « Tu peux mettre une infobulle au pokémon qu'on récupère ? »

      Un joueur qui réveille un fossile reçoit une espèce qu'il n'a
      souvent jamais vue. Le sexe et le talent se tirent déjà ici ; les
      types manquaient, et ce sont eux qu'on regarde en premier sur un
      pokémon inconnu.

      ── UN TROISIÈME FICHIER, ET UNE LECTURE À PART ─────────────────

      `data/especes-fiches.json` fait 140 ko et ne sert qu'à ça côté
      relève. Il a donc SA PROPRE PROMESSE, hors du `Promise.all` des
      deux autres : si les fiches sont illisibles, le sexe et le talent
      doivent continuer de se tirer. Les coller dans la même attente
      aurait fait tomber le tirage pour une ligne d'infobulle.

      LA PROMESSE EST GARDÉE, pas son résultat — règle du dossier,
      celle que `comptoirs.ts` ne suivait pas et qu'on a corrigée le
      13 décembre : deux appels simultanés doivent partager UNE
      lecture, et garder le résultat ne les empêche pas de partir à
      deux. */
  #fiches: Promise<ReadonlyMap<number, readonly string[]>> | null = null;

  async typesDe(especeId: number): Promise<readonly string[]> {
    if (!Number.isInteger(especeId) || especeId <= 0) return [];
    if (this.#fiches === null) {
      this.#fiches = this.lire(this.racineDesDonnees + FICHES)
        .then(typesDepuis)
        //  SANS LES FICHES, PAS DE TYPES, ET RIEN DE CASSÉ. L'infobulle
        //  montre alors le reste ; elle n'a jamais été obligatoire.
        .catch(() => new Map<number, readonly string[]>());
    }
    return (await this.#fiches).get(especeId) ?? [];
  }
}
