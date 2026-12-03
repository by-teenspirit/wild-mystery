// ════════════════════════════════════════════════════════════════════
//  outils/previsualisation.mjs — LA PRÉVISUALISATION ET LA REVUE
//
//      deno task previsualisation
//
//  « Prévisualisation & revue du sujet : améliore visuellement la
//  page, notamment il manque le fond blanc, le titre n'est pas à la
//  bonne typo + bonne couleur. Les arrondis. » — 3 décembre.
//
//  ── POURQUOI UN HARNAIS DE PLUS, À CÔTÉ DE `poster.mjs` ─────────────
//
//  `poster.mjs` monte le gabarit `posting_body`, celui qu'on publie.
//  Or ni la prévisualisation ni la revue n'en viennent : Forumactif les
//  sert depuis `posting_preview` et `posting_topic_review`, deux
//  gabarits qu'on ne modifie pas. Ce qu'on habille ici est donc du
//  balisage qu'on ne possède pas, et la seule façon honnête de le
//  tester est de monter CELUI QU'ELLE A RELEVÉ.
//
//  Le décor vient donc de son relevé du 3 décembre sur
//  `/post?t=1020&mode=reply`, réduit à ce qui porte du style.
//
//  ── ET LE DÉCOR DE MODERNBB N'EST PAS DÉCORATIF ────────────────────
//
//  Trois règles de sa feuille font tout le défaut : le `#f8f8f8` en dur
//  sur `.post`, le `#444` sur les titres, et les 211 px réservés à
//  droite de `.postbody`. Sans elles, ce harnais jugerait une page que
//  personne ne sert — exactement ce qui a laissé passer le vide sous
//  le cadre carré de la trainer card.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("../", import.meta.url).pathname;
const CSS = await Deno.readTextFile(R + "css/wild-mystery.css");
/*  LES JETONS VIVENT DANS LE PANNEAU D'ADMINISTRATION, pas dans la
    feuille : sans eux, chaque `var()` tombe sur son repli et on
    mesure des valeurs qui ne sont celles de personne. */
const JETONS = await Deno.readTextFile(R + "panneau-admin/jetons.css");

/*  CE QUE MODERNBB IMPOSE, relevé dans `17-ltr.css` et déjà consigné
    au § 1 de `css/05-sujet.css` et au § 12 de `css/02-socle.css`. */
const MODERNBB = `
  body { margin: 0; font: 13px "Segoe UI", sans-serif; }
  #main-content { padding: 0 }
  .post { background: #f8f8f8; color: #444 }
  .postbody { margin-right: 211px }
  .h3 {
    border-bottom: 1px solid #3793ff; color: #444;
    font-weight: bold; font-size: 13px; padding: 4px 0;
  }
  .panel { background: #f8f8f8 }
  .inner { padding: 10px }
  p.author { color: #444; font-size: 11px }
  a.mentiontag { background: #3793ff; color: #fff; padding: 0 2px }
`;

/*  ── LE RELEVÉ, RÉDUIT À CE QUI PORTE DU STYLE ─────────────────────

    Les trois cents lignes de sceditor et les cent treize options du
    sélecteur de forum ne sont pas ici : elles ont leurs propres
    harnais (`poster.mjs`, `petites-pieces.mjs`). Ce qui reste est la
    pile exacte de la page, dans son ordre. */
const PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700&family=Nunito+Sans:wght@400;600;700&display=swap">
<style>${MODERNBB}</style>
<style>${JETONS}</style>
<style>${CSS}
  body { background: var(--wm-fond-page, #eecfb5); padding: 24px }
  #main-content { max-width: 1000px; margin: 0 auto }
</style></head>
<body id="modernbb"><div id="main-content">
<form action="/post" method="post" name="post">
  <h1 class="page-title">Poster une réponse</h1>
  <div id="preview" class="post row2"><div class="inner">
    <span class="corners-top"><span></span></span>
    <div class="postbody">
      <div class="h3">Prévisualisation</div>
      <div class="content">
        <p class="wm-mj__titre">Apparition d'un nouveau pokémon</p>
        <p class="wm-mj__dit"><a href="/u4" class="mentiontag">@Jake Dalziel</a>, un nouveau pokémon est apparu.</p>
        <div class="wm-combat wm-combat--rencontre"><p class="wm-combat__surtitre">Rencontre</p>
        <p class="wm-combat__titre">Un Chartor sauvage apparaît.</p></div>
      </div>
    </div>
    <span class="corners-bottom"><span></span></span>
  </div></div>
  <hr />
  <div class="panel" id="postingbox"><div class="inner">
    <span class="corners-top"><span></span></span>
    <div class="h3">Poster une réponse</div>
    <fieldset class="fields1"><dl><dt><label>Titre du message</label></dt>
    <dd><input class="inputbox medium" type="text" name="subject" value="" /></dd></dl></fieldset>
    <span class="corners-bottom"><span></span></span>
  </div></div>
  <div class="panel row2"><div class="inner">
    <span class="corners-top"><span></span></span>
    <fieldset class="submit-buttons">
      <input class="button2" type="submit" name="preview" value="Prévisualiser" />
      <input class="button2 btn-post-draft" type="submit" name="draft" value="Brouillon" />
      <input class="button1" type="submit" name="post" value="Envoyer" />
    </fieldset>
    <span class="corners-bottom"><span></span></span>
  </div></div>
  <div class="h3 forum-hideable">Options</div>
  <div class="panel row3"><div class="inner">
    <span class="corners-top"><span></span></span>
    <fieldset class="fields1"><dl><dt><label for="m">Modifier le titre du sujet</label></dt>
    <dd><input type="text" class="inputbox medium" id="m" value="test" /></dd></dl></fieldset>
    <span class="corners-bottom"><span></span></span>
  </div></div>
</form>
<div class="h3">Revue du sujet</div>
<div class="post row1"><a name="15760"></a><div class="postbody"><h3></h3>
  <p class="author"><img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="icone" /> par
  <span class="group-2 usr_grp_clr" style="color:#808080"><strong>Maître du Jeu</strong></span> le Jeu 3 Déc 2026 - 9:05</p>
  <div class="content">
    <p class="wm-mj__titre">Fouille d'une zone</p>
    <p class="wm-mj__dit"><a href="/u4" class="mentiontag">@Jake Dalziel</a>, tu as trouvé quelque chose au sol !</p>
    <div class="wm-combat wm-combat--fouille"><p class="wm-combat__surtitre">Fouille</p>
    <p class="wm-combat__titre">Tu fouilles les Steppes Arides.</p></div>
  </div>
</div></div>
<div class="post row1"><a name="15759"></a><div class="postbody"><h3></h3>
  <p class="author">par <span class="group-4 usr_grp_clr" style="color:#46849C"><strong>Jake Dalziel</strong></span> le Jeu 3 Déc 2026 - 9:03</p>
  <div class="content">Je fouille les alentours, <a href="/u5" class="mentiontag">@Erin Kavanagh</a>.</div>
</div></div>
</div></body></html>`;

// ── les contrôles ───────────────────────────────────────────────────

let rate = 0;
function dire(quoi, bon, details) {
  console.log(`  ${bon ? "✓" : "✗"} ${quoi}`);
  if (!bon) {
    rate++;
    if (details !== undefined) console.log(`      ${details}`);
  }
}

/** Une couleur `rgb()` en trois nombres. */
function enTrois(c) {
  const m = /(\d+(?:\.\d+)?)[, ]+(\d+(?:\.\d+)?)[, ]+(\d+(?:\.\d+)?)/.exec(c ?? "");
  return m === null ? null : [+m[1], +m[2], +m[3]];
}

const nav = await ouvrirChromium(chromium);

for (const [ou, largeur] of [["sur un écran", 1100], ["à 390 px", 390]]) {
  console.log(`\n  ── ${ou} ──`);
  const p = await nav.newPage({ viewport: { width: largeur, height: 1000 } });
  await p.setContent(PAGE, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);

  const vu = await p.evaluate(() => {
    const g = (s) => getComputedStyle(document.querySelector(s));
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const jeton = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
    const titres = [...document.querySelectorAll("#preview .h3, #main-content > .h3")]
      .filter((e) => !e.classList.contains("forum-hideable"))
      .map((e) => {
        const s = getComputedStyle(e);
        return {
          texte: e.textContent.trim(),
          police: s.fontFamily,
          couleur: s.color,
          capitales: s.textTransform,
          filet: s.borderBottomWidth,
          taille: s.fontSize,
        };
      });
    const blocs = [...document.querySelectorAll('div.post:not([class*="post--"])')].map(
      (e) => {
        const s = getComputedStyle(e);
        return {
          fond: s.backgroundColor,
          rayon: parseFloat(s.borderTopLeftRadius),
          bord: s.borderTopWidth,
          padding: parseFloat(s.paddingLeft),
        };
      },
    );
    return {
      titres,
      blocs,
      jetonSurface: jeton("--wm-fond-surface"),
      jetonDoux: jeton("--wm-texte-doux"),
      //  LA RÉSERVE DE 211 PX : le corps doit aller jusqu'au bord
      //  droit de son bloc, à son rembourrage près.
      corpsAuBord: Math.round(
        r('div.post:not([class*="post--"]) .postbody').right -
          r('div.post:not([class*="post--"])').right,
      ),
      coins: getComputedStyle(document.querySelector("#preview .corners-top")).display,
      h3Vide: getComputedStyle(document.querySelector(".post.row1 .postbody > h3")).display,
      //  LA MENTION : fond du thème, et pas le bleu de Forumactif.
      //  TOUTE MENTION D'UN MESSAGE, et pas seulement celle du Maître
      //  du Jeu : « le tag ici s'affiche toujours en bleu », sur une
      //  fiche de présentation où la mention est dans un champ.
      mention: (() => {
        const s = g(".wm-mj__dit a.mentiontag");
        return { fond: s.backgroundColor, couleur: s.color, rayon: s.borderTopLeftRadius };
      })(),
      mentionOrdinaire: (() => {
        const s = g(".post.row1:last-of-type .content a.mentiontag");
        return { fond: s.backgroundColor, couleur: s.color };
      })(),
      //  LA PHRASE EST À LA TAILLE DU CORPS, et le titre au-dessus
      //  d'elle est en police d'accent.
      //  LA TAILLE DU CORPS SE LIT AU JETON, pas au parent : dans ce
      //  décor le parent porte encore le 13 px de ModernBB, alors que
      //  sur le forum c'est notre feuille qui donne sa taille au
      //  message. Le jeton est la même valeur des deux côtés.
      phrase: (() => {
        const s = g(".wm-mj__dit");
        return {
          taille: s.fontSize,
          tailleDuCorps: getComputedStyle(document.querySelector(".wm-combat__titre"))
            .fontSize,
          tailleAuJeton: jeton("--wm-taille-normal"),
          police: s.fontFamily,
          fond: s.backgroundColor,
        };
      })(),
      annonce: (() => {
        const s = g(".wm-mj__titre");
        return { police: s.fontFamily, couleur: s.color, taille: s.fontSize };
      })(),
      //  LES DEUX PANNEAUX NUS : les boutons et les options.
      panneaux: ["form .panel.row2", "form .panel.row3"].map((s) => {
        const c = g(s);
        return { fond: c.backgroundColor, rayon: parseFloat(c.borderTopLeftRadius) };
      }),
      //  ET LA PAGE NE DÉFILE PAS DE CÔTÉ.
      deborde: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

  //  ── LE FOND ────────────────────────────────────────────────────
  const surface = enTrois(vu.jetonSurface) ?? [255, 251, 247];
  dire(
    `les ${vu.blocs.length} blocs de la page portent la surface du thème, pas le #f8f8f8 de ModernBB`,
    vu.blocs.length === 3 &&
      vu.blocs.every((b) => {
        const f = enTrois(b.fond);
        return f !== null && f.every((v, i) => Math.abs(v - surface[i]) <= 2);
      }),
    JSON.stringify(vu.blocs.map((b) => b.fond)),
  );

  //  ── LES ARRONDIS ───────────────────────────────────────────────
  dire(
    "ils ont tous un rayon, un bord et un rembourrage",
    vu.blocs.every((b) => b.rayon >= 8 && b.bord !== "0px" && b.padding >= 12),
    JSON.stringify(vu.blocs),
  );
  dire(
    "les deux panneaux nus — les boutons et les options — en ont aussi",
    vu.panneaux.every((p) => p.rayon >= 8 && enTrois(p.fond) !== null),
    JSON.stringify(vu.panneaux),
  );

  //  ── LES TITRES ─────────────────────────────────────────────────
  const doux = enTrois(vu.jetonDoux) ?? [110, 87, 73];
  dire(
    "« Prévisualisation » et « Revue du sujet » sont l'étiquette du forum, pas le gras #444 de ModernBB",
    vu.titres.length === 2 &&
      vu.titres.every((t) =>
        t.police.includes("Nunito") &&
        t.capitales === "uppercase" &&
        t.filet === "0px" &&
        (() => {
          const c = enTrois(t.couleur);
          return c !== null && c.every((v, i) => Math.abs(v - doux[i]) <= 2);
        })()
      ),
    JSON.stringify(vu.titres),
  );

  //  ── LA RÉSERVE DE 211 PX, LES COINS, LE `h3` VIDE ──────────────
  dire(
    "le corps d'un message va jusqu'au bord de son bloc : les 211 px réservés par ModernBB sont rendus",
    Math.abs(vu.corpsAuBord) <= 20,
    `${vu.corpsAuBord} px entre le bord du corps et celui du bloc`,
  );
  dire(
    "les coins en images de ModernBB et le h3 vide de la revue n'occupent plus de place",
    vu.coins === "none" && vu.h3Vide === "none",
    `coins ${vu.coins}, h3 ${vu.h3Vide}`,
  );

  //  ── LE TAG, REDEVENU UNE PHRASE ────────────────────────────────
  //
  //  « Ne le mets pas en titre, laisse-le en normal, sans fond ou si
  //  tu as un fond, mets une couleur qui va avec le thème et où le
  //  texte est lisible. Le texte doit être à la même taille que tous
  //  les textes. » — les trois conditions, mesurées.
  dire(
    "la phrase du Maître du Jeu est à la taille du corps, dans la police du corps, sans fond",
    vu.phrase.taille === vu.phrase.tailleAuJeton &&
      vu.phrase.police.includes("Nunito") &&
      //  « SANS FOND » : la phrase laisse voir celui du message.
      /rgba\(0, 0, 0, 0\)|transparent/.test(vu.phrase.fond),
    JSON.stringify(vu.phrase),
  );
  dire(
    "et AUCUNE mention n'est plus sur le bleu de Forumactif, pas même dans un message ordinaire",
    [vu.mention, vu.mentionOrdinaire].every((m) => {
      const f = enTrois(m.fond);
      return f !== null && !(f[0] === 55 && f[1] === 147 && f[2] === 255);
    }),
    JSON.stringify([vu.mention, vu.mentionOrdinaire]),
  );
  dire(
    "le titre de l'annonce, lui, est en police d'accent au-dessus d'elle",
    vu.annonce.police.includes("Fraunces") && parseFloat(vu.annonce.taille) >= 15,
    JSON.stringify(vu.annonce),
  );

  dire("la page ne défile pas de côté", vu.deborde <= 0, `${vu.deborde} px de trop`);

  if (largeur === 1100) {
    await p.screenshot({ path: `${R}apercu-previsualisation.png`, fullPage: true });
    console.log("      apercu-previsualisation.png");
  }
  await p.close();
}

await nav.close();

if (rate > 0) {
  console.log(`\n  ${rate} contrôle(s) en échec.`);
  Deno.exit(1);
}
console.log("\n  Tout est vérifié.");
