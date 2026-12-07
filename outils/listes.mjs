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
  await p.route("**/*", (r) =>
    r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE(corps) }));
  await p.goto("https://exemple.test/t1032-liste-des-zones-rp");
  await p.waitForTimeout(120);
  return p;
}

// ── LES ZONES ───────────────────────────────────────────────────────
const zonesHtml = lire("templates/liste-des-zones-rp.a-coller.min.html");
const donnees = JSON.parse(lire("data/zones.json"));
const combienDeZones = (donnees.zones ?? donnees).length;

console.log("\n── la liste des zones, dans un sujet de 760 ──");
{
  const p = await monter(zonesHtml, 760);
  const vu = await p.evaluate(() => {
    const blocs = [...document.querySelectorAll(".wm-annonce__bloc")];
    return {
      blocs: blocs.length,
      //  CHAQUE BLOC PORTE SON LIEN : un index dont une entrée n'est
      //  pas cliquable est une entrée qu'on recopie à la main.
      liens: blocs.filter((b) => b.querySelector("a.wm-renvoi") !== null).length,
      //  ET LE LIEN EST SOUS LA DESCRIPTION, pas au-dessus : on lit ce
      //  qu'est le lieu, puis on y va.
      ordreTenu: blocs.every((b) => {
        const d = b.querySelector(".wm-annonce__texte");
        const a = b.querySelector("a.wm-renvoi");
        if (d === null || a === null) return true;
        return d.getBoundingClientRect().bottom <= a.getBoundingClientRect().top + 1;
      }),
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      //  LES PASSAGES ⟨À RÉÉCRIRE⟩ SE VOIENT. Ils doivent sauter aux
      //  yeux dans le rendu, pas seulement dans la source : c'est ce
      //  qui empêche d'en coller un sans s'en apercevoir.
      aReecrire: (document.body.textContent.match(/⟨/g) ?? []).length,
    };
  });
  dire("les dix-sept zones sont là", vu.blocs === combienDeZones,
    `${vu.blocs} blocs pour ${combienDeZones} zones dans data/zones.json`);
  dire("chacune a son lien", vu.liens === vu.blocs, `${vu.liens} / ${vu.blocs}`);
  dire("le lien vient après la description", vu.ordreTenu === true);
  dire("rien ne déborde de la colonne", !vu.deborde);
  dire("un seul passage attend son texte", vu.aReecrire === 1, `${vu.aReecrire}`);
  await p.close();
}

console.log("\n── à 390 de large ──");
{
  const p = await monter(zonesHtml, 390);
  const vu = await p.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth + 1,
    //  UNE SEULE COLONNE SUR UN TÉLÉPHONE : deux blocs côte à côte
    //  dans 358 px donnent deux colonnes de six mots.
    memeGauche: (() => {
      const b = [...document.querySelectorAll(".wm-annonce__bloc")].slice(0, 2);
      if (b.length < 2) return null;
      return Math.round(b[0].getBoundingClientRect().left) ===
        Math.round(b[1].getBoundingClientRect().left);
    })(),
  }));
  dire("rien ne déborde", !vu.deborde);
  dire("les blocs passent en une colonne", vu.memeGauche === true);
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
  dire("et elle passe avant les pensions de joueurs", vu.aulneAvant === true,
    vu.titres.join(" | "));
  dire("rien ne déborde", !vu.deborde);
  //  TROIS PASSAGES, ET C'EST VOULU : le chapô, la phrase sur la
  //  pension commune, et la section vide. Si ce compte tombe à zéro
  //  sans qu'elle les ait écrits, c'est qu'on les a perdus.
  dire("trois passages attendent son texte", vu.aReecrire === 3, `${vu.aReecrire}`);
  await p.close();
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
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
if (soucis.length > 0) Deno.exit(1);
