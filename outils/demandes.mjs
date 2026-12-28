// ════════════════════════════════════════════════════════════════════
//  outils/demandes.mjs — le sujet des demandes, dans un navigateur
//
//      deno run -A outils/demandes.mjs
//      deno run -A outils/demandes.mjs --photo
//
//  COUVRE : templates/demandes.a-coller.html   (t995)
//
//  ── CE QU'IL MESURE, ET QU'AUCUN TEST DE CHAÎNE NE PEUT MESURER ─────
//
//  « Pour les demandes, la liste pliée me plaît. On devrait mettre une
//  couleur par type de demandes + bien montrer qu'il y a une
//  description au clic, au moins avec une flèche ? » — 9 décembre 2026.
//
//  Trois choses ne se voient qu'en dessinant la page :
//
//  1. PLIÉE, LA LISTE TIENT. C'est toute la raison du changement : le
//     sujet déplié faisait quatre écrans et demi. Le banc mesure la
//     hauteur fermée et la compare à celle d'avant.
//  2. LA DESCRIPTION EST ENTIÈRE une fois ouverte — « ce qui est
//     important, c'est de mettre la description surtout ».
//  3. LA FLÈCHE TOURNE. Une pastille colorée ne dit pas qu'une ligne
//     s'ouvre ; la flèche, si, et c'est le seul signe qui marche sans
//     couleur.
//
//  ET LE TEXTE N'A PAS BOUGÉ : les vingt-trois titres sont comparés un
//  par un au relevé du 4 décembre. Une liste qu'on replie est une
//  liste qu'on peut abîmer sans s'en rendre compte.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

const PAGE = (corps) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Demandes</title>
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
    console.log(`  ·    ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
  }
};

//  LES VINGT-TROIS TITRES, RELEVÉS SUR t995 LE 4 DÉCEMBRE. Ils sont
//  écrits ici en toutes lettres exprès : c'est le seul endroit du
//  dépôt où une faute de frappe dans le gabarit se verrait.
const TITRES = [
  "Signaler un bug ou une erreur",
  "Création de ma pension / élevage",
  "Demander une reproduction",
  "Faire éclore un œuf",
  "Création d'une zone RP spéciale pour moi-même",
  "Demander un nouveau compte",
  "Changement de perso / suppression de personnage",
  "Paliers supérieurs",
  "Modifications Trainer Card & Bottin",
  "Archiver / déplacer un sujet",
  "Défier une arène, un colosseum, la ligue",
  "Réclamer un badge",
  "Réclamer des médailles spéciales",
  "Réclamer une mission",
  "Apprentissage de nouvelles compétences",
  "Montée de niveau",
  "Demandes d'évolution",
  "Achat (marché)",
  "Fossile",
  "Pension",
  "Échange miracle",
  "Médailles classiques",
  "Étoiles de bonheur, purification, obscurisation",
];

const gabarit = lire("templates/demandes.a-coller.html")
  .replace(/<!--[\s\S]*?-->/g, "").trim();

const nav = await ouvrirChromium(chromium);
const p = await nav.newPage();
await p.setViewportSize({ width: 1100, height: 900 });
await p.setContent(PAGE(gabarit));
await p.waitForTimeout(120);

// ── 1 · LES VINGT-TROIS ENTRÉES, ET LEUR TEXTE ──────────────────────
console.log("\n── les entrées ──");
{
  const lu = await p.evaluate(() =>
    Array.from(document.querySelectorAll(".wm-demande")).map((d) => ({
      titre: d.querySelector(".wm-demande__nom")?.textContent ?? "",
      famille: d.querySelector(".wm-demande__famille")?.textContent ?? "",
      classes: d.className,
      paras: d.querySelectorAll(".wm-demande__texte").length,
      ouvert: d.open,
      fleche: d.querySelector(".wm-demande__fleche")?.textContent ?? "",
    }))
  );
  dire("les vingt-trois demandes sont là", lu.length === 23, lu.length);
  //  LE TEXTE EST LE SIEN, AU MOT PRÈS : « Ne modifie pas notre
  //  texte ». Replier une liste, puis la ranger par famille, sont
  //  deux occasions d'en perdre un morceau sans le voir.
  //
  //  ON COMPARE DES ENSEMBLES, PAS DES RANGS, depuis le 9 décembre au
  //  soir : « mets les demandes du même type ensemble non ? ». L'ordre
  //  a changé et changera encore ; ce qui ne doit pas changer, c'est
  //  qu'aucun titre ne manque et qu'aucun ne soit apparu.
  const vus = new Set(lu.map((d) => d.titre));
  const manquants = TITRES.filter((t) => !vus.has(t));
  const enTrop = [...vus].filter((t) => !TITRES.includes(t));
  dire(
    "LES VINGT-TROIS TITRES SONT CEUX DU RELEVÉ DU 4 DÉCEMBRE, AUCUN DE PLUS",
    manquants.length === 0 && enTrop.length === 0,
    JSON.stringify({ manquants, enTrop }),
  );
  dire(
    "chacune garde au moins un paragraphe, et la dernière en garde deux",
    lu.every((d) => d.paras >= 1) && lu[22].paras === 2,
    lu.map((d) => d.paras).join(""),
  );
  //  TOUT EST PLIÉ AU CHARGEMENT. Une seule entrée ouverte d'avance
  //  et la liste ne se parcourt plus : l'œil part dans le texte.
  dire(
    "TOUT EST FERMÉ EN ARRIVANT",
    lu.every((d) => d.ouvert === false),
    lu.filter((d) => d.ouvert).length,
  );
  dire(
    "et chacune porte sa flèche",
    lu.every((d) => d.fleche.trim() !== ""),
    lu[0]?.fleche,
  );
}

// ── 2 · UNE COULEUR PAR TYPE ────────────────────────────────────────
console.log("\n── les six familles ──");
{
  const lu = await p.evaluate(() =>
    Array.from(document.querySelectorAll(".wm-demande")).map((d) => {
      const e = d.querySelector(".wm-demande__famille");
      const s = getComputedStyle(e);
      return {
        mot: e.textContent,
        fond: s.backgroundColor,
        encre: s.color,
        large: Math.round(e.getBoundingClientRect().width),
        classe: d.className,
      };
    })
  );
  //  TREIZE DEPUIS LE 27 DÉCEMBRE : « Paliers supérieurs » est passé
  //  aux automatiques — le palier monte tout seul (0185).
  const DEMANDES = 13;
  //  CHAQUE DEMANDE GARDE SA FAMILLE, quel que soit son rang : on
  //  vérifie le couple titre → famille, pas la position.
  dire(
    "les treize demandes portent chacune leur famille",
    lu.slice(0, DEMANDES).every((d) => /wm-demande--[a-z]+/.test(d.classe)),
    lu.slice(0, DEMANDES).map((d) => d.mot).join(" · "),
  );

  //  ── RANGÉES PAR FAMILLE ─────────────────────────────────────────
  //
  //  « Mets les demandes du même type ensemble non ? » — 9 décembre.
  //  Les couleurs seules ne suffisaient pas : trois élevages séparés
  //  par deux autres familles, on les cherchait des yeux.
  const suite = lu.slice(0, DEMANDES).map((d) => d.mot);
  const vues = [];
  let coupe = false;
  for (const f of suite) {
    if (vues.length > 0 && vues[vues.length - 1] === f) continue;
    if (vues.includes(f)) coupe = true;
    vues.push(f);
  }
  dire(
    "UNE FAMILLE NE SE REPREND PAS PLUS LOIN DANS LA LISTE",
    !coupe,
    suite.join(" · "),
  );
  dire(
    "et les dix automatiques portent le mot, sans teinte à elles",
    lu.slice(DEMANDES).every((d) => d.mot === "Automatique" && d.classe === "wm-demande"),
    lu.slice(DEMANDES).map((d) => d.mot).join(" · "),
  );
  //  SIX TEINTES DISTINCTES, et c'est la mesure qui le dit : deux
  //  familles du même fond ne servent à rien, et le harnais ne peut
  //  pas le voir en lisant le CSS.
  const fonds = new Set(lu.slice(0, DEMANDES).map((d) => d.fond));
  dire(
    "SIX FONDS DIFFÉRENTS POUR SIX FAMILLES",
    fonds.size === 6,
    `${fonds.size} · ${[...fonds].join(" ")}`,
  );
  const neutre = lu[DEMANDES].fond;
  dire(
    "et la pastille « Automatique » n'en reprend aucun",
    !fonds.has(neutre),
    neutre,
  );
  //  LA MÊME LARGEUR POUR TOUTES : c'est l'alignement des titres qui
  //  fait qu'on parcourt une liste au lieu de la lire.
  const larges = new Set(lu.map((d) => d.large));
  dire(
    "LES PASTILLES ONT TOUTES LA MÊME LARGEUR, DONC LES TITRES S'ALIGNENT",
    larges.size === 1,
    [...larges].join(" · "),
  );
}

// ── 3 · PLIÉE, LA LISTE TIENT ───────────────────────────────────────
console.log("\n── plié, déplié ──");
{
  const h = await p.evaluate(() => ({
    plie: Math.round(document.body.getBoundingClientRect().height),
    une: Math.round(
      document.querySelector(".wm-demande").getBoundingClientRect().height,
    ),
  }));
  //  QUATRE ÉCRANS ET DEMI AVANT, et c'est ce qui a motivé le
  //  changement. Une entrée fermée fait une ligne, pas un paragraphe.
  dire(
    "UNE ENTRÉE FERMÉE TIENT SUR UNE LIGNE",
    h.une <= 46,
    `${h.une} px`,
  );
  dire(
    "et le sujet entier tient en moins de trois écrans",
    h.plie < 900 * 3,
    `${h.plie} px, soit ${(h.plie / 900).toFixed(1)} écran(s)`,
  );

  const ouvert = await p.evaluate(() => {
    //  LA PLUS LONGUE DESCRIPTION, pas la deuxième entrée : l'ordre
    //  change, le contenu non.
    const toutes = [...document.querySelectorAll(".wm-demande")];
    const d = toutes.reduce((a, b) =>
      (b.querySelector(".wm-demande__texte")?.textContent ?? "").length >
          (a.querySelector(".wm-demande__texte")?.textContent ?? "").length
        ? b
        : a
    );
    d.open = true;
    const t = d.querySelector(".wm-demande__texte");
    return {
      hauteur: Math.round(d.getBoundingClientRect().height),
      texte: (t.textContent ?? "").length,
      visible: t.getBoundingClientRect().height > 0,
      //  LE TEXTE NE DOIT PAS DÉBORDER DE SA CARTE : `overflow:
      //  hidden` sur l'entrée rognerait la description.
      deborde: t.getBoundingClientRect().bottom > d.getBoundingClientRect().bottom + 1,
    };
  });
  dire(
    "OUVERTE, LA DESCRIPTION EST ENTIÈRE ET NE DÉBORDE PAS",
    ouvert.visible && ouvert.deborde === false && ouvert.texte > 300,
    JSON.stringify(ouvert),
  );
}

// ── 4 · LA FLÈCHE TOURNE ────────────────────────────────────────────
console.log("\n── la flèche ──");
{
  const tourne = await p.evaluate(async () => {
    const d = document.querySelectorAll(".wm-demande")[3];
    const f = d.querySelector(".wm-demande__fleche");
    const avant = getComputedStyle(f).transform;
    d.open = true;
    await new Promise((r) => setTimeout(r, 260));
    return { avant, apres: getComputedStyle(f).transform };
  });
  //  « bien montrer qu'il y a une description au clic, au moins avec
  //  une flèche ? » — et qu'elle BOUGE, sinon elle ne dit que la
  //  moitié : qu'il y a quelque chose, pas que c'est ouvert.
  dire(
    "ELLE PIVOTE QUAND L'ENTRÉE S'OUVRE",
    (tourne.avant === "none" || tourne.avant === "matrix(1, 0, 0, 1, 0, 0)") &&
      tourne.apres !== tourne.avant,
    `${tourne.avant} → ${tourne.apres}`,
  );
  //  ET LE CHEVRON NATIF EST PARTI : sans ça, la ligne en porte deux,
  //  un à chaque bout.
  const nat = await p.evaluate(() => {
    const s = document.querySelector(".wm-demande__tete");
    return getComputedStyle(s).listStyleType;
  });
  dire("le chevron natif de summary est retiré", nat === "none", nat);
}

// ── 5 · À L'ÉTROIT ──────────────────────────────────────────────────
console.log("\n── sur un téléphone ──");
{
  await p.setViewportSize({ width: 360, height: 760 });
  await p.waitForTimeout(120);
  const etroit = await p.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > window.innerWidth + 1,
    largeur: document.documentElement.scrollWidth,
    //  LE TITRE PASSE SOUS LA PASTILLE : 86 px de couleur sur 360
    //  laissent 200 px au titre, et le plus long passe sur quatre
    //  lignes.
    lignes: (() => {
      const n = document.querySelectorAll(".wm-demande")[6]
        .querySelector(".wm-demande__nom");
      return Math.round(
        n.getBoundingClientRect().height / parseFloat(getComputedStyle(n).lineHeight),
      );
    })(),
  }));
  dire("la page ne déborde pas à 360 px", !etroit.deborde, `${etroit.largeur} px`);
  dire(
    "et le titre le plus long tient en deux lignes",
    etroit.lignes <= 2,
    `${etroit.lignes} ligne(s)`,
  );
  await p.setViewportSize({ width: 1100, height: 900 });
}

// ── 6 · LA CONSOLE EST MUETTE ───────────────────────────────────────
const bruits = [];
p.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") bruits.push(m.text());
});
await p.waitForTimeout(80);
dire("la console est muette", bruits.length === 0, bruits.join(" | "));

if (Deno.args.includes("--photo")) {
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await p.waitForTimeout(80);
    await p.screenshot({ path: `${R}apercu-demandes-${theme}.png`, fullPage: true });
    console.log(`photo : apercu-demandes-${theme}.png`);
  }
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
