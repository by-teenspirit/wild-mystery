/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-depot.ts
//
//  L'encart d'un message de dépôt en pension.
//
//  COUVERT PAR : outils/pension.mjs
//
//  ── LA CARTE, COMME POUR UN FOSSILE (18 décembre) ───────────────────
//
//  « affiche plutôt la carte comme pour quand on reçoit un fossile :
//  nom en avant, niveau actuel, sexe, surnom si y'en a un ».
//
//  Donc les classes sont CELLES DU LABORATOIRE, pas des jumelles. Une
//  carte de Pokémon a une seule façon de se dessiner dans ce forum, et
//  le jour où elle change, elle change une fois. Des classes
//  `wm-depot__*` qui recopieraient les mêmes règles seraient deux
//  vérités à tenir d'accord.
//
//  ── POURQUOI LA PREMIÈRE VERSION TOMBAIT SUR LE NOM D'ESPÈCE ────────
//
//  Elle lisait les légendes DANS LA PROSE : la planche écrivait
//  « — Pikachu, niveau 23. », l'encart appariait les lignes par
//  position, et s'en servait comme titres.
//
//  Mesuré sur #15851 : sur le vrai forum, ces lignes ne sont pas des
//  `<p>`. Forumactif les sépare par des `<br>`, donc ce sont des NŒUDS
//  DE TEXTE nus. L'appariement ne tombait jamais, et l'encart retombait
//  sur « Pikachu » tout court, sans niveau ni sexe.
//
//  MAINTENANT LE MARQUEUR PORTE LA CARTE, et l'encart ne lit plus la
//  prose pour se dessiner. C'est la réparation à la racine : le texte
//  du message est à la joueuse, qui peut le retoucher, et rien de ce
//  qu'on affiche n'en dépend plus.
//
//  La prose est quand même MASQUÉE quand on la reconnaît, parce que
//  « Pikachu, niveau 23 » deux fois de suite se lit mal — et ce
//  masquage-là sait désormais traiter les nœuds de texte entre `<br>`.
// ════════════════════════════════════════════════════════════════════

import {
  type DepotDemande,
  lireLaReprise,
  lireLesDepots,
} from "../../domaine/depot-en-pension.ts";

/** Le corps d'un message, tel que ModernBB le rend. */
const CORPS = ".postbody .content";

/** Une légende écrite par la planche : « — Pikachu, niveau 23. » */
const LIGNE = /^\s*—\s*(.+?)\s*$/;

export type Dependances = {
  readonly doc: Document;
  readonly nomDEspece: (especeId: number) => string | null;
  readonly spriteDe: (especeId: number) => string | null;
};

function el(doc: Document, nom: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(nom);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Le nom qu'on met en avant : le surnom s'il y en a un, l'espèce sinon.
 *
 *  L'ESPÈCE NE DISPARAÎT PAS derrière un surnom — elle redescend d'un
 *  rang, avec le niveau. Un staff qui lit « Bouboule » sans savoir que
 *  c'est un Ronflex ne peut rien en faire. */
function nomEtEspece(
  d: DepotDemande,
  nomDEspece: (especeId: number) => string | null,
): { readonly nom: string; readonly espece: string | null } {
  const espece = d.especeId === null ? null : nomDEspece(d.especeId);
  const surnom = d.surnom?.trim();
  if (surnom !== undefined && surnom !== "") return { nom: surnom, espece };
  return { nom: espece ?? "Pokémon", espece: null };
}

/** La ligne d'un dépôt : vignette, nom, niveau, sexe.
 *
 *  ── UNE LIGNE PAR POKÉMON, PAS UNE CARTE (18 décembre) ──────────────
 *
 *  « Une ligne par pokémon, (C) c'est très bien. Par contre un contour
 *  avec un fond sable foncé. »
 *
 *  La version d'avant posait un bloc par Pokémon, avec une vignette de
 *  72 px et deux rangs de texte — la carte du laboratoire. Dans un
 *  message qui en annonce deux, ça faisait deux pavés sous trois lignes
 *  de prose, et un cadre dans un cadre.
 *
 *  LA LIGNE EST CELLE DE LA LISTE DES PENSIONNAIRES, en haut du même
 *  sujet : même sprite de 36, même pastille, même filet entre deux.
 *  Deux endroits qui parlent des mêmes Pokémon finissent par se
 *  ressembler, ou l'un des deux a tort. */
function ligneDuDepot(
  doc: Document,
  d: DepotDemande,
  { nomDEspece, spriteDe }: Omit<Dependances, "doc">,
): HTMLElement {
  const li = el(doc, "li", "wm-depot__un");
  const adresse = d.especeId === null ? null : spriteDe(d.especeId);
  const { nom, espece } = nomEtEspece(d, nomDEspece);

  if (adresse !== null) {
    const img = doc.createElement("img");
    img.className = "wm-depot__sprite";
    img.src = adresse;
    //  L'ALT EST VIDE : le nom est écrit juste à côté.
    img.alt = "";
    img.loading = "lazy";
    img.width = 36;
    img.height = 36;
    li.append(img);
  }

  li.append(el(doc, "b", "wm-depot__nom", nom));

  if (d.niveau !== null) {
    li.append(el(doc, "span", "wm-depot__pastille", `Niv. ${d.niveau}`));
  }
  //  LE SEXE N'EST PAS INVENTÉ : `inconnu`, ou rien dans un vieux
  //  marqueur, ne donne pas « ♂ ».
  if (d.sexe === "m" || d.sexe === "f") {
    const s = el(doc, "span", "wm-labo__sexe", d.sexe === "f" ? "♀" : "♂");
    s.setAttribute("data-wm-sexe", d.sexe);
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", d.sexe === "f" ? "Femelle" : "Mâle");
    li.append(s);
  }
  //  L'ESPÈCE PART À DROITE, et seulement sous un surnom : sans
  //  surnom, le nom EST l'espèce.
  if (espece !== null) {
    li.append(el(doc, "span", "wm-depot__apres", espece));
  }
  return li;
}

/** Les légendes de la prose, où qu'elles soient dans le corps.
 *
 *  ── DEUX FORMES, PARCE QUE FORUMACTIF EN REND DEUX ──────────────────
 *
 *  Un message écrit d'un coup sépare ses lignes par des `<br>` : ce sont
 *  des NŒUDS DE TEXTE nus, sans élément pour les porter. Un message
 *  retouché dans l'éditeur visuel, lui, peut les emballer dans des `<p>`
 *  ou des `<div>`.
 *
 *  La première version ne voyait que la seconde forme — et c'est pour ça
 *  que les légendes restaient visibles sur #15851. */
function legendes(corps: Element): readonly { hide(): void }[] {
  const trouvees: { hide(): void }[] = [];

  for (const n of corps.querySelectorAll("p, div")) {
    if (n.children.length !== 0) continue;
    if (!LIGNE.test(n.textContent ?? "")) continue;
    trouvees.push({ hide: () => ((n as HTMLElement).hidden = true) });
  }

  /*  UN NŒUD DE TEXTE SE MASQUE EN L'EMBALLANT : il n'a ni style ni
      attribut, donc rien à mettre à `hidden`. On lui pose un
      `<span hidden>` autour — et le `<br>` qui le suit part avec lui,
      sinon le message garderait une ligne vide par légende.  */
  const doc = corps.ownerDocument;
  for (const n of [...corps.childNodes]) {
    if (n.nodeType !== 3) continue;
    if (!LIGNE.test(n.textContent ?? "")) continue;
    trouvees.push({
      hide: () => {
        const sac = doc.createElement("span");
        sac.className = "wm-depot__repris";
        sac.hidden = true;
        n.parentNode?.insertBefore(sac, n);
        sac.append(n);
        const apres = sac.nextSibling;
        if (apres !== null && apres.nodeName === "BR") sac.append(apres);
      },
    });
  }

  return trouvees;
}

/** Pose l'encart sous chaque message de dépôt, et rend combien. */
export function dessinerLesDepots(d: Dependances): number {
  return dessiner(d, {
    jeton: "[[WM-PENSION:",
    lire: lireLesDepots,
    titre: (n) => (n === 1 ? "Dépôt en pension" : `Dépôt en pension · ${n}`),
  });
}

/** L'encart du message de reprise.
 *
 *  ── IL N'EXISTAIT PAS (18 décembre) ─────────────────────────────────
 *
 *  « quand je veux reprendre mon pokémon, le message qui s'affiche
 *  n'affiche même pas mon pokémon. »
 *
 *  Le dépôt avait son encart depuis le matin, la reprise n'avait rien.
 *  Même dessin, même classes, autre titre : les deux messages d'un même
 *  séjour doivent se ressembler. */
export function dessinerLesReprises(d: Dependances): number {
  return dessiner(d, {
    jeton: "[[WM-REPRISE:",
    lire: lireLaReprise,
    titre: (n) => (n === 1 ? "Reprise de pension" : `Reprise de pension · ${n}`),
  });
}

function dessiner(
  { doc, nomDEspece, spriteDe }: Dependances,
  quoi: {
    readonly jeton: string;
    readonly lire: (texte: string) => { readonly depots: readonly DepotDemande[] } | null;
    readonly titre: (combien: number) => string;
  },
): number {
  let posees = 0;

  for (const corps of doc.querySelectorAll(CORPS)) {
    /*  LE MARQUEUR EST DÉJÀ MASQUÉ quand on arrive : `masquerLesMarqueurs`
        tourne au chargement du corps et l'enferme dans un
        `<span class="wm-marqueur" hidden>`. On le lit là, et on le
        LAISSE — « un module qui consomme le DOM casse celui qui le
        lit », leçon du 23 novembre.  */
    const marqueurs = [...corps.querySelectorAll(".wm-marqueur")];
    const porteur = marqueurs
      .find((m) => (m.textContent ?? "").includes(quoi.jeton));
    if (porteur === undefined) continue;
    //  DÉJÀ POSÉ : la relève repasse, le module aussi.
    if (corps.querySelector(".wm-depot") !== null) continue;

    const lu = quoi.lire(marqueurs.map((m) => m.textContent ?? "").join("\n"));
    if (lu === null || lu.depots.length === 0) continue;

    const encart = el(doc, "div", "wm-depot");
    encart.append(el(
      doc,
      "p",
      "wm-depot__surtitre",
      quoi.titre(lu.depots.length),
    ));
    const liste = el(doc, "ul", "wm-depot__liste");
    for (const d of lu.depots) {
      liste.append(ligneDuDepot(doc, d, { nomDEspece, spriteDe }));
    }
    encart.append(liste);

    porteur.after(encart);

    /*  LA PROSE PART APRÈS L'ENCART, et seulement si l'encart a de quoi
        la remplacer. Sans niveau dans le marqueur — un vieux message —,
        la légende « — Pikachu, niveau 23. » en dit plus que la carte :
        on la garde, quitte à lire le nom deux fois.  */
    if (lu.depots.every((d) => d.niveau !== null)) {
      for (const l of legendes(corps)) l.hide();
      replierLesSauts(corps);
    }
    posees += 1;
  }

  return posees;
}

/** Replie les sauts de ligne restés en trop après un masquage.
 *
 *  ── LE TROU QUE LES LÉGENDES LAISSENT ───────────────────────────────
 *
 *  Le message s'écrit « phrase ⏎⏎ légende ⏎ légende ⏎⏎ marqueur ». On
 *  masque les deux légendes et le `<br>` qui suit chacune — mais les
 *  deux d'avant et celui d'après restent, et ça fait un blanc de
 *  quarante pixels entre la phrase et l'encart.
 *
 *  ON NE SUPPRIME RIEN : on masque les `<br>` AU-DELÀ DE DEUX dans une
 *  même suite. Deux sauts, c'est un paragraphe ; au-delà, c'est le
 *  creux laissé par ce qu'on vient de cacher.
 *
 *  LE TEXTE DE LA JOUEUSE N'EST PAS TOUCHÉ : seuls les sauts le sont,
 *  et seulement ceux qui bordent un masquage — ailleurs dans le
 *  message, une suite de trois sauts volontaires est... masquée aussi,
 *  oui, et c'est le compromis. Un message de dépôt n'est pas un RP :
 *  il fait trois lignes et il est écrit par la planche. */
function replierLesSauts(corps: Element): void {
  let suite = 0;
  for (const n of [...corps.childNodes]) {
    //  Un nœud masqué ne compte pas : il n'occupe aucune place, donc il
    //  n'interrompt pas la suite de sauts qui l'entoure.
    if (n.nodeType === 1 && (n as HTMLElement).hidden) continue;
    //  Un texte vide non plus — Forumactif en laisse entre les balises.
    if (n.nodeType === 3 && (n.textContent ?? "").trim() === "") continue;

    if (n.nodeName === "BR") {
      suite += 1;
      if (suite > 2) (n as HTMLElement).hidden = true;
      continue;
    }
    suite = 0;
  }
}
