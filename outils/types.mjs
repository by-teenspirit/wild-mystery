// ════════════════════════════════════════════════════════════════════
//  outils/types.mjs
//
//  POURQUOI CE HARNAIS EXISTE. La table des types est 324 cases dans un
//  cadre qui défile : rien de ce qui peut mal tourner ne se voit dans
//  un test de domaine. Les trois défauts qu'on interdit ici sont des
//  défauts de GÉOMÉTRIE, et le premier est celui que Callista signale
//  depuis octobre :
//
//    · LA PAGE DÉBORDE. La grille est plus large que l'écran — c'est
//      voulu — mais c'est le CADRE qui doit défiler, pas le document.
//      Mesuré à 320 px, 480 px et 1280 px.
//    · LE FLANC SE DÉCOLLE. On fait défiler jusqu'au bout et le nom de
//      la ligne doit toujours être là : sans lui on lit « 2 » sans
//      savoir de quel type il parle.
//    · UNE CASE PERD SA PHRASE. Le balisage est en flexbox, donc un
//      lecteur d'écran ne voit ni ligne ni colonne : la phrase de
//      chaque case est tout ce qu'il a. Les 324 sont comptées.
//
//  Il monte le vrai paquet servi aux annexes — `js/annexes.js`, celui
//  que `annexe-combat-et-progression` charge — et pas une copie, ni le
//  paquet du forum : la table des types ne vit que dans les annexes.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
const donnees = readFileSync(R + "data/types.json", "utf8");

const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style></head>
<body id="modernbb">
<div id="page-body"><div class="post"><div class="postbody"><div class="content">
<div class="wm-annexe__carte">
  <h2 class="wm-annexe__carte-titre">La table des types</h2>
  <div data-wm-table-des-types><p>Le repli écrit dans la page.</p></div>
</div>
</div></div></div></div>
</body></html>`;

//  ── POURQUOI UN HÔTE FACTICE PLUTÔT QU'UNE PAGE POSÉE ──────────────
//
//  `racineDesDonnees(adresseDuScript(document))` situe `data/` À PARTIR
//  DU `src` DU SCRIPT. Un script inséré par son contenu n'a pas de
//  `src` : la racine vaut alors `null`, le module refuse de chercher,
//  et le harnais mesurait une grille qui ne s'était jamais posée — en
//  croyant mesurer un défaut de CSS. C'est ce qui s'est passé au
//  premier essai, le 24 décembre.
//
//  Donc : un hôte, les fichiers servis depuis le dépôt, et le script
//  chargé PAR SON ADRESSE. Le chemin de lecture est alors celui du vrai
//  forum, `…/js/annexes.js` → `…/data/types.json`.
const HOTE = "http://wild-mystery.test";

const nav = await ouvrirChromium(chromium);
const soucis = [];

for (const largeur of [320, 480, 1280]) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => soucis.push(`${largeur} px — erreur JS : ${e.message}`));

  await p.route("**/*", (r) => {
    const u = r.request().url();
    if (u.endsWith("/data/types.json")) {
      return r.fulfill({ contentType: "application/json", body: donnees });
    }
    if (u.endsWith("/js/annexes.js")) {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/annexes.js", "utf8"),
      });
    }
    //  Les scripts du forum partent sur toutes les pages ; servis vides,
    //  sinon le navigateur reçoit du HTML et tente de l'exécuter.
    if (/(monomer|switcheroo)\.js/.test(u)) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u === HOTE + "/" || u === HOTE) {
      return r.fulfill({ contentType: "text/html", body: page });
    }
    return r.fulfill({ status: 404, body: "" });
  });

  await p.goto(HOTE + "/");
  await p.addScriptTag({ url: HOTE + "/js/annexes.js" });
  const posee = await p.waitForSelector(".wm-types__grille", { timeout: 5000 })
    .then(() => true).catch(() => false);
  if (!posee) {
    //  Rien à mesurer : un flanc absent ferait tomber le harnais sur
    //  une erreur de lecture au lieu de dire ce qui manque.
    soucis.push(`${largeur} px — LA GRILLE NE S'EST JAMAIS POSÉE`);
    await p.close();
    continue;
  }

  //  ── 1. LA PAGE NE DÉBORDE PAS ──────────────────────────────────
  const deborde = await p.evaluate(() =>
    document.documentElement.scrollWidth > document.documentElement.clientWidth
  );
  if (deborde) {
    const de = await p.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    soucis.push(
      `${largeur} px — LA PAGE DÉBORDE de ${de} px : c'est le cadre qui doit défiler`,
    );
  }

  //  ── LES COULEURS, ET PAS DE « ? » (26 décembre) ────────────────
  const peint = await p.evaluate(() => {
    const fond = (s) => getComputedStyle(document.querySelector(s)).backgroundColor;
    return {
      fonds: new Set(["fort", "faible", "nul"].map((t) => fond(`.wm-types__case--${t}`))).size,
      types: new Set(
        [...document.querySelectorAll(".wm-types__flanc")]
          .map((e) => getComputedStyle(e).backgroundColor),
      ).size,
      aide: [...document.querySelectorAll(".wm-types *")]
        .some((e) => getComputedStyle(e).cursor === "help"),
      legende: document.querySelectorAll(".wm-types__legende .wm-types__puce").length,
    };
  });
  if (peint.fonds !== 3 || peint.types !== 18 || peint.aide || peint.legende !== 4) {
    soucis.push(`${largeur} px — couleurs, légende ou curseur : ${JSON.stringify(peint)}`);
  }

  //  ── L'OUTIL DES DOUBLES TYPES (26 décembre) ───────────────────
  const contre = () =>
    p.evaluate(() =>
      [...document.querySelectorAll(".wm-types__contre-ligne")].map((l) =>
        l.querySelector("b").textContent + " " +
        [...l.querySelectorAll(".wm-types__contre-type")].map((t) => t.textContent).join(", ")
      )
    );
  const rocheEtSol = await contre();
  if (rocheEtSol[0] !== "×4 Eau, Plante" || !rocheEtSol.includes("×0 Électrik")) {
    soucis.push(`${largeur} px — Roche et Sol : ${JSON.stringify(rocheEtSol)}`);
  }
  const [un, deux] = await p.$$(".wm-types__select");
  await un.selectOption("acier");
  await deux.selectOption("plante");
  const acierPlante = await contre();
  if (acierPlante[0] !== "×4 Feu" || !acierPlante.includes("×¼ Plante")) {
    soucis.push(`${largeur} px — Acier et Plante : ${JSON.stringify(acierPlante)}`);
  }
  await deux.selectOption("");
  if ((await contre()).some((l) => /×[4¼]/.test(l))) {
    soucis.push(`${largeur} px — un seul type ne peut donner ni ×4 ni ×¼`);
  }

  //  ── 2. LE CADRE, LUI, DÉFILE ───────────────────────────────────
  const cadre = await p.evaluate(() => {
    const c = document.querySelector(".wm-types");
    return c === null ? null : { large: c.scrollWidth, vu: c.clientWidth };
  });
  if (cadre === null) soucis.push(`${largeur} px — pas de cadre`);
  else if (largeur < 700 && cadre.large <= cadre.vu) {
    soucis.push(`${largeur} px — le cadre ne défile pas (${cadre.large} ≤ ${cadre.vu})`);
  }

  //  ── 3. LE FLANC RESTE EN VUE AU BOUT DU DÉFILEMENT ─────────────
  await p.evaluate(() => {
    const c = document.querySelector(".wm-types");
    if (c !== null) c.scrollLeft = c.scrollWidth;
  });
  const flanc = await p.evaluate(() => {
    const c = document.querySelector(".wm-types").getBoundingClientRect();
    const f = document.querySelector(".wm-types__flanc").getBoundingClientRect();
    //  Collé veut dire : son bord gauche est au bord gauche du cadre,
    //  à quelques pixels de remplissage près.
    return { ecart: Math.round(f.left - c.left), visible: f.width > 20 };
  });
  if (!flanc.visible || flanc.ecart > 16) {
    soucis.push(
      `${largeur} px — LE FLANC S'EST DÉCOLLÉ (écart ${flanc.ecart} px) : ` +
        `on lit un chiffre sans savoir de quel type il parle`,
    );
  }

  //  ── 4. LES 324 CASES ET LEURS PHRASES ──────────────────────────
  const compte = await p.evaluate(() => {
    const cases = Array.from(document.querySelectorAll(".wm-types__case"));
    const sansPhrase = cases.filter((c) =>
      !(c.getAttribute("aria-label") ?? "").includes(" : ")
    );
    return {
      cases: cases.length,
      sansPhrase: sansPhrase.length,
      rangees: document.querySelectorAll('.wm-types__rangee[role="row"]').length,
      exemple: cases[0]?.getAttribute("aria-label") ?? "",
      table: document.querySelector('.wm-types__grille[role="table"]') !== null,
    };
  });
  if (compte.cases !== 324) soucis.push(`${largeur} px — ${compte.cases} cases au lieu de 324`);
  if (compte.sansPhrase > 0) {
    soucis.push(
      `${largeur} px — ${compte.sansPhrase} cases sans phrase pour le lecteur d'écran`,
    );
  }
  //  19 : les dix-huit lignes d'attaque plus l'en-tête.
  if (compte.rangees !== 19) {
    soucis.push(`${largeur} px — ${compte.rangees} rangées au lieu de 19`);
  }
  if (!compte.table) soucis.push(`${largeur} px — la grille ne se dit pas « table » en ARIA`);

  console.log(
    `  ${String(largeur).padStart(4)} px · cadre ${cadre?.large}/${cadre?.vu}` +
      ` · flanc +${flanc.ecart} · ${compte.cases} cases · « ${compte.exemple} »`,
  );
  await p.close();
}

await nav.close();

if (soucis.length > 0) {
  console.error("\nLA TABLE DES TYPES :");
  for (const s of soucis) console.error("  · " + s);
  Deno.exit(1);
}
console.log("\nLa table des types : rien à signaler.");

//  L'ANNEXE 16 SE VÉRIFIE À LA SUITE : même paquet, même navigateur, et
//  `deno task types` est déjà lancée par le CI (31 décembre 2026).
await import("./protection.mjs");
