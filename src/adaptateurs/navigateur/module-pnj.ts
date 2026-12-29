// ════════════════════════════════════════════════════════════════════
//  LES PNJ DANS LES MESSAGES — le profil devient le PNJ, et trois blocs
//  qui donnent l'impression d'être dans le jeu.
//
//  « J'adore l'idée que le profil devienne le PNJ […] J'adore l'annonce
//  officielle, la D, la E. » — 28 décembre 2026, sur la maquette.
//
//  ── CE QU'ÉCRIT LE STAFF, DEPUIS LE COMPTE DU MAÎTRE DU JEU ─────────
//
//    <div data-wm-pnj="syrus"> … le message … </div>
//        → la colonne de profil devient celle du Prof. Syrus, et le
//          message prend ses couleurs ;
//    <div data-wm-annonce data-wm-titre="…" data-wm-image="phenacit"> … </div>
//        → l'annonce officielle : bandeau, sceau, signature du PNJ ;
//    <div data-wm-obscur="359" data-wm-niveau="32" data-wm-etoiles="4"
//         data-wm-lieu="Île Ténèbra"> … </div>
//        → un Pokémon Obscur apparaît ;
//    <div data-wm-mission="014" data-wm-pour="…" data-wm-ou="…"
//         data-wm-avant="…" data-wm-gain="…"> … </div>
//        → la mission du PNJ (Syrus, ou le Boss pour le Groupe Ombre).
//
//  Les attributs `data-wm-*` passent la liste blanche des messages :
//  la boutique et les défis s'en servent déjà.
//
//  ── UN JOUEUR QUI ÉCRIT LA MÊME CHOSE N'OBTIENT RIEN ────────────────
//
//  Seuls /u1 et /u3 parlent en PNJ (`peutParlerEnPnj`). Chez les
//  autres, les `div` restent des `div` : le texte se lit, sans profil
//  ni bloc. Tout est posé par `textContent` et par des adresses que ce
//  module fabrique lui-même — jamais une adresse lue dans un message.
//
//  ── CE QUI N'EST PAS DU JEU ─────────────────────────────────────────
//
//  COUVERT PAR : outils/pnj.mjs
//
//  L'apparition et la mission sont des AFFICHAGES. Elles ne créent ni
//  rencontre ni mission en base : la relève ne les lit pas.
// ════════════════════════════════════════════════════════════════════

import {
  type Apparition,
  lignesDeMission,
  lireLApparition,
  numeroDeMission,
  peutParlerEnPnj,
  photoDuBandeau,
  type Pnj,
  pnjDeLaCle,
} from "../../navigateur/pnj.ts";

/** L'illustration officielle, au même commit que les annexes : une
 *  adresse qui ne bouge pas. Réduite à l'affichage, jamais agrandie. */
export const ILLUSTRATION =
  "https://raw.githubusercontent.com/PokeAPI/sprites/bfb75391935310368065096fa08c51e8970bc43e" +
  "/sprites/pokemon/other/official-artwork";

export type DecorDesPnj = {
  readonly pnj: readonly Pnj[];
  /** Le nom français d'une espèce, pour l'apparition. */
  readonly especes: ReadonlyMap<number, string>;
  /** `…/assets/` du dépôt, pour les photos de bandeau. */
  readonly assets: string | null;
};

const FAIT = "data-wm-pnj-pose";

function elt<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  classe: string,
  texte?: string,
): HTMLElementTagNameMap[K] {
  const n = doc.createElement(tag);
  if (classe !== "") n.className = classe;
  if (texte !== undefined) n.textContent = texte;
  return n;
}

function image(doc: Document, src: string, classe: string): HTMLImageElement {
  const i = doc.createElement("img");
  i.className = classe;
  i.src = src;
  i.alt = "";
  i.loading = "lazy";
  i.decoding = "async";
  return i;
}

/** Le numéro du compte qui a posté ce message, ou rien. */
export function posteurDuMessage(post: Element): number | null {
  const brut = post.querySelector(".postprofile-avatar[data-id]")?.getAttribute("data-id") ??
    post.querySelector(".postprofile-name a[href*='/u']")?.getAttribute("href")
      ?.match(/\/u(\d+)/)?.[1] ??
    null;
  if (brut === null || !/^\d+$/.test(brut.trim())) return null;
  return Number(brut);
}

/** Le portrait d'un PNJ : son image, ou ses Pokémon emblèmes. */
function portrait(doc: Document, p: Pnj, classe: string): HTMLElement {
  const rond = elt(doc, "span", classe);
  if (p.portrait !== null) {
    rond.classList.add(`${classe}--photo`);
    rond.append(image(doc, p.portrait, `${classe}-image`));
    return rond;
  }
  if (p.emblemes.length > 1) rond.classList.add(`${classe}--duo`);
  for (const n of p.emblemes.slice(0, 2)) {
    rond.append(image(doc, `${ILLUSTRATION}/${n}.png`, `${classe}-image`));
  }
  return rond;
}

/** La colonne de profil du PNJ. */
function carteDuPnj(doc: Document, p: Pnj): HTMLElement {
  const carte = elt(doc, "div", "wm-pnj-carte");
  carte.append(
    portrait(doc, p, "wm-pnj-carte__portrait"),
    elt(doc, "b", "wm-pnj-carte__nom", p.nom),
    elt(doc, "span", "wm-pnj-carte__pastille", p.titre === "" ? "PNJ" : `PNJ · ${p.titre}`),
  );
  if (p.lieu !== "") carte.append(elt(doc, "span", "wm-pnj-carte__lieu", p.lieu));
  //  L'ÉQUIPE D'UN GARDIEN : le premier se montre, les autres non.
  //  « On montre le premier, on cache les autres » — la maquette E.
  if (p.equipe.length > 0) {
    const equipe = elt(doc, "span", "wm-pnj-carte__equipe");
    equipe.setAttribute("aria-label", `Équipe de ${p.equipe.length} Pokémon`);
    p.equipe.forEach((n, i) => {
      const case_ = elt(doc, "span", "wm-pnj-carte__membre");
      if (i === 0) case_.append(image(doc, `${ILLUSTRATION}/${n}.png`, "wm-pnj-carte__sprite"));
      else {
        case_.classList.add("wm-pnj-carte__membre--cache");
        case_.textContent = "?";
      }
      equipe.append(case_);
    });
    carte.append(equipe);
  }
  return carte;
}

/** Le contenu d'un bloc, déplacé dans le corps de son habillage. */
function deplacer(bloc: Element, vers: Element): void {
  while (bloc.firstChild !== null) vers.append(bloc.firstChild);
}

function habillerLAnnonce(
  doc: Document,
  bloc: HTMLElement,
  p: Pnj | null,
  d: DecorDesPnj,
): void {
  const titre = (bloc.getAttribute("data-wm-titre") ?? "").trim().slice(0, 120);
  const photo = photoDuBandeau(bloc.getAttribute("data-wm-image"));
  const corps = elt(doc, "div", "wm-pnj-annonce__texte");
  deplacer(bloc, corps);
  bloc.classList.add("wm-pnj-annonce");

  const bandeau = elt(doc, "div", "wm-pnj-annonce__bandeau");
  if (photo !== null && d.assets !== null) {
    bandeau.classList.add("wm-pnj-annonce__bandeau--photo");
    bandeau.style.setProperty("--pnj-photo", `url("${d.assets}zones/${photo}.jpg")`);
  }
  const tete = elt(doc, "div", "wm-pnj-annonce__titre");
  tete.append(
    elt(
      doc,
      "p",
      "wm-pnj-annonce__surtitre",
      p === null ? "Annonce" : `${p.lieu || p.nom} · Annonce`,
    ),
  );
  if (titre !== "") tete.append(elt(doc, "h3", "wm-pnj-annonce__grand", titre));
  bandeau.append(tete);

  //  LES PAROLES DU PNJ DANS L'ANNONCE (28 décembre : « du texte
  //  d'intro normal + des paroles de Michael »). Le texte autour se lit
  //  comme une annonce ; ce qui est dans `data-wm-parole` devient une
  //  réplique, avec le PNJ et sa bulle. Le sceau n'a plus lieu d'être :
  //  le PNJ est là, en personne.
  const paroles = p === null
    ? []
    : [...corps.querySelectorAll<HTMLElement>("[data-wm-parole]")];
  for (const parole of paroles) {
    if (p === null) break;
    const replique = creerLaReplique(doc, p, d);
    const texte = replique.querySelector(".wm-pnj-bulle__texte");
    while (parole.firstChild !== null) texte?.append(parole.firstChild);
    parole.replaceWith(replique);
  }
  const bas = elt(doc, "div", "wm-pnj-annonce__corps");
  if (paroles.length > 0) bloc.classList.add("wm-pnj-annonce--paroles");
  else if (p !== null) bas.append(portrait(doc, p, "wm-pnj-annonce__sceau"));
  if (p !== null) corps.append(elt(doc, "p", "wm-pnj-annonce__signature", p.signature));
  bas.append(corps);
  bloc.append(bandeau, bas);
}

function etoiles(doc: Document, n: number): HTMLElement {
  const rang = elt(doc, "span", "wm-pnj-obscur__etoiles");
  rang.setAttribute("aria-label", `Conscience : ${n} étoile${n > 1 ? "s" : ""} sur 5`);
  for (let i = 0; i < 5; i += 1) {
    rang.append(
      elt(doc, "span", i < n ? "wm-pnj-obscur__etoile" : "wm-pnj-obscur__etoile--vide", "★"),
    );
  }
  return rang;
}

function habillerLApparition(
  doc: Document,
  bloc: HTMLElement,
  a: Apparition,
  d: DecorDesPnj,
): void {
  const texte = elt(doc, "div", "wm-pnj-obscur__texte");
  deplacer(bloc, texte);
  bloc.classList.add("wm-pnj-obscur");
  const nom = d.especes.get(a.espece) ?? null;

  const bete = elt(doc, "div", "wm-pnj-obscur__bete");
  bete.append(image(doc, `${ILLUSTRATION}/${a.espece}.png`, "wm-pnj-obscur__image"));
  const info = elt(doc, "div", "wm-pnj-obscur__info");
  info.append(
    elt(
      doc,
      "p",
      "wm-pnj-obscur__surtitre",
      a.lieu === "" ? "Une ombre surgit" : `${a.lieu} · Une ombre surgit`,
    ),
    elt(
      doc,
      "h3",
      "wm-pnj-obscur__titre",
      nom === null ? "Un Pokémon obscur apparaît" : `Un ${nom} obscur apparaît`,
    ),
  );
  if (a.etoiles !== null) info.append(etoiles(doc, a.etoiles));
  if (texte.textContent?.trim() !== "") info.append(texte);
  const faits = elt(doc, "div", "wm-pnj-obscur__faits");
  if (a.niveau !== null) faits.append(elt(doc, "span", "", `Niveau ${a.niveau}`));
  if (a.etoiles !== null) faits.append(elt(doc, "span", "", `Conscience ${a.etoiles} sur 5`));
  if (faits.childElementCount > 0) info.append(faits);
  bloc.append(bete, info);
}

function habillerLaMission(doc: Document, bloc: HTMLElement, p: Pnj | null): void {
  const attr = (n: string) => bloc.getAttribute(n);
  const texte = elt(doc, "div", "wm-pnj-mission__texte");
  deplacer(bloc, texte);
  bloc.classList.add("wm-pnj-mission");

  const tete = elt(doc, "div", "wm-pnj-mission__tete");
  tete.append(elt(doc, "h3", "wm-pnj-mission__titre", p?.mission ?? "Mission"));
  const numero = numeroDeMission(attr("data-wm-mission"));
  if (numero !== null) tete.append(elt(doc, "span", "wm-pnj-mission__numero", `N° ${numero}`));

  const corps = elt(doc, "div", "wm-pnj-mission__corps");
  corps.append(texte);
  const lignes = lignesDeMission(attr);
  if (lignes.length > 0) {
    const grille = elt(doc, "div", "wm-pnj-mission__lignes");
    for (const l of lignes) {
      const case_ = elt(doc, "div", "wm-pnj-mission__ligne");
      case_.append(elt(doc, "span", "wm-pnj-mission__mot", l.mot), elt(doc, "b", "", l.valeur));
      grille.append(case_);
    }
    corps.append(grille);
  }
  bloc.append(tete, corps);
}

const BLOCS = "[data-wm-annonce], [data-wm-obscur], [data-wm-mission]";

/** Un nœud qui ne dit rien : un blanc, ou un retour à la ligne. */
const muet = (n: Node): boolean =>
  (n.nodeType === 3 && (n.textContent ?? "").trim() === "") ||
  (n.nodeType === 1 && (n as Element).tagName === "BR");

/** LA BULLE DE DIALOGUE, comme dans les jeux (28 décembre : « rajoute
 *  aussi une bulle de message pour que ça ressemble un peu au jeu »).
 *
 *  CE QUE LE PNJ DIT EST MIS EN BULLES, ce qu'il montre non : les
 *  morceaux de texte entre deux blocs (annonce, apparition, mission)
 *  deviennent chacun une bulle à son nom, et les blocs restent entre
 *  elles. Un message qui ne contient qu'un bloc n'a pas de bulle. */
/** UNE RÉPLIQUE, vide : le PNJ à gauche, sa bulle à droite, la pointe
 *  de la bulle tournée vers lui — comme dans les jeux (« j'ai besoin
 *  d'être vraiment plongée dans l'univers », 28 décembre). On y range
 *  ensuite ce que le PNJ dit, dans `.wm-pnj-bulle__texte`. */
function creerLaReplique(doc: Document, p: Pnj, d: DecorDesPnj): HTMLElement {
  const replique = elt(doc, "div", "wm-pnj-replique");
  const bulle = elt(doc, "div", "wm-pnj-bulle");
  //  LE LIEU DU PNJ PASSE DERRIÈRE SES MOTS, très voilé : le labo de
  //  Samaragd derrière Syrus, l'Île Ténèbra derrière le Boss.
  if (p.decor !== null && d.assets !== null) {
    bulle.classList.add("wm-pnj-bulle--decor");
    bulle.style.setProperty("--pnj-decor", `url("${d.assets}zones/${p.decor}.jpg")`);
  }
  const suite = elt(doc, "span", "wm-pnj-bulle__suite", "▼");
  suite.setAttribute("aria-hidden", "true");
  bulle.append(
    elt(doc, "span", "wm-pnj-bulle__nom", p.nom),
    elt(doc, "div", "wm-pnj-bulle__texte"),
    suite,
  );
  replique.append(portrait(doc, p, "wm-pnj-replique__visage"), bulle);
  return replique;
}

function poserLesBulles(doc: Document, marque: Element, p: Pnj, d: DecorDesPnj): void {
  const groupes: Node[][] = [[]];
  for (const n of [...marque.childNodes]) {
    if (n.nodeType === 1 && (n as Element).matches(BLOCS)) groupes.push([n], []);
    else groupes[groupes.length - 1].push(n);
  }
  for (const g of groupes) {
    if (g.length === 0) continue;
    if (g[0].nodeType === 1 && (g[0] as Element).matches(BLOCS)) continue;
    if (g.every(muet)) continue;
    //  LES BLANCS AUX BORDS RESTENT DEHORS : un `<br>` en tête de bulle
    //  ferait une ligne vide sous le nom.
    while (g.length > 0 && muet(g[0])) g.shift();
    while (g.length > 0 && muet(g[g.length - 1])) g.pop();

    const replique = creerLaReplique(doc, p, d);
    g[0].parentNode?.insertBefore(replique, g[0]);
    const texte = replique.querySelector(".wm-pnj-bulle__texte");
    for (const n of g) texte?.append(n);
  }
}

/** Habille tous les messages du staff qui parlent en PNJ. Rend le
 *  nombre de messages habillés — c'est ce que le banc compte. */
export function poserLesPnj(doc: Document, d: DecorDesPnj): number {
  let poses = 0;
  for (const post of doc.querySelectorAll<HTMLElement>(".post")) {
    if (post.hasAttribute(FAIT)) continue;
    //  LE CONTENU D'ABORD : une liste de sélecteurs rend le premier
    //  élément DANS L'ORDRE DU DOCUMENT, et `.postbody` vient avant son
    //  `.content` — le bandeau de scène tombait hors du message.
    const contenu = post.querySelector(".postbody .content") ??
      post.querySelector(".postbody") ?? post;
    const blocs = contenu.querySelectorAll<HTMLElement>(
      "[data-wm-pnj], [data-wm-annonce], [data-wm-obscur], [data-wm-mission]",
    );
    if (blocs.length === 0) continue;
    if (!peutParlerEnPnj(posteurDuMessage(post))) continue;
    post.setAttribute(FAIT, "");

    const marque = contenu.querySelector("[data-wm-pnj]");
    const p = pnjDeLaCle(d.pnj, marque?.getAttribute("data-wm-pnj") ?? null);
    if (p !== null) {
      post.classList.add("wm-pnj-post", `wm-pnj--${p.theme}`);
      if (marque !== null) poserLesBulles(doc, marque, p, d);
      const profil = post.querySelector(".postprofile");
      if (profil !== null) {
        profil.classList.add("wm-pnj-profil");
        profil.append(carteDuPnj(doc, p));
      }
    }
    for (const bloc of contenu.querySelectorAll<HTMLElement>("[data-wm-annonce]")) {
      habillerLAnnonce(doc, bloc, p, d);
    }
    for (const bloc of contenu.querySelectorAll<HTMLElement>("[data-wm-obscur]")) {
      const a = lireLApparition((n) => bloc.getAttribute(n));
      if (a !== null) habillerLApparition(doc, bloc, a, d);
    }
    for (const bloc of contenu.querySelectorAll<HTMLElement>("[data-wm-mission]")) {
      habillerLaMission(doc, bloc, p);
    }
    poses += 1;
  }
  return poses;
}
