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
//  5. (22 décembre, « la B ») CHAQUE BLOC A SON ÉTIQUETTE SUR LE BORD,
//     à cheval sur le filet du haut, et une couleur à lui.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

//  LE DOM DE FORUMACTIF, RECOPIÉ. Les `id` sont ceux que donne la
//  prévisualisation ; un message posté porte les mêmes classes.
//
//  REVU SUR t1001 LE 22 DÉCEMBRE, connecté, sur un message posté :
//  le code porte `class="hljs sql"`, le spoiler fermé porte
//  `hidden="until-found"` et l'ouvert ne l'a plus, le `dt` du hide a
//  `style="border: none;"`. La prévisualisation du 9 ne montrait rien
//  de tout ça.
const MESSAGE = `
<blockquote><div><cite>Maître du Jeu a écrit:</cite><br>Une citation sur deux lignes, pour voir comment elle respire.<br>La seconde ligne.</div></blockquote>
<blockquote><div>Une citation sans auteur, donc sans bande.</div></blockquote>
<dl class="codebox"><dt>Code:<span class="selectCode"><a href="#">Tout sélectionner</a></span></dt><dd><code class="hljs sql">&lt;div class="exemple"&gt;
  du code indenté, avec une ligne vraiment très longue pour voir si la page s'élargit ou si le bloc défile tout seul
&lt;/div&gt;</code></dd></dl>
<dl class="codebox spoiler"><dt style="cursor: pointer;" class="spoiler_title">Spoiler:</dt><dd><div class="spoiler_content" hidden="until-found">Ce qui est caché derrière le spoiler, en texte courant.</div></dd></dl>
<dl class="codebox spoiler" id="ouvert"><dt style="cursor: pointer;" class="spoiler_title">Spoiler:</dt><dd><div class="spoiler_content hidden">Celui-ci est ouvert.</div></dd></dl>
<dl class="codebox hidecode"><dt style="border: none;"></dt><dd>Ce qui est réservé à ceux qui ont répondu.</dd></dl>
<blockquote><div><cite>Quelqu'un a écrit:</cite><br>Une citation qui en contient une autre.<blockquote><div><cite>Un autre a écrit:</cite><br>La citation imbriquée.</div></blockquote></div></blockquote>
`;

const PAGE = (large) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Blocs</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>/* LA RÈGLE DE MODERNBB, relevée sur t1001 le 22 décembre : c'est
elle qui collait la dernière ligne au bord. Le banc la porte pour que
la nôtre ait à la battre, comme en vrai. */
code.hljs{margin:-6px 0 -18px!important}
/* LE FILIGRANE DE MODERNBB, relevé le même jour : une icône Ionicons
dans le ::before de chaque bloc, en haut à droite. */
blockquote::before,dl.codebox::before{content:"\\f271";position:absolute;top:8px;right:12px;font-size:40px;color:rgba(0,0,0,.1)}</style>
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

// ── 3 · L'ÉTIQUETTE DE CHACUN ───────────────────────────────────────
console.log("\n── les étiquettes ──");
{
  const lu = await p.evaluate(() => {
    const boite = (e) => e.getBoundingClientRect();
    const q = document.querySelector("blockquote");
    const cite = q.querySelector("cite");
    const code = document.querySelector("dl.codebox:not(.spoiler):not(.hidecode)");
    const sel = document.querySelector(".selectCode");
    const sp = document.querySelector("dl.spoiler:not(#ouvert)");
    const hi = document.querySelector("dl.hidecode");
    const dtHide = hi.querySelector(":scope > dt");
    const sansAuteur = document.querySelectorAll("blockquote")[1];
    //  « À CHEVAL » : le bord du haut de la carte passe entre le haut
    //  et le bas de l'étiquette.
    const aCheval = (etq, carte) => etq.top < carte.top && etq.bottom > carte.top;
    //  Les étiquettes du code et du spoiler sont des `::before` : on
    //  lit leur `top` calculé, pas leur boîte, qu'on n'a pas.
    const avant = (e) => getComputedStyle(e, "::before");
    return {
      citeACheval: aCheval(boite(cite), boite(q)),
      citeCapitales: getComputedStyle(cite).textTransform,
      citeStyle: getComputedStyle(cite).fontStyle,
      selACheval: aCheval(boite(sel), boite(code)),
      selDroite: Math.round(boite(code).right - boite(sel).right),
      selLargeur: Math.round(boite(sel).width),
      codeEtiquette: avant(code.querySelector(":scope > dt")).content,
      codeTop: avant(code.querySelector(":scope > dt")).top,
      spEtiquette: avant(sp.querySelector(".spoiler_title")).content,
      spTop: avant(sp.querySelector(".spoiler_title")).top,
      hideEtiquette: avant(dtHide).content,
      hideItalique: getComputedStyle(hi.querySelector(":scope > dd")).fontStyle,
      hideACheval: aCheval(boite(dtHide), boite(hi)),
      couleurs: [
        getComputedStyle(cite).backgroundColor,
        avant(code.querySelector(":scope > dt")).backgroundColor,
        avant(sp.querySelector(".spoiler_title")).backgroundColor,
        getComputedStyle(dtHide).backgroundColor,
      ],
      sansAuteurCite: sansAuteur.querySelector("cite") === null,
    };
  });
  dire(
    "L'AUTEUR EST UNE ÉTIQUETTE À CHEVAL SUR LE BORD, PAS UN BOUT DE PHRASE",
    lu.citeACheval && lu.citeStyle === "normal" && lu.citeCapitales === "uppercase",
    `${lu.citeACheval} · ${lu.citeStyle} · ${lu.citeCapitales}`,
  );
  dire(
    "le code et le spoiler ont leur étiquette sur le bord",
    lu.codeEtiquette.includes("Code") && lu.spEtiquette.includes("Spoiler") &&
      lu.codeTop === "-11px" && lu.spTop === "-11px",
    `${lu.codeEtiquette} ${lu.codeTop} · ${lu.spEtiquette} ${lu.spTop}`,
  );
  dire(
    "CHAQUE ÉTIQUETTE A SA COULEUR",
    new Set(lu.couleurs).size === 4,
    lu.couleurs.join(" · "),
  );
  //  Forumactif colle `.selectCode` au mot « Code: » — relevé tel quel
  //  le 9 décembre : « Code:CATCH IT ! » en un seul bloc.
  dire(
    "« TOUT SÉLECTIONNER » EST UN BOUTON, SUR LE BORD À DROITE",
    lu.selACheval && lu.selDroite >= 6 && lu.selDroite <= 20 && lu.selLargeur > 40,
    `${lu.selDroite} px du bord, ${lu.selLargeur} px de large`,
  );
  //  Le `dt` du bloc caché est VIDE : on lui écrit son étiquette.
  dire(
    "le bloc caché s'annonce, alors que son en-tête est vide",
    lu.hideEtiquette.includes("Hide") && lu.hideACheval,
    `${lu.hideEtiquette} · à cheval : ${lu.hideACheval}`,
  );
  //  « Ne mets pas automatiquement en italic en 'hide' » — 22 décembre.
  dire("le hide n'impose pas d'italique", lu.hideItalique === "normal", lu.hideItalique);
  dire("une citation sans auteur n'a pas d'étiquette", lu.sansAuteurCite);
  //  « y'a un truc en fond qui gène aussi » — 22 décembre.
  const filigranes = await p.evaluate(() =>
    [...document.querySelectorAll(".content blockquote, .content dl.codebox")]
      .map((e) => getComputedStyle(e, "::before").display)
      .filter((d) => d !== "none").length
  );
  dire("LE FILIGRANE DE MODERNBB NE PASSE PLUS DERRIÈRE LES BLOCS", filigranes === 0, `${filigranes} restant(s)`);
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
      hauteur: Math.round(ferme.getBoundingClientRect().height),
      boutonFond: getComputedStyle(ferme, "::after").backgroundColor,
      boutonTexte: getComputedStyle(ferme, "::after").color,
      dOuvert: getComputedStyle(ouvert, "::after").content,
    };
  });
  dire(
    "la ligne dit « Afficher », se clique, et fait 44 px",
    lu.fleche.includes("Afficher") && lu.curseur === "pointer" && lu.hauteur >= 44,
    `${lu.fleche} · ${lu.hauteur} px`,
  );
  //  « on voit mal le bouton pour afficher » — 22 décembre. Un mot en
  //  couleur au bout de la ligne ne suffisait pas : c'est un bouton plein.
  dire(
    "« AFFICHER » EST UN BOUTON PLEIN, PAS UN MOT EN COULEUR",
    lu.boutonFond !== "rgba(0, 0, 0, 0)" && lu.boutonFond !== lu.boutonTexte,
    `${lu.boutonTexte} sur ${lu.boutonFond}`,
  );
  //  LE PLI EST FAIT PAR LE SCRIPT DE FORUMACTIF, qui bascule un
  //  `display` en style en ligne. On ne sait pas d'avance s'il le pose
  //  sur le `dd` ou sur `.spoiler_content` : les deux sont visés, et
  //  le banc monte le cas `dd[style*="block"]` pour le vérifier.
  dire(
    "ET ELLE DIT « MASQUER » QUAND LE SPOILER EST OUVERT",
    lu.dOuvert.includes("Masquer"),
    `${lu.fleche} → ${lu.dOuvert}`,
  );
}

// ── 5 · LE CODE SE REPLIE SANS ÉLARGIR LA PAGE ──────────────────────
//
//  DEPUIS LE 18 DÉCEMBRE, le code se replie (`pre-wrap`) et défile en
//  hauteur. Ce banc mesurait encore l'ancien défilement horizontal, et
//  échouait pour ça : corrigé le 22 décembre.
console.log("\n── la ligne trop longue ──");
{
  for (const large of [820, 360]) {
    await p.setViewportSize({ width: large === 820 ? 900 : 380, height: 800 });
    await p.setContent(PAGE(large));
    await p.waitForTimeout(100);
    const lu = await p.evaluate(() => {
      const code = document.querySelector("dl.codebox:not(.spoiler):not(.hidecode) code");
      //  UN CODE COURT GARDE SA TAILLE, UN CODE LONG S'ARRÊTE ET DÉFILE.
      //  « la hauteur fixe, c'est que si le code est long » — 22 décembre.
      const court = code.getBoundingClientRect().height;
      const avant = code.textContent;
      code.textContent = Array.from({ length: 60 }, (_, i) => `ligne ${i + 1}`).join("\n");
      const long = code.getBoundingClientRect().height;
      const defile = code.scrollHeight > code.clientHeight;
      //  « le bloc est collé à la dernière ligne » — 22 décembre. On
      //  défile jusqu'en bas et on mesure l'air entre la dernière ligne
      //  et le bas de la carte.
      code.scrollTop = code.scrollHeight;
      const r = document.createRange();
      r.selectNodeContents(code);
      const lignes = r.getClientRects();
      const derniere = lignes[lignes.length - 1].bottom;
      const air = Math.round(code.closest("dl").getBoundingClientRect().bottom - derniere);
      code.textContent = avant;
      return {
        court: Math.round(court),
        long: Math.round(long),
        defile,
        air,
        pageDeborde: document.documentElement.scrollWidth > window.innerWidth + 1,
        codeDeborde: code.scrollWidth > code.clientWidth + 1,
        defileEnHauteur: getComputedStyle(code).overflowY,

      };
    });
    dire(
      `à ${large} px, la page ne s'élargit pas ; un code court garde sa taille, un long s'arrête et défile`,
      !lu.pageDeborde && !lu.codeDeborde && lu.defileEnHauteur === "auto" &&
        lu.court < 200 && lu.long === (large === 820 ? 320 : 260) && lu.defile &&
        lu.air >= 12,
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
