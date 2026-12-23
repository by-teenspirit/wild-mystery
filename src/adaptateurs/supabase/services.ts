// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/supabase/services.ts
//
//  Le palier (tâche 6) et le ménage (tâche 8), branchés sur les deux
//  fonctions de la migration `0018` ; les médailles (tâche 10) sur
//  celles de la `0073`.
//
//  ── POURQUOI CHAQUE CHAMP EST RELU ──────────────────────────────────
//
//  Un appel PostgREST rend du `unknown`. Le tenir pour un verdict typé
//  marche jusqu'au jour où la fonction SQL change de forme — et ce
//  jour-là, personne ne le voit : `undefined.length` vaut une exception,
//  mais `undefined` journalisé vaut une ligne muette, au moment précis
//  où on vient y chercher un chiffre.
//
//  C'est la règle écrite en tête de `supabase/boutique.ts`, où un reçu
//  faux était pire qu'un reçu absent. Ici l'enjeu est plus petit — un
//  compte rendu —, mais le raisonnement ne change pas : **on préfère
//  une erreur nommée à un zéro inventé.**
// ════════════════════════════════════════════════════════════════════

import type {
  ChangementDePalier,
  JoueurARelever,
  MedailleDecernee,
  Medailles,
  Menage,
  MenageFait,
  Paliers,
  PresentationsDuForum,
  RegistreDesPseudos,
  RegistreDesRp,
  RegistreDesVisages,
  Renommage,
  Staff,
  StaffSynchronise,
  SujetDUnJoueur,
  VisagesSuivis,
} from "../../application/ports.ts";
import { AppelEchoue, type AppelSql } from "./appel.ts";

/** Un prédicat de type, et pas un simple booléen : c'est lui qui permet
 *  de rendre un `ChangementDePalier` typé sans un `as` de confiance à la
 *  fin — le compilateur sait, après l'appel, que la valeur est un
 *  nombre. Une assertion `as number` aurait vérifié puis oublié. */
function entierPositif(valeur: unknown): valeur is number {
  return typeof valeur === "number" && Number.isInteger(valeur) && valeur >= 0;
}

// ── le palier ───────────────────────────────────────────────────────

/** `paliers_appliquer` (migration `0018`).
 *
 *  La fonction rend `{ nombre, changements }`. **On relit les deux et on
 *  exige qu'ils s'accordent** : si `nombre` dit trois et que la liste en
 *  porte deux, quelque chose s'est perdu entre la base et ici, et une
 *  liste tronquée est exactement ce qu'il ne faut pas journaliser — le
 *  staff mettrait deux rangs à jour sur trois et croirait avoir fini. */
export class PaliersSupabase implements Paliers {
  constructor(private readonly appeler: AppelSql) {}

  async appliquer(): Promise<readonly ChangementDePalier[]> {
    const nom = "paliers_appliquer";
    const recu = await this.appeler(nom, {});
    if (typeof recu !== "object" || recu === null) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const { nombre, changements } = recu as Record<string, unknown>;
    if (!Array.isArray(changements)) {
      throw new AppelEchoue(
        nom,
        `changements doit être une liste, reçu ${JSON.stringify(changements)}`,
      );
    }
    if (!entierPositif(nombre) || nombre !== changements.length) {
      throw new AppelEchoue(
        nom,
        `nombre et changements ne s'accordent pas : ${
          JSON.stringify(nombre)
        } contre ${changements.length}`,
      );
    }

    return changements.map((brut, rang) => {
      const c = brut as Record<string, unknown>;
      const { joueurId, pseudo, avant, apres } = c;
      if (typeof joueurId !== "string" || joueurId === "") {
        throw new AppelEchoue(nom, `changement ${rang} : joueurId illisible`);
      }
      //  LE PSEUDO PEUT ÊTRE VIDE DANS LA BASE ? Non : `joueur.pseudo`
      //  est `not null`. Mais une chaîne vide passerait le `not null`,
      //  et « passe au palier 2 » sans nom devant ne sert à rien.
      if (typeof pseudo !== "string" || pseudo === "") {
        throw new AppelEchoue(nom, `changement ${rang} : pseudo illisible`);
      }
      if (!entierPositif(avant) || !entierPositif(apres)) {
        throw new AppelEchoue(
          nom,
          `changement ${rang} : paliers illisibles (${JSON.stringify(avant)} → ${
            JSON.stringify(apres)
          })`,
        );
      }
      //  UN CHANGEMENT QUI NE CHANGE RIEN EST UN DÉFAUT DE LA FONCTION,
      //  pas une ligne à journaliser : son `where` exclut l'égalité.
      if (avant === apres) {
        throw new AppelEchoue(nom, `changement ${rang} : palier inchangé (${avant})`);
      }
      return { joueurId, pseudo, avant, apres };
    });
  }
}

// ── le ménage ───────────────────────────────────────────────────────

/** `menage_oublier_les_abandons` (migration `0018`).
 *
 *  `jours` est relu dans la réponse plutôt que recopié depuis l'appel :
 *  c'est la base qui a le dernier mot sur la fenêtre qu'elle a comprise,
 *  et journaliser la valeur qu'on a DEMANDÉE alors qu'une autre a été
 *  appliquée serait un journal qui ment. */
export class MenageSupabase implements Menage {
  constructor(private readonly appeler: AppelSql) {}

  async oublierLesAbandons(jours?: number): Promise<MenageFait> {
    const nom = "menage_oublier_les_abandons";
    const recu = await this.appeler(nom, jours === undefined ? {} : { jours });
    if (typeof recu !== "object" || recu === null) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const c = recu as Record<string, unknown>;
    for (const champ of ["sujets", "lignes", "jours"] as const) {
      if (!entierPositif(c[champ])) {
        throw new AppelEchoue(
          nom,
          `${champ} : entier positif ou nul attendu, reçu ${JSON.stringify(c[champ])}`,
        );
      }
    }
    //  PLUS DE SUJETS QUE DE LIGNES EST IMPOSSIBLE : chaque sujet oublié
    //  a au moins une ligne de registre, c'est ce qui le rend visible.
    //  Le vérifier coûte une comparaison et attrape un échange de champs.
    if ((c.sujets as number) > (c.lignes as number)) {
      throw new AppelEchoue(
        nom,
        `${c.sujets} sujets pour ${c.lignes} lignes : impossible`,
      );
    }
    return {
      sujets: c.sujets as number,
      lignes: c.lignes as number,
      jours: c.jours as number,
    };
  }
}

/* ── Les RP — tâche 9 ─────────────────────────────────────────────── */

/*  DEUX APPELS, ET LA TRANSACTION EST DANS LA BASE. `relever_les_rp`
    écrit les sujets, efface ceux qui ont disparu et note les
    participants en une fois (0036) : trois appels PostgREST enchaînés
    laisseraient, à la première panne de réseau, une liste à moitié
    remplacée — et personne ne saurait laquelle.  */
export class RpSupabase implements RegistreDesRp {
  constructor(private readonly appeler: AppelSql) {}

  async joueursARelever(): Promise<readonly JoueurARelever[]> {
    const nom = "joueurs_a_relever";
    const recu = await this.appeler(nom, {});
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(nom, `liste attendue, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map((l) => {
      const c = l as Record<string, unknown>;
      if (typeof c.joueurId !== "string" || typeof c.pseudo !== "string") {
        throw new AppelEchoue(nom, `ligne illisible : ${JSON.stringify(l)}`);
      }
      return {
        joueurId: c.joueurId,
        forumUserId: Number(c.forumUserId),
        pseudo: c.pseudo,
      };
    });
  }

  async relever(
    joueurId: string,
    sujets: readonly SujetDUnJoueur[],
  ): Promise<{ readonly ecrits: number; readonly effaces: number }> {
    const nom = "relever_les_rp";
    const recu = await this.appeler(nom, { joueurId, sujets });
    if (typeof recu !== "object" || recu === null) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const c = recu as Record<string, unknown>;
    for (const champ of ["ecrits", "effaces"] as const) {
      if (!entierPositif(c[champ])) {
        throw new AppelEchoue(
          nom,
          `${champ} : entier positif ou nul attendu, reçu ${JSON.stringify(c[champ])}`,
        );
      }
    }
    //  PLUS D'ÉCRITS QUE DE SUJETS ENVOYÉS EST IMPOSSIBLE, et le
    //  vérifier coûte une comparaison : c'est ce qui attraperait une
    //  fonction qui écrirait pour quelqu'un d'autre.
    if ((c.ecrits as number) > sujets.length) {
      throw new AppelEchoue(
        nom,
        `${c.ecrits} écrits pour ${sujets.length} sujets envoyés : impossible`,
      );
    }
    return { ecrits: c.ecrits as number, effaces: c.effaces as number };
  }
}

/* ── Les pseudos — l'annuaire relu à chaque passage des RP ─────────── */

/** `renommer_les_joueurs` (migration `0042`).
 *
 *  UN SEUL APPEL POUR TOUS LES CHANGEMENTS : renommer un par un, c'est
 *  autant d'allers-retours que de membres renommés, et une panne au
 *  milieu laisse la moitié des noms d'hier et la moitié d'aujourd'hui.
 *
 *  LE COMPTE RENDU EST RELU COMME LES AUTRES, et il porte en plus une
 *  impossibilité à vérifier : la base ne peut pas avoir renommé plus de
 *  personnages qu'on ne lui en a envoyé. Au-delà, c'est qu'elle a
 *  touché quelqu'un qu'on ne lui a pas demandé — et un renommage de
 *  trop est un joueur qui perd ses RP. */
export class PseudosSupabase implements RegistreDesPseudos {
  constructor(private readonly appeler: AppelSql) {}

  async renommer(changements: readonly Renommage[]): Promise<number> {
    //  AUCUN CHANGEMENT, AUCUN APPEL. La couche application s'en charge
    //  déjà, mais un adaptateur qui envoie une liste vide au moindre
    //  passage ajoute 288 appels par jour pour rien.
    if (changements.length === 0) return 0;

    const nom = "renommer_les_joueurs";
    const recu = await this.appeler(nom, { changements });
    if (!entierPositif(recu)) {
      throw new AppelEchoue(
        nom,
        `entier positif ou nul attendu, reçu ${JSON.stringify(recu)}`,
      );
    }
    if (recu > changements.length) {
      throw new AppelEchoue(
        nom,
        `${recu} renommés pour ${changements.length} envoyés : impossible`,
      );
    }
    return recu;
  }
}

// ── les médailles ───────────────────────────────────────────────────

/** `balayer_les_medailles` et `medailles_sans_compteur` (migration
 *  `0073`).
 *
 *  Le balayage rend `{ joueurs, decernees, detail }`. **On relit
 *  `decernees` et `detail` et on exige qu'ils s'accordent** : une liste
 *  tronquée journaliserait trois médailles pour deux noms, et la
 *  prochaine personne qui cherche à qui la troisième est tombée ne
 *  trouverait rien. */
export class MedaillesSupabase implements Medailles {
  constructor(private readonly appeler: AppelSql) {}

  async balayer(): Promise<readonly MedailleDecernee[]> {
    const nom = "balayer_les_medailles";
    const recu = await this.appeler(nom, {});
    if (typeof recu !== "object" || recu === null) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const { decernees, detail } = recu as Record<string, unknown>;
    if (!Array.isArray(detail)) {
      throw new AppelEchoue(
        nom,
        `detail doit être une liste, reçu ${JSON.stringify(detail)}`,
      );
    }
    if (!entierPositif(decernees) || decernees !== detail.length) {
      throw new AppelEchoue(
        nom,
        `decernees et detail ne s'accordent pas : ${
          JSON.stringify(decernees)
        } contre ${detail.length}`,
      );
    }

    return detail.map((brut, rang) => {
      const d = brut as Record<string, unknown>;
      const { joueurId, medaille } = d;
      if (typeof joueurId !== "string" || joueurId === "") {
        throw new AppelEchoue(nom, `médaille ${rang} : joueurId illisible`);
      }
      if (typeof medaille !== "string" || medaille === "") {
        throw new AppelEchoue(nom, `médaille ${rang} : clef illisible`);
      }
      return { joueurId, medaille };
    });
  }

  async sansCompteur(): Promise<readonly string[]> {
    const nom = "medailles_sans_compteur";
    const recu = await this.appeler(nom, {});
    //  UN TABLEAU VIDE EST LA RÉPONSE ATTENDUE, et PostgreSQL le rend
    //  tel quel. Null n'en est pas une : ce serait « je n'ai pas
    //  regardé », ce qui est exactement ce que ce contrôle sert à
    //  éviter.
    if (!Array.isArray(recu)) {
      throw new AppelEchoue(nom, `liste attendue, reçu ${JSON.stringify(recu)}`);
    }
    return recu.map((m, rang) => {
      if (typeof m !== "string" || m === "") {
        throw new AppelEchoue(nom, `mesure ${rang} : nom illisible`);
      }
      return m;
    });
  }
}

// ── le staff ────────────────────────────────────────────────────────

/** `synchroniser_le_staff` (migration `0075`).
 *
 *  LA LISTE VIDE EST REFUSÉE DES DEUX CÔTÉS : ici parce qu'un appel
 *  inutile est un appel de trop, et dans la fonction SQL parce qu'une
 *  garde qui n'existe qu'en TypeScript ne protège pas la ligne de SQL
 *  tapée à la main. */
export class StaffSupabase implements Staff {
  constructor(private readonly appeler: AppelSql) {}

  async remplacer(
    gens: ReadonlyMap<number, string>,
  ): Promise<StaffSynchronise> {
    const nom = "synchroniser_le_staff";
    if (gens.size === 0) throw new AppelEchoue(nom, "liste vide");

    const recu = await this.appeler(nom, {
      membres: [...gens].map(([forumUserId, pseudo]) => ({
        forumUserId,
        pseudo,
      })),
    });
    if (typeof recu !== "object" || recu === null) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const { entres, sortis, total } = recu as Record<string, unknown>;
    const liste = (quoi: string, v: unknown): readonly string[] => {
      if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) {
        throw new AppelEchoue(nom, `${quoi} illisible : ${JSON.stringify(v)}`);
      }
      return v as string[];
    };
    if (!entierPositif(total)) {
      throw new AppelEchoue(nom, `total illisible : ${JSON.stringify(total)}`);
    }
    //  UN TOTAL À ZÉRO NE PEUT PAS ARRIVER : la fonction refuse la
    //  liste vide. S'il arrive quand même, quelque chose a vidé la
    //  table entre-temps, et il vaut mieux le crier.
    if (total === 0) throw new AppelEchoue(nom, "la table du staff est vide");
    return {
      entres: liste("entres", entres),
      sortis: liste("sortis", sortis),
      total,
    };
  }
}

// ── les visages retenus ─────────────────────────────────────────────

/** `suivre_les_presentations` (migration `0139`).
 *
 *  ELLE REÇOIT TOUT, à chaque passage : c'est l'absence d'une
 *  présentation qui dit qu'elle a été supprimée. Les règles — sept
 *  jours, premier arrivé, l'ancien gardé si le nouveau est pris — sont
 *  dans la fonction, et nulle part ici. */
export class VisagesSupabase implements RegistreDesVisages {
  constructor(private readonly appeler: AppelSql) {}

  async suivre(presentations: PresentationsDuForum): Promise<VisagesSuivis> {
    const nom = "suivre_les_presentations";
    //  `appeler` POSE DÉJÀ `{ p: … }`. L'emballer ici une seconde fois
    //  envoyait `{ p: { p: … } }`, et la base répondait LISTE_ABSENTE à
    //  chaque passage — 23 décembre, aucun visage retenu.
    const recu = await this.appeler(nom, presentations);
    if (typeof recu !== "object" || recu === null) {
      throw new AppelEchoue(nom, `objet attendu, reçu ${JSON.stringify(recu)}`);
    }
    const o = recu as Record<string, unknown>;
    const liste = (quoi: string): readonly string[] => {
      const v = o[quoi];
      if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) {
        throw new AppelEchoue(nom, `${quoi} illisible : ${JSON.stringify(v)}`);
      }
      return v as string[];
    };
    return {
      retenus: liste("retenus"),
      liberes: liste("liberes"),
      refuses: liste("refuses"),
    };
  }
}
