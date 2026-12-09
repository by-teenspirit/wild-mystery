// ════════════════════════════════════════════════════════════════════
//  outils/citations.mjs — citation, code, spoiler, caché
//
//      deno run -A outils/citations.mjs
//      deno run -A outils/citations.mjs --photo
//
//  COUVRE : css/45-citation-code-spoiler.css
//
//  ── LE BALISAGE VIENT DU FORUM, PAS DE MOI ──────────────────────────
//
//  Relevé le 9 décembre 2026 par la prévisualisation d'une réponse sur
//  mysteryinrhode : on tape les quatre BBCode, on clique
//  « Prévisualiser », Forumactif rend le vrai HTML, rien n'est posté.
//  Ce qui suit est ce qu'il rend, au nœud près — y compris le `dt` vide
//  du bloc caché et le « Code: » collé à `.selectCode`.
//
//  ── CE QUE LE BANC MESURE ──────────────────────────────────────────
//
//  1. LES QUATRE SE DISTINGUENT. Ils partagent `dl.codebox` : une règle
//     écrite pour le code attrape le spoiler et le caché, et leur texte
//     courant passe en mono. C'est le piège de ce fichier.
//  2. AUCUN N'A DE FILET À GAUCHE. « Ne mets pas un border à gauche. Ne
//     mets ça nulle part, ce n'est pas beau. »
//  3. LE CODE DÉFILE SANS ÉLARGIR LA PAGE.
//  4. « Tout sélectionner » est à droite, détaché du mot « Code ».
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

//  LE DOM DE FORUMACTIF, RECOPIÉ. Les `id` sont ceux que donne la
//  prévisualisation ; un message posté porte les mêmes classes.
const MESSAGE = `
<blockquote><div><cite>Maître du Jeu a écrit:</cite><br>Une citation sur deux lignes, pour voir comment elle respire.<br>La seconde ligne.</div></blockquote>
<blockquote><div>Une citation sans auteur, donc sans bande.</div></blockquote>
<dl class="codebox"><dt>Code:<span class="selectCode"><a href="#">Tout sélectionner</a></span></dt><dd><code>&lt;div class="exemple"&gt;
  du code indenté, avec une ligne vraiment très longue pour voir si la page s'élargit ou si le bloc défile tout seul
&lt;/div&gt;</code></dd></dl>
<dl class="codebox spoiler"><dt class="spoiler_title" style="cursor: pointer;">Spoiler:</dt><dd><div class="spoiler_content">Ce qui est caché derrière le spoiler, en texte courant.</div></dd></dl>
<dl class="codebox spoiler" id="ouvert"><dt class="spoiler_title" style="cursor: pointer;">Spoiler:</dt><dd style="display: block;"><div class="spoiler_content">Celui-ci est ouvert.</div></dd></dl>
<dl class="codebox hidecode"><dt></dt><dd>Ce qui est réservé à ceux qui ont répondu.</dd></dl>
<blockquote><div><cite>Quelqu'un a écrit:</cite><br>Une citation qui en contient une autre.<blockquote><div><cite>Un autre a écrit:</cite><br>La citation imbriquée.</div></blockquote></div></blockquote>
`;

const PAGE = (large) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Blocs</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}
.enveloppe{max-width:${large}px;margin:0 auto;padding:16px}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<div class="enveloppe"><div class="post row2"><div class="postbody"><div class="content">${MESSAGE}</div></div></div></div>
</div></div></body></html>`;

let passes = 0;
const soucis = [];
const dire = (quoi, ok, detail) => {
  if (ok) {
    passes += 1;
    console.log(`  ok   ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
  } else {
    soucis.push(quoi);
    console.log(`  ·    ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
  }
};

const nav = await ouvrirChromium(chromium);
const p = await nav.newPage();
await p.setViewportSize({ width: 900, height: 900 });
await p.setContent(PAGE(820));
await p.waitForTimeout(120);

// ── 1 · LES QUATRE SONT DES CARTES ──────────────────────────────────
console.log("\n── la famille ──");
{
  const lu = await p.evaluate(() => {
    const q = document.querySelector("blockquote");
    const code = document.querySelector("dl.codebox:not(.spoiler):not(.hidecode)");
    const sp = document.querySelector("dl.codebox.spoiler");
    const hi = document.querySelector("dl.codebox.hidecode");
    const d = (e) => {
      const s = getComputedStyle(e);
      return {
        rayon: s.borderTopLeftRadius,
        fond: s.backgroundColor,
        gauche: s.borderLeftWidth,
        haut: s.borderTopWidth,
      };
    };
    return { q: d(q), code: d(code), sp: d(sp), hi: d(hi), page: document.body.style.background };
  });
  const tous = [lu.q, lu.code, lu.sp, lu.hi];
  dire(
    "les quatre sont des cartes arrondies",
    tous.every((b) => b.rayon !== "0px"),
    tous.map((b) => b.rayon).join(" · "),
  );
  //  « Ne mets pas un border à gauche. Ne mets ça nulle part, ce n'est
  //  pas beau. » — 27 novembre. Le filet de gauche est le dessin par
  //  défaut d'une citation partout ailleurs : c'est exactement ce
  //  qu'il faut vérifier ici.
  dire(
    "AUCUN N'A DE FILET À GAUCHE PLUS ÉPAIS QUE SON CADRE",
    tous.every((b) => b.gauche === b.haut),
    tous.map((b) => `${b.gauche}/${b.haut}`).join(" · "),
  );
}

// ── 2 · LE PIÈGE DE `.codebox` PARTAGÉ ──────────────────────────────
console.log("\n── chacun le sien ──");
{
  const lu = await p.evaluate(() => {
    const mono = (e) => getComputedStyle(e).fontFamily.toLowerCase();
    return {
      code: mono(document.querySelector("dl.codebox:not(.spoiler):not(.hidecode) code")),
      spoiler: mono(document.querySelector(".spoiler_content")),
      cache: mono(document.querySelector("dl.hidecode > dd")),
      citation: mono(document.querySelector("blockquote > div")),
    };
  });
  const estMono = (f) => f.includes("mono") || f.includes("menlo");
  //  LES QUATRE PARTAGENT `dl.codebox` : une règle écrite pour le code
  //  attrape le spoiler et le caché, et leur texte courant devient du
  //  mono. C'est le piège de ce fichier, et il se mesure.
  dire(
    "SEUL LE CODE EST EN MONO",
    estMono(lu.code) && !estMono(lu.spoiler) && !estMono(lu.cache) &&
      !estMono(lu.citation),
    JSON.stringify(lu).slice(0, 150),
  );
}

// ── 3 · L'EN-TÊTE DE CHACUN ─────────────────────────────────────────
console.log("\n── les bandes ──");
{
  const lu = await p.evaluate(() => {
    const cite = document.querySelector("blockquote cite");
    const dtCode = document.querySelector("dl.codebox:not(.spoiler):not(.hidecode) > dt");
    const sel = document.querySelector(".selectCode");
    const dtHide = document.querySelector("dl.hidecode > dt");
    const sansAuteur = document.querySelectorAll("blockquote")[1];
    return {
      citeHaut: Math.round(cite.getBoundingClientRect().top),
      texteHaut: Math.round(
        cite.parentNode.getBoundingClientRect().top,
      ),
      citeCapitales: getComputedStyle(cite).textTransform,
      citeStyle: getComputedStyle(cite).fontStyle,
      selDroite: Math.round(
        dtCode.getBoundingClientRect().right - sel.getBoundingClientRect().right,
      ),
      selLargeur: Math.round(sel.getBoundingClientRect().width),
      hideEtiquette: getComputedStyle(dtHide, "::before").content,
      hideHauteur: Math.round(dtHide.getBoundingClientRect().height),
      sansAuteurCite: sansAuteur.querySelector("cite") === null,
    };
  });
  //  `cite` EST EN LIGNE par défaut, posé dans un `div` avec le texte
  //  juste après : sans `order`, il resterait au fil de la phrase.
  dire(
    "L'AUTEUR EST UNE BANDE EN TÊTE, PAS UN BOUT DE PHRASE",
    lu.citeHaut - lu.texteHaut <= 2 && lu.citeStyle === "normal" &&
      lu.citeCapitales === "uppercase",
    `${lu.citeHaut - lu.texteHaut} px · ${lu.citeStyle} · ${lu.citeCapitales}`,
  );
  //  Forumactif colle `.selectCode` au mot « Code: » — relevé tel quel
  //  le 9 décembre : « Code:CATCH IT ! » en un seul bloc.
  dire(
    "« TOUT SÉLECTIONNER » EST UN BOUTON, À DROITE DE LA BANDE",
    lu.selDroite >= 6 && lu.selDroite <= 20 && lu.selLargeur > 40,
    `${lu.selDroite} px du bord, ${lu.selLargeur} px de large`,
  );
  //  Le `dt` du bloc caché est VIDE : une bande de 8 px au-dessus d'un
  //  bloc ne veut rien dire, on lui écrit son étiquette.
  dire(
    "le bloc caché s'annonce, alors que son en-tête est vide",
    lu.hideEtiquette.includes("Réservé") && lu.hideHauteur > 14,
    `${lu.hideEtiquette} · ${lu.hideHauteur} px`,
  );
  dire("une citation sans auteur n'a pas de bande", lu.sansAuteurCite);
}

// ── 4 · LE SPOILER SE PLIE ──────────────────────────────────────────
console.log("\n── le spoiler ──");
{
  const lu = await p.evaluate(() => {
    const ferme = document.querySelector("dl.spoiler:not(#ouvert) .spoiler_title");
    const ouvert = document.querySelector("#ouvert .spoiler_title");
    return {
      fleche: getComputedStyle(ferme, "::after").content,
      curseur: getComputedStyle(ferme).cursor,
      tFerme: getComputedStyle(ferme, "::after").transform,
      tOuvert: getComputedStyle(ouvert, "::after").transform,
    };
  });
  dire("la ligne porte une flèche et se clique", lu.fleche.includes("▸") && lu.curseur === "pointer");
  //  LE PLI EST FAIT PAR LE SCRIPT DE FORUMACTIF, qui bascule un
  //  `display` en style en ligne. On ne sait pas d'avance s'il le pose
  //  sur le `dd` ou sur `.spoiler_content` : les deux sont visés, et
  //  le banc monte le cas `dd[style*="block"]` pour le vérifier.
  dire(
    "ET ELLE TOURNE QUAND LE SPOILER EST OUVERT",
    lu.tFerme !== lu.tOuvert && lu.tOuvert !== "none",
    `${lu.tFerme} → ${lu.tOuvert}`,
  );
}

// ── 5 · LE CODE DÉFILE SANS ÉLARGIR LA PAGE ─────────────────────────
console.log("\n── la ligne trop longue ──");
{
  for (const large of [820, 360]) {
    await p.setViewportSize({ width: large === 820 ? 900 : 380, height: 800 });
    await p.setContent(PAGE(large));
    await p.waitForTimeout(100);
    const lu = await p.evaluate(() => {
      const dd = document.querySelector("dl.codebox:not(.spoiler):not(.hidecode) > dd");
      return {
        pageDeborde: document.documentElement.scrollWidth > window.innerWidth + 1,
        ddDefile: dd.scrollWidth > dd.clientWidth,
        ddOverflow: getComputedStyle(dd).overflowX,
      };
    });
    dire(
      `à ${large} px, la page ne s'élargit pas et c'est le bloc qui défile`,
      !lu.pageDeborde && lu.ddDefile && lu.ddOverflow === "auto",
      JSON.stringify(lu),
    );
  }
  await p.setViewportSize({ width: 900, height: 900 });
  await p.setContent(PAGE(820));
  await p.waitForTimeout(100);
}

// ── 6 · LES DEUX THÈMES ─────────────────────────────────────────────
console.log("\n── clair et sombre ──");
{
  const lu = await p.evaluate(() => {
    const mesure = () => {
      const q = document.querySelector("blockquote");
      const dt = document.querySelector("dl.codebox > dt");
      return {
        fond: getComputedStyle(q).backgroundColor,
        texte: getComputedStyle(q.querySelector("div")).color,
        bande: getComputedStyle(dt).backgroundColor,
      };
    };
    const clair = mesure();
    document.body.classList.add("wm-sombre");
    const sombre = mesure();
    document.body.classList.remove("wm-sombre");
    return { clair, sombre };
  });
  //  ModernBB peint ces blocs en gris EN DUR, dans les deux thèmes —
  //  même piège que les messages (§ 05.1). Si le fond ne bouge pas
  //  d'un thème à l'autre, c'est que le sien est passé devant.
  dire(
    "LE FOND SUIT LE THÈME, IL N'EST PAS FIGÉ",
    lu.clair.fond !== lu.sombre.fond && lu.clair.texte !== lu.sombre.texte,
    `${lu.clair.fond} → ${lu.sombre.fond}`,
  );
}

if (Deno.args.includes("--photo")) {
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await p.waitForTimeout(80);
    await p.screenshot({ path: `${R}apercu-blocs-${theme}.png`, fullPage: true });
    console.log(`photo : apercu-blocs-${theme}.png`);
  }
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
