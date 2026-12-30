// ════════════════════════════════════════════════════════════════════
//  outils/balises.mjs — le sujet des balises, dans un navigateur
//
//      deno task balises
//      deno run -A outils/balises.mjs --photo
//
//  COUVRE : css/13-composants.css §§ 24 et 25, css/74-les-fiches-de-rp.css
//           css/78-les-signatures.css
//           src/adaptateurs/navigateur/module-copier-le-code.ts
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
  //  LES IMAGES D'EXEMPLE DES FICHES sont les lieux du dépôt : servies
  //  d'ici, pour que la photo montre une vraie fiche.
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    const i = u.pathname.indexOf("/assets/");
    return i >= 0
      ? r.fulfill({ contentType: "image/jpeg", body: readFileSync(R + u.pathname.slice(i + 1)) })
      : r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
  });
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

console.log("\n── les fiches de RP ──");
{
  const p = await monter(860);
  await p.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  const poses = await p.evaluate(() => globalThis.wmPoserLesCopies());
  const vu = await p.evaluate(() => ({
    fiches: [...document.querySelectorAll(".wm-codes-fiche")].map((f) => ({
      nom: f.querySelector(".wm-codes-fiche__nom")?.textContent ?? "",
      haut: Math.round(f.querySelector(".wm-rpf")?.getBoundingClientRect().height ?? 0),
      ferme: f.querySelector("details")?.open === false,
    })),
    //  LE CODE SE DÉPLIE SANS SCRIPT : un `<details>`, rien d'autre.
    deplies: document.querySelectorAll(".wm-codes-fiche details.wm-codes-code").length,
    deborde: document.documentElement.scrollWidth > innerWidth + 1,
  }));
  dire("les huit fiches sont là, chacune rendue", vu.fiches.length === 8 && vu.fiches.every((f) => f.haut > 120),
    vu.fiches.map((f) => `${f.nom} ${f.haut}`).join(" · "));
  dire("leur code est replié, et se déplie sans script", vu.deplies === 8 && vu.fiches.every((f) => f.ferme));
  dire("un bouton « Copier le code » par fiche et par signature", poses === 28, String(poses));
  await p.click(".wm-codes-fiche:nth-child(2) .wm-codes-copier");
  await p.waitForTimeout(150);
  const copie = await p.evaluate(async () => ({
    presse: await navigator.clipboard.readText(),
    attendu: document.querySelector(".wm-codes-fiche:nth-child(2) details code").textContent,
    bouton: document.querySelector(".wm-codes-fiche:nth-child(2) .wm-codes-copier").textContent,
  }));
  dire("le bouton copie le code de SA fiche, tel quel", copie.presse === copie.attendu &&
    copie.presse.startsWith('<div class="wm-rpf wm-rpf--face') && copie.bouton === "Copié !", copie.bouton);
  dire("rien ne déborde à 860", !vu.deborde);
  await p.close();
}

console.log("\n── les signatures ──");
{
  const p = await monter(860);
  await p.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await p.click('.wm-dossier__onglets label[for="wm-balises-signatures"]');
  await p.evaluate(() => globalThis.wmPoserLesCopies());
  await p.waitForTimeout(150);
  const vu = await p.evaluate(() => ({
    cartes: [...document.querySelectorAll(".wm-codes-sig")].map((c) => {
      const sig = c.querySelector(".wm-sig");
      const r = sig.getBoundingClientRect();
      return {
        nom: c.querySelector(".wm-codes-fiche__nom").textContent,
        haut: Math.round(r.height),
        large: Math.round(r.width),
        deborde: sig.scrollWidth > sig.clientWidth + 1,
        code: c.querySelector("details code").textContent,
        images: sig.querySelectorAll("img").length,
        vides: [...sig.querySelectorAll("img")].filter((i) => i.getBoundingClientRect().height < 20).length,
      };
    }),
    //  LES MARGES DE 16 PX DES `<p>` D'UN MESSAGE ne doivent pas passer.
    marge: getComputedStyle(document.querySelector(".wm-sig__cite")).marginBottom,
    citation: getComputedStyle(document.querySelector(".wm-sig__cite")).fontFamily,
  }));
  dire("les vingt signatures sont là, chacune rendue", vu.cartes.length === 20 && vu.cartes.every((c) => c.haut > 12),
    vu.cartes.map((c) => `${c.nom} ${c.haut}`).join(" · "));
  dire("aucune ne dépasse 620 de large ni ne déborde", vu.cartes.every((c) => c.large <= 620 && !c.deborde),
    vu.cartes.filter((c) => c.large > 620 || c.deborde).map((c) => c.nom).join(" · "));
  dire("aucune image n'est écrasée", vu.cartes.every((c) => c.vides === 0),
    vu.cartes.filter((c) => c.vides).map((c) => c.nom).join(" · "));
  dire("les <p> du message ne leur ajoutent pas 16 px", vu.marge === "0px", vu.marge);
  dire("la citation est en Fraunces", vu.citation.startsWith("Fraunces"), vu.citation);
  dire("chaque code est tiré du rendu, images remplacées par TON-GIF",
    vu.cartes.every((c) => c.code.startsWith('<div class="wm-sig wm-sig--') &&
      (c.code.match(/src="TON-GIF"/g) ?? []).length === c.images && !c.code.includes("github.io")));
  const plus = vu.cartes.map((c) => c.code.length).sort((a, b) => b - a)[0];
  dire("le plus long code tient en moins de 800 caractères", plus < 800, String(plus));
  await p.click(".wm-codes-sig:nth-child(4) .wm-codes-copier");
  await p.waitForTimeout(150);
  const copie = await p.evaluate(async () => ({
    presse: await navigator.clipboard.readText(),
    attendu: document.querySelector(".wm-codes-sig:nth-child(4) details code").textContent,
  }));
  dire("le bouton copie le code de SA signature", copie.presse === copie.attendu && copie.presse.includes("wm-sig--polaroid"));
  //  EN SOMBRE, LA SIGNATURE SUIT LE THÈME.
  const couleurs = await p.evaluate(() => {
    const lire = () => getComputedStyle(document.querySelector(".wm-sig--citation .wm-sig__cite")).color;
    const clair = lire();
    document.body.classList.add("wm-sombre");
    const sombre = lire();
    document.body.classList.remove("wm-sombre");
    return [clair, sombre];
  });
  dire("en sombre, le texte passe au clair", couleurs[0] !== couleurs[1], couleurs.join(" → "));
  await p.close();
}

console.log("\n── nos balises et les classiques ──");
{
  const p = await monter(860);
  const attendues = DONNEES.onglets.filter((o) => o.entrees).flatMap((o) => o.entrees);
  const vu = await p.evaluate(() => ({
    codes: [...document.querySelectorAll(".wm-codes-ligne__code")].map((c) => c.textContent ?? ""),
    rendus: [...document.querySelectorAll(".wm-codes-ligne__rendu")].map((r) => Math.round(r.getBoundingClientRect().height)),
    marron: (() => {
      const e = document.querySelector(".wm-mot-marron");
      const s = e && getComputedStyle(e);
      return s ? [s.textTransform, s.color, s.fontSize].join(" ") : null;
    })(),
  }));
  dire("chaque balise est écrite mot pour mot", attendues.every((a) => vu.codes.includes(a.code)),
    attendues.filter((a) => !vu.codes.includes(a.code)).map((a) => a.code).join(" · "));
  dire("le petit mot est marron, en majuscules, pas trop gros", vu.marron === "uppercase rgb(139, 71, 37) 11.5px", vu.marron);
  await p.close();
}

console.log("\n── à 390 de large ──");
{
  const p = await monter(390);
  const vu = await p.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth + 1,
    fiches: [...document.querySelectorAll(".wm-rpf")].filter((f) => f.scrollWidth > f.clientWidth + 1).length,
  }));
  await p.click('.wm-dossier__onglets label[for="wm-balises-signatures"]');
  await p.waitForTimeout(80);
  const sigs = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-codes-sig")].filter((c) => {
      const s = c.querySelector(".wm-sig");
      return s.scrollWidth > s.clientWidth + 1 || s.getBoundingClientRect().right > innerWidth + 1;
    }).map((c) => c.querySelector(".wm-codes-fiche__nom").textContent)
  );
  dire("au téléphone, aucune signature ne déborde", sigs.length === 0, sigs.join(" · "));
  dire("rien ne déborde, ni la page ni une fiche", !vu.deborde && vu.fiches === 0, JSON.stringify(vu));
  await p.close();
}

if (Deno.args.includes("--photo")) {
  for (const [large, nom] of [[860, "bureau"], [390, "tel"]]) {
    const p = await monter(large);
    await p.waitForTimeout(400);
    for (let i = 1; i <= DONNEES.onglets.length; i += 1) {
      await p.click(`.wm-dossier__onglets label:nth-child(${i})`);
      await p.waitForTimeout(100);
      await p.screenshot({ path: `${R}apercu-balises-${nom}-${i}.png`, fullPage: true });
    }
    await p.close();
  }
  console.log("\n   photos : apercu-balises-{bureau,tel}-{1,2,3,4}.png");
}

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
if (soucis.length > 0) Deno.exit(1);
