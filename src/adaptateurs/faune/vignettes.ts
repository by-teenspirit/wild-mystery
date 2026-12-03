// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/vignettes.ts
//
//  `data/vignettes-objets.json`, lu une fois par passage de la relève.
//
//  ── POURQUOI PAS LA COUVERTURE DES SPRITES ──────────────────────────
//
//  Parce qu'elle pèse 615 Ko — 955 espèces, trois styles — et que la
//  relève en lirait trois lignes. C'est le raisonnement de
//  `src/application/sprite.ts`, mot pour mot : « charger une carte de
//  couverture de 955 entrées pour en lire deux coûterait un
//  aller-retour réseau par passage ». Le petit fichier est tiré de la
//  grande carte par `outils/vignettes-objets.py`, et le garde-fou
//  vérifie qu'ils disent la même chose.
//
//  ── UN ÉCHEC NE COÛTE QUE LES IMAGES ────────────────────────────────
//
//  La lecture rend `null` plutôt que de lever : le bilan s'écrit alors
//  sans vignettes, comme avant le 3 décembre. Un passage de relève qui
//  s'arrête parce qu'un fichier d'images n'a pas répondu ne clôturerait
//  aucun sujet — ce serait payer une décoration au prix du jeu.
// ════════════════════════════════════════════════════════════════════

import type { LecteurDeTexte } from "./fichiers.ts";
import {
  type CarteDesVignettes,
  lireLaCarteDesVignettes,
} from "../../application/vignette-objet.ts";

const FICHIER = "data/vignettes-objets.json";

export class VignettesEnFichiers {
  #lue: Promise<CarteDesVignettes | null> | null = null;

  constructor(
    private readonly lire: LecteurDeTexte,
    private readonly racine = "",
  ) {}

  /** La promesse est gardée, pas son résultat : deux clôtures dans le
   *  même passage ne lancent qu'une lecture. C'est la règle de
   *  `ButinEnFichiers`, et pour la même raison. */
  carte(): Promise<CarteDesVignettes | null> {
    if (this.#lue === null) this.#lue = this.#charger();
    return this.#lue;
  }

  async #charger(): Promise<CarteDesVignettes | null> {
    try {
      return lireLaCarteDesVignettes(JSON.parse(await this.lire(this.racine + FICHIER)));
    } catch {
      return null;
    }
  }
}
