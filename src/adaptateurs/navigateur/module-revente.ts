// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-revente.ts
//
//  LE COMPTOIR DE RACHAT, REMPLI AVEC LE SAC DU JOUEUR.
//
//  « pour vendre un objet du sac, tu ne vends que ce que tu as, et ça
//  doit s'afficher comme dans le sac + affiche le nombre qu'on a »
//  — 8 décembre 2026.
//
//  ── POURQUOI LES CARTES NE SONT PAS DANS LE MESSAGE ─────────────────
//
//  La première version listait les trente-quatre objets du catalogue,
//  écrits en dur comme le reste de la boutique, et laissait le serveur
//  refuser ce que le joueur n'avait pas. C'était cohérent avec la
//  planche 30 — « le message fait foi côté joueur, le serveur côté
//  facture » — et c'était mauvais : on proposait de vendre trente-
//  quatre choses dont on n'en possédait trois.
//
//  Le comptoir est donc le PREMIER endroit du forum où un message
//  affiche les données du joueur. Le reste de la boutique n'a pas
//  changé : son catalogue est toujours dans le message, et il
//  s'affiche sans JavaScript.
//
//  ── CE QUE VOIT QUELQU'UN QUI N'A PAS DE CARNET ─────────────────────
//
//  Une phrase qui dit quoi faire, et pas une liste vide. `null` ne veut
//  pas dire « sac vide » : il veut dire « on ne sait pas » — pas de
//  laissez-passer, forum muet, base qui refuse. Afficher « tu n'as rien
//  à vendre » dans ces cas-là ferait renoncer quelqu'un qui avait de
//  quoi.
//
//  ── « COMME DANS LE SAC » ───────────────────────────────────────────
//
//  `sacRange` est la fonction du carnet, celle qui range en poches —
//  Pour attraper, Pour soigner, Pour évoluer. On la réutilise telle
//  quelle : deux rangements différents pour le même sac, ce serait deux
//  endroits où l'ordre d'un objet peut changer.
//
//  COUVERT PAR : outils/boutique.mjs — le bloc « VENDRE UN OBJET DU
//  SAC », qui sert un vrai carnet au harnais et vérifie les poches,
//  le nombre possédé, la moitié du prix et la borne du compteur.
// ════════════════════════════════════════════════════════════════════

import { type LigneDeSac, type ObjetDuCatalogue, sacRange } from "../../navigateur/carnet.ts";
import { prixDeRevente } from "../../domaine/revente.ts";

/** Un objet du catalogue avec ce qu'il a coûté. `sacRange` n'a pas
 *  besoin du prix, le comptoir si — et c'est le prix D'ACHAT qu'on
 *  passe ici, pas celui de revente : la moitié se calcule dans le
 *  domaine, à un seul endroit. */
export type ObjetTarife = ObjetDuCatalogue & {
  readonly prix?: number | null;
  readonly description?: string;
};

export type Dependances = {
  readonly doc: Document;
  /** Le sac, ou `null` quand on n'a pas pu le lire. */
  readonly sac: readonly LigneDeSac[] | null;
  readonly catalogue: readonly ObjetTarife[];
  /** L'adresse d'un sprite, d'après le slug. Rend `null` quand il n'y
   *  en a pas : une vignette vide vaut mieux qu'une image cassée. */
  readonly spriteDe?: (slug: string) => string | null;
};

function el(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

function dire(doc: Document, hote: Element, phrase: string): void {
  hote.textContent = "";
  hote.appendChild(el(doc, "p", "wm-annonce__texte", phrase));
}

/**
 * Remplit le comptoir. Rend le nombre de cartes posées.
 *
 * NE FAIT RIEN HORS DE LA PAGE DE LA BOUTIQUE : sans `.wm-revente`, il
 * n'y a pas de comptoir, et c'est le cas de tout le forum sauf un
 * sujet.
 *
 * À APPELER AVANT `poserLaRevente` : ce module pose les cartes, l'autre
 * y accroche les compteurs et le bouton. Les deux lisent le même bloc,
 * et le second lit dans le DOM ce que le premier vient d'y écrire —
 * donc le prix affiché est bien celui qui sera additionné.
 */
export function remplirLeComptoir({
  doc,
  sac,
  catalogue,
  spriteDe,
}: Dependances): number {
  const hote = doc.querySelector(".wm-revente [data-wm-revente-liste]");
  if (hote === null) return 0;

  if (sac === null) {
    //  PAS « TON SAC EST VIDE » : on ne sait pas ce qu'il contient.
    dire(
      doc,
      hote,
      "Lie ton carnet de bord pour vendre : le comptoir a besoin de savoir " +
        "ce que tu as. Ouvre ton carnet, puis reviens ici.",
    );
    return 0;
  }

  //  CE QUI SE REVEND, ET RIEN D'AUTRE. Un objet sans prix d'achat n'a
  //  pas de prix de revente — c'est la règle du domaine, et elle couvre
  //  d'un coup les fossiles, les bons et les objets d'événement.
  const tarifs = new Map<number, number>();
  //  LA DESCRIPTION SE RETROUVE PAR L'IDENTIFIANT : `sacRange` rend
  //  des `ObjetDuCatalogue`, qui n'en portent pas. On ne change pas
  //  son type pour un champ dont le carnet n'a pas besoin.
  const dits = new Map<number, string>();
  const vendables: ObjetTarife[] = [];
  for (const o of catalogue) {
    const donne = prixDeRevente(o.prix ?? null);
    if (donne === null) continue;
    tarifs.set(o.id, donne);
    if (o.description !== undefined && o.description !== "") {
      dits.set(o.id, o.description);
    }
    vendables.push(o);
  }
  const aVendre = sac.filter((l) => tarifs.has(l.objetId) && l.quantite > 0);

  if (aVendre.length === 0) {
    dire(
      doc,
      hote,
      "Rien de ce que tu as ne se revend. Les fossiles, les bons et les " +
        "objets d'événement restent à toi.",
    );
    return 0;
  }

  hote.textContent = "";
  let posees = 0;
  //  LES POCHES DU CARNET, DANS LEUR ORDRE. Voir l'en-tête.
  for (const section of sacRange([...aVendre], vendables)) {
    hote.appendChild(
      el(doc, "h3", "wm-boutique__famille", section.titre),
    );
    const liste = el(doc, "ul", "wm-boutique__liste");
    for (const { objet, quantite } of section.lignes) {
      const donne = tarifs.get(objet.id);
      if (donne === undefined) continue;
      const li = el(doc, "li", "wm-boutique__article");
      li.dataset.wmObjet = String(objet.id);
      //  COMBIEN ON EN A, et c'est ce que le compteur ne dépassera
      //  pas. Dans le DOM plutôt que dans une table à part : le
      //  module des compteurs lit le bloc, pas nos variables.
      li.dataset.wmCombien = String(quantite);

      const vignette = el(doc, "span", "wm-boutique__vignette");
      const adresse = spriteDe?.(objet.slug) ?? null;
      if (adresse !== null) {
        const img = doc.createElement("img");
        img.className = "wm-boutique__sprite";
        img.src = adresse;
        img.alt = "";
        img.loading = "lazy";
        vignette.appendChild(img);
      }
      li.appendChild(vignette);

      li.appendChild(el(doc, "span", "wm-boutique__nom", objet.nom));
      //  LE NOMBRE QU'ON A, demandé le 8 décembre. En pastille, à
      //  côté du nom : c'est la première chose qu'on cherche quand on
      //  vient vendre.
      const faits = el(doc, "span", "wm-boutique__faits");
      faits.appendChild(el(doc, "span", "wm-boutique__avoir", `×${quantite}`));
      li.appendChild(faits);

      const dit = dits.get(objet.id);
      if (dit !== undefined) {
        li.appendChild(el(doc, "span", "wm-boutique__dit", dit));
      }

      const pied = el(doc, "span", "wm-boutique__pied");
      pied.appendChild(el(doc, "span", "wm-boutique__prix", `${donne} ₽`));
      li.appendChild(pied);

      liste.appendChild(li);
      posees += 1;
    }
    hote.appendChild(liste);
  }
  return posees;
}
