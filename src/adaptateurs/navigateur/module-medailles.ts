/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-medailles.ts
//  L'onglet « Mes médailles » du carnet (27 décembre 2026).
//
//  COUVERT PAR : outils/carnet.mjs.
//
//  Chaque suite est une carte : ses paliers sur une ligne, la jauge
//  vers le prochain. Une médaille se touche pour lire ce qu'elle demande
//  et ce qu'elle rapporte — à droite sur un ordinateur, sous sa suite
//  sur un téléphone, où la colonne de droite n'existe pas.
// ════════════════════════════════════════════════════════════════════
import type { Catalogue, Medaille } from "../../domaine/medailles.ts";
import {
  type Avancement,
  type Filtre,
  lesAutres,
  motDuPalier,
  motDuSuivi,
  parSeries,
  passe,
  presqueObtenues,
  type SerieSuivie,
  type Suivi,
  suivre,
} from "../../navigateur/medailles-du-carnet.ts";
import { jour } from "./module-carnet.ts";
import { h, jauge, poserLaPhoto, trace } from "./module-dashboard.ts";

const COCHE = ["M5 12.5l4.5 4.5L19 7.5"];
/** Sous cette largeur, la colonne de droite passe à la ligne. */
const ETROIT = "(max-width: 1100px)";

/** Les zones de Rhode, par palier, comme `lieux_du_joueur` les nomme. */
const LIEUX: readonly { groupe: string; medaille: string; mot: string }[] = [
  { groupe: "palier-1", medaille: "voyageur-en-herbe", mot: "Les zones faciles" },
  { groupe: "palier-2", medaille: "voyageur-aguerri", mot: "Les zones moyennes" },
  { groupe: "palier-3", medaille: "grand-explorateur", mot: "Les zones sauvages" },
  { groupe: "ville", medaille: "rhode-n-a-plus-de-secrets", mot: "Les villes" },
];

/** Ce qu'une suite a besoin de dire, et que ses paliers ne disent pas. */
const MOTS_DES_SERIES: Readonly<Record<string, string>> = {
  entrainement: "Trois Pokémon au niveau demandé.",
  //  LES BRÈCHES SONT POUR LA V2 : la page n'en parle pas encore.
  formes: "Elles viennent d'Alola, de Galar et de Hisui. On n'en croise pas encore à Rhode.",
  accueil: "Souhaiter la bienvenue dans la présentation de quelqu'un.",
  aide: "Aider quelqu'un à créer son personnage, dans « Aide à la création ».",
  idees: "Poster une demande ou une suggestion.",
  libres: "Lancer un RP libre que quelqu'un rejoint.",
  voyage: "Un lieu est coché dès que tu y as écrit un RP.",
};

/** Les suites qui tiennent côte à côte, deux par deux. */
const DEMIES = new Set(["ecriture", "rencontres", "aide", "idees", "libres"]);
/** Les suites « famille » qui s'accrochent sous une autre. */
const SOUS: Readonly<Record<string, { clef: string; mot: string }>> = {
  formes: { clef: "regions", mot: "Une région complète" },
  entrainement: { clef: "defis", mot: "Les grands défis" },
};

export type VueDesMedailles = {
  readonly doc: Document;
  readonly catalogue: Catalogue;
  readonly avancement: Avancement;
  readonly depot: string | null;
};

export function poserLesMedailles(v: VueDesMedailles): boolean {
  const { doc, catalogue: c, avancement: a } = v;
  const page = doc.querySelector<HTMLElement>('[data-wm-carnet-page="mes-medailles"]');
  if (page === null) return false;
  //  L'AIDE EST DÉJÀ DANS LA PAGE (`poserLesAides`) : on ne remplace que
  //  ce qui est à nous.
  page.querySelector(".wm-med")?.remove();

  const tous = c.medailles.map((m) => suivre(m, a));
  const fiche = h(doc, "div", { class: "wm-med__fiche-place" });
  const corps = h(doc, "div", { class: "wm-med__corps" });
  const cote = h(doc, "aside", { class: "wm-med__cote" }, fiche, lesDernieres(doc, tous));
  let choisie: string | null = null;

  const choisir = (s: Suivi, bouton: HTMLElement): void => {
    choisie = s.medaille.slug;
    for (const b of page.querySelectorAll("[data-wm-medaille]")) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-wm-medaille") === choisie));
    }
    fiche.replaceChildren(laFiche(doc, s, c));
    const etroit = doc.defaultView?.matchMedia(ETROIT).matches === true;
    if (etroit) (bouton.closest(".wm-med__suite") ?? cote).append(fiche);
    else cote.prepend(fiche);
  };

  const peindre = (f: Filtre): void => {
    corps.replaceChildren(
      ...(f === "obtenues" || f === "en-cours"
        ? [laListe(doc, tous.filter((s) => passe(f, s)), f)]
        : lesSuites(v, f, choisir)),
    );
    for (const b of page.querySelectorAll("[data-wm-med-filtre]")) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-wm-med-filtre") === f));
    }
    //  La fiche ouverte sous une suite partirait avec elle.
    if (!fiche.isConnected) cote.prepend(fiche);
  };

  const filtres = h(doc, "div", {
    class: "wm-med__filtres",
    role: "group",
    "aria-label": "Trier les médailles",
  });
  const choix: [Filtre, string][] = [
    ["toutes", "Toutes"],
    ["obtenues", "Obtenues"],
    ["en-cours", "En cours"],
    ["capture", "Capture"],
    ["progression", "Progression"],
    ["rp", "RP"],
    ["forum", "Forum"],
    ["entraide", "Entraide"],
    ["speciale", "Spéciales"],
  ];
  for (const [clef, mot] of choix) {
    const b = h(
      doc,
      "button",
      {
        type: "button",
        class: "wm-med__filtre",
        "data-wm-med-filtre": clef,
        "aria-pressed": "false",
      },
      `${mot} `,
      h(doc, "b", {}, String(tous.filter((s) => passe(clef, s)).length)),
    );
    b.addEventListener("click", () => peindre(clef));
    filtres.append(b);
  }

  page.prepend(h(
    doc,
    "div",
    { class: "wm-med" },
    laTete(doc, c, a),
    filtres,
    h(doc, "div", { class: "wm-med__grille" }, corps, cote),
  ));
  poserLaPhoto(page.querySelector<HTMLElement>(".wm-med__tete"), v.depot);
  peindre("toutes");
  return true;
}

// ── la tête ─────────────────────────────────────────────────────────

function gains(m: Medaille): string {
  return m.recompense.replace(/ Pokédollars/g, " ₽").replace(/ \+ /g, " et ");
}

function laTete(doc: Document, c: Catalogue, a: Avancement): HTMLElement {
  const proches = presqueObtenues(c, a);
  return h(
    doc,
    "header",
    { class: "wm-med__tete" },
    h(
      doc,
      "div",
      { class: "wm-med__tete-haut" },
      h(doc, "h1", { class: "wm-med__titre" }, "Mes médailles"),
      h(
        doc,
        "p",
        { class: "wm-med__score" },
        h(doc, "b", {}, `${a.obtenues.size} / ${c.medailles.length}`),
        h(doc, "span", {}, a.obtenues.size > 1 ? "médailles obtenues" : "médaille obtenue"),
      ),
    ),
    ...(proches.length === 0 ? [] : [
      h(doc, "h2", { class: "wm-med__proches-titre" }, "Presque obtenues"),
      h(
        doc,
        "ul",
        { class: "wm-med__proches" },
        ...proches.map((s) =>
          h(
            doc,
            "li",
            { class: "wm-med__proche" },
            h(
              doc,
              "p",
              { class: "wm-med__proche-nom" },
              h(doc, "b", {}, s.medaille.nom),
              h(doc, "span", {}, `${s.valeur} / ${s.medaille.seuil}`),
            ),
            laJauge(doc, s),
            h(doc, "p", { class: "wm-med__proche-dit" }, s.medaille.condition),
            h(doc, "p", { class: "wm-med__dit" }, `À gagner : ${gains(s.medaille)}`),
          )
        ),
      ),
    ]),
  );
}

function laJauge(doc: Document, s: Suivi): HTMLElement {
  const part = s.valeur === null || s.medaille.seuil === null
    ? 0
    : Math.round(100 * s.valeur / s.medaille.seuil);
  return jauge(doc, part, motDuSuivi(s));
}

// ── les suites ──────────────────────────────────────────────────────

type Choisir = (s: Suivi, bouton: HTMLElement) => void;

function carte(doc: Document, titre: string, compte: string, ...dedans: Node[]): HTMLElement {
  return h(
    doc,
    "section",
    { class: "wm-med__suite" },
    h(
      doc,
      "div",
      { class: "wm-med__suite-tete" },
      h(doc, "h2", { class: "wm-med__suite-titre" }, titre),
      h(doc, "b", {}, compte),
    ),
    ...dedans,
  );
}

function lesSuites(v: VueDesMedailles, f: Filtre, choisir: Choisir): HTMLElement[] {
  const { doc, catalogue: c, avancement: a } = v;
  const series = new Map(parSeries(c, a).map((s) => [s.serie.clef, s]));
  const accrochees = new Set(Object.values(SOUS).map((x) => x.clef));
  const cartes: HTMLElement[] = [];
  for (const s of series.values()) {
    if (accrochees.has(s.serie.clef) || !s.suivis.some((x) => passe(f, x))) continue;
    const e = s.serie.clef === "voyage"
      ? leVoyage(doc, s, a)
      : s.serie.clef === "types"
      ? lesTypes(v, s, choisir)
      : lEchelle(doc, s, a, choisir);
    e.setAttribute("data-wm-med-suite", s.serie.clef);
    if (DEMIES.has(s.serie.clef)) e.classList.add("wm-med__suite--demie");
    const dessous = SOUS[s.serie.clef];
    const famille = dessous === undefined ? undefined : series.get(dessous.clef);
    if (dessous !== undefined && famille !== undefined) {
      e.append(
        h(doc, "h3", { class: "wm-dash__soustitre wm-med__sous" }, dessous.mot),
        h(
          doc,
          "ul",
          { class: "wm-med__famille" },
          ...famille.suivis.map((x) => petite(doc, x, choisir)),
        ),
      );
    }
    cartes.push(e);
  }
  const seules = lesAutres(c, a).filter((x) => passe(f, x));
  const ame = seules.find((x) => x.medaille.slug === AME);
  if (ame !== undefined) cartes.push(lAme(doc, ame, series, a));
  const autres = seules.filter((x) => x !== ame);
  if (autres.length > 0) {
    cartes.push(carte(
      doc,
      "Les autres médailles",
      `${autres.filter((x) => x.obtenueLe !== null).length} / ${autres.length}`,
      h(doc, "ul", { class: "wm-med__lignes" }, ...autres.map((x) => ligne(doc, x))),
    ));
  }
  return cartes;
}

function lEchelle(doc: Document, s: SerieSuivie, a: Avancement, choisir: Choisir): HTMLElement {
  const paliers = s.suivis.map((x) => {
    const prochaine = x === s.prochaine;
    const etat = x.obtenueLe !== null ? "obtenue" : prochaine ? "prochaine" : "loin";
    const mot = motDuPalier(x.medaille);
    const b = h(
      doc,
      "button",
      {
        type: "button",
        class: `wm-med__palier wm-med__palier--${etat}`,
        "data-wm-medaille": x.medaille.slug,
        "aria-pressed": "false",
        "aria-label": `${x.medaille.nom} : ${x.obtenueLe !== null ? "obtenue" : motDuSuivi(x)}`,
      },
      h(
        doc,
        "span",
        { class: `wm-med__rond${mot.length > 3 ? " wm-med__rond--long" : ""}` },
        x.obtenueLe !== null ? trace(doc, COCHE, "wm-med__coche") : mot,
      ),
      h(doc, "span", { class: "wm-med__palier-nom" }, x.medaille.nom),
    );
    b.addEventListener("click", () => choisir(x, b));
    return h(doc, "li", {}, b);
  });
  const p = s.prochaine;
  const dit = MOTS_DES_SERIES[s.serie.clef];
  const suite = p === null
    ? "Toute la suite est à toi."
    : p.medaille.mesure === null
    ? "La dernière, c'est le staff qui la donne."
    : p.valeur === null || p.medaille.seuil === 1 && p.valeur === 0
    ? `La prochaine : « ${p.medaille.nom} ».`
    : p.valeur >= p.medaille.seuil!
    ? `« ${p.medaille.nom} » arrive au prochain passage.`
    : `${motDuSuivi(p)} pour « ${p.medaille.nom} ».`;
  const e = carte(
    doc,
    s.serie.nom,
    `${s.obtenues} / ${s.suivis.length}`,
    h(
      doc,
      "ul",
      { class: `wm-med__echelle${s.suivis.length > 7 ? " wm-med__echelle--longue" : ""}` },
      ...paliers,
    ),
    ...(p === null || p.valeur === null ? [] : [laJauge(doc, p)]),
    h(doc, "p", { class: "wm-med__dit" }, dit === undefined ? suite : `${dit} ${suite}`),
  );
  if (s.serie.clef === "evenements" && a.evenements.length > 0) {
    e.append(
      h(doc, "h3", { class: "wm-dash__soustitre wm-med__sous" }, "Tes participations"),
      h(
        doc,
        "ul",
        { class: "wm-med__dates" },
        ...a.evenements.map((x) =>
          h(doc, "li", {}, h(doc, "b", {}, x.nom), h(doc, "span", {}, jour(x.jour)))
        ),
      ),
    );
  }
  return e;
}

/** « Âme de Rhode » ferme l'entraide : une médaille dans chacune de ses
 *  quatre suites. Elle se lit à côté d'elles, pas au bas de la page. */
const AME = "ame-de-rhode";
const SUITES_DE_L_ENTRAIDE = ["accueil", "aide", "idees", "libres"];

function lAme(
  doc: Document,
  x: Suivi,
  series: ReadonlyMap<string, SerieSuivie>,
  a: Avancement,
): HTMLElement {
  const e = carte(
    doc,
    x.medaille.nom,
    x.obtenueLe !== null ? "Obtenue" : `${x.valeur ?? 0} / ${x.medaille.seuil}`,
    h(doc, "p", {}, x.medaille.condition),
    h(
      doc,
      "ul",
      { class: "wm-med__lieux" },
      ...SUITES_DE_L_ENTRAIDE.flatMap((clef) => {
        const s = series.get(clef);
        return s === undefined ? [] : [coche(
          doc,
          s.serie.nom,
          s.suivis.some((y) => a.obtenues.has(y.medaille.slug)),
          "commencée",
        )];
      }),
    ),
    h(doc, "p", { class: "wm-med__dit" }, `À gagner : ${gains(x.medaille)}`),
  );
  e.classList.add("wm-med__suite--demie", "wm-med__ame");
  e.setAttribute("data-wm-medaille-seule", x.medaille.slug);
  return e;
}

function coche(doc: Document, mot: string, oui: boolean, dit: string): HTMLElement {
  return h(
    doc,
    "li",
    { class: `wm-med__lieu${oui ? " wm-med__lieu--vu" : ""}` },
    ...(oui ? [trace(doc, COCHE, "wm-med__petite-coche")] : []),
    mot,
    ...(oui ? [h(doc, "span", { class: "wm-med__cache" }, `, ${dit}`)] : []),
  );
}

function petite(doc: Document, x: Suivi, choisir: Choisir, image?: string | null): HTMLElement {
  const b = h(
    doc,
    "button",
    {
      type: "button",
      class: `wm-med__petite${x.obtenueLe !== null ? " wm-med__petite--obtenue" : ""}`,
      "data-wm-medaille": x.medaille.slug,
      "aria-pressed": "false",
    },
    ...(image ? [h(doc, "img", { src: image, alt: "", loading: "lazy" })] : []),
    h(
      doc,
      "span",
      { class: "wm-med__petite-mots" },
      h(doc, "b", {}, x.medaille.nom),
      h(
        doc,
        "span",
        { class: "wm-med__dit" },
        image ? motDuSuivi(x) : x.medaille.condition,
      ),
      ...(image ? [laJauge(doc, x)] : [h(doc, "span", { class: "wm-med__ou" }, etatDe(x))]),
    ),
  );
  b.addEventListener("click", () => choisir(x, b));
  return h(doc, "li", {}, b);
}

function lesTypes(v: VueDesMedailles, s: SerieSuivie, choisir: Choisir): HTMLElement {
  return carte(
    v.doc,
    s.serie.nom,
    `${s.obtenues} / ${s.suivis.length}`,
    h(
      v.doc,
      "ul",
      { class: "wm-med__famille wm-med__famille--types" },
      ...s.suivis.map((x) =>
        petite(
          v.doc,
          x,
          choisir,
          v.depot === null
            ? null
            : `${v.depot}img/types/${(x.medaille.mesure ?? "").replace("type_", "")}.png`,
        )
      ),
    ),
  );
}

function leVoyage(doc: Document, s: SerieSuivie, a: Avancement): HTMLElement {
  return carte(
    doc,
    s.serie.nom,
    `${s.obtenues} / ${s.suivis.length}`,
    h(doc, "p", { class: "wm-med__dit" }, MOTS_DES_SERIES.voyage),
    ...LIEUX.flatMap(({ groupe, medaille, mot }) => {
      const x = s.suivis.find((y) => y.medaille.slug === medaille);
      if (x === undefined) return [];
      return [h(
        doc,
        "div",
        { class: "wm-med__etape" },
        h(
          doc,
          "div",
          { class: "wm-med__suite-tete" },
          h(
            doc,
            "div",
            {},
            h(doc, "h3", { class: "wm-med__etape-titre" }, x.medaille.nom),
            h(doc, "p", { class: "wm-med__dit" }, `${mot} · ${gains(x.medaille)}`),
          ),
          h(
            doc,
            "b",
            {},
            x.obtenueLe !== null ? "Obtenue" : `${x.valeur ?? 0} / ${x.medaille.seuil}`,
          ),
        ),
        laJauge(doc, x),
        h(
          doc,
          "ul",
          { class: "wm-med__lieux" },
          ...a.lieux.filter((l) => l.groupe === groupe)
            .map((l) => coche(doc, l.nom, l.visite, "visité")),
        ),
      )];
    }),
  );
}

// ── une médaille seule ──────────────────────────────────────────────

function etatDe(s: Suivi): string {
  return s.obtenueLe !== null ? `Obtenue le ${jour(s.obtenueLe)}` : motDuSuivi(s);
}

function ligne(doc: Document, s: Suivi): HTMLElement {
  const eue = s.obtenueLe !== null;
  return h(
    doc,
    "li",
    { class: `wm-med__ligne${eue ? " wm-med__ligne--obtenue" : ""}` },
    h(
      doc,
      "span",
      { class: "wm-med__puce" },
      ...(eue ? [trace(doc, COCHE, "wm-med__petite-coche")] : []),
    ),
    h(
      doc,
      "div",
      {},
      h(doc, "b", {}, s.medaille.nom),
      h(doc, "p", { class: "wm-med__dit" }, s.medaille.condition),
      h(doc, "p", { class: "wm-med__ou" }, etatDe(s)),
      ...(eue
        ? []
        : [h(doc, "p", { class: "wm-med__dit" }, `À gagner : ${gains(s.medaille)}`)]),
    ),
  );
}

function laListe(doc: Document, l: readonly Suivi[], f: Filtre): HTMLElement {
  const range = f === "obtenues"
    ? [...l].sort((x, y) => (y.obtenueLe ?? "").localeCompare(x.obtenueLe ?? ""))
    : [...l].sort((x, y) => y.valeur! / y.medaille.seuil! - x.valeur! / x.medaille.seuil!);
  return carte(
    doc,
    f === "obtenues" ? "Celles que tu as" : "Celles que tu as commencées",
    String(l.length),
    l.length === 0
      ? h(
        doc,
        "p",
        { class: "wm-med__dit" },
        f === "obtenues"
          ? "Aucune pour l'instant. Elles tombent toutes seules, dès que tu y es."
          : "Rien en cours pour l'instant.",
      )
      : h(doc, "ul", { class: "wm-med__lignes" }, ...range.map((s) => ligne(doc, s))),
  );
}

function laFiche(doc: Document, s: Suivi, c: Catalogue): HTMLElement {
  const m = s.medaille;
  const famille = c.categories.find((x) => x.clef === m.categorie)?.nom ?? "";
  return h(
    doc,
    "section",
    { class: "wm-med__fiche", "aria-live": "polite" },
    h(doc, "p", { class: "wm-dash__soustitre" }, famille),
    h(doc, "h2", { class: "wm-med__suite-titre" }, m.nom),
    h(doc, "p", {}, m.condition),
    ...(s.obtenueLe !== null || s.valeur === null ? [] : [laJauge(doc, s)]),
    h(doc, "p", { class: "wm-med__ou" }, etatDe(s)),
    h(doc, "h3", { class: "wm-dash__soustitre" }, "Récompense"),
    h(doc, "p", {}, h(doc, "b", {}, gains(m))),
    ...(s.obtenueLe !== null ? [] : [h(
      doc,
      "p",
      { class: "wm-med__dit" },
      m.mesure === null
        ? "C'est le staff qui la donne."
        : "Versée toute seule, dès que tu y es.",
    )]),
  );
}

function lesDernieres(doc: Document, tous: readonly Suivi[]): HTMLElement {
  const l = tous.filter((s) => s.obtenueLe !== null)
    .sort((x, y) => y.obtenueLe!.localeCompare(x.obtenueLe!))
    .slice(0, 5);
  return h(
    doc,
    "section",
    { class: "wm-med__dernieres", hidden: l.length === 0 },
    h(doc, "h2", { class: "wm-med__suite-titre" }, "Mes dernières"),
    h(
      doc,
      "ul",
      { class: "wm-med__dates" },
      ...l.map((s) =>
        h(
          doc,
          "li",
          {},
          h(doc, "b", {}, s.medaille.nom),
          h(doc, "span", {}, jour(s.obtenueLe!)),
        )
      ),
    ),
  );
}
