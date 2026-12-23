// ════════════════════════════════════════════════════════════════════
//  src/navigateur/sac-de-jeu.ts
//
//  Le sac comme un inventaire de jeu : ce que la grille, les onglets,
//  la légende et la jauge de la fiche ont à savoir, sans le DOM.
//
//  « J'aimerai améliorer l'affichage du sac » — 23 décembre, avec
//  quatre captures d'inventaires de jeux. Elle a choisi la piste F du
//  canvas « Mon sac » : la grille de jeu (cases vides dessinées jusqu'au
//  bout, onglets de poche, argent, légende) avec des cases NOMMÉES et
//  une fiche qui garde sa place. « T'es pas obligé de mettre en bleu et
//  changer la typo », « t'es pas obligé d'utiliser les mêmes touches que
//  sur les jeux » : le style reste celui du carnet, et le pied de la
//  grille dit ce qu'on fait à la souris, pas sur une manette.
// ════════════════════════════════════════════════════════════════════

import { chiffre, FAMILLES_DU_SAC, type SectionDuSac } from "./carnet.ts";
import { type Engagement, libres, manquera } from "./engagements.ts";

/** Un onglet de poche, au-dessus de la grille. */
export type OngletDuSac = {
  readonly cle: string;
  readonly mot: string;
  readonly n: number;
};

export const TOUT = "tout";

/** Le mot court de chaque poche, pour l'onglet. Le titre long reste
 *  celui de la fiche (« Pour attraper »). */
const MOTS: Readonly<Record<string, string>> = {
  ball: "Attraper",
  soin: "Soigner",
  statut: "Statuts",
  rappel: "Ranimer",
  evolution: "Cailloux",
  tenu: "À tenir",
  ct: "CT",
  fossile: "Fossiles",
  inconnu: "Hors catalogue",
};

/** Les onglets : « Tout », puis chaque poche du jeu dans l'ordre des
 *  familles, MÊME VIDE.
 *
 *  UNE POCHE VIDE RESTE UN ONGLET, grisé : c'est ce que font les jeux,
 *  et c'est ce qui dit au joueur qu'une poche « CT » existe avant qu'il
 *  en ait une. « Hors catalogue » n'apparaît que s'il y a quelque chose
 *  dedans — ce n'est pas une poche du jeu, c'est un filet. */
export function ongletsDuSac(sections: readonly SectionDuSac[]): OngletDuSac[] {
  const combien = (famille: string): number =>
    sections.find((s) => s.famille === famille)?.lignes.length ?? 0;
  const total = sections.reduce((n, s) => n + s.lignes.length, 0);
  const onglets: OngletDuSac[] = [{ cle: TOUT, mot: "Tout", n: total }];
  for (const { famille } of FAMILLES_DU_SAC) {
    onglets.push({ cle: famille, mot: MOTS[famille] ?? famille, n: combien(famille) });
  }
  const inconnus = combien("inconnu");
  if (inconnus > 0) onglets.push({ cle: "inconnu", mot: MOTS.inconnu, n: inconnus });
  return onglets;
}

/** Les objets d'un onglet, dans l'ordre des poches puis des noms. */
export function lignesDeLOnglet(
  sections: readonly SectionDuSac[],
  cle: string,
): SectionDuSac["lignes"] {
  return sections
    .filter((s) => cle === TOUT || s.famille === cle)
    .flatMap((s) => s.lignes.map((l) => ({ ...l })));
}

/** L'onglet voisin, en sautant les poches vides : une flèche qui mène
 *  à une poche vide ne mène à rien. Le tour reboucle, comme dans les
 *  jeux. Sans voisin plein, on reste où on est. */
export function ongletVoisin(
  onglets: readonly OngletDuSac[],
  cle: string,
  sens: 1 | -1,
): string {
  const ici = Math.max(0, onglets.findIndex((o) => o.cle === cle));
  for (let pas = 1; pas < onglets.length; pas += 1) {
    const o =
      onglets[(((ici + sens * pas) % onglets.length) + onglets.length) % onglets.length];
    if (o.n > 0) return o.cle;
  }
  return cle;
}

/** Combien de cases vides dessiner après les objets.
 *
 *  LA GRILLE VA JUSQU'AU BOUT DE SA LIGNE, et au moins jusqu'à
 *  `lignesMinimum` lignes : un sac de trois objets doit rester un sac,
 *  pas une rangée de trois cases perdue dans une carte. */
export function casesVides(objets: number, colonnes: number, lignesMinimum = 4): number {
  const parLigne = Math.max(1, Math.floor(colonnes));
  const lignes = Math.max(lignesMinimum, Math.ceil(objets / parLigne));
  return lignes * parLigne - objets;
}

/** La marque de poche, posée en haut à gauche de chaque case.
 *
 *  UNE FORME, PAS SEULEMENT UNE COULEUR : deux marques qu'on ne
 *  distingue qu'à la teinte ne se distinguent pas pour tout le monde.
 *  Les trois poches de soin partagent la leur — elles se lisent
 *  ensemble, « ça soigne ». */
export type Marque = { readonly forme: string; readonly mot: string };

const MARQUES: Readonly<Record<string, Marque>> = {
  ball: { forme: "rond", mot: "attraper" },
  soin: { forme: "carre", mot: "soigner" },
  statut: { forme: "carre", mot: "soigner" },
  rappel: { forme: "carre", mot: "soigner" },
  evolution: { forme: "triangle", mot: "faire évoluer" },
  tenu: { forme: "anneau", mot: "à faire tenir" },
  ct: { forme: "barre", mot: "CT" },
  fossile: { forme: "losange", mot: "fossile" },
};

export function marqueDeLaFamille(famille: string): Marque {
  return MARQUES[famille] ?? { forme: "point", mot: "hors catalogue" };
}

/** La légende sous la grille : les marques des objets montrés, une
 *  fois chacune, dans l'ordre où elles apparaissent. Une légende qui
 *  explique des marques absentes est du bruit. */
export function legendeDuSac(lignes: SectionDuSac["lignes"]): Marque[] {
  const vues = new Map<string, Marque>();
  for (const { objet } of lignes) {
    const m = marqueDeLaFamille(objet.famille);
    if (!vues.has(m.forme)) vues.set(m.forme, m);
  }
  return [...vues.values()];
}

/** La jauge de la fiche : ce qui est engagé, ce qui reste libre, et ce
 *  qui manquera. `part` est la part engagée du sac, entre 0 et 1.
 *
 *  SANS ENGAGEMENT, TOUT EST LIBRE — et c'est ce que la jauge montre :
 *  une barre entièrement verte, pas une barre absente. */
export type JaugeDuSac = {
  readonly engagees: number;
  readonly libres: number;
  readonly manque: number;
  readonly part: number;
  readonly texte: string;
};

export function jaugeDuSac(quantite: number, e: Engagement | undefined): JaugeDuSac {
  if (e === undefined || quantite <= 0) {
    return {
      engagees: 0,
      libres: Math.max(0, quantite),
      manque: 0,
      part: 0,
      texte: `${chiffre(Math.max(0, quantite))} libre${quantite > 1 ? "s" : ""}`,
    };
  }
  const manque = manquera(e);
  const engagees = Math.min(e.engage, quantite);
  const reste = libres(e);
  const texte = manque > 0
    ? `${chiffre(engagees)} engagé${engagees > 1 ? "s" : ""} · il en manquera ${
      chiffre(manque)
    }`
    : `${chiffre(engagees)} engagé${engagees > 1 ? "s" : ""} · ${chiffre(reste)} libre${
      reste > 1 ? "s" : ""
    }`;
  return { engagees, libres: reste, manque, part: engagees / quantite, texte };
}

/** « 335 ₽ · 10 objets », en haut à droite de la grille. */
export function soldeDuSac(pokedollars: number, objets: number): string {
  return `${chiffre(pokedollars)} ₽ · ${chiffre(objets)} objet${objets > 1 ? "s" : ""}`;
}
