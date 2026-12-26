/// <reference lib="dom" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-aide.ts
//
//  COUVERT PAR : outils/carnet.mjs — une aide par page, repliée au
//  départ, qui s'ouvre, qui se ferme, et qui porte sa capture.
//
//  L'AIDE DE CHAQUE PAGE DU CARNET.
//
//  « Sur chaque page du carnet de bord, tu vas mettre une petite aide
//  accessible quelque part qui explique l'utilité de chaque page et
//  comment l'utiliser, avec des captures d'écran. » — 18 novembre.
//
//  ── REPLIÉE, ET PAS CACHÉE ──────────────────────────────────────────
//
//  Une aide dépliée d'office pousse le travail vers le bas à chaque
//  visite, et on la referme sans la lire. Une aide dans un coin se
//  cherche. Celle-ci est un bouton dans l'en-tête de la page, à côté
//  du titre : on le voit sans le subir, il est là quand on le veut.
//
//  SON ÉTAT NE SE RETIENT PAS. Un panneau rouvert tout seul à chaque
//  passage redeviendrait la version dépliée d'office, avec un clic en
//  plus pour s'en débarrasser.
//
//  ── UN SEUL BOUTON OUVERT À LA FOIS, ET C'EST GRATUIT ──────────────
//
//  Les huit pages du carnet ne sont jamais affichées ensemble — une
//  seule est visible, les autres portent `hidden`. On n'a donc pas à
//  refermer les autres : elles ne sont pas là.
//
//  ── LA CAPTURE EST UN BONUS, PAS LE CONTENU ─────────────────────────
//
//  Le texte dit tout sans elle. L'image arrive en différé (`lazy`) et
//  si elle manque, l'aide se lit quand même : une aide qui dépend
//  d'une image est une aide qui tombe en panne.
// ════════════════════════════════════════════════════════════════════

export type AideDUnePage = {
  readonly titre: string;
  readonly aQuoi: string;
  readonly gestes: readonly string[];
  /** Ce qui n'est pas un geste mais qu'il faut savoir.
   *
   *  « La partie "ce que le compteur compte", mets dans le "?" sinon.
   *  Enlève-le de la page. » — 1er décembre. Ces quatre lignes étaient
   *  un bloc à part dans « Écrire » : elles prenaient la place de ce
   *  qu'on vient faire là, et elles ne se lisent qu'une fois.
   *
   *  UNE CLÉ À PART, ET PAS DES GESTES DE PLUS. Les gestes sont « ce
   *  qu'on fait, dans l'ordre où on le fait » — le fichier le dit. Une
   *  règle déguisée en geste se lirait comme une consigne : « les
   *  citations ne comptent pas » n'est pas quelque chose à faire. */
  readonly precisions: readonly string[];
  readonly capture: string | null;
  /** Le pas à pas, une capture annotée par étape.
   *
   *  « Un tuto avec des explications, des points, des numéros, des
   *  captures, tout ce qu'il faut pour que les gens comprennent » —
   *  26 décembre, pour le Pokédex.
   *
   *  LES NUMÉROS DE LA LISTE SONT CEUX DE L'IMAGE : le point 2 décrit
   *  la pastille 2. C'est pour ça qu'une étape garde ses points dans
   *  l'ordre où ils sont écrits — un point en moins décalerait tous
   *  les suivants. Une étape sans point n'apprend rien : on la laisse
   *  tomber, comme une page sans geste. */
  readonly etapes: readonly EtapeDeLAide[];
};

export type EtapeDeLAide = {
  readonly titre: string;
  readonly capture: string | null;
  readonly points: readonly string[];
};

function textes(x: unknown): string[] {
  return Array.isArray(x)
    ? x.filter((g): g is string => typeof g === "string" && g.trim() !== "")
    : [];
}

function etapesDepuis(x: unknown): EtapeDeLAide[] {
  if (!Array.isArray(x)) return [];
  const rendues: EtapeDeLAide[] = [];
  for (const e of x) {
    if (typeof e !== "object" || e === null) continue;
    const v = e as Record<string, unknown>;
    const points = textes(v.points);
    if (typeof v.titre !== "string" || v.titre.trim() === "" || points.length === 0) continue;
    rendues.push({
      titre: v.titre,
      capture: typeof v.capture === "string" && v.capture.trim() !== "" ? v.capture : null,
      points,
    });
  }
  return rendues;
}

/** Relit `data/aide-carnet.json` et rend une aide par clé de page.
 *
 *  ON REFUSE UNE ENTRÉE INCOMPLÈTE plutôt que d'en afficher la moitié :
 *  un panneau d'aide avec un titre et rien dessous apprend moins que
 *  pas de panneau du tout. */
export function aidesDepuis(brut: unknown): ReadonlyMap<string, AideDUnePage> {
  const aides = new Map<string, AideDUnePage>();
  if (typeof brut !== "object" || brut === null) return aides;
  const pages = (brut as { pages?: unknown }).pages;
  if (typeof pages !== "object" || pages === null) return aides;
  for (const [cle, valeur] of Object.entries(pages as Record<string, unknown>)) {
    if (typeof valeur !== "object" || valeur === null) continue;
    const v = valeur as Record<string, unknown>;
    const gestes = textes(v.gestes);
    if (typeof v.titre !== "string" || typeof v.aQuoi !== "string") continue;
    if (v.titre.trim() === "" || v.aQuoi.trim() === "" || gestes.length === 0) continue;
    aides.set(cle, {
      titre: v.titre,
      aQuoi: v.aQuoi,
      gestes,
      //  FACULTATIVES : une page sans précision n'en affiche pas, et
      //  l'absence ne refuse pas l'aide entière — contrairement aux
      //  gestes, sans lesquels il n'y a rien à apprendre.
      precisions: textes(v.precisions),
      capture: typeof v.capture === "string" && v.capture.trim() !== "" ? v.capture : null,
      etapes: etapesDepuis(v.etapes),
    });
  }
  return aides;
}

/** « Rien n'est acquis avant la clôture : une espèce… » → la tête
 *  avant les deux-points, et la suite. Une tête de plus de 45 signes
 *  n'en est pas une : c'est une phrase qui contient deux-points, et
 *  la mettre en gras en ferait un pavé. */
export function enTete(x: string): [string | null, string] {
  const i = x.indexOf(" : ");
  if (i < 3 || i > 45) return [null, x];
  return [x.slice(0, i), x.slice(i + 3)];
}

function element(doc: Document, balise: string, classe: string, texte?: string): HTMLElement {
  const e = doc.createElement(balise);
  e.className = classe;
  if (texte !== undefined) e.textContent = texte;
  return e;
}

/** Le point d'interrogation. Un vrai bouton : il se prend au clavier,
 *  il s'annonce, et `aria-expanded` dit dans quel sens il va.
 *
 *  ── IL A QUITTÉ L'EN-TÊTE LE 20 NOVEMBRE ──────────────────────────
 *
 *  « J'ai vu qu'il y avait encore le "?" au début de la page. Du coup,
 *  celui-ci tu peux le retirer. »
 *
 *  Il était posé à côté du titre, et c'était la convention d'avant :
 *  « tous les boutons ?, tu les mets en bas à droite, pour pas que ça
 *  gêne la lecture » a changé la règle le 20 novembre, mais seule la
 *  page « Mes RP » l'avait suivie — à la main, dans le HTML. Les sept
 *  autres gardaient l'ancien bouton, d'où DEUX conventions dans un
 *  même carnet.
 *
 *  IL PORTE DONC LES CLASSES DU TUTO, et pas des siennes : un second
 *  bouton rond en bas à droite, habillé par une autre feuille, se
 *  mettrait à dériver du premier au premier ajustement. Le
 *  comportement est celui de `brancherLeTuto`, pour la même raison. */
function bouton(doc: Document, cle: string, titre: string): HTMLButtonElement {
  const b = doc.createElement("button");
  b.type = "button";
  b.className = "wm-tuto__bouton";
  b.setAttribute("data-wm-tuto-ouvrir", "");
  b.setAttribute("aria-expanded", "false");
  b.setAttribute("aria-controls", `wm-aide-${cle}`);
  //  LE LIBELLÉ DIT DE QUOI ON PARLE. « Aide » seul, répété huit fois
  //  dans une page, ne distingue rien pour qui navigue de bouton en
  //  bouton.
  b.setAttribute("aria-label", `Aide : ${titre}`);
  //  LE « ? » EST CACHÉ AUX LECTEURS D'ÉCRAN : `aria-label` dit déjà
  //  de quoi il s'agit, et « point d'interrogation » lu par-dessus
  //  n'ajoute rien.
  const signe = element(doc, "span", "", "?");
  signe.setAttribute("aria-hidden", "true");
  b.appendChild(signe);
  return b;
}

/** Le tiroir, à droite, replié au départ.
 *
 *  LA MÊME CHARPENTE QUE LE TUTO ÉCRIT À LA MAIN dans « Mes RP » : une
 *  tête avec un titre et une croix, puis le corps. C'est ce que
 *  `brancherLeTuto` sait ouvrir et fermer, et c'est ce que la feuille
 *  sait habiller.
 *
 *  LES CLASSES `wm-aide__*` RESTENT DANS LE CORPS : ce sont elles qui
 *  habillent le texte, les gestes et la capture, et elles n'ont rien à
 *  voir avec l'endroit où le panneau s'affiche. Seule la coquille a
 *  changé. */
function panneau(
  doc: Document,
  cle: string,
  a: AideDUnePage,
  depot: string | null,
): HTMLElement {
  const p = element(doc, "aside", "wm-tuto");
  p.id = `wm-aide-${cle}`;
  p.setAttribute("data-wm-tuto", "");
  p.setAttribute("aria-label", `Aide : ${a.titre}`);
  p.hidden = true;

  const tete = element(doc, "div", "wm-tuto__tete");
  tete.appendChild(element(doc, "h2", "wm-tuto__titre", a.titre));
  const fermer = doc.createElement("button");
  fermer.type = "button";
  fermer.className = "wm-tuto__fermer";
  fermer.setAttribute("data-wm-tuto-fermer", "");
  const croix = element(doc, "span", "", "×");
  croix.setAttribute("aria-hidden", "true");
  fermer.append(croix, element(doc, "span", "wm-carnet__hors-ecran", "Fermer l'aide"));
  tete.appendChild(fermer);
  p.appendChild(tete);

  const corps = element(doc, "div", "wm-tuto__corps wm-aide__panneau");
  corps.appendChild(element(doc, "p", "wm-aide__titre", `À quoi sert cette page`));
  corps.appendChild(element(doc, "p", "wm-aide__quoi", a.aQuoi));

  corps.appendChild(
    element(
      doc,
      "p",
      "wm-aide__titre",
      a.etapes.length > 0 ? "En bref" : "Comment s'en servir",
    ),
  );
  const liste = element(doc, "ul", "wm-aide__gestes");
  for (const g of a.gestes) liste.appendChild(element(doc, "li", "", g));
  corps.appendChild(liste);

  a.etapes.forEach((e, i) => {
    const bloc = element(doc, "section", "wm-aide__etape");
    const tete = element(doc, "div", "wm-aide__etape-tete");
    tete.appendChild(element(doc, "span", "wm-aide__etape-no", `Étape ${i + 1}`));
    tete.appendChild(element(doc, "h3", "wm-aide__etape-titre", e.titre));
    bloc.appendChild(tete);
    if (e.capture !== null && depot !== null) {
      //  UN LIEN VERS L'IMAGE ENTIÈRE : le tiroir fait 26rem, et sur un
      //  écran large on veut parfois lire la capture en grand.
      const lien = doc.createElement("a");
      lien.className = "wm-aide__etape-image";
      lien.href = `${depot}${e.capture}`;
      lien.target = "_blank";
      lien.rel = "noopener";
      const img = doc.createElement("img");
      img.className = "wm-aide__capture";
      img.src = `${depot}${e.capture}`;
      img.alt = `${e.titre} : la capture, avec ses repères numérotés`;
      img.loading = "lazy";
      lien.appendChild(img);
      bloc.appendChild(lien);
    }
    const ol = element(doc, "ol", "wm-aide__reperes");
    for (const pt of e.points) ol.appendChild(element(doc, "li", "", pt));
    bloc.appendChild(ol);
    corps.appendChild(bloc);
  });

  //  LES PRÉCISIONS APRÈS LES GESTES, et sous leur propre titre : on
  //  vient ici pour savoir quoi faire, et on reste pour savoir
  //  comment ça marche.
  if (a.precisions.length > 0) {
    //  UN ENCART, ET PAS UNE LISTE DE PLUS : « améliore "bon à savoir" »
    //  — 26 décembre. Le titre entre dans la boîte avec sa pastille, et
    //  chaque point ouvre sur ce qu'il faut retenir, en gras.
    const encart = element(doc, "section", "wm-aide__savoir");
    const tete = element(doc, "p", "wm-aide__savoir-tete");
    const signe = element(doc, "span", "wm-aide__savoir-signe", "i");
    signe.setAttribute("aria-hidden", "true");
    tete.append(signe, doc.createTextNode("Bon à savoir"));
    encart.appendChild(tete);
    const notes = element(doc, "ul", "wm-aide__precisions");
    for (const x of a.precisions) {
      const li = doc.createElement("li");
      const [tetiere, suite] = enTete(x);
      if (tetiere !== null) li.append(element(doc, "strong", "", tetiere), ` : ${suite}`);
      else li.textContent = x;
      notes.appendChild(li);
    }
    encart.appendChild(notes);
    corps.appendChild(encart);
  }

  p.appendChild(corps);
  const pour = corps;

  if (a.capture !== null && depot !== null) {
    const img = doc.createElement("img");
    img.className = "wm-aide__capture";
    img.src = `${depot}${a.capture}`;
    //  L'ALTERNATIVE DIT CE QU'ON VERRAIT, pas « capture d'écran ».
    //  Et elle n'est pas vide : Forumactif remplit les alternatives
    //  vides avec le titre de la page et le nom du fichier.
    img.alt = `La page « ${a.titre} » du carnet`;
    img.loading = "lazy";
    pour.appendChild(img);
  }
  return p;
}

export type DependancesDeLAide = {
  readonly doc: Document;
  readonly aides: ReadonlyMap<string, AideDUnePage>;
  /** La racine du dépôt servi, pour les captures. `null` : pas
   *  d'image, et le texte suffit. */
  readonly depot: string | null;
};

/** Pose une aide dans l'en-tête de chaque page qui en a une. Rend le
 *  nombre d'aides posées.
 *
 *  ELLE NE POSE RIEN DEUX FOIS : le carnet redessine ses pages quand
 *  les données arrivent, et deux points d'interrogation côte à côte
 *  seraient le signe le plus clair que quelque chose cloche. */
export function poserLesAides(d: DependancesDeLAide): number {
  let posees = 0;
  for (
    const section of d.doc.querySelectorAll<HTMLElement>(
      "[data-wm-carnet-page], [data-wm-aide-page]",
    )
  ) {
    //  UNE PAGE EN SOUS-ONGLETS (0174) : chaque sous-page porte son aide
    //  — « Ma fiche de liens » a « La fiche » et « Gestion des liens ».
    //  La page elle-même n'en reçoit pas : deux « ? » au même endroit.
    if (
      section.matches("[data-wm-carnet-page]") && section.querySelector("[data-wm-aide-page]")
    ) {
      continue;
    }
    const cle = section.dataset.wmAidePage ?? section.dataset.wmCarnetPage ?? "";
    const aide = d.aides.get(cle);
    if (aide === undefined) continue;
    //  UNE PAGE QUI A DÉJÀ SON TUTO N'EN REÇOIT PAS UN SECOND.
    //
    //  « Mes RP » porte le sien dans le HTML, écrit à la main : il dit
    //  les cinq colonnes, le glisser-déposer, les étiquettes de lieu —
    //  des choses que `data/aide-carnet.json` ne sait pas dire. Poser
    //  celui-ci par-dessus mettrait DEUX boutons ronds au même endroit
    //  de l'écran, l'un sur l'autre.
    //
    //  ON CHERCHE LE BOUTON, PAS LE PANNEAU, et c'est le harnais qui
    //  l'a dit : `brancherLeTuto` DÉPLACE le panneau à la racine de la
    //  page pour qu'il passe au-dessus de la barre. Chercher
    //  `[data-wm-tuto]` dans la section ne trouvait donc plus rien, et
    //  « Mes RP » recevait un second bouton — invisible sous le
    //  premier. Le bouton, lui, ne bouge jamais de son onglet.
    if (section.querySelector("[data-wm-tuto-ouvrir]") !== null) continue;

    const b = bouton(d.doc, cle, aide.titre);
    const pan = panneau(d.doc, cle, aide, d.depot);
    //  LES DEUX SONT POSÉS DANS LA SECTION, et pas dans l'en-tête : un
    //  bouton `fixed` dans un onglet caché ne se dessine pas, donc il
    //  disparaît avec sa page sans qu'on ait rien à éteindre. C'est la
    //  même raison qui l'a mis là dans « Mes RP ».
    section.append(b, pan);
    posees += 1;
  }
  return posees;
}
