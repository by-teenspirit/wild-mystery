//  ── LA TABLE DES TYPES ──────────────────────────────────────────────
//
//  Lit `data/types.json` et en tire la matrice que l'annexe affiche :
//  dix-huit lignes d'attaque, dix-huit colonnes de défense.
//
//  Trois décisions, et la raison de chacune.
//
//  1. ON NE RECOPIE PAS LES NOMS. `nomDuType` existe déjà dans
//     `marche.ts` : une deuxième table des dix-huit noms accentués
//     dériverait de la première au premier type renommé.
//
//  2. LE MULTIPLICATEUR ABSENT VAUT 1. C'est la convention du fichier
//     (« Une paire ABSENTE vaut 1 »), pas une tolérance : les 204
//     paires neutres ne sont pas rangées, et les lire comme un trou
//     ferait un tableau vide.
//
//  3. CHAQUE CASE PORTE SA PHRASE. `libelle` dit « Feu contre Plante :
//     ×2 » en toutes lettres. Le balisage est en flexbox — la règle de
//     la maquette — et un lecteur d'écran n'y voit donc aucune ligne
//     ni aucune colonne : sans cette phrase, il annonce « 2 » tout
//     seul, ce qui ne veut rien dire. C'est la phrase qui porte
//     l'information que la grille porte à l'œil.

import { nomDuType } from "./marche.ts";

/** Les dix-huit noms à plat, dans l'ordre du fichier. */
export type NomDeType = string;

export interface Case {
  readonly attaque: NomDeType;
  readonly defenseur: NomDeType;
  /** 0, 0.5, 1 ou 2 — ce que le fichier range, 1 quand il ne range rien. */
  readonly multiplicateur: number;
  /** « ×2 », « ×½ », « ×0 » ; vide quand c'est neutre. */
  readonly marque: string;
  /** « Feu contre Plante : ×2 » — pour les lecteurs d'écran. */
  readonly libelle: string;
}

export interface Rangee {
  readonly attaque: NomDeType;
  readonly nom: string;
  readonly cases: readonly Case[];
}

export interface TableDesTypes {
  readonly types: readonly NomDeType[];
  readonly noms: readonly string[];
  readonly rangees: readonly Rangee[];
}

/** « ×2 », « ×½ », « ×0 », et rien du tout pour le neutre. */
export function marqueDe(multiplicateur: number): string {
  if (multiplicateur === 0) return "×0";
  if (multiplicateur === 0.5) return "×½";
  if (multiplicateur === 2) return "×2";
  return "";
}

/** « Feu contre Plante : ×2 » — « neutre » quand la paire vaut 1. */
export function libelleDe(
  attaque: NomDeType,
  defenseur: NomDeType,
  multiplicateur: number,
): string {
  const marque = marqueDe(multiplicateur);
  const contre = `${nomDuType(attaque)} contre ${nomDuType(defenseur)}`;
  return marque === "" ? `${contre} : neutre` : `${contre} : ${marque}`;
}

const estUnObjet = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Le multiplicateur d'une paire, 1 quand le fichier ne la range pas.
 *
 *  Une valeur qui n'est pas un nombre fini est lue comme neutre plutôt
 *  que propagée : une case fausse vaut mieux qu'un tableau qui casse.
 */
function multiplicateurDe(
  efficacite: Record<string, unknown>,
  attaque: NomDeType,
  defenseur: NomDeType,
): number {
  const ligne = efficacite[attaque];
  if (!estUnObjet(ligne)) return 1;
  const brut = ligne[defenseur];
  return typeof brut === "number" && Number.isFinite(brut) ? brut : 1;
}

/** `data/types.json` → la matrice, ou `null` si le fichier ne porte pas
 *  ce qu'on attend. Le refus est net : l'annexe garde alors le texte
 *  écrit en dur, qui dit la même chose en moins pratique. */
export function lireLaTableDesTypes(brut: unknown): TableDesTypes | null {
  if (!estUnObjet(brut)) return null;
  const { types, efficacite } = brut;
  if (!Array.isArray(types) || !estUnObjet(efficacite)) return null;

  const noms = types.filter((t): t is string => typeof t === "string");
  if (noms.length === 0) return null;

  const rangees = noms.map((attaque) => ({
    attaque,
    nom: nomDuType(attaque),
    cases: noms.map((defenseur) => {
      const multiplicateur = multiplicateurDe(efficacite, attaque, defenseur);
      return {
        attaque,
        defenseur,
        multiplicateur,
        marque: marqueDe(multiplicateur),
        libelle: libelleDe(attaque, defenseur, multiplicateur),
      };
    }),
  }));

  return { types: noms, noms: noms.map(nomDuType), rangees };
}

/** Ce que donne une attaque contre un Pokémon entier, du plus fort au
 *  plus faible. `types` est vide quand rien ne tombe dans la rangée. */
export type RangeeContre = {
  readonly multiplicateur: number;
  readonly marque: string;
  readonly dit: string;
  readonly types: readonly { readonly type: NomDeType; readonly nom: string }[];
};

const CONTRE: readonly (readonly [number, string, string])[] = [
  [4, "×4", "dégâts quadruplés"],
  [2, "×2", "dégâts doublés"],
  [0.5, "×½", "réduits de moitié"],
  [0.25, "×¼", "divisés par quatre"],
  [0, "×0", "aucun dégât"],
];

/** Les attaques qui comptent contre un ou deux types.
 *
 *  LES DEUX TYPES SE MULTIPLIENT, comme `efficacite` dans le domaine :
 *  Eau contre Roche et Sol, deux fois deux. Le même type choisi deux
 *  fois n'en fait qu'un. */
export function contreCesTypes(
  table: TableDesTypes,
  premier: NomDeType,
  second: NomDeType | null,
): RangeeContre[] {
  const colonnes = [...new Set(second === null ? [premier] : [premier, second])]
    .map((t) => table.types.indexOf(t));
  const facteurs = table.rangees.map((r) =>
    colonnes.reduce((f, i) => f * (r.cases[i]?.multiplicateur ?? 1), 1)
  );
  return CONTRE.map(([multiplicateur, marque, dit]) => ({
    multiplicateur,
    marque,
    dit,
    types: table.rangees
      .filter((_, i) => facteurs[i] === multiplicateur)
      .map((r) => ({ type: r.attaque, nom: r.nom })),
  }));
}
