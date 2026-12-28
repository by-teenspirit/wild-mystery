// ════════════════════════════════════════════════════════════════════
//  outils/reste-du-monde.mjs — le sujet « Voyager hors de Rhode »
//
//  Monte la ligne à coller avec la feuille livrée, au bureau et au
//  téléphone, en clair et en sombre. Il couvre
//  css/72-le-reste-du-monde.css et outils/reste-du-monde.py.
//
//      deno run -A outils/reste-du-monde.mjs [--photos dossier]
//
//  Les images du réseau sont remplacées par un aplat : ce banc mesure
//  la mise en page, pas Unsplash. `WM_IMAGES` donne un dossier où
//  prendre de vraies images, pour regarder.
// ════════════════════════════════════════════════════════════════════
import { existsSync, readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");
const i = Deno.args.indexOf("--photos");
const dossier = i < 0 ? null : Deno.args[i + 1];
const images = Deno.env.get("WM_IMAGES") ?? "";
const corps = lire("templates/reste-du-monde.a-coller.min.html");
const donnees = JSON.parse(lire("data/reste-du-monde.json"));
const APLAT = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="300">` +
  `<rect width="760" height="300" fill="#8aa"/></svg>`;

let soucis = 0;
const ok = (nom, vrai, vu = "") => {
  console.log(`  ${vrai ? "ok " : "✗  "} ${nom}${vrai ? "" : ` — ${vu}`}`);
  if (!vrai) soucis++;
};

const page = (sombre, html) =>
  `<!doctype html><html lang="fr">` +
  `<head><meta charset="utf-8"><title>Essai</title>` +
  `<style>${lire("panneau-admin/jetons.css")}</style>` +
  `<style>${lire("css/wild-mystery.css")}</style>` +
  `<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:12px}` +
  `.essai{max-width:640px;margin:0 auto}</style></head><body id="modernbb"${
    sombre ? ' class="wm-sombre"' : ""
  }>` +
  `<div id="page-body"><div class="post"><div class="postbody"><div class="content">` +
  `<div class="essai">${html}</div></div></div></div></div></body></html>`;

const nav = await ouvrirChromium(chromium);
async function monter(large, sombre, html = corps) {
  const p = await nav.newPage({ viewport: { width: large, height: 1000 } });
  await p.route("**/*", (r) => {
    const u = r.request().url();
    if (u.startsWith("https://essai.test/")) {
      return r.fulfill({ contentType: "text/html; charset=utf-8", body: page(sombre, html) });
    }
    const nom = u.match(/photo-[\w-]+|official-artwork\/\d+/)?.[0]?.replace("/", "-");
    const f = `${images}/${nom}`;
    if (images !== "" && nom && existsSync(f)) return r.fulfill({ path: f, contentType: "image/png" });
    return r.fulfill({ contentType: "image/svg+xml", body: APLAT });
  });
  await p.goto("https://essai.test/");
  await p.evaluate(() => {
    for (const x of document.images) x.loading = "eager";
  });
  await p.waitForTimeout(300);
  return p;
}

const attendu = donnees.grandes.length + donnees.autres.length;
for (const [nom, large, sombre] of [["bureau", 760, false], ["sombre", 760, true], ["tel", 390, false]]) {
  console.log(`\n── ${nom} ──`);
  const p = await monter(large, sombre);
  const m = await p.evaluate(() => {
    const cartes = [...document.querySelectorAll(".wm-monde__region")];
    return {
      cartes: cartes.length,
      deborde: document.documentElement.scrollWidth - innerWidth,
      colonnes: new Set(cartes.slice(1, 5).map((c) => Math.round(c.getBoundingClientRect().left))).size,
      touche: cartes.filter((c) => {
        const t = document.createRange();
        t.selectNodeContents(c.querySelector(".wm-monde__texte"));
        const b = c.querySelector(".wm-monde__pokemon").getBoundingClientRect();
        return [...t.getClientRects()].some((l) => l.right > b.left + 6 && l.top < b.bottom - 6);
      }).length,
    };
  });
  ok(`les ${attendu} régions`, m.cartes === attendu, m.cartes);
  ok("rien ne déborde", m.deborde <= 0, m.deborde);
  ok(nom === "tel" ? "une colonne" : "deux colonnes", m.colonnes === (nom === "tel" ? 1 : 2), m.colonnes);
  ok("le Pokémon ne couvre pas le texte", m.touche === 0, m.touche);
  if (dossier !== null) await p.screenshot({ path: `${dossier}/monde-${nom}.png`, fullPage: true });
  await p.close();
}

console.log("\n── avec une image du jeu ──");
{
  const duo = corps.replace(
    /<div class="wm-monde__images">\s*(<img[^>]*>)/,
    '<div class="wm-monde__images wm-monde__images--duo">$1<img class="wm-monde__photo" src="https://jeu.test/a.png" alt="">',
  );
  const p = await monter(760, false, duo);
  const l = await p.evaluate(() =>
    [...document.querySelector(".wm-monde__images--duo").querySelectorAll(".wm-monde__photo")]
      .map((x) => Math.round(x.getBoundingClientRect().width))
  );
  ok("les deux images se partagent la largeur", l.length === 2 && Math.abs(l[0] - l[1]) <= 1, l);
  await p.close();
}
await nav.close();
console.log(soucis === 0 ? "\nTout tient." : `\n${soucis} souci(s).`);
Deno.exit(soucis === 0 ? 0 : 1);
