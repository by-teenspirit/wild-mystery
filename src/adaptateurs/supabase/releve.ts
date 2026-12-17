// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/releve.ts
//
//  Le verrou, le journal, la mémoire du dernier message lu, et le
//  rangement du pokédex — tout ce qui sert à la relève elle-même plutôt
//  qu'au jeu.
//
//  Une précaution qui mérite d'être lue : **prendre le verrou est un seul
//  ordre SQL.** Un `select` suivi d'un `insert` laisserait une fenêtre où
//  deux passages se croisent, et deux passages qui se croisent clôturent
//  deux fois le même sujet. Tout est donc dans `releve_prendre_le_verrou`,
//  et cet adaptateur ne fait que l'appeler.
// ════════════════════════════════════════════════════════════════════

import type {
  CartesDresseur,
  JoueurSansCarte,
  JournalDeReleve,
  Pokedex,
  ReclamationDeCarnetLue,
  Reclamations,
  SuiviDesForums,
  Verrou,
} from "../../application/ports.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

export class VerrouSupabase implements Verrou {
  constructor(private readonly appeler: AppelSql) {}

  async prendre(nom: string, secondes: number): Promise<boolean> {
    const pris = await this.appeler("releve_prendre_le_verrou", { nom, secondes });
    if (typeof pris !== "boolean") {
      throw new AppelEchoue("releve_prendre_le_verrou", `booléen attendu, reçu ${pris}`);
    }
    return pris;
  }

  async rendre(nom: string): Promise<void> {
    await this.appeler("releve_rendre_le_verrou", { nom });
  }
}

/** Pose les minutes d'un décalage horaire qui n'a que ses heures.
 *
 *  ── « date illisible : 2026-12-10T17:40:11+00 », 17 DÉCEMBRE ───────
 *
 *  `releve_dernier_passage` écrit la date avec `to_char(…, 'OF')`
 *  depuis la migration 0005. `OF` rend `+05:30` quand il y a des
 *  minutes et `+00` quand il n'y en a pas — et `new Date("…+00")` rend
 *  `Invalid Date`, là où `+00:00` et `Z` se lisent tous les deux.
 *
 *  LE DÉFAUT A DORMI CINQ SEMAINES. Tant que `releve_journal` n'avait
 *  aucune ligne pour une tâche, `max()` valait `null`, la fonction
 *  rendait `passeLe: null`, et le code au-dessus rendait `null` sans
 *  broncher. La première ligne de `rp` est arrivée le 10 décembre :
 *  depuis, `rp` et `ménage` étaient sautés à CHAQUE passage, et la
 *  date restait figée au 10 puisque ces deux tâches ne notaient plus
 *  leur passage. Une panne qui s'entretient toute seule.
 *
 *  LA MIGRATION 0125 RÉPARE LA SOURCE. Ceci reste quand même : la
 *  fonction Edge se déploie sans la base, les deux ne sont jamais à la
 *  même version à la même seconde, et un décalage sans ses minutes est
 *  une date juste — pas une donnée douteuse qu'on aurait à refuser. */
export function decalageEnEntier(quand: string): string {
  return quand.replace(/([+-]\d{2})$/, "$1:00");
}

export class JournalSupabase implements JournalDeReleve {
  constructor(private readonly appeler: AppelSql) {}

  async dernierPassage(tache?: string): Promise<Date | null> {
    const nom = "releve_dernier_passage";
    const recu = await this.appeler(nom, { tache: tache ?? null });
    if (typeof recu !== "object" || recu === null || Array.isArray(recu)) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const quand = (recu as Record<string, unknown>).passeLe;
    if (quand === null || quand === undefined) return null;
    if (typeof quand !== "string") {
      throw new AppelEchoue(
        nom,
        `passeLe : texte ou null attendu, reçu ${JSON.stringify(quand)}`,
      );
    }
    const date = new Date(decalageEnEntier(quand));
    if (Number.isNaN(date.getTime())) {
      throw new AppelEchoue(nom, `date illisible : ${quand}`);
    }
    return date;
  }

  async noter(tache: string, traites: number, erreurs: readonly string[]): Promise<void> {
    await this.appeler("releve_noter", {
      tache,
      traites,
      // `null` et pas `[]` : une ligne sans erreur doit se lire d'un coup
      // d'œil dans la table, et `[]` ressemble à « on n'a pas regardé ».
      erreurs: erreurs.length === 0 ? null : erreurs,
    });
  }
}

export class SuiviSupabase implements SuiviDesForums {
  constructor(private readonly appeler: AppelSql) {}

  async dernierMessageLu(forumId: number): Promise<number> {
    const nom = "releve_suivi";
    const recu = await this.appeler(nom, { forumId });
    if (typeof recu !== "object" || recu === null) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const dernier = (recu as Record<string, unknown>).dernierMessage;
    if (typeof dernier !== "number" || !Number.isInteger(dernier) || dernier < 0) {
      throw new AppelEchoue(nom, `dernierMessage illisible : ${JSON.stringify(dernier)}`);
    }
    return dernier;
  }

  async avancer(forumId: number, messageId: number): Promise<void> {
    await this.appeler("releve_avancer", { forumId, dernierMessage: messageId });
  }
}

// ── le pokédex ──────────────────────────────────────────────────────

/** `pokedex_ranger` (migration `0012`).
 *
 *  LE COMPTE EST RELU, pas tenu pour acquis : il ne sert qu'à être
 *  journalisé, mais un `undefined` journalisé donnerait une ligne de
 *  journal muette au moment où on viendrait justement y chercher un
 *  chiffre. Même raison que dans `supabase/boutique.ts`.
 *
 *  **Avant la migration `0012`, cette fonction comptait les lignes
 *  TOUCHÉES**, donc elle rendait toujours le nombre de paires
 *  (joueur, espèce) du registre — un chiffre qui ne voulait rien dire.
 *  Elle compte maintenant les lignes CHANGÉES, et zéro est la réponse
 *  attendue. */
export class PokedexSupabase implements Pokedex {
  constructor(private readonly appeler: AppelSql) {}

  async ranger(): Promise<number> {
    const nom = "pokedex_ranger";
    const recu = await this.appeler(nom, {});
    const corrigees = (recu as { corrigees?: unknown } | null)?.corrigees;
    if (typeof corrigees !== "number" || !Number.isInteger(corrigees) || corrigees < 0) {
      throw new AppelEchoue(
        nom,
        `entier positif ou nul attendu, reçu ${JSON.stringify(recu)}`,
      );
    }
    return corrigees;
  }
}

/** Où la relève dépose les empreintes de carnet qu'elle a lues.
 *
 *  **ELLE NE FABRIQUE AUCUNE CLÉ.** Elle lie une empreinte publique à
 *  un compte de forum, et c'est tout : la clé naît dans
 *  `carnet_reclamer()`, quand la page prouve qu'elle connaît le secret.
 *  Si la relève la fabriquait, il faudrait la transporter jusqu'au
 *  navigateur, et le seul chemin serait le sujet — qui est public. */
export class ReclamationsSupabase implements Reclamations {
  constructor(private readonly appeler: AppelSql) {}

  async enregistrer(r: ReclamationDeCarnetLue): Promise<boolean> {
    const nom = "carnet_enregistrer_reclamation";
    const recu = await this.appeler(nom, {
      empreinte: r.empreinte,
      forumUserId: r.auteurId,
      pseudo: r.auteurPseudo,
      messageId: r.messageId,
    });
    //  `true` = l'empreinte était neuve, `false` = quelqu'un l'avait
    //  déjà postée. Les deux sont des réponses valides ; tout le reste
    //  veut dire que la fonction a changé sous nos pieds.
    if (typeof recu !== "boolean") {
      throw new AppelEchoue(nom, `booléen attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu;
  }
}

/** Qui attend sa carte, et où elle a été posée.
 *
 *  Les deux fonctions de la migration `0024`, et rien de plus : la
 *  tâche ne lit ni n'écrit la table `joueur` directement. */
export class CartesSupabase implements CartesDresseur {
  constructor(private readonly appeler: AppelSql) {}

  async aPublier(): Promise<readonly JoueurSansCarte[]> {
    const nom = "cartes_a_publier";
    const recu = await this.appeler(nom, {});
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(nom, `tableau attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map((l) => {
      const r = l as Record<string, unknown>;
      if (
        typeof r.joueurId !== "string" || typeof r.forumUserId !== "number" ||
        typeof r.pseudo !== "string"
      ) {
        throw new AppelEchoue(nom, `ligne illisible : ${JSON.stringify(l)}`);
      }
      return { joueurId: r.joueurId, forumUserId: r.forumUserId, pseudo: r.pseudo };
    });
  }

  async publiee(joueurId: string, sujetId: number): Promise<boolean> {
    const nom = "carte_publiee";
    const recu = await this.appeler(nom, { joueurId, sujetId });
    //  `false` veut dire « un sujet était déjà noté », ce qui est une
    //  réponse valide — pas une panne. Tout le reste en est une.
    if (typeof recu !== "boolean") {
      throw new AppelEchoue(nom, `booléen attendu, reçu ${JSON.stringify(recu)}`);
    }
    return recu;
  }
}
