// ════════════════════════════════════════════════════════════════════
//  outils/pension.mjs — le tableau des pensionnaires, dans un vrai
//  navigateur
//
//  COUVRE : src/adaptateurs/navigateur/module-pension.ts
//
//  POURQUOI CE HARNAIS EXISTE. Le tableau vit dans un MESSAGE de
//  forum, c'est-à-dire sous `#modernbb .postbody .content`, et c'est
//  précisément là que ce dépôt s'est fait prendre CINQ FOIS :
//
//      #modernbb .postbody .content p { margin: 0 0 16px }
//
//  Un id, DEUX classes et un type. Les cases des fossiles ont été
//  gonflées au triple de leur hauteur par cette règle sans que
//  personne le voie, parce qu'aucun test de chaîne ne peut mesurer une
//  marge. Les paragraphes de ce tableau — il y en a six par ligne —
//  tombent sous la même règle.
//
//  CE QU'IL MESURE :
//    · le tableau se pose, et ne s'empile pas à deux passages ;
//    · rien n'est annoncé qui soit faux — un dépôt en attente ne
//      promet aucun niveau ;
//    · les marges des six paragraphes ne sont pas celles du message ;
//    · l'état reste collé au bord droit, quel que soit le surnom ;
//    · à 360 px la ligne s'empile et rien ne déborde ;
//    · une liste illisible dit qu'elle l'est, et ne laisse pas un trou.
//
//  LA LISTE EST CELLE DE LA BASE, dans la forme que
//  `pensionnaires_du_sujet` (0106) rend vraiment — relevée dans l'essai
//  de contrat, pas inventée.
//
//  Lancé par `deno task pension`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
const CHROME = [
  Deno.env.get("CHROME"),
  "/opt/pw-browsers/chromium",
  "/opt/pw-browsers/chromium-1140/chrome-linux/chrome",
].filter((c) => c !== undefined).find((c) => {
  try {
    readFileSync(c);
    return true;
  } catch {
    return false;
  }
});

//  LA FORME EXACTE DE `pensionnaires_du_sujet`, relevée dans
//  `src/contrat/services.supabase.test.ts` contre un vrai PostgreSQL.
//  Un balisage inventé testerait le module contre une idée de la base.
const LISTE = [
  {
    pensionId: "dddd1111-0000-0000-0000-0000000000a1",
    pseudo: "Anna",
    especeId: 25,
    espece: "Pikachu",
    surnom: "Pika",
    niveauAuDepot: 12,
    deposeLe: "2026-10-30T10:00:00+00",
    acceptePar: "2026-10-30T11:00:00+00",
    jours: 35,
    niveauxGagnes: 3,
    tarif: 500,
  },
  {
    //  SANS SURNOM : c'est l'espèce qui sert de nom, et elle ne doit
    //  pas être écrite deux fois.
    pensionId: "dddd1111-0000-0000-0000-0000000000a2",
    pseudo: "Boris",
    especeId: 133,
    espece: "Évoli",
    surnom: "",
    niveauAuDepot: 30,
    deposeLe: "2026-11-20T10:00:00+00",
    acceptePar: "2026-11-21T10:00:00+00",
    jours: 13,
    niveauxGagnes: 1,
    tarif: 500,
  },
  {
    //  EN ATTENTE : déposé il y a longtemps, jamais pris. Zéro niveau,
    //  et `rendre_pension` refuserait même de le rendre.
    pensionId: "dddd1111-0000-0000-0000-0000000000a3",
    pseudo: "Chloé",
    especeId: 1,
    espece: "Bulbizarre",
    surnom: "Bulbi",
    niveauAuDepot: 5,
    deposeLe: "2026-11-04T10:00:00+00",
    acceptePar: null,
    jours: 0,
    niveauxGagnes: 0,
    tarif: 500,
  },
  {
    //  AU PLAFOND : dix niveaux, et plus rien à attendre.
    pensionId: "dddd1111-0000-0000-0000-0000000000a4",
    pseudo: "Dalia",
    especeId: 6,
    espece: "Dracaufeu",
    surnom: "Un surnom vraiment très long pour éprouver la colonne",
    niveauAuDepot: 40,
    deposeLe: "2026-06-01T10:00:00+00",
    acceptePar: "2026-06-02T10:00:00+00",
    jours: 150,
    niveauxGagnes: 10,
    tarif: 500,
  },
];

const RYTHME = { joursParNiveau: 10, plafond: 10 };

const page = () =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0;min-height:100%}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>${readFileSync(R + "data/fam-base.css", "utf8")}</style>
</head>
<body id="modernbb">
<div class="conteneur_minwidth_IE modern-resp">
<div id="page-body">
  <div class="post post--16200"><div class="postbody"><div class="content">
    <div class="wm-annonce wm-annonce--centre wm-annonce--sable">
      <h2 class="wm-annonce__titre">Pension d'Aulne</h2>
      <p class="wm-annonce__texte">Le texte de Callista, qu'on ne touche pas.</p>
    </div>
    <div data-wm-pension></div>
  </div></div></div>
</div>
</div>
<script type="module">
  globalThis.wmPoserLaPension = null;
</script>
</body></html>`;

const nav = await chromium.launch(CHROME === undefined ? {} : { executablePath: CHROME });
const soucis = [];

function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

async function monter(largeur = 1100) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url()).pathname;
    if (u === "/js/harnais-sommaire.js") {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/harnais-sommaire.js", "utf8"),
      });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: page() });
  });
  await p.goto("http://wild-mystery.test/t1028-pension-d-aulne");
  await p.addScriptTag({ url: "http://wild-mystery.test/js/harnais-sommaire.js" });
  await p.waitForTimeout(200);
  return p;
}

/** Monte le tableau par la porte du harnais, avec la liste donnée. */
const poser = (p, liste, rythme = RYTHME) =>
  p.evaluate(
    ([l, r]) => globalThis.wmPoserLaPension(l, r),
    [liste, rythme],
  );

// ── 1 · le tableau se pose ──────────────────────────────────────────
console.log("\n── LE TABLEAU SE POSE DANS LE NOEUD COLLÉ ─────────────");
let p = await monter();
await poser(p, LISTE);
const pose = await p.evaluate(() => {
  const bloc = document.querySelector("[data-wm-pension]");
  if (bloc === null) return null;
  return {
    classe: bloc.classList.contains("wm-pension"),
    lignes: bloc.querySelectorAll(".wm-pension__ligne").length,
    compte: bloc.querySelector(".wm-pension__compte")?.textContent.trim() ?? "",
    pied: bloc.querySelector(".wm-pension__pied")?.textContent.trim() ?? "",
    etats: [...bloc.querySelectorAll(".wm-pension__ligne")].map((l) => l.dataset.wmA),
  };
});
dire("le bloc est équipé", pose !== null && pose.classe);
dire("quatre lignes", pose?.lignes === 4, `${pose?.lignes}`);
dire(
  "le compte dit combien, et combien attendent",
  /4 pokémon en pension, dont 1 qui attend/.test(pose?.compte ?? ""),
  pose?.compte,
);
dire(
  "les trois états sont distingués",
  JSON.stringify(pose?.etats) === JSON.stringify(["en-cours", "en-cours", "attente", "plafond"]),
  JSON.stringify(pose?.etats),
);
dire(
  "le rythme est dit une fois, en pied",
  /10 jours, 10 au plus/.test(pose?.pied ?? "") && /commence quand la pension prend/.test(pose?.pied ?? ""),
  pose?.pied,
);

// ── 2 · DEUX PASSAGES N'EMPILENT PAS DEUX TABLEAUX ─────────────────
console.log("\n── UN SECOND PASSAGE REMPLACE, IL N'AJOUTE PAS ────────");
await poser(p, LISTE);
dire(
  "toujours quatre lignes",
  (await p.evaluate(() => document.querySelectorAll(".wm-pension__ligne").length)) === 4,
);
dire(
  "et un seul compte",
  (await p.evaluate(() => document.querySelectorAll(".wm-pension__compte").length)) === 1,
);

// ── 3 · RIEN DE FAUX N'EST ANNONCÉ ─────────────────────────────────
console.log("\n── CE QUI ATTEND NE PROMET AUCUN NIVEAU ───────────────");
const dits = await p.evaluate(() =>
  [...document.querySelectorAll(".wm-pension__ligne")].map((l) => ({
    etat: l.dataset.wmA,
    nom: l.querySelector(".wm-pension__nom")?.textContent.trim(),
    espece: l.querySelector(".wm-pension__espece")?.textContent.trim() ?? null,
    niveau: l.querySelector(".wm-pension__niveau")?.textContent.trim(),
    sejour: l.querySelector(".wm-pension__sejour")?.textContent.trim(),
    gain: l.querySelector(".wm-pension__gain")?.textContent.trim(),
  }))
);
dire("Anna : 12 → 15, 35 jours", dits[0].niveau === "niv. 12 → 15" && dits[0].sejour === "35 jours", JSON.stringify(dits[0]));
dire(
  "et le suivant dans 5 jours, pas dans 10",
  dits[0].gain === "3 niveaux — le suivant dans 5 jours",
  dits[0].gain,
);
dire(
  "sans surnom, l'espèce ne s'écrit pas deux fois",
  dits[1].nom === "Évoli" && dits[1].espece === null,
  `${dits[1].nom} / ${dits[1].espece}`,
);
dire(
  "en attente : « en attente », et PAS « 0 niveau »",
  dits[2].sejour === "en attente" && dits[2].gain === "pas encore pris" &&
    dits[2].niveau === "niv. 5",
  JSON.stringify(dits[2]),
);
dire(
  "au plafond : on ne promet plus de suivant",
  dits[3].gain === "10 niveaux — c'est le plafond",
  dits[3].gain,
);

// ── 4 · LE PIÈGE DE SPÉCIFICITÉ, SIXIÈME PASSAGE ───────────────────
//
//  `#modernbb .postbody .content p { margin: 0 0 16px }` prend TOUS les
//  paragraphes d'un message. Il y en a six par ligne ici : le nom,
//  l'espèce, le dresseur, le niveau, le séjour, le gain. À seize pixels
//  de marge basse chacun, une ligne ferait trois fois sa hauteur.
console.log("\n── LES MARGES SONT CELLES DU TABLEAU, PAS DU MESSAGE ──");
const marges = await p.evaluate(() => {
  const noms = [
    "wm-pension__nom",
    "wm-pension__espece",
    "wm-pension__dresseur",
    "wm-pension__niveau",
    "wm-pension__sejour",
    "wm-pension__gain",
    "wm-pension__compte",
    "wm-pension__pied",
  ];
  const out = {};
  for (const n of noms) {
    const e = document.querySelector("." + n);
    if (e === null) continue;
    const s = getComputedStyle(e);
    out[n] = [parseFloat(s.marginTop), parseFloat(s.marginBottom)];
  }
  return out;
});
dire(
  "aucun paragraphe ne garde les 16 px du message",
  Object.values(marges).every(([, bas]) => bas < 16),
  JSON.stringify(marges),
);
//  LE NOM N'A AUCUNE MARGE : c'est la première ligne de son bloc.
dire(
  "le nom ne décolle pas du haut de sa case",
  marges["wm-pension__nom"]?.[0] === 0,
  JSON.stringify(marges["wm-pension__nom"]),
);

// ── 5 · L'ÉTAT RESTE À DROITE ──────────────────────────────────────
console.log("\n── L'ÉTAT RESTE COLLÉ AU BORD DROIT ───────────────────");
const colonnes = await p.evaluate(() => {
  const lignes = [...document.querySelectorAll(".wm-pension__ligne")];
  const droites = lignes.map((l) => {
    const e = l.querySelector(".wm-pension__etat").getBoundingClientRect();
    return Math.round(l.getBoundingClientRect().right - e.right);
  });
  //  LE SURNOM TRÈS LONG NE POUSSE PAS L'ÉTAT DEHORS.
  const long = lignes[3];
  return {
    droites,
    debordement: long.scrollWidth > long.clientWidth + 1,
    nomCoupe: (() => {
      const n = long.querySelector(".wm-pension__nom");
      return n.scrollWidth > n.clientWidth + 1;
    })(),
  };
});
dire(
  "les quatre états sont sur la même verticale",
  new Set(colonnes.droites).size === 1,
  colonnes.droites.join(", "),
);
dire("un surnom très long ne fait rien déborder", !colonnes.debordement);
dire("et il n'est pas tronqué non plus", !colonnes.nomCoupe);

// ── 6 · UNE LISTE QU'ON N'A PAS SE DIT ─────────────────────────────
console.log("\n── UN TROU SE LIT COMME UNE PANNE, DONC ON PARLE ──────");
await p.evaluate(() => globalThis.wmPoserLaPension(null, { joursParNiveau: 10, plafond: 10 }));
const muet = await p.evaluate(() => ({
  mot: document.querySelector(".wm-pension__mot")?.textContent.trim() ?? "",
  lignes: document.querySelectorAll(".wm-pension__ligne").length,
}));
dire("la panne est dite", /n'a pas pu être lue/.test(muet.mot), muet.mot);
dire("et le tableau d'avant a disparu", muet.lignes === 0, `${muet.lignes}`);

await p.evaluate(() => globalThis.wmPoserLaPension([], { joursParNiveau: 10, plafond: 10 }));
dire(
  "personne en pension est une réponse, pas un vide",
  /Personne en pension/.test(
    await p.evaluate(() => document.querySelector(".wm-pension__mot")?.textContent ?? ""),
  ),
);

// ── 7 · SUR UN TÉLÉPHONE ───────────────────────────────────────────
console.log("\n── À 360 PX, LA LIGNE S'EMPILE ────────────────────────");
await p.close();
p = await monter(360);
await poser(p, LISTE);
const etroit = await p.evaluate(() => {
  const l = document.querySelector(".wm-pension__ligne");
  const corps = l.querySelector(".wm-pension__corps").getBoundingClientRect();
  const etat = l.querySelector(".wm-pension__etat").getBoundingClientRect();
  const trop = [];
  for (const n of document.querySelectorAll(".wm-pension, .wm-pension *")) {
    if (n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0) {
      trop.push(`${n.className || n.tagName} ${n.scrollWidth}>${n.clientWidth}`);
    }
  }
  return {
    //  EMPILÉ : l'état est SOUS le corps, pas à sa droite.
    empile: etat.top >= corps.bottom - 1,
    aGauche: Math.abs(etat.left - corps.left) <= 1,
    trop,
    page: document.documentElement.scrollWidth,
  };
});
dire("l'état passe sous le pokémon", etroit.empile);
dire("et s'aligne à gauche comme le reste", etroit.aGauche);
dire("rien ne déborde", etroit.trop.length === 0, etroit.trop.join(" · "));
dire("la page ne défile pas de côté", etroit.page <= 361, `${etroit.page} px`);

// ── photo ───────────────────────────────────────────────────────────
if (Deno.args.includes("--photo")) {
  await p.close();
  p = await monter(1100);
  await poser(p, LISTE);
  await p.waitForTimeout(200);
  await p.locator("[data-wm-pension]").screenshot({ path: R + "apercu-pension.png" });
  console.log("   photo : apercu-pension.png");
}

await p.close();
await nav.close();

console.log("");
if (soucis.length > 0) {
  console.log(`${soucis.length} défaut(s) :`);
  for (const s of soucis) console.log("  · " + s);
  Deno.exit(1);
}
console.log("Le tableau des pensionnaires dit ce qui est, et rien d'autre.");
