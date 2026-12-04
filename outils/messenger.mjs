// ════════════════════════════════════════════════════════════════════
//  outils/messenger.mjs
//
//  POURQUOI CE HARNAIS EXISTE. La feuille 15 habille un greffon qu'on
//  n'a pas sous la main : FAM ne se charge que pour un membre, et aucun
//  des six harnais ne le monte. Tout ce qu'elle fait était donc écrit
//  en regardant le forum à l'œil, puis vérifié en le regardant encore.
//
//  LA LEÇON QUI A COÛTÉ UNE SEMAINE. La bande des catégories dessinait
//  une photo de 1 280 en 33 × 33, et aucun test ne le voyait : le
//  coupable était `dl.icon { background-size: 33px 33px !important }`
//  dans le `11-ltr.css` de ModernBB, et les harnais ne servaient que
//  NOTRE feuille. Un test qui ignore ce contre quoi on se bat valide
//  une feuille qui perd en vrai.
//
//  FAM est le même piège en pire : il n'a pas de feuille, il INJECTE un
//  `<style>` au démarrage, donc il arrive APRÈS nous dans la cascade et
//  gagne à spécificité égale. Ce harnais sert donc `data/fam-base.css`
//  — ses déclarations relevées verbatim — APRÈS la nôtre, dans l'ordre
//  réel, et il mesure ce qui sort.
//
//  Le balisage d'un message est celui que Callista a relevé sur son
//  forum le 11 octobre, collé tel quel.
//
//  Lancé par `deno task messenger`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
const CHROME = [
  //  L'ENVIRONNEMENT D'ABORD : ces chemins sont ceux de l'image du
  //  CI, et ils ne valent que là. Ailleurs, Playwright retombait sur
  //  son `headless_shell` et s'arrêtait sur « Executable doesn't
  //  exist » — un harnais qu'on ne peut pas lancer chez soi n'est
  //  lancé que par le CI, c'est-à-dire trop tard.
  Deno.env.get("CHROME"),
  "/opt/pw-browsers/chromium",
  "/opt/pw-browsers/chromium-1140/chrome-linux/chrome",
].filter((c) => c !== undefined).find((c) => {
  try {
    readFileSync(c);
    return true;
  } catch {
    return false;
  }
});

//  LE MESSAGE, RELEVÉ SUR LE FORUM. Arceus (u1) dans le salon, avec son
//  avatar animé, son groupe coloré par Forumactif, et les trois boutons
//  d'action. On ne l'invente pas : un balisage inventé teste une feuille
//  contre une idée du balisage.
/*  ── UN AVATAR QUI N'EST PAS CARRÉ ─────────────────────────────────

    Le harnais servait un GIF transparent de 1 × 1 : parfaitement
    carré, donc indéformable. Aucun des trois avatars ne pouvait
    paraître écrasé, et c'est pour ça que « certaines images sont
    déformées » a survécu à une première passe.

    400 × 640, c'est le format d'avatar du forum — relevé sur /u4 le
    3 décembre. Posé dans une boîte carrée, un rapport de 0,62 saute
    aux yeux dès qu'on le mesure. */
const PORTRAIT = "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="640">' +
      '<rect width="400" height="640" fill="#6b8ea3"/>' +
      '<circle cx="200" cy="150" r="90" fill="#f3e1d2"/></svg>',
  );

const MESSAGE = `
<div class="FAM-msg FAM-msg-online post--15552">
  <div class="FAM-msg-avatar"><a href="/u1"><img src="${PORTRAIT}" alt="avatar"></a></div>
  <div class="FAM-msg-box">
    <div class="FAM-msg-name"><span class="FAM-name-mention"><a href="/u1"><span class="group-2 usr_grp_clr" style="color:#808080"><strong><strong>Arceus</strong></strong></span></a></span></div>
    <div class="FAM-msg-content">
      <div class="FAM-msg-text">test</div>
      <div class="FAM-msg-actions">
        <span class="FAM-msg-button" title="Citer"><i class="fa fa-quote-left">“</i></span>
        <span class="FAM-msg-button" title="Modifier"><i class="fa fa-pencil">✎</i></span>
        <span class="FAM-msg-button" title="Supprimer"><i class="fa fa-times">✕</i></span>
      </div>
    </div>
    <div class="FAM-msg-date">Jeu 8 Oct 2026 - 15:20</div>
  </div>
</div>`;

/*  ── MON PROPRE MESSAGE, ET LE DÉCOR QUI MENTAIT ───────────────────

    Ce harnais fabriquait le second message en remplaçant
    `FAM-msg-online` par `FAM-my-msg`. C'était une invention : relevé
    le 3 décembre dans le vrai tiroir, un message à moi dans un SUJET
    s'écrit `FAM-msg FAM-msg-online post--15775` — exactement comme
    celui d'Arceus, à l'identifiant près. FAM ne pose `FAM-my-msg` que
    dans la vue « chat », pas dans la vue « sujet ».

    C'EST POUR ÇA QUE « MES RÉPONSES À DROITE » N'A JAMAIS MARCHÉ : la
    feuille rangeait `.FAM-my-msg` à droite, le harnais confirmait, et
    sur le forum aucune des deux n'existait. Un décor inventé teste
    une feuille contre une idée du balisage.

    LE DÉCOR DIT DONC LA VÉRITÉ, et c'est au code de reconnaître les
    siens — ce que fait `module-messenger.ts` depuis aujourd'hui, en
    lisant l'adresse de l'auteur. */
const MIEN = MESSAGE
  .replaceAll("/u1", "/u4")
  .replace("post--15552", "post--15775")
  .replace("Arceus", "Jake Dalziel")
  .replace("group-2", "group-4");

//  LE TIROIR, dans l'ordre où FAM l'écrit : barre, bande d'onglets,
//  contenu, barre du bas.
const TIROIR = `
<div id="FAM" data-hidden="false">
  <div id="FAM-toolbar">
    <div id="FAM-toolbar-inner">
      <span id="FAM-back" class="FAM-toolbar-button" title="Retour"><i class="fa fa-arrow-left">←</i></span>
      <h1 class="FAM-maintitle">Salon de Rhode</h1>
      <span id="FAM-menu-toggle" class="FAM-toolbar-button" title="Menu"><i class="fa fa-ellipsis-v">⋮</i></span>
      <div id="FAM-menu" style="visibility:hidden">
        <span class="FAM-menu-option"><i class="fa fa-home">⌂</i></span>
        <span class="FAM-menu-option"><span id="FAM-menu-avatar"><img src="${PORTRAIT}" alt=""></span></span>
        <span class="FAM-menu-option"><i class="fa fa-search">⌕</i></span>
      </div>
    </div>
  </div>
  <div id="FAM-tab-container">
    <div id="FAM-tabs">
      <div class="FAM-tab FAM-tab-active"><span class="FAM-tab-name">Salon</span></div>
      <div class="FAM-tab"><span class="FAM-tab-name">Hors-jeu</span></div>
    </div>
    <span id="FAM-tab-add"><i class="fa fa-plus">+</i></span>
  </div>
  <div id="FAM-content" class="FAM-viewing-topic">
    ${MESSAGE}
    ${MIEN}
  </div>
  <!-- LA BARRE DU BAS, DANS SON ORDRE RÉEL, relevé le 3 décembre :
       trombone, émoji, PUIS la zone de saisie, PUIS l'envoi. Le
       conteneur est un « span », et il porte la barre de temporisation.
       L'ordre importe : le harnais mesurait une zone de saisie posée
       en premier, qui n'est pas celle du forum. -->
  <div id="FAM-actions">
    <button id="FAM-attachment" type="button"><i class="fa fa-paperclip">📎</i><span id="FAM-attachment-total">0</span></button>
    <button id="FAM-emoji" type="button"><i class="fa fa-smile-o">☺</i></button>
    <span id="FAM-msg-container"><textarea id="FAM-msg" placeholder="Entrer un message"></textarea><span id="FAM-timeout-bar"></span></span>
    <button id="FAM-send" type="button" data-disabled="true"><i class="fa fa-paper-plane">➤</i></button>
  </div>
</div>`;

/*  ── LA LISTE D'UN FORUM, ET LE SECOND « + » À SA VRAIE PLACE ──────

    Le harnais posait `#FAM-new-topic` dans `#FAM-content`. Relevé le
    3 décembre dans le vrai tiroir : FAM le pose dans `#FAM-ACTIONS`,
    et c'est tout le sujet — cette barre-là est escamotée sur la liste
    d'un forum, et notre feuille y ajoutait un `overflow: hidden` qui
    rognait le bouton en entier. Le décor d'avant ne pouvait pas le
    voir, puisqu'il le rangeait ailleurs.

    (Le vrai balisage du bouton : deux icônes empilees, cercle puis
    signe. Pas d'accent grave dans ce commentaire, il vit dans un
    gabarit de chaine.) */
const BOUTON_NOUVEAU =
  '<span id="FAM-new-topic" class="fa-stack fa-2x" title="Nouveau sujet">' +
  '<i class="fa fa-circle fa-stack-2x">●</i>' +
  '<i class="fa fa-plus fa-stack-1x fa-inverse">+</i></span>';

const LISTE = `
<div class="FAM-pagination"></div>
<div class="FAM-chat FAM-topic">
  <span class="FAM-chat-icon fa-stack fa-lg"><i class="fa fa-circle fa-stack-2x">●</i><i class="fa fa-comments fa-stack-1x fa-inverse">☰</i></span>
  <div class="FAM-chat-avatar"><img src="${PORTRAIT}" alt=""></div>
  <div class="FAM-chat-title">Test</div>
  <div class="FAM-chat-date">Jake Dalziel Aujourd'hui à 15:55</div>
</div>`;

/*  LE FORMULAIRE QUE FAM MONTE À L'ARRIVÉE, relevé le 3 décembre après
    avoir cliqué sur la pastille : un titre, un corps, un bouton, et la
    rangée de champs cachés du vrai formulaire de Forumactif — dont les
    jetons, qu'on ne recopie évidemment pas ici. */
const FORMULAIRE = `
<div id="FAM-newtopic-box" class="FAM-content-block">
  <form name="fampost">
    <div class="FAM-row"><input id="FAM-topic-subject" class="FAM-inputbox" type="text" placeholder="Titre du sujet"></div>
    <div class="FAM-row"><textarea id="FAM-topic-message" class="FAM-inputbox" placeholder="Entrer un message"></textarea></div>
    <div class="FAM-row FAM-center"><button class="FAM-button" type="button">Démarrer un sujet</button></div>
  </form>
</div>`;

/*  LE LIEN DU GABARIT, tel que `viewforum_body` l'écrit chez nous :
    `button1 wm-forum__nouveau`, et plus `ion-edit`. C'est contre ce
    balisage-là que le sélecteur de FAM doit retomber sur ses pieds. */
const LIEN_NOUVEAU_SUJET = '<div class="topic-actions wm-forum__actions">' +
  '<a href="/post?f=1&amp;mode=newtopic" rel="nofollow" class="button1 wm-forum__nouveau">' +
  "Poster un nouveau sujet</a></div>";

/*  LE SCRIPT DU HARNAIS, qui appelle la VRAIE fonction de marquage sur
    le VRAI balisage. On ne pose plus `FAM-my-msg` à la main : FAM ne
    l'écrit pas dans la vue « sujet », et une classe inventée fait
    passer une feuille que le forum n'applique pas. */
const MARQUAGE = readFileSync(R + "js/harnais-sommaire.js", "utf8");

const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0;min-height:100%}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<!-- ET LA FEUILLE DE FAM APRÈS LA NÔTRE : c'est l'ordre réel, puisqu'il
     l'injecte au démarrage. Servie avant, ce harnais ne prouverait
     rien. -->
<style>${readFileSync(R + "data/fam-base.css", "utf8")}</style>
</head>
<body id="modernbb">
<nav class="wm-nav" aria-label="Navigation principale">
  <button type="button" class="wm-nav__logo" aria-expanded="false"><span class="wm-nav__losange">◈</span></button>
  <div class="wm-nav__liens"><a class="wm-nav__lien" href="/">Accueil</a></div>
  <div class="wm-nav__droite"></div>
</nav>
<div id="page-body"><div class="forabg" style="height:2000px">des forums</div>${LIEN_NOUVEAU_SUJET}</div>
<a id="FAM-button" class="wm-messenger-bulle" title="Tchat" role="button" tabindex="0"><i class="fa fa-comment">●</i></a>
${TIROIR}
<script>window.FAM = { select: { new_topic: 'a.ion-edit[href$="mode=newtopic"]' } };</script>
<script>${MARQUAGE}</script>
<script>window.wmHabillerLeMessenger(4);</script>
</body></html>`;

const nav = await chromium.launch(CHROME === undefined ? {} : { executablePath: CHROME });
const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
const soucis = [];
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
await p.route(
  "**/*",
  (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: page }),
);
await p.goto("https://exemple.test/");
await p.waitForTimeout(200);

function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

const lu = await p.evaluate(() => {
  const r = (s) => {
    const e = document.querySelector(s);
    if (e === null) return null;
    const b = e.getBoundingClientRect();
    return {
      x: Math.round(b.left),
      y: Math.round(b.top),
      d: Math.round(b.right),
      bas: Math.round(b.bottom),
      l: Math.round(b.width),
      h: Math.round(b.height),
    };
  };
  const c = (s, p) => {
    const e = document.querySelector(s);
    return e === null ? null : getComputedStyle(e)[p];
  };
  const tiroir = r("#FAM");
  const msg = document.querySelector(".FAM-msg");
  const av = r(".FAM-msg .FAM-msg-avatar");
  const bo = r(".FAM-msg .FAM-msg-box");
  return {
    tiroir,
    //  LA LARGEUR : on doit battre `width: 40%` et `min-width: 300px`.
    largeur: tiroir.l,
    //  LA HAUTEUR DU CONTENU : plus aucun `calc(100% - 69px)`. Le
    //  contenu doit remplir entre la bande d'onglets et la barre du bas,
    //  au pixel.
    contenu: r("#FAM-content"),
    barreHaut: r("#FAM-toolbar"),
    bandeOnglets: r("#FAM-tab-container"),
    barreBas: r("#FAM-actions"),
    //  L'ESPACE entre la barre du haut et la bande d'onglets.
    ecartBarreBande: r("#FAM-tab-container").y - r("#FAM-toolbar").bas,
    //  LE TITRE : centré dans la barre, horizontalement ET verticalement.
    titre: r(".FAM-maintitle"),
    //  L'ONGLET ACTIF contre le fond de la bande.
    fondBande: c("#FAM-tabs", "backgroundColor"),
    fondOngletActif: c(".FAM-tab.FAM-tab-active", "backgroundColor"),
    texteOngletActif: c(".FAM-tab.FAM-tab-active", "color"),
    accent: getComputedStyle(document.documentElement)
      .getPropertyValue("--wm-accent-primaire").trim(),
    plusOnglet: c("#FAM-tab-add", "color"),
    //  LE MESSAGE : ni contour ni rembourrage, et les deux blocs sur la
    //  même ligne.
    msgPadding: c(".FAM-msg", "padding"),
    msgBordure: c(".FAM-msg", "borderTopWidth") + " " + c(".FAM-msg", "borderBottomWidth"),
    msgAffichage: c(".FAM-msg", "display"),
    avatar: av,
    boite: bo,
    //  MÊME LIGNE : la boîte commence à droite de l'avatar, et leurs
    //  bandes verticales se croisent. Deux flottants qui se ratent
    //  donnent une boîte SOUS l'avatar — c'est le défaut signalé.
    memeLigne: bo.x >= av.d && bo.y < av.bas && av.y < bo.bas,
    //  La bulle ne doit pas déborder du tiroir.
    bulle: r(".FAM-msg .FAM-msg-content"),
    //  Mes messages se rangent à droite de leur colonne.
    maBulle: r(".FAM-msg[data-wm-mien] .FAM-msg-content"),
    maBoite: r(".FAM-msg[data-wm-mien] .FAM-msg-box"),
    //  ── LES SIX REPRISES DU 3 DÉCEMBRE ──────────────────────────
    marques: document.querySelectorAll(".FAM-msg[data-wm-mien]").length,
    messages: document.querySelectorAll(".FAM-msg").length,
    //  MON MESSAGE EST RETOURNÉ : l'avatar passe à droite de la boîte.
    monAvatar: r(".FAM-msg[data-wm-mien] .FAM-msg-avatar"),
    //  LA ZONE DE SAISIE à la hauteur des boutons, filet compris.
    hauteurSaisie: r("#FAM-msg-container").h,
    hauteurBouton: r("#FAM-send").h,
    //  L'ONGLET a de l'air dedans et autour.
    ongletPadding: c(".FAM-tab", "paddingLeft") + " " + c(".FAM-tab", "paddingRight"),
    ongletMarge: c(".FAM-tab", "marginRight"),
    //  LA LIGNE DU BAS traverse toute la bande, pas seulement les
    //  onglets : on compare la largeur du nœud qui la porte à celle
    //  du tiroir.
    porteLaLigne: c("#FAM-tab-container", "borderBottomWidth") !== "0px",
    largeurDeLaLigne: r("#FAM-tab-container").l,
    largeurDesOnglets: r("#FAM-tabs").l,
    //  LE BOUTON DU MENU est un carré, pas une bande.
    menu: r("#FAM-menu-toggle"),
    retour: r("#FAM-back"),
    //  LA BARRE DU BAS : du rembourrage, un écart, des boutons ronds.
    barrePadding: c("#FAM-actions", "padding"),
    barreEcart: c("#FAM-actions", "gap"),
    boutonRayon: c("#FAM-actions > button", "borderTopLeftRadius"),
    champ: r("#FAM-msg-container"),
    envoyer: r("#FAM-send"),
    //  LES ARRONDIS de la bulle.
    rayonBulle: c(".FAM-msg .FAM-msg-content", "borderTopLeftRadius"),
    rayonActions: c(".FAM-msg-actions", "borderTopLeftRadius"),
    msgOnline: msg.classList.contains("FAM-msg-online"),
  };
});

console.log("\n── LE CADRE ────────────────────────────────────────────");
dire("LE TIROIR FAIT 560 DE LARGE", lu.largeur === 560, `${lu.largeur} px`);
dire(
  "il est collé au bord gauche et descend jusqu'en bas",
  lu.tiroir.x === 0 && lu.tiroir.bas === 900,
  JSON.stringify(lu.tiroir),
);

console.log("\n── LA HAUTEUR, SANS LES TROIS `calc()` DE FAM ──────────");
//  C'est le contrôle qui vaut le plus cher : FAM découpe la hauteur en
//  `calc(100% - 69px)`, `- 110px` et `- 39px`. En colonne flex il n'en
//  reste aucune, et le contenu doit tomber AU PIXEL entre la bande
//  d'onglets et la barre du bas.
dire(
  "LE CONTENU REMPLIT EXACTEMENT LE RESTE",
  lu.contenu.y === lu.bandeOnglets.bas && lu.contenu.bas === lu.barreBas.y,
  JSON.stringify({
    contenu: [lu.contenu.y, lu.contenu.bas],
    bande: lu.bandeOnglets.bas,
    barreBas: lu.barreBas.y,
  }),
);
dire(
  "et les quatre bandes se suivent sans trou ni chevauchement",
  lu.barreHaut.bas <= lu.bandeOnglets.y && lu.barreBas.bas === lu.tiroir.bas,
  JSON.stringify({
    haut: lu.barreHaut.bas,
    bande: lu.bandeOnglets.y,
    bas: [lu.barreBas.y, lu.barreBas.bas],
    tiroir: lu.tiroir.bas,
  }),
);

console.log("\n── LA BARRE DU HAUT ────────────────────────────────────");
dire(
  "DE L'ESPACE ENTRE LA BARRE ET LA BANDE D'ONGLETS",
  lu.ecartBarreBande === 16,
  `${lu.ecartBarreBande} px`,
);
//  ── POURQUOI LE TITRE N'ÉTAIT PAS CENTRÉ ──────────────────────────
//  FAM donne 40 px de haut à la barre ; notre feuille lui donnait 20 de
//  rembourrage ; et notre propre `box-sizing: border-box` les faisait
//  entrer DANS les 40. Boîte de contenu : zéro pixel.
const centreTitre = lu.titre.x + lu.titre.l / 2;
const centreBarre = lu.barreHaut.x + lu.barreHaut.l / 2;
dire(
  "LE TITRE EST CENTRÉ HORIZONTALEMENT",
  Math.abs(centreTitre - centreBarre) <= 1,
  JSON.stringify({ titre: centreTitre, barre: centreBarre }),
);
dire(
  "ET VERTICALEMENT — c'est celui-là qui était faux",
  Math.abs((lu.titre.y + lu.titre.h / 2) - (lu.barreHaut.y + lu.barreHaut.h / 2)) <= 1,
  JSON.stringify({ titre: [lu.titre.y, lu.titre.h], barre: [lu.barreHaut.y, lu.barreHaut.h] }),
);
dire(
  "il tient dans sa barre, il n'en déborde pas",
  lu.titre.y >= lu.barreHaut.y && lu.titre.bas <= lu.barreHaut.bas,
  JSON.stringify({
    titre: [lu.titre.y, lu.titre.bas],
    barre: [lu.barreHaut.y, lu.barreHaut.bas],
  }),
);

console.log("\n── LES ONGLETS ────────────────────────────────────────");
dire(
  "L'ONGLET ACTIF PREND L'ACCENT, LA BANDE RESTE EN BLANC",
  lu.fondOngletActif !== lu.fondBande && lu.fondOngletActif.includes("39, 94, 122"),
  JSON.stringify({ actif: lu.fondOngletActif, bande: lu.fondBande }),
);
dire(
  "et son texte passe en inverse pour rester lisible dessus",
  lu.texteOngletActif.includes("255, 251, 247"),
  lu.texteOngletActif,
);
//  LE « + » DU BOUT DE BANDE. L'autre « + », celui qui crée une
//  conversation, vit dans la barre du bas et n'existe que sur la
//  liste d'un forum : il est mesuré plus bas, dans sa vraie vue.
dire(
  "LE « + » DES ONGLETS EST À L'ACCENT",
  lu.plusOnglet.includes("39, 94, 122"),
  lu.plusOnglet,
);

console.log("\n── UN MESSAGE ─────────────────────────────────────────");
dire(
  "NI CONTOUR NI REMBOURRAGE",
  lu.msgPadding === "0px" && lu.msgBordure === "0px 0px",
  JSON.stringify({ padding: lu.msgPadding, bordure: lu.msgBordure }),
);
//  ── CE QUI LES FAISAIT TOMBER L'UN SOUS L'AUTRE ───────────────────
//  L'avatar est annoncé à 48 et mesure 56 — deux pixels de rembourrage
//  et deux de bordure de chaque côté, non comptés —, et la boîte prend
//  `calc(100% - 48px)`. 100 % plus huit pixels : elle passait à la
//  ligne. Ce contrôle mesure les deux rectangles, il ne croit pas la
//  déclaration.
dire(
  "L'AVATAR ET LE CORPS SONT SUR LA MÊME LIGNE",
  lu.memeLigne,
  JSON.stringify({ avatar: [lu.avatar.x, lu.avatar.d], boite: [lu.boite.x, lu.boite.d] }),
);
dire(
  "et c'est une rangée flex, pas deux flottants",
  lu.msgAffichage === "flex",
  lu.msgAffichage,
);
dire(
  "la bulle ne déborde pas du tiroir",
  lu.bulle.d <= lu.tiroir.d,
  JSON.stringify({ bulle: lu.bulle.d, tiroir: lu.tiroir.d }),
);
dire(
  "MES messages se rangent à droite de leur colonne",
  Math.abs(lu.maBulle.d - lu.maBoite.d) <= 1,
  JSON.stringify({ bulle: lu.maBulle.d, boite: lu.maBoite.d }),
);

console.log("\n── LES SIX REPRISES DU 3 DÉCEMBRE ─────────────────────");

dire(
  "UN SEUL DES DEUX MESSAGES EST RECONNU COMME LE MIEN",
  lu.messages === 2 && lu.marques === 1,
  JSON.stringify({ messages: lu.messages, marques: lu.marques }),
);
dire(
  "   et il est retourné : mon avatar passe à droite de ma boîte",
  lu.monAvatar.x > lu.maBoite.x,
  JSON.stringify({ avatar: lu.monAvatar.x, boite: lu.maBoite.x }),
);
dire(
  "LA ZONE DE SAISIE FAIT LA HAUTEUR DES BOUTONS, FILET COMPRIS",
  lu.hauteurSaisie === lu.hauteurBouton,
  JSON.stringify({ saisie: lu.hauteurSaisie, bouton: lu.hauteurBouton }),
);
dire(
  "L'ONGLET A DU REMBOURRAGE ET DE LA MARGE",
  lu.ongletPadding === "12px 12px" && lu.ongletMarge === "4px",
  JSON.stringify({ padding: lu.ongletPadding, marge: lu.ongletMarge }),
);
dire(
  "LA LIGNE DU BAS TRAVERSE TOUTE LA BANDE, pas seulement les onglets",
  lu.porteLaLigne && lu.largeurDeLaLigne > lu.largeurDesOnglets,
  JSON.stringify({
    ligne: lu.largeurDeLaLigne,
    onglets: lu.largeurDesOnglets,
    portee: lu.porteLaLigne,
  }),
);
dire(
  "LE MENU ET LA FLÈCHE SONT DES CARRÉS, pas des bandes en hauteur",
  lu.menu.l === lu.menu.h && lu.retour.l === lu.retour.h && lu.menu.h < 44,
  JSON.stringify({ menu: [lu.menu.l, lu.menu.h], retour: [lu.retour.l, lu.retour.h] }),
);
dire(
  "la bulle est arrondie à 10, comme les blocs de la charte",
  lu.rayonBulle === "10px",
  lu.rayonBulle,
);

console.log("\n── LA BARRE DU BAS ────────────────────────────────────");
dire(
  "DU REMBOURRAGE ET UN ÉCART, plus une rangée de cases bord à bord",
  lu.barrePadding !== "0px" && lu.barreEcart !== "normal" && parseFloat(lu.barreEcart) > 0,
  JSON.stringify({ padding: lu.barrePadding, ecart: lu.barreEcart }),
);
dire(
  "les boutons sont des pastilles arrondies",
  parseFloat(lu.boutonRayon) >= 10,
  lu.boutonRayon,
);
dire(
  "le champ prend la largeur qui reste",
  lu.champ.l > lu.envoyer.l * 4,
  JSON.stringify({ champ: lu.champ.l, bouton: lu.envoyer.l }),
);
dire(
  "et tout tient dans le tiroir",
  lu.envoyer.d <= lu.tiroir.d && lu.champ.x >= lu.tiroir.x,
  JSON.stringify({ envoyer: lu.envoyer.d, tiroir: lu.tiroir.d }),
);
dire(
  "les trois boutons d'un message sont une pastille ronde",
  parseFloat(lu.rayonActions) >= 10,
  lu.rayonActions,
);

// ── LES DEUX ESCAMOTAGES DE FAM, QU'ON POURRAIT ÉCRASER ─────────────
//
//  FAM cache cette barre dans deux états, chaque fois avec une règle à
//  UN identifiant — que la nôtre, qui en a deux, écraserait sans bruit :
//  `#FAM-actions:empty` et `.FAM-viewing-forum + #FAM-actions`. Les
//  deux sont reposées dans la feuille 15, et c'est ici qu'on le prouve.
console.log("\n── CE QUE FAM ESCAMOTE, ET QU'ON N'A PAS CASSÉ ────────");
const escamote = await p.evaluate(() => {
  const barre = document.querySelector("#FAM-actions");
  const contenu = document.querySelector("#FAM-content");
  const garde = barre.innerHTML;

  contenu.className = "FAM-viewing-forum";
  const surUnForum = {
    h: Math.round(barre.getBoundingClientRect().height),
    padding: getComputedStyle(barre).padding,
  };
  contenu.className = "FAM-viewing-topic";

  barre.innerHTML = "";
  const vide = getComputedStyle(barre).display;
  barre.innerHTML = garde;

  return { surUnForum, vide, apres: getComputedStyle(barre).display };
});
dire(
  "SUR LA LISTE D'UN FORUM, LA BARRE RESTE ESCAMOTÉE",
  escamote.surUnForum.h === 0 && escamote.surUnForum.padding === "0px",
  JSON.stringify(escamote.surUnForum),
);
dire(
  "et vide, elle disparaît toujours",
  escamote.vide === "none",
  escamote.vide,
);
dire("elle revient quand on la remplit", escamote.apres === "flex", escamote.apres);

// ── CRÉER UN SUJET DEPUIS LE TIROIR ────────────────────────────────
console.log("\n── CRÉER UN SUJET DEPUIS LE TIROIR ────────────────────");
//
//  « Ce serait bien de pouvoir créer un nouveau sujet directement dans
//  le messenger. » Deux choses manquaient, et aucune des deux n'était
//  un manque de code : le crochet, et la place.
const creation = await p.evaluate((bouton) => {
  //  ON REMET LE SÉLECTEUR D'ORIGINE avant de mesurer. Depuis le
  //  4 décembre, la page appelle `wmHabillerLeMessenger` au
  //  chargement — comme le vrai forum — et celui-ci a donc DÉJÀ posé
  //  le nôtre. Sans cette remise à zéro, on comparerait le nôtre au
  //  nôtre.
  globalThis.FAM.select.new_topic = 'a.ion-edit[href$="mode=newtopic"]';
  const avant = globalThis.FAM.select.new_topic;
  const trouveAvant = document.querySelector(avant) !== null;
  globalThis.wmBrancherLeNouveauSujet();
  const apres = globalThis.FAM.select.new_topic;
  const cible = document.querySelector(apres);

  //  LE BOUTON À SA VRAIE PLACE, dans la barre du bas, pendant que le
  //  contenu est une liste de forum — c'est l'état où FAM le pose.
  const contenu = document.querySelector("#FAM-content");
  const barre = document.querySelector("#FAM-actions");
  const garde = { classe: contenu.className, html: barre.innerHTML };
  contenu.className = "FAM-viewing-forum";
  barre.innerHTML = bouton;
  const b = document.querySelector("#FAM-new-topic");
  const r = b.getBoundingClientRect();
  const tiroir = document.querySelector("#FAM").getBoundingClientRect();
  const s = getComputedStyle(b);
  const sb = getComputedStyle(barre);
  const place = {
    cote: Math.round(r.width),
    hauteur: Math.round(r.height),
    //  Rogné ou pas : une boîte de hauteur nulle avec `overflow:hidden`
    //  avalait le bouton en entier.
    rogne: sb.overflow === "hidden",
    //  Il doit déborder VERS LE HAUT, donc être au-dessus du bas du
    //  tiroir, et dedans.
    dansLeTiroir: r.top >= tiroir.top && r.bottom <= tiroir.bottom + 1,
    margeDroite: Math.round(tiroir.right - r.right),
    margeBasse: Math.round(tiroir.bottom - r.bottom),
    accent: s.backgroundColor,
    rond: s.borderRadius,
    ombre: s.boxShadow !== "none",
  };
  contenu.className = garde.classe;
  barre.innerHTML = garde.html;
  return {
    avant,
    trouveAvant,
    apres,
    trouve: cible !== null,
    adresse: cible?.getAttribute("href") ?? null,
    place,
  };
}, BOUTON_NOUVEAU);

dire(
  "LE SÉLECTEUR D'ORIGINE NE TROUVE RIEN dans notre gabarit",
  creation.trouveAvant === false,
  creation.avant,
);
dire(
  "le nôtre trouve le lien, et c'est bien le bon",
  creation.trouve && /mode=newtopic$/.test(creation.adresse ?? ""),
  `${creation.apres} → ${creation.adresse}`,
);
dire(
  "le bouton n'est plus rogné par la barre escamotée",
  creation.place.rogne === false && creation.place.cote > 0 && creation.place.hauteur > 0,
  JSON.stringify(creation.place),
);
dire(
  "il tient dans le tiroir, en bas à droite",
  creation.place.dansLeTiroir && creation.place.margeDroite >= 8 &&
    creation.place.margeBasse >= 8,
  `droite ${creation.place.margeDroite} · bas ${creation.place.margeBasse}`,
);
dire(
  "une pastille à la cible tactile, à l'accent, détachée de la liste",
  creation.place.cote === 44 && creation.place.hauteur === 44 &&
    creation.place.accent.includes("39, 94, 122") && creation.place.ombre,
  JSON.stringify({
    cote: [creation.place.cote, creation.place.hauteur],
    fond: creation.place.accent,
    rond: creation.place.rond,
    ombre: creation.place.ombre,
  }),
);

//  ET LE FORMULAIRE QUI S'OUVRE DERRIÈRE. Il n'avait jamais été
//  mesuré — faute d'y accéder. Ses deux champs sont les SEULS
//  `.FAM-inputbox` du tiroir : la règle qui les range en `taille/petit`
//  se croyait sur le champ du tchat, qui n'a pas cette classe.
const formulaire = await p.evaluate((html) => {
  const contenu = document.querySelector("#FAM-content");
  const garde = { html: contenu.innerHTML, classe: contenu.className };
  contenu.className = "FAM-viewing-newtopic";
  contenu.innerHTML = html;
  const lire = (s) => {
    const e = document.querySelector(s);
    const st = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    return { taille: st.fontSize, rayon: st.borderRadius, large: Math.round(r.width) };
  };
  const titre = lire("#FAM-topic-subject");
  const corps = lire("#FAM-topic-message");
  const bouton = lire(".FAM-button");
  const tiroir = Math.round(document.querySelector("#FAM").getBoundingClientRect().width);
  contenu.innerHTML = garde.html;
  contenu.className = garde.classe;
  return { titre, corps, bouton, tiroir };
}, FORMULAIRE);
dire(
  "les deux champs du formulaire sont à la taille des champs du site",
  formulaire.titre.taille === "13.5px" && formulaire.corps.taille === "13.5px",
  JSON.stringify([formulaire.titre.taille, formulaire.corps.taille]),
);
dire(
  "et le formulaire tient dans le tiroir",
  formulaire.titre.large <= formulaire.tiroir &&
    formulaire.corps.large <= formulaire.tiroir,
  JSON.stringify({ titre: formulaire.titre.large, tiroir: formulaire.tiroir }),
);

// ── LE BOUTON QUAND LE TIROIR EST OUVERT ───────────────────────────
console.log("\n── LE BOUTON QUAND LE TIROIR EST OUVERT ───────────────");
//
//  « Le bouton reste où il est et il passe par dessus les infos [...]
//  Quand le messenger est ouvert, changer l'icône par une croix. »
//  La reprise était écrite, et RIEN NE LA MESURAIT : ce harnais
//  n'appelait que la marque des messages. La photo du tiroir montrait
//  donc une bulle toujours posée sur le trombone, et personne ne
//  pouvait le dire.
const ouvert = await p.evaluate(() => {
  globalThis.wmHabillerLeMessenger(4);
  const b = document.querySelector("#FAM-button");
  const barre = document.querySelector("#FAM-actions");
  const tiroir = document.querySelector("#FAM");
  const rb = b.getBoundingClientRect();
  const ra = barre.getBoundingClientRect();
  const rt = tiroir.getBoundingClientRect();
  const av = getComputedStyle(b, "::before");
  const ap = getComputedStyle(b, "::after");
  const glyphe = b.querySelector("i");
  return {
    marque: b.getAttribute("data-wm-ouvert"),
    etiquette: b.getAttribute("aria-label"),
    //  LES DEUX BARRES DE LA CROIX, posées en CSS sur les pseudo-
    //  éléments, et le glyphe d'origine effacé.
    croix: av.content !== "none" && ap.content !== "none" &&
      av.transform !== "none" && ap.transform !== "none",
    glypheCache: glyphe === null ? null : getComputedStyle(glyphe).visibility,
    //  IL NE DOIT PLUS RECOUVRIR LA BARRE DE SAISIE : ni le trombone,
    //  ni l'émoji. On mesure le chevauchement, pas l'intention.
    chevauche: rb.right > ra.left + 1 && rb.left < ra.right - 1 &&
      rb.bottom > ra.top + 1 && rb.top < ra.bottom - 1,
    aDroite: Math.round(rt.right - rb.right),
  };
});
dire(
  "LE BOUTON SAIT QUE LE TIROIR EST OUVERT",
  ouvert.marque === "oui" && ouvert.etiquette === "Fermer le tchat",
  JSON.stringify({ marque: ouvert.marque, etiquette: ouvert.etiquette }),
);
dire(
  "et il porte une croix, le glyphe de bulle effacé",
  ouvert.croix && ouvert.glypheCache === "hidden",
  JSON.stringify({ croix: ouvert.croix, glyphe: ouvert.glypheCache }),
);
dire(
  "IL NE RECOUVRE PLUS LA BARRE DE SAISIE",
  ouvert.chevauche === false,
  `chevauchement ${ouvert.chevauche} · bord droit du tiroir à ${ouvert.aDroite} px`,
);

//  ET SUR UN TÉLÉPHONE, où le tiroir prend tout l'écran : la marge de
//  droite n'existe plus, donc la règle d'au-dessus l'enverrait hors
//  de l'écran. Elle est doublée sous 760 — et c'est mesuré ici, pas
//  supposé.
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(120);
const etroit = await p.evaluate(() => {
  const b = document.querySelector("#FAM-button");
  const barre = document.querySelector("#FAM-actions");
  const rb = b.getBoundingClientRect();
  const ra = barre.getBoundingClientRect();
  return {
    dansLEcran: rb.left >= 0 && rb.right <= globalThis.innerWidth,
    chevauche: rb.right > ra.left + 1 && rb.left < ra.right - 1 &&
      rb.bottom > ra.top + 1 && rb.top < ra.bottom - 1,
    auDessus: Math.round(ra.top - rb.bottom),
  };
});
dire(
  "À 390 PX, IL RESTE DANS L'ÉCRAN et au-dessus de la barre",
  etroit.dansLEcran && etroit.chevauche === false && etroit.auDessus >= 0,
  JSON.stringify(etroit),
);
await p.setViewportSize({ width: 1280, height: 900 });
await p.waitForTimeout(120);

//  LE COMPTEUR DE PIÈCES JOINTES, qui traînait un zéro dans le coin
//  du tiroir.
const pieces = await p.evaluate(() => {
  const c = document.querySelector("#FAM-attachment-total");
  const bouton = document.querySelector("#FAM-attachment");
  const aZero = { marque: c.getAttribute("data-wm-vide"), vu: getComputedStyle(c).display };
  c.textContent = "2";
  globalThis.wmHabillerLeMessenger(4);
  const r = c.getBoundingClientRect();
  const rb = bouton.getBoundingClientRect();
  const aDeux = {
    marque: c.getAttribute("data-wm-vide"),
    vu: getComputedStyle(c).display,
    //  SUR SON BOUTON, et plus dans le coin de la barre : on mesure la
    //  distance entre les deux coins, pas le CSS.
    surLeBouton: Math.abs(r.right - rb.right) <= 4 && Math.abs(r.top - rb.top) <= 4,
  };
  c.textContent = "0";
  globalThis.wmHabillerLeMessenger(4);
  return { aZero, aDeux };
});
dire(
  "UN COMPTEUR DE PIÈCES JOINTES À ZÉRO NE S'AFFICHE PAS",
  pieces.aZero.marque === "oui" && pieces.aZero.vu === "none",
  JSON.stringify(pieces.aZero),
);
dire(
  "et dès qu'il compte, il se pose sur le trombone",
  pieces.aDeux.marque === "non" && pieces.aDeux.vu !== "none" && pieces.aDeux.surLeBouton,
  JSON.stringify(pieces.aDeux),
);

// ── LES TROIS AVATARS NE S'ÉCRASENT PLUS ───────────────────────────
console.log("\n── LES TROIS AVATARS NE S'ÉCRASENT PLUS ───────────────");
//
//  « Certaines images sont déformées aussi. » Le décor servait un GIF
//  de 1 × 1 : rien ne pouvait paraître écrasé. Il sert maintenant un
//  portrait de 400 × 640, comme le forum.
const avatars = await p.evaluate((liste) => {
  const contenu = document.querySelector("#FAM-content");
  const garde = { html: contenu.innerHTML, classe: contenu.className };
  //  LA LISTE D'UN FORUM, pour le troisième avatar : il n'existe que
  //  là, et le harnais ne montrait jamais cette vue.
  contenu.className = "FAM-viewing-forum";
  contenu.innerHTML = liste;
  const mesure = (s) =>
    [...document.querySelectorAll(s)].map((i) => {
      const r = i.getBoundingClientRect();
      const st = getComputedStyle(i);
      return {
        ou: s,
        ajustement: st.objectFit,
        position: st.objectPosition,
        boite: [Math.round(r.width), Math.round(r.height)],
        naturel: [i.naturalWidth, i.naturalHeight],
      };
    });
  const r = [
    ...mesure("#FAM .FAM-chat-avatar img"),
    ...mesure("#FAM #FAM-menu-avatar img"),
  ];
  contenu.innerHTML = garde.html;
  contenu.className = garde.classe;
  return [...r, ...mesure("#FAM .FAM-msg-avatar img")];
}, LISTE);
dire(
  "les avatars sont bien des portraits, pas des carrés",
  avatars.length > 0 && avatars.every((a) => a.naturel[0] === 400 && a.naturel[1] === 640),
  JSON.stringify(avatars.map((a) => a.naturel)),
);
dire(
  "et chacun est recadré, pas aplati",
  avatars.every((a) => a.ajustement === "cover"),
  JSON.stringify(avatars.map((a) => `${a.ou} ${a.ajustement}`)),
);
dire(
  "recadré PAR LE HAUT, là où est le visage",
  avatars.every((a) => a.position.startsWith("50%") && a.position.endsWith("0%")),
  JSON.stringify(avatars.map((a) => a.position)),
);

// ── EN THÈME SOMBRE ────────────────────────────────────────────────
console.log("\n── EN THÈME SOMBRE ────────────────────────────────────");
//  `body.wm-sombre`, ET PAS `data-wm-theme` : cet attribut n'est un
//  sélecteur nulle part dans la charte. Ce harnais a donc mesuré le
//  thème CLAIR pendant deux semaines, en annonçant le sombre — cinq
//  rapports de contraste justes, pour le mauvais thème.
await p.evaluate(() => document.body.classList.add("wm-sombre"));
await p.waitForTimeout(120);
const sombre = await p.evaluate(() => {
  const lire = (s, p) => {
    const e = document.querySelector(s);
    return e === null ? null : getComputedStyle(e)[p];
  };
  //  Le contraste d'un texte sur son fond, calculé et pas supposé.
  const voie = (t) => (t.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const lum = (c) => {
    const [r, g, b] = voie(c).slice(0, 3).map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const rapport = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
  };
  return {
    ongletActif: rapport(
      lire(".FAM-tab.FAM-tab-active", "color"),
      lire(".FAM-tab.FAM-tab-active", "backgroundColor"),
    ),
    bulle: rapport(
      lire(".FAM-msg .FAM-msg-content", "color"),
      lire(".FAM-msg .FAM-msg-content", "backgroundColor"),
    ),
    maBulle: rapport(
      lire(".FAM-msg[data-wm-mien] .FAM-msg-content", "color"),
      lire(".FAM-msg[data-wm-mien] .FAM-msg-content", "backgroundColor"),
    ),
    titre: rapport(lire(".FAM-maintitle", "color"), lire("#FAM", "backgroundColor")),
    champ: rapport(lire("#FAM-msg", "color"), lire("#FAM-msg-container", "backgroundColor")),
  };
});
for (const [quoi, r] of Object.entries(sombre)) {
  dire(`${quoi} : ${r} contre son fond`, r >= 4.5, `${r}`);
}

//  UNE PHOTO DU TIROIR, QUAND ON LA DEMANDE. Les six reprises du
//  3 décembre se mesurent, mais « c'est pas propre » se regarde.
if (Deno.args.includes("--photo")) {
  //  SIX VUES, ET PAS UNE. Le tiroir a trois états — une conversation,
  //  la liste d'un forum, le formulaire de création — et deux thèmes.
  //  Une seule photo du premier état en sombre a laissé passer, des
  //  semaines durant, une pastille invisible dans le second.
  //  CHAQUE ÉTAT AVEC SA PROPRE BARRE DU BAS : la composition pour une
  //  conversation, la pastille pour une liste, rien pour le
  //  formulaire. Sans cela, la photo d'un état garde la barre du
  //  précédent — et montre un tiroir qui n'existe pas.
  const COMPOSITION = await p.evaluate(() => document.querySelector("#FAM-actions").innerHTML);
  const etats = [
    ["sujet", "FAM-viewing-topic", MESSAGE + MIEN, COMPOSITION],
    ["liste", "FAM-viewing-forum", LISTE, BOUTON_NOUVEAU],
    ["nouveau", "FAM-viewing-newtopic", FORMULAIRE, ""],
  ];
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => {
      document.body.classList.toggle("wm-sombre", t === "sombre");
    }, theme);
    for (const [nom, classe, contenu, actions] of etats) {
      await p.evaluate(([classe, contenu, actions]) => {
        const c = document.querySelector("#FAM-content");
        c.className = classe;
        c.innerHTML = contenu;
        document.querySelector("#FAM-actions").innerHTML = actions;
      }, [classe, contenu, actions]);
      //  LES VRAIES FONCTIONS APRÈS CHAQUE INJECTION : sans elles, la
      //  photo montre un tiroir que le module n'a pas encore touché —
      //  mes messages à gauche, le bouton en bulle de départ.
      await p.evaluate(() => {
        globalThis.wmHabillerLeMessenger(4);
      });
      await p.waitForTimeout(80);
      const t = await p.$("#FAM");
      if (t === null) continue;
      const fichier = `apercu-messenger-${nom}-${theme}.png`;
      await t.screenshot({ path: R + fichier });
      console.log("photo : " + fichier);
    }
  }
}

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
