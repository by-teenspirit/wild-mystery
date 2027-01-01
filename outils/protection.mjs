#!/usr/bin/env -S deno run -A
// ════════════════════════════════════════════════════════════════════
//  outils/protection.mjs — l'annexe 16 dans un vrai navigateur
//
//  COUVRE : src/adaptateurs/navigateur/module-protection.ts
//           src/adaptateurs/navigateur/module-places-des-annexes.ts
//           outils/annexe-metiers.py
//           css/81-les-metiers-de-rhode.css
//
//      deno task types          (à la suite de la table des types)
//      deno run -A outils/protection.mjs
//      deno run -A outils/protection.mjs --photo   rend protection-*.png
//
//  Il monte la VRAIE page et le vrai paquet des annexes, avec `les_roles()`
//  dans la forme relevée contre PostgreSQL.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f);
const HOTE = "http://wild-mystery.test";
const CORPS = lire("pages/annexe-les-metiers-de-rhode.html").toString();
const donnees = JSON.parse(lire("data/metiers.json"));

const TYPES = { js: "text/javascript", json: "application/json", css: "text/css" };
const place = (cle, plusieurs, tenus) => ({
  cle,
  famille: "protection",
  groupe: "Ville · Service",
  titre: cle,
  sousTitre: "",
  pnj: false,
  plusieurs,
  tenus,
});
const cles = [...CORPS.matchAll(/data-wm-role="([^"]+)"/g)].map((m) => m[1]);
const libre = cles.find((c) => c.startsWith("protection:pyrite:police:"));
const nombreux = [
  ...CORPS.matchAll(
    /data-wm-role="(protection:samaragd:rangers:[^"]+)"[\s\S]*?pastille--(\w+)/g,
  ),
]
  .find((m) => m[2] === "ouvert")[1];
const ROLES = [
  place("champion:roche", false, [{ id: 3, etat: "joue", qui: "Tobias", compte: 14 }]),
  place(libre, false, [{ id: 1, etat: "reserve", qui: "Winnifred", compte: null }]),
  place(nombreux, true, [{ id: 2, etat: "joue", qui: "Phineas Holloway", compte: 10 }]),
];

const page = (sombre, corps = CORPS) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>html,body{margin:0}</style><style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style></head>
<body id="modernbb" class="${sombre ? "wm-sombre" : ""}">${
    corps.replace(/<link[^>]*>/g, "").replace(/<script[\s\S]*?<\/script>/g, "")
  }</body></html>`;

const nav = await ouvrirChromium(chromium);
const soucis = [];
let passes = 0;
function ok(quoi, vrai, detail) {
  if (vrai) passes += 1;
  else soucis.push(quoi);
  console.log(
    `  ${vrai ? "ok  " : "NON "} ${quoi}${vrai ? "" : " — " + JSON.stringify(detail)}`,
  );
}

async function ouvrir({ largeur = 1280, sombre = false, roles = ROLES, corps } = {}) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 1000 } });
  p.on("pageerror", (e) => soucis.push(`erreur JS : ${e.message}`));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (/\/rpc\/les_roles$/.test(u.pathname)) {
      return roles === null
        ? r.fulfill({ status: 500, body: "" })
        : r.fulfill({ contentType: "application/json", body: JSON.stringify(roles) });
    }
    if (u.href === HOTE + "/") {
      return r.fulfill({ contentType: "text/html", body: page(sombre, corps) });
    }
    const f = u.pathname.replace(/^\/(wild-mystery\/)?/, "");
    try {
      return r.fulfill({
        contentType: TYPES[f.split(".").pop()] ?? "image/jpeg",
        body: lire(f),
      });
    } catch {
      return r.fulfill({ status: 404, body: "" });
    }
  });
  //  LE THÈME SE LIT DANS LE NAVIGATEUR : la classe posée sur la page serait
  //  retirée par le script, et le sombre ne serait jamais regardé.
  await p.addInitScript(
    (t) => localStorage.setItem("wm.theme", t),
    sombre ? "sombre" : "clair",
  );
  await p.goto(HOTE + "/");
  await p.addScriptTag({ url: HOTE + "/js/annexes.js" });
  if (corps === undefined) await p.waitForSelector("#wm-onglet-pyrite", { timeout: 5000 });
  await p.waitForTimeout(600);
  return p;
}

const mot = (p, s) =>
  p.locator(s).first().innerText().then((t) => t.trim().replace(/\s+/g, " "));

const p = await ouvrir();
const onglets = await p.locator(".wm-prot [role=tab]").allInnerTexts();
ok(
  "UN ONGLET DE RÉCAP, PUIS UN PAR VILLE",
  onglets.map((t) => t.trim()).join() ===
    ["Le récap", ...donnees.villes.map((v) => v.nom)].join(),
  onglets,
);
ok(
  "le récap montre toutes les villes et l'invitation à proposer son système",
  await p.locator(".wm-prot__ligne:visible").count() === donnees.villes.length &&
    await p.locator(".wm-prot__idee").isVisible(),
);
const compteur = await mot(p, '[data-wm-prot-compte="pyrite:police"]');
ok("le récap suit les places prises", compteur === "Complet", compteur);
await p.locator('.wm-prot__ville[href="#pyrite"]').click();
ok(
  "CLIQUER UNE VILLE DU RÉCAP OUVRE SON ONGLET",
  await p.locator('[data-wm-sous-onglet="pyrite"]').isVisible() &&
    !(await p.locator(".wm-prot__recap").isVisible()),
);
const shérif = await mot(p, `[data-wm-role="${libre}"] .wm-prot__etat`);
ok(
  "une place réservée dit pour qui",
  /Réservé/.test(shérif) && /Winnifred/.test(shérif),
  shérif,
);
await p.locator('.wm-prot__service:visible:has([data-wm-role="champion:roche"]) summary')
  .click();
const champion = await mot(p, '[data-wm-role="champion:roche"] .wm-prot__etat');
ok("LE CHAMPION D'UNE ARÈNE suit sa place du bottin", /par Tobias/.test(champion), champion);
await p.locator("#wm-onglet-samaragd").click();
await p.locator(`.wm-prot__service:visible:has([data-wm-role="${nombreux}"]) summary`).click();
const ranger = await mot(p, `[data-wm-role="${nombreux}"] .wm-prot__etat`);
ok("un poste ouvert nomme qui le joue", /Phineas Holloway/.test(ranger), ranger);
await p.close();

const sans = await ouvrir({ roles: null });
await sans.locator("#wm-onglet-pyrite").click();
const seul = await mot(sans, `[data-wm-role="${libre}"] .wm-prot__etat`);
ok("SANS LA BASE, la page garde ce qu'elle dit", seul === "Libre", seul);
await sans.close();

//  ── LES ANNEXES 04, 06, 07 ET 13 (1er janvier 2027) ───────────────────
//  La 07 se monte d'un extrait relevé en ligne : son texte vit sur le
//  forum, la page du dépôt n'est pas à jour.
{
  const poste = (role, qui) =>
    `<li class="wm-orga__poste${qui ? "" : " wm-orga__poste--libre"}">
    <span class="wm-orga__role">${role}</span><span class="wm-orga__qui">${
      qui || "Poste libre"
    }</span>
    ${qui ? "" : '<span class="wm-orga__libre">Libre</span>'}</li>`;
  const rang = (nom, compte, postes) =>
    `<div class="wm-orga__rang"><h3 class="wm-orga__nom">${nom}</h3>
    <span class="wm-orga__compte">${compte}</span><ul>${postes.join("")}</ul></div>`;
  const region = lire("pages/annexe-la-region-et-ses-zones.html").toString();
  const persos = lire("pages/annexe-celebrites-de-rhode.html").toString();
  const extraits = [...region.matchAll(/<ul class="wm-ecuries">[\s\S]*?\n {16}<\/ul>/g)].map((
    m,
  ) => m[0]);
  const fiche = persos.match(
    /<li class="wm-perso" data-wm-statut-fiche="jouable">[\s\S]*?\n {14}<\/li>/,
  )[0];
  const pnj =
    persos.match(/<li class="wm-perso" data-wm-statut-fiche="pnj">[\s\S]*?\n {14}<\/li>/)[0];
  const defis = [
    ...lire("pages/annexe-arenes-colosseums-ligues.html").toString()
      .matchAll(/<p class="wm-defi__liens">[\s\S]*?<\/p>/g),
  ].slice(0, 4).map((m) => m[0]);
  const champions = persos.match(/<ul class="wm-postes">[\s\S]*?<\/ul>/)[0];
  const qui = (id, nom, etat = "joue") => ({
    id,
    etat,
    qui: nom,
    compte: etat === "joue" ? id : null,
  });
  const du = (cle, famille, groupe, titre, tenus, plusieurs = false) => ({
    ...place(cle, plusieurs, tenus),
    famille,
    groupe,
    titre,
  });
  const q = await ouvrir({
    corps: `<div class="wm-annexe">${
      extraits.join("")
    }<ul data-wm-filtres>${fiche}${pnj}</ul>${champions}${defis.join("")}${
      rang("Admins", "1 libre / 2", [poste("Premier", "Ozias"), poste("Second", "")])
    }${rang("Sbires", "2 libres / 2", [poste("Sbire", ""), poste("Sbire", "")])}</div>`,
    roles: [
      ...["premier-pilote", "second-pilote", "coach", "mental", "ingenieur"].map((c, i) =>
        du(
          `protection:pyrite:ecurie:${c}`,
          "protection",
          "Pyrite · Écurie Entei",
          c,
          i === 1 ? [qui(7, "Winnifred")] : i === 3 ? [qui(8, "Zed", "reserve")] : [],
        )
      ),
      du("jouable:helgonza", "jouable", "", "Helgonza", [qui(9, "Erin")]),
      du("champion:feu", "champion", "Palier 1", "Arène Feu", [qui(4, "Jake Dalziel")]),
      du("champion:eau", "champion", "Palier 1", "Arène Eau", []),
      du("champion:roche", "champion", "Palier 2", "Arène Roche", [qui(1, "Zed", "reserve")]),
      du("ombre:admin-premier", "ombre", "Admins", "Admin Premier", []),
      du("ombre:admin-second", "ombre", "Admins", "Admin Second", [qui(5, "Xaden")]),
      du("ombre:sbires", "ombre", "Sbires", "Sbires", [qui(6, "Spark")], true),
    ],
  });
  const entei = await q.evaluate(() => {
    const c = [...document.querySelectorAll(".wm-ecurie")]
      .find((e) => e.querySelector(".wm-ecurie__nom").textContent.trim() === "Écurie Entei");
    return [...c.querySelectorAll(".wm-ecurie__libre, .wm-ecurie__pilote")]
      .map((e) => e.textContent + (e.getAttribute("href") ?? ""));
  });
  ok(
    "ANNEXE 04 : les places d'une écurie suivent le bottin",
    entei.join() ===
      "place libre,Winnifred/u7,place libre,réservé pour Zed,place libre",
    entei,
  );
  const perso = await q.locator(".wm-perso").first().evaluate((e) =>
    e.dataset.wmStatutFiche + e.querySelector(".wm-perso__statut").textContent
  );
  ok("ANNEXE 06 : un personnage pris n'est plus « Jouable »", perso === "joueJoué", perso);
  const filtres = await q.locator(".wm-filtre").allInnerTexts();
  ok(
    "et le bouton « Joué » le compte",
    await q.locator(".wm-filtres").count() === 1 && /Joué\s*1/i.test(filtres.join(" ")),
    filtres,
  );
  const postes = await q.locator("a.wm-poste").evaluateAll((l) =>
    l.slice(0, 4).map((e) =>
      e.querySelector(".wm-poste__etat").textContent +
      (e.querySelector("[data-wm-qui]")?.textContent ?? "")
    )
  );
  ok(
    "ANNEXE 06 : LES CHAMPIONS suivent le bottin",
    postes.join() ===
      "poste vacant,poste pristenu par Jake Dalziel,poste vacant,poste réservéréservé pour Zed",
    postes,
  );
  const defi = await q.locator(".wm-defi__liens .wm-renvoi:last-child").evaluateAll((l) =>
    l.map((e) =>
      e.querySelector(".wm-renvoi__quoi").textContent + ":" +
      e.querySelector(".wm-renvoi__mot").textContent
    )
  );
  ok(
    "ANNEXE 13 : chaque défi dit qui tient l'arène",
    /^Poste vacant:Annexe 06/.test(defi[0]) && defi[1] === "Tenue par:Jake Dalziel" &&
      defi[3] === "Poste réservé:pour Zed",
    defi,
  );
  if (Deno.args.includes("--photo")) {
    await q.screenshot({ path: `${R}protection-annexes.png`, fullPage: true });
    await q.setViewportSize({ width: 390, height: 900 });
    await q.screenshot({ path: `${R}protection-annexes-390.png`, fullPage: true });
  }
  const ombre = await q.locator(".wm-orga__rang").evaluateAll((l) =>
    l.map((r) =>
      [r.querySelector(".wm-orga__compte"), ...r.querySelectorAll(".wm-orga__qui")]
        .map((e) => e.textContent).join()
    )
  );
  ok(
    "ANNEXE 07 : les postes et leur compte suivent, dans les deux sens",
    ombre.join(" | ") ===
      "1 libre / 2,Poste libre,Xaden | 1 libre / 2,Spark,Poste libre",
    ombre,
  );
  await q.close();
}

for (const [largeur, sombre] of [[1280, false], [1280, true], [390, false], [320, true]]) {
  const q = await ouvrir({ largeur, sombre });
  const enSombre = await q.evaluate(() => document.body.classList.contains("wm-sombre"));
  if (enSombre !== sombre) soucis.push(`${largeur} px : le thème demandé n'est pas là`);
  const nom = `${largeur} px${sombre ? ", en sombre" : ""}`;
  for (const o of ["le-recap", ...donnees.villes.map((v) => v.slug)]) {
    await q.locator(`#wm-onglet-${o}`).click();
    //  TOUT DÉPLIÉ : c'est ouvert qu'un service peut déborder.
    if (o !== "le-recap") {
      await q.evaluate(() => {
        for (const d of document.querySelectorAll("details.wm-prot__service")) d.open = true;
      });
    }
    const trop = await q.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    if (trop > 0) soucis.push(`${nom} · ${o} déborde de ${trop} px`);
    if (Deno.args.includes("--photo") && ["le-recap", "tour-titanite"].includes(o)) {
      await q.screenshot({
        path: `${R}protection-${o}-${largeur}${sombre ? "-sombre" : ""}.png`,
        fullPage: true,
      });
    }
  }
  if (Deno.args.includes("--photo")) {
    await q.reload();
    await q.addScriptTag({ url: HOTE + "/js/annexes.js" });
    await q.locator("#wm-onglet-pyrite").click();
    await q.waitForTimeout(500);
    await q.screenshot({
      path: `${R}protection-pyrite-${largeur}${sombre ? "-sombre" : ""}.png`,
      fullPage: true,
    });
  }
  passes += 1;
  await q.close();
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
