// ════════════════════════════════════════════════════════════════════
//  outils/balises.mjs — le sujet des balises, dans un navigateur
//
//      deno task balises
//      deno run -A outils/balises.mjs --photo
//
//  COUVRE : css/13-composants.css §§ 24 et 25
//           templates/codes-balises.a-coller.min.html   (t1030)
//
//  ── CE QUE SEUL UN NAVIGATEUR PEUT DIRE ─────────────────────────────
//
//  Le dossier à onglets tient sur un montage CSS pur : des boutons
//  radio sortis du flux, des étiquettes qui les cochent, et le
//  combinateur `~` qui n'atteint que les frères SUIVANTS. Rien de tout
//  cela ne se vérifie sans cascade :
//
//    · un panneau visé par `--3` quand il porte `--2` reste invisible
//      pour toujours, et le sujet a l'air de n'avoir que deux onglets ;
//    · un bouton placé après son panneau ne l'atteint jamais ;
//    · `display: none` sur les radios les sortirait de la tabulation,
//      et le clavier — la raison de ce montage — cesserait de marcher.
//
//  ON CLIQUE DONC SUR CHAQUE ONGLET, l'un après l'autre, et on regarde
//  ce qui se montre et ce qui se cache.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

const CORPS = lire("templates/codes-balises.a-coller.min.html");
const DONNEES = JSON.parse(lire("data/balises.json"));

const PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Balises</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<div class="postbody"><div class="content">${CORPS}</div></div>
</div></div></body></html>`;

let passes = 0;
const soucis = [];
const dire = (quoi, ok, detail) => {
  if (ok) {
    passes += 1;
    console.log(`  ok   ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
  } else {
    soucis.push(quoi);
    console.log(`   x   ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
  }
};

const nav = await ouvrirChromium(chromium);
async function monter(large) {
  const p = await nav.newPage({ viewport: { width: large, height: 1200 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) =>
    r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE }));
  await p.goto("https://exemple.test/t1030-codes-balises");
  await p.waitForTimeout(120);
  return p;
}

console.log("\n── le dossier à onglets ──");
{
  const p = await monter(860);
  const combien = DONNEES.onglets.length;

  const depart = await p.evaluate(() => ({
    onglets: [...document.querySelectorAll(".wm-dossier__onglets label")]
      .map((l) => (l.textContent ?? "").trim()),
    //  UN SEUL PANNEAU VISIBLE AU CHARGEMENT, et c'est le premier.
    visibles: [...document.querySelectorAll(".wm-dossier__panneau")]
      .map((x, i) => [i + 1, getComputedStyle(x).display !== "none"])
      .filter(([, v]) => v).map(([i]) => i),
    //  LES RADIOS SONT DANS LA PAGE ET FOCALISABLES : c'est la raison
    //  d'être du montage. `display: none` les en sortirait.
    focalisables: [...document.querySelectorAll(".wm-dossier__radio")]
      .every((r) => getComputedStyle(r).display !== "none" &&
        getComputedStyle(r).visibility !== "hidden"),
    //  CHAQUE ÉTIQUETTE DÉSIGNE UN BOUTON QUI EXISTE. Un `for` qui ne
    //  tombe sur rien donne un onglet qui ne fait rien au clic, et
    //  rien ne le signale.
    pointent: [...document.querySelectorAll(".wm-dossier__onglets label")]
      .every((l) => document.getElementById(l.getAttribute("for")) !== null),
  }));

  dire(`les ${combien} onglets sont là`, depart.onglets.length === combien,
    depart.onglets.join(" · "));
  dire("un seul panneau est ouvert au chargement, le premier",
    depart.visibles.length === 1 && depart.visibles[0] === 1,
    JSON.stringify(depart.visibles));
  dire("les boutons restent focalisables au clavier", depart.focalisables === true);
  dire("chaque étiquette désigne un bouton qui existe", depart.pointent === true);

  //  ── ON CLIQUE SUR CHACUN ────────────────────────────────────────
  for (let i = 1; i <= combien; i += 1) {
    await p.click(`.wm-dossier__onglets label:nth-child(${i})`);
    await p.waitForTimeout(80);
    const vu = await p.evaluate(() =>
      [...document.querySelectorAll(".wm-dossier__panneau")]
        .map((x, n) => [n + 1, getComputedStyle(x).display !== "none"])
        .filter(([, v]) => v).map(([n]) => n)
    );
    dire(`cliquer l'onglet ${i} ouvre le panneau ${i}, et lui seul`,
      vu.length === 1 && vu[0] === i, JSON.stringify(vu));
  }
  await p.close();
}

console.log("\n── les seize actions ──");
{
  const p = await monter(860);
  const attendues = DONNEES.onglets.find((o) => o.clef === "actions").entrees;
  const vu = await p.evaluate(() => {
    const codes = [...document.querySelectorAll(".wm-balises__code code")]
      .map((c) => (c.textContent ?? "").trim());
    return {
      codes,
      //  LES CODES NE SE COUPENT PAS. On vient ici pour les recopier,
      //  et une balise coupée en deux se recopie fausse.
      surUneLigne: [...document.querySelectorAll(".wm-balises__code code")]
        .every((c) => c.getClientRects().length <= 1),
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
  const actions = vu.codes.filter((c) => c.startsWith("[[WM-ACTION:"));
  //  SEIZE DEPUIS LE 27 DÉCEMBRE : `evoluer` et `purifier` ne sont plus
  //  annoncés, la relève n'en fait rien (voir data/balises.json).
  dire("les seize actions sont écrites", actions.length === 16, `${actions.length}`);
  dire("et mot pour mot comme dans data/balises.json",
    attendues.every((a) => vu.codes.includes(a.code)),
    attendues.filter((a) => !vu.codes.includes(a.code)).map((a) => a.code).join(" · "));
  dire("aucun code n'est coupé sur deux lignes", vu.surUneLigne === true);
  dire("rien ne déborde à 860", !vu.deborde);
  await p.close();
}

console.log("\n── à 390 de large ──");
{
  const p = await monter(390);
  const vu = await p.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth + 1,
    //  LA DÉFINITION PASSE SOUS LE TERME : en deux colonnes, un code
    //  de quarante caractères pousse la seconde hors de l'écran, et
    //  c'est la PAGE qui défile de côté.
    uneColonne: (() => {
      const dt = document.querySelector(".wm-balises__code");
      const dd = document.querySelector(".wm-balises__quoi");
      if (dt === null || dd === null) return null;
      return dd.getBoundingClientRect().top >= dt.getBoundingClientRect().bottom - 1;
    })(),
  }));
  dire("rien ne déborde", !vu.deborde);
  dire("la liste passe en une colonne", vu.uneColonne === true);
  await p.close();
}

if (Deno.args.includes("--photo")) {
  const p = await monter(860);
  await p.screenshot({ path: R + "apercu-balises.png", fullPage: true });
  await p.click(".wm-dossier__onglets label:nth-child(2)");
  await p.waitForTimeout(100);
  await p.screenshot({ path: R + "apercu-balises-forme.png", fullPage: true });
  await p.close();
  console.log("\n   deux photos : apercu-balises.png et -forme.png");
}

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
if (soucis.length > 0) Deno.exit(1);
