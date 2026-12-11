// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/faune/adresses.ts
//
//  Le composeur d'adresses d'images de la relève : les deux sources
//  réunies, lues une fois par passage.
//
//  ── POURQUOI CET ADAPTATEUR EXISTE ──────────────────────────────────
//
//  « Affiche les sprites de ce qu'on trouve au sol » — 11 décembre.
//  Fait le jour même, et faux pour deux des cinq issues : le fossile
//  entier et son morceau n'affichaient rien, parce que leurs images ne
//  sont pas chez PokéAPI. Ce sont celles de Callista, dans
//  `img/fossiles/`, et c'est tranché depuis le 7 décembre pour la
//  planche de t99.
//
//  La décision de savoir OÙ vit l'image d'un objet appartient donc à
//  cette couche, pas à la tâche de publication : c'est ici qu'on sait
//  qu'il y a deux bases, et c'est ici que vivent les deux lecteurs.
//
//  ── UN ÉCHEC NE COÛTE QUE LES IMAGES ────────────────────────────────
//
//  Les deux lectures rendent `null` plutôt que de lever, chacune de son
//  côté : sans le catalogue on garde les fossiles, sans les fossiles on
//  garde le catalogue, et sans les deux le message part sans image.
//  Une fouille qui resterait en file parce qu'un sprite manque serait
//  le défaut du 3 décembre repris par l'autre bout.
// ════════════════════════════════════════════════════════════════════

import type { AdressesDObjets, TableDesFossiles } from "../../application/ports.ts";
import { type AdresseDUnObjet, composerLesAdresses } from "../../application/vignette-objet.ts";
import type { VignettesEnFichiers } from "./vignettes.ts";

export class AdressesEnFichiers implements AdressesDObjets {
  #compose: Promise<AdresseDUnObjet | null> | null = null;

  constructor(
    private readonly vignettes: VignettesEnFichiers,
    private readonly fossiles: TableDesFossiles,
    private readonly racineDuDepot: string,
  ) {}

  /** La promesse est gardée, pas son résultat : la règle de
   *  `VignettesEnFichiers` et de `ButinEnFichiers`, pour la même
   *  raison — deux appels dans le même passage ne lancent qu'une
   *  lecture. */
  composer(): Promise<AdresseDUnObjet | null> {
    if (this.#compose === null) this.#compose = this.#charger();
    return this.#compose;
  }

  async #charger(): Promise<AdresseDUnObjet | null> {
    //  LES DEUX LECTURES EN PARALLÈLE : elles sont indépendantes, et
    //  en série elles ajouteraient un aller-retour à chaque passage.
    //  `catch` par lecture, pas autour des deux : un fichier illisible
    //  ne doit pas emporter l'autre.
    const [carte, table] = await Promise.all([
      this.vignettes.carte().catch(() => null),
      this.fossiles.fossiles().catch(() => null),
    ]);
    if (carte === null && table === null) return null;
    return composerLesAdresses(carte, table, this.racineDuDepot);
  }
}
