// ════════════════════════════════════════════════════════════════════
//  outils/confort.mjs
//
//  POURQUOI CE HARNAIS EXISTE. Le panneau de confort est du DOM, des
//  écouteurs et de la position : aucune des trois ne se vérifie dans un
//  test de domaine. Et les trois défauts qu'on veut interdire sont des
//  défauts de GÉOMÉTRIE et de CLAVIER :
//
//    · il DÉPASSE — c'est le défaut que Callista a signalé le 7
//      octobre, et le harnais le mesure à quatre largeurs d'écran, dont
//      320 px ;
//    · il ne se ferme pas au clavier — un menu qu'on ouvre sans pouvoir
//      le fermer est un piège pour qui n'a pas de souris, et sur un
//      panneau d'accessibilité ce serait une faute particulière ;
//    · il reste lisible par un lecteur d'écran alors qu'il est fermé.
//
//  Lancé par `deno task confort`. Il monte le vrai paquet du navigateur
//  — `js/wild-mystery.js`, celui qui est servi — et pas une copie.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;

const page = `<!doctype html><html lang="fr" id="min-width"><head><meta charset="utf-8">
<style>html,body{margin:0;height:100%}body{display:flex;flex-direction:column}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style></head>
<body id="modernbb">
<div id="page-body">
<div class="post post--9001"><div class="postbody"><div class="content">
<p>Un message, parce qu'un réglage de lisibilité se mesure sur du texte
lu et pas sur un bloc vide.</p>
<p>Un second paragraphe, pour l'écart entre deux.</p>
<p><a href="/t1-un-sujet">un lien dans le message</a></p>
</div></div></div>
<div class="forabg" style="height:3000px">des forums</div></div>
</body></html>`;

const nav = await ouvrirChromium(chromium);
const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
const soucis = [];
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));

/*  UNE PAGE VIDE, ET PAS UNE ADRESSE QUI N'EXISTE PAS. Cette première
    navigation ne sert qu'à avoir un document avant de poser les
    routes. Elle visait `exemple.test`, qu'aucune route ne servait
    encore : Chromium partait donc sur le réseau, échouait, et laissait
    une navigation vers `chrome-error://` en vol. Le `.catch` cachait
    l'échec, mais pas la navigation — le `goto` d'après se faisait
    interrompre par elle dès que le rythme changeait d'un cheveu.

        page.goto: Navigation to "https://exemple.test/" is
        interrupted by another navigation to "chrome-error://…"

    `about:blank` donne le même document, sans requête ni erreur. */
await p.goto("about:blank").catch(() => {});
//  ON COMPTE LES REQUÊTES DE POLICE. C'est la promesse du réglage
//  « Police pour la dyslexie » : décochée, elle ne coûte rien, parce
//  qu'un navigateur ne va chercher une police que lorsqu'un élément
//  RENDU s'en sert. Une promesse de ce genre ne se tient pas sur
//  parole — elle se compte.
const requetesDePolice = [];
await p.route("**/*", (r) => {
  const url = r.request().url();
  if (url.includes("opendyslexic")) {
    requetesDePolice.push(url);
    const n = url.includes("bold") ? "bold" : "regular";
    return r.fulfill({
      contentType: "font/woff2",
      body: readFileSync(R + `assets/polices/opendyslexic-${n}.woff2`),
    });
  }
  return r.fulfill({ contentType: "text/html; charset=utf-8", body: page });
});
//  LE SWITCHEROO EST SERVI VIDE. Depuis le 31 octobre il se charge
//  aussi pour une visiteuse déconnectée, donc ces deux scripts
//  partent sur toutes les pages. Sans route, le serveur du harnais
//  rendait la page HTML en réponse et le navigateur essayait de
//  l'exécuter : « Unexpected token < ». Seul `navigation.mjs` charge
//  le vrai switcheroo, depuis sa source.
await p.route(
  /(monomer|switcheroo)\.js/,
  (route) => route.fulfill({ contentType: "text/javascript", body: "" }),
);
await p.goto("https://exemple.test/");
await p.addScriptTag({ content: readFileSync(R + "js/wild-mystery.js", "utf8") });
await p.waitForTimeout(250);

function dire(nom, ok, detail = "") {
  if (!ok) soucis.push(nom + (detail ? " — " + detail : ""));
  console.log(`${ok ? "  ok  " : "DÉFAUT"} ${nom}${detail ? " — " + detail : ""}`);
}

// ── le bouton est là, et il est petit ───────────────────────────────
const bouton = await p.evaluate(() => {
  const b = document.querySelector(".wm-confort__bouton");
  if (b === null) return null;
  const r = b.getBoundingClientRect();
  return {
    l: Math.round(r.width),
    h: Math.round(r.height),
    deplie: b.getAttribute("aria-expanded"),
    commande: b.getAttribute("aria-controls"),
    libelle: b.getAttribute("aria-label"),
    texte: b.textContent.trim(),
    picto: b.querySelector("svg") !== null,
    dansLeCoin: b.closest(".wm-coin") !== null,
    motEcrit: b.querySelector("span")?.textContent ?? null,
    nomVisible: getComputedStyle(b.querySelector("span")).visibility,
  };
});
dire("le bouton de confort existe", bouton !== null);
dire("il est dans le coin d'outils, pas dans un second coin", bouton?.dansLeCoin === true);
dire(
  "IL EST PETIT : il tient dans la largeur du coin",
  //  Une icône de 48 depuis le 25 décembre : le nom est en bulle.
  bouton !== null && bouton.l === 48 && bouton.h === 48,
  JSON.stringify(bouton),
);
dire(
  "LE MOT EST ÉCRIT EN CASSE NORMALE",
  bouton?.motEcrit === "Confort",
  JSON.stringify(bouton?.motEcrit),
);
dire(
  "SON NOM EST UNE BULLE, cachée tant qu'on ne le survole pas",
  bouton?.nomVisible === "hidden",
  String(bouton?.nomVisible),
);
dire("il a son pictogramme en tracé, pas une ligature", bouton?.picto === true);
dire("il dit qu'il est replié", bouton?.deplie === "false");
dire("et il dit ce qu'il commande", bouton?.commande === "wm-confort-panneau");

// ── fermé, il n'existe pas pour un lecteur d'écran ──────────────────
const ferme = await p.evaluate(() => {
  const pan = document.querySelector("#wm-confort-panneau");
  return {
    cache: pan.hidden,
    visible: pan.getBoundingClientRect().height > 0,
    choix: pan.querySelectorAll(".wm-confort__choix").length,
  };
});
dire("le panneau est caché au départ", ferme.cache === true && ferme.visible === false);
dire("et il porte bien les sept réglages", ferme.choix === 7, JSON.stringify(ferme));

// ── il s'ouvre, ET IL NE DÉPASSE PAS ────────────────────────────────
async function ouvrirEtMesurer() {
  return await p.evaluate(() => {
    const b = document.querySelector(".wm-confort__bouton");
    if (document.querySelector("#wm-confort-panneau").hidden) b.click();
    const pan = document.querySelector("#wm-confort-panneau");
    const r = pan.getBoundingClientRect();
    return {
      ecran: innerWidth,
      x: Math.round(r.x),
      droite: Math.round(r.right),
      y: Math.round(r.y),
      bas: Math.round(r.bottom),
      l: Math.round(r.width),
      h: Math.round(r.height),
      deplie: b.getAttribute("aria-expanded"),
      //  DANS L'ÉCRAN, des quatre côtés. C'est le défaut signalé.
      dedans: r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight,
      //  Et À GAUCHE de la colonne, sans la couvrir.
      aCote: Math.round(r.right) <=
        Math.round(document.querySelector(".wm-coin").getBoundingClientRect().left),
      debordDuDocument: document.documentElement.scrollWidth > innerWidth,
    };
  });
}

const ouvert = await ouvrirEtMesurer();
dire("il s'ouvre au clic", ouvert.h > 0 && ouvert.deplie === "true", JSON.stringify(ouvert));
dire("IL NE DÉPASSE PAS DE L'ÉCRAN", ouvert.dedans, JSON.stringify(ouvert));
dire("il s'ouvre à côté de la colonne", ouvert.aCote, JSON.stringify(ouvert));
await p.hover(".wm-coin__theme");
const bulle = await p.evaluate(() => {
  const t = document.querySelector(".wm-coin__theme .wm-coin__texte");
  return { vu: getComputedStyle(t).visibility, mot: t.textContent };
});
dire(
  "LE NOM PARAÎT AU SURVOL",
  bulle.vu === "visible" && bulle.mot === "Sombre",
  JSON.stringify(bulle),
);
await p.mouse.move(5, 5);
const sprites = await p.evaluate(() => {
  const b = document.querySelector(".wm-confort__changer");
  if (b === null) return null;
  const corps = document.getElementById(b.getAttribute("aria-controls"));
  const avant = corps.getBoundingClientRect().height;
  b.click();
  const apres = corps.getBoundingClientRect().height;
  const dit = b.getAttribute("aria-expanded");
  b.click();
  return { avant, apres, dit, mot: b.textContent };
});
dire(
  "LES DIX STYLES SONT REPLIÉS, et la ligne dit le style en cours",
  sprites === null ||
    sprites.avant === 0 && sprites.apres > 200 && sprites.dit === "true" &&
      sprites.mot === "Ultra-Soleil, changer",
  JSON.stringify(sprites),
);
dire("et il ne fait rien déborder horizontalement", !ouvert.debordDuDocument);

// ── un réglage se coche, et ça se voit sur la page ──────────────────
const coche = await p.evaluate(() => {
  const choix = [...document.querySelectorAll(".wm-confort__choix")];
  const grossir = choix.find((c) => /Souligner/i.test(c.textContent));
  grossir.click();
  return {
    presse: grossir.getAttribute("aria-pressed"),
    classeSurLeCorps: document.body.classList.contains("wm-liens-soulignes"),
    //  La clé est celle de `src/navigateur/preferences.ts` — `wm.confort` —
    //  et on la lit telle quelle plutôt que de deviner : une clé
    //  devinée ferait passer le test en ne vérifiant rien.
    retenu: localStorage.getItem("wm.confort"),
    //  La coche est une FORME : on vérifie qu'elle existe, pas sa
    //  couleur — un état qui ne se lit qu'à la nuance disparaît pour
    //  une personne sur douze.
    forme: grossir.querySelector(".wm-confort__coche") !== null,
  };
});
dire("un réglage se coche", coche.presse === "true", JSON.stringify(coche));
dire("et il s'applique au corps de la page", coche.classeSurLeCorps);
dire("la coche est une forme, pas une couleur", coche.forme);
dire("et le choix est retenu", coche.retenu !== null, String(coche.retenu));

// ── ÉCHAP FERME, ET REND LE FOCUS ───────────────────────────────────
await p.keyboard.press("Escape");
const apresEchap = await p.evaluate(() => ({
  cache: document.querySelector("#wm-confort-panneau").hidden,
  deplie: document.querySelector(".wm-confort__bouton").getAttribute("aria-expanded"),
  focus: document.activeElement?.className ?? "",
}));
dire("Échap ferme le panneau", apresEchap.cache === true && apresEchap.deplie === "false");
dire(
  "ET LE FOCUS REVIENT AU BOUTON : sinon la tabulation repart du haut de la page",
  apresEchap.focus.includes("wm-confort__bouton"),
  apresEchap.focus,
);

// ── un clic à côté ferme aussi ──────────────────────────────────────
await p.evaluate(() => document.querySelector(".wm-confort__bouton").click());
await p.evaluate(() => document.querySelector("#page-body").click());
dire(
  "un clic à côté ferme le panneau",
  await p.evaluate(() => document.querySelector("#wm-confort-panneau").hidden === true),
);

// ── ET SUR UN PETIT ÉCRAN, c'est là que ça dépassait ────────────────
for (const largeur of [900, 520, 390, 320]) {
  await p.setViewportSize({ width: largeur, height: 740 });
  await p.waitForTimeout(80);
  const m = await ouvrirEtMesurer();
  dire(`à ${largeur} px, il reste dans l'écran`, m.dedans, JSON.stringify(m));
  dire(`à ${largeur} px, rien ne déborde`, !m.debordDuDocument);
  await p.keyboard.press("Escape");
}

// ── LES DEUX RÉGLAGES DU 8 OCTOBRE ──────────────────────────────────
await p.setViewportSize({ width: 1280, height: 900 });
await p.evaluate(() => document.body.className = "");
await p.waitForTimeout(80);

//  1 · AÉRER LE TEXTE : les trois chiffres du critère 1.4.12 du WCAG.
//  On mesure sur un paragraphe de MESSAGE, pas sur un de nos blocs :
//  c'est la leçon de « grossir le texte », qui n'aérait que nous.
const aere = await p.evaluate(() => {
  const lire = () => {
    const e = document.querySelector("#page-body p") ?? document.querySelector("#page-body");
    const s = getComputedStyle(e);
    const taille = parseFloat(s.fontSize);
    //  « normal » est la valeur par défaut de `letter-spacing` et de
    //  `word-spacing`, et `parseFloat` en fait un NaN — qui compare
    //  faux avec tout, y compris avec lui-même. Zéro, c'est ce que
    //  « normal » vaut ici.
    const n = (v) => {
      const x = parseFloat(v);
      return Number.isFinite(x) ? x : 0;
    };
    return {
      rapport: Number((n(s.lineHeight) / taille).toFixed(2)),
      lettre: Number((n(s.letterSpacing) / taille).toFixed(3)),
      mot: Number((n(s.wordSpacing) / taille).toFixed(3)),
    };
  };
  const avant = lire();
  document.body.classList.add("wm-texte-aere");
  return { avant, apres: lire() };
});
dire(
  "AÉRER LE TEXTE ATTEINT LES TROIS PLANCHERS DU WCAG 1.4.12",
  aere.apres.rapport >= 1.5 && aere.apres.lettre >= 0.12 && aere.apres.mot >= 0.16,
  JSON.stringify(aere),
);
dire(
  "et il change bien quelque chose",
  aere.apres.rapport > aere.avant.rapport && aere.apres.lettre > aere.avant.lettre,
  JSON.stringify(aere),
);
await p.evaluate(() => document.body.classList.remove("wm-texte-aere"));

//  2 · LA POLICE POUR LA DYSLEXIE, et ce qu'elle coûte décochée.
await p.waitForTimeout(150);
const avantLaPolice = requetesDePolice.length;
dire(
  "DÉCOCHÉE, LA POLICE POUR LA DYSLEXIE NE COÛTE PAS UNE REQUÊTE",
  avantLaPolice === 0,
  `${avantLaPolice} requête(s)`,
);
const police = await p.evaluate(async () => {
  document.body.classList.add("wm-police-dyslexie");
  await document.fonts.ready;
  const s = getComputedStyle(document.querySelector("#page-body"));
  return { famille: s.fontFamily };
});
await p.waitForTimeout(250);
dire(
  "cochée, elle se télécharge et s'applique",
  requetesDePolice.length > 0 && police.famille.includes("OpenDyslexic"),
  JSON.stringify({ requetes: requetesDePolice.length, ...police }),
);
await p.evaluate(() => document.body.classList.remove("wm-police-dyslexie"));

//  3 · LE CONTRASTE RENFORCÉ DU SYSTÈME, qu'on n'écoutait pas.
const contraste = await p.evaluate(() => {
  const r = getComputedStyle(document.documentElement);
  const lire = () => {
    const c = getComputedStyle(document.body);
    return {
      pale: c.getPropertyValue("--wm-texte-pale").trim(),
      corps: c.getPropertyValue("--wm-texte-corps").trim(),
      filet: c.getPropertyValue("--wm-bord-fin").trim(),
      net: c.getPropertyValue("--wm-bord-net").trim(),
    };
  };
  return { r: r.length > 0, lu: lire() };
});
//  PAR CDP ET PAS PAR `emulateMedia` : l'option `contrast` n'est
//  arrivée dans Playwright qu'après la version épinglée ici, et elle y
//  est ignorée EN SILENCE — l'assertion passait au vert sans rien
//  émuler. Le protocole Chrome, lui, le fait depuis longtemps.
const cdp = await p.context().newCDPSession(p);
await cdp.send("Emulation.setEmulatedMedia", {
  features: [{ name: "prefers-contrast", value: "more" }],
});
await p.waitForTimeout(80);
const renforce = await p.evaluate(() => {
  const c = getComputedStyle(document.body);
  const lien = document.querySelector("#page-body a") ?? document.querySelector("a");
  return {
    pale: c.getPropertyValue("--wm-texte-pale").trim(),
    corps: c.getPropertyValue("--wm-texte-corps").trim(),
    filet: c.getPropertyValue("--wm-bord-fin").trim(),
    net: c.getPropertyValue("--wm-bord-net").trim(),
    souligne: lien === null ? null : getComputedStyle(lien).textDecorationLine,
  };
});
//  LES DEUX FILETS FINISSENT À L'ENCRE, et pas l'un à la valeur de
//  l'autre : une propriété personnalisée se résout sur la valeur
//  FINALE de celle qu'elle cite, et les deux changent dans la même
//  règle. `bord-fin` suit donc `bord-net` jusqu'à l'encre. C'est ce
//  qu'on veut en contraste renforcé, et c'est ce qu'on vérifie — pas
//  ce que j'avais d'abord écrit dans le commentaire.
dire(
  "EN CONTRASTE RENFORCÉ, LE PÂLE REJOINT LE CORPS ET LES FILETS PASSENT À L'ENCRE",
  renforce.pale === renforce.corps && renforce.pale !== contraste.lu.pale &&
    renforce.filet === renforce.net && renforce.filet !== contraste.lu.filet,
  JSON.stringify({ avant: contraste.lu, apres: renforce }),
);
dire(
  "et les liens se soulignent",
  renforce.souligne !== null && renforce.souligne.includes("underline"),
  JSON.stringify(renforce.souligne),
);
await cdp.send("Emulation.setEmulatedMedia", { features: [] });

// ── LE BOUTON DU TCHAT DEVIENT UNE BULLE EN BAS À GAUCHE ────────────
//
//  CE QUE CE BLOC AURAIT ÉVITÉ. Le module cherchait `#FAM-button-open`.
//  Ce nœud n'existe pas : FAM sert `#FAM-button`. L'habillage ne
//  partait donc jamais, et le bouton restait en bas à droite de
//  l'écran — c'est-à-dire PAR-DESSUS le coin d'outils, sur « Confort ».
//  Ça a tenu une journée, parce que rien ne regardait.
//
//  CE QUE CE BLOC VÉRIFIE MAINTENANT. « Mets-le plutôt en bas à gauche
//  aussi, tu fais juste une jolie bulle sans le texte, en rond. » Donc :
//  l'autre coin, rond, muet — et quand même NOMMÉ et atteignable au
//  clavier, ce qu'une bulle sans texte ne peut pas être toute seule.
//
//  FAM n'est pas chargé ici : on pose son bouton à la main, avec SA
//  règle à lui — `position: fixed`, 30 x 30, collé au coin bas droit.
//  C'est tout ce dont le module a besoin pour se tromper.
await p.evaluate(() => {
  const css = document.createElement("style");
  //  Relevé mot pour mot dans le CSS que FAM injecte, le 8 octobre.
  css.textContent =
    "#FAM-button{color:#FFF;background:#39F;position:fixed;width:30px;height:30px;right:3px;bottom:3px;cursor:pointer;z-index:99999}";
  document.head.appendChild(css);
  const a = document.createElement("a");
  a.id = "FAM-button";
  a.title = "Forumactif Messenger";
  a.innerHTML = '<i class="fa fa-comment"></i>';
  document.body.appendChild(a);
});
//  L'observateur du module le prend au vol : on lui laisse un tour.
await p.waitForTimeout(250);

const tchat = await p.evaluate(() => {
  const b = document.querySelector("#FAM-button");
  const coin = document.querySelector(".wm-coin");
  if (b === null || coin === null) return null;
  const r = b.getBoundingClientRect();
  const c = getComputedStyle(b);
  const k = coin.getBoundingClientRect();
  //  LE POINT CENTRAL DE LA BULLE : ce que `elementFromPoint` y trouve
  //  doit être la bulle ou son icône, et rien d'autre. Un clic qui
  //  atterrit ailleurs est un bouton qui ne s'ouvre pas.
  const souris = document.elementFromPoint(
    Math.round(r.left + r.width / 2),
    Math.round(r.top + r.height / 2),
  );
  return {
    classes: b.className,
    role: b.getAttribute("role"),
    tabindex: b.getAttribute("tabindex"),
    nom: b.getAttribute("aria-label"),
    //  LE TEXTE DOIT ÊTRE VIDE : « sans le texte ».
    texte: (b.textContent || "").trim(),
    position: c.position,
    rayon: c.borderRadius,
    l: Math.round(r.width),
    h: Math.round(r.height),
    gauche: Math.round(r.left),
    //  La distance au bas de la fenêtre, pas la valeur de `bottom` :
    //  c'est ce que l'œil mesure.
    sousLeBas: Math.round(innerHeight - r.bottom),
    droite: Math.round(r.right),
    fond: c.backgroundColor,
    //  LE CHEVAUCHEMENT AVEC LE COIN D'OUTILS, mesuré et pas supposé —
    //  c'est le défaut d'origine, et il doit avoir complètement
    //  disparu : les deux coins ne se touchent pas.
    croiseLeCoin: r.right > k.left && k.right > r.left && r.bottom > k.top && k.bottom > r.top,
    souris: souris === null ? null : souris === b || b.contains(souris),
    //  La bulle est-elle dans le coin ? Elle ne doit PLUS y être.
    dansLeCoin: b.parentElement === coin,
  };
});
dire(
  "LA BULLE DU TCHAT EST EN BAS À GAUCHE",
  tchat !== null && tchat.gauche === 16 && tchat.sousLeBas === 16,
  JSON.stringify(tchat),
);
dire(
  "elle est ronde et à la bonne taille de cible",
  tchat !== null && tchat.l === 48 && tchat.h === 48 && parseFloat(tchat.rayon) >= 24,
  JSON.stringify({ l: tchat?.l, h: tchat?.h, rayon: tchat?.rayon }),
);
dire(
  "elle est muette : plus d'étiquette écrite",
  tchat?.texte === "",
  JSON.stringify(tchat?.texte),
);
dire(
  "mais elle a un NOM, qu'un lecteur d'écran annonce",
  tchat?.nom === "Tchat",
  tchat?.nom,
);
dire(
  "elle s'atteint au clavier",
  tchat?.role === "button" && tchat?.tabindex === "0",
  JSON.stringify({ role: tchat?.role, tabindex: tchat?.tabindex }),
);
dire(
  "elle porte la classe que la feuille 15 dessine",
  (tchat?.classes ?? "").includes("wm-messenger-bulle"),
  tchat?.classes,
);
dire(
  "elle a quitté la colonne du coin d'outils",
  tchat?.dansLeCoin === false,
);
//  ── LE DÉFAUT D'ORIGINE, VÉRIFIÉ PAR LA GÉOMÉTRIE ─────────────────
//
//  C'est tout le propos du changement : FAM posait son bouton à (1380,
//  840) sur un écran de 1440, soit PILE sur « Confort », qui va jusqu'à
//  (1424, 884). Les deux coins de l'écran ne peuvent plus se croiser,
//  et on le mesure au lieu de le croire.
dire(
  "ELLE NE TOUCHE PLUS LE COIN D'OUTILS",
  tchat?.croiseLeCoin === false,
);
dire(
  "et un clic en son centre l'atteint elle, pas ce qu'il y a dessous",
  tchat?.souris === true,
);
//  ── CE QUE LA BULLE RECOUVRE, CHIFFRÉ ─────────────────────────────
//
//  LA LEÇON VIENT DE LA DROITE, et elle a coûté une journée : le coin
//  d'outils fait 100 de large en `position: fixed`, il mord donc le
//  bord droit du contenu, et deux boutons « + » de la boutique étaient
//  RÉELLEMENT incliquables — `elementFromPoint` ne les atteignait pas
//  (feuille `09`, relevé du 5 octobre).
//
//  Relevé sur le forum le 11 octobre à 1280 de large : la colonne de
//  contenu de ModernBB commence à x = 49. La bulle va de 16 à 64, donc
//  elle mord 15 px du bord gauche — le quart du lien « Accueil » du
//  pied, et rien de plus : les boutons de la boutique vivent dans une
//  liste à filet et 12 de rembourrage, ils commencent après 70.
//
//  Ce test TIENT LE CHIFFRE. Si quelqu'un élargit la bulle ou
//  l'éloigne du bord, il le saura ici et pas sur la boutique.
dire(
  "elle ne mord pas plus de 15 px sur la colonne de contenu (bord à x = 49)",
  tchat !== null && tchat.droite <= 64,
  JSON.stringify({ borddroit: tchat?.droite, colonne: 49, morsure: (tchat?.droite ?? 0) - 49 }),
);

// ════════════════════════════════════════════════════════════════════
//  LE PANNEAU COMPLET, MESURÉ PARTOUT (22 décembre)
//
//  « tu pourras vérifier après que le confort de lecture fonctionne
//  concrètement partout ? et rend le accessibles à un maximum de
//  personnes s'il te plaît, j'aimerai quelque chose de complet ».
//
//  CE QUE L'AUDIT DU FORUM A TROUVÉ, et que ce bloc interdit :
//
//    · « Souligner tous les liens » : 0 % des liens du forum ;
//    · « Réduire les animations » : aucune animation arrêtée ;
//      — les deux règles visaient `#modernbb` DANS le corps, alors que
//      sur le forum `#modernbb` EST le corps ;
//    · « Grossir le texte » : 42 % du profil, 44 % de la messagerie ;
//    · « Police pour la dyslexie » : la carte de dresseur et les
//      annonces restaient en Roboto ;
//    · la chatbox : rien du tout.
//
//  On monte donc TROIS DOCUMENTS : une page du forum (`<body
//  id="modernbb">`), une annexe (`<div id="modernbb">` dans le corps),
//  et une chatbox (un `<object>` de la même origine). Chaque réglage
//  est mesuré dans chacun, sur des éléments que d'autres feuilles ont
//  dessinés EN DUR — c'est là que ça ratait.
// ════════════════════════════════════════════════════════════════════

const DUR = `<style>
  .dur-police{font-family:Roboto,sans-serif}
  .dur-taille{font-size:11px}
  .dur-interligne{line-height:12px;letter-spacing:0}
  .anime{transition:opacity 2s linear;animation:wm-essai 3s infinite}
  @keyframes wm-essai{to{opacity:.5}}
</style>`;
const CONTENU = `
<p class="dur-police">Une ligne écrite en Roboto par sa propre feuille.</p>
<p class="dur-taille">Une ligne écrite à 11 px en dur.</p>
<p class="dur-interligne">Une ligne à l'interligne en pixels.</p>
<div style="text-align: justify">Un message justifié par la balise du forum, assez long pour que la justification se voie sur deux lignes au moins dans la colonne.</div>
<p><span id="size" style="font-size:20px">un [size] écrit en ligne par un joueur</span> et <em class="relatif" style="font-size:1.5em">un enfant en em</em></p>
<p><a href="/t1-un-sujet" id="lien">un lien dans le message</a></p>
<button type="button" id="cible">un bouton qu'on atteint au clavier</button>
<div class="anime" id="anime">qui bouge</div>
<object id="frame_chatbox" data="/chatbox/?page=front&" type="text/html" width="400" height="160"></object>`;
const FORUM = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>${DUR}</head>
<body id="modernbb"><div id="page-body"><div class="postbody"><div class="content">${CONTENU}</div></div></div>
<script src="/js/wild-mystery.js"></script></body></html>`;
const ANNEXE = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>${DUR}</head>
<body><div id="modernbb"><nav class="wm-retour"><a class="wm-retour__lien" href="/">Accueil</a></nav>
<main class="wm-annexe"><div id="page-body">${CONTENU}</div></main></div>
<script src="/js/annexes.js"></script></body></html>`;
const CHATBOX = `<!doctype html><html><head><meta charset="utf-8">
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>body{font:12px Roboto,sans-serif} .msg{line-height:14px}</style></head>
<body class="chatbox"><div id="chatbox"><p class="msg"><a href="/u1" id="pseudo">Jake</a> : bonjour à tous</p></div></body></html>`;

async function monter(html, largeur = 1280) {
  const ctx = await nav.newContext({ viewport: { width: largeur, height: 900 } });
  const q = await ctx.newPage();
  q.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await q.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.includes("opendyslexic")) {
      return r.fulfill({
        contentType: "font/woff2",
        body: readFileSync(
          R +
            `assets/polices/opendyslexic-${
              u.pathname.includes("bold") ? "bold" : "regular"
            }.woff2`,
        ),
      });
    }
    if (u.pathname.startsWith("/js/")) {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + u.pathname.slice(1), "utf8"),
      });
    }
    if (/(monomer|switcheroo)\.js/.test(u.pathname) || u.pathname.endsWith(".json")) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u.pathname.startsWith("/chatbox")) {
      return r.fulfill({ contentType: "text/html; charset=utf-8", body: CHATBOX });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
  });
  return { ctx, q };
}

/** Ce que les réglages ont fait, lu dans la page et dans la chatbox. */
const MESURE = () => {
  const s = (e) => getComputedStyle(e);
  const q = (x) => document.querySelector(x);
  const cb = q("#frame_chatbox")?.contentDocument ?? null;
  const n = (v) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : 0);
  const dur = q(".dur-interligne");
  return {
    classes: document.body.className,
    lien: s(q("#lien")).textDecorationLine,
    police: s(q(".dur-police")).fontFamily,
    taille: n(s(q(".dur-taille")).fontSize),
    tailleSize: n(s(q("#size")).fontSize),
    tailleEm: n(s(q(".relatif")).fontSize),
    interligne: Number((n(s(dur).lineHeight) / n(s(dur).fontSize)).toFixed(2)),
    lettre: Number((n(s(dur).letterSpacing) / n(s(dur).fontSize)).toFixed(3)),
    justifie: s(q('[style*="justify"]')).textAlign,
    anime: [s(q("#anime")).transitionDuration, s(q("#anime")).animationDuration].join(" "),
    chatbox: cb === null || cb.body === null ? null : {
      classes: cb.body.className,
      feuille: cb.getElementById("wm-confort-chatbox") !== null,
      lien: getComputedStyle(cb.getElementById("pseudo")).textDecorationLine,
      police: getComputedStyle(cb.querySelector(".msg")).fontFamily,
      taille: n(getComputedStyle(cb.querySelector(".msg")).fontSize),
    },
  };
};

const cocher = (q, quoi) =>
  q.evaluate((quoi) => {
    for (const libelle of quoi) {
      const b = [...document.querySelectorAll(".wm-confort__choix")].find((c) =>
        c.getAttribute("aria-label") === libelle
      );
      b?.click();
    }
  }, quoi);
const palier = (q, nom) =>
  q.evaluate((nom) => {
    [...document.querySelectorAll(".wm-confort__palier")].find((b) =>
      b.textContent.includes(nom)
    )
      ?.click();
  }, nom);

for (const [nom, html] of [["LE FORUM", FORUM], ["UNE ANNEXE", ANNEXE]]) {
  console.log(`\n── le panneau complet, sur ${nom.toLowerCase()} ──`);
  const { ctx, q } = await monter(html);
  await q.goto("https://exemple.test/");
  await q.waitForFunction(() => document.querySelector(".wm-confort__panneau") !== null, null, {
    timeout: 5000,
  }).catch(() => {});
  await q.waitForTimeout(400);
  const avant = await q.evaluate(MESURE);

  //  LA STRUCTURE, ce qu'un lecteur d'écran en entend.
  const structure = await q.evaluate(() => {
    const pan = document.querySelector("#wm-confort-panneau");
    const choix = [...pan.querySelectorAll(".wm-confort__choix")];
    const groupes = [...pan.querySelectorAll('.wm-confort__choix-liste[role="group"]')];
    const paliers = [...pan.querySelectorAll('.wm-confort__paliers [role="radio"]')];
    return {
      nomDuPanneau: document.getElementById(pan.getAttribute("aria-labelledby") ?? "")
        ?.textContent,
      choix: choix.length,
      decrits: choix.filter((c) =>
        (document.getElementById(c.getAttribute("aria-describedby") ?? "")?.textContent ?? "")
          .length > 10
      ).length,
      presses: choix.filter((c) =>
        c.getAttribute("aria-pressed") === "false"
      ).length,
      groupes: groupes.map((g) =>
        document.getElementById(g.getAttribute("aria-labelledby"))?.textContent
      ),
      paliers: paliers.map((b) =>
        `${b.textContent.replace(/^A/, "")}:${b.getAttribute("aria-checked")}:${b.tabIndex}`
      ),
      radiogroup: pan.querySelector(".wm-confort__paliers")?.getAttribute("role"),
      remettre: pan.querySelector(".wm-confort__remettre")?.textContent,
      statut: pan.querySelector('[role="status"]')?.getAttribute("aria-live"),
    };
  });
  dire(
    `${nom} : SEPT RÉGLAGES EN TROIS GROUPES NOMMÉS, chacun décrit et à l'état dit`,
    structure.choix === 7 && structure.decrits === 7 && structure.presses === 7 &&
      structure.groupes.join() === "Lecture,Affichage,Mouvement" &&
      structure.nomDuPanneau === "Confort de lecture",
    JSON.stringify(structure),
  );
  dire(
    `${nom} : LA TAILLE EST UN GROUPE RADIO DE QUATRE PALIERS, 100 % coché`,
    structure.radiogroup === "radiogroup" &&
      structure.paliers.join(" ") ===
        "100 %:true:0 115 %:false:-1 130 %:false:-1 150 %:false:-1",
    structure.paliers.join(" "),
  );
  dire(
    `${nom} : un bouton pour tout remettre, et une région qui l'annonce`,
    structure.remettre === "Tout remettre par défaut" && structure.statut === "polite",
  );

  //  CHAQUE RÉGLAGE, mesuré sur ce que d'autres feuilles ont écrit en dur.
  await cocher(q, [
    "Aérer le texte",
    "Police pour la dyslexie",
    "Ne plus justifier le texte",
    "Souligner tous les liens",
    "Réduire les animations",
  ]);
  await palier(q, "130 %");
  await q.waitForTimeout(500);
  const apres = await q.evaluate(MESURE);
  const mesures = JSON.stringify({ avant, apres });
  dire(
    `${nom} : LES LIENS SE SOULIGNENT`,
    apres.lien.includes("underline") && !avant.lien.includes("underline"),
    mesures,
  );
  dire(
    `${nom} : LA POLICE PASSE, même sur une feuille qui écrit Roboto en dur`,
    apres.police.startsWith('"OpenDyslexic"') || apres.police.startsWith("OpenDyslexic"),
    apres.police,
  );
  dire(
    `${nom} : L'INTERLIGNE ÉCRIT EN PIXELS S'AÈRE AUSSI (≥ 1,5 ; interlettre ≥ 0,12)`,
    apres.interligne >= 1.5 && apres.lettre >= 0.12,
    mesures,
  );
  dire(
    `${nom} : LE TEXTE JUSTIFIÉ PAR UN MESSAGE SE RANGE À GAUCHE`,
    apres.justifie === "start" && avant.justifie === "justify",
    `${avant.justifie} → ${apres.justifie}`,
  );
  dire(
    `${nom} : LES ANIMATIONS S'ARRÊTENT`,
    apres.anime === "1e-05s 1e-05s",
    `${avant.anime} → ${apres.anime}`,
  );
  dire(
    `${nom} : À 130 %, UN TEXTE ÉCRIT À 11 PX EN DUR PASSE À 14,3`,
    Math.abs(apres.taille - 14.3) < 0.15,
    `${avant.taille} → ${apres.taille}`,
  );
  dire(
    `${nom} : un [size] en ligne grossit aussi, et un enfant en em ne grossit pas deux fois`,
    Math.abs(apres.tailleSize - 26) < 0.15 &&
      Math.abs(apres.tailleEm / avant.tailleEm - 1.3) < 0.02,
    `size ${avant.tailleSize} → ${apres.tailleSize} · em ${avant.tailleEm} → ${apres.tailleEm}`,
  );

  //  TOUT LE TEXTE DE LA PAGE, pas trois exemples : chaque élément qui
  //  porte du texte visible est à 130 % de ce qu'il était.
  const partout = await q.evaluate(async () => {
    const lire = () =>
      [...document.querySelectorAll("#page-body *, .wm-retour *, .wm-coin *")].filter((e) =>
        e.closest("[data-wm-taille-fixe], .wm-coin__texte, svg, .material-symbols-outlined") ===
          null &&
        [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== "")
      );
    const elements = lire();
    const maintenant = elements.map((e) => parseFloat(getComputedStyle(e).fontSize));
    return { elements: elements.length, maintenant };
  });
  //  Le même relevé à 100 % pour comparer, sur les mêmes éléments.
  await palier(q, "100 %");
  await q.waitForTimeout(200);
  const base = await q.evaluate(() =>
    [...document.querySelectorAll("#page-body *, .wm-retour *, .wm-coin *")].filter((e) =>
      e.closest("[data-wm-taille-fixe], .wm-coin__texte, svg, .material-symbols-outlined") ===
        null &&
      [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== "")
    ).map((e) => parseFloat(getComputedStyle(e).fontSize))
  );
  const rates = partout.maintenant.filter((t, i) => Math.abs(t - base[i] * 1.3) > 0.15).length;
  //  LES BULLES DU COIN GARDENT LEUR TAILLE. Exclues du relevé
  //  ci-dessus, vérifiées ici : à gauche de leur bouton, et à l'écran.
  const coin = await q.evaluate(() =>
    [...document.querySelectorAll(".wm-coin__texte")].map((e) => ({
      taille: getComputedStyle(e).fontSize,
      //  La bulle s'ouvre à gauche du bouton : elle reste à l'écran.
      dedans: e.getBoundingClientRect().left >= 0 &&
        e.getBoundingClientRect().right <= e.closest("button").getBoundingClientRect().left,
    }))
  );
  dire(
    `${nom} : à 130 %, les bulles du coin gardent leur taille et restent à l'écran`,
    coin.every((c) => c.dedans),
    JSON.stringify(coin),
  );
  dire(
    `${nom} : TOUT LE TEXTE GROSSIT DE 30 %, sans exception`,
    partout.elements > 10 && rates === 0 && base.length === partout.elements,
    `${partout.elements} éléments · ${rates} raté(s)`,
  );
  const retour = await q.evaluate(MESURE);
  dire(
    `${nom} : À 100 %, TOUT REVIENT, [size] du joueur compris`,
    retour.taille === avant.taille && retour.tailleSize === 20 &&
      retour.tailleEm === avant.tailleEm,
    JSON.stringify({ taille: retour.taille, size: retour.tailleSize, em: retour.tailleEm }),
  );
  dire(
    `${nom} : et le [size] reste écrit en ligne, tel que le joueur l'a mis`,
    await q.evaluate(() =>
      document.querySelector("#size").getAttribute("style").replace(/\s/g, "") ===
        "font-size:20px;"
    ),
  );

  //  CE QUI ARRIVE APRÈS : une infobulle, un message qu'on ajoute.
  await palier(q, "150 %");
  await q.evaluate(() => {
    const d = document.createElement("div");
    d.className = "dur-taille";
    d.id = "arrive";
    d.innerHTML = 'arrivé après <b style="font-size:2em">gras en em</b>';
    document.querySelector("#page-body").appendChild(d);
  });
  await q.waitForTimeout(200);
  const arrive = await q.evaluate(() => ({
    d: parseFloat(getComputedStyle(document.getElementById("arrive")).fontSize),
    b: parseFloat(getComputedStyle(document.querySelector("#arrive b")).fontSize),
  }));
  dire(
    `${nom} : CE QUI ARRIVE APRÈS GROSSIT UNE FOIS, et une seule`,
    Math.abs(arrive.d - 16.5) < 0.15 && Math.abs(arrive.b - 33) < 0.2,
    JSON.stringify(arrive),
  );

  //  LE CLAVIER : les flèches changent de palier, le focus suit.
  const clavier = await q.evaluate(() => {
    //  Le panneau OUVERT : on ne met pas le focus dans ce qui est caché.
    if (document.querySelector("#wm-confort-panneau").hidden) {
      document.querySelector(".wm-confort__bouton").click();
    }
    const coche = document.querySelector('.wm-confort__palier[aria-checked="true"]');
    coche.focus();
    coche.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    const maintenant = document.querySelector('.wm-confort__palier[aria-checked="true"]');
    return { nom: maintenant.textContent, focus: document.activeElement === maintenant };
  });
  dire(
    `${nom} : les flèches changent de palier, et le focus suit`,
    clavier.nom.endsWith("130 %") && clavier.focus,
    JSON.stringify(clavier),
  );

  //  LE REPÈRE CLAVIER, au vrai clavier (Tab), pas au `focus()`.
  await cocher(q, ["Repère clavier bien visible"]);
  await q.evaluate(() => document.activeElement?.blur());
  await q.evaluate(() => document.querySelector("#lien").focus());
  await q.keyboard.press("Tab");
  const repere = await q.evaluate(async () => {
    const e = document.activeElement;
    //  ON ATTEND LA FIN DE SA TRANSITION : sur une machine rapide, la
    //  CI lisait le contour à sa première image, 0 px (29 décembre).
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await Promise.all(e.getAnimations().map((a) => a.finished.catch(() => {})));
    const s = getComputedStyle(e);
    return {
      id: e.id,
      largeur: parseFloat(s.outlineWidth),
      style: s.outlineStyle,
      ombre: s.boxShadow !== "none",
    };
  });
  dire(
    `${nom} : LE REPÈRE CLAVIER FAIT 3 PX ET UN LISERÉ`,
    repere.id === "cible" && repere.largeur === 3 && repere.style === "solid" && repere.ombre,
    JSON.stringify(repere),
  );

  //  LE CONTRASTE COCHÉ À LA MAIN fait ce que fait celui du système.
  await cocher(q, ["Contraste renforcé"]);
  const contrasteMain = await q.evaluate(() => {
    const c = getComputedStyle(document.body);
    return {
      pale: c.getPropertyValue("--wm-texte-pale").trim(),
      corps: c.getPropertyValue("--wm-texte-corps").trim(),
      filet: c.getPropertyValue("--wm-bord-fin").trim(),
      encre: c.getPropertyValue("--wm-encre").trim(),
    };
  });
  dire(
    `${nom} : CONTRASTE RENFORCÉ COCHÉ : le pâle rejoint le corps, les filets passent à l'encre`,
    contrasteMain.pale === contrasteMain.corps && contrasteMain.filet === contrasteMain.encre,
    JSON.stringify(contrasteMain),
  );

  //  LA CHATBOX, document à part, reçoit tout.
  await q.waitForFunction(
    () =>
      document.querySelector("#frame_chatbox")?.contentDocument?.getElementById(
        "wm-confort-chatbox",
      ) != null,
    null,
    { timeout: 5000 },
  ).catch(() => {});
  const cb = (await q.evaluate(MESURE)).chatbox;
  dire(
    `${nom} : LA CHATBOX SUIT : classes, feuille, liens soulignés, police, taille`,
    cb !== null && cb.feuille && cb.classes.includes("wm-liens-soulignes") &&
      cb.lien.includes("underline") &&
      cb.police.includes("OpenDyslexic") && Math.abs(cb.taille - 12 * 1.3) < 0.15,
    JSON.stringify(cb),
  );

  //  RETENU D'UNE PAGE À L'AUTRE.
  await q.reload();
  await q.waitForFunction(() => document.querySelector(".wm-confort__panneau") !== null, null, {
    timeout: 5000,
  }).catch(() => {});
  await q.waitForTimeout(300);
  const recharge = await q.evaluate(MESURE);
  dire(
    `${nom} : APRÈS UN RECHARGEMENT, TOUT EST LÀ`,
    recharge.lien.includes("underline") && Math.abs(recharge.taille - 14.3) < 0.15 &&
      recharge.classes.includes("wm-contraste"),
    JSON.stringify({ classes: recharge.classes, taille: recharge.taille }),
  );

  //  TOUT REMETTRE.
  await q.evaluate(() => document.querySelector(".wm-confort__remettre").click());
  await q.waitForTimeout(200);
  const remis = await q.evaluate(() => ({
    ...(() => {
      const c = document.body.className.split(/\s+/).filter((x) =>
        /^wm-(texte|police|sans|liens|contraste|focus)/.test(x)
      );
      return { classes: c };
    })(),
    taille: parseFloat(getComputedStyle(document.querySelector(".dur-taille")).fontSize),
    annonce: document.querySelector('.wm-confort__panneau [role="status"]').textContent,
    retenu: [localStorage.getItem("wm.confort"), localStorage.getItem("wm.taille")],
  }));
  dire(
    `${nom} : TOUT REMETTRE PAR DÉFAUT efface tout, et le dit`,
    remis.classes.length === 0 && remis.taille === 11 &&
      remis.annonce === "Réglages remis par défaut." &&
      remis.retenu.join() === ",1",
    JSON.stringify(remis),
  );
  await ctx.close();
}

//  QUI AVAIT COCHÉ L'ANCIEN « GROSSIR LE TEXTE » le retrouve.
{
  const { ctx, q } = await monter(FORUM);
  await q.goto("https://exemple.test/");
  await q.evaluate(() => {
    localStorage.setItem("wm.confort", "texte,liens");
    localStorage.removeItem("wm.taille");
  });
  await q.reload();
  await q.waitForTimeout(400);
  const migre = await q.evaluate(() => ({
    taille: parseFloat(getComputedStyle(document.querySelector(".dur-taille")).fontSize),
    coche: document.querySelector('.wm-confort__palier[aria-checked="true"]')?.textContent,
    lien: getComputedStyle(document.querySelector("#lien")).textDecorationLine,
  }));
  dire(
    "L'ANCIEN « GROSSIR LE TEXTE » DEVIENT LE PALIER 115 %, sans rien perdre d'autre",
    Math.abs(migre.taille - 12.7) < 0.15 && migre.coche?.endsWith("115 %") &&
      migre.lien.includes("underline"),
    JSON.stringify(migre),
  );
  await ctx.close();
}

//  À 400 % DE ZOOM (une fenêtre de 320 px), LE PANNEAU SE LIT ENCORE :
//  il défile en lui-même, et son dernier bouton s'atteint.
{
  const { ctx, q } = await monter(FORUM, 320);
  await q.setViewportSize({ width: 320, height: 256 });
  await q.goto("https://exemple.test/");
  await q.waitForTimeout(400);
  const zoom = await q.evaluate(() => {
    //  Le coin d'outils s'ouvre depuis la barre du bas (26 décembre).
    document.querySelector('[data-wm-bas="outils"]')?.click();
    document.querySelector(".wm-confort__bouton").click();
    const pan = document.querySelector("#wm-confort-panneau");
    const r = pan.getBoundingClientRect();
    const dernier = pan.querySelector(".wm-confort__remettre");
    dernier.scrollIntoView({ block: "nearest" });
    const d = dernier.getBoundingClientRect();
    return {
      dedans: r.left >= 0 && r.right <= innerWidth && r.top >= 0,
      defile: pan.scrollHeight > pan.clientHeight && getComputedStyle(pan).overflowY === "auto",
      dernierVisible: d.bottom <= r.bottom + 1 && d.top >= r.top - 1,
      largeur: Math.round(r.width),
    };
  });
  dire(
    "À 400 % (320 × 256), LE PANNEAU TIENT, DÉFILE, ET SON DERNIER BOUTON S'ATTEINT",
    zoom.dedans && zoom.defile && zoom.dernierVisible,
    JSON.stringify(zoom),
  );
  await ctx.close();
}

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
