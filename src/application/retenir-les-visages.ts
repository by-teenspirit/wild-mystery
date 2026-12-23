// ════════════════════════════════════════════════════════════════════
//  src/application/retenir-les-visages.ts
//  Tâche 12 : le faceclaim d'une présentation postée se retient.
//
//  « Désormais, quand quelqu'un poste sa présentation, j'aimerai mettre
//  en place la réservation automatique de son faceclaim. » —
//  23 décembre 2026.
//
//  ── ELLE RELIT TOUT, À CHAQUE PASSAGE ───────────────────────────────
//
//  Une fiche modifiée ne change pas de dernier message : aucun curseur
//  ne la verrait bouger. Et une fiche supprimée ne se signale pas, elle
//  manque. On relit donc toutes les présentations EN ATTENTE. Elles sont
//  quelques-unes à la fois ; les validées ne sont que comptées.
//
//  ── ELLE NE DÉCIDE RIEN ─────────────────────────────────────────────
//
//  Sept jours, premier arrivé, ancien gardé si le nouveau est pris :
//  tout est dans la 0139, en une transaction. Deux passages qui se
//  croisent ne peuvent pas donner le même visage à deux personnes.
//
//  ── UNE LECTURE RATÉE N'EFFACE RIEN ─────────────────────────────────
//
//  Le lecteur lève s'il n'a pas pu lire la section. On note, et on ne
//  touche pas à la base : appliquer une liste vide libérerait tous les
//  visages du forum.
// ════════════════════════════════════════════════════════════════════

import type {
  JournalDeReleve,
  LecteurDesPresentations,
  RegistreDesVisages,
  VisagesSuivis,
} from "./ports.ts";

export const TACHE = "visages";

export type PassageDesVisages = VisagesSuivis & {
  readonly presentations: number;
  readonly erreurs: readonly string[];
};

const RIEN: VisagesSuivis = { retenus: [], liberes: [], refuses: [] };

export class RetenirLesVisages {
  constructor(
    private readonly forum: LecteurDesPresentations,
    private readonly registre: RegistreDesVisages,
    private readonly journal: JournalDeReleve,
  ) {}

  async executer(): Promise<PassageDesVisages> {
    let vu = RIEN;
    let presentations = 0;
    const erreurs: string[] = [];

    try {
      const lues = await this.forum.presentationsDuForum();
      presentations = lues.enCours.length;
      vu = await this.registre.suivre(lues);
      erreurs.push(...lues.illisibles.map((t) => `présentation t${t} illisible`));
    } catch (e) {
      erreurs.push(`présentations : ${e instanceof Error ? e.message : String(e)}`);
    }

    await this.journal.noter(TACHE, vu.retenus.length + vu.liberes.length, [
      ...erreurs,
      ...vu.retenus.map((v) => `visage retenu : ${v}`),
      ...vu.liberes.map((v) => `visage libéré : ${v}`),
      ...vu.refuses.map((v) => `visage déjà pris : ${v}`),
    ]);
    return { ...vu, presentations, erreurs };
  }
}
