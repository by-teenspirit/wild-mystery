/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/barre-de-balises.ts
//
//  COUVERT PAR : outils/poster.mjs (dans la fiche de présentation) et
//  outils/carnet.mjs (dans l'onglet Écrire).
//
//  LA BARRE DE MISE EN FORME, UNE SEULE FOIS POUR DEUX ÉCRANS.
//
//  « Est-ce que pour le bloc d'édition, tu peux faire le même que tu
//  as fait dans le formulaire de présentation ? Il était super. »
//  — 1er décembre.
//
//  Elle vivait dans `module-fiche.ts`, soudée à la fiche. La recopier
//  dans l'onglet Écrire aurait donné deux barres qui se seraient mises
//  à diverger au premier bouton ajouté d'un seul côté — et le projet
//  en a déjà vu une, avec sept boutons BBCode qui ne ressemblaient à
//  rien de ce que la fiche propose.
//
//  ── CE QUI DIFFÈRE ENTRE LES DEUX ÉCRANS : LA ZONE ──────────────────
//
//  La fiche écrit dans des `contenteditable`, l'onglet Écrire dans un
//  `<textarea>`. Ce ne sont pas les mêmes mécanismes : dans l'un, un
//  retour à la ligne est un `<br>` que `Range.toString()` ne compte
//  pas, et il faut passer par `execCommand` ; dans l'autre, la
//  sélection est une paire d'indices et `setRangeText` suffit.
//
//  La barre ne sait rien de tout ça. Elle parle à une `ZoneDeTexte` —
//  focaliser, entourer, garder et rendre la sélection, retirer les
//  balises — et chaque écran lui donne la sienne. C'est la seule
//  différence entre les deux, et elle tient en deux fonctions.
// ════════════════════════════════════════════════════════════════════

import { SMILEYS } from "../../navigateur/smileys.ts";

/** Ce que la barre a besoin de savoir faire d'une zone de saisie.
 *
 *  LES DEUX MÉTHODES DE SÉLECTION NE SONT PAS DU CONFORT. Ouvrir le
 *  sélecteur de couleur ou une liste déroulante prend le focus, donc
 *  efface la sélection avant que le `change` arrive : sans les
 *  garder, la couleur se poserait autour de rien. */
export type ZoneDeTexte = {
  /** L'élément lui-même, pour poser la barre à côté. */
  readonly element: HTMLElement;
  focus(): void;
  /** Entoure ce qui est sélectionné. Sans sélection, pose les deux
   *  balises et laisse le curseur entre elles. */
  entourer(ouvre: string, ferme: string): void;
  garderLaSelection(): void;
  rendreLaSelection(): void;
  /** Retire les balises écrites DANS la sélection. Elles y sont du
   *  texte : la zone est en texte brut des deux côtés. */
  retirerLesBalises(): void;
};

/*  ── LA BARRE REPREND CELLE DE FORUMACTIF ──────────────────────────

    « Dans le bloc d'édition, affiche la même chose que les options
    possibles dans le bloc d'édition de l'éditeur forumactif. »
    — 24 novembre.

    Les trente-huit boutons de sceditor ont été relevés sur la vraie
    page d'écriture. Vingt se reposent ici, avec LEURS MOTS, parce que
    c'est ce que les joueurs reconnaissent.

    LES DIX-HUIT AUTRES NE SE REPOSENT PAS, et pour une seule raison :
    ce ne sont pas des balises, ce sont des services de Forumactif.
    Spoiler, Caché, Défilement, Aléatoire sont du BBCode que seul leur
    serveur sait rendre ; Servimg, Giphy, Imgur, Youtube, Mentionner
    ouvrent leurs propres fenêtres ; Date, Heure, Texte sans
    formatage, Mode d'édition agissent sur l'éditeur qu'on a remplacé.
    Les imiter donnerait des boutons qui ne feraient rien, ou pire,
    qui écriraient un code mort dans la fiche.

    EN ICÔNES. « Dans le bloc d'édition, mets les icônes plutôt que le
    texte pour les outils d'édition » — 24 novembre, après un essai en
    toutes lettres : vingt mots faisaient trois rangées, un mur de
    texte au-dessus du texte qu'on vient écrire.

    LE MOT N'EST PAS PERDU : il reste en `title`, donc au survol, et
    en `aria-label`, donc pour qui lit la page autrement qu'avec les
    yeux. Une icône sans nom accessible est un bouton muet.

    LES QUATRE PREMIÈRES SONT DES LETTRES, et c'est voulu : B, I, U, S
    sont les icônes de tous les éditeurs depuis trente ans, celui de
    Forumactif compris. Les dessiner autrement serait inventer une
    convention là où il en existe une. */
type Balise = {
  readonly mot: string;
  readonly titre?: string;
  /** Le dessin du bouton : l'intérieur d'un `<svg viewBox="0 0 16 16">`. */
  readonly dessin: string;
  readonly ouvre: string;
  readonly ferme: string;
  /** Le bouton demande une adresse avant d'insérer. */
  readonly demande?: "lien" | "image";
  /** Une barre verticale se pose avant ce bouton. */
  readonly groupe?: true;
};

const BALISES: readonly Balise[] = [
  {
    mot: "Gras",
    dessin:
      `<text x="8" y="12.2" text-anchor="middle" font-size="12" font-family="Georgia, serif" font-weight="700">B</text>`,
    ouvre: "<b>",
    ferme: "</b>",
  },
  {
    mot: "Ital.",
    dessin:
      `<text x="8" y="12.2" text-anchor="middle" font-size="12" font-family="Georgia, serif" font-style="italic" font-weight="600">I</text>`,
    titre: "Italique",
    ouvre: "<i>",
    ferme: "</i>",
  },
  {
    mot: "Soulig.",
    dessin:
      `<text x="8" y="12.2" text-anchor="middle" font-size="12" font-family="Georgia, serif" font-weight="600">U</text><rect x="4" y="13.2" width="8" height="1.3" rx=".65"/>`,
    titre: "Souligné",
    ouvre: "<u>",
    ferme: "</u>",
  },
  {
    mot: "Barré",
    dessin:
      `<text x="8" y="12.2" text-anchor="middle" font-size="12" font-family="Georgia, serif" font-weight="600">S</text><rect x="3" y="8" width="10" height="1.3" rx=".65"/>`,
    ouvre: "<s>",
    ferme: "</s>",
  },
  {
    mot: "Indice",
    dessin:
      `<text x="6" y="11" text-anchor="middle" font-size="10" font-family="Georgia, serif">x</text><text x="12" y="14" text-anchor="middle" font-size="7" font-family="Georgia, serif">2</text>`,
    ouvre: "<sub>",
    ferme: "</sub>",
    groupe: true,
  },
  {
    mot: "Exposant",
    dessin:
      `<text x="6" y="12" text-anchor="middle" font-size="10" font-family="Georgia, serif">x</text><text x="12" y="6" text-anchor="middle" font-size="7" font-family="Georgia, serif">2</text>`,
    ouvre: "<sup>",
    ferme: "</sup>",
  },
  {
    mot: "Gauche",
    dessin:
      `<rect x="2" y="3" width="12" height="1.8" rx=".9"/><rect x="2" y="7.1" width="8" height="1.8" rx=".9"/><rect x="2" y="11.2" width="11" height="1.8" rx=".9"/>`,
    titre: "Aligné à gauche",
    ouvre: `<div style="text-align:left">`,
    ferme: "</div>",
    groupe: true,
  },
  {
    mot: "Centré",
    dessin:
      `<rect x="2" y="3" width="12" height="1.8" rx=".9"/><rect x="4" y="7.1" width="8" height="1.8" rx=".9"/><rect x="2.5" y="11.2" width="11" height="1.8" rx=".9"/>`,
    ouvre: `<div style="text-align:center">`,
    ferme: "</div>",
  },
  {
    mot: "Droite",
    dessin:
      `<rect x="2" y="3" width="12" height="1.8" rx=".9"/><rect x="6" y="7.1" width="8" height="1.8" rx=".9"/><rect x="3" y="11.2" width="11" height="1.8" rx=".9"/>`,
    titre: "Aligné à droite",
    ouvre: `<div style="text-align:right">`,
    ferme: "</div>",
  },
  {
    mot: "Justifié",
    dessin:
      `<rect x="2" y="3" width="12" height="1.8" rx=".9"/><rect x="2" y="7.1" width="12" height="1.8" rx=".9"/><rect x="2" y="11.2" width="12" height="1.8" rx=".9"/>`,
    ouvre: `<div style="text-align:justify">`,
    ferme: "</div>",
  },
  {
    mot: "Liste",
    dessin:
      `<circle cx="3" cy="4" r="1.3"/><circle cx="3" cy="8" r="1.3"/><circle cx="3" cy="12" r="1.3"/><rect x="6" y="3.1" width="8" height="1.8" rx=".9"/><rect x="6" y="7.1" width="8" height="1.8" rx=".9"/><rect x="6" y="11.1" width="8" height="1.8" rx=".9"/>`,
    ouvre: "<ul><li>",
    ferme: "</li></ul>",
    groupe: true,
  },
  {
    mot: "Liste n°",
    dessin:
      `<text x="2.6" y="5.6" font-size="5.4" font-family="Georgia, serif">1</text><text x="2.6" y="10" font-size="5.4" font-family="Georgia, serif">2</text><text x="2.6" y="14.4" font-size="5.4" font-family="Georgia, serif">3</text><rect x="6.5" y="3.1" width="7.5" height="1.8" rx=".9"/><rect x="6.5" y="7.1" width="7.5" height="1.8" rx=".9"/><rect x="6.5" y="11.1" width="7.5" height="1.8" rx=".9"/>`,
    titre: "Liste ordonnée",
    ouvre: "<ol><li>",
    ferme: "</li></ol>",
  },
  {
    mot: "Citation",
    dessin:
      `<path d="M6.4 3.2C4 4.3 2.6 6.2 2.6 8.6c0 2.3 1.2 3.9 3 3.9 1.5 0 2.6-1.1 2.6-2.5 0-1.4-1-2.4-2.3-2.4-.3 0-.5 0-.7.1.3-1.1 1.2-2.1 2.5-2.8zm7 0c-2.4 1.1-3.8 3-3.8 5.4 0 2.3 1.2 3.9 3 3.9 1.5 0 2.6-1.1 2.6-2.5 0-1.4-1-2.4-2.3-2.4-.3 0-.5 0-.7.1.3-1.1 1.2-2.1 2.5-2.8z"/>`,
    titre: "Citer",
    ouvre: "<blockquote>",
    ferme: "</blockquote>",
    groupe: true,
  },
  {
    mot: "Code",
    dessin:
      `<path d="M5.6 3.6 1.8 8l3.8 4.4M10.4 3.6 14.2 8l-3.8 4.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    ouvre: "<code>",
    ferme: "</code>",
  },
  {
    mot: "Ligne",
    dessin: `<rect x="1.5" y="7.2" width="13" height="1.6" rx=".8"/>`,
    titre: "Insérer une ligne",
    ouvre: "<hr />",
    ferme: "",
  },
  {
    mot: "Tableau",
    dessin:
      `<rect x="1.8" y="3.2" width="12.4" height="9.6" rx="1.2" stroke="currentColor" stroke-width="1.3" fill="none"/><path d="M1.8 6.6h12.4M8 6.6v6.2" stroke="currentColor" stroke-width="1.2" fill="none"/>`,
    titre: "Insérer un tableau",
    ouvre: "<table><tr><td>",
    ferme: "</td><td></td></tr><tr><td></td><td></td></tr></table>",
  },
  {
    mot: "Lien",
    dessin:
      `<path d="M6.6 9.4a2.8 2.8 0 0 0 4 0l2.2-2.2a2.8 2.8 0 1 0-4-4l-1 1M9.4 6.6a2.8 2.8 0 0 0-4 0L3.2 8.8a2.8 2.8 0 1 0 4 4l1-1" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/>`,
    titre: "Insérer un lien",
    ouvre: `<a href="">`,
    ferme: "</a>",
    demande: "lien",
    groupe: true,
  },
  {
    mot: "Image",
    dessin:
      `<rect x="1.8" y="3.2" width="12.4" height="9.6" rx="1.2" stroke="currentColor" stroke-width="1.3" fill="none"/><circle cx="5.6" cy="6.4" r="1.1"/><path d="M2.6 11.6 6 8.6l2.4 2.1 2.3-2 2.7 2.4" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
    titre: "Insérer une image",
    ouvre: `<img src="`,
    ferme: `" />`,
    demande: "image",
  },
];

/*  LES TROIS MENUS DE FORUMACTIF — taille, couleur, police. Ce sont
    des listes là-bas, donc des listes ici : un bouton qui demande
    « quelle taille ? » dans une boîte ferait trois clics au lieu
    d'un.

    LES VALEURS SONT CELLES DE SCEDITOR, relevées sur la vraie page.
    Les inventer donnerait des fiches qui ne ressemblent pas aux
    messages du reste du forum. */
const TAILLES = ["9", "10", "12", "14", "18", "24"] as const;
const POLICES = [
  "Arial",
  "Comic Sans MS",
  "Courier New",
  "Georgia",
  "Impact",
  "Times New Roman",
  "Trebuchet MS",
  "Verdana",
] as const;

/** L'adresse telle qu'elle peut entrer dans un `href`.
 *
 *  ── DEUX CHOSES, ET PAS UNE DE PLUS ───────────────────────────────
 *
 *  LE GUILLEMET SE NEUTRALISE, sinon il ferme l'attribut et le reste
 *  de l'adresse devient du balisage. Ce n'est pas une protection
 *  contre quelqu'un — le joueur écrit dans sa propre fiche — c'est
 *  une adresse collée depuis une barre d'adresse qui, un jour, en
 *  contiendra un.
 *
 *  ET `javascript:` NE PART PAS. Forumactif filtre les messages, donc
 *  il ne passerait pas ; mais on ne l'écrit pas pour autant, parce
 *  qu'une fiche porte le nom de son auteur et qu'on ne lui met pas ça
 *  dans la bouche. Une adresse sans protocole en reçoit un : c'est ce
 *  qu'on colle neuf fois sur dix.
 *
 *  Rend la chaîne vide si l'adresse n'a pas de sens — l'appelant
 *  n'insère alors rien. */
export function adresseDeLien(brut: string): string {
  const propre = brut.trim();
  if (propre === "") return "";
  if (/^(javascript|data|vbscript):/i.test(propre)) return "";
  const avec = /^(https?:\/\/|\/|#|mailto:)/i.test(propre) ? propre : `https://${propre}`;
  return avec.replace(/"/g, "&quot;");
}

// ── les deux zones ──────────────────────────────────────────────────

function lu(z: HTMLElement): string {
  return (z.innerText ?? z.textContent ?? "").replace(/ /g, " ");
}

/** La zone d'une fiche : un `contenteditable` en texte brut.
 *
 *  ── POURQUOI `execCommand` ET PAS UN CALCUL D'INDICES ──────────────
 *
 *  La façon évidente serait de lire le texte, de repérer la sélection
 *  en nombre de caractères, et de recoller la chaîne. Elle est fausse
 *  ici : dans une zone modifiable, un retour à la ligne est un
 *  `<br>`, que `Range.toString()` ne compte pas. Dans un pavé de trois
 *  paragraphes, la balise atterrirait deux ou trois caractères avant
 *  l'endroit visé — d'autant plus loin qu'on écrit long, c'est-à-dire
 *  exactement là où cette barre sert.
 *
 *  `insertText` remplace la sélection sans qu'on ait à la mesurer, il
 *  garde l'annulation du navigateur (Ctrl-Z défait l'insertion) et il
 *  émet lui-même l'évènement `input` que le reste écoute. Il est
 *  déprécié et il n'a pas de remplaçant : `beforeinput` ne s'écrit
 *  pas, et l'API de saisie ne sait pas faire ça.
 *
 *  LE REPLI, S'IL VENAIT À DISPARAÎTRE : on ajoute les deux balises à
 *  la fin du texte. C'est grossier, mais rien n'est perdu et le joueur
 *  voit ce qui s'est passé — plutôt qu'un bouton qui ne fait rien. */
export function zoneRiche(doc: Document, z: HTMLElement): ZoneDeTexte {
  let gardee: Range | null = null;
  const dedans = (sel: Selection | null): boolean =>
    sel !== null && sel.rangeCount > 0 && sel.anchorNode !== null &&
    z.contains(sel.anchorNode);

  return {
    element: z,
    focus: () => z.focus(),
    entourer(ouvre, ferme): void {
      z.focus();
      const sel = doc.getSelection();
      if (sel !== null && dedans(sel)) {
        const choisi = sel.toString();
        if (doc.execCommand("insertText", false, ouvre + choisi + ferme)) {
          //  RIEN DE SÉLECTIONNÉ : le curseur s'est posé APRÈS la
          //  balise fermante, donc on le ramène entre les deux —
          //  sinon il faudrait cliquer pour écrire au bon endroit.
          if (choisi === "" && sel.rangeCount > 0) {
            const r = sel.getRangeAt(0);
            const ou = r.startOffset - ferme.length;
            if (ou >= 0) {
              r.setStart(r.startContainer, ou);
              r.collapse(true);
              sel.removeAllRanges();
              sel.addRange(r);
            }
          }
          return;
        }
      }
      z.textContent = lu(z) + ouvre + ferme;
      z.dispatchEvent(new InputEvent("input", { bubbles: true }));
    },
    garderLaSelection(): void {
      const sel = doc.getSelection();
      gardee = dedans(sel) ? sel!.getRangeAt(0).cloneRange() : null;
    },
    rendreLaSelection(): void {
      z.focus();
      if (gardee === null) return;
      const sel = doc.getSelection();
      if (sel === null) return;
      sel.removeAllRanges();
      sel.addRange(gardee);
    },
    retirerLesBalises(): void {
      z.focus();
      const sel = doc.getSelection();
      if (!dedans(sel)) return;
      const choisi = sel!.toString();
      if (choisi === "") return;
      doc.execCommand("insertText", false, choisi.replace(/<\/?[a-z][^>]*>/gi, ""));
    },
  };
}

/** La zone de l'onglet Écrire : un `<textarea>`.
 *
 *  ICI LA SÉLECTION EST DEUX NOMBRES, et le piège du `<br>` n'existe
 *  pas : un retour à la ligne est un caractère. `setRangeText` fait
 *  donc tout le travail, en gardant l'annulation du navigateur.
 *
 *  ET IL FAUT ÉMETTRE `input` SOI-MÊME : `setRangeText` ne le fait
 *  pas, et c'est lui qui déclenche l'enregistrement différé, le
 *  compteur de mots et le filet local. Sans ça, une mise en forme
 *  posée juste avant de fermer l'onglet serait perdue. */
export function zoneSimple(z: HTMLTextAreaElement): ZoneDeTexte {
  let gardee: readonly [number, number] | null = null;

  const changer = (
    ouvre: string,
    ferme: string,
    de: number,
    a: number,
  ): void => {
    z.focus();
    z.setRangeText(ouvre + z.value.slice(de, a) + ferme, de, a, "select");
    //  AVEC UNE SÉLECTION, on la garde choisie — pour enchaîner gras
    //  puis italique sans re-sélectionner. SANS, le curseur va entre
    //  les deux balises, qui est l'endroit où on allait taper.
    const ouvert = de + ouvre.length;
    if (de === a) z.setSelectionRange(ouvert, ouvert);
    else z.setSelectionRange(ouvert, ouvert + (a - de));
    z.dispatchEvent(new InputEvent("input", { bubbles: true }));
  };

  return {
    element: z,
    focus: () => z.focus(),
    entourer: (ouvre, ferme) => changer(ouvre, ferme, z.selectionStart, z.selectionEnd),
    garderLaSelection(): void {
      gardee = [z.selectionStart, z.selectionEnd];
    },
    rendreLaSelection(): void {
      z.focus();
      if (gardee !== null) z.setSelectionRange(gardee[0], gardee[1]);
    },
    retirerLesBalises(): void {
      z.focus();
      const de = z.selectionStart;
      const a = z.selectionEnd;
      if (de === a) return;
      const propre = z.value.slice(de, a).replace(/<\/?[a-z][^>]*>/gi, "");
      z.setRangeText(propre, de, a, "select");
      z.dispatchEvent(new InputEvent("input", { bubbles: true }));
    },
  };
}

// ── la barre ────────────────────────────────────────────────────────

function el<T extends HTMLElement>(
  doc: Document,
  balise: string,
  classe = "",
  texte = "",
): T {
  const e = doc.createElement(balise) as T;
  if (classe !== "") e.className = classe;
  if (texte !== "") e.textContent = texte;
  return e;
}

/*  UNE ICÔNE DE BARRE. Elle est DÉCORATIVE : le nom du bouton vit
    dans son `aria-label` et son `title`, pas dans le dessin. */
export function icone(doc: Document, dessin: string): SVGElement {
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.innerHTML = dessin;
  return svg;
}

function petitBouton(
  doc: Document,
  texte: string,
  clic: () => void,
  classe: string,
): HTMLButtonElement {
  const b = el<HTMLButtonElement>(doc, "button", classe, texte);
  b.type = "button";
  b.addEventListener("click", clic);
  return b;
}

/*  UN MENU DE LA BARRE. Il revient à son intitulé après usage :
    sinon il afficherait « 18 » alors que la sélection suivante
    n'est pas en 18, et dirait donc quelque chose de faux. */
function menu(
  doc: Document,
  zone: ZoneDeTexte,
  intitule: string,
  dessin: string,
  valeurs: readonly string[],
  balises: (v: string) => readonly [string, string],
  suffixePx = false,
): HTMLElement {
  //  ── UNE ICÔNE QUI OUVRE UNE VRAIE LISTE ──────────────────────
  //
  //  « La taille et la police, tu peux aussi mettre une icône ? »
  //  — 25 novembre. Une liste déroulante montre forcément du texte
  //  quand elle est fermée : c'est ce qui faisait deux mots au
  //  milieu de dix-neuf dessins.
  //
  //  On la rend donc transparente et on pose l'icône dessous. Le
  //  `<select>` reste un vrai `<select>` — il garde son nom, le
  //  clavier l'atteint, et il ouvre la liste du système.
  const boite = el(doc, "span", "wmf-form__outil");
  boite.appendChild(icone(doc, dessin));
  const m = el<HTMLSelectElement>(doc, "select", "wmf-form__outil-menu");
  m.title = intitule;
  m.setAttribute("aria-label", intitule);
  m.appendChild(el<HTMLOptionElement>(doc, "option", "", intitule));
  for (const v of valeurs) {
    const o = el<HTMLOptionElement>(doc, "option", "", suffixePx ? `${v} px` : v);
    o.value = v;
    m.appendChild(o);
  }
  m.addEventListener("mousedown", () => zone.garderLaSelection());
  m.addEventListener("change", () => {
    if (m.value === "") return;
    zone.rendreLaSelection();
    const [ouvre, ferme] = balises(m.value);
    zone.entourer(ouvre, ferme);
    m.selectedIndex = 0;
  });
  boite.appendChild(m);
  return boite;
}

//  ── LE LIEN DEMANDE SON ADRESSE ────────────────────────────────
//
//  Insérer `<a href="">` et laisser le joueur viser l'intérieur des
//  guillemets, c'est lui demander de comprendre ce qu'est un
//  attribut. Le bouton ouvre donc un champ, et pose le lien complet.
//
//  LA SÉLECTION EST GARDÉE AVANT D'OUVRIR LE CHAMP. Dès qu'on y tape,
//  le curseur a quitté la zone et la sélection n'existe plus : sans
//  cette copie, le lien se poserait autour de rien.
function ouvrirLAdresse(
  doc: Document,
  zone: ZoneDeTexte,
  barre: HTMLElement,
  b: Balise,
): void {
  const existant = barre.nextElementSibling;
  if (existant !== null && existant.classList.contains("wmf-form__lien")) {
    existant.remove();
    return;
  }
  zone.garderLaSelection();

  const boite = el(doc, "div", "wmf-form__lien");
  const champ = el<HTMLInputElement>(doc, "input", "inputbox");
  champ.type = "url";
  champ.placeholder = "https://…";
  const pourLImage = b.demande === "image";
  champ.setAttribute(
    "aria-label",
    pourLImage ? "L'adresse de l'image" : "L'adresse du lien",
  );

  const fermer = (): void => {
    boite.remove();
    zone.focus();
  };
  const poser = (): void => {
    const ou = adresseDeLien(champ.value);
    if (ou === "") {
      champ.focus();
      return;
    }
    boite.remove();
    //  ON REMET LA SÉLECTION D'AVANT : c'est elle qui décide quel
    //  texte devient cliquable.
    zone.rendreLaSelection();
    //  L'IMAGE N'ENTOURE RIEN : elle se pose. On écrit donc la
    //  balise entière d'un coup, là où le lien enveloppe le texte
    //  choisi.
    if (pourLImage) zone.entourer(`<img src="${ou}" />`, "");
    else zone.entourer(`<a href="${ou}">`, "</a>");
  };

  champ.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      poser();
    } else if (e.key === "Escape") {
      e.preventDefault();
      fermer();
    }
  });
  boite.append(
    champ,
    petitBouton(
      doc,
      pourLImage ? "Poser l'image" : "Poser le lien",
      poser,
      "button2 wmf-form__poser",
    ),
    petitBouton(doc, "Annuler", fermer, "button2 wmf-form__annuler"),
  );
  barre.after(boite);
  champ.focus();
}

/** Le bouton des smileys, et sa planche.
 *
 *  « Je trouve un peu dommage de ne pas pouvoir mettre de smiley ?
 *  histoire de rendre le texte un peu plus "joyeux" ? » — un membre, sur
 *  « Ce que j'attends » d'un pré-lien de groupe, 1er janvier 2027.
 *
 *  LA PLANCHE S'OUVRE DANS LA BARRE, sur sa propre ligne : la barre vit
 *  tantôt dans une grille, tantôt dans une carte de hauteur fixe, et un
 *  bloc posé à côté d'elle y prendrait la place d'une colonne. ELLE RESTE
 *  OUVERTE : on en met souvent deux. */
function boutonDesSmileys(doc: Document, zone: ZoneDeTexte, barre: HTMLElement): HTMLElement {
  const bouton = el<HTMLButtonElement>(doc, "button", "wmf-form__balise");
  bouton.type = "button";
  bouton.title = "Insérer un smiley";
  bouton.setAttribute("aria-label", "Insérer un smiley");
  bouton.setAttribute("aria-expanded", "false");
  bouton.appendChild(icone(
    doc,
    `<circle cx="8" cy="8" r="6.2" stroke="currentColor" stroke-width="1.3" fill="none"/>` +
      `<circle cx="5.8" cy="6.6" r="1"/><circle cx="10.2" cy="6.6" r="1"/>` +
      `<path d="M5.2 9.8c.7 1.100 1.700 1.600 2.800 1.600s2.100-.5 2.800-1.600" ` +
      `stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/>`,
  ));
  const fermer = (): void => {
    barre.querySelector(".wmf-form__smileys")?.remove();
    bouton.setAttribute("aria-expanded", "false");
  };
  bouton.addEventListener("mousedown", (e) => e.preventDefault());
  bouton.addEventListener("click", () => {
    if (bouton.getAttribute("aria-expanded") === "true") return fermer();
    const planche = el(doc, "div", "wmf-form__smileys");
    planche.setAttribute("role", "group");
    planche.setAttribute("aria-label", "Les smileys");
    for (const s of SMILEYS) {
      const b = el<HTMLButtonElement>(doc, "button", "wmf-form__smiley", s);
      b.type = "button";
      b.setAttribute("aria-label", `Ajouter ${s}`);
      //  LE CURSEUR NE PART PAS de la zone : le smiley se pose où il est.
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", () => zone.entourer(s, ""));
      planche.appendChild(b);
    }
    planche.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      fermer();
      bouton.focus();
    });
    barre.appendChild(planche);
    bouton.setAttribute("aria-expanded", "true");
  });
  return bouton;
}

/** La barre de mise en forme d'une zone. À poser au-dessus d'elle.
 *
 *  `mousedown` EST ANNULÉ SUR CHAQUE BOUTON, ET C'EST TOUTE L'ASTUCE.
 *  Sans ça, appuyer sur le bouton sort le curseur de la zone et efface
 *  la sélection avant même que le clic arrive : on mettrait les
 *  balises autour de rien, à un endroit quelconque. */
export function poserLaBarreDeBalises(doc: Document, zone: ZoneDeTexte): HTMLElement {
  const barre = el(doc, "div", "wmf-form__balises");
  barre.setAttribute("role", "group");
  barre.setAttribute("aria-label", "Mettre en forme le texte");

  const separateur = (): void => {
    const trait = el(doc, "span", "wmf-form__balises-trait");
    trait.setAttribute("aria-hidden", "true");
    barre.appendChild(trait);
  };

  for (const b of BALISES) {
    if (b.groupe === true) separateur();
    const nom = b.titre ?? b.mot;
    const bouton = el<HTMLButtonElement>(doc, "button", "wmf-form__balise");
    bouton.type = "button";
    bouton.title = nom;
    //  LE NOM EST LÀ, MAIS PLUS À L'ÉCRAN : une icône sans nom
    //  accessible est un bouton muet pour qui lit la page autrement
    //  qu'avec les yeux.
    bouton.setAttribute("aria-label", nom);
    bouton.appendChild(icone(doc, b.dessin));
    bouton.addEventListener("mousedown", (e) => e.preventDefault());
    bouton.addEventListener(
      "click",
      b.demande === undefined
        ? () => zone.entourer(b.ouvre, b.ferme)
        : () => ouvrirLAdresse(doc, zone, barre, b),
    );
    barre.appendChild(bouton);
  }
  barre.appendChild(boutonDesSmileys(doc, zone, barre));

  barre.appendChild(menu(
    doc,
    zone,
    "Taille",
    //  DEUX « A » DE TAILLES DIFFÉRENTES : l'icône de la taille de
    //  police dans tous les éditeurs, y compris celui de Forumactif.
    `<text x="1" y="13" font-size="8" font-family="Georgia, serif">A</text>` +
      `<text x="7" y="13" font-size="13" font-family="Georgia, serif">A</text>`,
    TAILLES,
    (v) => [`<span style="font-size:${v}px">`, "</span>"],
    true,
  ));
  barre.appendChild(menu(
    doc,
    zone,
    "Police",
    `<text x="8" y="13" text-anchor="middle" font-size="13" ` +
      `font-family="Georgia, serif">Aa</text>`,
    POLICES,
    (v) => [`<span style="font-family:${v}">`, "</span>"],
  ));

  //  LA COULEUR EST LE SEUL ENDROIT OÙ UNE LISTE NE SUFFIT PAS :
  //  Forumactif y ouvre une palette, et nous n'avons pas à deviner
  //  quelles couleurs un joueur voudra. Le sélecteur du navigateur
  //  les a toutes, et il est natif, donc accessible au clavier.
  const couleur = el<HTMLInputElement>(doc, "input", "wmf-form__couleur");
  couleur.type = "color";
  couleur.value = "#275e7a";
  couleur.title = "Couleur";
  couleur.setAttribute("aria-label", "Couleur du texte");
  couleur.addEventListener("mousedown", () => zone.garderLaSelection());
  couleur.addEventListener("change", () => {
    zone.rendreLaSelection();
    zone.entourer(`<span style="color:${couleur.value}">`, "</span>");
  });
  barre.appendChild(couleur);

  separateur();

  //  « SUPPRIMER LE FORMATAGE » RETIRE LES BALISES ÉCRITES, parce
  //  qu'ici elles SONT du texte : la zone est en texte brut, et
  //  « <b>mardi</b> » y est une suite de caractères comme une autre.
  //  Rien à démêler dans un arbre, une expression suffit.
  const propre = el<HTMLButtonElement>(doc, "button", "wmf-form__balise");
  propre.type = "button";
  propre.title = "Supprimer le formatage du texte";
  propre.setAttribute("aria-label", "Supprimer le formatage du texte");
  propre.appendChild(icone(
    doc,
    `<path d="M6.2 12.6 2.4 8.8a1.4 1.4 0 0 1 0-2l4.9-4.9a1.4 1.4 0 0 1 2 0l3.8` +
      ` 3.8a1.4 1.4 0 0 1 0 2l-5.6 5.6z" stroke="currentColor" stroke-width="1.3"` +
      ` fill="none"/><path d="M6.2 12.6h7.4" stroke="currentColor"` +
      ` stroke-width="1.3" stroke-linecap="round" fill="none"/>`,
  ));
  propre.addEventListener("mousedown", (e) => e.preventDefault());
  propre.addEventListener("click", () => zone.retirerLesBalises());
  barre.appendChild(propre);

  return barre;
}
