// ════════════════════════════════════════════════════════════════════
//  outils/sprites-nets.mjs — les sprites à une échelle nette
//
//      deno run -A outils/sprites-nets.mjs
//
//  COUVRE : src/adaptateurs/navigateur/module-sprites-nets.ts
//           (la règle pure est dans src/navigateur/sprite-net.test.ts)
//           src/adaptateurs/navigateur/module-style-des-sprites.ts
//           (la règle pure est dans src/navigateur/style-des-sprites.test.ts)
//           et le choix du style dans le panneau de confort
//
//  « tu peux regarder les sprites pour améliorer leur affichage partout
//  sur le forum et qu'ils ne soient pas pixellisés ? » puis « ultra
//  soleil recadré » — 22 décembre.
//
//  ── CE QUE LE BANC MESURE ──────────────────────────────────────────
//
//  1. Un sprite n'est jamais affiché à une échelle bâtarde (59 %, 1,7) :
//     ×1, ×2… ou ½, ⅓.
//  2. `pixelated` n'est posé que quand c'est sans perte : ½ sur un écran
//     Retina oui, sur un écran ordinaire non.
//  3. LA CASE NE BOUGE PAS : la boîte de l'image garde la taille que le
//     CSS lui donnait.
//  4. Un sprite posé au sol (`object-position: bottom`) reste au sol.
//  5. La marge que le CSS donnait à l'image est gardée.
//  6. Une image cachée au chargement est réglée quand elle apparaît.
//  7. Ce qui n'est pas un sprite (un avatar) n'est pas touché.
//
//  Les sprites sont les VRAIS fichiers recadrés du dépôt, servis à
//  l'adresse de GitHub Pages par une route : le module reconnaît un
//  sprite à son adresse, et le banc doit lui montrer la vraie.
// ════════════════════════════════════════════════════════════════════

import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const PAGES = "https://by-teenspirit.github.io/wild-mystery/";

//  LE MODULE SEUL, empaqueté comme le seront les scripts du forum.
const dossier = mkdtempSync(join(tmpdir(), "sprites-nets-"));
const entree = join(dossier, "entree.ts");
writeFileSync(
  entree,
  `import { poserLesSpritesNets } from "${R}src/adaptateurs/navigateur/module-sprites-nets.ts";\n` +
    `poserLesSpritesNets(document);\n`,
);
const sortie = join(dossier, "module.js");
const fait = await new Deno.Command("deno", {
  args: ["bundle", "--platform", "browser", "--format", "iife", "-o", sortie, entree],
  cwd: R,
}).output();
if (!fait.success) {
  console.log(new TextDecoder().decode(fait.stderr));
  Deno.exit(1);
}
const MODULE = readFileSync(sortie, "utf8");

const sprite = (n) => `${PAGES}assets/sprites-figes/forum/${n}.png`;

const PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{margin:0;padding:20px;font:14px system-ui}
.case{display:inline-flex;margin:8px;background:#eee}
.case img{width:56px;height:56px;object-fit:scale-down}
#sol img{width:96px;height:96px;object-fit:scale-down;object-position:bottom}
#marge img{width:56px;height:56px;padding:6px;box-sizing:border-box;object-fit:scale-down}
#ptera img{width:56px;height:56px;object-fit:scale-down}
#avatar img{width:56px;height:56px;object-fit:cover}
</style></head><body>
<div class="case" id="absol"><img src="${sprite(359)}" alt=""></div>
<div class="case" id="sol"><img src="${sprite(436)}" alt=""></div>
<div class="case" id="marge"><img src="${sprite(25)}" alt=""></div>
<div class="case" id="ptera"><img src="${sprite(142)}" alt=""></div>
<div id="plie" hidden><div class="case"><img src="${sprite(6)}" alt=""></div></div>
<div class="case" id="avatar"><img src="${PAGES}img/accueil/mascotte.png" alt=""></div>
<script>${MODULE}</script>
</body></html>`;

let passes = 0;
const soucis = [];
const dire = (quoi, ok, detail) => {
  if (ok) passes += 1;
  else soucis.push(quoi);
  console.log(`  ${ok ? "ok  " : "·   "} ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
};

const nav = await ouvrirChromium(chromium);

for (const densite of [2, 1]) {
  console.log(`\n── écran de densité ${densite} ──`);
  const ctx = await nav.newContext({
    deviceScaleFactor: densite,
    viewport: { width: 700, height: 500 },
  });
  const p = await ctx.newPage();
  await p.route(`${PAGES}**`, (route) => {
    const chemin = new URL(route.request().url()).pathname.replace("/wild-mystery/", "");
    route.fulfill({ body: readFileSync(R + chemin), contentType: "image/png" });
  });
  await p.setContent(PAGE);
  await p.waitForFunction(() => [...document.images].every((i) => i.complete));
  await p.waitForTimeout(100);

  const lire = () =>
    p.evaluate(() => {
      const un = (sel) => {
        const img = document.querySelector(`${sel} img`);
        const s = getComputedStyle(img);
        const pad = ["Top", "Right", "Bottom", "Left"].map((c) => parseFloat(s[`padding${c}`]));
        return {
          boite: [img.offsetWidth, img.offsetHeight],
          dessin: [img.offsetWidth - pad[1] - pad[3], img.offsetHeight - pad[0] - pad[2]],
          nat: [img.naturalWidth, img.naturalHeight],
          pad,
          rendu: s.imageRendering,
          echelle: img.dataset.wmSpriteNet ?? null,
        };
      };
      return {
        absol: un("#absol"),
        sol: un("#sol"),
        marge: un("#marge"),
        ptera: un("#ptera"),
        plie: un("#plie"),
        avatar: un("#avatar"),
      };
    });

  let vu = await lire();
  const echelle = (v) => v.dessin[0] / v.nat[0];

  //  NET OU LISSÉ, JAMAIS LES DEUX À MOITIÉ : soit chaque pixel tombe sur
  //  un nombre entier de pixels de l'écran et l'image est `pixelated`,
  //  soit c'est une réduction légère, gardée lissée (voir la règle du
  //  quart dans sprite-net.ts). Un agrandissement n'est JAMAIS bâtard.
  const juste = (k) => {
    const e = echelle(vu[k]);
    const nette = Math.abs(e * densite - Math.round(e * densite)) < 0.02;
    return (nette && vu[k].rendu === "pixelated") || (e < 1 && vu[k].rendu !== "pixelated");
  };
  dire(
    "NET ET `pixelated`, OU RÉDUIT ET LISSÉ — jamais agrandi de travers",
    ["absol", "sol", "marge", "ptera"].every(juste),
    ["absol", "sol", "marge", "ptera"].map((k) =>
      `${k} ${echelle(vu[k]).toFixed(2)} ${vu[k].rendu}`
    )
      .join(" · "),
  );
  dire(
    "les proportions sont gardées",
    ["absol", "sol", "marge", "ptera"].every((k) =>
      Math.abs(vu[k].dessin[0] / vu[k].dessin[1] - vu[k].nat[0] / vu[k].nat[1]) < 0.03
    ),
  );
  dire(
    "LA CASE NE BOUGE PAS",
    vu.absol.boite.join() === "56,56" && vu.sol.boite.join() === "96,96" &&
      vu.marge.boite.join() === "56,56" && vu.ptera.boite.join() === "56,56",
    ["absol", "sol", "marge", "ptera"].map((k) => vu[k].boite.join("×")).join(" · "),
  );
  //  « Vérifie partout qu'ils ne sont agrandis nulle part » — 22 décembre.
  dire(
    "JAMAIS AGRANDI : un petit sprite dans une grande case reste à sa taille",
    vu.sol.echelle === "1" && vu.sol.dessin.join() === vu.sol.nat.join(),
    `${vu.sol.nat.join("×")} → ${vu.sol.dessin.join("×")}`,
  );
  dire(
    "AUCUN SPRITE DE LA PAGE N'EST PEINT PLUS GRAND QUE SON IMAGE",
    ["absol", "sol", "marge", "ptera", "plie"].every((k) =>
      vu[k].dessin[0] === 0 || vu[k].dessin[0] <= vu[k].nat[0] + 0.5
    ),
    ["absol", "sol", "marge", "ptera"].map((k) => `${k} ${echelle(vu[k]).toFixed(2)}`).join(
      " · ",
    ),
  );
  dire(
    "UN SPRITE POSÉ AU SOL Y RESTE",
    vu.sol.pad[2] === 0 && vu.sol.pad[0] > 0,
    `haut ${vu.sol.pad[0]} · bas ${vu.sol.pad[2]}`,
  );
  dire(
    "LA MARGE DU CSS EST GARDÉE",
    vu.marge.pad.every((x) => x >= 6),
    vu.marge.pad.join(" "),
  );
  dire(
    densite === 2
      ? "½ EST NET SUR UN ÉCRAN RETINA : `pixelated`"
      : "½ N'EST PAS NET SUR UN ÉCRAN ORDINAIRE : lissage gardé",
    densite === 2 ? vu.absol.rendu === "pixelated" : vu.absol.rendu !== "pixelated",
    `${vu.absol.echelle} · ${vu.absol.rendu}`,
  );
  dire("×1 est net partout", vu.sol.rendu === "pixelated", vu.sol.rendu);
  dire("un avatar n'est pas un sprite : on n'y touche pas", vu.avatar.echelle === null);
  dire("une image cachée attend d'avoir une case", vu.plie.echelle === null);

  //  UN ONGLET FERMÉ, comme ceux du carnet : `hidden`, donc
  //  `display: none` et aucune case à mesurer.
  await p.evaluate(() => {
    document.getElementById("plie").hidden = false;
  });
  await p.waitForTimeout(150);
  vu = await lire();
  dire(
    "ET ELLE EST RÉGLÉE QUAND ELLE APPARAÎT",
    vu.plie.echelle !== null && juste("plie"),
    `${vu.plie.echelle} · ${vu.plie.dessin.join("×")}`,
  );
  await ctx.close();
}

// ════════════════════════════════════════════════════════════════════
//  LE STYLE CHOISI PAR LE JOUEUR, sur toute la page
//
//  « j'aimerai laisser la possibilité aux joueurs de choisir la version
//  des sprites qu'ils veulent afficher (et d'avoir un aperçu avec un
//  pokémon), pour tout le forum » — 22 décembre.
// ════════════════════════════════════════════════════════════════════

const entree2 = join(dossier, "entree-style.ts");
writeFileSync(
  entree2,
  [
    `import { poserLesSpritesNets } from "${R}src/adaptateurs/navigateur/module-sprites-nets.ts";`,
    `import { poserLeStyleDesSprites } from "${R}src/adaptateurs/navigateur/module-style-des-sprites.ts";`,
    `import { poserLAccessibilite } from "${R}src/adaptateurs/navigateur/module-confort.ts";`,
    `import { racineDesDonnees, adresseDuScript } from "${R}src/adaptateurs/navigateur/catalogue.ts";`,
    `import { Preferences } from "${R}src/navigateur/preferences.ts";`,
    `import { StockageLocal } from "${R}src/adaptateurs/navigateur/stockage.ts";`,
    `const prefs = new Preferences(new StockageLocal());`,
    `import { poserLeCoinQuiSuit } from "${R}src/adaptateurs/navigateur/module-mon-coin.ts";`,
    `import { blocDesSprites } from "${R}src/adaptateurs/navigateur/choix-des-sprites.ts";`,
    `poserLAccessibilite(document, prefs);`,
    //  MON COIN, COMME DANS \`js/wild-mystery.ts\` : sans carnet (pas de
    //  base ici), Favoris et Notes invitent à l'ouvrir ; l'onglet
    //  « Sprites », lui, n'a besoin que du navigateur.
    `const depot = racineDesDonnees(adresseDuScript(document))?.replace(/data\\/$/, "") ?? null;`,
    `poserLeCoinQuiSuit(document, async () => null, () => depot === null ? null : blocDesSprites(document, prefs, depot, { deplie: true }).bloc);`,
    `poserLesSpritesNets(document);`,
    `poserLeStyleDesSprites(document, prefs, racineDesDonnees(adresseDuScript(document)));`,
  ].join("\n"),
);
const sortie2 = join(dossier, "style.js");
const fait2 = await new Deno.Command("deno", {
  args: ["bundle", "--platform", "browser", "--format", "iife", "-o", sortie2, entree2],
  cwd: R,
}).output();
if (!fait2.success) {
  console.log(new TextDecoder().decode(fait2.stderr));
  Deno.exit(1);
}
const STYLE = readFileSync(sortie2, "utf8");

const CARTE = JSON.parse(readFileSync(R + "data/sprites-couverture.json", "utf8"));
const BASE = CARTE.base;
const fige = (style, n) => `${PAGES}assets/sprites-figes/${style}/${n}.png`;
const fin = (a, n) => a.split("/").slice(-n).join("/");

//  CE QUE LA PAGE MONTRE, écrit comme les modules l'écrivent : un figé
//  du forum (pension, équipe), un gif d'Ultra-Soleil (une zone), un
//  chromatique, un objet, un avatar.
const PAGE2 = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
body{margin:0;padding:20px;font:14px system-ui}
#modernbb > img{width:56px;height:56px;object-fit:scale-down}
</style></head><body id="modernbb">
<div class="wm-coin"></div>
<img id="fige" src="${fige("forum", 133)}" alt="">
<img id="anime" src="${BASE}/versions/generation-vii/ultra-sun-ultra-moon/25.gif" alt="">
<img id="brillant" src="${fige("forum-chromatique", 133)}" alt="">
<img id="objet" src="https://raw.githubusercontent.com/PokeAPI/sprites/x/sprites/items/potion.png" alt="">
<img id="avatar" src="${PAGES}img/accueil/mascotte.png" alt="">
<script src="${PAGES}js/wild-mystery.js"></script>
<script>${STYLE}</script>
</body></html>`;

const PNG = readFileSync(R + "assets/sprites-figes/forum/25.png");

for (const mouvement of ["normal", "réduit"]) {
  console.log(`\n── le style des sprites, mouvement ${mouvement} ──`);
  const ctx = await nav.newContext({
    deviceScaleFactor: 2,
    viewport: { width: 700, height: 600 },
    reducedMotion: mouvement === "réduit" ? "reduce" : "no-preference",
  });
  const p = await ctx.newPage();
  const cartes = [];
  await p.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.href === `${PAGES}banc.html`) {
      return route.fulfill({ body: PAGE2, contentType: "text/html" });
    }
    if (u.href === `${PAGES}js/wild-mystery.js`) {
      return route.fulfill({ body: "", contentType: "text/javascript" });
    }
    if (u.pathname.endsWith("/data/sprites-couverture.json")) {
      cartes.push(u.href);
      return route.fulfill({
        body: readFileSync(R + "data/sprites-couverture.json"),
        contentType: "application/json",
      });
    }
    if (u.href.startsWith(PAGES)) {
      try {
        return route.fulfill({
          body: readFileSync(R + u.pathname.replace("/wild-mystery/", "")),
          contentType: "image/png",
        });
      } catch {
        return route.fulfill({ status: 404, body: "" });
      }
    }
    //  PokeAPI : une image quelconque suffit, c'est l'ADRESSE qu'on mesure.
    return route.fulfill({ body: PNG, contentType: "image/png" });
  });
  await p.goto(`${PAGES}banc.html`);
  await p.waitForTimeout(200);

  const src = () =>
    p.evaluate(() =>
      Object.fromEntries(
        ["fige", "anime", "brillant", "objet", "avatar"].map((
          id,
        ) => [id, document.getElementById(id).getAttribute("src")]),
      )
    );
  const attendre = (motif) =>
    p.waitForFunction(
      (m) => new RegExp(m).test(document.getElementById("fige").getAttribute("src")),
      motif,
      { timeout: 3000 },
    ).catch(() => {});
  const avant = await src();
  const ouvrirLesSprites = async () => {
    await p.click(".wm-suit__bouton");
    await p.click('.wm-suit__onglet:has-text("Sprites")');
  };

  //  SOUS « MOINS DE MOUVEMENT », LA CARTE EST CHARGÉE (22 décembre) :
  //  elle sert à figer les gifs que Forumactif pose lui-même dans les
  //  zones et les messages. Sinon, rien à charger.
  dire(
    mouvement === "normal"
      ? "PAR DÉFAUT, LE STYLE DU FORUM, ET AUCUNE CARTE CHARGÉE"
      : "MOINS DE MOUVEMENT : la carte est chargée, pour figer les gifs du forum",
    mouvement === "normal" ? cartes.length === 0 : cartes.length === 1,
    `${cartes.length} requête(s)`,
  );

  //  LE CHOIX EST DANS MON COIN depuis le 26 décembre : « comme c'est un
  //  choix personnel, pas trop lié à l'accessibilité ».
  await p.click(".wm-confort__bouton");
  const dansLeConfort = await p.evaluate(() =>
    document.querySelector(".wm-confort__panneau .wm-confort__styles") !== null
  );
  dire("LE PANNEAU DE CONFORT NE PROPOSE PLUS LES SPRITES", !dansLeConfort);
  await ouvrirLesSprites();
  const onglets = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-suit__onglet")].map((b) => b.textContent)
  );
  dire(
    "MON COIN A UN TROISIÈME ONGLET, « SPRITES »",
    onglets.join() === "Favoris,Notes,Sprites",
    onglets.join(),
  );
  const panneau = await p.evaluate(() => {
    const radios = [...document.querySelectorAll('.wm-confort__styles [role="radio"]')];
    return {
      groupe: document.querySelector(".wm-confort__styles")?.getAttribute("role"),
      radios: radios.map((
        r,
      ) => [r.dataset.wmStyle, r.getAttribute("aria-checked"), r.tabIndex]),
      apercus: radios.map((r) => r.querySelector("img").getAttribute("src")),
      repli: document.querySelector(".wm-confort__repli")?.textContent ?? "",
    };
  });
  const forum = panneau.radios.findIndex((r) => r[0] === "forum");
  dire(
    "LE PANNEAU PROPOSE LES DIX STYLES, en groupe radio, le forum coché",
    panneau.groupe === "radiogroup" && panneau.radios.length === 10 &&
      panneau.radios[forum].join() === "forum,true,0" &&
      panneau.radios.filter((r) => r[1] === "true").length === 1,
    JSON.stringify(panneau.radios),
  );
  const bouge = mouvement === "normal";
  dire(
    bouge
      ? "CHAQUE STYLE A SON APERÇU ANIMÉ, du même Pokémon"
      : "MOINS DE MOUVEMENT : les aperçus sont figés",
    new Set(panneau.apercus).size === 10 &&
      panneau.apercus.every((a) => a.includes("/assets/apercus/")) &&
      (bouge
        ? panneau.apercus[forum].endsWith("apercus/forum-anime.gif")
        : panneau.apercus[forum].endsWith("apercus/forum-fige.png")),
    panneau.apercus.map((a) => fin(a, 2)).join(" · "),
  );
  //  « informe le joueur que pour certaines générations, quand un style
  //  n'a pas un Pokémon, il prend le sprite de la génération suivante »
  dire(
    "LE PANNEAU DIT CE QUE FAIT LE REPLI",
    panneau.repli.includes("il prend le sprite de la génération suivante"),
  );

  await p.click('[data-wm-style="retro"]');
  await attendre("/retro/");
  let apres = await src();
  dire(
    "UN CLIC SUR NOIR ET BLANC : le figé passe en Noir et Blanc",
    apres.fige === fige("retro", 133),
    fin(apres.fige, 2),
  );
  dire(
    bouge
      ? "L'ANIMÉ RESTE ANIMÉ, dans le nouveau style"
      : "MOINS DE MOUVEMENT : l'animé devient figé",
    bouge
      ? apres.anime === `${BASE}/versions/generation-v/black-white/animated/25.gif`
      : apres.anime === fige("retro", 25),
    fin(apres.anime, 3),
  );
  dire(
    "LE CHROMATIQUE, L'OBJET ET L'AVATAR NE BOUGENT PAS",
    apres.brillant === avant.brillant && apres.objet === avant.objet &&
      apres.avatar === avant.avatar,
  );
  dire("la carte n'est chargée qu'une fois", cartes.length === 1, `${cartes.length}`);
  const apercus2 = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-confort__apercu")].map((i) => i.getAttribute("src"))
  );
  dire("LES APERÇUS GARDENT CHACUN LEUR STYLE", apercus2.join() === panneau.apercus.join());

  //  UN MODULE REPEINT UNE IMAGE pendant que le style est choisi.
  await p.evaluate((a) => {
    document.getElementById("fige").setAttribute("src", a);
  }, fige("forum", 359));
  await attendre("/retro/359");
  apres = await src();
  dire(
    "UNE IMAGE REPEINTE PAR UN MODULE SUIT LE STYLE",
    apres.fige === fige("retro", 359),
    fin(apres.fige, 2),
  );

  await p.focus('[data-wm-style="retro"]');
  await p.keyboard.press("ArrowRight");
  await attendre("/gen6/|/versions/");
  const clavier = await p.evaluate(() => ({
    choisi: document.querySelector('.wm-confort__styles [role="radio"][aria-checked="true"]')
      ?.dataset.wmStyle,
    focus: document.activeElement?.dataset?.wmStyle,
  }));
  apres = await src();
  const gba = CARTE.styles["gen6"].especes["359"].fige;
  dire(
    "AU CLAVIER, la flèche passe à X / Y, et le focus suit",
    clavier.choisi === "gen6" && clavier.focus === "gen6" &&
      apres.fige === (gba.startsWith("assets/") ? `${PAGES}${gba}` : `${BASE}/${gba}`),
    `${JSON.stringify(clavier)} · ${fin(apres.fige, 3)}`,
  );

  await p.click('[data-wm-style="forum"]');
  await attendre("/forum/359");
  apres = await src();
  dire(
    "RETOUR AU STYLE DU FORUM, sans recharger",
    //  SOUS « MOINS DE MOUVEMENT », l'animé revient FIGÉ : la demande du
    //  joueur vaut aussi pour le style du forum.
    apres.fige === fige("forum", 359) &&
      apres.anime === (bouge ? avant.anime : fige("forum", 25)),
    fin(apres.fige, 2),
  );

  await p.click('[data-wm-style="retro"]');
  await p.reload();
  await attendre("/retro/");
  apres = await src();
  //  Mon coin se remplit au premier clic : on le rouvre pour lire la case.
  await ouvrirLesSprites();
  const coche = await p.evaluate(() =>
    document.querySelector('.wm-confort__styles [role="radio"][aria-checked="true"]')?.dataset
      .wmStyle
  );
  dire(
    "LE CHOIX EST GARDÉ D'UNE PAGE À L'AUTRE",
    apres.fige === fige("retro", 133) && coche === "retro",
    `${coche} · ${fin(apres.fige, 2)}`,
  );

  //  « RÉDUIRE LES ANIMATIONS » FIGE LES SPRITES (22 décembre), même au
  //  style du forum, sans recharger — et les décocher les rend animés.
  if (bouge) {
    //  Mon coin est déjà ouvert sur « Sprites » (relu plus haut).
    await p.click('[data-wm-style="forum"]');
    await attendre("/forum/");
    const gel = async (oui) => {
      await p.evaluate((oui) => {
        document.body.classList.toggle("wm-sans-animation", oui);
        document.dispatchEvent(new CustomEvent("wm:style-des-sprites"));
      }, oui);
      await p.waitForFunction(
        (oui) =>
          /sprites-figes\/forum\/25\.png$/.test(
            document.getElementById("anime").getAttribute("src"),
          ) === oui,
        oui,
        { timeout: 3000 },
      ).catch(() => {});
      return await p.evaluate(() => ({
        anime: document.getElementById("anime").getAttribute("src"),
        apercu: document.querySelector('[data-wm-style="forum"] img').getAttribute("src"),
      }));
    };
    const fige1 = await gel(true);
    dire(
      "« RÉDUIRE LES ANIMATIONS » FIGE LE SPRITE ANIMÉ ET L'APERÇU, au style du forum",
      fige1.anime === fige("forum", 25) && fige1.apercu.endsWith("apercus/forum-fige.png"),
      `${fin(fige1.anime, 2)} · ${fin(fige1.apercu, 1)}`,
    );
    const anime1 = await gel(false);
    dire(
      "et le décocher le rend animé",
      anime1.anime === avant.anime && anime1.apercu.endsWith("apercus/forum-anime.gif"),
      `${fin(anime1.anime, 3)} · ${fin(anime1.apercu, 1)}`,
    );
  }
  await ctx.close();
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
