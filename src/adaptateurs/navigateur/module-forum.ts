import { FIL_D_ARIANE } from "./catalogue.ts";
import {
  aideDuRaccourci,
  ICONE_DU_BOUTON,
  iconeDuRaccourci,
  NOM_DU_BOUTON,
} from "../../navigateur/raccourcis.ts";
/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-forum.ts
//
//  COUVERT PAR : outils/zone.mjs — la vraie page d'un forum montée dans
//  un navigateur, avec et sans sous-forums.
//  (Garde-fou n° 22 : un module d'interface sans test unitaire doit dire
//   quel harnais le monte, et ce harnais doit tourner dans le CI.)
//
//  Le préambule que Forumactif pose avant notre gabarit.
//
//  ── CE QU'ON A MESURÉ, LE 27 OCTOBRE ───────────────────────────────
//
//  « Les catégories sont cassées et les sujets s'affichent en double »,
//  sur `/f2-notice-d-utilisation`. Relevé sur le forum, connectée :
//
//  | forum                   | sous-forums | sujets en double |
//  | f2  Notice d'utilisation|     oui     |       OUI        |
//  | f18 Station Service     |     oui     |       OUI        |
//  | f56 Les informations    |     non     |       non        |
//  | f19 Arène Feu           |     non     |       non        |
//  | f36 Steppes Arides      |     non     |       non        |
//
//  La règle est là : **un forum qui a des sous-forums reçoit, AVANT
//  notre gabarit, un bloc d'index complet** — `div.forabg` (les
//  sous-forums), `ul.linklist.top`, puis `div.forumbg` qui répète la
//  liste des sujets. Ce préambule est posé par Forumactif lui-même ; il
//  ne vient pas de `viewforum_body`, et retirer `{BOARD_INDEX}` de ce
//  gabarit n'y a rien changé — vérifié après publication.
//
//  Il tombe hors de `.wm-forum`, donc :
//  · la copie des sujets s'affiche nue, sans rien de notre feuille —
//    « les catégories sont cassées », c'est elle ;
//  · et les sujets se lisent deux fois.
//
//  ── CE QU'ON EN FAIT ───────────────────────────────────────────────
//
//  On ne jette pas tout : la liste des sous-forums est la SEULE source
//  de l'arène, du colosseum et du marché sur une page de ville. On la
//  garde, on la range dans la mise en page, et on ne jette que ce qui
//  est en double.
//
//  Sans ce fichier, la page reste lisible : les sujets y sont deux
//  fois, le premier bloc sans style. C'est laid, ce n'est pas cassé.
// ════════════════════════════════════════════════════════════════════

/** Posée sur le corps quand le préambule a été rangé. Elle ne sert à
 *  rien d'autre qu'à le dire : aucune règle de la feuille ne s'y
 *  accroche, et un test s'en sert pour distinguer « il n'y avait rien
 *  à ranger » de « on n'a pas tourné ». */
export const CLASSE_RANGEE = "wm-forum-range";

export type Rangement = {
  /** Les blocs de sujets en double qu'on a retirés. */
  readonly doublons: number;
  /** Les listes de sous-forums remontées dans la mise en page. */
  readonly remontes: number;
};

/**
 * Range le préambule de Forumactif sur une page de forum.
 *
 * Ne fait rien du tout hors d'une page de forum — c'est `.wm-forum`,
 * posée par `viewforum_body`, qui sert de clé. L'index n'en a pas, et
 * le préambule y est la page elle-même : s'y attaquer la viderait.
 *
 * Idempotent : la classe de corps arrête le second passage.
 */
export function rangerLePreambuleDuForum(doc: Document): Rangement {
  const rien = { doublons: 0, remontes: 0 };

  const forum = doc.querySelector(".wm-forum");
  if (forum === null) return rien;

  const corps = doc.querySelector("#modernbb") ?? doc.body;
  if (corps !== null && corps.classList.contains(CLASSE_RANGEE)) return rien;

  //  LA SECTION OÙ TOUT DOIT FINIR. Si le gabarit a changé et qu'elle
  //  n'existe plus, on ne déplace rien : mieux vaut un préambule mal
  //  placé qu'une liste de sous-forums jetée au hasard dans la page.
  const section = forum.querySelector(".wm-forum__section");

  //  ── LA GARDE QUI COMPTE ────────────────────────────────────────
  //
  //  On ne retire un bloc de sujets que s'il en reste un DANS notre
  //  mise en page. Sur un forum sans sous-forum il n'y a pas de
  //  préambule du tout, et sur une page qu'on n'a pas prévue, cette
  //  condition est fausse : on ne touche à rien plutôt que de faire
  //  disparaître la seule liste de sujets de la page.
  const dedans = forum.querySelectorAll(".forumbg").length;
  const dehors = [...doc.querySelectorAll(".forumbg")].filter((b) => !forum.contains(b));

  let doublons = 0;
  if (dedans > 0) {
    for (const bloc of dehors) {
      bloc.remove();
      doublons++;
    }
  }

  //  ── LES SOUS-FORUMS REMONTENT, ILS NE DISPARAISSENT PAS ────────
  //
  //  Ils portent déjà leur propre titre — `li.header` dit « NOTICE
  //  D'UTILISATION », « STATION SERVICE » — donc on ne leur invente
  //  pas de bande : on les pose avant la section des sujets, dans
  //  `.wm-forum`, et ils prennent le cadre comme le reste.
  let remontes = 0;
  for (const bloc of [...doc.querySelectorAll(".forabg")].filter((b) => !forum.contains(b))) {
    if (section === null) break;
    section.parentNode?.insertBefore(bloc, section);
    remontes++;
  }

  //  ── LES LIGNES ORPHELINES ──────────────────────────────────────
  //
  //  « J'ai toujours un doublon en haut des catégories », 28 octobre,
  //  sur `/f2`. Les sujets, eux, ne doublaient plus : ce qui restait
  //  était un `dl.icon` et un `li.row` NUS, posés avant `.wm-forum`,
  //  hors de toute liste — les sous-forums une seconde fois, sans
  //  leur `<ul>`. Forumactif les sert ainsi dans son préambule, et
  //  nos modules de catégories les avaient même habillés, ce qui les
  //  rendait crédibles.
  //
  //  On ne les retire QUE si on a déjà rangé quelque chose : sur une
  //  page qu'on n'a pas prévue, un `li.row` hors liste peut être tout
  //  autre chose, et mieux vaut un doublon qu'un trou.
  if (doublons > 0 || remontes > 0) {
    for (const nu of doc.querySelectorAll("li.row, dl.icon")) {
      if (forum.contains(nu)) continue;
      //  Dans une liste, il est à sa place — c'est le cas de tout ce
      //  qui vit dans un `.forabg` qu'on vient de remonter.
      if (nu.closest("ul") !== null) continue;
      nu.remove();
      doublons++;
    }
  }

  //  La barre de liens que le préambule traîne derrière lui : elle
  //  répète « Nouveau sujet » et le fil d'Ariane, que notre gabarit
  //  pose déjà plus bas. On ne la retire que si elle est restée
  //  orpheline, hors de `.wm-forum`.
  if (doublons > 0 || remontes > 0) {
    for (const liste of doc.querySelectorAll("ul.linklist")) {
      if (!forum.contains(liste)) liste.remove();
    }
  }

  if (doublons > 0 || remontes > 0) corps?.classList.add(CLASSE_RANGEE);
  return { doublons, remontes };
}

/** Ce qu'on écrit entre deux maillons du fil d'Ariane. Un chevron fin,
 *  pas le « :: » de ModernBB : deux points doublés, c'est une syntaxe
 *  de code, et on lit un chemin. */
export const SEPARATEUR = "›";

/**
 * Remplace les séparateurs du fil d'Ariane par un chevron à nous.
 * Rend le nombre de séparateurs posés.
 *
 * ── POURQUOI CE N'EST PAS DU CSS ───────────────────────────────────
 *
 * « Améliore comment il est construit, je le trouve pas élégant », 27
 * octobre. Le fil s'écrit « WILD MYSTERY :: Zones Sauvages :: Zones
 * Palier 1 :: Steppes Arides ».
 *
 * Les « :: » ne sont ni des pseudo-éléments — vérifié sur le forum,
 * `::before` et `::after` des `a.nav` valent `none` — ni des balises :
 * ce sont des NŒUDS DE TEXTE, servis tels quels par `{NAV_CAT_DESC}`.
 * Aucun sélecteur ne les atteint, donc aucune feuille ne peut les
 * changer. Il faut les remplacer dans le document.
 *
 * Idempotent : un fil déjà refait ne contient plus de nœud de texte à
 * remplacer, donc le second passage ne trouve rien à faire.
 */
export function refaireLeFilDAriane(doc: Document): number {
  const fil = doc.querySelector(FIL_D_ARIANE);
  if (fil === null) return 0;

  let poses = 0;
  //  On copie la liste avant de modifier : on remplace des enfants
  //  pendant qu'on les parcourt, et `childNodes` est vivante.
  for (const noeud of [...fil.childNodes]) {
    if (noeud.nodeType !== 3) continue;
    const texte = noeud.textContent ?? "";
    //  Les blancs entre deux balises ne sont pas des séparateurs : on
    //  ne touche qu'aux nœuds qui portent vraiment quelque chose.
    if (texte.trim() === "") continue;

    const span = doc.createElement("span");
    span.className = "wm-ariane__separateur";
    span.setAttribute("aria-hidden", "true");
    span.textContent = SEPARATEUR;
    noeud.parentNode?.replaceChild(span, noeud);
    poses++;
  }
  return poses;
}

const SVG = "http://www.w3.org/2000/svg";

/** Une icône au trait, décorative : le nom du lien dit déjà tout, un
 *  lecteur d'écran n'a pas à l'entendre deux fois. */
function icone(doc: Document, traces: readonly string[]): SVGSVGElement {
  const svg = doc.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("class", `${CLASSE_MENU}__icone`);
  for (const d of traces) {
    const trace = doc.createElementNS(SVG, "path");
    trace.setAttribute("d", d);
    svg.appendChild(trace);
  }
  return svg;
}

/** Le menu posé à la place de la barre des raccourcis. Exportée parce
 *  que le harnais la cherche, et qu'il doit chercher LA valeur du code. */
export const CLASSE_MENU = "wm-raccourcis";

/**
 * Replie les quatre raccourcis de recherche derrière un seul bouton.
 *
 * « Raccourcis », 22 décembre : la piste C, un bouton qui déplie la
 * liste, chaque lien avec une ligne qui dit ce qu'il cherche.
 *
 * UN `<details>`, PAS UN MENU ÉCRIT À LA MAIN. Le navigateur sait déjà
 * l'ouvrir au clavier, l'annoncer comme dépliable et le garder ouvert
 * ou fermé ; on n'ajoute que ce qu'il ne fait pas : se refermer quand
 * on clique ailleurs, ou sur Échap.
 *
 * LES LIENS SONT DÉPLACÉS, PAS RECOPIÉS. Ce sont ceux du gabarit, avec
 * leurs adresses : une copie laisserait deux jeux de liens dans la
 * page. Sans ce script, la barre du gabarit reste telle quelle, et elle
 * est déjà lisible.
 *
 * Rend `true` s'il a replié, `false` hors d'une page de forum, sans
 * barre, ou au second passage.
 */
export function replierLesRaccourcis(doc: Document): boolean {
  const barre = doc.querySelector(".wm-forum .wm-forum__raccourcis");
  if (barre === null || barre.querySelector(`.${CLASSE_MENU}`) !== null) return false;
  const liens = [...barre.querySelectorAll<HTMLAnchorElement>(":scope > a")];
  if (liens.length === 0) return false;

  const menu = doc.createElement("details");
  menu.className = CLASSE_MENU;
  const bouton = doc.createElement("summary");
  bouton.className = `${CLASSE_MENU}__bouton`;
  bouton.append(icone(doc, ICONE_DU_BOUTON), NOM_DU_BOUTON);
  const liste = doc.createElement("div");
  liste.className = `${CLASSE_MENU}__liste`;

  for (const lien of liens) {
    const adresse = lien.getAttribute("href") ?? "";
    const textes = doc.createElement("span");
    textes.className = `${CLASSE_MENU}__textes`;
    const nom = doc.createElement("span");
    nom.className = `${CLASSE_MENU}__nom`;
    nom.textContent = lien.textContent?.trim() ?? "";
    textes.appendChild(nom);
    const aide = aideDuRaccourci(adresse);
    if (aide !== null) {
      const ligne = doc.createElement("span");
      ligne.className = `${CLASSE_MENU}__aide`;
      ligne.textContent = aide;
      textes.appendChild(ligne);
    }
    //  SANS ICÔNE CONNUE, une case vide de même largeur : les noms
    //  restent alignés d'un lien à l'autre.
    const traces = iconeDuRaccourci(adresse);
    const dessin = traces === null ? doc.createElement("span") : icone(doc, traces);
    if (traces === null) dessin.setAttribute("class", `${CLASSE_MENU}__icone`);
    lien.replaceChildren(dessin, textes);
    liste.appendChild(lien);
  }

  menu.append(bouton, liste);
  barre.appendChild(menu);

  //  SE REFERMER : un clic hors du menu, ou Échap depuis dedans. Échap
  //  rend le focus au bouton, pour qu'on ne le perde pas dans la page.
  doc.addEventListener("click", (e) => {
    if (menu.open && e.target instanceof Node && !menu.contains(e.target)) menu.open = false;
  });
  menu.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !menu.open) return;
    menu.open = false;
    bouton.focus();
  });
  return true;
}
