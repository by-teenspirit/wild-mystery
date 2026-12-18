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

import { type DepotDemande, lireLesDepots } from "../../domaine/depot-en-pension.ts";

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

/** Le rang d'identité : niveau, sexe, espèce.
 *
 *  ── SON ORDRE, PAS CELUI DU LABORATOIRE ─────────────────────────────
 *
 *  « nom en avant, niveau actuel, sexe, surnom si y'en a un ». Le
 *  laboratoire met le sexe avant le niveau ; ici c'est l'inverse, parce
 *  que c'est ce qu'elle a demandé. Les classes restent les siennes —
 *  c'est le dessin qu'on partage, pas l'ordre des mots.
 *
 *  LE SEXE N'EST PAS INVENTÉ. `inconnu`, ou rien du tout dans un vieux
 *  marqueur, ne donne PAS « ♂ » : il ne donne rien. Dire le mauvais
 *  sexe d'un personnage est pire que ne rien dire. */
function identite(doc: Document, d: DepotDemande, espece: string | null): HTMLElement {
  const p = el(doc, "p", "wm-labo__identite");
  const bouts: HTMLElement[] = [];

  if (d.niveau !== null) {
    bouts.push(el(doc, "span", "wm-labo__niveau", `Niv. ${d.niveau}`));
  }
  if (d.sexe === "m" || d.sexe === "f") {
    const s = el(doc, "span", "wm-labo__sexe", d.sexe === "f" ? "♀" : "♂");
    s.setAttribute("data-wm-sexe", d.sexe);
    s.setAttribute("role", "img");
    s.setAttribute("aria-label", d.sexe === "f" ? "Femelle" : "Mâle");
    bouts.push(s);
  }
  if (espece !== null) {
    bouts.push(el(doc, "span", "wm-labo__espece", espece));
  }

  for (const [i, b] of bouts.entries()) {
    if (i > 0) p.append(doc.createTextNode(" "));
    p.append(b);
  }
  return p;
}

/** Le bloc d'un dépôt : le sprite à gauche, la carte à droite. */
function blocDuDepot(
  doc: Document,
  d: DepotDemande,
  { nomDEspece, spriteDe }: Omit<Dependances, "doc">,
): HTMLElement {
  const bloc = el(doc, "div", "wm-labo__reveil");
  const adresse = d.especeId === null ? null : spriteDe(d.especeId);
  const { nom, espece } = nomEtEspece(d, nomDEspece);

  if (adresse !== null) {
    const vignette = el(doc, "span", "wm-labo__vignette");
    const img = doc.createElement("img");
    img.className = "wm-labo__sprite";
    img.src = adresse;
    //  L'ALT EST VIDE : le nom est écrit juste à côté, en toutes
    //  lettres. Le répéter ferait lire deux fois la même chose à un
    //  lecteur d'écran.
    img.alt = "";
    img.loading = "lazy";
    img.width = 96;
    img.height = 96;
    vignette.append(img);
    bloc.append(vignette);
  }

  const dit = el(doc, "div", "wm-labo__dit");
  dit.append(el(doc, "p", "wm-labo__nom", nom));
  dit.append(identite(doc, d, espece));
  bloc.append(dit);
  return bloc;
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
export function dessinerLesDepots({ doc, nomDEspece, spriteDe }: Dependances): number {
  let posees = 0;

  for (const corps of doc.querySelectorAll(CORPS)) {
    /*  LE MARQUEUR EST DÉJÀ MASQUÉ quand on arrive : `masquerLesMarqueurs`
        tourne au chargement du corps et l'enferme dans un
        `<span class="wm-marqueur" hidden>`. On le lit là, et on le
        LAISSE — « un module qui consomme le DOM casse celui qui le
        lit », leçon du 23 novembre.  */
    const marqueurs = [...corps.querySelectorAll(".wm-marqueur")];
    const porteur = marqueurs
      .find((m) => (m.textContent ?? "").includes("[[WM-PENSION:"));
    if (porteur === undefined) continue;
    //  DÉJÀ POSÉ : la relève repasse, le module aussi.
    if (corps.querySelector(".wm-depot") !== null) continue;

    const lu = lireLesDepots(marqueurs.map((m) => m.textContent ?? "").join("\n"));
    if (lu === null || lu.depots.length === 0) continue;

    const encart = el(doc, "div", "wm-depot");
    encart.append(el(
      doc,
      "p",
      "wm-depot__surtitre",
      lu.depots.length === 1 ? "Dépôt en pension" : `Dépôt en pension · ${lu.depots.length}`,
    ));
    for (const d of lu.depots) {
      encart.append(blocDuDepot(doc, d, { nomDEspece, spriteDe }));
    }

    porteur.after(encart);

    /*  LA PROSE PART APRÈS L'ENCART, et seulement si l'encart a de quoi
        la remplacer. Sans niveau dans le marqueur — un vieux message —,
        la légende « — Pikachu, niveau 23. » en dit plus que la carte :
        on la garde, quitte à lire le nom deux fois.  */
    if (lu.depots.every((d) => d.niveau !== null)) {
      for (const l of legendes(corps)) l.hide();
    }
    posees += 1;
  }

  return posees;
}
