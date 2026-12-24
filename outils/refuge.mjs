// ════════════════════════════════════════════════════════════════════
//  outils/refuge.mjs — le refuge de Rhode, dans un vrai navigateur
//
//  COUVRE : src/adaptateurs/navigateur/module-refuge.ts
//
//  LE PREMIER MESSAGE EST LE VRAI GABARIT, et les réponses ont la forme
//  que `refuge_du_mois` et `mon_refuge` (0155) rendent. Ce que le
//  guichet écrit est relu par `lireLaDemande`, le lecteur de la relève.
//
//  Lancé par `deno task refuge`. `--photo` garde les images.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { existsSync, readFileSync } from "node:fs";
import { ouvrirChromium } from "./chromium.mjs";
import { ecrireLaDemande, lireLaDemande } from "../src/domaine/refuge.ts";
import { redigerLaReponseDuRefuge, redigerLesPensionnaires } from "../src/application/message-du-refuge.ts";

const R = new URL("..", import.meta.url).pathname;
const GABARIT = readFileSync(R + "templates/le-refuge-de-rhode.a-coller.min.html", "utf8");
const PHOTO = Deno.args.includes("--photo");

const uuid = (n) => `c1550000-0000-0000-0000-0000000000${String(n).padStart(2, "0")}`;
const JAKE = 4;
const NOMS = { 1: "Bulbizarre", 4: "Salamèche", 7: "Carapuce", 16: "Roucool", 25: "Pikachu", 37: "Goupix", 41: "Nosferapti", 52: "Miaouss", 133: "Évoli", 140: "Kabuto" };
const offre = (n, palier, especeId, niveau, plus = {}) => ({
  id: uuid(n), palier, especeId, espece: NOMS[especeId], niveau, prix: [0, 150, 250, 350][palier],
  adoptee: false, adopteePar: null, ...plus,
});
const REFUGE = {
  mois: "2026-12-01",
  offres: [
    offre(1, 1, 4, 7), offre(2, 1, 7, 6), offre(3, 1, 16, 4, { adoptee: true, adopteePar: "Anna" }),
    offre(4, 1, 25, 9), offre(5, 1, 37, 5), offre(6, 1, 41, 3), offre(7, 1, 52, 8), offre(8, 1, 133, 6),
    offre(9, 2, 1, 22), offre(10, 2, 140, 24),
    offre(11, 3, 133, 40),
  ],
};
const MIEN = { forumUserId: JAKE, palier: 2, pokedollars: 200, adopteCeMois: false };
const ESPECES = Object.entries(NOMS).map(([k, v]) => [Number(k), v]);

const DEMANDE = ecrireLaDemande({ offreId: uuid(1), especeId: 4, palier: 1 });
const reponse = redigerLaReponseDuRefuge({
  etat: "adoption",
  recu: { especeId: 4, espece: "Salamèche", surnom: null, niveau: 7, chromatique: true },
  prix: 150,
  solde: 50,
  ou: { equipe: false, boite: 2 },
}, "/racine/").replace("<wm-qui></wm-qui>", "<a>@Jake Dalziel</a>");
const annonce = redigerLesPensionnaires("2026-12-01",
  REFUGE.offres.map((o, i) => ({ ...o, rang: i + 1 })), "/racine/").replace("<wm-qui></wm-qui>, l", "L");

const post = (id, u, nom, corps) => `
  <div id="p${id}" class="post post--${id}"><div class="postprofile"><div class="postprofile-name"><a href="/u${u}">${nom}</a></div></div>
  <div class="postbody"><div class="content">${corps}</div></div></div>`;

const MESSAGES = [
  post(21500, 2, "Maître du Jeu", annonce),
  post(21501, JAKE, "Jake Dalziel", `Il est trop mignon !<br><br>J'adopte Salamèche au refuge.<br>${DEMANDE}`),
  post(21502, 2, "Maître du Jeu", reponse),
  post(21503, 13, "Winnifred Sainclair", `<blockquote><cite>Jake</cite>${DEMANDE}</blockquote>Félicitations !`),
  post(21504, 13, "Winnifred Sainclair", "J'adopte Goupix au refuge.<br>[[WM-REFUGE:abîmé]]"),
].join("");

const page = (formulaire) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0;min-height:100%}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>${readFileSync(R + "data/fam-base.css", "utf8")}</style></head>
<body id="modernbb"><div class="conteneur_minwidth_IE modern-resp"><div id="page-body">
${post(5000, 2, "Maître du Jeu", GABARIT)}${MESSAGES}
${formulaire ? `<form id="quick_reply" name="post"><textarea id="text_editor_textarea" name="message" rows="6" cols="60"></textarea></form>` : ""}
</div></div></body></html>`;

const nav = await ouvrirChromium(chromium);
const soucis = [];
function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${ok || detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom);
}
async function monter({ moi = JAKE, mien = MIEN, refuge = REFUGE, formulaire = true, largeur = 1000 } = {}) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const m = /(\d+)\.png$/.exec(r.request().url());
    const f = m && `${R}assets/sprites-figes/forum/${m[1]}.png`;
    if (f && existsSync(f)) return r.fulfill({ body: readFileSync(f), contentType: "image/png" });
    if (r.request().resourceType() === "document") return r.fulfill({ body: page(formulaire), contentType: "text/html" });
    return r.abort();
  });
  await p.goto("http://forum.test/t215-le-refuge");
  await p.addScriptTag({ content: readFileSync(R + "js/harnais-sommaire.js", "utf8") });
  p.cartes = await p.evaluate(([r, m, moi, e]) => globalThis.wmPoserLeRefuge(r, m, moi, e), [refuge, mien, moi, ESPECES]);
  await p.waitForTimeout(150);
  return p;
}
const guichet = (p) => p.locator("[data-wm-refuge]");
const ecrit = (p) => p.locator("#text_editor_textarea").inputValue();
const visibles = (p) => guichet(p).locator(".wm-marche__carte:visible");

console.log("\nLe guichet");
{
  const p = await monter();
  const g = guichet(p);
  dire("LE TITRE DIT LE MOIS", /Les pensionnaires de décembre/.test(await g.innerText()));
  dire("la phrase de repli est partie", !(await g.innerText()).includes("arrivent…"));
  dire("LE TEXTE DE CALLISTA EST LÀ", /Des petits rescapés/.test(await p.locator("#p5000").innerText()));
  dire("UN ONGLET PAR PALIER, et on ouvre sur le sien",
    (await g.locator(".wm-marche__onglet").allInnerTexts()).join("|") === "Palier 1|Palier 2|Palier 3" &&
      await g.locator('.wm-marche__onglet[aria-pressed="true"]').innerText() === "Palier 2" &&
      await visibles(p).count() === 2);
  dire("le solde et le palier se disent", /Tu as 200 ₽ · palier 2/.test(await g.innerText()));
  await g.getByRole("button", { name: "Palier 1" }).click();
  dire("HUIT AU PALIER 1", await visibles(p).count() === 8);
  dire("UN ADOPTÉ DIT PAR QUI", /Roucool\s*adopté par Anna/.test(await g.innerText()));
  await p.fill("#text_editor_textarea", "Il est trop mignon !");
  await g.getByRole("button", { name: /Salamèche/ }).click();
  const lu = lireLaDemande(await ecrit(p));
  dire("CHOISIR ÉCRIT UNE DEMANDE QUE LA RELÈVE SAIT LIRE",
    lu !== null && lu !== "illisible" && lu.offreId === uuid(1) && lu.especeId === 4 && lu.palier === 1, JSON.stringify(lu));
  dire("ce que le joueur avait écrit reste", (await ecrit(p)).startsWith("Il est trop mignon !"));
  dire("et le guichet le dit", /Salamèche sera à toi quand tu enverras ta réponse/.test(await g.innerText()));
  await g.getByRole("button", { name: /Carapuce/ }).click();
  dire("UN AUTRE CHOIX REMPLACE LE PREMIER",
    (await ecrit(p)).match(/WM-REFUGE/g)?.length === 1 && !(await ecrit(p)).includes("Salamèche"));
  await g.getByRole("button", { name: /Roucool/ }).click({ force: true });
  dire("UN ADOPTÉ DIT POURQUOI, et rien ne change",
    /Roucool a déjà été adopté par Anna/.test(await g.innerText()) && lireLaDemande(await ecrit(p))?.especeId === 7);
  await g.getByRole("button", { name: "Palier 3" }).click();
  await g.getByRole("button", { name: /Évoli/ }).click({ force: true });
  dire("UN PALIER AU-DESSUS DIT POURQUOI",
    /attend un dresseur du palier 3 : tu es au palier 2/.test(await g.innerText()));
  await g.getByRole("button", { name: "Palier 2" }).click();
  dire("TROP CHER SE VOIT SUR LA CARTE", /250 ₽ · trop cher/.test(await g.innerText()));
  await p.fill("#text_editor_textarea", "Tout effacé");
  await p.locator("#text_editor_textarea").dispatchEvent("input");
  dire("EFFACER À LA MAIN DÉSÉLECTIONNE", await g.locator('.wm-marche__carte[aria-pressed="true"]').count() === 0);
  await p.fill("#text_editor_textarea", DEMANDE);
  await p.locator("#text_editor_textarea").dispatchEvent("input");
  dire("UN CHOIX RELU DANS LA RÉPONSE MONTRE SON PALIER",
    await g.locator('.wm-marche__onglet[aria-pressed="true"]').innerText() === "Palier 1" &&
      await g.locator('.wm-marche__carte[aria-pressed="true"]:visible').count() === 1);
  const marge = await g.locator(".wm-refuge__titre").evaluate((e) => getComputedStyle(e).marginBottom);
  dire("LES MARGES DU MESSAGE NE PASSENT PAS", marge === "0px", marge);
  if (PHOTO) await p.locator("#p5000").screenshot({ path: "/tmp/refuge-guichet.png" });
  await p.close();
}

console.log("\nLes autres regards");
{
  const d = await monter({ mien: { ...MIEN, adopteCeMois: true } });
  dire("DÉJÀ ADOPTÉ CE MOIS-CI : on le dit, et rien ne se choisit",
    /Tu as déjà adopté ce mois-ci/.test(await guichet(d).innerText()) &&
      await guichet(d).locator('.wm-marche__carte:not([aria-disabled="true"])').count() === 0);
  await d.close();
  const i = await monter({ moi: null, mien: null, formulaire: false });
  dire("UN INVITÉ VOIT LES PENSIONNAIRES SANS POUVOIR CHOISIR",
    /Connecte-toi pour adopter/.test(await guichet(i).innerText()) && await visibles(i).count() === 8 &&
      await guichet(i).locator('.wm-marche__carte:not([aria-disabled="true"])').count() === 0);
  await i.close();
  const c = await monter({ mien: null });
  dire("sans carnet connecté, on dit quoi faire", /Connecte ton carnet/.test(await guichet(c).innerText()));
  await c.close();
  const v = await monter({ refuge: { mois: "2027-01-01", offres: [] } });
  dire("un mois pas encore garni le dit", /Les pensionnaires de ce mois arrivent bientôt/.test(await guichet(v).innerText()));
  await v.close();
  const n = await monter({ refuge: null });
  dire("une base qui ne répond pas le dit", /Le refuge ne répond pas/.test(await guichet(n).innerText()));
  await n.close();
}

console.log("\nLes messages");
{
  const p = await monter();
  dire("UNE CARTE, et ni la citation ni la demande abîmée n'en font une", p.cartes === 1, String(p.cartes));
  dire("elle nomme le pensionnaire, son niveau et son prix",
    /Salamèche[\s\S]*Niv\. 7 · 150 ₽/.test(await p.locator("#p21501 .wm-troc--refuge").innerText()));
  dire("LA PHRASE DU BOUTON NE DOUBLE PAS LA CARTE", !/J'adopte Salamèche/.test(await p.locator("#p21501 .content").innerText()));
  dire("CE QUE LE JOUEUR A ÉCRIT RESTE", /Il est trop mignon/.test(await p.locator("#p21501").innerText()));
  dire("aucun marqueur en clair", !(await p.locator("#page-body").innerText()).includes("WM-REFUGE"));
  dire("LA RÉPONSE DU MAÎTRE DU JEU dit où il est, l'éclat et l'argent",
    /Salamèche part avec toi[\s\S]*boîte 2[\s\S]*chromatique[\s\S]*150 ₽ payés · il te reste 50 ₽/.test(await p.locator("#p21502").innerText()));
  dire("L'ANNONCE DU MOIS liste les paliers et leurs prix",
    /Les pensionnaires de décembre[\s\S]*Palier 1 · 150 ₽[\s\S]*Palier 2 · 250 ₽[\s\S]*Palier 3 · 350 ₽/i.test(await p.locator("#p21500").innerText()));
  //  « tu peux améliorer le post du MJ » — 24 décembre : des cartes,
  //  quatre par ligne à cette largeur, chaque palier dans son écrin.
  const rangs = await p.locator("#p21500 .wm-depot--pensionnaires").first().evaluate((d) =>
    new Set([...d.querySelectorAll(".wm-depot__un")].map((li) => Math.round(li.getBoundingClientRect().top))).size
  );
  dire("LES PENSIONNAIRES SONT EN CARTES : huit en deux rangées", rangs === 2, `${rangs} rangée(s)`);
  const titre = await p.locator("#p21500 .wm-depot__surtitre").first().evaluate((t) =>
    t.closest(".wm-depot") !== null
  );
  dire("le palier et son prix sont dans l'écrin, pas au-dessus", titre);
  const tailles = await p.evaluate(() => [...document.querySelectorAll(".wm-depot__sprite, .wm-marche__sprite")]
    .filter((i) => i.complete && i.naturalWidth > 0)
    //  CE QUI EST DESSINÉ, pas la boîte : avec `object-fit: scale-down`,
    //  un sprite plus petit que sa case garde sa taille, centré dedans.
    //  Les sprites du forum sont rognés, de 24 à 168 px.
    .map((i) => {
      const r = i.getBoundingClientRect();
      const ajuste = Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight);
      const f = getComputedStyle(i).objectFit;
      return f === "scale-down" ? Math.min(1, ajuste) : f === "none" ? 1 : ajuste;
    }));
  dire("AUCUN SPRITE N'EST AGRANDI", tailles.length > 0 && tailles.every((r) => r <= 1.001), tailles.join(" "));
  if (PHOTO) await p.locator("#page-body").screenshot({ path: "/tmp/refuge-messages.png" });
  await p.close();
}

console.log("\nL'annonce déjà postée le 24 décembre");
{
  //  #15886 a été postée avant les cartes : « Palier » hors de l'écrin,
  //  pas de `wm-depot--pensionnaires`. La feuille la range quand même.
  const li = (n) => `<li class="wm-depot__un"><img class="wm-depot__sprite" src="/racine/assets/sprites-figes/forum/${n}.png" alt="" width="36" height="36"><b class="wm-depot__nom">P${n}</b><span class="wm-depot__pastille">Niv. 5</span></li>`;
  const ancienne = `<p class="wm-combat__titre">Le refuge de Rhode</p><div class="wm-combat wm-combat--refuge"><p class="wm-combat__recit"><b>Palier 1</b> · 150 ₽</p><div class="wm-depot"><ul class="wm-depot__liste">${[4, 7, 16, 25, 37, 41, 52, 133].map(li).join("")}</ul></div></div>`;
  const p = await monter();
  await p.evaluate((h) => { document.querySelector("#p21500 .content").innerHTML = h; }, ancienne);
  const [rangs, ecart] = await p.evaluate(() => {
    const lis = [...document.querySelectorAll("#p21500 .wm-depot__un")];
    const titre = document.querySelector("#p21500 .wm-combat__recit").getBoundingClientRect();
    const ecrin = document.querySelector("#p21500 .wm-depot").getBoundingClientRect();
    return [new Set(lis.map((l) => Math.round(l.getBoundingClientRect().top))).size, Math.round(ecrin.top - titre.bottom)];
  });
  dire("L'ANCIENNE ANNONCE PASSE AUSSI EN CARTES", rangs === 2, `${rangs} rangée(s)`);
  dire("et son palier colle à sa liste", ecart <= 8, `${ecart}px`);
  const seule = await p.locator("#p21502 .wm-depot__un").evaluate((l) => getComputedStyle(l).flexDirection);
  dire("LA RÉPONSE À UNE ADOPTION GARDE SA LIGNE", seule === "row", seule);
  if (PHOTO) await p.locator("#p21500").screenshot({ path: "/tmp/refuge-ancienne.png" });
  await p.close();
}

console.log("\nLes largeurs et la nuit");
for (const largeur of [360, 600, 800, 1000, 1130]) {
  const t = await monter({ largeur });
  const trop = await t.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll(".wm-refuge *, .wm-troc *, .wm-depot *")]
      .filter((e) => e.getBoundingClientRect().right > w + 1)
      .map((e) => e.className).slice(0, 4);
  });
  dire(`à ${largeur} px rien ne déborde`, trop.length === 0, trop.join(" | "));
  if (PHOTO) await t.locator("#page-body").screenshot({ path: `/tmp/refuge-${largeur}.png` });
  await t.close();
}
for (const theme of ["clair", "sombre"]) {
  const t = await monter({ mien: { ...MIEN, adopteCeMois: true } });
  if (theme === "sombre") {
    await t.evaluate(() => { document.documentElement.classList.add("wm-sombre"); document.body.classList.add("wm-sombre"); });
  }
  const contrastes = await t.evaluate(() => {
    const lum = (c) => {
      const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const fond = (e) => {
      for (let n = e; n !== null; n = n.parentElement) {
        const f = getComputedStyle(n).backgroundColor;
        if (f !== "rgba(0, 0, 0, 0)" && f !== "transparent") return f;
      }
      return "rgb(255, 255, 255)";
    };
    const ratio = (sel) => {
      const e = document.querySelector(sel);
      const [h, l] = [lum(getComputedStyle(e).color), lum(fond(e))].sort((a, b) => b - a);
      return Math.round(((h + 0.05) / (l + 0.05)) * 100) / 100;
    };
    return [".wm-refuge__titre", ".wm-refuge__attente", ".wm-marche__carte-nom", ".wm-troc--refuge .wm-troc__titre", ".wm-troc--refuge .wm-marche__nom"].map(ratio);
  });
  dire(`EN ${theme.toUpperCase()}, le guichet et la carte se lisent (≥ 4,5:1)`, contrastes.every((c) => c >= 4.5), contrastes.join(" · "));
  await t.close();
}

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE : le guichet écrit ce que la relève sait lire." : `\n${soucis.length} défaut(s) : ${soucis.join(" · ")}`);
if (soucis.length > 0) Deno.exit(1);
