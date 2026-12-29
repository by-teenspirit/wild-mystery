/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-dashboard.ts
//  Le Dashboard du carnet, proposition A (27 décembre 2026).
//
//  COUVERT PAR : outils/carnet.mjs.
//
//  « On va revoir le dashboard ensemble, tu peux améliorer ? » : ce qui
//  attend d'abord, l'équipe ensuite, la prochaine arène et les onze
//  badges à côté, Mon coin, et les chiffres en bas.
//
//  ── LA PAGE EST BÂTIE PAR LE SCRIPT ─────────────────────────────────
//
//  La page HTML du forum se recolle à la main. Bâtie ici, elle change
//  avec le script : une page collée il y a un mois montre le Dashboard
//  d'aujourd'hui, et l'onglet « Mes médailles » avec.
// ════════════════════════════════════════════════════════════════════
import {
  type Carnet,
  chiffre,
  type ClefDOnglet,
  compteDeBadges,
  compteDuPokedex,
  equipeAffichee,
  nomAffiche,
  zonesCompletes,
} from "../../navigateur/carnet.ts";
import { pokedexParEspece } from "../../navigateur/pokedex-des-formes.ts";
import {
  type AFaire,
  leJour,
  leProchainDefi,
  lesDefis,
  partVersLeSuivant,
  prochainNiveauEnPension,
  quandEnMots,
} from "../../navigateur/dashboard.ts";
import { compteDe, motDuDelai, partDe } from "../../navigateur/palier-du-carnet.ts";
import type { Avancement } from "../../navigateur/medailles-du-carnet.ts";
import { type Decor, sprite } from "./module-carnet.ts";
import { COMPTES } from "./module-tcard.ts";

type Attributs = Readonly<Record<string, string | boolean>>;

/** Un élément, ses attributs, ses enfants. */
export function h<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  balise: K,
  attributs: Attributs = {},
  ...enfants: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const e = doc.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) {
    if (v !== false) e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...enfants);
  return e;
}

const SVG = "http://www.w3.org/2000/svg";
export function trace(
  doc: Document,
  chemins: readonly string[],
  classe: string,
): SVGSVGElement {
  const s = doc.createElementNS(SVG, "svg");
  for (
    const [k, v] of Object.entries({
      viewBox: "0 0 24 24",
      class: classe,
      "aria-hidden": "true",
      focusable: "false",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    })
  ) s.setAttribute(k, v);
  for (const d of chemins) {
    const p = doc.createElementNS(SVG, "path");
    p.setAttribute("d", d);
    s.append(p);
  }
  return s;
}
const PLUME = ["M4 20l4-1L19 8l-3-3L5 16z"];
const MAILLON = [
  "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1",
  "M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
];
const RUBAN = ["M12 14a5 5 0 100-10 5 5 0 000 10z", "M8.8 13L7.5 21l4.5-2.6L16.5 21l-1.3-8"];

// ── bâtir ───────────────────────────────────────────────────────────

/** Une photo de Rhode sous la tête d'une page, avec son voile : le texte
 *  reste lisible où qu'elle soit claire. */
export function poserLaPhoto(tete: HTMLElement | null, depot: string | null): void {
  if (tete === null || depot === null) return;
  tete.style.backgroundImage = "linear-gradient(rgb(35 22 15 / 74%), rgb(35 22 15 / 74%)), " +
    `url("${depot}assets/zones/steppes-arides.jpg")`;
}

/** Bâtit la page du Dashboard, et pose l'onglet « Mes médailles » si la
 *  page collée ne le connaît pas. À appeler AVANT le premier passage des
 *  onglets et des aides, qui cherchent ces pages. */
export function batirLesPages(doc: Document, depot: string | null): boolean {
  const jeu = doc.querySelector<HTMLElement>('[data-wm-carnet-page="mon-jeu"]');
  if (jeu === null) return false;
  jeu.replaceChildren(...leDashboard(doc));
  poserLaPhoto(jeu.querySelector<HTMLElement>(".wm-dash__tete"), depot);

  if (doc.querySelector('[data-wm-carnet-page="mes-medailles"]') === null) {
    const pages = doc.querySelectorAll("[data-wm-carnet-page]");
    pages[pages.length - 1].after(h(doc, "section", {
      class: "wm-carnet__onglet-page",
      "data-wm-carnet-page": "mes-medailles",
      hidden: true,
    }));
  }
  direDesMedailles(doc, "On va chercher tes médailles.");
  const dex = doc.querySelector('[data-wm-carnet-onglet="mon-pokedex"]')?.closest("li");
  if (dex && doc.querySelector('[data-wm-carnet-onglet="mes-medailles"]') === null) {
    dex.after(h(
      doc,
      "li",
      {},
      h(
        doc,
        "a",
        {
          class: "wm-carnet__onglet",
          href: "#mes-medailles",
          "data-wm-carnet-onglet": "mes-medailles",
        },
        trace(doc, RUBAN, "wm-carnet__icone"),
        h(doc, "span", { class: "wm-carnet__onglet-mot" }, "Mes médailles"),
      ),
    ));
  }
  return true;
}

/** Ce que dit l'onglet tant que les médailles ne sont pas là, ou quand
 *  elles n'ont pas pu venir. Une page blanche ne dit ni l'un ni l'autre. */
export function direDesMedailles(doc: Document, mot: string): void {
  const page = doc.querySelector('[data-wm-carnet-page="mes-medailles"]');
  if (page === null) return;
  page.querySelector(".wm-med")?.remove();
  page.prepend(h(
    doc,
    "div",
    { class: "wm-med" },
    h(
      doc,
      "header",
      { class: "wm-med__tete" },
      h(doc, "h1", { class: "wm-med__titre" }, "Mes médailles"),
      h(doc, "p", { role: "status" }, mot),
    ),
  ));
}

function leDashboard(doc: Document): HTMLElement[] {
  const compte = (marque: string, mot: string) =>
    h(
      doc,
      "li",
      { class: "wm-dash__compte" },
      h(doc, "b", { [marque]: true }, "—"),
      h(doc, "span", {}, mot),
    );
  const tete = h(
    doc,
    "header",
    { class: "wm-dash__tete" },
    h(
      doc,
      "div",
      { class: "wm-dash__qui" },
      h(
        doc,
        "div",
        { class: "wm-dash__photo" },
        h(doc, "p", {
          class: "wm-carnet__portrait",
          "data-wm-carnet-portrait": true,
          hidden: true,
        }),
        h(
          doc,
          "button",
          {
            type: "button",
            class: "wm-dash__crayon",
            "aria-label": "Changer mon image",
            "aria-expanded": "false",
            "aria-controls": "wm-dash-avatar",
            "data-wm-carnet-avatar-ouvrir": true,
            hidden: true,
          },
          trace(doc, PLUME, "wm-dash__trace"),
        ),
      ),
      h(
        doc,
        "div",
        { class: "wm-dash__mots" },
        h(doc, "p", {
          class: "wm-dash__groupe",
          "data-wm-carnet-jeu-groupe": true,
          hidden: true,
        }),
        h(doc, "h1", { class: "wm-dash__nom", "data-wm-carnet-jeu-nom": true }, "—"),
      ),
    ),
    h(
      doc,
      "ul",
      { class: "wm-dash__comptes" },
      compte("data-wm-carnet-argent", "pokédollars"),
      compte("data-wm-carnet-palier", "palier"),
      compte("data-wm-carnet-badges-compte", "badges"),
      compte("data-wm-dash-medailles", "médailles"),
      compte("data-wm-dash-dex", "au Pokédex"),
    ),
    h(doc, "a", {
      class: "wm-dash__bouton wm-dash__bouton--clair",
      href: "/f45-cartes-dresseur",
      "data-wm-carnet-poster-carte": true,
    }, "Ma Trainer Card"),
  );

  const forme = h(
    doc,
    "form",
    {
      class: "wm-dash__bloc wm-dash__avatar",
      id: "wm-dash-avatar",
      "data-wm-carnet-avatar-forme": true,
      hidden: true,
    },
    h(
      doc,
      "label",
      { class: "wm-dash__soustitre", for: "wm-carnet-avatar" },
      "L'adresse de mon image",
    ),
    h(
      doc,
      "div",
      { class: "wm-carnet__avatar-ligne" },
      h(doc, "input", {
        class: "wm-carnet__avatar-champ",
        id: "wm-carnet-avatar",
        type: "url",
        inputmode: "url",
        spellcheck: "false",
        placeholder: "https://…",
        "data-wm-carnet-avatar-champ": true,
      }),
      h(doc, "button", {
        type: "submit",
        class: "wm-carnet__bouton",
        "data-wm-carnet-avatar-garder": true,
      }, "Garder"),
    ),
    h(
      doc,
      "p",
      { class: "wm-dash__dit", role: "status", "data-wm-carnet-avatar-dit": true },
      "Elle s'affiche ici, dans la barre de gauche et sur ta fiche du répertoire.",
    ),
  );

  const titre = (mot: string) => h(doc, "h2", { class: "wm-dash__titre" }, mot);
  const attend = h(
    doc,
    "section",
    { class: "wm-dash__bloc", "data-wm-dash-attend": true, hidden: true },
    h(
      doc,
      "div",
      { class: "wm-dash__entete" },
      titre("À faire"),
      h(doc, "p", { class: "wm-dash__dit", "data-wm-dash-attend-dit": true }),
    ),
    h(doc, "ul", { class: "wm-dash__liste", "data-wm-dash-attend-liste": true }),
  );
  const equipe = h(
    doc,
    "section",
    { class: "wm-dash__bloc" },
    h(
      doc,
      "div",
      { class: "wm-dash__entete" },
      titre("Mon équipe"),
      h(doc, "a", { class: "wm-dash__bouton", href: "#mes-boites" }, "Mes boîtes"),
    ),
    h(doc, "ul", { class: "wm-dash__equipe", "data-wm-carnet-equipe": true }),
    h(doc, "div", { "data-wm-dash-pension": true, hidden: true }),
  );
  const palier = h(doc, "section", {
    class: "wm-dash__bloc wm-dash__palier",
    "data-wm-dash-palier": true,
    hidden: true,
  });
  const defi = h(doc, "section", {
    class: "wm-dash__bloc wm-dash__defi",
    "data-wm-dash-defi": true,
    hidden: true,
  });
  const stats = h(
    doc,
    "section",
    { class: "wm-dash__bloc", "data-wm-dash-stats": true, hidden: true },
    titre("Mes statistiques"),
    h(doc, "div", { class: "wm-dash__stats", "data-wm-dash-stats-listes": true }),
  );
  return [
    tete,
    forme,
    h(
      doc,
      "div",
      { class: "wm-dash__grille" },
      //  LES STATISTIQUES SOUS L'ÉQUIPE (27 décembre) : « y'a un gros
      //  vide dans le dashboard ». Posées sous la grille, elles laissaient
      //  sous « Mon équipe » toute la hauteur de la prochaine arène et de
      //  « Mon coin » vide. Dans la colonne, elles la remplissent.
      h(doc, "div", { class: "wm-dash__colonne" }, attend, equipe, palier, stats),
      h(
        doc,
        "div",
        { class: "wm-dash__colonne" },
        defi,
        h(doc, "div", { "data-wm-dash-coin": true, hidden: true }),
      ),
    ),
  ];
}

// ── remplir ─────────────────────────────────────────────────────────

function ecrire(doc: Document, marque: string, mot: string): void {
  const e = doc.querySelector(`[${marque}]`);
  if (e !== null) e.textContent = mot;
}

export function jauge(doc: Document, part: number, mot: string): HTMLElement {
  const plein = h(doc, "i");
  plein.style.width = `${part}%`;
  return h(doc, "span", { class: "wm-dash__jauge", role: "img", "aria-label": mot }, plein);
}

export function poserLeDashboard(
  doc: Document,
  c: Carnet,
  decor: Decor,
  maintenant = new Date(),
): void {
  ecrire(doc, "data-wm-carnet-badges-compte", compteDeBadges(c.badges, decor.arenes));
  const dex = compteDuPokedex(pokedexParEspece(decor.pokedex, c.pokedex));
  ecrire(doc, "data-wm-dash-dex", `${dex.attrapees} / ${dex.enTout}`);
  poserLEquipe(doc, c, decor, maintenant);
  poserLeDefi(doc, c, decor);
}

/*  LES SPRITES À LEUR TAILLE, 76 px AU PLUS : « les pokémons sont un peu
    gros je trouve ». Jamais agrandis — un sprite de 40 px étiré se
    brouille.  */
function poserLEquipe(doc: Document, c: Carnet, decor: Decor, maintenant: Date): void {
  const liste = doc.querySelector("[data-wm-carnet-equipe]");
  if (liste === null) return;
  liste.replaceChildren(
    ...equipeAffichee(c.pokemon).map(({ pokemon: p }) => {
      if (p === null) {
        return h(
          doc,
          "li",
          { class: "wm-dash__pkmn wm-dash__pkmn--libre" },
          h(doc, "a", { href: "#mes-boites" }, "Place libre"),
        );
      }
      const part = partVersLeSuivant(p.niveau, p.xp);
      const li = h(
        doc,
        "li",
        { class: "wm-dash__pkmn" },
        h(
          doc,
          "div",
          { class: "wm-dash__image" },
          sprite(doc, decor, p.especeId, "wm-dash__sprite"),
        ),
        h(doc, "p", { class: "wm-dash__pkmn-nom" }, nomAffiche(p, decor.especes)),
        h(doc, "p", { class: "wm-dash__pkmn-niveau" }, `niv. ${p.niveau}`),
      );
      if (p.enPension) {
        li.append(h(doc, "p", { class: "wm-dash__pkmn-etat" }, "En pension"));
      } else if (part !== null) {
        li.append(jauge(doc, part, `${part} % vers le niveau suivant`));
      }
      return li;
    }),
  );

  const pension = doc.querySelector<HTMLElement>("[data-wm-dash-pension]");
  if (pension === null) return;
  pension.hidden = c.pension.length === 0;
  pension.replaceChildren(...c.pension.map((s) => {
    const p = c.pokemon.find((x) => x.id === s.pokemonId);
    const suite = prochainNiveauEnPension(s, maintenant);
    return h(
      doc,
      "p",
      { class: "wm-dash__pension" },
      h(
        doc,
        "b",
        {},
        `${p === undefined ? "Un Pokémon" : nomAffiche(p, decor.especes)} est en pension.`,
      ),
      suite === null
        ? " Il n'y gagnera plus de niveau : tu peux le reprendre."
        : suite.gagnes === 0
        ? ` Il passe au niveau ${suite.niveau} ${leJour(suite.le)}.`
        //  LE NIVEAU NE S'ÉCRIT QU'AU RETOUR : l'équipe montre encore
        //  l'ancien, et la phrase dit ce qui s'est ajouté depuis.
        : ` Il y a déjà gagné ${suite.gagnes} niveau${
          suite.gagnes > 1 ? "x" : ""
        }, et passe au ${suite.niveau} ${leJour(suite.le)}.`,
    );
  }));
}

/** La Ligue, telle que `data/arenes.json` la décrit. */
const NIVEAU_DE_LA_LIGUE = 80;

function poserLeDefi(doc: Document, c: Carnet, decor: Decor): void {
  const bloc = doc.querySelector<HTMLElement>("[data-wm-dash-defi]");
  if (bloc === null) return;
  const defis = lesDefis(c.badges, decor.arenes);
  bloc.hidden = defis.length === 0;
  if (defis.length === 0) return;
  const badge = (slug: string, classe: string): HTMLElement =>
    decor.depot === null
      ? h(doc, "span", { class: classe })
      : h(doc, "img", { class: classe, src: `${decor.depot}img/badges/${slug}.png`, alt: "" });

  const gagnes = defis.filter((d) => d.obtenuLe !== null).length;
  const prochain = leProchainDefi(defis);
  const haut: HTMLElement[] = [];
  if (prochain !== null) {
    if (decor.depot !== null) {
      haut.push(h(doc, "img", {
        class: "wm-dash__defi-photo",
        src: `${decor.depot}img/arenes/${prochain.slug}.jpg`,
        alt: "",
        loading: "lazy",
      }));
    }
    haut.push(h(
      doc,
      "div",
      { class: "wm-dash__defi-qui" },
      badge(prochain.slug, "wm-dash__defi-badge"),
      h(
        doc,
        "div",
        {},
        h(doc, "p", { class: "wm-dash__soustitre" }, "Prochaine arène"),
        h(doc, "h2", { class: "wm-dash__titre" }, prochain.nom),
        ...(prochain.niveau === null ? [] : [
          h(
            doc,
            "p",
            { class: "wm-dash__dit" },
            `Équipe du champion au niveau ${prochain.niveau}`,
          ),
        ]),
      ),
    ));
    if (prochain.forum !== null) {
      haut.push(h(doc, "a", {
        class: "wm-dash__bouton wm-dash__bouton--plein",
        href: prochain.forum,
      }, "Aller à l'arène"));
    }
  }
  const s = gagnes > 1 ? "s" : "";
  bloc.replaceChildren(
    ...haut,
    h(
      doc,
      "div",
      { class: "wm-dash__defis" },
      h(
        doc,
        prochain === null ? "h2" : "h3",
        { class: "wm-dash__defis-titre" },
        prochain === null
          ? `Les ${defis.length} badges sont à toi. La Ligue t'attend.`
          : `${gagnes} badge${s} sur ${defis.length} avant la Ligue`,
      ),
      h(
        doc,
        "ul",
        { class: "wm-dash__badges" },
        ...defis.map((d) =>
          h(
            doc,
            "li",
            {
              class: `wm-dash__badge${d.obtenuLe === null ? " wm-dash__badge--agagner" : ""}`,
              "data-wm-dash-badge": d.slug,
            },
            badge(d.slug, "wm-dash__badge-image"),
            h(doc, "b", {}, d.court),
            h(
              doc,
              "span",
              {},
              d.obtenuLe !== null
                ? "gagné"
                : d.niveau === null
                ? "à gagner"
                : `niv. ${d.niveau}`,
            ),
          )
        ),
        h(
          doc,
          "li",
          { class: "wm-dash__badge" },
          h(doc, "span", { class: "wm-dash__badge-image wm-dash__badge-ligue" }),
          h(doc, "b", {}, "La Ligue"),
          h(doc, "span", {}, `niv. ${NIVEAU_DE_LA_LIGUE}`),
        ),
      ),
    ),
  );
}

// ── ce qui attend ───────────────────────────────────────────────────

/** Peint « À faire », et les pastilles de la barre. RIEN À FAIRE, PAS DE
 *  BLOC : un cadre « rien de neuf » apprend à ne plus regarder là. */
export function poserCeQuiAttend(
  doc: Document,
  choses: readonly AFaire[],
  decor: Decor,
  ecarter: (clef: string) => void,
  maintenant = new Date(),
): void {
  const bloc = doc.querySelector<HTMLElement>("[data-wm-dash-attend]");
  const liste = doc.querySelector("[data-wm-dash-attend-liste]");
  if (bloc === null || liste === null) return;
  bloc.hidden = choses.length === 0;
  ecrire(
    doc,
    "data-wm-dash-attend-dit",
    choses.length === 1 ? "1 chose t'attend" : `${choses.length} choses t'attendent`,
  );
  liste.replaceChildren(...choses.map((x, i) => {
    const quand = quandEnMots(x.quand, maintenant);
    const croix = h(doc, "button", {
      type: "button",
      class: "wm-dash__croix",
      "aria-label": `Écarter « ${x.titre} »`,
    }, "×");
    croix.addEventListener("click", () => ecarter(x.clef));
    return h(
      doc,
      "li",
      { class: "wm-dash__chose", "data-wm-dash-quoi": x.quoi },
      h(
        doc,
        "span",
        { class: "wm-dash__rond" },
        x.especeId === null
          ? trace(doc, x.quoi === "rp" ? PLUME : MAILLON, "wm-dash__trace")
          : sprite(doc, decor, x.especeId, "wm-dash__rond-sprite"),
      ),
      h(
        doc,
        "div",
        { class: "wm-dash__chose-mots" },
        h(doc, "p", { class: "wm-dash__chose-titre" }, x.titre),
        h(doc, "p", { class: "wm-dash__dit" }, quand === "" ? x.dit : `${x.dit} ${quand}`),
      ),
      ...(x.geste === null ? [] : [
        h(doc, "a", {
          class: `wm-dash__bouton${i === 0 ? " wm-dash__bouton--plein" : ""}`,
          href: x.geste.vers,
        }, x.geste.mot),
      ]),
      croix,
    );
  }));
  pastille(doc, "mes-rp", choses.filter((x) => x.quoi === "rp").length);
  pastille(doc, "mes-liens", choses.filter((x) => x.quoi === "fiche").length);
}

function pastille(doc: Document, onglet: ClefDOnglet, n: number): void {
  const lien = doc.querySelector(`[data-wm-carnet-onglet="${onglet}"]`);
  if (lien === null) return;
  lien.querySelector(".wm-dash__pastille")?.remove();
  if (n === 0) return;
  lien.append(h(
    doc,
    "span",
    { class: "wm-dash__pastille", "aria-label": n === 1 ? "1 réponse" : `${n} réponses` },
    String(n),
  ));
}

// ── les chiffres ────────────────────────────────────────────────────

/** LES DEUX COLONNES À LA MÊME HAUTEUR (27 décembre) : « fais en sorte
 *  que les 2 colonnes soient à peu près de la même longueur ». Le palier
 *  et les statistiques ne tiennent pas ensemble sous l'équipe : quand le
 *  palier est là, les statistiques passent dessous, sur toute la largeur.
 *  Sinon elles reprennent sa place. */
function placerLesStatistiques(doc: Document, dessous: boolean): void {
  const stats = doc.querySelector("[data-wm-dash-stats]");
  const grille = doc.querySelector(".wm-dash__grille");
  const gauche = grille?.querySelector(".wm-dash__colonne");
  if (!stats || !grille || !gauche) return;
  stats.classList.toggle("wm-dash__bloc--large", dessous);
  (dessous ? grille : gauche).append(stats);
}

/** Ce qu'il reste avant le palier suivant (0185). Le bloc reste caché au
 *  palier 3, et tant que la base ne sait pas répondre. */
export function poserLePalier(doc: Document, a: Avancement, maintenant = new Date()): void {
  const bloc = doc.querySelector<HTMLElement>("[data-wm-dash-palier]");
  if (bloc === null) return;
  const p = a.palier;
  bloc.hidden = p === null;
  placerLesStatistiques(doc, p !== null);
  if (p === null) return;
  const groupes = [
    { genre: "commun", mot: "Pour tout le monde" },
    { genre: "groupe", mot: "Pour ton groupe" },
    { genre: "mission", mot: "Tes missions" },
  ] as const;
  bloc.replaceChildren(
    h(
      doc,
      "div",
      { class: "wm-dash__entete" },
      h(doc, "h2", { class: "wm-dash__titre" }, `Vers le palier ${p.vers}`),
      h(doc, "p", { class: "wm-dash__dit" }, `${p.faits} sur ${p.objectifs.length}`),
    ),
    h(doc, "p", { class: "wm-dash__dit" }, motDuDelai(p, maintenant)),
    h(
      doc,
      "div",
      { class: "wm-dash__objectifs-cote" },
      ...groupes.map(({ genre, mot }) =>
        h(
          doc,
          "div",
          { class: `wm-dash__objectifs wm-dash__objectifs--${genre}` },
          h(doc, "h3", { class: "wm-dash__soustitre" }, mot),
          h(
            doc,
            "ul",
            { class: "wm-dash__objectifs-liste" },
            ...p.objectifs.filter((o) => o.genre === genre).map((o) =>
              h(
                doc,
                "li",
                {
                  class: `wm-dash__objectif${o.fait ? " wm-dash__objectif--fait" : ""}`,
                  "data-wm-dash-objectif": o.clef,
                },
                h(
                  doc,
                  "p",
                  { class: "wm-dash__objectif-ligne" },
                  h(doc, "span", {}, o.titre),
                  h(doc, "b", {}, compteDe(o)),
                ),
                ...(o.fait || o.seuil === null
                  ? []
                  : [jauge(doc, partDe(o), `${partDe(o)} % de cet objectif`)]),
              )
            ),
          ),
        )
      ),
    ),
    h(doc, "a", {
      class: "wm-dash__bouton",
      href: "/h8-progresser-dans-rhode",
    }, "Comment on progresse"),
  );
}

/** Les seize chiffres de la Trainer Card, sous le même nom : deux listes
 *  finiraient par ne plus dire la même chose. */
export function poserLesChiffres(
  doc: Document,
  c: Carnet,
  decor: Decor,
  a: Avancement,
  medailles: number | null,
): void {
  ecrire(
    doc,
    "data-wm-dash-medailles",
    medailles === null ? String(a.obtenues.size) : `${a.obtenues.size} / ${medailles}`,
  );
  const bloc = doc.querySelector<HTMLElement>("[data-wm-dash-stats]");
  const listes = doc.querySelector("[data-wm-dash-stats-listes]");
  if (bloc === null || listes === null) return;
  const lus: Record<string, number> = { ...a.stats };
  if (decor.pokedex.length > 0) {
    lus.zonesCompletes = zonesCompletes(pokedexParEspece(decor.pokedex, c.pokedex));
  }
  const colonnes = COMPTES.flatMap(({ titre, comptes }) => {
    const lignes = comptes.flatMap(({ clef, mot, surTotal }) => {
      //  UN COMPTE ABSENT N'EST PAS ÉCRIT À ZÉRO : on le croirait vrai.
      if (lus[clef] === undefined) return [];
      const total = surTotal === undefined ? undefined : lus[surTotal];
      return [h(
        doc,
        "li",
        { class: "wm-dash__stat" },
        h(doc, "span", {}, mot),
        h(
          doc,
          "b",
          {},
          total === undefined ? chiffre(lus[clef]) : `${lus[clef]} / ${total}`,
        ),
      )];
    });
    return lignes.length === 0 ? [] : [h(
      doc,
      "div",
      {},
      h(doc, "h3", { class: "wm-dash__soustitre" }, titre),
      h(doc, "ul", { class: "wm-dash__stats-liste" }, ...lignes),
    )];
  });
  bloc.hidden = colonnes.length === 0;
  listes.replaceChildren(...colonnes);
}
