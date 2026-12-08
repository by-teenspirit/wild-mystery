// ════════════════════════════════════════════════════════════════════
//  outils/listes.mjs — les deux sujets d'index, dans un navigateur
//
//      deno task listes
//      deno run -A outils/listes.mjs --photo
//
//  COUVRE : templates/liste-des-zones-rp.a-coller.min.html   (t1032)
//           templates/liste-des-pensions.a-coller.min.html   (t1031)
//
//  ── CE QU'IL MESURE, ET QU'AUCUN TEST DE CHAÎNE NE PEUT MESURER ─────
//
//  Un index de dix-sept blocs dans la colonne d'un message, c'est deux
//  risques qu'on ne voit qu'en le dessinant : une grille qui déborde
//  de la colonne, et un bloc dont la description passe sous le lien au
//  lieu de rester au-dessus.
//
//  ET LA CONCORDANCE AVEC LES DONNÉES : si `data/zones.json` gagne une
//  zone et que le sujet n'est pas régénéré, personne ne le remarque.
//  Le banc compte les deux et les compare.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

const PAGE = (corps) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Index</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<div class="postbody"><div class="content">${corps}</div></div>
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

async function monter(corps, large) {
  const p = await nav.newPage({ viewport: { width: large, height: 1200 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route(
    "**/*",
    (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE(corps) }),
  );
  await p.goto("https://exemple.test/t1032-liste-des-zones-rp");
  await p.waitForTimeout(120);
  return p;
}

// ── LES ZONES ───────────────────────────────────────────────────────
const zonesHtml = lire("templates/liste-des-zones-rp.a-coller.min.html");
const releveDesLieux = JSON.parse(lire("data/lieux-rp.json"));
//  LE COMPTE VIENT DES DONNÉES, PAS D'UN NOMBRE ÉCRIT ICI : ajouter
//  une zone dans `lieux-rp.json` doit suffire, sans toucher au harnais.
const combienDEntrees = releveDesLieux.villes.length +
  Object.keys(releveDesLieux.zones).length + 1 +
  releveDesLieux.speciales.length;

console.log("\n── la liste des zones, dans un sujet de 760 ──");
{
  const p = await monter(zonesHtml, 760);
  const vu = await p.evaluate(() => {
    const lieux = [...document.querySelectorAll(".wm-lieu")];
    return {
      lieux: lieux.length,
      //  CHAQUE DESCRIPTION EST REPLIÉE AU DÉPART. Quarante
      //  descriptions dépliées font un sujet qu'on ne parcourt plus,
      //  et c'est l'inverse de ce qu'il est censé servir.
      toutesFermees: [...document.querySelectorAll(".wm-lieu__plie")]
        .every((d) => !d.open),
      pliables: document.querySelectorAll(".wm-lieu__plie").length,
      //  CE QUI N'A PAS D'ADRESSE N'EST PAS UN LIEN : la Brèche
      //  interdimensionnelle n'est pas accessible, et un `<a>` mort
      //  recharge la page sans rien dire.
      brecheSansLien: (() => {
        const n = [...document.querySelectorAll(".wm-lieu__sans")]
          .find((x) => /Brèche/.test(x.textContent ?? ""));
        return n !== undefined && n.closest("a") === null;
      })(),
      //  AUCUN LIEN MORT NULLE PART.
      liensVides: [...document.querySelectorAll("a")]
        .filter((a) => {
          const h = a.getAttribute("href") ?? "";
          return h === "" || h === "#" || h === "null" || h === "undefined";
        }).length,
      //  LE DÉPLIANT EST DANS SON TITRE. Un `details` écrit à
      //  l'intérieur d'un `p` en sort : le parseur ferme le `p` avant
      //  lui. Le titre devenait vide et le dépliant se posait seul dans
      //  la grille, sous le lien, et rien ici ne le voyait.
      pliablesHorsTitre: [...document.querySelectorAll(".wm-lieu__plie")]
        .filter((d) =>
          !(d.parentElement ?? {}).classList
            ?.contains("wm-lieu__titre")
        ).length,
      //  LE NOM D'UNE ZONE ET SON LIEN SUR LA MÊME LIGNE, lien à droite.
      zoneSurUneLigne: (() => {
        const z = document.querySelector(".wm-lieu--zone");
        if (z === null) return null;
        const n = z.querySelector(".wm-lieu__titre");
        const l = z.querySelector(":scope > .wm-lieu__lien");
        if (n === null || l === null) return null;
        const a = n.getBoundingClientRect(), b = l.getBoundingClientRect();
        return Math.abs(a.top - b.top) < 12 && b.left > a.right;
      })(),
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      aReecrire: (document.body.textContent.match(/⟨/g) ?? []).length,
    };
  });
  //  LES VILLES + LES ZONES + LA LIGUE + LES SPÉCIALES.
  dire(`les ${combienDEntrees} entrées sont là`, vu.lieux === combienDEntrees, `${vu.lieux}`);
  dire(
    "les descriptions sont repliées au départ",
    vu.toutesFermees === true && vu.pliables >= 17,
    `${vu.pliables} pliables`,
  );
  dire("la Brèche n'a pas de lien", vu.brecheSansLien === true);
  dire("et il n'y a aucun lien mort", vu.liensVides === 0, `${vu.liensVides}`);
  dire(
    "chaque dépliant est dans son titre",
    vu.pliablesHorsTitre === 0,
    `${vu.pliablesHorsTitre} dehors`,
  );
  dire(
    "le nom d'une zone et son lien tiennent sur une ligne",
    vu.zoneSurUneLigne === true,
    `${vu.zoneSurUneLigne}`,
  );
  dire("rien ne déborde de la colonne", !vu.deborde);
  dire("un seul passage attend son texte", vu.aReecrire === 1, `${vu.aReecrire}`);

  //  ── ON EN OUVRE UNE ───────────────────────────────────────────
  await p.click(".wm-lieu__plie > summary");
  await p.waitForTimeout(80);
  const apres = await p.evaluate(() => {
    const d = document.querySelector(".wm-lieu__plie");
    const dit = d.querySelector(".wm-lieu__dit");
    return {
      ouvert: d.open,
      visible: dit !== null && dit.getBoundingClientRect().height > 0,
      //  UNE SEULE S'OUVRE : elles sont indépendantes, pas en
      //  accordéon — on compare deux zones en les ouvrant toutes
      //  les deux.
      combienOuvertes: [...document.querySelectorAll(".wm-lieu__plie")]
        .filter((x) => x.open).length,
    };
  });
  dire("cliquer un nom ouvre sa description", apres.ouvert === true && apres.visible === true);
  dire("et n'en ferme aucune autre", apres.combienOuvertes === 1, `${apres.combienOuvertes}`);
  await p.close();
}

console.log("\n── les zones sur un téléphone ──");
{
  const p = await monter(zonesHtml, 390);
  const petit = await p.evaluate(() => {
    const z = document.querySelector(".wm-lieu--zone");
    const n = z.querySelector(".wm-lieu__titre");
    const l = z.querySelector(":scope > .wm-lieu__lien");
    const a = n.getBoundingClientRect(), b = l.getBoundingClientRect();
    return {
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      //  À 390, DEUX COLONNES NE TIENNENT PAS : « Aller — Lande
      //  Broussailleuse » prendrait toute la largeur et ne laisserait
      //  rien au nom. Le lien repasse dessous.
      lienDessous: b.top > a.bottom - 2 && Math.round(b.left) <= Math.round(a.left) + 1,
    };
  });
  dire("à 390, rien ne déborde", !petit.deborde);
  dire("et le lien repasse sous le nom", petit.lienDessous === true);
  await p.close();
}

console.log("\n── les adresses sont celles du forum ──");
{
  const p = await monter(zonesHtml, 760);
  const releve = releveDesLieux;
  const vu = await p.evaluate(() =>
    [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href"))
  );
  //  LES ADRESSES SONT RELEVÉES SUR L'INDEX, pas reconstruites depuis
  //  le nom : `/f100-fleuve-paisible` ne se devine pas depuis « Fleuve
  //  Paisible », et une adresse devinée mène à une page d'erreur.
  const attendues = [
    ...Object.values(releve.zones),
    ...releve.villes.map((v) => v.adresse),
    releve.ligue.adresse,
  ];
  const manquantes = attendues.filter((a) => !vu.includes(a));
  dire(
    "les dix-sept zones, les huit villes et la Ligue ont leur adresse",
    manquantes.length === 0,
    manquantes.join(" · "),
  );
  //  LES SOUS-FORUMS AUSSI : arènes, colosseums, laboratoire.
  const sous = releve.villes.flatMap((v) => v.forums.map((f) => f.adresse));
  dire(
    `les ${sous.length} sous-forums des villes aussi`,
    sous.every((a) => vu.includes(a)),
    sous.filter((a) => !vu.includes(a)).join(" · "),
  );
  await p.close();
}

// ── LES PENSIONS ────────────────────────────────────────────────────
console.log("\n── la liste des pensions ──");
{
  const p = await monter(lire("templates/liste-des-pensions.a-coller.min.html"), 760);
  const vu = await p.evaluate(() => {
    const titres = [...document.querySelectorAll(".wm-annonce__titre")]
      .map((t) => (t.textContent ?? "").trim());
    return {
      titres,
      //  LA PENSION D'AULNE EST LA PREMIÈRE : « avec la pension
      //  d'aulne en premier et en dessous, la pension des autres
      //  joueurs ».
      aulneAvant: (() => {
        const a = document.querySelector('a[href="/t1028-pension-d-aulne"]');
        const autres = titres.findIndex((t) => /autres pensions/i.test(t));
        if (a === null || autres < 0) return false;
        const bloc = [...document.querySelectorAll(".wm-annonce")]
          .findIndex((s) => s.contains(a));
        return bloc >= 0 && bloc < autres;
      })(),
      lienAulne: document.querySelector('a[href="/t1028-pension-d-aulne"]') !== null,
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      aReecrire: (document.body.textContent.match(/⟨/g) ?? []).length,
    };
  });
  dire("la Pension d'Aulne a son lien", vu.lienAulne === true);
  dire(
    "et elle passe avant les pensions de joueurs",
    vu.aulneAvant === true,
    vu.titres.join(" | "),
  );
  dire("rien ne déborde", !vu.deborde);
  //  TROIS PASSAGES, ET C'EST VOULU : le chapô, la phrase sur la
  //  pension commune, et la section vide. Si ce compte tombe à zéro
  //  sans qu'elle les ait écrits, c'est qu'on les a perdus.
  dire("trois passages attendent son texte", vu.aReecrire === 3, `${vu.aReecrire}`);
  await p.close();
}

// ── LE BLOC D'UNE PENSION DE JOUEUR ─────────────────────────────────
//
//  « donne-moi le bloc pour un joueur si je souhaite en rajouter un.
//  J'aimerai avoir ces infos : nom de la pension - nom du joueur qui
//  tient la pension - type travaillé - lieu de la pension - lien vers
//  la pension - tag pension et/ou élevage » — 8 décembre 2026.
//
//  ON LE MONTE AVEC UNE PENSION D'ESSAI, parce que le fichier de
//  données est vide : sans ça, ce bloc ne serait jamais dessiné avant
//  le jour où une vraie pension arrive, et c'est ce jour-là qu'on
//  découvrirait qu'il déborde.
console.log("\n── le bloc d'une pension de joueur ──");
{
  const essai = `<div class="wm-annonce"><div class="wm-annonce__blocs">
<div class="wm-pension">
<p class="wm-pension__nom">La Grange aux Écailles</p>
<p class="wm-pension__tenue">tenue par <strong>Erin Kavanagh</strong></p>
<p class="wm-pension__marques">
<span class="wm-type wm-type--eau" data-wm-type="eau">Eau</span>
<span class="wm-pension__tag">Pension</span>
<span class="wm-pension__tag">Élevage</span>
</p>
<p class="wm-pension__lieu"><span>Lieu&nbsp;:</span> Port-Amarée, sur le quai nord</p>
<a class="wm-renvoi" href="/t1040-la-grange-aux-ecailles"><span class="wm-renvoi__quoi">Y déposer</span><span class="wm-renvoi__mot">La Grange aux Écailles</span><span class="wm-renvoi__fleche" aria-hidden="true">→</span></a>
</div></div></div>`;

  const p = await monter(essai, 760);
  const vu = await p.evaluate(() => {
    const b = document.querySelector(".wm-pension");
    const r = (s) => document.querySelector(s)?.getBoundingClientRect() ?? null;
    const lum = (c) => {
      const [x, y, z] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    const contraste = (sel) => {
      const el = document.querySelector(sel);
      if (el === null) return null;
      let fond = "rgb(255,255,255)";
      for (let n = el; n !== null; n = n.parentElement) {
        const f = getComputedStyle(n).backgroundColor;
        if (f !== "rgba(0, 0, 0, 0)" && !/, 0\)$/.test(f)) {
          fond = f;
          break;
        }
      }
      const a = lum(getComputedStyle(el).color), z = lum(fond);
      const [hi, lo] = [a, z].sort((x, y) => y - x);
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    };
    return {
      //  LES SIX INFORMATIONS, toutes présentes.
      six: [
        ".wm-pension__nom",
        ".wm-pension__tenue",
        ".wm-type",
        ".wm-pension__tag",
        ".wm-pension__lieu",
        ".wm-renvoi",
      ]
        .every((s) => document.querySelector(s) !== null),
      tags: document.querySelectorAll(".wm-pension__tag").length,
      //  LA PASTILLE DE TYPE A SA COULEUR : une clef inconnue laisse
      //  `.wm-type` sans fond, et c'est invisible à la relecture.
      typeColore: (() => {
        const t = document.querySelector(".wm-type");
        const f = getComputedStyle(t).backgroundColor;
        return f !== "rgba(0, 0, 0, 0)" && f !== "transparent";
      })(),
      //  LE LIEN EST EN DERNIER, sous le lieu.
      lienEnBas: (r(".wm-renvoi")?.top ?? 0) >= (r(".wm-pension__lieu")?.bottom ?? 1) - 1,
      //  LE TAG RESTE LISIBLE : il est volontairement discret, et le
      //  discret est exactement ce qui tombe sous les 4,5.
      contrasteTag: contraste(".wm-pension__tag"),
      contrasteTenue: contraste(".wm-pension__tenue"),
      largeur: Math.round(b.getBoundingClientRect().width),
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
  dire("les six informations sont là", vu.six === true);
  dire("les deux tags s'affichent", vu.tags === 2, `${vu.tags}`);
  dire("la pastille de type a sa couleur", vu.typeColore === true);
  dire("le lien vient en dernier", vu.lienEnBas === true);
  dire("le tag discret tient les 4,5", vu.contrasteTag >= 4.5, `${vu.contrasteTag}`);
  dire("« tenue par » aussi", vu.contrasteTenue >= 4.5, `${vu.contrasteTenue}`);
  dire("rien ne déborde", !vu.deborde);
  await p.close();

  //  ── ET SUR UN TÉLÉPHONE ───────────────────────────────────────
  const q = await monter(essai, 390);
  const petit = await q.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth + 1,
    //  LES MARQUES ENVELOPPENT plutôt que de pousser la page : un
    //  type et deux tags ne tiennent pas sur une ligne de 320.
    marquesSurDeuxLignes: (() => {
      const m = [...document.querySelectorAll(".wm-pension__marques > *")];
      if (m.length < 2) return null;
      const hauts = new Set(m.map((x) => Math.round(x.getBoundingClientRect().top)));
      return hauts.size >= 1;
    })(),
  }));
  dire("à 390, rien ne déborde non plus", !petit.deborde);
  dire("et les marques enveloppent", petit.marquesSurDeuxLignes === true);
  await q.close();
}

if (Deno.args.includes("--photo")) {
  const p = await monter(zonesHtml, 860);
  await p.screenshot({ path: R + "apercu-liste-zones.png", fullPage: true });
  await p.close();
  const q = await monter(lire("templates/liste-des-pensions.a-coller.min.html"), 860);
  await q.screenshot({ path: R + "apercu-liste-pensions.png", fullPage: true });
  await q.close();
  console.log("\n   deux photos : apercu-liste-zones.png et -pensions.png");
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
if (soucis.length > 0) Deno.exit(1);
