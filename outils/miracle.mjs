// ════════════════════════════════════════════════════════════════════
//  outils/miracle.mjs — l'échange miracle, dans un vrai navigateur
//
//  COUVRE : src/adaptateurs/navigateur/module-miracle.ts
//
//  LE PREMIER MESSAGE EST LE VRAI GABARIT, et la réponse a la forme que
//  `mon_miracle` (0149) rend. Ce que le guichet écrit est relu par
//  `lireLaDemande`, le lecteur de la relève : un bouton qui écrirait
//  autre chose que ce qu'elle lit tombe ici.
//
//  Lancé par `deno task miracle`. `--photo` garde les images.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { existsSync, readFileSync } from "node:fs";
import { ouvrirChromium } from "./chromium.mjs";
import { ecrireLaDemande, lireLaDemande } from "../src/domaine/miracle.ts";
import { redigerLaReponseDuMiracle } from "../src/application/message-du-miracle.ts";

const R = new URL("..", import.meta.url).pathname;
const GABARIT = readFileSync(R + "templates/l-echange-miracle.a-coller.min.html", "utf8");
const PHOTO = Deno.args.includes("--photo");

const uuid = (n) => `b1490000-0000-0000-0000-0000000000${String(n).padStart(2, "0")}`;
const JAKE = 4;
const carte = (especeId, espece, niveau, plus = {}) => ({
  especeId, espece, niveau, types: [], surnom: null, sexe: "m", chromatique: false, ...plus,
});
const MIEN = {
  forumUserId: JAKE, palier: 1, prochain: null,
  pokemon: [
    { ...carte(37, "Goupix", 14, { sexe: "f", surnom: "Braise" }), id: uuid(1), ou: "equipe", boite: 0, empeche: null },
    { ...carte(129, "Magicarpe", 8), id: uuid(2), ou: "equipe", boite: 0, empeche: "OBSCUR" },
    { ...carte(140, "Kabuto", 5), id: uuid(3), ou: "boite", boite: 3, empeche: null },
  ],
};
const ESPECES = [[16, "Roucool"], [37, "Goupix"], [129, "Magicarpe"], [140, "Kabuto"]];

const DEMANDE = ecrireLaDemande({ pokemonId: uuid(3), carte: { especeId: 140, niveau: 5, sexe: "m", surnom: null } });
const reponse = redigerLaReponseDuMiracle({
  etat: "echange",
  donne: { especeId: 140, espece: "Kabuto", surnom: null, niveau: 5 },
  recu: { especeId: 16, espece: "Roucool", surnom: null, niveau: 4, chromatique: true },
  ou: { equipe: false, boite: 3 },
  prochain: "2027-01-07T15:00:00Z",
}, "/racine/").replace("<wm-qui></wm-qui>", "<a>@Jake Dalziel</a>");

const post = (id, u, nom, corps) => `
  <div id="p${id}" class="post post--${id}"><div class="postprofile"><div class="postprofile-name"><a href="/u${u}">${nom}</a></div></div>
  <div class="postbody"><div class="content">${corps}</div></div></div>`;
const MESSAGES = [
  post(9301, JAKE, "Jake Dalziel", `Bonne chance, petit Kabuto !<br><br>J'envoie Kabuto à l'échange miracle.<br>${DEMANDE}`),
  post(9302, 2, "Maître du Jeu", reponse),
  post(9303, 13, "Winnifred Sainclair", `<blockquote><cite>Jake</cite>${DEMANDE}</blockquote>Oh, un Roucool chromatique !`),
  post(9304, 13, "Winnifred Sainclair", "J'envoie Goupix à l'échange miracle.<br>[[WM-MIRACLE:abîmé]]"),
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
async function monter({ moi = JAKE, mien = MIEN, formulaire = true, largeur = 1000 } = {}) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const m = /(\d+)\.png$/.exec(r.request().url());
    const f = m && `${R}assets/sprites-figes/forum/${m[1]}.png`;
    if (f && existsSync(f)) return r.fulfill({ body: readFileSync(f), contentType: "image/png" });
    if (r.request().resourceType() === "document") return r.fulfill({ body: page(formulaire), contentType: "text/html" });
    return r.abort();
  });
  await p.goto("http://forum.test/t93-l-echange-miracle");
  await p.addScriptTag({ content: readFileSync(R + "js/harnais-sommaire.js", "utf8") });
  p.cartes = await p.evaluate(([m, moi, e]) => globalThis.wmPoserLeMiracle(m, moi, e), [mien, moi, ESPECES]);
  await p.waitForTimeout(150);
  return p;
}
const guichet = (p) => p.locator("[data-wm-miracle]");
const ecrit = (p) => p.locator("#text_editor_textarea").inputValue();

console.log("\nLe guichet");
{
  const p = await monter();
  dire("trois Pokémon à choisir", await guichet(p).locator(".wm-marche__carte").count() === 3);
  dire("UN ONGLET PAR RANG, l'équipe d'abord",
    (await guichet(p).locator(".wm-marche__onglet").allInnerTexts()).join("|") === "Équipe|Boîte 3" &&
      await guichet(p).locator(".wm-marche__carte:visible").count() === 2);
  dire("pas de recherche pour trois Pokémon", await guichet(p).locator(".wm-marche__chercher").count() === 0);
  dire("la phrase de repli est partie", !(await guichet(p).innerText()).includes("se charge"));
  dire("LE TEXTE DE CALLISTA EST LÀ", /une fois tous les quinze jours/.test(await p.locator("#p5000").innerText()));
  await p.fill("#text_editor_textarea", "Bonne chance à lui !");
  await guichet(p).getByRole("button", { name: /Braise/ }).click();
  let lu = lireLaDemande(await ecrit(p));
  dire("CHOISIR ÉCRIT UNE DEMANDE QUE LA RELÈVE SAIT LIRE",
    lu !== null && lu !== "illisible" && lu.pokemonId === uuid(1) && lu.carte.surnom === "Braise", JSON.stringify(lu));
  dire("ce que le joueur avait écrit reste", (await ecrit(p)).startsWith("Bonne chance à lui !"));
  dire("et le guichet le dit", /Braise partira quand tu enverras ta réponse/.test(await guichet(p).innerText()));
  await guichet(p).getByRole("button", { name: "Boîte 3" }).click();
  await guichet(p).getByRole("button", { name: /Kabuto/ }).click();
  lu = lireLaDemande(await ecrit(p));
  dire("UN AUTRE CHOIX REMPLACE LE PREMIER",
    (await ecrit(p)).match(/WM-MIRACLE/g)?.length === 1 && lu?.pokemonId === uuid(3) && !(await ecrit(p)).includes("Braise"),
    await ecrit(p));
  dire("une seule carte est choisie", await guichet(p).locator('.wm-marche__carte[aria-pressed="true"]').count() === 1);
  await guichet(p).getByRole("button", { name: "Équipe" }).click();
  await guichet(p).getByRole("button", { name: /Magicarpe/ }).click({ force: true });
  dire("UN OBSCUR DIT POURQUOI, et rien ne change",
    /Magicarpe est un Pokémon Obscur/.test(await guichet(p).innerText()) && lireLaDemande(await ecrit(p))?.pokemonId === uuid(3));
  await p.locator("#text_editor_textarea").fill("Tout effacé");
  await p.locator("#text_editor_textarea").dispatchEvent("input");
  dire("EFFACER À LA MAIN DÉSÉLECTIONNE", await guichet(p).locator('.wm-marche__carte[aria-pressed="true"]').count() === 0);
  const marge = await guichet(p).locator(".wm-miracle__titre").evaluate((e) => getComputedStyle(e).marginBottom);
  dire("LES MARGES DU MESSAGE NE PASSENT PAS", marge === "0px", marge);
  if (PHOTO) await p.locator("#p5000").screenshot({ path: "/tmp/miracle-guichet.png" });
  await p.close();
}

console.log("\nCent vingt Pokémon");
{
  //  « si j'en ai plus de 100 ? » — six dans l'équipe, le reste dans
  //  quatre boîtes de trente-six au plus.
  const nombreux = Array.from({ length: 120 }, (_, i) => {
    const kabuto = i === 97;
    return {
      ...carte(kabuto ? 140 : 16, kabuto ? "Kabuto" : "Roucool", 3 + (i % 20)),
      id: `c1490000-0000-0000-0000-${String(i).padStart(12, "0")}`,
      ou: i < 6 ? "equipe" : "boite",
      boite: i < 6 ? 0 : 1 + Math.floor((i - 6) / 36),
      empeche: null,
    };
  });
  const p = await monter({ mien: { ...MIEN, pokemon: nombreux } });
  const g = guichet(p);
  dire("UN ONGLET PAR RANG : l'équipe et quatre boîtes",
    (await g.locator(".wm-marche__onglet").allInnerTexts()).join("|") === "Équipe|Boîte 1|Boîte 2|Boîte 3|Boîte 4");
  dire("on ne voit que l'équipe pour commencer", await g.locator(".wm-marche__carte:visible").count() === 6);
  await g.getByRole("button", { name: "Boîte 3" }).click();
  dire("UNE BOÎTE MONTRE SES TRENTE-SIX", await g.locator(".wm-marche__carte:visible").count() === 36);
  await g.locator(".wm-marche__chercher").fill("kab");
  dire("CHERCHER PASSE OUTRE L'ONGLET, et le rang reste écrit",
    await g.locator(".wm-marche__carte:visible").count() === 1 &&
      /Kabuto\s*niv\. \d+ · Boîte 3/.test(await g.locator(".wm-marche__carte:visible").innerText()));
  await g.locator(".wm-marche__carte:visible").click();
  dire("et le choisir écrit la demande", lireLaDemande(await ecrit(p))?.pokemonId === nombreux[97].id);
  await g.locator(".wm-marche__chercher").fill("dracaufeu");
  dire("RIEN DE CE NOM, ET ON LE DIT",
    await g.locator(".wm-marche__carte:visible").count() === 0 && await g.getByText("Aucun Pokémon de ce nom.").isVisible());
  await g.getByRole("button", { name: "Équipe" }).click();
  dire("un onglet vide la recherche",
    await g.locator(".wm-marche__chercher").inputValue() === "" && await g.locator(".wm-marche__carte:visible").count() === 6);
  await p.fill("#text_editor_textarea", `Revoilà.<br>${await ecrit(p)}`);
  await p.locator("#text_editor_textarea").dispatchEvent("input");
  dire("UN CHOIX RELU DANS LA RÉPONSE MONTRE SON ONGLET",
    await g.locator('.wm-marche__carte[aria-pressed="true"]:visible').count() === 1 &&
      await g.locator('.wm-marche__onglet[aria-pressed="true"]').innerText() === "Boîte 3");
  await g.getByRole("button", { name: "Boîte 1" }).click();
  const [haut, plein] = await g.locator(".wm-marche__grille").evaluate((e) => [
    e.getBoundingClientRect().height,
    e.scrollHeight > e.clientHeight,
  ]);
  //  330 de hauteur et 2 de marge intérieure en haut et en bas.
  dire("LA GRILLE NE S'ALLONGE PAS SANS FIN : elle défile", haut <= 334 && plein, `${haut}px`);
  if (PHOTO) await g.screenshot({ path: "/tmp/miracle-cent.png" });
  await p.close();
}

console.log("\nLes autres regards");
{
  const t = await monter({ mien: { ...MIEN, prochain: "2027-01-06T23:30:00Z" } });
  dire("LES QUINZE JOURS SE DISENT AVANT DE CHOISIR, à l'heure de Rhode",
    /possible le 7 janvier/.test(await guichet(t).innerText()) && await guichet(t).locator(".wm-marche__carte").count() === 0);
  if (PHOTO) await guichet(t).screenshot({ path: "/tmp/miracle-attente.png" });
  await t.close();
  const i = await monter({ moi: null, mien: null, formulaire: false });
  dire("UN INVITÉ LIT LES RÈGLES ET N'A AUCUN BOUTON",
    /Connecte-toi/.test(await guichet(i).innerText()) && await i.locator(".wm-marche__carte").count() === 0);
  await i.close();
  const c = await monter({ mien: null });
  dire("sans carnet connecté, on dit quoi faire", /Connecte ton carnet/.test(await guichet(c).innerText()));
  await c.close();
  const v = await monter({ mien: { ...MIEN, pokemon: [] } });
  dire("sans Pokémon, on le dit", /aucun Pokémon à envoyer/.test(await guichet(v).innerText()));
  await v.close();
}

console.log("\nLes messages");
{
  const p = await monter();
  dire("UNE CARTE, et ni la citation ni la demande abîmée n'en font une", p.cartes === 1, String(p.cartes));
  dire("elle nomme celui qui part", /Kabuto/.test(await p.locator("#p9301 .wm-troc--miracle").innerText()));
  dire("LA PHRASE DU BOUTON NE DOUBLE PAS LA CARTE", !/J'envoie Kabuto/.test(await p.locator("#p9301 .content").innerText()));
  dire("CE QUE LE JOUEUR A ÉCRIT RESTE", /Bonne chance, petit Kabuto/.test(await p.locator("#p9301").innerText()));
  dire("aucun marqueur en clair", !(await p.locator("#page-body").innerText()).includes("WM-MIRACLE"));
  dire("LA RÉPONSE DU MAÎTRE DU JEU dit le reçu, la boîte et la date",
    /Roucool[\s\S]*boîte 3[\s\S]*chromatique[\s\S]*le 7 janvier/.test(await p.locator("#p9302").innerText()));
  const fonds = await p.evaluate(() => {
    const t = document.querySelector(".wm-troc--miracle .wm-troc__tete");
    const s = getComputedStyle(t);
    return [s.backgroundColor, s.color];
  });
  dire("le bandeau a sa couleur", fonds[0] !== "rgba(0, 0, 0, 0)", fonds.join(" "));
  if (PHOTO) await p.locator("#page-body").screenshot({ path: "/tmp/miracle-messages.png" });
  await p.close();
}

console.log("\nLes largeurs et la nuit");
for (const largeur of [360, 600, 800, 1000, 1130]) {
  const t = await monter({ largeur });
  const trop = await t.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll(".wm-miracle *, .wm-troc *")]
      .filter((e) => e.getBoundingClientRect().right > w + 1)
      .map((e) => e.className).slice(0, 4);
  });
  dire(`à ${largeur} px rien ne déborde`, trop.length === 0, trop.join(" | "));
  if (PHOTO) await t.locator("#page-body").screenshot({ path: `/tmp/miracle-${largeur}.png` });
  await t.close();
}
for (const theme of ["clair", "sombre"]) {
  const t = await monter();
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
    return [".wm-miracle__titre", ".wm-marche__carte-nom", ".wm-troc--miracle .wm-troc__titre", ".wm-troc--miracle .wm-marche__nom"].map(ratio);
  });
  dire(`EN ${theme.toUpperCase()}, le guichet et la carte se lisent (≥ 4,5:1)`, contrastes.every((c) => c >= 4.5), contrastes.join(" · "));
  await t.close();
}

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE : le guichet écrit ce que la relève sait lire." : `\n${soucis.length} défaut(s) : ${soucis.join(" · ")}`);
if (soucis.length > 0) Deno.exit(1);
