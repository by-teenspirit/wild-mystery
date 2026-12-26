//  ── LA TABLE DES TYPES, POSÉE DANS L'ANNEXE ─────────────────────────
//
//  Un seul nœud : `<div data-wm-table-des-types>`, dans
//  `annexe-combat-et-progression`. Tant que ce module n'a pas tourné,
//  le texte écrit dans la page reste entier — il dit la même chose en
//  moins pratique.
//
//  POURQUOI LE JS PLUTÔT QUE LA PAGE. Dix-huit sur dix-huit font 324
//  cases : écrites à la main, c'est vingt-six mille caractères dans une
//  page qui en tient cent vingt-huit mille, et surtout une copie de
//  `data/types.json` qui dériverait du fichier au premier correctif.
//  Ici la page porte une ancre, et la matrice vient des données.
//
//  LA GRILLE EST EN FLEXBOX — la règle de la maquette. Un lecteur
//  d'écran n'y verrait donc ni ligne ni colonne, et annoncerait « 2 »
//  tout seul. Les rôles ARIA le lui disent : `table`, `row`,
//  `columnheader`, `rowheader`, `cell`, et chaque case porte sa phrase
//  en `aria-label`. C'est la seule façon de garder le flexbox sans
//  perdre ce qu'un vrai tableau aurait annoncé.
//
//  COUVERT PAR : outils/types.mjs — la géométrie (le cadre défile, la
//  page non, le flanc reste collé) et les 324 phrases se mesurent dans
//  un vrai navigateur, à 320, 480 et 1280 px. La matrice elle-même est
//  éprouvée dans `src/navigateur/table-des-types.test.ts`.

import {
  type Case,
  lireLaTableDesTypes,
  type Rangee,
  type TableDesTypes,
} from "../../navigateur/table-des-types.ts";

export interface ReglagesDeLaTableDesTypes {
  readonly doc: Document;
  /** La racine des données, barre finale comprise. `null` quand on n'a
   *  pas su situer le script : il n'y a alors rien à chercher, et le
   *  paragraphe écrit dans la page reste la seule chose à lire. */
  readonly racine: string | null;
  readonly chercher?: typeof fetch;
}

function element(
  doc: Document,
  balise: string,
  classe: string,
  texte?: string,
): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** La classe d'une case, par ce qu'elle vaut. */
function classeDeLaCase(c: Case): string {
  if (c.multiplicateur === 0) return "wm-types__case wm-types__case--nul";
  if (c.multiplicateur === 0.5) return "wm-types__case wm-types__case--faible";
  if (c.multiplicateur === 2) return "wm-types__case wm-types__case--fort";
  return "wm-types__case";
}

/** L'abrégé d'un nom pour l'en-tête de colonne : « Ténèbres » → « Tén ».
 *
 *  Trois lettres, parce que dix-huit colonnes de nom entier ne tiennent
 *  à aucune largeur. Le nom entier reste dans `aria-label` et dans
 *  `title`, donc rien ne se perd — ni à l'oreille, ni au survol.
 */
const abrege = (nom: string): string => nom.slice(0, 3);

function dessinerLEntete(doc: Document, t: TableDesTypes): HTMLElement {
  const ligne = element(doc, "div", "wm-types__rangee wm-types__rangee--tete");
  ligne.setAttribute("role", "row");

  const coin = element(doc, "span", "wm-types__coin", "Attaque ╲ Défense");
  coin.setAttribute("role", "columnheader");
  ligne.append(coin);

  t.types.forEach((type, i) => {
    const nom = t.noms[i];
    const tete = element(doc, "span", `wm-types__tete wm-types__tete--${type}`, abrege(nom));
    tete.setAttribute("role", "columnheader");
    tete.setAttribute("aria-label", nom);
    tete.setAttribute("title", nom);
    ligne.append(tete);
  });
  return ligne;
}

function dessinerLaRangee(doc: Document, r: Rangee): HTMLElement {
  const ligne = element(doc, "div", "wm-types__rangee");
  ligne.setAttribute("role", "row");

  const tete = element(doc, "span", `wm-types__flanc wm-types__flanc--${r.attaque}`, r.nom);
  tete.setAttribute("role", "rowheader");
  ligne.append(tete);

  for (const c of r.cases) {
    const case_ = element(doc, "span", classeDeLaCase(c), c.marque);
    case_.setAttribute("role", "cell");
    case_.setAttribute("aria-label", c.libelle);
    case_.setAttribute("title", c.libelle);
    ligne.append(case_);
  }
  return ligne;
}

/** La grille entière, prête à poser. Exportée pour l'épreuve. */
export function dessinerLaTableDesTypes(doc: Document, t: TableDesTypes): HTMLElement {
  const grille = element(doc, "div", "wm-types__grille");
  grille.setAttribute("role", "table");
  grille.setAttribute(
    "aria-label",
    "Efficacité des types : la ligne attaque, la colonne encaisse",
  );
  grille.append(dessinerLEntete(doc, t));
  for (const r of t.rangees) grille.append(dessinerLaRangee(doc, r));

  const cadre = element(doc, "div", "wm-types");
  cadre.append(grille);
  return cadre;
}

/** Ce que disent les couleurs, au-dessus de la grille : le paragraphe
 *  de la page, qui l'expliquait, s'en va quand elle arrive. */
function dessinerLaLegende(doc: Document): HTMLElement {
  const legende = element(doc, "p", "wm-types__legende");
  for (
    const [ton, marque, dit] of [
      ["fort", "×2", "dégâts doublés"],
      ["faible", "×½", "dégâts réduits de moitié"],
      ["nul", "×0", "aucun dégât"],
      ["neutre", "", "neutre"],
    ]
  ) {
    const un = element(doc, "span", "");
    const puce = element(doc, "b", `wm-types__puce wm-types__puce--${ton}`, marque);
    un.append(puce, dit);
    legende.append(un);
  }
  return legende;
}

/** Pose la table dans l'annexe. `false` quand il n'y a rien à poser —
 *  les treize autres annexes ne portent pas l'ancre, et c'est le cas
 *  normal, pas une panne. */
export async function poserLaTableDesTypes(
  r: ReglagesDeLaTableDesTypes,
): Promise<boolean> {
  const hote = r.doc.querySelector<HTMLElement>("[data-wm-table-des-types]");
  if (hote === null || r.racine === null) return false;

  const chercher = r.chercher ?? fetch;
  const reponse = await chercher(`${r.racine}types.json`, { credentials: "omit" })
    .catch(() => null);
  if (reponse === null || !reponse.ok) return false;

  const brut = await reponse.json().catch(() => null);
  const table = lireLaTableDesTypes(brut);
  if (table === null) return false;

  //  LE TEXTE ÉCRIT S'EN VA SEULEMENT MAINTENANT. Tant que la lecture
  //  pouvait échouer, il restait la seule chose à lire.
  hote.textContent = "";
  hote.append(dessinerLaLegende(r.doc), dessinerLaTableDesTypes(r.doc, table));
  return true;
}
