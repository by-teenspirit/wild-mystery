/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
// ════════════════════════════════════════════════════════════════════
//  src/adaptateurs/navigateur/module-breche.ts
//  La brèche ouverte : sur la page de sa zone, dans « La vie de Rhode »,
//  sur la carte, et dans le panneau du staff (0180, pour la V2).
//
//  COUVERT PAR : outils/zone.mjs, qui lance outils/breches.mjs.
//
//  RIEN D'ICI NE S'EXÉCUTE TANT QUE `data/breches.json` EST ÉTEINT :
//  c'est l'appelant qui s'arrête avant (`js/wild-mystery.ts`).
// ════════════════════════════════════════════════════════════════════
import { tempsQuiReste } from "../../domaine/breche.ts";
import {
  type BrecheVue,
  motDesEntrees,
  type ReglagesDuForum,
} from "../../navigateur/breche.ts";
import { leJour } from "../../navigateur/dashboard.ts";
import { h } from "./module-dashboard.ts";

const SVG = "http://www.w3.org/2000/svg";
const FENTE =
  "M46 2 56 42 50 58 64 96 55 118 60 142 44 198 36 156 40 138 24 104 33 82 28 56 40 40Z";
const COEUR = "M45 26 50 62 56 98 48 128 44 172 42 132 34 102 41 66Z";

/** La faille : une fente claire, un cœur sombre. La lueur est en CSS. */
function faille(doc: Document, classe: string): SVGSVGElement {
  const s = doc.createElementNS(SVG, "svg");
  for (
    const [k, v] of Object.entries({
      viewBox: "0 0 84 200",
      class: `wm-breche__faille ${classe}`,
      "aria-hidden": "true",
      focusable: "false",
    })
  ) s.setAttribute(k, v);
  for (const [d, fill] of [[FENTE, "#e6fcff"], [COEUR, "#1d4d63"]]) {
    const p = doc.createElementNS(SVG, "path");
    p.setAttribute("d", d);
    p.setAttribute("fill", fill);
    s.append(p);
  }
  return s;
}

export type VueDeZone = {
  readonly doc: Document;
  readonly breche: BrecheVue;
  readonly reglages: ReglagesDuForum;
  /** La photo de la zone. */
  readonly image: string | null;
  readonly spriteDe: (especeId: number) => string | null;
  readonly maintenant?: Date;
};

/** Le bloc de la zone, au-dessus de ses sujets. */
export function poserLaBrecheDeZone(v: VueDeZone): boolean {
  const { doc, breche: b } = v;
  const avant = doc.querySelector("ul.topics")?.closest(".forumbg") ??
    doc.querySelector("ul.topics");
  if (avant === null || doc.querySelector(".wm-breche") !== null) return false;
  const maintenant = v.maintenant ?? new Date();
  const entrees = motDesEntrees(b.prises, v.reglages.entrees);
  const eues = b.region.formes.filter((f) => b.attrapees.has(f.id)).length;
  const image = v.image === null
    ? []
    : [h(doc, "img", { class: "wm-breche__photo", src: v.image, alt: "" })];
  avant.before(h(
    doc,
    "section",
    { class: "wm-breche", "aria-label": `Une brèche vers ${b.region.nom}` },
    h(
      doc,
      "div",
      { class: "wm-breche__vue" },
      ...image,
      faille(doc, "wm-breche__faille--grande"),
    ),
    h(
      doc,
      "div",
      { class: "wm-breche__corps" },
      h(
        doc,
        "div",
        { class: "wm-breche__tete" },
        h(
          doc,
          "div",
          { class: "wm-breche__mots" },
          h(doc, "p", { class: "wm-breche__surtitre" }, tempsQuiReste(b.fermeLe, maintenant)),
          h(doc, "h2", { class: "wm-breche__titre" }, `Une brèche vers ${b.region.nom}`),
          h(
            doc,
            "p",
            {},
            "Des Pokémon qu'on ne voit jamais à Rhode en sortent, et on peut y trouver " +
              "leurs œufs en la fouillant. Elle se referme " +
              `${leJour(b.fermeLe)}. Un combat commencé avant se finit normalement.`,
          ),
        ),
        h(
          doc,
          "div",
          { class: "wm-breche__entrer" },
          ...(entrees.ouvert
            ? [h(doc, "a", {
              class: "wm-breche__bouton wm-breche__bouton--plein",
              href: `/post?f=${b.zoneId}&mode=newtopic#breche`,
            }, "Entrer dans la brèche")]
            : []),
          h(doc, "p", { class: "wm-breche__dit" }, entrees.mot),
        ),
      ),
      h(
        doc,
        "div",
        { class: "wm-breche__sortent" },
        h(doc, "h3", { class: "wm-breche__sous-titre" }, "Ce qui peut en sortir"),
        ...(b.prises === null ? [] : [
          h(
            doc,
            "p",
            { class: "wm-breche__dit" },
            `${eues} attrapé${eues > 1 ? "s" : ""} sur ${b.region.formes.length}`,
          ),
        ]),
      ),
      h(
        doc,
        "ul",
        { class: "wm-breche__formes" },
        ...b.region.formes.map((f) => {
          const src = v.spriteDe(f.id);
          return h(
            doc,
            "li",
            { class: "wm-breche__forme" },
            h(
              doc,
              "span",
              { class: "wm-breche__image" },
              ...(src === null ? [] : [h(doc, "img", { src, alt: "", loading: "lazy" })]),
            ),
            h(doc, "b", {}, f.nom),
            ...(b.attrapees.has(f.id) ? [h(doc, "span", {}, "attrapé")] : []),
          );
        }),
      ),
    ),
  ));
  return true;
}

/** L'accueil : une ligne au-dessus de la carte, et la faille à sa place
 *  dessus. Chacune se pose si son hôte est là.
 *
 *  LA LIGNE ÉTAIT EN TÊTE DE « LA VIE DE RHODE » jusqu'au 28 décembre :
 *  l'encart a quitté l'accueil pour le fil du salon (0195). Elle se pose
 *  maintenant juste avant la carte. */
export function poserLaBrecheSurLAccueil(
  doc: Document,
  b: BrecheVue,
  zone: { readonly nom: string; readonly ancre: { x: number; y: number } | null },
  maintenant = new Date(),
): { vie: boolean; carte: boolean } {
  const adresse = `/f${b.zoneId}-`;
  const corps = doc.querySelector(".wm-carte");
  const vie = corps !== null && doc.querySelector(".wm-breche-annonce") === null;
  if (vie) {
    corps.before(h(
      doc,
      "div",
      { class: "wm-breche-annonce" },
      faille(doc, "wm-breche__faille--petite"),
      h(
        doc,
        "div",
        { class: "wm-breche__mots" },
        h(
          doc,
          "p",
          { class: "wm-breche-annonce__dit" },
          `Une brèche s'est ouverte : ${zone.nom}. Des Pokémon de la région ` +
            `${b.region.nom} en sortent.`,
        ),
        h(doc, "p", { class: "wm-breche__dit" }, tempsQuiReste(b.fermeLe, maintenant)),
      ),
      h(doc, "a", { class: "wm-breche__bouton", href: adresse }, "Y aller"),
    ));
  }

  const dessin = doc.querySelector(".wm-carte__dessin");
  const carte = dessin !== null && zone.ancre !== null &&
    dessin.querySelector(".wm-carte__breche") === null;
  if (carte) {
    const a = doc.createElementNS(SVG, "a");
    a.setAttribute("class", "wm-carte__breche");
    a.setAttribute("href", adresse);
    a.setAttribute("aria-label", `Une brèche vers ${b.region.nom}, ${zone.nom}`);
    a.setAttribute(
      "transform",
      `translate(${zone.ancre!.x - 17} ${zone.ancre!.y - 92}) scale(0.4)`,
    );
    const lueur = doc.createElementNS(SVG, "ellipse");
    for (const [k, v] of Object.entries({ cx: "42", cy: "100", rx: "70", ry: "112" })) {
      lueur.setAttribute(k, v);
    }
    lueur.setAttribute("class", "wm-carte__breche-lueur");
    a.append(lueur, ...faille(doc, "").childNodes);
    dessin.append(a);
  }
  return { vie, carte };
}

// ── le panneau du staff ─────────────────────────────────────────────

export type PorteDuStaff = {
  readonly doc: Document;
  readonly hote: Element;
  readonly reglages: ReglagesDuForum;
  /** Les zones où une brèche peut s'ouvrir. */
  readonly zones: readonly { forumId: number; nom: string }[];
  /** Appelle une fonction de la base ; lève avec une phrase lisible. */
  readonly appeler: (fonction: string, p: Record<string, unknown>) => Promise<unknown>;
  readonly direLeRefus: (e: unknown) => string;
};

export async function poserLesBrechesDuStaff(v: PorteDuStaff): Promise<void> {
  const { doc, reglages: r } = v;
  const etat = h(doc, "div", { class: "wm-staff__breche-etat" });
  const mot = h(doc, "p", { class: "wm-staff__mot", role: "status" }, "Un instant…");
  const liste = (nom: string, choix: readonly [string, string][]) => {
    const id = `wm-staff-breche-${nom.toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}`;
    const s = h(
      doc,
      "select",
      { id, class: "wm-staff__champ" },
      ...choix.map(([valeur, dit]) => h(doc, "option", { value: valeur }, dit)),
    );
    return {
      s,
      bloc: h(
        doc,
        "div",
        { class: "wm-staff__breche-champ" },
        h(doc, "label", { class: "wm-staff__etiquette-champ", for: id }, nom),
        s,
      ),
    };
  };
  const region = liste("Région", r.regions.map((x) => [x.clef, x.nom]));
  const zone = liste("Zone", [
    ["", "Au hasard"],
    ...v.zones.map((z): [string, string] => [String(z.forumId), z.nom]),
  ]);
  const jours = liste(
    "Durée",
    [3, 7, 14].map((n) => [String(n), `${n} jours`]),
  );
  jours.s.value = String(r.jours);
  const ouvrir = h(doc, "button", {
    type: "button",
    class: "wm-staff__creux wm-staff__breche-ouvrir",
  }, "Ouvrir maintenant");
  const fermer = h(doc, "button", {
    type: "button",
    class: "wm-staff__creux wm-staff__breche-fermer",
  }, "Fermer maintenant");
  const forme = h(
    doc,
    "div",
    { class: "wm-staff__breche-forme" },
    region.bloc,
    zone.bloc,
    jours.bloc,
    ouvrir,
  );

  const peindre = (brut: unknown): void => {
    const b = brut as {
      ouverte: null | {
        region: string;
        zoneId: number;
        fermeLe: string;
        entrees: number;
        joueurs: number;
        captures: number;
      };
      prochaine: { region: string; le: string };
    };
    const nom = (clef: string) => r.regions.find((x) => x.clef === clef)?.nom ?? clef;
    const o = b.ouverte;
    mot.className = "wm-staff__mot";
    mot.textContent = "";
    forme.hidden = o !== null;
    region.s.value = b.prochaine.region;
    const le = b.prochaine.le.split("-").map(Number);
    etat.replaceChildren(
      ...(o === null
        ? [h(
          doc,
          "p",
          {},
          h(
            doc,
            "b",
            {},
            `La prochaine : dimanche ${
              leJour(new Date(le[0], le[1] - 1, le[2])).slice(3)
            }, vers ${nom(b.prochaine.region)}.`,
          ),
          " Elle s'ouvrira toute seule, dans une zone facile. Tu peux aussi en ouvrir une ici.",
        )]
        : [
          h(
            doc,
            "p",
            {},
            h(
              doc,
              "b",
              {},
              `Ouverte : ${nom(o.region)}, ${
                v.zones.find((z) => z.forumId === o.zoneId)?.nom ?? `forum ${o.zoneId}`
              }.`,
            ),
            ` Jusqu'au ${leJour(new Date(o.fermeLe)).slice(3)}. Entrées : ${o.entrees}, ` +
              `personnages : ${o.joueurs}, captures : ${o.captures}.`,
          ),
          fermer,
        ]),
    );
  };
  const faire = async (
    b: HTMLButtonElement | null,
    fonction: string,
    p: Record<string, unknown>,
  ): Promise<void> => {
    if (b !== null) b.disabled = true;
    try {
      peindre(await v.appeler(fonction, { intervalle: r.intervalle, ...p }));
    } catch (e) {
      mot.className = "wm-staff__mot wm-staff__mot--refus";
      mot.textContent = v.direLeRefus(e);
    } finally {
      if (b !== null) b.disabled = false;
    }
  };
  ouvrir.addEventListener("click", () => {
    const auHasard = v.zones[Math.floor(Math.random() * v.zones.length)]?.forumId ?? 0;
    void faire(ouvrir, "ouvrir_une_breche", {
      region: region.s.value,
      zoneId: zone.s.value === "" ? auHasard : Number(zone.s.value),
      jours: Number(jours.s.value),
    });
  });
  fermer.addEventListener("click", () => void faire(fermer, "fermer_la_breche", {}));

  v.hote.append(h(
    doc,
    "section",
    { class: "wm-staff__bloc wm-staff__breches" },
    h(doc, "h4", { class: "wm-staff__surtitre" }, "Les brèches"),
    etat,
    forme,
    mot,
  ));
  await faire(null, "breches_du_staff", {});
}
