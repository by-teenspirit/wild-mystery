// ════════════════════════════════════════════════════════════════════
//  outils/captures-annexe-elever.mjs
//
//  Les captures de l'annexe 12 · Élever ses Pokémon : la fouille qui
//  donne une pierre d'évolution, puis les étapes de la pension.
//
//      deno run -A outils/captures-annexe-elever.mjs
//
//  Écrit dans assets/annexes/elever/, en clair et en sombre.
//
//  RIEN N'EST DESSINÉ À LA MAIN ICI. Les messages du Maître du Jeu
//  sortent des mêmes fonctions que la relève (`redigerLaFouille`,
//  `redigerLaPension`), et la planche, le tableau et les œufs sont
//  posés par les modules du forum, par la porte du harnais. Si un de
//  ces modules change, relancer ce script refait des captures justes.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { mkdirSync, readFileSync } from "node:fs";
import { redigerLaFouille } from "../src/application/message-de-fouille.ts";
import { redigerLaPension } from "../src/application/message-de-pension.ts";

const R = new URL("..", import.meta.url).pathname;
const SORTIE = `${R}assets/annexes/elever/`;
mkdirSync(SORTIE, { recursive: true });

const QUI = '<a class="mentiontag" href="/u4">@"Jake Dalziel"</a>';
const VIGNETTES = JSON.parse(readFileSync(`${R}data/vignettes-objets.json`, "utf8"));
/** Le dossier des objets de PokéAPI, quand il a été tiré à côté. */
const OBJETS_LOCAUX = Deno.env.get("OBJETS_POKEAPI") ?? "/tmp/pa-sprites/sprites/items/";

/** Le corps d'un message, posé comme sur le forum. */
const page = (corps) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0;min-height:100%}#page-body{padding:16px}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>${readFileSync(R + "data/fam-base.css", "utf8")}</style>
</head>
<body id="modernbb">
<div class="conteneur_minwidth_IE modern-resp">
<div id="page-body">
  <div class="post"><div class="postbody"><div class="content">${corps}</div></div></div>
</div>
</div>
</body></html>`;

const nav = await ouvrirChromium(chromium);
const ecrits = [];

async function monter(corps, largeur) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => {
    throw new Error("erreur JS : " + e.message);
  });
  await p.route("**/*", (r) => {
    const adresse = r.request().url();
    const u = new URL(adresse).pathname;
    if (u === "/js/harnais-sommaire.js") {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/harnais-sommaire.js", "utf8"),
      });
    }
    const sprite = u.match(/^\/(?:sprites|assets\/sprites-figes\/forum)\/(\d+)\.png$/);
    if (sprite !== null) {
      return r.fulfill({
        contentType: "image/png",
        body: readFileSync(`${R}assets/sprites-figes/forum/${sprite[1]}.png`),
      });
    }
    if (adresse.startsWith(VIGNETTES.base)) {
      return r.fulfill({
        contentType: "image/png",
        body: readFileSync(OBJETS_LOCAUX + adresse.slice(VIGNETTES.base.length + 1)),
      });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: page(corps) });
  });
  await p.goto("http://wild-mystery.test/t1028-pension-d-aulne");
  await p.addScriptTag({ url: "http://wild-mystery.test/js/harnais-sommaire.js" });
  await p.waitForTimeout(200);
  return p;
}

/** Une capture par thème, de l'élément donné. */
async function photographier(p, cible, nom) {
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await p.waitForTimeout(120);
    const fichier = `${SORTIE}${nom}-${theme}.png`;
    await p.locator(cible).first().screenshot({ path: fichier });
    ecrits.push(fichier.slice(R.length));
  }
}

/** Un message du Maître du Jeu, mention remplie comme le fait la relève. */
const message = (html) => html.replaceAll("<wm-qui></wm-qui>", QUI);

// ── 1 · la fouille qui donne une pierre ─────────────────────────────
{
  const adresseDe = (id) => {
    const slug = id === 990085 ? "moon-stone" : null;
    return slug === null ? null : `${VIGNETTES.base}/${slug}.png`;
  };
  const html = message(redigerLaFouille(
    {
      messageId: 1,
      sujetId: 1020,
      mentionne: "Jake Dalziel",
      essais: 0,
      zone: "Steppes Arides",
      issue: "objet",
      objet: "Pierre Lune",
      objetId: 990085,
    },
    adresseDe,
  ));
  const p = await monter(html, 760);
  await photographier(p, "#page-body", "fouille");
  await p.close();
}

// ── 2 · la planche de dépôt : on choisit, on dépose ─────────────────
const A_CONFIER = [
  {
    id: "aaaaaaaa-0000-0000-0000-000000000001",
    especeId: 359,
    surnom: "Nuit",
    niveau: 20,
    ou: "equipe",
    boite: 0,
    place: 1,
    empeche: null,
  },
  {
    id: "aaaaaaaa-0000-0000-0000-000000000002",
    especeId: 25,
    surnom: null,
    niveau: 14,
    ou: "equipe",
    boite: 0,
    place: 2,
    empeche: null,
  },
  {
    id: "aaaaaaaa-0000-0000-0000-000000000003",
    especeId: 345,
    surnom: null,
    niveau: 9,
    ou: "boite",
    boite: 1,
    place: 3,
    empeche: null,
  },
];
const REGLES = { joursParNiveau: 10, tarif: 100, plafond: 10, depotsMax: 2 };
const DECOR_DE_PENSION = `
  <div data-wm-pension></div>
  <div data-wm-pension-confier></div>
  <div data-wm-pension-reprendre></div>`;
{
  const p = await monter(DECOR_DE_PENSION, 900);
  await p.evaluate(
    (ma) => globalThis.wmPoserLaPlancheDePension(ma, true),
    { aConfier: A_CONFIER, sejours: [], ...REGLES },
  );
  await p.waitForTimeout(150);
  //  ON CHOISIT ABSOL, comme le ferait le joueur, pour que le bouton
  //  « Déposer » soit celui qu'on voit allumé.
  await p.locator("[data-wm-pension-confier] button, [data-wm-pension-confier] [role=button]")
    .filter({ hasText: "Nuit" }).first().click();
  await p.waitForTimeout(150);
  await photographier(p, "#page-body", "pension-deposer");
  await p.close();
}

// ── 3 · le Maître du Jeu accuse réception ───────────────────────────
const NUIT = {
  pokemon: "Nuit",
  espece: "Absol",
  especeId: 359,
  niveau: 20,
  tarif: 100,
  joursParNiveau: 10,
  plafond: 10,
  publique: true,
  gerant: null,
};
const enAttente = (quoi, charge) => ({
  messageId: 1,
  sujetId: 1028,
  mentionne: "Jake Dalziel",
  essais: 0,
  quoi,
  charge,
});
for (
  const [quoi, charge, nom] of [
    ["confie", NUIT, "pension-depot"],
    [
      "rendu",
      { ...NUIT, niveau: 24, niveaux: 4, jours: 41, paye: 4100, ou: "equipe" },
      "pension-retour",
    ],
  ]
) {
  const p = await monter(
    message(redigerLaPension(enAttente(quoi, charge), "http://wild-mystery.test/")),
    760,
  );
  await photographier(p, "#page-body", nom);
  await p.close();
}

// ── 4 · le séjour : la ligne dans le tableau, et sa reprise ─────────
{
  const p = await monter(DECOR_DE_PENSION, 900);
  const liste = [
    {
      pensionId: "dddd1111-0000-0000-0000-0000000000a1",
      pseudo: "Jake Dalziel",
      especeId: 359,
      espece: "Absol",
      surnom: "Nuit",
      niveauAuDepot: 20,
      deposeLe: "2026-11-18T10:00:00+00",
      acceptePar: "2026-11-18T10:05:00+00",
      jours: 41,
      niveauxGagnes: 4,
      tarif: 100,
    },
    {
      pensionId: "dddd1111-0000-0000-0000-0000000000a2",
      pseudo: "Erin Kavanagh",
      especeId: 133,
      espece: "Évoli",
      surnom: "",
      niveauAuDepot: 12,
      deposeLe: "2026-12-16T10:00:00+00",
      acceptePar: "2026-12-16T10:05:00+00",
      jours: 13,
      niveauxGagnes: 1,
      tarif: 100,
    },
  ];
  const mien = {
    aConfier: A_CONFIER.slice(1),
    sejours: [{
      pensionId: "dddd1111-0000-0000-0000-0000000000a1",
      pokemonId: "aaaaaaaa-0000-0000-0000-000000000001",
      especeId: 359,
      surnom: "Nuit",
      niveau: 24,
      tarif: 100,
      publique: true,
      gerant: null,
      accepte: true,
      jours: 41,
      niveaux: 4,
      reprenableIci: true,
    }],
    ...REGLES,
  };
  await p.evaluate(
    ([l, r, m]) => globalThis.wmPoserLaPension(l, r, m),
    [liste, { joursParNiveau: 10, plafond: 10 }, mien],
  );
  await p.waitForTimeout(150);
  await photographier(p, "#page-body", "pension-sejour");
  await p.close();
}

// ── 5 · les œufs : faire éclore, et ce qui en sort ──────────────────
{
  const p = await monter(DECOR_DE_PENSION, 900);
  await p.evaluate(
    (ma) => globalThis.wmPoserLaPlancheDePension(ma, true),
    { aConfier: A_CONFIER, sejours: [], ...REGLES },
  );
  await p.evaluate(([m, c]) => globalThis.wmPoserLesOeufsALaPension(m, c), [{
    oeufs: [
      {
        id: "cccccccc-0000-4000-8000-000000000001",
        origine: "sauvage",
        zoneId: 9,
        mereEspeceId: null,
        trouveLe: "2026-12-22T19:06:24Z",
      },
      {
        id: "cccccccc-0000-4000-8000-000000000002",
        origine: "elevage",
        zoneId: null,
        mereEspeceId: 25,
        trouveLe: "2026-12-20T10:00:00Z",
      },
    ],
    peutEclore: true,
    joursAvantLaProchaine: 0,
  }, true]);
  await p.waitForTimeout(150);
  //  LES ŒUFS SEULS : la planche au-dessus est déjà dans sa capture.
  await p.evaluate(() => {
    const oeufs = document.querySelector(".wm-pension__oeufs");
    for (const autre of [...oeufs.parentElement.children]) {
      if (autre !== oeufs) autre.style.display = "none";
    }
    document.querySelector("[data-wm-pension-reprendre]").style.display = "none";
  });
  await photographier(p, "#page-body", "pension-oeufs");
  await p.close();
}
{
  const p = await monter(
    message(redigerLaPension(
      enAttente("eclosion", {
        pokemon: "Pichu",
        espece: "Pichu",
        especeId: 172,
        niveau: 1,
        sexe: "f",
        nature: "Docile",
        chromatique: false,
        ou: "equipe",
        place: 3,
      }),
      "http://wild-mystery.test/",
    )),
    760,
  );
  await photographier(p, "#page-body", "pension-eclosion");
  await p.close();
}

await nav.close();
console.log(ecrits.map((f) => "   " + f).join("\n"));
