// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/laboratoires.ts
//
//  Les laboratoires de fossiles, lus dans `data/laboratoires.json` :
//  les sujets où la relève va chercher les paniers d'analyse.
//
//  ── POURQUOI UN FICHIER, ET PAS `99` DANS LE CODE ───────────────────
//
//  C'est l'argument de `comptoirs.ts`, et il vaut mot pour mot ici : un
//  secret demanderait d'en poser un de plus et de le changer dans une
//  interface web ; une constante demanderait un déploiement ; un
//  fichier du dépôt se relit, se versionne, et se corrige en poussant.
//
//  Et c'est la cohérence avec le module côté navigateur, qui se
//  reconnaît à `.wm-fossiles` et jamais à `t99` : aucun identifiant de
//  sujet n'est écrit en dur, nulle part.
//
//  ── PAS DE `forumId`, ET C'EST UNE DIFFÉRENCE QUI SE MÉRITE ─────────
//
//  Un comptoir de boutique en porte un, parce que son curseur de
//  lecture est tenu PAR FORUM (`releve_suivi`) : deux comptoirs dans un
//  même forum se voleraient leur curseur, et `comptoirs.ts` l'interdit
//  pour cette raison.
//
//  Le laboratoire a le sien, tenu PAR SUJET (`releve_sujet_suivi`,
//  migration 0117). Deux laboratoires dans le même forum ne se gênent
//  donc pas — c'est exactement ce que cette migration a acheté, et
//  demander un `forumId` ici recréerait la contrainte qu'elle a levée.
//
//  ── ON REFUSE PLUTÔT QUE DE DEVINER ────────────────────────────────
//
//  Un `sujetId` manquant ou à zéro ferait lire le sujet 0 : la relève
//  trouverait zéro panier, avancerait un curseur qui ne sert à rien, et
//  ne dirait rien. Les joueurs attendraient une réponse qui ne vient
//  pas, et le journal serait vert. D'où un refus nommé, à la lecture.
// ════════════════════════════════════════════════════════════════════

import { DonneesIllisibles, type LecteurDeTexte } from "./fichiers.ts";

const FICHIER = "data/laboratoires.json";

/** Un sujet où les joueurs posent leurs paniers d'analyse. */
export type Laboratoire = {
  readonly sujetId: number;
};

/** Relit la liste. Exportée pour être testée sans réseau : c'est la
 *  seule partie de ce fichier qui contient une décision. */
export function laboratoiresDepuis(
  texte: string,
  ou = FICHIER,
): readonly Laboratoire[] {
  let brut: unknown;
  try {
    brut = JSON.parse(texte);
  } catch (e) {
    throw new DonneesIllisibles(ou, `JSON illisible — ${(e as Error).message}`);
  }
  const liste = (brut as { laboratoires?: unknown })?.laboratoires;
  if (!Array.isArray(liste)) {
    throw new DonneesIllisibles(ou, "« laboratoires » doit être un tableau");
  }

  const sortie: Laboratoire[] = [];
  const vus = new Set<number>();
  for (const [i, l] of liste.entries()) {
    const ligne = `laboratoires[${i}]`;
    if (l === null || typeof l !== "object") {
      throw new DonneesIllisibles(ou, `${ligne} : objet attendu`);
    }
    const sujetId = (l as Record<string, unknown>).sujetId;
    if (
      typeof sujetId !== "number" || !Number.isInteger(sujetId) || sujetId <= 0
    ) {
      throw new DonneesIllisibles(
        ou,
        `${ligne}.sujetId : entier positif attendu, reçu ${JSON.stringify(sujetId)}`,
      );
    }
    //  LE MÊME SUJET DEUX FOIS SERAIT LU DEUX FOIS DANS LE PASSAGE. La
    //  mise en file est idempotente — clef `(message_id, rang)` de la
    //  0116 —, donc rien ne casserait ; mais le second tour avancerait
    //  un curseur déjà avancé, et le bilan compterait les demandes en
    //  double. Un journal qui ment est une panne qu'on cherche ailleurs.
    if (vus.has(sujetId)) {
      throw new DonneesIllisibles(ou, `${ligne} : le sujet ${sujetId} est en double`);
    }
    vus.add(sujetId);
    sortie.push({ sujetId });
  }
  return sortie;
}

/** Les laboratoires, lus une fois et gardés : le fichier ne change pas
 *  en cours de passage.
 *
 *  C'EST LA PROMESSE QU'ON GARDE, PAS SON RÉSULTAT, et c'est la
 *  différence entre « lu une fois » et « lu une fois si personne ne
 *  demande en même temps ». Garder le résultat laisse trois appels
 *  simultanés voir `null` tous les trois et partir chacun chercher le
 *  fichier. Écrit comme ça d'abord, et le test l'a dit tout de suite :
 *  trois requêtes au lieu d'une. C'est la règle de
 *  `VignettesEnFichiers`, de `FossilesEnFichiers` et de
 *  `ButinEnFichiers` — `ComptoirsEnFichiers` était le seul à ne pas
 *  l'avoir, et il l'a maintenant. */
export class LaboratoiresEnFichiers {
  #lus: Promise<readonly Laboratoire[]> | null = null;

  constructor(
    private readonly lire: LecteurDeTexte,
    private readonly racine = "",
  ) {}

  laboratoires(): Promise<readonly Laboratoire[]> {
    if (this.#lus === null) this.#lus = this.#charger();
    return this.#lus;
  }

  async #charger(): Promise<readonly Laboratoire[]> {
    return laboratoiresDepuis(await this.lire(this.racine + FICHIER), FICHIER);
  }
}
