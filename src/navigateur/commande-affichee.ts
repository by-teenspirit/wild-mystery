// ════════════════════════════════════════════════════════════════════
//  src/navigateur/commande-affichee.ts
//
//  CE QU'UN MESSAGE DE BOUTIQUE RACONTE, lu pour être dessiné.
//
//  ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────
//
//  « Quand je dois acheter ou vendre, est-ce qu'on peut générer une
//  jolie réponse : Je souhaite acheter/vendre ces objets : (afficher
//  les objets en card avec le nom, le sprite et le nombre, ainsi que le
//  prix total) et le prix total d'achat. Afficher combien je perds
//  d'argent et donc combien il me reste. (…) On doit bien distinguer le
//  message d'achat du message de vente. De même, si tu peux faire une
//  jolie réponse par le Maître du Jeu, ce serait super. »
//  — 8 décembre 2026.
//
//  ── POURQUOI ON DESSINE AU LIEU D'ÉCRIRE JOLI ───────────────────────
//
//  Parce que le HTML d'un message de joueur ne passe pas. Forumactif
//  filtre le BBCode et laisse tomber les balises : écrire
//  `<div class="wm-recu">` dans la réponse donnerait ce texte-là, en
//  clair, dans le message. Mesuré sur t977 le 8 décembre — le message
//  du joueur n'y contient qu'un bloc, et le reçu du Maître du Jeu n'a
//  pour balises que celles de la mention.
//
//  Le message continue donc de porter ce qu'il portait — un bloc
//  `[[WM-PANIER:…]]` pour la machine, le texte du reçu pour l'humain —
//  et c'est le NAVIGATEUR qui remplace l'un et l'autre par une carte à
//  l'affichage. Sans JavaScript, on lit ce qu'on lisait hier : rien
//  n'est perdu, rien n'est promis qui ne tienne pas.
//
//  ── ET POURQUOI LE REÇU SE RELIT AU LIEU DE PORTER UN BLOC ──────────
//
//  Un bloc machine de plus dans le reçu aurait voulu dire : changer
//  `recu.ts`, redéployer la fonction, et vivre avec des reçus anciens
//  qui n'en ont pas. Le texte du reçu est ÉCRIT PAR NOUS, sa forme est
//  fixe, et un test d'aller-retour la tient : ce que `redigerLeRecu`
//  écrit, `lireUnRecu` doit le relire à l'identique. Le jour où l'un
//  des deux bouge, c'est ce test qui tombe — pas un joueur.
// ════════════════════════════════════════════════════════════════════

import { panierDe } from "../domaine/panier.ts";
import { venteDe } from "../domaine/revente.ts";
import { prixDeRevente } from "../domaine/revente.ts";

/** Les deux sens, et ils ne se mélangent jamais : « On doit bien
 *  distinguer le message d'achat du message de vente. » */
export type Sorte = "achat" | "vente";

/** Un article, tel qu'il sera dessiné. */
export type ArticleAffiche = {
  readonly objetId: number;
  /** Le nom du catalogue, ou « objet 990001 » quand il n'y est plus :
   *  un message d'il y a six mois peut nommer un objet retiré depuis,
   *  et il doit rester lisible. */
  readonly nom: string;
  /** Pour la vignette. `null` quand on ne sait pas la trouver. */
  readonly slug: string | null;
  readonly quantite: number;
  /** Le prix unitaire DANS CE SENS : ce qu'on paie, ou ce qu'on
   *  touche. */
  readonly prix: number;
  readonly sousTotal: number;
};

export type CommandeAffichee = {
  readonly sorte: Sorte;
  readonly articles: readonly ArticleAffiche[];
  readonly total: number;
};

/** Ce qu'il faut savoir d'un objet pour le dessiner.
 *
 *  LE CHAMP S'APPELLE `id` ET PAS `objetId`, parce que c'est son nom
 *  dans `data/objets.json` — le même objet que lit le comptoir de
 *  rachat. Le renommer ici aurait obligé l'appelant à recopier le
 *  catalogue entier pour un seul mot. */
export type ArticleConnu = {
  readonly id: number;
  readonly nom: string;
  readonly slug?: string;
  /** Le prix d'ACHAT. `null` ou absent pour ce qui ne s'achète pas —
   *  fossiles, objets d'évènement, bons : voir `prixDeRevente`. Le
   *  catalogue du dépôt omet le champ plutôt que d'écrire `null`, et
   *  les deux doivent se lire. */
  readonly prix?: number | null;
};

/** La commande demandée dans un message, prête à dessiner.
 *
 *  `null` QUAND IL N'Y A RIEN À MONTRER, et c'est le cas courant : la
 *  très grande majorité des messages du forum ne commandent rien. On ne
 *  dessine pas non plus un bloc illisible — le serveur le refusera avec
 *  sa raison, et deviner à sa place afficherait une commande qui ne
 *  partira jamais.
 *
 *  LES PRIX SONT INDICATIFS, comme ceux du catalogue : c'est la base
 *  qui facture (planche 30). La carte le dit en toutes lettres. */
export function lireLaCommande(
  sorte: Sorte,
  texte: string,
  catalogue: readonly ArticleConnu[],
): CommandeAffichee | null {
  const lu = sorte === "achat" ? panierDe(texte) : venteDe(texte);
  if (lu.type !== (sorte === "achat" ? "panier" : "vente")) return null;
  const lignes = "lignes" in lu ? lu.lignes : [];
  if (lignes.length === 0) return null;

  const parId = new Map(catalogue.map((a) => [a.id, a]));
  const articles: ArticleAffiche[] = [];
  let total = 0;
  for (const { objetId, quantite } of lignes) {
    const connu = parId.get(objetId);
    //  LE SENS DÉCIDE DU PRIX : à l'achat celui du catalogue, à la
    //  vente la moitié arrondie vers le bas. La règle vit dans le
    //  domaine — on ne la réécrit pas ici.
    const prix = sorte === "achat"
      ? (connu?.prix ?? 0)
      : (prixDeRevente(connu?.prix ?? null) ?? 0);
    const sousTotal = prix * quantite;
    total += sousTotal;
    articles.push({
      objetId,
      nom: connu?.nom ?? `objet ${objetId}`,
      slug: connu?.slug ?? null,
      quantite,
      prix,
      sousTotal,
    });
  }
  return { sorte, articles, total };
}

/* ── LE REÇU DU MAÎTRE DU JEU ────────────────────────────────────────
 *
 *  « De même, si tu peux faire une jolie réponse par le Maître du Jeu,
 *  ce serait super. »
 *
 *  On relit ce que `src/application/recu.ts` a écrit. Les deux formes
 *  sont tenues ensemble par un test d'aller-retour — voir l'en-tête. */

export type LigneDeRecu = {
  readonly nom: string;
  readonly quantite: number;
  readonly prix: number;
  readonly sousTotal: number;
};

export type RecuLu = {
  readonly pseudo: string;
  readonly sorte: Sorte;
  readonly lignes: readonly LigneDeRecu[];
  readonly total: number;
  readonly solde: number;
  readonly code: string;
};

/** Les espaces des milliers sont des insécables étroites : c'est ce que
 *  `toLocaleString("fr-FR")` pose, et une expression qui ne les connaît
 *  pas ne relit aucun nombre au-dessus de mille. */
function nombre(brut: string): number {
  return Number(brut.replace(/[  \s]/g, ""));
}

const LIGNE = /^—\s*(.+?)\s*×(\d+)\s*·\s*([\d   ]+)\s*₽\s*·\s*([\d   ]+)\s*₽$/;

/** Le reçu contenu dans un message, ou `null`.
 *
 *  TROIS ANCRES, ET LES TROIS DOIVENT ÊTRE LÀ : la phrase d'ouverture
 *  (qui donne le sens), le total, le code. Un message qui n'en a que
 *  deux n'est pas un reçu — c'est quelqu'un qui cite un reçu, ou un
 *  refus, et on ne le redessine pas.
 *
 *  LE REFUS N'EST PAS UN REÇU : il n'a ni lignes ni total. Il se lit
 *  avec `lireUnRefus`, plus bas. */
export function lireUnRecu(texte: string): RecuLu | null {
  const lignesBrutes = texte.split("\n").map((l) => l.trim());

  const tete = lignesBrutes.find((l) =>
    /, la commande est servie\.$/.test(l) || /, le comptoir a repris ta vente\.$/.test(l)
  );
  if (tete === undefined) return null;
  const sorte: Sorte = /la commande est servie/.test(tete) ? "achat" : "vente";
  const pseudo = tete.replace(
    /,\s*(la commande est servie|le comptoir a repris ta vente)\.$/,
    "",
  );
  if (pseudo === "" || pseudo === tete) return null;

  const lignes: LigneDeRecu[] = [];
  for (const l of lignesBrutes) {
    const m = LIGNE.exec(l);
    if (m === null) continue;
    lignes.push({
      nom: m[1],
      quantite: Number(m[2]),
      prix: nombre(m[3]),
      sousTotal: nombre(m[4]),
    });
  }
  if (lignes.length === 0) return null;

  const champ = (mot: string): number | null => {
    const l = lignesBrutes.find((x) => x.startsWith(mot));
    if (l === undefined) return null;
    const m = /([\d   ]+)\s*₽/.exec(l);
    return m === null ? null : nombre(m[1]);
  };
  const total = champ(sorte === "achat" ? "TOTAL :" : "REPRIS POUR :");
  const solde = champ("SOLDE :");
  if (total === null || solde === null) return null;

  const ligneCode = lignesBrutes.find((l) => l.startsWith("CODE :"));
  const code = ligneCode === undefined ? "" : ligneCode.slice("CODE :".length).trim();
  if (code === "") return null;

  return { pseudo, sorte, lignes, total, solde, code };
}

/* ── LE REFUS ────────────────────────────────────────────────────────
 *
 *  « La commande pas servie n'est pas codée » — 23 décembre, message
 *  15864. On l'avait laissé en texte le 8 : entre deux cartes, c'est lui
 *  qui avait l'air cassé, alors que c'est le message à ne pas rater. */

export type RefusLu = {
  readonly pseudo: string;
  readonly titre: string;
  /** La phrase de la base, telle quelle. */
  readonly raison: string;
  /** Ce qu'il faut faire ensuite, écrit par `recu.ts`. */
  readonly consigne: string;
  /** Les deux nombres, quand c'est l'argent qui manque. */
  readonly argent: { readonly cout: number; readonly solde: number } | null;
  readonly code: string;
};

const REFUS: readonly (readonly [RegExp, string])[] = [
  [/^(.+), la commande n'a pas pu être servie\.$/, "La commande n'est pas servie"],
  [/^(.+), le panier de ce message est illisible\.$/, "Le panier est illisible"],
];

/** Le refus contenu dans un message, ou `null`. Mêmes ancres que le
 *  reçu : la phrase d'ouverture et le code. */
export function lireUnRefus(texte: string): RefusLu | null {
  const lignes = texte.split("\n").map((l) => l.trim()).filter((l) => l !== "");
  for (const [forme, titre] of REFUS) {
    const tete = lignes.findIndex((l) => forme.test(l));
    const fin = lignes.findIndex((l, i) => i > tete && l.startsWith("CODE :"));
    if (tete < 0 || fin < 0) continue;
    const code = lignes[fin].slice("CODE :".length).trim();
    const milieu = lignes.slice(tete + 1, fin);
    if (code === "" || milieu.length < 2) continue;
    const raison = milieu.slice(0, -1).join(" ");
    const m = /^Le panier coûte ([\d\s]+)₽ et il reste ([\d\s]+)₽\.$/.exec(raison);
    return {
      pseudo: forme.exec(lignes[tete])?.[1] ?? "",
      titre,
      raison,
      consigne: milieu[milieu.length - 1],
      argent: m === null ? null : { cout: nombre(m[1]), solde: nombre(m[2]) },
      code,
    };
  }
  return null;
}
