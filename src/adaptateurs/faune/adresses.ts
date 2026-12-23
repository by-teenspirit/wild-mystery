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
import {
  adresseDeLOeuf,
  adresseDesPokedollars,
  type AdresseDUnObjet,
  composerLesAdresses,
} from "../../application/vignette-objet.ts";
import type { VignettesEnFichiers } from "./vignettes.ts";

export class AdressesEnFichiers implements AdressesDObjets {
  #compose: Promise<AdresseDUnObjet | null> | null = null;

  /** Pourquoi la composition n'a pas abouti, s'il y a lieu.
   *
   *  ── TROIS SILENCES SUPERPOSÉS, 17 DÉCEMBRE ─────────────────────
   *
   *  « Quand la fouille passe, on peut avoir les sprites de ce qu'on
   *  trouve ? » Le code en pose un depuis le 11 décembre — pour un
   *  objet, un morceau ou un fossile. Deux fouilles d'affilée en
   *  avaient trouvé un, et les deux messages sont partis sans image.
   *
   *  RIEN NE L'AVAIT DIT, parce que trois filets avalaient le motif :
   *  les deux `catch` de `#charger` ci-dessous, et le `try` de
   *  `PosterLesFouilles` autour de `composer()`. Chacun est défendable
   *  seul — « un message sans sprite vaut mieux qu'une fouille qui
   *  reste en file » — et ensemble ils transforment une panne en
   *  absence d'image que personne ne remarque.
   *
   *  LE CHOIX RESTE LE MÊME : on poste sans image. Mais on dit
   *  pourquoi, et le journal de la relève porte la phrase. */
  #motifs: readonly string[] = [];

  get motifs(): readonly string[] {
    return this.#motifs;
  }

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

  /** Aucune lecture, aucun réseau : le dessin est dans le dépôt. */
  pokedollars(): string | null {
    return adresseDesPokedollars(this.racineDuDepot);
  }

  /** Aucune lecture non plus : le dessin de l'œuf est dans le dépôt. */
  oeuf(): string | null {
    return adresseDeLOeuf(this.racineDuDepot);
  }

  async #charger(): Promise<AdresseDUnObjet | null> {
    //  LES DEUX LECTURES EN PARALLÈLE : elles sont indépendantes, et
    //  en série elles ajouteraient un aller-retour à chaque passage.
    //  `catch` par lecture, pas autour des deux : un fichier illisible
    //  ne doit pas emporter l'autre.
    const motifs: string[] = [];
    const [carte, table] = await Promise.all([
      this.vignettes.carte().catch((e: unknown) => {
        motifs.push(`vignettes des objets : ${(e as Error).message}`);
        return null;
      }),
      this.fossiles.fossiles().catch((e: unknown) => {
        motifs.push(`table des fossiles : ${(e as Error).message}`);
        return null;
      }),
    ]);
    this.#motifs = motifs;
    if (carte === null && table === null) {
      //  LES DEUX SONT TOMBÉES : il n'y aura d'image pour rien. Si
      //  aucune n'a jeté, les deux fichiers se lisent et se sont rendus
      //  vides — ce qui est une panne aussi, et d'un autre genre.
      if (motifs.length === 0) {
        this.#motifs = [
          "les deux sources se lisent mais ne donnent aucune adresse " +
          `(racine « ${this.racineDuDepot} »)`,
        ];
      }
      return null;
    }
    return composerLesAdresses(carte, table, this.racineDuDepot);
  }
}
