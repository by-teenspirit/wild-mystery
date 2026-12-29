// ════════════════════════════════════════════════════════════════════
//  outils/tuto-fiche-de-liens.mjs — t125, le mini tuto des fiches
//
//  « rajouter les bons liens et des captures des différents endroits
//  cités […] c'est comme un mini tuto » — 23 décembre 2026.
//
//  Monte le fichier LIVRÉ (`.min.html`) dans un message, avec la vraie
//  feuille, et mesure : le texte de Callista intact, les liens, les
//  captures chargées et jamais agrandies, rien qui déborde à 390, et la
//  lecture dans les deux thèmes.
//
//  Lancé par `deno task tuto-fiche-de-liens`. `--photo` garde un aperçu.
// ════════════════════════════════════════════════════════════════════
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { existsSync, readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");
const LIVRE = lire("templates/infos-fiches-de-liens.a-coller.min.html");
const PAGES = "https://by-teenspirit.github.io/wild-mystery/";

/*  SON TEXTE, tel qu'il est dans le message 335 le 23 décembre. Chaque
    phrase doit se retrouver telle quelle dans le sujet. */
const SON_TEXTE = [
  "Bonjour à tous et bienvenue dans cette section",
  "À quoi serviraient nos personnages s'ils ne pouvaient pas avoir de liens, me direz-vous ?",
  "Bon, vous connaissez tous cette fonctionnalité : les fiches de liens/répertoire/rps. Bref, là où on a toutes les informations de nos personnages et où les autres membres passent pour demander des liens.",
  "Sur Wild Mystery, il y a 2 façons de procéder :",
  "- Soit vous allez dans votre Carnet de bord (après avoir lié votre compte, si vous avez un problème, n'hésitez pas à nous le signaler dans les demandes), dans l'onglet \"Ma fiche de liens\". Ici, vous publiez une première fois votre fiche et chaque fois que vous actualisez les informations de cette section, la fiche se met à jour automatiquement. Si vous avez reçu une réponse sur votre fiche, elle s'affichera ici aussi. Vous êtes relativement libre de manoeuvre sur cette fiche et si vous souhaitez que l'on ajoute des sections, des fonctionnalités, il ne faut pas hésiter à les demander ! On les mettra en place le plus rapidement possible pour votre confort de jeu",
  "- Vous n'aimez pas cette façon de procéder et vous préférez gérer votre fiche autrement ? Pas de soucis ! Vous pouvez créer votre propre sujet, le construire/remplir comme vous le souhaitez. Sachez cependant que vous devrez tenir seul le suivi des rps par exemple (qui est automatique sur le forum, en fonction de la page \"Mes Rps\".",
  "Profitez bien !",
];

const LIENS = [
  "/h17-mon-carnet",
  "/f4-demandes",
  "/h17-mon-carnet#mes-liens",
  "/h17-mon-carnet#mes-liens",
  "/h17-mon-carnet#mes-rp",
  "/post?f=78&mode=newtopic",
];

const PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>t125</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<div class="post" id="p335"><div class="postbody"><div class="content">${LIVRE}</div></div></div>
</div></div></body></html>`;

let passes = 0;
const soucis = [];
function ok(quoi, vrai, detail) {
  if (vrai) {
    passes += 1;
    console.log(`  ok   ${quoi}`);
  } else {
    soucis.push(quoi);
    console.log(`   x   ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  }
}

const nav = await ouvrirChromium(chromium);

async function monter(large, sombre = false) {
  const p = await nav.newPage({ viewport: { width: large, height: 900 } });
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));
  await p.route("**/*", (r) => {
    const u = r.request().url();
    if (u.startsWith(PAGES + "assets/")) {
      const chemin = R + u.slice(PAGES.length);
      return existsSync(chemin)
        ? r.fulfill({ path: chemin, contentType: "image/png" })
        : r.fulfill({ status: 404, body: "" });
    }
    if (new URL(u).pathname.startsWith("/users/")) {
      return r.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>',
      });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
  });
  await p.goto("http://wild-mystery.test/t125-informations-sur-les-fiches-de-liens");
  if (sombre) await p.evaluate(() => document.getElementById("modernbb").classList.add("wm-sombre"));
  await p.waitForTimeout(300);
  return { p, erreurs };
}

const contraste = (a, b) => {
  const lum = (c) => {
    const [r, g, bl] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

/*  LE FOND D'UN ÉLÉMENT : le premier ancêtre qui en peint un. */
const lireLesCouleurs = (p) =>
  p.evaluate(() => {
    const fond = (e) => {
      for (let x = e; x !== null; x = x.parentElement) {
        const c = getComputedStyle(x).backgroundColor;
        if (c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c;
      }
      return getComputedStyle(document.body).backgroundColor;
    };
    const n = document.querySelector(".wm-annonce__etape-numero");
    const l = document.querySelector(".wm-annonce__capture-legende");
    return {
      numero: [getComputedStyle(n).color, getComputedStyle(n).backgroundColor],
      legende: [getComputedStyle(l).color, fond(l)],
    };
  });

console.log("\n── t125, au bureau ──");
{
  const { p, erreurs } = await monter(1100);
  const vu = await p.evaluate(() => {
    const t = (document.querySelector(".content").textContent ?? "").replace(/\s+/g, " ");
    const imgs = [...document.querySelectorAll(".wm-annonce__capture-image")].map((i) => ({
      src: i.getAttribute("src"),
      charge: i.complete && i.naturalWidth > 0,
      //  LA LARGEUR DE L'IMAGE, SANS SA BORDURE : c'est elle qui serait
      //  agrandie, pas le cadre d'un pixel autour.
      large: i.clientWidth,
      naturelle: i.naturalWidth,
    }));
    const n = document.querySelector(".wm-annonce__etape-numero").getBoundingClientRect();
    return {
      texte: t,
      liens: [...document.querySelectorAll(".content a")].map((a) => a.getAttribute("href")),
      imgs,
      etapes: document.querySelectorAll(".wm-annonce__etape").length,
      rond: Math.round(n.width) === Math.round(n.height),
    };
  });
  const manquent = SON_TEXTE.filter((phrase) => !vu.texte.includes(phrase));
  ok("SON TEXTE EST LÀ, MOT POUR MOT", manquent.length === 0, manquent);
  ok("les liens mènent où le texte le dit", JSON.stringify(vu.liens) === JSON.stringify(LIENS), vu.liens);
  ok(
    "LES QUATRE CAPTURES SONT DANS LE DÉPÔT ET SE CHARGENT",
    vu.imgs.length === 4 && vu.imgs.every((i) => i.charge),
    vu.imgs,
  );
  ok(
    "AUCUNE N'EST AGRANDIE au-delà de sa taille",
    vu.imgs.every((i) => i.large <= i.naturelle),
    vu.imgs,
  );
  ok("quatre étapes, et leur numéro est rond", vu.etapes === 4 && vu.rond, vu);
  ok("aucune erreur", erreurs.length === 0, erreurs);
  if (Deno.args.includes("--photo")) {
    await p.screenshot({ path: `${R}apercu-tuto-fiche-de-liens.png`, fullPage: true });
    console.log("photo : apercu-tuto-fiche-de-liens.png");
  }
  await p.close();
}

console.log("\n── t125, sur un téléphone ──");
{
  const { p } = await monter(390);
  const vu = await p.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth,
    imgs: [...document.querySelectorAll(".wm-annonce__capture-image")].map((i) => ({
      droite: Math.round(i.getBoundingClientRect().right),
    })),
    large: innerWidth,
  }));
  ok("RIEN NE DÉBORDE à 390", !vu.deborde, vu);
  ok("les captures restent dans l'écran", vu.imgs.every((i) => i.droite <= vu.large), vu);
  await p.close();
}

console.log("\n── t125, dans les deux thèmes ──");
for (const sombre of [false, true]) {
  const { p } = await monter(1100, sombre);
  const c = await lireLesCouleurs(p);
  const theme = sombre ? "sombre" : "clair";
  ok(
    `le numéro se lit en thème ${theme}`,
    contraste(...c.numero) >= 4.5,
    { ...c, ratio: contraste(...c.numero) },
  );
  ok(
    `la légende se lit en thème ${theme}`,
    contraste(...c.legende) >= 4.5,
    { ...c, ratio: contraste(...c.legende) },
  );
  await p.close();
}

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
if (soucis.length > 0) Deno.exit(1);
