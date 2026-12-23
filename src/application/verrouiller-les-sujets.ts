// ════════════════════════════════════════════════════════════════════
//  src/application/verrouiller-les-sujets.ts
//
//  Après le bilan, le sujet se ferme.
//
//  « Faudra verrouiller le sujet quand il est clôturé » — 23 décembre,
//  sur /t1033 : Jake avait reposté `[cloture]` sous le bilan, dans un
//  sujet resté ouvert. « Et au mieux, ajouter un tag pour qu'on le
//  déplace nous-mêmes, et afficher ça dans le panneau staff. »
//
//  ── DEUX GESTES, DANS CET ORDRE ─────────────────────────────────────
//
//  1. « [Clôturé] » devant le titre. C'est le tag que le staff cherche
//     dans la liste des sujets pour les ranger.
//  2. Le verrou. En dernier : un titre se change encore dans un sujet
//     verrouillé, mais un verrou raté laisse au moins le titre qui dit
//     au staff de passer.
//
//  ── APRÈS LE BILAN, JAMAIS AVANT ────────────────────────────────────
//
//  La file ne rend que des sujets dont le bilan est posté (0143). Un
//  sujet verrouillé avant son bilan ne pourrait plus le recevoir.
//
//  ── CE QUI RATE SE REPREND, PUIS SE MONTRE ──────────────────────────
//
//  Un échec se compte et le sujet reste dans la file ; au dixième, la
//  base ne le rend plus, et le panneau du staff montre l'erreur. C'est
//  la même forme que les bilans, pour la même raison : un geste qui ne
//  passera jamais ne doit pas tourner en silence.
// ════════════════════════════════════════════════════════════════════

import type { JournalDeReleve, ModerateurSurForum, VerrousEnAttente } from "./ports.ts";

export const TACHE = "verrous";

/** Ce qui précède le titre d'un sujet clos. */
export const MARQUE_DE_CLOTURE = "[Clôturé]";

/** Le titre marqué, ou le même s'il l'est déjà.
 *
 *  LA MARQUE SE RECONNAÎT SANS L'ACCENT ET SANS LA CASSE : un staff qui
 *  a tapé « [cloturé] » à la main ne doit pas en recevoir une seconde. */
export function titreMarque(titre: string, marque = MARQUE_DE_CLOTURE): string {
  const propre = titre.trim();
  const sansAccent = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr-FR");
  if (sansAccent(propre).startsWith(sansAccent(marque))) return propre;
  return `${marque} ${propre}`.trim();
}

export type Verrous = {
  readonly verrouilles: readonly number[];
  readonly erreurs: readonly string[];
};

function raison(e: unknown): string {
  return e instanceof Error ? `${e.name} : ${e.message}` : String(e);
}

export class VerrouillerLesSujets {
  constructor(
    private readonly file: VerrousEnAttente,
    private readonly forum: ModerateurSurForum,
    private readonly journal: JournalDeReleve,
    private readonly combien = 10,
  ) {}

  async executer(): Promise<Verrous> {
    const verrouilles: number[] = [];
    const erreurs: string[] = [];

    for (const s of await this.file.aVerrouiller(this.combien)) {
      try {
        await this.forum.marquerLeTitre(s.sujetId, s.messageId, MARQUE_DE_CLOTURE);
        await this.forum.verrouiller(s.sujetId);
        await this.file.verrouille(s.sujetId);
        verrouilles.push(s.sujetId);
      } catch (e) {
        const essais = await this.file.echoue(s.sujetId, raison(e));
        erreurs.push(`verrou du sujet ${s.sujetId} (essai ${essais}) : ${raison(e)}`);
      }
    }

    await this.journal.noter(TACHE, verrouilles.length, erreurs);
    return { verrouilles, erreurs };
  }
}
