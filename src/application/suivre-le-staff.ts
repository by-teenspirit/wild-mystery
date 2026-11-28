// ════════════════════════════════════════════════════════════════════
//  src/application/suivre-le-staff.ts
//  Tâche 11 : qui a les droits, et d'où on le sait.
//
//  « Ça fonctionne en principe pour toutes les personnes qui font
//  partie du groupe "administrateur". » — 28 novembre 2026.
//
//  ── UNE SEULE SOURCE, ET C'EST LE FORUM ─────────────────────────────
//
//  La veille, la table `staff` était semée depuis `data/staff.json` :
//  quatre noms écrits à la main. Ça marchait, et ça avait le défaut de
//  toutes les listes doublées — le jour où quelqu'un entre ou part, le
//  forum le sait et le dépôt l'ignore, jusqu'à ce qu'on y pense.
//
//  Maintenant on lit `/g1-administrateurs`. Ajouter une personne au
//  groupe sur le forum lui donne ses droits au passage suivant ; l'en
//  retirer les lui reprend. Rien à redéployer.
//
//  ── CETTE TÂCHE DONNE ET RETIRE DES DROITS ──────────────────────────
//
//  C'est la seule du passage dont une panne peut EMPÊCHER quelqu'un de
//  travailler. D'où deux prudences, et pas une de plus :
//
//  · **une liste vide n'est jamais appliquée.** Le forum tombe, le
//    gabarit change, la page répond 200 avec un corps vide : on lirait
//    zéro administratrice et on retirerait ses droits à tout le monde,
//    en silence, à trois heures du matin. Une panne de lecture laisse
//    les droits en place. La base refuse aussi de son côté
//    (`LISTE_VIDE`), parce qu'une garde qui n'existe qu'ici ne protège
//    pas la ligne de SQL tapée à la main ;
//
//  · **tout changement est journalisé nommément.** Un droit qui
//    apparaît ou disparaît sans trace est un droit qu'on ne peut pas
//    auditer. `entres` et `sortis` portent les pseudos, pas un compte.
// ════════════════════════════════════════════════════════════════════

import type {
  JournalDeReleve,
  LecteurDesAdministrateurs,
  Staff,
  StaffSynchronise,
} from "./ports.ts";

export const TACHE = "staff";

export type PassageDuStaff = {
  readonly entres: readonly string[];
  readonly sortis: readonly string[];
  readonly total: number;
  readonly erreurs: readonly string[];
};

const RIEN: StaffSynchronise = { entres: [], sortis: [], total: 0 };

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class SuivreLeStaff {
  constructor(
    private readonly groupe: LecteurDesAdministrateurs,
    private readonly staff: Staff,
    private readonly journal: JournalDeReleve,
  ) {}

  async executer(): Promise<PassageDuStaff> {
    let vu: StaffSynchronise = RIEN;
    const erreurs: string[] = [];

    try {
      const gens = await this.groupe.administrateursDuForum();
      if (gens.size === 0) {
        //  ON NE L'APPLIQUE PAS. Voir l'en-tête : zéro administratrice
        //  est une panne de lecture, pas un forum sans staff.
        erreurs.push(
          "le groupe Administrateurs est revenu vide — droits laissés en place",
        );
      } else {
        vu = await this.staff.remplacer(gens);
      }
    } catch (e) {
      erreurs.push(`groupe Administrateurs : ${raison(e)}`);
    }

    //  LE NOMBRE NOTÉ EST CELUI DES CHANGEMENTS, pas celui des
    //  administratrices : un passage qui ne change rien doit se lire
    //  « 0 traité », comme les neuf autres tâches.
    await this.journal.noter(
      TACHE,
      vu.entres.length + vu.sortis.length,
      [
        ...erreurs,
        //  Pas une erreur : la seule trace qu'un changement de droits
        //  laisse. Le journal est l'endroit où on la cherchera.
        ...vu.entres.map((qui) => `entrée au staff : ${qui}`),
        ...vu.sortis.map((qui) => `sortie du staff : ${qui}`),
      ],
    );

    return { ...vu, erreurs };
  }
}
