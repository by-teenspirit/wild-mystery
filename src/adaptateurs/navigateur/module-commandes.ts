/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-commandes.ts
//
//  COUVERT PAR : outils/boutique.mjs — les cartes montées dans un vrai
//  navigateur, sur de vrais messages, achat et vente et reçu.
//  (Garde-fou n° 22.)
//
//  LES MESSAGES DE BOUTIQUE, DESSINÉS.
//
//  « Quand je dois acheter ou vendre, est-ce qu'on peut générer une
//  jolie réponse (…) On doit bien distinguer le message d'achat du
//  message de vente. De même, si tu peux faire une jolie réponse par le
//  Maître du Jeu, ce serait super. » — 8 décembre 2026.
//
//  ── CE QU'IL REMPLACE, ET CE QU'IL NE TOUCHE PAS ────────────────────
//
//  Un message de joueur ne portait qu'un bloc : `[[WM-PANIER:990001x1]]`
//  en clair au milieu du sujet. Un reçu du Maître du Jeu portait neuf
//  lignes de texte avec des tirets. Les deux deviennent une carte.
//
//  LE TEXTE DU MESSAGE N'EST PAS MODIFIÉ. On remplace ce qui est
//  AFFICHÉ, dans le DOM, à chaque chargement de page. Le message en
//  base garde son bloc et son texte, la relève les relit comme avant,
//  et un joueur qui cite le message recopie ce qu'il faut. C'est le
//  même geste que `marqueurs.ts`, pour la même raison.
//
//  ── ET SANS JAVASCRIPT ──────────────────────────────────────────────
//
//  On lit ce qu'on lisait hier. Le HTML d'un message de joueur ne passe
//  pas le filtre de Forumactif (mesuré sur t977 le 8 décembre) : écrire
//  la carte dans la réponse aurait affiché ses balises en clair. Voir
//  l'en-tête de `commande-affichee.ts`.
// ════════════════════════════════════════════════════════════════════

import {
  type ArticleConnu,
  type CommandeAffichee,
  lireLaCommande,
  lireUnRecu,
  lireUnRefus,
  type RecuLu,
  type RefusLu,
  type Sorte,
} from "../../navigateur/commande-affichee.ts";
import { pokedollars } from "../../navigateur/boutique.ts";

/** Les corps de message de ModernBB, et rien d'autre. */
const CORPS = ".postbody .content";

export type Dependances = {
  readonly doc: Document;
  /** Pour nommer et chiffrer ce que le bloc ne dit pas. */
  readonly catalogue: readonly ArticleConnu[];
  /** L'adresse d'une vignette. `null` : on pose la carte sans image
   *  plutôt qu'un cadre cassé. */
  readonly spriteDe: (slug: string) => string | null;
};

function el(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  if (classe !== "") e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Les mots de chaque sens. Ils ne se croisent jamais : « On doit bien
 *  distinguer le message d'achat du message de vente. » */
const MOTS: Record<Sorte, {
  readonly titre: string;
  readonly surtitre: string;
  readonly total: string;
  readonly recu: string;
  /** Le libellé du total DANS LE REÇU. Au futur sur la demande, au
   *  passé sur le reçu : « à payer » sous un message du Maître du Jeu
   *  laisse croire qu'il reste quelque chose à faire. */
  readonly paye: string;
  readonly mouvement: (n: string) => string;
}> = {
  achat: {
    titre: "Je souhaite acheter",
    surtitre: "Commande",
    total: "À payer",
    recu: "La commande est servie",
    paye: "Débité",
    mouvement: (n) => `−${n}`,
  },
  vente: {
    titre: "Je souhaite vendre",
    surtitre: "Vente",
    total: "Le comptoir reprend pour",
    recu: "Le comptoir a repris la vente",
    paye: "Versé",
    mouvement: (n) => `+${n}`,
  },
};

/** Une vignette, ou rien. */
function vignette(
  doc: Document,
  slug: string | null,
  spriteDe: (slug: string) => string | null,
): HTMLElement {
  const cadre = el(doc, "span", "wm-commande__vignette");
  const adresse = slug === null ? null : spriteDe(slug);
  if (adresse === null) return cadre;
  const img = doc.createElement("img");
  img.src = adresse;
  //  L'ALT EST VIDE : le nom est écrit juste à côté, et un lecteur
  //  d'écran qui l'annonce deux fois double toute la liste.
  img.alt = "";
  img.loading = "lazy";
  img.className = "wm-commande__sprite";
  cadre.append(img);
  return cadre;
}

/** Une ligne d'article : vignette, nom, nombre, sous-total. */
function carteDArticle(
  doc: Document,
  a: { nom: string; slug: string | null; quantite: number; prix: number; sousTotal: number },
  spriteDe: (slug: string) => string | null,
): HTMLElement {
  const li = el(doc, "li", "wm-commande__article");
  li.append(vignette(doc, a.slug, spriteDe));
  const dit = el(doc, "span", "wm-commande__dit");
  dit.append(el(doc, "span", "wm-commande__nom", a.nom));
  //  LE PRIX UNITAIRE SOUS LE NOM, le sous-total à droite : avec les
  //  deux, un écart se voit sans calculer. C'est la règle du reçu
  //  (`recu.ts`), et les deux cartes se lisent pareil.
  dit.append(el(doc, "span", "wm-commande__prix", `${pokedollars(a.prix)} l'unité`));
  li.append(dit);
  li.append(el(doc, "span", "wm-commande__combien", `×${a.quantite}`));
  li.append(el(doc, "span", "wm-commande__sous-total", pokedollars(a.sousTotal)));
  return li;
}

/** La carte d'une demande — ce que le joueur écrit. */
function carteDeCommande(
  doc: Document,
  c: CommandeAffichee,
  spriteDe: (slug: string) => string | null,
): HTMLElement {
  const mots = MOTS[c.sorte];
  const bloc = el(doc, "div", `wm-commande wm-commande--${c.sorte}`);

  const tete = el(doc, "div", "wm-commande__tete");
  tete.append(el(doc, "span", "wm-commande__surtitre", mots.surtitre));
  tete.append(el(doc, "p", "wm-commande__titre", `${mots.titre} :`));
  bloc.append(tete);

  const liste = el(doc, "ul", "wm-commande__liste");
  for (const a of c.articles) liste.append(carteDArticle(doc, a, spriteDe));
  bloc.append(liste);

  const pied = el(doc, "div", "wm-commande__pied");
  pied.append(el(doc, "span", "wm-commande__quoi", mots.total));
  pied.append(el(doc, "span", "wm-commande__total", pokedollars(c.total)));
  bloc.append(pied);

  //  LES PRIX SONT INDICATIFS, et la carte le dit. C'est la base qui
  //  facture (planche 30) : le catalogue du message peut avoir changé
  //  depuis, et un joueur qui compte sur ce total doit savoir d'où il
  //  vient.
  bloc.append(el(
    doc,
    "p",
    "wm-commande__note",
    "Prix indicatifs : c'est le serveur qui compte au moment de servir.",
  ));
  return bloc;
}

/** La carte d'un reçu — ce que le Maître du Jeu répond.
 *
 *  LES VIGNETTES SE RETROUVENT PAR LE NOM. Le reçu ne porte pas
 *  d'identifiants — son texte n'en a jamais eu — mais il porte les noms
 *  que la base a renvoyés, et ce sont ceux du catalogue. Un nom qu'on
 *  ne reconnaît pas sort sans vignette, ce qui est le bon traitement :
 *  l'objet a pu être renommé depuis. */
function carteDeRecu(
  doc: Document,
  r: RecuLu,
  slugParNom: (nom: string) => string | null,
  spriteDe: (slug: string) => string | null,
): HTMLElement {
  const mots = MOTS[r.sorte];
  const bloc = el(doc, "div", `wm-commande wm-commande--recu wm-commande--${r.sorte}`);

  const tete = el(doc, "div", "wm-commande__tete");
  tete.append(el(doc, "span", "wm-commande__surtitre", mots.recu));
  tete.append(el(doc, "p", "wm-commande__titre", r.pseudo));
  bloc.append(tete);

  const liste = el(doc, "ul", "wm-commande__liste");
  for (const l of r.lignes) {
    liste.append(carteDArticle(doc, { ...l, slug: slugParNom(l.nom) }, spriteDe));
  }
  bloc.append(liste);

  //  DEUX CHIFFRES, ET LE MOUVEMENT ENTRE LES DEUX. « Afficher combien
  //  je perds d'argent et donc combien il me reste. » Le reçu portait
  //  déjà le total et le solde ; ce qui manquait, c'est le signe — on
  //  ne voyait pas d'un coup d'œil si l'argent était parti ou rentré.
  const pied = el(doc, "div", "wm-commande__pied");
  pied.append(el(doc, "span", "wm-commande__quoi", mots.paye));
  pied.append(el(
    doc,
    "span",
    "wm-commande__total",
    mots.mouvement(pokedollars(r.total)),
  ));
  bloc.append(pied);

  const reste = el(doc, "p", "wm-commande__reste");
  reste.append(el(doc, "span", "wm-commande__quoi", "Il te reste"));
  reste.append(el(doc, "span", "wm-commande__solde", pokedollars(r.solde)));
  bloc.append(reste);

  //  LE CODE RESTE VISIBLE, en petit. « Un joueur qui conteste doit
  //  pouvoir le recopier » (`recu.ts`) : le cacher dans une carte plus
  //  jolie lui retirerait sa seule prise.
  bloc.append(el(doc, "p", "wm-commande__code", r.code));
  return bloc;
}

/** La carte d'un refus.
 *
 *  CE QUI MANQUE EST LE GRAND CHIFFRE : « coûte 3000 et il reste 30 »
 *  laissait la soustraction au joueur, et c'est la seule chose dont il a
 *  besoin pour refaire son panier. */
function carteDeRefus(doc: Document, r: RefusLu): HTMLElement {
  const bloc = el(doc, "div", "wm-commande wm-commande--refus");
  const tete = el(doc, "div", "wm-commande__tete");
  tete.append(el(doc, "span", "wm-commande__surtitre", r.titre));
  tete.append(el(doc, "p", "wm-commande__titre", r.pseudo));
  bloc.append(tete);

  if (r.argent === null) {
    bloc.append(el(doc, "p", "wm-commande__raison", r.raison));
  } else {
    const rangee = (quoi: string, combien: number, classe: string, chiffre: string): void => {
      const p = el(doc, "p", classe);
      p.append(el(doc, "span", "wm-commande__quoi", quoi));
      p.append(el(doc, "span", chiffre, pokedollars(combien)));
      bloc.append(p);
    };
    const { cout, solde } = r.argent;
    rangee("Le panier coûte", cout, "wm-commande__pied", "wm-commande__solde");
    rangee("Tu as", solde, "wm-commande__reste", "wm-commande__solde");
    rangee("Il te manque", cout - solde, "wm-commande__pied", "wm-commande__total");
  }
  bloc.append(el(doc, "p", "wm-commande__note", r.consigne));
  bloc.append(el(doc, "p", "wm-commande__code", r.code));
  return bloc;
}

/** Le nœud de texte qui porte un bloc, et le bloc lui-même. */
function remplacerLeBloc(
  doc: Document,
  corps: Element,
  mot: string,
  carte: HTMLElement,
): boolean {
  const forme = new RegExp(`\\[\\[WM-${mot}:[^\\]]*\\]\\]`);

  //  ── LE MARQUEUR PEUT DÉJÀ ÊTRE MASQUÉ ─────────────────────────────
  //
  //  `masquerLesMarqueurs` tourne au chargement du corps ; ce
  //  dessinateur attend le catalogue, donc le réseau, et arrive après.
  //  Depuis que le motif de masquage connaît `WM-PANIER` (11 décembre),
  //  le bloc n'est plus un nœud de texte quand on arrive : c'est un
  //  `<span class="wm-marqueur" hidden>`.
  //
  //  LA CARTE SE POSE À CÔTÉ, ET LE SPAN RESTE. Il est masqué, donc le
  //  joueur ne voit rien de plus — et le marqueur reste dans la page
  //  pour qui le lit ensuite. C'est ce que fait le compte à rebours de
  //  la relève, qui a besoin de savoir que ce message attend une
  //  réponse.
  //
  //  LE RETIRER A ÉTÉ ESSAYÉ D'ABORD, et c'était le défaut du
  //  23 novembre par un autre bout : **un module qui consomme le DOM
  //  casse celui qui le lit.** Le harnais de la boutique l'a dit tout
  //  de suite — trois cartes au lieu de deux, et un bloc resté en clair.
  for (const cache of corps.querySelectorAll(".wm-marqueur")) {
    if (!forme.test(cache.textContent ?? "")) continue;
    cache.after(carte);
    return true;
  }

  const marcheur = doc.createTreeWalker(corps, 4 /* NodeFilter.SHOW_TEXT */);
  let n = marcheur.nextNode();
  while (n !== null) {
    const texte = (n as Text).data;
    const trouve = forme.exec(texte);
    if (trouve !== null) {
      //  ON NE GARDE QUE CE QUI ENTOURE LE BLOC : le joueur a pu écrire
      //  un mot avant d'envoyer, et ce mot est à lui.
      const avant = texte.slice(0, trouve.index);
      const apres = texte.slice(trouve.index + trouve[0].length);
      const morceaux = doc.createDocumentFragment();
      if (avant !== "") morceaux.append(doc.createTextNode(avant));
      morceaux.append(carte);
      if (apres !== "") morceaux.append(doc.createTextNode(apres));
      (n as Text).replaceWith(morceaux);
      return true;
    }
    n = marcheur.nextNode();
  }
  return false;
}

/** Retire les retours à la ligne collés à une carte.
 *
 *  « Y'a beaucoup de décalage des blocs sur cette réponse » — 23
 *  décembre, message 15863 : six `<br>` avant la commande, deux entre
 *  elle et la vente. Ils séparaient des marqueurs, qu'on ne voit plus ;
 *  la carte a sa propre marge.
 *
 *  ON S'ARRÊTE AU PREMIER MOT DU JOUEUR : ses paragraphes à lui gardent
 *  leurs blancs. Les marqueurs masqués, eux, se traversent. */
function resserrerAutourDe(carte: HTMLElement): void {
  for (const cote of ["previousSibling", "nextSibling"] as const) {
    let n: ChildNode | null = carte[cote];
    while (n !== null) {
      const suivant: ChildNode | null = n[cote];
      const vide = n.nodeType === 3 && (n.textContent ?? "").trim() === "";
      const masque = n instanceof Element && n.classList.contains("wm-marqueur");
      if (vide || n.nodeName === "BR") n.remove();
      else if (!masque && n.nodeType !== 8) break;
      n = suivant;
    }
  }
}

/**
 * Dessine les commandes et les reçus de la page. Rend le nombre de
 * cartes posées.
 *
 * TROIS PASSES PAR MESSAGE, dans cet ordre : l'achat, la vente, le
 * reçu. Un même message peut porter un achat ET une vente depuis le
 * 8 décembre — les deux rayons vivent dans le même sujet.
 *
 * LE REÇU EST TRAITÉ EN DERNIER et seulement si rien n'a été dessiné :
 * un message qui porte un bloc est une demande, pas un reçu, et chercher
 * les deux dans le même message ferait lire une citation comme un reçu.
 */
export function dessinerLesCommandes({ doc, catalogue, spriteDe }: Dependances): number {
  let posees = 0;
  const parNom = new Map(catalogue.map((a) => [a.nom, a.slug ?? null]));
  const slugParNom = (nom: string): string | null => parNom.get(nom) ?? null;
  for (const corps of doc.querySelectorAll(CORPS)) {
    //  `innerText` ET PAS `textContent` : l'éditeur de Forumactif
    //  remplace les retours à la ligne par des `<br>`, et
    //  `textContent` les ignore. Tout le reçu arrivait sur une seule
    //  ligne, et `lireUnRecu`, qui découpe par lignes, n'y
    //  reconnaissait rien. Vu au premier passage du harnais.
    const vu = (corps as HTMLElement).innerText ?? corps.textContent ?? "";
    //  LES MARQUEURS MASQUÉS SONT RECOLLÉS. `innerText` saute ce qui
    //  est caché — c'est tout son intérêt ailleurs — et depuis le
    //  11 décembre le bloc du panier est caché avant qu'on arrive. Sans
    //  cette ligne, `lireLaCommande` ne trouvait plus rien et aucune
    //  carte n'était dessinée : pas d'erreur, pas de trace, juste la
    //  commande qui n'apparaît plus.
    const masques = [...corps.querySelectorAll(".wm-marqueur")]
      .map((m) => m.textContent ?? "")
      .join("\n");
    const texte = masques === "" ? vu : `${vu}\n${masques}`;
    let touche = false;

    for (const [sorte, mot] of [["achat", "PANIER"], ["vente", "REVENTE"]] as const) {
      const lu = lireLaCommande(sorte, texte, catalogue);
      if (lu === null) continue;
      if (remplacerLeBloc(doc, corps, mot, carteDeCommande(doc, lu, spriteDe))) {
        posees += 1;
        touche = true;
      }
    }
    if (touche) {
      //  APRÈS LES DEUX : le blanc entre l'achat et la vente touche
      //  l'un et l'autre.
      for (const c of corps.querySelectorAll<HTMLElement>(".wm-commande")) resserrerAutourDe(c);
      continue;
    }

    const recu = lireUnRecu(texte);
    const refus = recu === null ? lireUnRefus(texte) : null;
    if (recu === null && refus === null) continue;
    //  LE REÇU REMPLACE TOUT LE CORPS, et pas un bloc : son texte EST
    //  le message, des neuf lignes à la mention. On garde la mention
    //  en tête — c'est elle qui prévient le joueur.
    const mention = corps.querySelector("a.mentiontag")?.closest("p");
    corps.replaceChildren();
    if (mention !== null && mention !== undefined) corps.append(mention);
    if (recu !== null) corps.append(carteDeRecu(doc, recu, slugParNom, spriteDe));
    else if (refus !== null) corps.append(carteDeRefus(doc, refus));
    posees += 1;
  }
  return posees;
}
