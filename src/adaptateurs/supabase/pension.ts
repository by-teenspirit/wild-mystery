// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/pension.ts
//
//  Les quatre gestes de la pension, et la file des accusés de réception
//  du Maître du Jeu (migrations `0065` et `0108`).
//
//  ── POURQUOI CE FICHIER SE MÉFIE AUTANT QUE SES VOISINS ─────────────
//
//  Parce que ce qu'il relit PART DANS UN SUJET. Un nom de Pokémon
//  manquant écrirait « Ton Pokémon est en pension » là où le joueur
//  attend le nom qu'il lui a donné ; un geste inconnu produirait un
//  encadré vide — et ce serait posté, lu, et marqué comme fait. Mieux
//  vaut lever et laisser la ligne en file : la tâche la reprendra au
//  passage suivant, une fois la cause corrigée.
//
//  ── CE QU'ON NE VÉRIFIE PAS, ET POURQUOI ────────────────────────────
//
//  Presque toute la charge est FACULTATIVE, et c'est voulu : les quatre
//  gestes ne disent pas les mêmes choses. Un dépôt n'a ni niveaux
//  gagnés ni somme payée ; une pension qu'on ouvre n'a même pas de
//  Pokémon. Le rédacteur sait se taire quand il n'a rien — chaque ligne
//  du message est conditionnée à son chiffre. C'est ce qui rend
//  acceptable de ne rien exiger ici.
//
//  ── LES NOMS DE LA BASE NE SONT PAS CEUX DU PORT ────────────────────
//
//  `prendre_en_pension` rend `prend`, `confier_un_pokemon` rend
//  `confie`, `rendre_pension` rend `rendu`. Le port, lui, parle de
//  `pris`, `confie`, `rendu` — l'ÉTAT atteint, pas le verbe. La
//  traduction est ici, en un endroit, et c'est le travail d'un
//  adaptateur.
// ════════════════════════════════════════════════════════════════════

import type {
  DepotEnPension,
  OuvertureDePension,
  PensionEnAttente,
  Pensions,
  PensionsEnAttente,
  PriseEnPension,
  RepriseDePension,
} from "../../application/ports.ts";
import type { SujetsDePension } from "../../application/lire-la-pension.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

const FILE = "pensions_a_annoncer";

/** Les gestes que la file peut porter. `eclosion` manquait le 22
 *  décembre : la 0135 l'avait ouvert en base et l'application savait
 *  l'écrire, mais cette liste le refusait, et la file entière cessait
 *  d'être lue — plus aucune annonce de pension, pas seulement l'œuf. */
export const GESTES: readonly PensionEnAttente["quoi"][] = [
  "confie",
  "pris",
  "rendu",
  "ouverte",
  "eclosion",
];

function objet(valeur: unknown, quoi: string): Record<string, unknown> {
  if (valeur === null || typeof valeur !== "object" || Array.isArray(valeur)) {
    throw new AppelEchoue(FILE, `${quoi} : objet attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur as Record<string, unknown>;
}

function entier(valeur: unknown, quoi: string): number {
  if (typeof valeur !== "number" || !Number.isInteger(valeur)) {
    throw new AppelEchoue(FILE, `${quoi} : entier attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur;
}

function texte(valeur: unknown, quoi: string): string {
  if (typeof valeur !== "string" || valeur === "") {
    throw new AppelEchoue(FILE, `${quoi} : texte attendu, reçu ${JSON.stringify(valeur)}`);
  }
  return valeur;
}

/** Ce qui est facultatif : on rend `null` plutôt que `undefined`, pour
 *  que le rédacteur n'ait qu'un cas à tester. */
function nombreOuRien(valeur: unknown): number | null {
  return typeof valeur === "number" ? valeur : null;
}

function texteOuRien(valeur: unknown): string | null {
  return typeof valeur === "string" && valeur !== "" ? valeur : null;
}

function ouiNonOuRien(valeur: unknown): boolean | null {
  return typeof valeur === "boolean" ? valeur : null;
}

/** Une ligne de la file, relue. Exportée pour être éprouvée sans
 *  base — c'est la seule partie de ce fichier qui décide. */
export function pensionDepuis(brut: unknown): PensionEnAttente {
  const o = objet(brut, "pension");
  const quoi = o.quoi;
  if (
    typeof quoi !== "string" || !GESTES.includes(quoi as PensionEnAttente["quoi"])
  ) {
    throw new AppelEchoue(FILE, `geste inattendu : ${JSON.stringify(quoi)}`);
  }
  //  LA CHARGE PEUT ÊTRE VIDE, et c'est un cas réel : `pension_dire`
  //  l'écrit à `{}` quand la pension n'a plus sa ligne. Le rédacteur
  //  rendra « Ton Pokémon est en pension » sans nom — pauvre, mais
  //  vrai, et surtout pas vide.
  const c = o.charge === undefined || o.charge === null ? {} : objet(o.charge, "charge");
  return {
    messageId: entier(o.messageId, "messageId"),
    sujetId: entier(o.sujetId, "sujetId"),
    //  LE PSEUDO EST OBLIGATOIRE : c'est la mention, et un accusé qui
    //  ne mentionne personne se perd dans un sujet de trente messages.
    mentionne: texte(o.mentionne, "mentionne"),
    essais: typeof o.essais === "number" ? o.essais : 0,
    quoi: quoi as PensionEnAttente["quoi"],
    charge: {
      pokemon: texteOuRien(c.pokemon),
      espece: texteOuRien(c.espece),
      niveau: nombreOuRien(c.niveau),
      tarif: nombreOuRien(c.tarif),
      joursParNiveau: nombreOuRien(c.joursParNiveau),
      plafond: nombreOuRien(c.plafond),
      publique: ouiNonOuRien(c.publique),
      gerant: texteOuRien(c.gerant),
      niveaux: nombreOuRien(c.niveaux),
      paye: nombreOuRien(c.paye),
      jours: nombreOuRien(c.jours),
      especeId: nombreOuRien(c.especeId),
      sexe: texteOuRien(c.sexe),
      chromatique: ouiNonOuRien(c.chromatique),
      nature: texteOuRien(c.nature),
      ou: c.ou === "equipe" || c.ou === "boite" ? c.ou : null,
      place: nombreOuRien(c.place),
      boite: nombreOuRien(c.boite),
    },
  };
}

/** Le verdict d'un geste : un booléen, une raison, et parfois un
 *  identifiant. La forme est la même pour les quatre, et c'est la
 *  raison d'avoir une seule fonction. */
function verdict(
  brut: unknown,
  appel: string,
  drapeau: string,
): { fait: boolean; raison: string | null; o: Record<string, unknown> } {
  const o = objet(brut, appel);
  return {
    fait: o[drapeau] === true,
    raison: texteOuRien(o.raison),
    o,
  };
}

export class PensionsSupabase implements Pensions, PensionsEnAttente {
  constructor(private readonly appeler: AppelSql) {}

  // ── les quatre gestes ─────────────────────────────────────────────

  async ouvrir(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
    readonly tarif: number;
  }): Promise<OuvertureDePension> {
    //  ── PAR LE MESSAGE, PAS PAR LA PORTE DE CONFIGURATION ──────────
    //
    //  `ouvrir_une_pension` sert aussi à déclarer la pension d'Aulne,
    //  qui est une ligne de configuration et n'a pas de message. On
    //  passe donc par l'enveloppe de la 0108, qui est celle qui sait
    //  qu'un joueur vient de poster — et qui demande l'accusé.
    const v = verdict(
      await this.appeler("ouvrir_une_pension_par_message", d),
      "ouvrir_une_pension_par_message",
      "ouverte",
    );
    return {
      geranceId: texteOuRien(v.o.geranceId),
      ouverte: v.fait,
      raison: v.raison,
    };
  }

  /** `d` PART TEL QUEL À LA BASE, position ou identifiant.
   *
   *  `confier_un_pokemon` lit l'un ou l'autre (0108 pour la position,
   *  0120 pour l'identifiant) et tranche elle-même. Choisir ici lequel
   *  envoyer mettrait la règle à deux endroits, et celui-ci partirait
   *  en ligne séparément de l'autre. */
  async confier(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
    readonly position?: number;
    readonly pokemonId?: string;
  }): Promise<DepotEnPension> {
    const v = verdict(
      await this.appeler("confier_un_pokemon", d),
      "confier_un_pokemon",
      "confie",
    );
    return {
      pensionId: texteOuRien(v.o.pensionId),
      confie: v.fait,
      raison: v.raison,
      //  CHEZ AULNE, ACCEPTÉ TOUT DE SUITE. Le drapeau vient de la base
      //  (`gerant_id is null`) et pas d'une déduction d'ici : la
      //  pension publique est une ligne, pas une constante.
      accepte: v.o.accepte === true,
    };
  }

  async prendre(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
  }): Promise<PriseEnPension> {
    //  `prend` ET PAS `pris` : c'est le nom que la 0065 a écrit.
    const v = verdict(
      await this.appeler("prendre_en_pension", d),
      "prendre_en_pension",
      "prend",
    );
    return {
      pensionId: texteOuRien(v.o.pensionId),
      pris: v.fait,
      raison: v.raison,
    };
  }

  async reprendre(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
  }): Promise<RepriseDePension> {
    //  SANS `pensionId` : le bloc `reprendre` ne nomme rien, et la base
    //  résout le plus ancien séjour en cours de ce joueur dans ce
    //  sujet (0108).
    const v = verdict(
      await this.appeler("rendre_pension", d),
      "rendre_pension",
      "rendu",
    );
    return {
      pensionId: texteOuRien(v.o.pensionId),
      rendu: v.fait,
      raison: v.raison,
      //  LES DEUX CHIFFRES D'UN REFUS POUR ARGENT MANQUANT. Le reste du
      //  temps ils sont nuls, et personne ne les lit.
      tarif: nombreOuRien(v.o.tarif),
      solde: nombreOuRien(v.o.solde),
    };
  }

  async dire(d: {
    readonly sujetId: number;
    readonly messageId: number;
    readonly joueurId: string;
    readonly quoi: PensionEnAttente["quoi"];
    readonly pensionId?: string | null;
  }): Promise<void> {
    await this.appeler("pension_dire", {
      sujetId: d.sujetId,
      messageId: d.messageId,
      joueurId: d.joueurId,
      quoi: d.quoi,
      //  `null` EXPLICITE PLUTÔT QU'ABSENT : `p->>'pensionId'` rend nul
      //  dans les deux cas, mais une clé absente se lit comme un oubli
      //  quand on regarde la requête dans les journaux.
      pensionId: d.pensionId ?? null,
    });
  }

  // ── la file des accusés ───────────────────────────────────────────

  async aPoster(combien: number): Promise<readonly PensionEnAttente[]> {
    const recu = await this.appeler(FILE, { combien });
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(FILE, `tableau attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map(pensionDepuis);
  }

  async postee(messageId: number, posteMessageId: number): Promise<void> {
    await this.appeler("pension_annoncee", {
      pensionMessageId: messageId,
      messageId: posteMessageId,
    });
  }

  async echouee(messageId: number, erreur: string): Promise<number> {
    const recu = await this.appeler("pension_annonce_a_echoue", {
      pensionMessageId: messageId,
      erreur,
    });
    return typeof recu === "number" ? recu : 0;
  }
}

/** Où la relève doit relire les demandes de pension.
 *
 *  ── LA LISTE VIENT DE LA BASE, JAMAIS D'UN RÉGLAGE ──────────────────
 *
 *  Un sujet de pension s'ouvre et se ferme. Un numéro écrit dans un
 *  secret survivrait à sa fermeture, et la relève continuerait de lire
 *  un sujet mort pendant que le vivant serait ignoré.
 *
 *  `pensions_a_relire()` ne rend aujourd'hui que la pension PUBLIQUE
 *  (0128) — choix du 18 décembre. La forme est déjà celle d'une liste
 *  pour que l'ouverture aux gérances ne demande qu'un `where` en moins.
 */
export class SujetsDePensionSupabase implements SujetsDePension {
  constructor(private readonly appeler: AppelSql) {}

  async sujets(): Promise<readonly number[]> {
    const nom = "pensions_a_relire";
    const recu = await this.appeler(nom, {});
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(nom, `tableau attendu, reçu ${JSON.stringify(recu)}`);
    }
    const sujets: number[] = [];
    for (const un of recu) {
      //  POSTGREST REND UN TABLEAU D'OBJETS pour une fonction qui rend
      //  un `setof` : `[{ pensions_a_relire: 1028 }]`. On accepte les
      //  deux formes plutôt que d'en supposer une — c'est la leçon du
      //  14 décembre, où une lecture attendait des paires et recevait
      //  un objet, en silence.
      const brut = typeof un === "number" ? un : (un as Record<string, unknown>)?.[nom];
      if (typeof brut !== "number" || !Number.isInteger(brut) || brut <= 0) {
        throw new AppelEchoue(nom, `sujet illisible : ${JSON.stringify(un)}`);
      }
      sujets.push(brut);
    }
    return sujets;
  }
}
