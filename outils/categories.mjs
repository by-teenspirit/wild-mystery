// ════════════════════════════════════════════════════════════════════
//  outils/categories.mjs — les lignes de catégorie, dans un vrai
//  navigateur, et À PARTIR DES GABARITS EUX-MÊMES.
//
//  ── POURQUOI CE HARNAIS N'EXISTAIT PAS, ET AURAIT DÛ ────────────────
//
//  Quatre tournées de CSS sur les catégories entre le 8 et le 9
//  octobre, et chacune vérifiée à l'œil sur des captures. D'où quatre
//  allers-retours : le rang, la typo de l'en-tête, le bouton de repli,
//  l'écart des compteurs, l'avatar du dernier posteur, les trois
//  étages de la colonne d'identité. Rien de tout ça n'était gardé.
//
//  ── CE QUI LE REND DIFFÉRENT DES AUTRES ─────────────────────────────
//
//  Les autres harnais servent un décor écrit à la main, relevé sur le
//  forum. Celui-ci RÉSOUT LE GABARIT : il lit
//  `templates/index_box.html` et `templates/index_box.nouveau.html`,
//  remplace les variables de Forumactif par des valeurs, et sert les
//  deux pages. Un gabarit modifié change donc ce qui est testé, ce qui
//  est tout l'intérêt — on ne teste pas une copie du gabarit, on teste
//  le gabarit.
//
//  ── LA QUESTION À LAQUELLE IL RÉPOND ────────────────────────────────
//
//  « Pourquoi on a pas du tout touché à l'index box ? » Parce qu'on
//  stylait autour. Ce harnais mesure les deux rendus et demande qu'ils
//  soient les MÊMES : le gabarit neuf doit donner, sans le script, ce
//  que l'ancien ne donnait qu'avec.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";

const CHROME = [
  //  L'ENVIRONNEMENT D'ABORD : ces chemins sont ceux de l'image du
  //  CI, et ils ne valent que là. Ailleurs, Playwright retombait sur
  //  son `headless_shell` et s'arrêtait sur « Executable doesn't
  //  exist » — un harnais qu'on ne peut pas lancer chez soi n'est
  //  lancé que par le CI, c'est-à-dire trop tard.
  Deno.env.get("CHROME"),
  "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  "/opt/pw-browsers/chromium/chrome-linux64/chrome",
].filter((c) => c !== undefined).find((c) => {
  try {
    readFileSync(c);
    return true;
  } catch {
    return false;
  }
});

const R = new URL("..", import.meta.url).pathname;

// ── le résolveur de gabarit ─────────────────────────────────────────

/** Un carré de 2 px, pour que les images aient une taille sans réseau. */
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAD0lEQVR4nGP4z8DAxIAEAB0GAwMBHe4bAAAAAElFTkSuQmCC";

/** Les variables, par leur nom COMPLET tel que le gabarit l'écrit.
 *
 *  `L_FORUM` porte son `<h2>` : c'est le point qui m'a fait mesurer
 *  faux le 9 octobre. J'avais relevé `div.table-title` — en Nunito,
 *  correctement — alors que le texte visible est le `<h2>` DEDANS, que
 *  `#modernbb .table-title h2` habille directement. Le `<h2>` ne vient
 *  pas du gabarit, il vient de la variable : on ne peut le voir qu'en
 *  la résolvant. */
const VARS = {
  "catrow.tablehead.L_FORUM": '<h2><a href="/f1-avant-de-partir">AVANT DE PARTIR</a></h2>',
  "catrow.forumrow.FORUM_FOLDER_IMG": PIXEL,
  //  CE QUE FORUMACTIF MET DANS L'ALT : le nom du forum, puis l'état.
  //  C'est la seule chose qui distingue un forum à lire d'un forum
  //  déjà lu pour qui n'a que la voix.
  "catrow.forumrow.L_FORUM_FOLDER_ALT": "WILD MYSTERY New",
  "catrow.forumrow.INC_LEVEL": "10px",
  "catrow.forumrow.INC_LEVEL_LEFT": "0px",
  "catrow.forumrow.INC_LEVEL_RIGHT": "0px",
  "catrow.forumrow.LEVEL": "3",
  "catrow.forumrow.U_VIEWFORUM": "/f9-les-fiches",
  "catrow.forumrow.FORUM_NAME": "Les fiches de présentation",
  //  Une description LONGUE, pour que la barre de défilement ait une
  //  raison d'apparaître : c'est ce qui se mesure.
  "catrow.forumrow.FORUM_DESC":
    "On y dépose sa fiche avant de jouer, et on attend qu'un MJ la valide. " +
    "Les modèles sont épinglés en haut du forum, et le règlement vaut aussi " +
    "ici : pas de pokémon légendaire, pas de niveau de départ au-dessus de " +
    "quinze, et une image par fiche au maximum.",
  "catrow.forumrow.L_LINKS": "",
  "catrow.forumrow.LINKS":
    '<a class="gensmall" href="/f10-en-cours">En cours de validation</a>, ' +
    '<a class="gensmall" href="/f11-validees">Validées</a>, ' +
    '<a class="gensmall" href="/f12-modeles">Modèles de fiche</a>',
  "catrow.forumrow.TOPICS": "12",
  "catrow.forumrow.POSTS": "436",
  "catrow.forumrow.avatar.LAST_POST_AVATAR": `<img src="${PIXEL}" alt="" />`,
  "catrow.forumrow.U_LATEST_TOPIC": "/t99-ramener-un-fossile-a-la-vie",
  "catrow.forumrow.LATEST_TOPIC_TITLE": "Ramener un fossile à la vie",
  "catrow.forumrow.LATEST_TOPIC_NAME": "Ramener un fossile à la vie",
  //  LA DATE ET L'AUTEUR SONT DANS UNE SEULE VARIABLE, séparés par un
  //  `<br>` que Forumactif écrit lui-même. C'est la raison pour
  //  laquelle `recomposerLesDerniersMessages` ne peut pas être remplacé
  //  par du gabarit : un gabarit ne découpe pas le contenu d'une
  //  variable.
  "catrow.forumrow.USER_LAST_POST":
    'Mar 2 Avr 2024 - 18:42<br />Invité&nbsp;<a href="/t99p" class="last-post-icon">' +
    '<i class="ion-ios-arrow-right"></i></a>',
  L_TOPICS: "Sujets",
  L_POSTS: "Messages",
  L_LASTPOST: "Dernier message",
};

/** Les blocs qu'on garde, et combien de fois. Les autres sont retirés
 *  avec leur contenu — c'est ce que fait Forumactif quand la condition
 *  n'est pas remplie. */
const BLOCS = {
  catrow: 1,
  tablehead: 1,
  forumrow: 3,
  tablefoot: 1,
  avatar: 1,
  switch_topic_title: 1,
  ads: 0,
  switch_moderators_links: 0,
  switch_forum_images: 0,
  switch_user_logged_in: 0,
  //  LA BARRE DU BAS EST SERVIE : elle porte les trois palmarès et le
  //  lien des cookies, et c'est elle qui portait le filet du haut.
  switch_on_index: 1,
  switch_delete_cookies: 1,
};

/** Résout un gabarit Forumactif : les blocs d'abord, les variables
 *  ensuite.
 *
 *  Le moteur de Forumactif rend le VIDE pour une variable qu'il ne sait
 *  pas résoudre. On fait pareil, et c'est important : c'est comme ça
 *  qu'on voit qu'une variable mal préfixée ne sert à rien. */
function resoudre(gabarit) {
  let s = gabarit;

  //  Les blocs, du plus intérieur au plus extérieur : on résout en
  //  boucle jusqu'à ce qu'il n'en reste plus.
  for (let garde = 0; garde < 50; garde += 1) {
    //  Un bloc SANS autre bloc dedans : c'est celui qu'on peut résoudre
    //  sans risque.
    const m = s.match(
      /<!--\s*BEGIN (\w+)\s*-->((?:(?!<!--\s*(?:BEGIN|END)\s)[\s\S])*?)<!--\s*END \1\s*-->/,
    );
    if (m === null) break;
    const [tout, nom, dedans] = m;
    const n = BLOCS[nom];
    if (n === undefined) throw new Error(`bloc inconnu dans le gabarit : ${nom}`);
    s = s.replace(tout, dedans.repeat(n));
  }
  if (/<!--\s*BEGIN /.test(s)) throw new Error("des blocs n'ont pas été résolus");

  //  LE jQUERY DU GABARIT S'EN VA. Il n'y a pas de jQuery sur une page
  //  de harnais, et le charger pour trois lignes de code ferait
  //  dépendre le test d'un CDN. Son effet — le bouton de repli ajouté
  //  au `.header` — est reproduit par `poserLeBouton`, qui cite le
  //  code d'origine.
  s = s.replace(/<script[\s\S]*?<\/script>/g, "");

  //  Les variables. Tout ce qui reste en `{…}` rend le vide, comme
  //  Forumactif.
  return s.replace(/\{([\w.]+)\}/g, (_, nom) => VARS[nom] ?? "");
}

/** Ce que fait le jQuery du gabarit, lignes 164-167 :
 *
 *      $(btn_collapse).clone().attr('id', 'forabg' + i)
 *                     .appendTo($(this).find('.header'));
 *
 *  On le reproduit plutôt que de charger jQuery : le bouton de repli
 *  doit être ALIGNÉ avec le titre de l'en-tête, et c'est ça qu'on
 *  mesure. Le `.header` d'un `.forabg`, c'est le `li.header`. */
const BOUTON = `<div class="btn-collapse" id="forabg0">
  <i class="ion-android-add-circle hidden"></i><i class="ion-android-remove-circle"></i>
</div>`;

function poserLeBouton(html) {
  return html.replace("</dl>\n\t\t\t\t\t</li>", `</dl>${BOUTON}</li>`)
    .replace(/(<li class="header">[\s\S]*?<\/dl>)/, `$1${BOUTON}`);
}

/** Le `.statistics` de l'index : le module « qui est en ligne » le lit,
 *  et sans lui il se tait. Ici il n'intéresse personne, mais sa
 *  présence évite un décor à moitié réel. */
const STATS = `
<div class="statistics"><div class="wrap">
  <div class="statistics-item">Nos membres ont posté un total de <strong>436</strong> messages</div>
  <div class="statistics-item">Nous avons <strong>3</strong> membres enregistrés</div>
  <div class="statistics-item">L'utilisateur enregistré le plus récent est <strong><a href="/u4">Compte de test</a></strong></div>
</div></div>`;

/*  ── CE QUE MODERNBB IMPOSE, ET QU'ON NE SERVAIT PAS ───────────────
 *
 *  « Je vois l'image mais elle est toute petite », 9 octobre : la
 *  photo du bandeau était dessinée en 33 × 33 au milieu d'une bande de
 *  1326. La cause est dans `11-ltr.css`, le CSS de base de Forumactif,
 *  qu'on ne possède pas :
 *
 *      dl.icon { background-size: 33px 33px !important }
 *
 *  Un `!important` d'une feuille qu'on ne possède pas bat tout — même
 *  un style en ligne, vérifié dans le navigateur.
 *
 *  AUCUN HARNAIS NE POUVAIT L'ATTRAPER : ils servent notre feuille
 *  seule. On sert donc ici les déclarations de la base dont on sait
 *  qu'elles se battent avec les nôtres, AVANT la nôtre et avec leur
 *  `!important`. La liste est courte et elle grandira à mesure qu'on
 *  en trouve.
 *
 *  Le vrai remède : verser `11-ltr.css` dans le dépôt et le servir en
 *  entier. 233 Ko, à exporter depuis le panneau d'administration. */
const BASE_MODERNBB = `
dl.icon { background-size: 33px 33px !important; }
.linklist { margin-top: 24px; margin-bottom: 24px; }
.linklist.top { border-bottom: 1px solid rgba(0,0,0,.1); padding-bottom: 6px; }
.linklist.bottom { border-top: 1px solid rgba(0,0,0,.1); }
`;

const page = (corps) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${BASE_MODERNBB}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>body{margin:0;background:var(--wm-fond-page)}#page-body{padding:24px}</style>
</head><body id="modernbb">
<!--  LE .modern-resp ÉTAIT MANQUANT, ET CE HARNAIS ÉTAIT AVEUGLE SANS LUI.
      Relevé le 14 octobre sur le forum en ligne : ModernBB enveloppe
      toute la page dans div.conteneur_minwidth_IE.modern-resp, enfant
      direct du body. Ce n'est pas dans index_box — c'est overall_header
      qui le pose, et le harnais ne monte qu'index_box.

      Conséquence : les quatre règles de 01-deflottement qui défont le
      repli de ModernBB sont toutes préfixées .modern-resp. Sans cet
      ancêtre, AUCUNE ne s'appliquait ici. Le harnais relevait un
      rembourrage de 0 sur dd.dterm quand le vrai forum en avait 18
      imposés par un !important — il mesurait une page qui n'existe
      nulle part, et il est resté vert pendant que la ligne de forum
      faisait 120 de haut au lieu de 92.

      C'est la même leçon que data/fam-base.css pour le messenger : un
      harnais qui ne sert que notre feuille, sur un DOM qui n'est pas
      celui de la base, ne voit pas ce contre quoi on se bat. -->
<div class="conteneur_minwidth_IE modern-resp"><div id="page-body">
${corps}
${STATS}
</div></div></body></html>`;

const ANCIEN = poserLeBouton(resoudre(readFileSync(R + "templates/index_box.html", "utf8")));
const NOUVEAU = poserLeBouton(
  resoudre(readFileSync(R + "templates/index_box.nouveau.html", "utf8")),
);

// ── le harnais ──────────────────────────────────────────────────────

const nav = await chromium.launch(CHROME === undefined ? {} : { executablePath: CHROME });
const soucis = [];
const dire = (nom, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "DÉFAUT"} ${nom}${detail ? " — " + detail : ""}`);
  if (!ok) soucis.push(nom + (detail ? " — " + detail : ""));
};

/** Ouvre un décor, avec ou sans le paquet. */
async function ouvrir(corps, { avecScript = true } = {}) {
  const p = await nav.newPage({ viewport: { width: 1440, height: 1200 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const u = r.request().url();
    //  LE SWITCHEROO EST SERVI VIDE. Depuis le 31 octobre il se charge
    //  aussi pour une visiteuse déconnectée, donc ces deux scripts
    //  partent sur toutes les pages. Sans route, le serveur du harnais
    //  rendait la page HTML en réponse et le navigateur essayait de
    //  l'exécuter : « Unexpected token < ». Seul `navigation.mjs`
    //  charge le vrai switcheroo, depuis sa source.
    if (/(monomer|switcheroo)\.js/.test(u)) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u.endsWith("/js/wild-mystery.js")) {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/wild-mystery.js", "utf8"),
      });
    }
    if (/\/data\/\w|\.json$/.test(u)) return r.fulfill({ status: 404, body: "" });
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: page(corps) });
  });
  await p.goto("http://wild-mystery.test/");
  if (avecScript) await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(400);
  return p;
}

/** Tout ce qu'on veut savoir d'une ligne de forum, mesuré. */
const MESURER = () => {
  const r = (s) => {
    const e = document.querySelector(s);
    if (e === null) return null;
    const b = e.getBoundingClientRect();
    return {
      x: Math.round(b.x),
      y: Math.round(b.y),
      w: Math.round(b.width),
      h: Math.round(b.height),
    };
  };
  const ligne = document.querySelector("li.row");
  const titre = document.querySelector("li.header .table-title h2");
  const desc = document.querySelector("li.row .wm-forum__description");
  const sujets = document.querySelector("li.row dd.topics");
  const messages = document.querySelector("li.row dd.posts");
  const s = (e) => (e === null ? null : getComputedStyle(e));
  return {
    pastille: r("li.row .wm-pastille"),
    pastilleImg: r("li.row .wm-pastille img"),
    //  L'ÉTAT DU FORUM, DIT À VOIX HAUTE. On avait vidé cet `alt` en
    //  pensant qu'il doublait le nom du forum écrit juste à côté : il
    //  ne le double pas, il dit l'état. Remis le 9 décembre, à sa
    //  demande — « je veux que l'icône nouveau / pas de nouveau /
    //  verrouillé vienne du PA ».
    pastilleAlt: (() => {
      const i = document.querySelector("li.row .wm-pastille img");
      return i === null ? null : {
        alt: i.getAttribute("alt"),
        title: i.getAttribute("title"),
      };
    })(),
    //  LE FOND EN LIGNE NE DOIT PLUS ÊTRE LÀ : avec le gabarit neuf il
    //  n'y a jamais été, avec l'ancien le script l'efface.
    fondEnLigne: /url\(/.test(
      document.querySelector("li.row dl.icon")?.getAttribute("style") ?? "",
    ),
    avatar: r("li.row .lastpost-avatar"),
    //  La description défile, le titre et les sous-forums NON.
    descOverflow: s(desc)?.overflowY ?? null,
    descHauteur: desc === null ? null : Math.round(desc.getBoundingClientRect().height),
    titreOverflow: s(document.querySelector("li.row a.forumtitle"))?.overflowY ?? null,
    sousForumsOverflow: s(document.querySelector("li.row .wm-sous-forums"))?.overflowY ?? null,
    //  Les virgules entre sous-forums sont parties, et les liens sont
    //  regroupés.
    //  SUR LA PREMIÈRE LIGNE SEULEMENT : le décor en sert trois, et
    //  compter les trois répondrait « neuf sous-forums » à la question
    //  « combien par ligne ».
    sousForums: ligne === null
      ? 0
      : ligne.querySelectorAll(".wm-sous-forums a.wm-sous-forum").length,
    virgules: (ligne?.querySelector(".wm-sous-forums")?.textContent ?? "").includes(","),
    //  Le `<strong></strong>` vide que la variable mal préfixée laissait
    //  traîner en fin de ligne.
    strongVides: ligne === null ? 0 : [...ligne.querySelectorAll("dd.dterm strong")]
      .filter((e) => (e.textContent ?? "").trim() === "").length,
    //  L'écart entre le compteur de sujets et celui de messages.
    ecartCompteurs: sujets === null || messages === null ? null : Math.round(
      messages.getBoundingClientRect().top - sujets.getBoundingClientRect().bottom,
    ),
    //  Le bouton de repli, aligné avec le titre de l'en-tête.
    bouton: r(".btn-collapse"),
    titreEnTete: titre === null ? null : {
      ...r("li.header .table-title h2"),
      police: s(titre).fontFamily,
      taille: s(titre).fontSize,
    },
    //  Les trois lignes du dernier message, recomposées.
    dernier: {
      date: document.querySelector("li.row .wm-dernier__date")?.textContent.trim() ?? null,
      qui: document.querySelector("li.row .wm-dernier__qui")?.textContent.trim() ?? null,
      fleche: document.querySelector("li.row .wm-dernier__qui .last-post-icon") !== null,
    },
    //  ── LE VOILE NE DOIT PAS NOYER LA PHOTO ─────────────────────
    //
    //  « Où est le bandeau de fond de l'en-tête ? » Il y était, sous
    //  un voile de 48 à 72 %. La photo de Rhode a une luminance de
    //  0,111 ; sous 72 % de `fond-nuit` elle tombait à 0,048 et son
    //  relief passait de (0,191 · 0,055) à (0,071 · 0,033). Un
    //  rectangle brun.
    //
    //  On garde donc la MAIN sur la couche de devant : son opacité
    //  doit rester sous 20 %. Ce qui protège le texte, c'est l'ombre
    //  portée, pas le voile — et on vérifie qu'elle est là.
    bandeau: (() => {
      const e = document.querySelector("li.header dl.icon");
      if (e === null) return null;
      const s = getComputedStyle(e);
      const fond = s.backgroundImage;
      //  TOUT CE QUI EST AVANT `url(` EST DEVANT LA PHOTO. On ne
      //  découpe pas sur les virgules : un dégradé en contient, et
      //  découper là rendait « linear-gradient(100deg » comme
      //  première couche — sans alpha, donc sans rien à mesurer. Le
      //  harnais disait alors `null` et laissait passer n'importe quel
      //  voile, ce qui est la panne exacte qu'il doit attraper.
      const devant = fond.slice(0, fond.indexOf("url("));
      const alphas = [...devant.matchAll(/\/\s*([0-9.]+)\s*\)/g)].map((m) => Number(m[1]));
      const titre = document.querySelector("li.header .table-title h2");
      return {
        aLaPhoto: /url\(/.test(fond),
        couchesDevant: alphas.length,
        voileMax: alphas.length === 0 ? null : Math.max(...alphas),
        taille: s.backgroundSize.split(",")[0].trim(),
        ombreDuTitre: titre === null ? null : getComputedStyle(titre).textShadow,
        hauteur: Math.round(e.getBoundingClientRect().height),
      };
    })(),
    rang: document.querySelector("li.header dl.icon")?.dataset.wmRang ?? null,
    lignes: document.querySelectorAll("li.row").length,
    hauteurLigne: ligne === null ? null : Math.round(ligne.getBoundingClientRect().height),
    debord: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
};

// ── 1 · l'ancien gabarit, avec le script : l'état d'aujourd'hui ─────
const p1 = await ouvrir(ANCIEN);
const avant = await p1.evaluate(MESURER);
dire(
  "L'ANCIEN GABARIT + LE SCRIPT DONNE TROIS LIGNES",
  avant.lignes === 3,
  JSON.stringify({
    lignes: avant.lignes,
    hauteur: avant.hauteurLigne,
  }),
);
dire(
  "la pastille fait 48, l'image 36",
  avant.pastille?.w === 48 && avant.pastilleImg?.w === 36,
  JSON.stringify({ pastille: avant.pastille, img: avant.pastilleImg }),
);
//  PAS D'ALT SUR L'ANCIEN GABARIT, et ce n'est pas un oubli : l'image
//  y est un fond en ligne, `background: url(…)`. Il n'y a aucun texte
//  à reprendre, et le script n'a que l'adresse du fichier. Deviner
//  l'état depuis « no-new.png » marcherait aujourd'hui et casserait le
//  jour où elle pose ses propres images dans le panneau.
dire(
  "l'ancien gabarit n'a pas d'état à dire",
  avant.pastilleAlt?.alt === "",
  JSON.stringify(avant.pastilleAlt),
);
dire("le fond en ligne a été effacé par le script", avant.fondEnLigne === false);
dire(
  "l'avatar du dernier posteur fait 44 × 70",
  avant.avatar?.w === 44 && avant.avatar?.h === 70,
  JSON.stringify(avant.avatar),
);
dire(
  "SEULE LA DESCRIPTION DÉFILE",
  avant.descOverflow === "auto" && avant.titreOverflow !== "auto" &&
    avant.sousForumsOverflow !== "auto",
  JSON.stringify({
    desc: avant.descOverflow,
    titre: avant.titreOverflow,
    sous: avant.sousForumsOverflow,
  }),
);
dire(
  "les trois sous-forums sont en pastilles, sans virgule",
  avant.sousForums === 3 && avant.virgules === false,
  JSON.stringify({ n: avant.sousForums, virgules: avant.virgules }),
);
dire(
  "le titre de l'en-tête est en Nunito Sans",
  /Nunito/.test(avant.titreEnTete?.police ?? ""),
  avant.titreEnTete?.police,
);
dire(
  "le bouton de repli est aligné avec le titre de l'en-tête",
  avant.bouton !== null && avant.titreEnTete !== null &&
    Math.abs(
        (avant.bouton.y + avant.bouton.h / 2) - (avant.titreEnTete.y + avant.titreEnTete.h / 2),
      ) <= 4 &&
    avant.bouton.x > 0,
  JSON.stringify({ bouton: avant.bouton, titre: avant.titreEnTete }),
);
dire(
  "les deux compteurs se touchent presque",
  avant.ecartCompteurs !== null && avant.ecartCompteurs <= 6,
  `${avant.ecartCompteurs} px`,
);
dire(
  "LE DERNIER MESSAGE EST RECOMPOSÉ EN TROIS LIGNES",
  avant.dernier.date === "Mar 2 Avr 2024 - 18:42" && avant.dernier.qui === "Invité" &&
    avant.dernier.fleche === true,
  JSON.stringify(avant.dernier),
);
dire("la bande porte son rang sur deux chiffres", avant.rang === "01", avant.rang);
dire(
  "LE BANDEAU EST DANS LA BANDE, ET LE VOILE NE LE NOIE PAS",
  avant.bandeau?.aLaPhoto === true && avant.bandeau?.voileMax !== null &&
    avant.bandeau.voileMax <= 0.2,
  JSON.stringify(avant.bandeau),
);
// ── LES DEUX BARRES DE LIENS ───────────────────────────────────────
//
//  « Enlève la ligne en dessous du bouton », « et là au-dessus » :
//  deux filets de `13-ltr.css`, servis ici avec la base pour que le
//  harnais puisse constater qu'on les bat.
const barres = await p1.evaluate(() => {
  const lis = (sel) => {
    const e = document.querySelector(sel);
    if (e === null) return null;
    const s = getComputedStyle(e);
    const a = e.querySelector("a");
    return {
      filetHaut: s.borderTopWidth,
      filetBas: s.borderBottomWidth,
      centrees: s.justifyContent,
      margeHaut: s.marginTop,
      margeBas: s.marginBottom,
      remplissageBas: s.paddingBottom,
      rayonDuBouton: a === null ? null : getComputedStyle(a).borderRadius,
    };
  };
  return { haut: lis("ul.linklist.top"), bas: lis("ul.linklist.bottom") };
});
dire(
  "LES DEUX FILETS DE MODERNBB SONT RETIRÉS",
  barres.haut?.filetBas === "0px" && barres.bas?.filetHaut === "0px" &&
    barres.haut?.remplissageBas === "0px",
  JSON.stringify(barres),
);
dire(
  "et les barres respirent — 32 px, pas 14",
  barres.haut?.margeBas === "32px" && barres.bas?.margeHaut === "32px" &&
    barres.bas?.margeBas === "32px",
  JSON.stringify({ haut: barres.haut?.margeBas, bas: barres.bas?.margeHaut }),
);
dire(
  "ET ELLES SONT CENTRÉES, le `.rightside` compris",
  barres.haut?.centrees === "center" && barres.bas?.centrees === "center",
  JSON.stringify({ haut: barres.haut?.centrees, bas: barres.bas?.centrees }),
);
dire(
  "les liens sont des boutons ronds",
  barres.haut?.rayonDuBouton === "999px",
  barres.haut?.rayonDuBouton,
);

dire(
  "ET LA PHOTO N'EST PAS RÉDUITE À 33 PX PAR LA BASE DE MODERNBB",
  avant.bandeau?.taille === "cover",
  avant.bandeau?.taille,
);
dire(
  "et le titre porte l'ombre qui remplace le voile",
  (avant.bandeau?.ombreDuTitre ?? "none") !== "none",
  avant.bandeau?.ombreDuTitre,
);
dire("rien ne déborde", avant.debord === false);
//  LE `<strong></strong>` VIDE EST LÀ, dans l'ancien : c'est la
//  variable mal préfixée. On le constate, pour pouvoir montrer qu'il
//  disparaît.
dire(
  "et l'ancien gabarit laisse bien un <strong> vide en fin de ligne",
  avant.strongVides >= 1,
  `${avant.strongVides}`,
);
await p1.close();

// ── 2 · LE GABARIT NEUF, SANS LE SCRIPT ─────────────────────────────
//
//  C'est la question : ce que le script fabriquait, le gabarit le
//  donne-t-il de naissance ? Pastille, description enveloppée, pas de
//  fond en ligne. Ce qui RESTE au script — le rang, les virgules, le
//  dernier message — doit manquer ici, et c'est normal.
const p2 = await ouvrir(NOUVEAU, { avecScript: false });
const nu = await p2.evaluate(MESURER);
dire(
  "LE GABARIT NEUF DONNE LA PASTILLE SANS LE SCRIPT",
  nu.pastille?.w === 48 && nu.pastilleImg?.w === 36,
  JSON.stringify({ pastille: nu.pastille, img: nu.pastilleImg }),
);
//  ET IL DIT L'ÉTAT DU FORUM — « je veux que l'icône nouveau / pas de
//  nouveau / verrouillé vienne du PA », 9 décembre. Elle en vient
//  depuis toujours (`FORUM_FOLDER_IMG`), mais on avait vidé son `alt`
//  en pensant qu'il doublait le nom du forum écrit juste à côté.
//
//  IL NE LE DOUBLE PAS : il dit l'ÉTAT. « Wild Mystery No-new » contre
//  « Wild Mystery New », et c'est la seule chose qui distingue les
//  deux pour qui n'a que la voix. Le template par défaut de Forumactif
//  met la même variable dans `alt` ET dans `title` ; on fait pareil.
dire(
  "et il dit l'état du forum, par la balise de Forumactif",
  nu.pastilleAlt?.alt === "WILD MYSTERY New" &&
    nu.pastilleAlt?.title === "WILD MYSTERY New",
  JSON.stringify(nu.pastilleAlt),
);
dire("et il n'a aucun fond en ligne à effacer", nu.fondEnLigne === false);
dire(
  "LA DESCRIPTION EST ENVELOPPÉE DE NAISSANCE, ET SEULE ELLE DÉFILE",
  nu.descOverflow === "auto" && nu.titreOverflow !== "auto",
  JSON.stringify({ desc: nu.descOverflow, titre: nu.titreOverflow }),
);
dire("LE <strong> VIDE A DISPARU", nu.strongVides === 0, `${nu.strongVides}`);
dire(
  "l'avatar du dernier posteur fait toujours 44 × 70",
  nu.avatar?.w === 44 && nu.avatar?.h === 70,
  JSON.stringify(nu.avatar),
);
dire("rien ne déborde", nu.debord === false);
await p2.close();

// ── 3 · LE GABARIT NEUF, AVEC LE SCRIPT : LE MÊME RENDU ─────────────
//
//  Le script doit se taire là où le gabarit a déjà fait le travail
//  (il est idempotent) et faire le reste. Le résultat doit être
//  IDENTIQUE à celui de l'ancien gabarit + script, mesure par mesure :
//  c'est ça qui autorise à poser le gabarit.
const p3 = await ouvrir(NOUVEAU);
const apres = await p3.evaluate(MESURER);

const COMPARER = [
  "pastille",
  "pastilleImg",
  "avatar",
  "descOverflow",
  "sousForums",
  "virgules",
  "ecartCompteurs",
  "rang",
  "lignes",
  "hauteurLigne",
  "dernier",
];
const ecarts = COMPARER.filter((c) => JSON.stringify(avant[c]) !== JSON.stringify(apres[c]))
  .map((c) => `${c} : ${JSON.stringify(avant[c])} → ${JSON.stringify(apres[c])}`);
dire(
  "LE GABARIT NEUF + LE SCRIPT REND EXACTEMENT COMME L'ANCIEN",
  ecarts.length === 0,
  ecarts.join(" · "),
);
dire(
  "une seule pastille par ligne, le script ne double pas",
  apres.pastille !== null && ecarts.length === 0,
);
dire("le <strong> vide reste parti", apres.strongVides === 0, `${apres.strongVides}`);
dire(
  "le dernier message est toujours recomposé",
  apres.dernier.date === "Mar 2 Avr 2024 - 18:42" && apres.dernier.fleche === true,
  JSON.stringify(apres.dernier),
);

// ── 4 · rien ne déborde, à toutes les largeurs ──────────────────────
for (const [l, h] of [[1440, 1200], [900, 900], [390, 844]]) {
  await p3.setViewportSize({ width: l, height: h });
  await p3.waitForTimeout(150);
  const d = await p3.evaluate(() => {
    const r = (n) => (n === null ? null : Math.round(n.getBoundingClientRect().height));
    const ligne = document.querySelector("li.row");
    const icon = document.querySelector("li.row dl.icon");
    const dterm = document.querySelector("li.row dd.dterm");
    const lp = document.querySelector("li.row dd.lastpost");
    const vignette = lp?.querySelector("img, .wm-dernier__avatar") ?? null;
    const texte = lp?.querySelector(".lastpost-infos, .wm-dernier__corps") ?? null;
    return {
      debord: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      desc: Math.round(
        document.querySelector("li.row .wm-forum__description")?.getBoundingClientRect()
          .width ??
          0,
      ),
      hauteurLigne: r(ligne),
      hauteurIcon: r(icon),
      padIcon: icon === null ? null : getComputedStyle(icon).padding,
      padDterm: dterm === null ? null : getComputedStyle(dterm).padding,
      //  EMPILÉ OU CÔTE À CÔTE : si la vignette et le texte du dernier
      //  message ne partagent aucune bande horizontale, ils sont
      //  empilés — c'est ce que `display: block` faisait.
      empile: vignette === null || texte === null
        ? null
        : vignette.getBoundingClientRect().bottom <= texte.getBoundingClientRect().top + 1,
    };
  });
  dire(`à ${l} px, rien ne déborde`, !d.debord, JSON.stringify(d));
  dire(`à ${l} px, la description a une largeur`, d.desc > 0, `${d.desc} px`);

  //  ── CE QUE `01` NE DOIT PLUS IMPOSER AU-DESSUS DE 740 ────────────
  //
  //  Les deux assertions qui manquaient, et c'est pour ça que ce
  //  harnais est resté vert pendant que la ligne de forum était fausse
  //  EN LIGNE. On ne mesure pas une cote en pixels — elle dépend du
  //  contenu de la ligne — mais deux faits binaires qui, eux, ne
  //  dépendent de rien :
  //
  //  UN · le dernier message est CÔTE À CÔTE, pas empilé. `display:
  //  block` de `01` mettait la vignette au-dessus du texte à TOUTES les
  //  largeurs. Mesuré avant correction : empilé même à 1440.
  //
  //  DEUX · `01` n'impose plus de rembourrage sur `dd.dterm`. Son
  //  `padding: 18px !important` battait la ligne de forum de `03`
  //  quelle que soit la précision de celle-ci, et c'est `03` qui doit
  //  dessiner la ligne — ses 22 px sont sur `dl.icon`.
  //
  //  SOUS 740, les deux redeviennent normaux : c'est là que ModernBB
  //  replie, et que les règles de `01` ont le droit de travailler.
  if (l > 740) {
    dire(
      `à ${l} px, LE DERNIER MESSAGE EST CÔTE À CÔTE, PAS EMPILÉ`,
      d.empile === false,
      JSON.stringify({ empile: d.empile, desc: d.desc }),
    );
    dire(
      `à ${l} px, \`01\` N'IMPOSE AUCUN REMBOURRAGE SUR dd.dterm`,
      d.padDterm === "0px",
      `dd.dterm : ${d.padDterm} · dl.icon : ${d.padIcon}`,
    );
    dire(
      `à ${l} px, et c'est bien \`03\` qui rembourre la ligne`,
      d.padIcon === "22px",
      `${d.padIcon}`,
    );
  }
}
await p3.close();

// ════════════════════════════════════════════════════════════════════
//  LA BARRE DE DÉFILEMENT D'UNE DESCRIPTION
//
//  « Je trouve pas très pratique le scroll pour lire la description des
//  lieux dans les catégories. Quand je veux lire toute la description
//  de Pyrite, je peux pas », 17 novembre — Mangue, relayée par Plumyts,
//  qui ajoute : « on met notre souris sur un mot, on clique, et on
//  remonte avec les flèches du clavier ».
//
//  CE N'ÉTAIT PAS LA COULEUR, C'ÉTAIT L'EXISTENCE : sous macOS une
//  barre est FLOTTANTE, elle n'apparaît qu'en défilant. Rien ne disait
//  qu'il y avait du texte en dessous.
//
//  CE QUE CE HARNAIS PEUT VOIR, ET CE QU'IL NE PEUT PAS. Mesuré en
//  l'essayant : dans le Chromium sans écran de ce conteneur, AUCUNE
//  barre ne prend de place — ni avec `scrollbar-width: thin`, ni avec
//  `::-webkit-scrollbar`, ni en désactivant la fonctionnalité des
//  barres flottantes. `offsetWidth - clientWidth` y vaut zéro dans
//  tous les cas, donc un contrôle sur la place réservée passerait au
//  vert ici quoi qu'on écrive.
//
//  CE QUI SE MESURE DONC : que la règle ATTEINT la description, avec
//  une largeur et une couleur. `getComputedStyle(el,
//  '::-webkit-scrollbar')` rend `6px` quand elle s'applique et `auto`
//  quand elle manque — c'est le sélecteur qui est gardé, pas le
//  comportement de la plateforme.
//
//  LE RESTE SE VÉRIFIE SUR LA MACHINE DE CALLISTA, sur le forum réel :
//  `offsetWidth - clientWidth` sur une description qui déborde.
// ════════════════════════════════════════════════════════════════════

//  SIX LIGNES À 1440. À cette largeur la colonne d'identité fait près
//  de mille pixels : un texte de deux cent cinquante caractères y tient
//  en trois lignes, et une boîte qui ne déborde pas n'a pas de barre —
//  donc rien à mesurer.
const LONG = NOUVEAU.replace(
  /On y dépose sa fiche[\s\S]*?au maximum\./,
  ("Pyrite est une ville qui vit la nuit, et qui s'en vante. Les néons " +
    "tiennent lieu de soleil, les rues ne dorment jamais vraiment, et " +
    "personne n'y demande d'où l'on vient. On y trouve un marché qui " +
    "ouvre à la tombée du jour, une arène dont le champion ne reçoit " +
    "que sur rendez-vous, et plus d'adresses discrètes qu'il n'y paraît. ")
    .repeat(4),
);

const p4 = await ouvrir(LONG);
const barre = await p4.evaluate(() => {
  const b = document.querySelector(".wm-forum__description");
  if (b === null) return null;
  const lin = (c) => (c /= 255, c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (t) => {
    const [r, g, bl] = (t.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bl);
  };
  const rap = (x, y) => {
    const [hi, lo] = [lum(x), lum(y)].sort((a, c) => c - a);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  };
  const rail = getComputedStyle(b, "::-webkit-scrollbar");
  const piste = getComputedStyle(b, "::-webkit-scrollbar-track");
  const pouce = getComputedStyle(b, "::-webkit-scrollbar-thumb");
  //  LE FOND DE LA LIGNE, pour le cas où la piste serait transparente.
  let fond = "rgb(255, 255, 255)";
  for (let n = b; n; n = n.parentElement) {
    const f = getComputedStyle(n).backgroundColor;
    const a = (f.match(/[\d.]+/g) || [])[3];
    if (!/rgba\(0, 0, 0, 0\)/.test(f) && a !== "0") {
      fond = f;
      break;
    }
  }
  return {
    deborde: b.scrollHeight > b.clientHeight + 1,
    largeurDuRail: rail.width,
    pouce: pouce.backgroundColor,
    piste: piste.backgroundColor,
    //  UN OBJET GRAPHIQUE : le seuil est 3, pas 4,5.
    contrastePouce: rap(
      pouce.backgroundColor,
      /rgba\(0, 0, 0, 0\)/.test(piste.backgroundColor) ? fond : piste.backgroundColor,
    ),
    //  ET LE TEXTE NE PASSE PAS DESSOUS : plus rien ne déborde à
    //  l'horizontale, puisque la barre est hors du contenu.
    deborderDeCote: b.scrollWidth > b.clientWidth + 1,
    //  LE REMBOURRAGE « POUR LA BARRE » A ÉTÉ RETIRÉ : une barre
    //  classique prend sa place elle-même, et le garder réservait deux
    //  fois la même gouttière.
    rembourrage: getComputedStyle(b).paddingRight,
  };
});
dire(
  "LA RÈGLE DE BARRE ATTEINT LA DESCRIPTION, AVEC UNE LARGEUR",
  barre !== null && barre.deborde && /^\d/.test(barre.largeurDuRail) &&
    parseFloat(barre.largeurDuRail) >= 4,
  JSON.stringify(barre),
);
dire(
  "et le curseur se voit sur sa piste",
  barre !== null && barre.contrastePouce >= 3,
  `${barre?.contrastePouce} — pouce ${barre?.pouce} sur ${barre?.piste}`,
);
dire(
  "le texte ne passe pas dessous, et la gouttière n'est pas comptée deux fois",
  barre !== null && !barre.deborderDeCote && barre.rembourrage === "0px",
  JSON.stringify({ cote: barre?.deborderDeCote, pad: barre?.rembourrage }),
);
await p4.close();

//  ── ET UNE DESCRIPTION QUI TIENT N'A PAS DE BARRE ────────────────
//
//  Vingt forums sur vingt-quatre tiennent en deux lignes. Une barre
//  classique réservée sur les vingt serait vingt gouttières grises dans
//  une liste — ce que `overflow-y: auto` évite tout seul, et ce que ce
//  contrôle garde.
const p5 = await ouvrir(NOUVEAU);
const court = await p5.evaluate(() => {
  const b = document.querySelector(".wm-forum__description");
  return { deborde: b.scrollHeight > b.clientHeight + 1 };
});
dire(
  "une description qui tient ne déborde pas, donc pas de barre",
  !court.deborde,
  JSON.stringify(court),
);
await p5.close();

// ════════════════════════════════════════════════════════════════════
//  LES DEUX SYNTAXES DE BARRE NE COHABITENT PAS SUR UN SÉLECTEUR
//
//  LE DÉFAUT QUE CE CONTRÔLE AURAIT ATTRAPÉ. Le 17 novembre, après
//  mise en ligne : « la scrollbar doit être tout le temps visible, pas
//  seulement au survol ». Les règles `::-webkit-scrollbar` étaient bien
//  servies, et elles ne s'appliquaient pas : depuis Chrome 121, un
//  élément qui déclare `scrollbar-width` ou `scrollbar-color` voit
//  toutes ses règles `::-webkit-scrollbar` ignorées. J'avais écrit les
//  deux sur le même sélecteur en croyant couvrir deux moteurs ; je n'en
//  couvrais aucun, et le contrôle d'à côté — qui lit la largeur du rail
//  par `getComputedStyle` — restait vert, parce que le style calculé
//  d'un pseudo-élément ne sait rien de ce qui l'écrase.
//
//  CE QU'IL MESURE : la RÈGLE, pas ce cas. Aucun sélecteur d'aucune
//  feuille ne porte les deux syntaxes, sauf si la standard est dans
//  `@supports not selector(::-webkit-scrollbar)` — la garde qui ne la
//  sert qu'à Firefox.
//
//  ET IL SE PROUVE LUI-MÊME : on lui donne d'abord un échantillon
//  fautif, et il doit le refuser. Un détecteur qu'on n'a jamais vu
//  rougir ne détecte rien.
console.log("\n── LES DEUX SYNTAXES DE BARRE ────────────────────────");

/** Les blocs d'une feuille, à plat : leur prélude, et s'ils sont sous
 *  la garde `@supports not selector(::-webkit-scrollbar)`. */
function blocs(css) {
  const propre = css.replace(/\/\*[\s\S]*?\*\//g, " ");
  const out = [];
  const pile = [];
  let debut = 0;
  for (let i = 0; i < propre.length; i++) {
    if (propre[i] === "{") {
      pile.push({ prelude: propre.slice(debut, i).trim(), corps: i + 1 });
      debut = i + 1;
    } else if (propre[i] === "}") {
      const b = pile.pop();
      if (b !== undefined) {
        out.push({
          prelude: b.prelude,
          corps: propre.slice(b.corps, i),
          garde: pile.some((p) =>
            /@supports\s+not\s+selector\(\s*::-webkit-scrollbar/.test(p.prelude)
          ),
        });
      }
      debut = i + 1;
    } else if (propre[i] === ";") debut = i + 1;
  }
  return out;
}

/** Les sélecteurs fautifs d'une feuille : ceux qui déclarent la syntaxe
 *  standard hors garde ALORS QUE le même sélecteur de base est habillé
 *  en `::-webkit-scrollbar` ailleurs. */
function melanges(css) {
  const tous = blocs(css);
  const habilles = new Set(
    tous.flatMap((b) =>
      b.prelude.split(",").map((s) => s.trim())
        .filter((s) => s.includes("::-webkit-scrollbar"))
        .map((s) => s.slice(0, s.indexOf("::-webkit-scrollbar")).trim())
    ),
  );
  const fautifs = [];
  for (const b of tous) {
    if (b.garde) continue;
    if (!/(^|[;{\s])scrollbar-(width|color)\s*:/.test(b.corps)) continue;
    for (const s of b.prelude.split(",").map((x) => x.trim())) {
      if (habilles.has(s)) fautifs.push(s);
    }
  }
  return fautifs;
}

const ECHANTILLON_FAUTIF = `
.essai { overflow-y: auto; scrollbar-width: thin; }
.essai::-webkit-scrollbar { width: 6px; }
`;
dire(
  "LE DÉTECTEUR ATTRAPE LE CAS CONNU — sinon il ne garde rien",
  melanges(ECHANTILLON_FAUTIF).length === 1,
  JSON.stringify(melanges(ECHANTILLON_FAUTIF)),
);

const feuilles = [...Deno.readDirSync(R + "css")]
  .filter((e) => e.isFile && e.name.endsWith(".css") && e.name !== "wild-mystery.css")
  .map((e) => e.name)
  .sort();
for (const nom of feuilles) {
  const fautifs = melanges(Deno.readTextFileSync(R + "css/" + nom));
  if (fautifs.length === 0) continue;
  dire(
    `${nom} mélange les deux syntaxes de barre`,
    false,
    fautifs.join(", ") +
      " — Chrome lit la standard et jette les règles ::-webkit-scrollbar ; " +
      "mettre la standard sous @supports not selector(::-webkit-scrollbar)",
  );
}
dire(
  `aucune des ${feuilles.length} feuilles ne mélange les deux`,
  feuilles.every((n) => melanges(Deno.readTextFileSync(R + "css/" + n)).length === 0),
);

await nav.close();
if (soucis.length > 0) { for (const s of soucis) console.log("  · " + s); }
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
Deno.exit(soucis.length === 0 ? 0 : 1);
