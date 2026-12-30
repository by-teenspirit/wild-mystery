// ════════════════════════════════════════════════════════════════════
//  outils/carte.mjs — la carte des territoires, dans un vrai
//  navigateur.
//
//  CE QUE CE HARNAIS REGARDE, et qu'aucun test sans navigateur ne
//  pourrait voir :
//
//    · les vingt-six lieux sont dessinés ET listés — les deux, parce
//      que la liste est la version lisible de la carte ;
//    · le palier est ÉCRIT partout où une couleur le dit. C'est
//      l'assertion qui compte le plus : un joueur sur douze ne
//      distingue pas les trois teintes ;
//    · un clic sur une tache remplit le panneau ; un clic dans la
//      liste fait la même chose ;
//    · les chiffres des villes viennent de la PAGE, ceux des zones
//      des TROIS pages de palier, et une page de palier injoignable
//      ne coûte que ses chiffres ;
//    · on traîne la carte et elle s'arrête à ses bords ;
//    · rien ne déborde, à 1 440 comme à 390.
//
//  LE DÉCOR REPRODUIT L'INDEX RÉEL, balisage de ModernBB compris —
//  le `<div>` à style en ligne, les deux `<br>`, le `<dfn>` dans les
//  compteurs. Un harnais ne vaut que ce que son décor reproduit, et
//  c'est une leçon déjà payée deux fois sur ce projet.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

//  LE CHROMIUM SE CHERCHE DANS `chromium.mjs`, COMME PARTOUT AILLEURS.
//  Ce harnais gardait sa propre liste, figée sur `chromium-1194` : le
//  jour où Playwright a installé `chromium-1243` à côté, il a affiché
//  la bannière « npx playwright install » et s'est arrêté, alors que
//  le navigateur était là. Les autres harnais ne l'ont pas vu —
//  `ouvrirChromium` prend le plus récent.

const R = new URL("..", import.meta.url).pathname;

/** Les forums qui ont un message non lu : ModernBB le dit par l'image
 *  de la ligne. Depuis que les icônes sont des liens courts (relevé le
 *  30 décembre), l'image neuve est `tinyurl.com/33ccpnu4`, la lue
 *  `tinyurl.com/ydbknr7n`, et le texte de remplacement est la catégorie
 *  suivie du nom du fichier — ni « New » ni « No-new ». */
const NON_LUS = new Set([14]);

/** Une ligne de forum, au balisage de ModernBB. */
const ligne = (f, nom, desc, sujets, messages, sousForums = []) => `
  <li class="row"><dl class="icon"><dd class="dterm-icone"><img src="https://tinyurl.com/${
  NON_LUS.has(f) ? "33ccpnu4" : "ydbknr7n"
}" alt="WILD MYSTERY ${NON_LUS.has(f) ? "33ccpnu4" : "Ydbknr7n"}"></dd>
    <dd class="dterm"><div style="display: block; margin : 0 0px 0 45px;"><h3 class="hierarchy"><a href="/f${f}-${
  nom.toLowerCase().replace(/[^a-z]+/g, "-")
}" class="forumtitle">${nom}</a></h3>${desc}<br><br>${
  sousForums.map((s) => `<a class="gensmall" href="/f${s[0]}-x">${s[1]}</a>`).join(", ")
}<strong></strong></div></dd>
    <dd class="topics">${sujets} <dfn>Sujets</dfn></dd>
    <dd class="posts">${messages} <dfn>Messages</dfn></dd>
    <dd class="lastpost"><span class="lastpost-avatar"><img src="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='35'%20height='56'%3E%3C/svg%3E" alt="avatar"></span><span class="lastpost-infos"><a href="/t1-un-sujet" title="Un sujet">Un sujet de ${nom}</a><br>${
  NON_LUS.has(f) ? "Aujourd'hui à 16:21" : "Mar 2 Avr 2024 - 18:50"
}<br>${
  NON_LUS.has(f) ? "Jake Dalziel" : "Maître du Jeu"
}&nbsp;<a href="/t1-un-sujet#1" class="last-post-icon"><img src="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='9'%20height='9'%3E%3C/svg%3E" alt=""></a></span></dd>
  </dl></li>`;

const bloc = (titre, lignes) => `
<div class="forabg"><ul class="topiclist"><li class="header"><dl class="icon">
  <dd class="dterm"><div class="table-title"><h2>${titre}</h2></div></dd>
  <dd class="topics">Sujets</dd><dd class="posts">Messages</dd><dd class="lastpost"><span>Dernier</span></dd>
</dl></li></ul><ul class="topiclist forums">${lignes.join("")}</ul></div>`;

const VILLES = [
  [12, "Pyrite", 11, 42],
  [16, "Tour Titanite", 3, 9],
  [5, "Phenacit", 0, 0],
  [15, "Suerebe", 2, 6],
  [13, "Port-Amaree", 7, 19],
  [17, "Ile Tenebra", 1, 3],
  [14, "Samaragd", 4, 12],
  [18, "Station Service", 5, 31],
];

const index = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>/* ModernBB, relevé sur le forum le 27 décembre */
li.row:hover{background-color:#f5faff}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>body{margin:0;font-size:10px;background:var(--wm-fond-page)}#page-body{padding:24px}</style>
</head><body id="modernbb"><div id="page-body">
${
  bloc(
    "Zone staff",
    [ligne(47, "Archives", "Les vieux sujets.", 26, 36)],
  )
}
${
  bloc(
    "Les Villes de Rhode",
    VILLES.map(([f, n, s, m]) =>
      ligne(f, n, `La description de ${n}.`, s, m, [[900 + f, "Arène"], [930 + f, "Colosseum"]])
    ),
  )
}
${
  bloc("Zones Sauvages", [
    ligne(96, "Zones Palier 1", "Les six premières.", 2, 5, [[9, "Forêt Marécageuse"], [
      34,
      "Montagnes Embrumées",
    ]]),
    ligne(97, "Zones Palier 2", "Les six suivantes.", 0, 0, [[37, "Canyon Lekro"]]),
    ligne(98, "Zones Palier 3", "Les cinq dernières.", 0, 0, [[103, "Monts Enneigés"]]),
    ligne(65, "Mont Bataille", "La Ligue.", 0, 0),
  ])
}
</div></body></html>`;

/** Une page de palier : le MÊME gabarit `index_box`, et c'est pour ça
 *  qu'on peut la lire avec le même analyseur. */
const palier = (lignes) =>
  `<!doctype html><html><body id="modernbb">${bloc("Zones", lignes)}</body></html>`;

const PALIER1 = palier([
  ligne(9, "Foret Marecageuse", "Des racines dans l'eau noire.", 14, 61),
  ligne(34, "Montagnes Embrumees", "Des crêtes dans le brouillard.", 8, 25),
  ligne(38, "Lande Broussailleuse", "Des buissons jusqu'à la taille.", 3, 9),
  ligne(100, "Fleuve Paisible", "Large et lent.", 5, 17),
  ligne(32, "Plage Grain de Sel", "Du sable clair.", 2, 4),
  ligne(36, "Steppes Arides", "De l'herbe sèche.", 1, 2),
]);
const PALIER2 = palier([
  ligne(37, "Canyon Lekro", "Des parois de grès rouge.", 6, 22),
  ligne(39, "Volcan Nuageux", "Un cône de vapeur.", 0, 0),
]);

const nav = await ouvrirChromium(chromium);
const p = await nav.newPage({ viewport: { width: 1440, height: 900 } });
const soucis = [];
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));

//  LA TROISIÈME PAGE DE PALIER RÉPOND 503, EXPRÈS. C'est le cas qui
//  compte : une page injoignable ne doit coûter que ses chiffres.
let demandesDePalier = 0;
//  La peinture, lue une fois. `peintureServie` décide si on la sert :
//  les deux états sont des cas à part entière.
const PEINTURE = readFileSync(R + "planches/peinte/fond-forum.jpg");
let peintureServie = false;
const ZONE = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#1f3a4d"/><stop offset="1" stop-color="#c9742f"/></linearGradient></defs>
<rect width="400" height="200" fill="url(#g)"/></svg>`;

await p.route("**/*", (r) => {
  const u = r.request().url();
  if (u.endsWith("/data/carte.json")) {
    return r.fulfill({
      contentType: "application/json",
      body: readFileSync(R + "data/carte.json", "utf8"),
    });
  }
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
  //  ── LA PEINTURE EST SERVIE, OU PAS, SELON L'ESSAI ─────────────
  //
  //  Jusqu'ici le harnais ne la servait pas : l'adresse tombait dans
  //  la réponse par défaut, l'image échouait, et tous les cas de mer
  //  passaient — en testant le mode DESSINÉ en croyant tester l'autre.
  //  C'est ce qui a laissé passer « les bandes de mer et la carte ne
  //  se fondent pas » : les deux fonds ne se sont jamais rencontrés
  //  ici.
  //  ── LES IMAGES DE ZONE, depuis le 4 décembre ────────────────────
  //
  //  Les tuiles de la liste en portent une en fond. Sans réponse
  //  ici, `background-image` serait bien posé et la photo ne
  //  chargerait pas : la règle passerait au vert sur une tuile vide.
  //  On sert donc une vraie image — une seule, en dégradé, assez
  //  contrastée pour qu'un voile trop léger se voie.
  if (/\/assets\/zones\//.test(u)) {
    return r.fulfill({ contentType: "image/svg+xml", body: ZONE });
  }
  if (/fond-forum\.jpg$/.test(u)) {
    if (!peintureServie) return r.fulfill({ status: 404, body: "" });
    return r.fulfill({ contentType: "image/jpeg", body: PEINTURE });
  }
  if (/\/f96-/.test(u)) {
    demandesDePalier += 1;
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: PALIER1 });
  }
  if (/\/f97-/.test(u)) {
    demandesDePalier += 1;
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: PALIER2 });
  }
  if (/\/f98-/.test(u)) {
    demandesDePalier += 1;
    return r.fulfill({ status: 503, body: "" });
  }
  if (/\/f\d+-|\/t\d+-|\/u\d/.test(new URL(u).pathname)) {
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: "<html></html>" });
  }
  return r.fulfill({ contentType: "text/html; charset=utf-8", body: index });
});
await p.goto("http://wild-mystery.test/");
await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p.waitForTimeout(700);

const dire = (nom, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "DÉFAUT"} ${nom}${detail ? " — " + detail : ""}`);
  if (!ok) soucis.push(nom + (detail ? " — " + detail : ""));
};

// ── 1 · elle est là, elle est complète, et elle a un titre ──────────
const pose = await p.evaluate(() => {
  const c = document.querySelector(".wm-carte");
  if (c === null) return null;
  const avant = document.querySelector("#wm-carte")?.nextElementSibling;
  const vu = (n) => n !== null && n.getClientRects().length > 0;
  return {
    titre: c.querySelector(".wm-carte__titre")?.textContent.trim(),
    formes: document.querySelectorAll(".wm-carte__lieu:not(.wm-carte__lieu--nom)").length,
    entrees: document.querySelectorAll(".wm-carte__entree").length,
    groupes: [...document.querySelectorAll(".wm-carte__groupe-mot")].map((m) =>
      m.textContent.trim()
    ),
    //  Elle se pose AVANT la première catégorie qui porte un de ses
    //  forums — « Les Villes de Rhode », pas « Zone staff ».
    suivie: (avant?.querySelector("li.header h2")?.textContent ?? "").trim(),
    //  « Les catégories en dessous ne doivent donc plus se voir » :
    //  les deux qui portent des lieux sont cachées, « Zone staff »
    //  reste.
    cachees: document.querySelectorAll(".forabg.wm-carte-remplacee").length,
    visibles: [...document.querySelectorAll(".forabg")].filter(vu).length,
    staffVu: vu(
      [...document.querySelectorAll(".forabg")].find((b) =>
        b.textContent.includes("Zone staff")
      ) ?? null,
    ),
  };
});
dire("LA CARTE EST POSÉE", pose !== null, JSON.stringify(pose));
dire("elle porte un titre", pose?.titre === "La carte de Rhode", pose?.titre);
dire("elle porte les vingt-six lieux", pose?.formes === 26, `${pose?.formes} formes`);
dire("et la liste les reprend tous", pose?.entrees === 26, `${pose?.entrees} entrées`);
dire(
  "elle se pose avant la première catégorie de lieux, pas en tête de page",
  pose?.suivie === "Les Villes de Rhode",
  pose?.suivie,
);
dire(
  "LES DEUX CATÉGORIES QU'ELLE REDIT NE SE VOIENT PLUS",
  pose?.cachees === 2 && pose?.visibles === 1,
  JSON.stringify({ cachees: pose?.cachees, visibles: pose?.visibles }),
);
dire(
  "mais une catégorie qui n'est pas sur la carte reste, elle",
  pose?.staffVu === true,
);

// ── 2 · LE PALIER EST ÉCRIT, PAS SEULEMENT COLORÉ ───────────────────
const mots = await p.evaluate(() => ({
  filtres: [...document.querySelectorAll(".wm-carte__filtre")].map((b) => ({
    mot: b.querySelector(".wm-carte__filtre-mot")?.textContent.trim(),
    compte: Number(b.querySelector(".wm-carte__filtre-compte")?.textContent.trim()),
  })),
  groupes: [...document.querySelectorAll(".wm-carte__groupe-mot")].map((m) =>
    m.textContent.trim()
  ),
  comptes: [...document.querySelectorAll(".wm-carte__groupe-compte")].map((m) =>
    Number(m.textContent.trim())
  ),
  entrees: [...document.querySelectorAll(".wm-carte__entree")].map((a) =>
    a.getAttribute("aria-label")
  ),
  noms: [...document.querySelectorAll(".wm-carte__lieu:not(.wm-carte__lieu--nom)")].map((g) =>
    g.getAttribute("aria-label")
  ),
}));
dire(
  "LES FILTRES NOMMENT CHAQUE FAMILLE, et chacun dit combien il garde de lieux",
  JSON.stringify(mots.filtres) === JSON.stringify([
    { mot: "Tout", compte: 26 },
    { mot: "Villes", compte: 8 },
    { mot: "Palier 1", compte: 6 },
    { mot: "Palier 2", compte: 6 },
    { mot: "Palier 3", compte: 5 },
    { mot: "Ligue", compte: 1 },
  ]),
  JSON.stringify(mots.filtres),
);
dire(
  "LA LISTE EST GROUPÉE PAR FAMILLE, et chaque groupe est titré",
  JSON.stringify(mots.groupes) ===
    JSON.stringify(["Les villes", "Palier 1", "Palier 2", "Palier 3", "La ligue"]),
  JSON.stringify(mots.groupes),
);
dire(
  "chaque groupe dit combien de lieux il tient, et la somme fait vingt-six",
  mots.comptes.reduce((a, b) => a + b, 0) === 26,
  JSON.stringify(mots.comptes),
);
dire(
  "et chaque entrée garde sa famille dans son nom accessible",
  mots.entrees.length === 26 &&
    mots.entrees.every((n) => /, (ville|ligue|palier [123]) — (voir|entrer)/.test(n ?? "")),
  JSON.stringify(
    mots.entrees.filter((n) => !/, (ville|ligue|palier [123]) — (voir|entrer)/.test(n ?? "")),
  ),
);
dire(
  "ET LE NOM ACCESSIBLE DE CHAQUE FORME AUSSI",
  mots.noms.length === 26 &&
    mots.noms.every((n) => /, (ville|ligue|palier [123])$/.test(n ?? "")),
  JSON.stringify(mots.noms.filter((n) => !/, (ville|ligue|palier [123])$/.test(n ?? ""))),
);

// ── 3 · la liste ENTRE dans le forum ────────────────────────────────
//
//  « Cliquer sur la catégorie à droite nous fait rentrer dans la
//  catégorie. » Donc un lien, et un lien qui mène au bon forum.
const liens = await p.evaluate(() => {
  const a = [...document.querySelectorAll(".wm-carte__entree")];
  return {
    tous: a.every((x) => x.tagName === "A" && /^\/f\d+-$/.test(x.getAttribute("href") ?? "")),
    pyrite: document.querySelector('.wm-carte__entree[data-wm-forum="12"]')?.getAttribute(
      "href",
    ),
    fleches: document.querySelectorAll(".wm-carte__entree-fleche").length,
  };
});
dire("CHAQUE ENTRÉE DE LA LISTE EST UN LIEN VERS SON FORUM", liens.tous === true);
dire("et il mène au bon", liens.pyrite === "/f12-", liens.pyrite);
dire("chacune porte sa flèche", liens.fleches === 26, `${liens.fleches}`);

// ── 4 · le panneau, rempli au PREMIER clic sur la liste ─────────────
//
//  « Quand je survole les noms, ça saute et c'est trop rapide, je
//  préfère que ce soit au clic », et « pour entrer dans la catégorie,
//  il faut un 2e clic ». Le premier clic choisit, le second laisse le
//  lien partir.
//
//  ON CLIQUE POUR DE VRAI, à la souris de Playwright. Un événement
//  fabriqué et envoyé au nœud ne prouve rien : c'est exactement ce
//  qui a laissé passer le défaut du clic sur la carte.
const survoler = async (f) => {
  await p.click(`.wm-carte__entree[data-wm-forum="${f}"]`);
  await p.waitForTimeout(90);
};
await survoler(12);
const pyrite = await p.evaluate(() => {
  const pan = document.querySelector(".wm-carte__panneau");
  return {
    vide: pan.classList.contains("wm-carte__panneau--vide"),
    famille: pan.querySelector(".wm-carte__panneau-famille")?.textContent.trim(),
    nom: pan.querySelector(".wm-carte__panneau-mot")?.textContent.trim(),
    lien: pan.querySelector(".wm-carte__panneau-lien")?.getAttribute("href"),
    fleche: pan.querySelector(".wm-carte__panneau-lien .wm-carte__fleche") !== null,
    niveau: pan.querySelector(".wm-carte__panneau-niveau")?.textContent.trim(),
    texte: pan.querySelector(".wm-carte__panneau-texte")?.textContent.trim(),
    sousForums: [...pan.querySelectorAll(".wm-carte__sous-forum a")].map((a) => ({
      t: a.textContent.trim(),
      u: a.getAttribute("href"),
    })),
    chiffres: [...pan.querySelectorAll(".wm-carte__chiffre")].map((c) => c.textContent.trim()),
    dernierTag: pan.querySelector(".wm-carte__dernier")?.tagName,
    dernierLien: pan.querySelector(".wm-carte__dernier")?.getAttribute("href"),
    dernierTitre: pan.querySelector(".wm-carte__dernier-titre")?.textContent.trim(),
    dernierDate: pan.querySelector(".wm-carte__dernier-date")?.textContent.trim(),
    dernierQui: pan.querySelector(".wm-carte__dernier-qui")?.textContent.trim(),
    dernierFleche: pan.querySelector(".wm-carte__dernier .wm-carte__fleche") !== null,
    avatar: pan.querySelector(".wm-carte__dernier-avatar") !== null,
    choisie:
      document.querySelectorAll(".wm-carte__lieu--choisi:not(.wm-carte__lieu--nom)").length,
    entreeChoisie: document.querySelector(".wm-carte__entree--choisie")?.dataset.wmForum,
  };
});
dire(
  "UN PREMIER CLIC DANS LA LISTE REMPLIT LE PANNEAU",
  pyrite.vide === false,
  JSON.stringify(pyrite),
);
dire("il nomme le lieu et sa famille", pyrite.nom === "Pyrite" && pyrite.famille === "Ville");
dire(
  "LE NOM EST LA PORTE DU FORUM, et il porte sa flèche",
  pyrite.lien === "/f12-" && pyrite.fleche === true,
  JSON.stringify({ l: pyrite.lien, f: pyrite.fleche }),
);
dire("il donne les niveaux", (pyrite.niveau ?? "") !== "", pyrite.niveau);
dire(
  "LA DESCRIPTION EST CELLE DU FORUM, pas celle de data/carte.json",
  pyrite.texte === "La description de Pyrite.",
  pyrite.texte,
);
dire(
  "ON VOIT LES SOUS-FORUMS, et ils mènent quelque part",
  pyrite.sousForums.length === 2 &&
    pyrite.sousForums[0].t === "Arène" &&
    /^\/f\d+-/.test(pyrite.sousForums[0].u ?? ""),
  JSON.stringify(pyrite.sousForums),
);
dire(
  "LES CHIFFRES DE LA VILLE SONT LUS DANS LA PAGE, sans une requête",
  pyrite.chiffres[0] === "11 sujets" && pyrite.chiffres[1] === "42 messages",
  JSON.stringify(pyrite.chiffres),
);
dire(
  "LE DERNIER MESSAGE EST UN LIEN CLIQUABLE, avec sa flèche",
  pyrite.dernierTag === "A" && /^\/t\d+-/.test(pyrite.dernierLien ?? "") &&
    pyrite.dernierFleche === true,
  JSON.stringify({ t: pyrite.dernierTag, l: pyrite.dernierLien, f: pyrite.dernierFleche }),
);
dire(
  "et il porte son titre, SA DATE, son auteur et son avatar",
  (pyrite.dernierTitre ?? "").includes("Pyrite") &&
    /2024/.test(pyrite.dernierDate ?? "") &&
    (pyrite.dernierQui ?? "").includes("Maître du Jeu") &&
    pyrite.avatar,
  JSON.stringify({
    t: pyrite.dernierTitre,
    d: pyrite.dernierDate,
    q: pyrite.dernierQui,
    a: pyrite.avatar,
  }),
);
dire("la forme correspondante s'allume, une seule", pyrite.choisie === 1);
dire("et l'entrée de la liste aussi", pyrite.entreeChoisie === "12", pyrite.entreeChoisie);

// ── 5 · les zones viennent des trois pages de palier ────────────────
dire(
  "TROIS REQUÊTES POUR DIX-SEPT ZONES, pas dix-sept",
  demandesDePalier === 3,
  `${demandesDePalier} requête(s)`,
);
//  LE CLIC SUR LA CARTE, À LA SOURIS. Le cadre capture le pointeur
//  pour pouvoir traîner la carte, et une capture REDIRIGE le `click`
//  vers le capteur : un écouteur posé sur la forme ne se déclenche
//  jamais. Un `MouseEvent` fabriqué, lui, ne passe pas par la capture
//  et réussissait quand même — c'est le trou par lequel le défaut est
//  passé en ligne.
const cliquerLaForme = async (f) => {
  const b = await p.evaluate((f) => {
    const r = document.querySelector(`.wm-carte__lieu[data-wm-forum="${f}"] .wm-carte__forme,
      .wm-carte__lieu[data-wm-forum="${f}"] .wm-carte__epingle`).getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, f);
  await p.mouse.move(b.x, b.y);
  await p.mouse.down();
  await p.mouse.up();
  await p.waitForTimeout(90);
};
await cliquerLaForme(9);
const foret = await p.evaluate(() => {
  const pan = document.querySelector(".wm-carte__panneau");
  return {
    nom: pan.querySelector(".wm-carte__panneau-mot")?.textContent.trim(),
    famille: pan.querySelector(".wm-carte__panneau-famille")?.textContent.trim(),
    niveau: pan.querySelector(".wm-carte__panneau-niveau")?.textContent.trim(),
    texte: pan.querySelector(".wm-carte__panneau-texte")?.textContent.trim(),
    chiffres: [...pan.querySelectorAll(".wm-carte__chiffre")].map((c) => c.textContent.trim()),
    //  La liste a suivi : les deux vues disent la même chose.
    listeChoisie: document.querySelector(".wm-carte__entree--choisie")?.dataset.wmForum,
    //  Et le nombre de sujets est passé dans la liste.
    entreeChiffre: document.querySelector(
      '.wm-carte__entree[data-wm-forum="9"] .wm-carte__entree-chiffres',
    )?.textContent.trim(),
    entreeDernier: document.querySelector(
      '.wm-carte__entree[data-wm-forum="9"] .wm-carte__entree-dernier',
    )?.textContent.trim(),
    entreeFond: (() => {
      const f = document.querySelector(
        '.wm-carte__entree[data-wm-forum="9"] .wm-carte__entree-fond',
      );
      return f === null ? null : getComputedStyle(f).backgroundImage;
    })(),
  };
});
dire("UN CLIC SUR LA CARTE REMPLIT LE PANNEAU À DROITE", foret.nom === "Forêt Marécageuse");
dire("et la liste suit la carte", foret.listeChoisie === "9", foret.listeChoisie);
dire("le palier et les niveaux sont ceux du forum", foret.famille === "Palier 1", foret.niveau);
dire(
  "LES CHIFFRES DE LA ZONE VIENNENT DE LA PAGE DE SON PALIER",
  foret.chiffres[0] === "14 sujets" && foret.chiffres[1] === "61 messages",
  JSON.stringify(foret.chiffres),
);
dire(
  "la description de la zone vient de sa page de palier, elle aussi",
  foret.texte === "Des racines dans l'eau noire.",
  foret.texte,
);
dire(
  "ET LA LISTE PORTE LES DEUX COMPTES, c'est elle qui dit où ça joue",
  foret.entreeChiffre === "14 sujets · 61 messages",
  foret.entreeChiffre,
);
//  ── LA DERNIÈRE RÉPONSE, SOUS LE NOM ─────────────────────────────
//
//  « On a l'habitude de voir les dernières catégories où y'a eu une
//  réponse. Avec le modèle actuel, on est obligé de cliquer sur
//  chaque zone pour avoir cette info. » — 4 décembre. Le relevé la
//  portait déjà ; seul le panneau la montrait.
dire(
  "ET LA DERNIÈRE RÉPONSE EST SOUS LE NOM, sans qu'on ait à cliquer",
  /par .+·/.test(foret.entreeDernier ?? ""),
  foret.entreeDernier,
);
dire(
  "la tuile porte son image de fond",
  /url\(/.test(foret.entreeFond ?? ""),
  foret.entreeFond,
);

// ── 5bis · les deux clics, et le glissement qui ne choisit pas ──────
const deuxClics = await p.evaluate(() => {
  const a = document.querySelector('.wm-carte__entree[data-wm-forum="18"]');
  return { avant: a.getAttribute("aria-label"), href: a.getAttribute("href") };
});
await p.click('.wm-carte__entree[data-wm-forum="18"]');
await p.waitForTimeout(90);
const apresUn = await p.evaluate(() => ({
  url: location.pathname,
  nom: document.querySelector(".wm-carte__panneau-mot")?.textContent.trim(),
  etiquette: document.querySelector('.wm-carte__entree[data-wm-forum="18"]')
    .getAttribute("aria-label"),
}));
dire(
  "LE PREMIER CLIC CHOISIT ET NE NAVIGUE PAS",
  apresUn.url === "/" && apresUn.nom === "Station Service",
  JSON.stringify(apresUn),
);
dire(
  "et l'étiquette dit ce que fera le second",
  /voir le détail/.test(deuxClics.avant ?? "") &&
    /entrer dans le forum/.test(apresUn.etiquette ?? ""),
  JSON.stringify([deuxClics.avant, apresUn.etiquette]),
);
await p.click('.wm-carte__entree[data-wm-forum="18"]');
await p.waitForTimeout(220);
const apresDeux = await p.evaluate(() => location.pathname);
dire(
  "LE SECOND CLIC ENTRE DANS LE FORUM",
  apresDeux === "/f18-",
  apresDeux,
);
//  On est VRAIMENT parti dans le forum : il faut remonter la page
//  entière, pas revenir en arrière. `goBack` rend une page restaurée
//  du cache, sans que le module repasse — et la carte n'y est plus.
await p.goto("http://wild-mystery.test/");
await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p.waitForTimeout(800);

//  Traîner la carte ne doit PAS choisir la zone sous le doigt :
//  sinon le panneau change à chaque déplacement.
const avantGlissement = await p.evaluate(() =>
  document.querySelector(".wm-carte__panneau-mot")?.textContent.trim() ?? ""
);
const bb = await p.evaluate(() => {
  const r = document.querySelector('.wm-carte__lieu[data-wm-forum="9"] .wm-carte__forme')
    .getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
await p.mouse.move(bb.x, bb.y);
await p.mouse.down();
await p.mouse.move(bb.x + 60, bb.y + 20, { steps: 5 });
await p.mouse.up();
await p.waitForTimeout(90);
const apresGlissement = await p.evaluate(() =>
  document.querySelector(".wm-carte__panneau-mot")?.textContent.trim() ?? ""
);
dire(
  "TRAÎNER LA CARTE NE CHOISIT RIEN",
  avantGlissement === apresGlissement,
  `${avantGlissement} → ${apresGlissement}`,
);

// ── 6 · une page de palier qui tombe ne coûte que ses chiffres ──────
await survoler(103);
const monts = await p.evaluate(() => {
  const pan = document.querySelector(".wm-carte__panneau");
  return {
    nom: pan.querySelector(".wm-carte__panneau-mot")?.textContent.trim(),
    lien: pan.querySelector(".wm-carte__panneau-lien")?.getAttribute("href"),
    texte: pan.querySelector(".wm-carte__panneau-texte")?.textContent.trim(),
    chiffres: [...pan.querySelectorAll(".wm-carte__chiffre")].map((c) => c.textContent.trim()),
    entreeChiffre: document.querySelector(
      '.wm-carte__entree[data-wm-forum="103"] .wm-carte__entree-chiffres',
    )?.textContent.trim(),
  };
});
dire(
  "SANS SA PAGE DE PALIER, LA ZONE GARDE TOUT LE RESTE",
  monts.nom === "Monts Enneigés" && monts.lien === "/f103-" && (monts.texte ?? "").length > 20,
  JSON.stringify(monts),
);
dire(
  "et le chiffre manquant se dit, il ne vaut pas zéro",
  monts.chiffres[0] === "— sujets" && monts.entreeChiffre === "—",
  JSON.stringify([monts.chiffres[0], monts.entreeChiffre]),
);

// ── 7 · on traîne la carte, et elle s'arrête ────────────────────────
const glisse = async (dx, dy) => {
  const b = await p.evaluate(() => {
    const r = document.querySelector(".wm-carte__cadre").getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await p.mouse.move(b.x, b.y);
  await p.mouse.down();
  await p.mouse.move(b.x + dx, b.y + dy, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(60);
  return await p.evaluate(() =>
    document.querySelector(".wm-carte__dessin").getAttribute("viewBox")
  );
};
//  Au zoom 1 la vue couvre toute la carte : il n'y a rien à déplacer,
//  et c'est le bon comportement. On zoome d'abord.
await p.evaluate(() => document.querySelectorAll(".wm-carte__zoom-bouton")[0].click());
await p.waitForTimeout(60);
const zoome = await p.evaluate(() =>
  document.querySelector(".wm-carte__dessin").getAttribute("viewBox")
);
dire("LE BOUTON ZOOME", zoome !== "0 0 1000 640", zoome);

// ── LE BOUTON ZOOME, À LA SOURIS ───────────────────────────────────
//
//  « Le + − en bas à gauche ne fonctionne pas. » Il ne fonctionnait
//  pas, et mon harnais disait le contraire : il appelait `.click()` en
//  JavaScript, ce qui saute tout le trajet du pointeur. Or la panne
//  était précisément là — le cadre s'emparait du pointeur au
//  `pointerdown` et le bouton ne recevait jamais son clic.
//
//  UN TEST QUI CONTOURNE LE CODE NE TESTE RIEN. On clique à la souris,
//  aux vraies coordonnées du bouton.
const auZoom = async (signe) => {
  const b = await p.$(`.wm-carte__zoom-bouton >> text="${signe}"`);
  //  ON L'AMÈNE À L'ÉCRAN AVANT DE CLIQUER. Depuis que la liste est
  //  faite de tuiles, la colonne est plus haute que la fenêtre du
  //  harnais : `boundingBox()` rendait des coordonnées hors champ et
  //  le clic de souris tombait à côté. Ce n'était pas le zoom qui
  //  était cassé, c'était le harnais qui cliquait dans le vide — un
  //  vrai lecteur, lui, fait défiler.
  await b.scrollIntoViewIfNeeded();
  await p.waitForTimeout(60);
  const boite = await b.boundingBox();
  const avant = await p.evaluate(() =>
    document.querySelector(".wm-carte__dessin").getAttribute("viewBox")
  );
  await p.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
  await p.waitForTimeout(120);
  return {
    avant,
    apres: await p.evaluate(() =>
      document.querySelector(".wm-carte__dessin").getAttribute("viewBox")
    ),
  };
};
const plus = await auZoom("+");
dire(
  "LE BOUTON + ZOOME, À LA SOURIS",
  plus.avant !== plus.apres,
  JSON.stringify(plus),
);
const moins = await auZoom("\u2212");
dire(
  "ET LE BOUTON − DÉZOOME",
  moins.avant !== moins.apres,
  JSON.stringify(moins),
);

// ── ET LA MOLETTE NE ZOOME PAS ─────────────────────────────────────
//
//  « Enlève le zoom à la souris sur la carte, c'est infernal. »
//  Essayé, retiré. Ce cas garde la décision : la carte ne doit jamais
//  retenir un coup de molette.
const molette = await p.evaluate(() => {
  const c = document.querySelector(".wm-carte__cadre");
  const avant = document.querySelector(".wm-carte__dessin").getAttribute("viewBox");
  const e = new WheelEvent("wheel", { deltaY: -240, bubbles: true, cancelable: true });
  c.dispatchEvent(e);
  return {
    retenu: e.defaultPrevented,
    bouge: document.querySelector(".wm-carte__dessin").getAttribute("viewBox") !== avant,
  };
});
dire(
  "LA MOLETTE NE ZOOME PAS, ET NE RETIENT RIEN",
  molette.retenu === false && molette.bouge === false,
  JSON.stringify(molette),
);

// ── LES ÉTIQUETTES NE SE MARCHENT PLUS DESSUS ──────────────────────
//
//  « Le titre "Samaragd" et "Fleuve Paisible" se chevauchent. » On ne
//  vérifie pas ces deux-là en particulier : on vérifie qu'AUCUNE paire
//  ne se croise, ce qui couvre aussi les suivantes.
const etiquettes = await p.evaluate(() => {
  const n = [...document.querySelectorAll(".wm-carte__nom")];
  const b = n.map((e) => {
    const r = e.getBoundingClientRect();
    return {
      nom: e.textContent.trim(),
      x: r.x,
      y: r.y,
      w: r.width,
      h: r.height,
      ecarte: e.dataset.wmEcarte ?? null,
    };
  });
  const paires = [];
  for (let i = 0; i < b.length; i += 1) {
    for (let j = i + 1; j < b.length; j += 1) {
      const a = b[i], c = b[j];
      //  Deux unités de tolérance : un contour peint sous le glyphe
      //  déborde d'un cheveu, et ça ne se voit pas.
      if (
        a.x < c.x + c.w - 2 && c.x < a.x + a.w - 2 &&
        a.y < c.y + c.h - 2 && c.y < a.y + a.h - 2
      ) {
        paires.push(`${a.nom} × ${c.nom}`);
      }
    }
  }
  return { combien: b.length, paires, deplacees: b.filter((x) => x.ecarte !== null).length };
});
dire(
  "AUCUNE ÉTIQUETTE N'EN RECOUVRE UNE AUTRE",
  etiquettes.paires.length === 0,
  etiquettes.paires.join(" · ") ||
    `${etiquettes.combien} noms, ${etiquettes.deplacees} écartée(s)`,
);

// ── LA DIFFICULTÉ EST DITE EN TOUTES LETTRES ───────────────────────
//
//  ON ATTEND ENTRE LES DEUX CLICS. Le panneau ne se remplit pas dans
//  la foulée du clic, et lire tout de suite rendait l'état PRÉCÉDENT :
//  le test accusait la ville d'avoir une difficulté alors qu'il
//  regardait encore la zone d'avant.
//  ON PASSE PAR LA LISTE, pas par un clic simulé sur la carte : le
//  choix se joue sur `pointerdown` puis `pointerup`, donc un
//  `MouseEvent("click")` envoyé à la forme ne réveille personne. Mon
//  premier essai lisait un panneau qu'une étape précédente avait
//  rempli, et croyait tester le clic.
const clic = async (famille) => {
  await p.evaluate((f) => {
    const lieu = [...document.querySelectorAll(".wm-carte__lieu:not(.wm-carte__lieu--nom)")]
      .find((e) => e.getAttribute("data-wm-famille") === f);
    const id = lieu?.getAttribute("data-wm-forum");
    const entree = [...document.querySelectorAll(".wm-carte__entree")]
      .find((e) => (e.getAttribute("href") ?? "").includes(`/f${id}-`));
    entree?.click();
  }, famille);
  await p.waitForTimeout(150);
  return await p.evaluate(() => {
    const pan = document.querySelector(".wm-carte__panneau");
    const puce = pan?.querySelector(".wm-carte__difficulte-puce") ?? null;
    return {
      famille: pan?.getAttribute("data-wm-famille") ?? null,
      nom: pan?.querySelector(".wm-carte__panneau-mot")?.textContent.trim() ?? null,
      mot: pan?.querySelector(".wm-carte__difficulte-mot")?.textContent.trim() ?? null,
      couleur: puce === null ? null : getComputedStyle(puce).backgroundColor,
      //  CE QU'IL FAUT POUR ENTRER (3 décembre).
      condition: pan?.querySelector(".wm-carte__condition")?.textContent.trim() ?? null,
      jeton: getComputedStyle(document.documentElement).getPropertyValue("--wm-palier-3")
        .trim(),
    };
  });
};

const dur = await clic("palier3");
dire(
  "LE PANNEAU DIT LA DIFFICULTÉ EN TOUTES LETTRES",
  dur.mot === "Redoutable" && dur.famille === "palier3",
  JSON.stringify(dur),
);
dire(
  "et sa pastille prend la couleur du palier",
  (() => {
    const m = (dur.jeton || "").match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (m === null) return false;
    return dur.couleur ===
      `rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})`;
  })(),
  JSON.stringify({ rendue: dur.couleur, jeton: dur.jeton }),
);

//  ── ET IL NE LE DIT PAS DEUX FOIS ─────────────────────────────────
//
//  « Sur la map, tu écris : Palier 1 / Abordable / Niveaux 1 à 20 /
//  Palier 1 exigé pour entrer. Enlève : Palier 1 exigé pour entrer. »
//  — 3 décembre au soir.
//
//  La famille écrit déjà « Palier 3 » en tête de la bannière d'une
//  ZONE : la condition répétait le même mot deux lignes plus bas. Elle
//  reste sur le Mont Bataille, dont la famille dit « Ligue » — c'est
//  le contrôle juste en dessous.
dire(
  "   et il NE RÉPÈTE PAS son palier en condition d'entrée",
  dur.condition === null && dur.famille === "palier3",
  JSON.stringify({ condition: dur.condition, famille: dur.famille }),
);

//  ── LE MONT BATAILLE EXIGE LE PALIER 3 ──────────────────────────────
//
//  « Mont Bataille : il faut valider le palier 3 pour y accéder. Mais
//  ça ne change rien. » — 3 décembre. Ça ne changeait rien parce que
//  rien ne l'écrivait : la Ligue n'avait pas de palier du tout dans
//  `carte.json`, donc ni difficulté, ni condition, ni couleur.
//
//  ELLE RESTE LA LIGUE, et pas une zone sauvage : sa famille et sa
//  couleur ne bougent pas, sinon la légende prend une cinquième
//  entrée pour un seul lieu.
const ligue = await clic("ligue");
dire(
  "LE MONT BATAILLE EXIGE LE PALIER 3, ET LE DIT",
  ligue.famille === "ligue" && ligue.nom === "Mont Bataille" &&
    ligue.condition === "Palier 3 exigé pour entrer" &&
    ligue.mot === "Redoutable",
  JSON.stringify(ligue),
);

const ville = await clic("ville");
dire(
  "UNE VILLE N'A PAS DE DIFFICULTÉ, et surtout pas un « Palier ? »",
  ville.famille === "ville" && ville.mot === null,
  JSON.stringify(ville),
);
dire(
  "   ni condition d'entrée : une ville est ouverte à tout le monde",
  ville.condition === null,
  JSON.stringify({ condition: ville.condition }),
);
const apresGauche = await glisse(-250, 0);
dire("ON TRAÎNE LA CARTE ET ELLE SUIT", apresGauche !== zoome, `${zoome} → ${apresGauche}`);
const auBord = await glisse(-2000, -2000);
const [bx, by, bl, bh] = auBord.split(" ").map(Number);
//  LE REPÈRE SE LIT, IL NE SE RÉCITE PAS. Il valait 1000 × 640 tant
//  que la carte était dessinée ; depuis qu'elle est peinte il est
//  carré. Un harnais qui récite les bornes tombe au premier
//  changement de format — et c'est arrivé.
const repere = await p.evaluate(() => {
  const v = document.querySelector(".wm-carte__dessin").dataset.wmRepere ?? "";
  return v.split(" ").map(Number);
});
dire(
  "ET ELLE S'ARRÊTE À SES BORDS",
  bx <= repere[0] - bl + 0.5 && by <= repere[1] - bh + 0.5,
  `${auBord} dans ${repere.join(" × ")}`,
);
const retour = await glisse(4000, 4000);
const [rx, ry] = retour.split(" ").map(Number);
dire("dans l'autre sens aussi", rx >= -0.5 && ry >= -0.5, retour);

// ── 8 · le clavier ──────────────────────────────────────────────────
const clavier = await p.evaluate(() => {
  const g = document.querySelector(
    '.wm-carte__lieu:not(.wm-carte__lieu--nom)[data-wm-forum="37"]',
  );
  g.focus();
  g.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  return document.querySelector(".wm-carte__panneau-mot")?.textContent.trim();
});
dire("UNE FORME S'OUVRE AU CLAVIER", clavier === "Canyon Lekro", clavier);
//  AU CLAVIER, LA MÊME RÈGLE QU'À LA SOURIS. Tabuler ne choisit plus
//  rien — c'était le défaut du survol, en pire : on traverse la liste
//  à la tabulation et le panneau se redessine à chaque arrêt. C'est
//  Entrée qui choisit, et Entrée une seconde fois qui entre.
await p.evaluate(() => document.querySelector('.wm-carte__entree[data-wm-forum="15"]').focus());
await p.waitForTimeout(60);
const auFocus = await p.evaluate(() =>
  document.querySelector(".wm-carte__panneau-mot")?.textContent.trim()
);
dire(
  "TABULER NE CHOISIT PAS — c'était ça, le panneau qui clignotait",
  auFocus !== "Suerebe",
  `panneau sur « ${auFocus} »`,
);
await p.keyboard.press("Enter");
await p.waitForTimeout(90);
const auClavier = await p.evaluate(() => ({
  nom: document.querySelector(".wm-carte__panneau-mot")?.textContent.trim(),
  url: location.pathname,
}));
dire(
  "MAIS ENTRÉE CHOISIT, SANS NAVIGUER",
  auClavier.nom === "Suerebe" && auClavier.url === "/",
  JSON.stringify(auClavier),
);

// ── 9 · la colonne de droite prend toute la hauteur ─────────────────
//
//  « Le panneau de droite doit prendre toute la hauteur. » Donc : la
//  colonne monte du bord haut au bord bas du cadre, et c'est la LISTE
//  qui défile — pas le bloc entier qui s'allonge.
await p.setViewportSize({ width: 1440, height: 900 });
await p.waitForTimeout(150);
const hauteurs = await p.evaluate(() => {
  const h = (s) => Math.round(document.querySelector(s).getBoundingClientRect().height);
  const l = document.querySelector(".wm-carte__liste-cadre");
  return {
    cadre: h(".wm-carte__cadre"),
    colonne: h(".wm-carte__colonne"),
    panneau: h(".wm-carte__panneau"),
    liste: h(".wm-carte__liste-cadre"),
    defile: l.scrollHeight > l.clientHeight + 1,
  };
});
dire(
  "LA COLONNE FAIT LA HAUTEUR DU CADRE",
  Math.abs(hauteurs.colonne - hauteurs.cadre) <= 2,
  JSON.stringify(hauteurs),
);
dire(
  "et c'est la liste qui défile, pas le bloc qui s'allonge",
  hauteurs.defile === true && hauteurs.panneau + hauteurs.liste <= hauteurs.cadre + 2,
  JSON.stringify(hauteurs),
);

// ── 10 · l'image d'en-tête du panneau ───────────────────────────────
//
//  Chaque zone a la sienne depuis le 11 octobre, appariée à la planche
//  Figma `310:68`. On vérifie deux choses : que la bannière de LA ZONE
//  est bien celle qui est posée — et pas le bandeau de catégorie, qui
//  reste le repli —, et que le texte tient par-dessus quelle que soit
//  la photo, parce que le voile est peint au-dessus d'elle.
const banniere = await p.evaluate(() => {
  const ouvrir = (famille) => {
    const lieu = [...document.querySelectorAll(".wm-carte__lieu:not(.wm-carte__lieu--nom)")]
      .find((e) => e.getAttribute("data-wm-famille") === famille);
    const id = lieu?.getAttribute("data-wm-forum");
    [...document.querySelectorAll(".wm-carte__entree")]
      .find((e) => (e.getAttribute("href") ?? "").includes(`/f${id}-`))?.click();
    return id;
  };
  const id = ouvrir("palier2");
  const b = document.querySelector(".wm-carte__banniere");
  const s = getComputedStyle(b);
  return {
    la: b !== null,
    forum: id,
    haut: Math.round(b.getBoundingClientRect().height),
    //  Posée en propriété personnalisée par le module, depuis
    //  `data/carte.json`. Vide = la zone n'a pas de bannière et on
    //  retombe sur le bandeau de catégorie.
    sienne: b.style.getPropertyValue("--wm-carte-image").trim(),
    image: s.backgroundImage.slice(0, 40),
    couches: s.backgroundImage.split(/,(?![^(]*\))/).length,
    texte: s.color,
  };
});
dire(
  "LE PANNEAU A UN EN-TÊTE IMAGÉ, avec son voile par-dessus",
  banniere.la && banniere.haut >= 70 && banniere.couches >= 2,
  JSON.stringify({ haut: banniere.haut, couches: banniere.couches }),
);
dire(
  "ET C'EST LA BANNIÈRE DE LA ZONE, pas le bandeau de catégorie",
  /assets\/zones\/[a-z-]+\.jpg/.test(banniere.sienne),
  banniere.sienne || "(vide — repli sur le bandeau)",
);

// ── 11 · la mer ─────────────────────────────────────────────────────
//
//  Elle est DANS le SVG, pas en image de fond : c'est la seule façon
//  qu'elle suive le déplacement et le zoom. Ce qu'on vérifie, c'est
//  justement ça — qu'elle bouge avec la carte, qu'elle soit derrière
//  le continent, et que ses paliers soient quatre couleurs distinctes.
await p.setViewportSize({ width: 1440, height: 1100 });
await p.waitForTimeout(200);
const mer = await p.evaluate(() => {
  const g = document.querySelector(".wm-carte__mer");
  if (g === null) return null;
  const bandes = [...document.querySelectorAll(".wm-carte__mer-bande")];
  const terre = document.querySelector(".wm-carte__terre");
  const noeuds = [...document.querySelector(".wm-carte__dessin").children];
  return {
    bandes: bandes.length,
    //  Le taux de mélange va du large (58 %) vers la côte : c'est
    //  l'ordre de peinture, et peint à l'envers on ne verrait que la
    //  bande la plus large.
    melanges: bandes.map((b) =>
      Number((b.style.getPropertyValue("--wm-mer-melange") || "0").replace("%", ""))
    ),
    teintes: [...new Set(bandes.map((b) => getComputedStyle(b).fill))],
    rides: document.querySelectorAll(".wm-carte__ride").length,
    //  Le continent doit venir APRÈS la mer dans le document : c'est
    //  l'ordre du document qui fait l'empilement dans un SVG.
    merAvantTerre: noeuds.indexOf(g) < noeuds.indexOf(terre),
    //  Et la mer ne doit pas être annoncée : elle ne dit rien que la
    //  liste ne dise déjà.
    cachee: g.getAttribute("aria-hidden") === "true",
  };
});
dire("LA MER EST DESSINÉE DANS LE SVG", mer !== null, JSON.stringify(mer));
dire(
  "et sans peinture, c'est bien le dessin qu'on voit",
  (await p.evaluate(() =>
    document.querySelector(".wm-carte")?.classList.contains("wm-carte--peinte")
  )) === false,
);
//  ASSEZ DE PALIERS POUR QUE ÇA NE SE LISE PLUS COMME DES PALIERS.
//  « Tu peux faire un vrai dégradé pour l'océan ? » — le harnais ne
//  sait pas juger un dégradé à l'œil, mais il sait compter les
//  marches et vérifier qu'aucune ne répète la précédente.
dire(
  "elle a assez de paliers pour faire un dégradé",
  (mer?.bandes ?? 0) >= 7,
  `${mer?.bandes} bandes`,
);
dire(
  "peints du large vers la côte, pour qu'ils s'emboîtent",
  (mer?.melanges ?? []).every((v, i, t) => i === 0 || v < t[i - 1]),
  JSON.stringify(mer?.melanges),
);
dire(
  "ET AUCUNE TEINTE NE RÉPÈTE SA VOISINE",
  mer?.teintes.length === mer?.bandes,
  `${mer?.teintes.length} teintes pour ${mer?.bandes} bandes`,
);
dire("elle porte ses rides", (mer?.rides ?? 0) >= 20, `${mer?.rides} cercles`);
dire("elle passe sous le continent", mer?.merAvantTerre === true);
dire("et elle n'est pas annoncée aux lecteurs d'écran", mer?.cachee === true);

//  LE POINT QUI JUSTIFIE TOUT LE RESTE : une image de fond serait
//  restée collée au cadre. Celle-ci se déplace avec la carte.
const avantGlisse = await p.evaluate(() =>
  document.querySelector(".wm-carte__mer-bande").getBoundingClientRect().x
);
await p.evaluate(() => document.querySelectorAll(".wm-carte__zoom-bouton")[0].click());
await p.waitForTimeout(120);
const apresZoom = await p.evaluate(() =>
  document.querySelector(".wm-carte__mer-bande").getBoundingClientRect().x
);
dire(
  "LA MER SUIT LE ZOOM — c'est pour ça qu'elle n'est pas une image",
  Math.abs(apresZoom - avantGlisse) > 1,
  `${Math.round(avantGlisse)} → ${Math.round(apresZoom)}`,
);

//  (L'ancien bloc « 11bis · la carte peinte » a été retiré le
//  9 octobre. Il affirmait tester la peinture alors que le harnais ne
//  servait pas l'image : il vérifiait donc le REPLI en croyant
//  vérifier l'autre. Les deux états sont maintenant testés pour de
//  bon, tout en bas, chacun avec son décor.)

// ── 12 · rien ne déborde ────────────────────────────────────────────
for (const [l, h] of [[1440, 900], [900, 800], [390, 844]]) {
  await p.setViewportSize({ width: l, height: h });
  await p.waitForTimeout(150);
  const d = await p.evaluate(() => ({
    debord: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    carte: Math.round(document.querySelector(".wm-carte").getBoundingClientRect().width),
    cadre: Math.round(document.querySelector(".wm-carte__cadre").getBoundingClientRect().width),
    liste: Math.round(
      document.querySelector(".wm-carte__liste-cadre").getBoundingClientRect().width,
    ),
    panneau: Math.round(
      document.querySelector(".wm-carte__panneau").getBoundingClientRect().width,
    ),
  }));
  dire(`à ${l} px, rien ne déborde`, !d.debord, JSON.stringify(d));
  dire(
    `à ${l} px, la carte, le panneau et la liste tiennent tous les trois`,
    d.cadre > 0 && d.liste > 0 && d.panneau > 0,
  );
}

// ── LA PEINTURE REMPLACE LE DESSIN, ELLE NE S'Y AJOUTE PAS ─────────
//
//  « Les paths "mer bande" et la carte elle-même : ça ne se fond pas
//  du tout. » Il n'y avait rien à fondre, il y avait un fond de trop :
//  la peinture porte son propre océan, la mer vectorielle est le
//  dessin de secours. Les deux ensemble ne pouvaient que se voir.
//  ON REVIENT À 1440 : la boucle de débordement laisse la fenêtre à
//  390, et une mesure de largeur faite là-dessus ne veut rien dire.
await p.setViewportSize({ width: 1440, height: 900 });
peintureServie = true;
await p.goto("http://wild-mystery.test/");
await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p.waitForTimeout(900);
const avecPeinture = await p.evaluate(() => {
  const c = document.querySelector(".wm-carte");
  const g = document.querySelector(".wm-carte__mer");
  const img = document.querySelector(".wm-carte__peinte");
  return {
    peinte: c?.classList.contains("wm-carte--peinte") ?? null,
    //  Le groupe existe toujours — c'est le repli — mais il ne se
    //  dessine pas.
    merPresente: g !== null,
    merVisible: g === null ? null : getComputedStyle(g).display !== "none",
    image: img === null ? null : {
      //  Une image SVG chargée a une boîte ; une image en échec, non.
      large: Math.round(img.getBoundingClientRect().width),
    },
  };
});
dire(
  "AVEC LA PEINTURE, LA MER VECTORIELLE NE SE DESSINE PLUS",
  avecPeinture.peinte === true && avecPeinture.merPresente === true &&
    avecPeinture.merVisible === false,
  JSON.stringify(avecPeinture),
);
dire(
  "et la peinture, elle, occupe le cadre",
  (avecPeinture.image?.large ?? 0) > 400,
  JSON.stringify(avecPeinture.image),
);

// ── ET SI LA PEINTURE NE VIENT PAS, LE DESSIN REVIENT ──────────────
//
//  C'est la contrepartie : cacher la mer sous `--peinte` laisserait un
//  cadre bleu uni le jour où l'adresse tombe. Le module retire alors
//  la classe, et toute la carte dessinée repasse devant.
peintureServie = false;
await p.goto("http://wild-mystery.test/");
await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p.waitForTimeout(900);
const repli = await p.evaluate(() => {
  const g = document.querySelector(".wm-carte__mer");
  return {
    peinte: document.querySelector(".wm-carte")?.classList.contains("wm-carte--peinte") ?? null,
    merVisible: g === null ? null : getComputedStyle(g).display !== "none",
    bandes: document.querySelectorAll(".wm-carte__mer-bande").length,
    //  Les territoires reprennent leur aplat de palier : sous
    //  `--peinte` ils sont transparents.
    forme: (() => {
      const f = document.querySelector('[data-wm-famille="palier3"] .wm-carte__forme');
      return f === null ? null : getComputedStyle(f).fill;
    })(),
    imageRetiree: document.querySelector(".wm-carte__peinte") === null,
  };
});
dire(
  "SANS LA PEINTURE, LA CARTE DESSINÉE REPREND SA PLACE",
  repli.peinte === false && repli.merVisible === true && repli.bandes >= 7 &&
    repli.imageRetiree === true,
  JSON.stringify(repli),
);
dire(
  "et les territoires retrouvent leur aplat de palier",
  //  Chromium rend les `color-mix` en `color(srgb …)`, pas en
  //  `rgb(…)`. Ce qui compte, c'est qu'il ne soit plus transparent :
  //  sous la peinture, les formes sont `fill: transparent`.
  (repli.forme ?? "") !== "" && !/\/\s*0\s*\)|rgba\(0, 0, 0, 0\)|transparent/.test(repli.forme),
  repli.forme,
);

//  UNE PHOTO DU PANNEAU, QUAND ON LA DEMANDE. « Affiche mieux les
//  infos pour que ce soit bien lisible » : une bannière se regarde
//  autant qu'elle se mesure.
// ── 14 · LE NOM RESTE LISIBLE PAR-DESSUS LA PHOTO ──────────────────
//
//  « Affiche mieux les infos pour que ce soit bien lisible. »
//  — 3 décembre, et c'est exactement le risque qu'on prend en mettant
//  une photo derrière du texte.
//
//  ON MESURE LE PIXEL RENDU, pas le dégradé qu'on vient d'écrire.
//  `getComputedStyle` sur le nom rend `backgroundColor: transparent` :
//  ce qui est derrière lui est un voile en dégradé posé sur une image,
//  et aucune propriété CSS ne le dit. On photographie donc la tuile,
//  on la relit dans un canevas, et on lit la couleur sous le texte.
const lisibilite = await (async () => {
  const tuile = await p.$('.wm-carte__entree[data-wm-forum="9"]');
  if (tuile === null) return null;
  const NOM = '.wm-carte__entree[data-wm-forum="9"] .wm-carte__entree-nom';
  const couleurDuNom = await p.evaluate(
    (s) => getComputedStyle(document.querySelector(s)).color,
    NOM,
  );

  //  ── ON CACHE LE NOM AVANT DE PHOTOGRAPHIER SON FOND ───────────────
  //
  //  Sans ça, cet essai mesurait L'ENCRE CONTRE ELLE-MÊME.
  //
  //  Il échantillonnait à 30 % de la hauteur de la tuile, c'est-à-dire
  //  en plein dans la ligne du nom. Tomber entre deux glyphes ou sur un
  //  trait ne dépend que du rendu des lettres — et ça change d'une
  //  machine à l'autre. Chez moi, entre deux lettres : 8,01, vert.
  //  Au premier passage du CI où ce harnais a pu démarrer, sur un
  //  trait : **rapport 1,04**, encre contre encre.
  //
  //  Un essai dont le résultat dépend de l'endroit où tombe un pixel
  //  dans une lettre ne mesure pas le contraste du texte : il mesure
  //  un hasard.
  //
  //  `visibility: hidden` et pas `display: none` : la boîte reste en
  //  place, donc on photographie exactement le fond que le nom
  //  recouvre. Et on relève sa hauteur réelle plutôt que 30 % de la
  //  tuile — le nom n'est pas forcément là.
  //  ET ON ÉCHANTILLONNE DANS LA BOÎTE DU NOM, pas sur la largeur de
  //  la tuile. Les trois points étaient à 8, 40 et 72 % de la TUILE :
  //  « Canyon Lekro » s'arrête vers 40 %, donc le troisième point
  //  mesurait un endroit où il n'y a pas de texte — là où le voile
  //  s'éclaircit exprès, et où un défaut ne gêne personne. Le même
  //  défaut que la hauteur, dans l'autre sens.
  //
  //  La boîte du nom suit son texte : le jour où une zone porte un nom
  //  long, la mesure va la chercher toute seule.
  const boiteDuNom = await p.evaluate((s) => {
    const n = document.querySelector(s);
    n.style.visibility = "hidden";
    const t = n.closest(".wm-carte__entree").getBoundingClientRect();
    const b = n.getBoundingClientRect();
    return {
      haut: (b.top + b.height / 2 - t.top) / t.height,
      gauche: (b.left - t.left) / t.width,
      large: b.width / t.width,
    };
  }, NOM);
  const png = await tuile.screenshot();
  const base64 = btoa(String.fromCharCode(...png));
  await p.evaluate((s) => {
    document.querySelector(s).style.visibility = "";
  }, NOM);

  //  ── ET ON VÉRIFIE QUE LA PHOTO EST BIEN LÀ ────────────────────────
  //
  //  Sans elle, le voile se pose sur un fond pâle et la mesure passe
  //  toujours : elle ne dit plus rien sans le dire. Un contrôle qui ne
  //  mesure rien ne doit pas ressembler à un contrôle qui passe, donc
  //  le harnais l'annonce en clair quand c'est le cas.
  const photoChargee = await p.evaluate(async (s) => {
    const url = getComputedStyle(document.querySelector(s))
      .backgroundImage.match(/url\("?([^")]+)"?\)/)?.[1];
    if (url === undefined) return false;
    try {
      const i = new Image();
      i.src = url;
      await i.decode();
      return i.naturalWidth > 0;
    } catch {
      return false;
    }
  }, '.wm-carte__entree[data-wm-forum="9"] .wm-carte__entree-fond');
  const mesure = await p.evaluate(
    async ([b64, couleur, boite]) => {
      const img = new Image();
      img.src = "data:image/png;base64," + b64;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      c.getContext("2d").drawImage(img, 0, 0);
      const ctx = c.getContext("2d");
      const voie = (t) => (t.match(/-?\d*\.?\d+/g) ?? []).map(Number);
      const lum = ([r, g, b]) =>
        [r, g, b].map((v) => {
          const x = v / 255;
          return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
        }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const rapport = (a, b) => {
        const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
        return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
      };
      const encre = voie(couleur).slice(0, 3);
      //  TROIS POINTS SUR LA LARGEUR : le nom commence à gauche, mais
      //  un nom long va vers la droite, là où le voile s'éclaircit.
      //  C'est le pire des trois qui décide.
      //
      //  La hauteur et la largeur sont RELEVÉES sur le nom, pas
      //  écrites à la main : c'est la ligne qu'il occupe, donc le fond
      //  qui compte.
      const y = Math.round(img.height * boite.haut);
      const points = [0.08, 0.5, 0.92].map((part) => {
        const x = Math.round(img.width * (boite.gauche + boite.large * part));
        const d = ctx.getImageData(x, y, 1, 1).data;
        return {
          x: part,
          fond: [d[0], d[1], d[2]],
          rapport: rapport(encre, [d[0], d[1], d[2]]),
        };
      });
      return { encre, points, pire: Math.min(...points.map((q) => q.rapport)) };
    },
    [base64, couleurDuNom, boiteDuNom],
  );
  return { ...mesure, photoChargee };
})();
if (lisibilite !== null && lisibilite.photoChargee !== true) {
  console.log(
    "  ⚠  LA PHOTO DE LA ZONE NE S'EST PAS CHARGÉE — sans elle, le voile " +
      "se pose sur un fond pâle et cette mesure ne vaut rien.",
  );
}
dire(
  "LE NOM TIENT LE 4,5 SUR LA PHOTO, mesuré au pixel et pas supposé",
  lisibilite !== null && lisibilite.pire >= 4.5,
  JSON.stringify(lisibilite),
);

// ── LES RÉGLAGES DE LA CARTE ─────────────────────────────────────────
//
//  Filtres, interrupteurs, onglet Activité et tri, puis la même page
//  rechargée : ce que le joueur a choisi doit l'attendre.
const etat = () =>
  p.evaluate(() => {
    const r = document.querySelector(".wm-carte");
    const presses = (sel) =>
      [...document.querySelectorAll(sel)]
        .filter((b) => b.getAttribute("aria-pressed") === "true")
        .map((b) => b.dataset.wmFiltre ?? b.dataset.wmOption);
    return {
      filtre: presses(".wm-carte__filtre"),
      options: presses(".wm-carte__option"),
      classes: [...r.classList].filter((c) => c.startsWith("wm-carte--")).sort(),
      horsFiltre:
        document.querySelectorAll(".wm-carte__lieu--hors-filtre:not(.wm-carte__lieu--nom)")
          .length,
      entreesVues: [...document.querySelectorAll(".wm-carte__entree")]
        .filter((a) => a.closest("[hidden]") === null).length,
      ongletActif: document.querySelector('.wm-carte__vue[aria-selected="true"]')?.textContent
        .trim(),
      barres: document.querySelectorAll(".wm-carte__barre-lien").length,
      premiere: document.querySelector(".wm-carte__entree")?.dataset.wmForum,
    };
  });

const defaut = await etat();
dire(
  "PAR DÉFAUT, SEULS LES NOMS ET LES NOUVEAUX MESSAGES SONT ALLUMÉS",
  JSON.stringify(defaut.filtre) === '["tout"]' &&
    JSON.stringify(defaut.options) === '["noms","nouveaux"]',
  JSON.stringify(defaut),
);

//  « Certains noms passent sous les territoires. » Au centre de chaque
//  nom affiché, ce qu'on touche doit être le nom, pas une forme posée
//  après lui.
const dessous = await p.evaluate(() =>
  [...document.querySelectorAll(".wm-carte__pastille-nom")]
    .filter((n) =>
      getComputedStyle(n).display !== "none" && n.getBoundingClientRect().width > 0
    )
    .map((n) => {
      const r = n.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const haut = document.elementFromPoint(x, y);
      const dehors = x < 0 || y < 0 || x > innerWidth || y > innerHeight;
      return dehors || haut?.closest(".wm-carte__noms") !== null
        ? null
        : n.closest("[data-wm-forum]")?.getAttribute("data-wm-forum");
    })
    .filter((f) => f !== null)
);
dire(
  "AUCUN NOM N'EST RECOUVERT PAR UN TERRITOIRE",
  dessous.length === 0,
  JSON.stringify(dessous),
);

//  « Qui écrit » (22 décembre, « c'est incompréhensible ») : un avatar
//  rond à côté du nom, seulement là où quelqu'un a écrit dans le mois.
//  Le jeu d'essai n'a qu'un message récent, celui de Samaragd
//  (« Aujourd'hui à 16:21 ») ; les autres datent d'avril 2024 et ne
//  doivent RIEN montrer. Au survol, la bulle dit qui et quand, en court.
await p.click('.wm-carte__option[data-wm-option="qui"]');
await p.waitForTimeout(150);
const vus = () =>
  p.evaluate(() =>
    [...document.querySelectorAll(".wm-carte__lieu--nom")]
      .filter((g) => {
        const a = g.querySelector(".wm-carte__qui-avatar");
        return a !== null &&
          getComputedStyle(g.querySelector(".wm-carte__qui")).display !== "none" &&
          a.getBoundingClientRect().width > 0;
      })
      .map((g) => g.dataset.wmForum)
  );
const avatars = await vus();
const bulleCachee = await p.evaluate(() =>
  getComputedStyle(
    document.querySelector('.wm-carte__lieu--nom[data-wm-forum="14"] .wm-carte__qui-bulle'),
  )
    .display === "none"
);
await p.hover('.wm-carte__lieu--nom[data-wm-forum="14"] .wm-carte__pastille-nom');
await p.waitForTimeout(150);
const survol = await p.evaluate(() => {
  const b = document.querySelector(
    '.wm-carte__lieu--nom[data-wm-forum="14"] .wm-carte__qui-bulle',
  );
  return {
    montree: getComputedStyle(b).display !== "none",
    nom: b.querySelector(".wm-carte__qui-nom").textContent,
    quand: b.querySelector(".wm-carte__qui-quand").textContent,
  };
});
await p.mouse.move(2, 2);
dire(
  "« QUI ÉCRIT » NE MONTRE QUE LES LIEUX OÙ L'ON A ÉCRIT DANS LE MOIS — un avatar, pas une bulle",
  JSON.stringify(avatars) === '["14"]' && bulleCachee,
  JSON.stringify({ avatars, bulleCachee }),
);
dire(
  "AU SURVOL DU LIEU, LA BULLE DIT QUI ET QUAND, EN COURT",
  survol.montree && survol.nom === "Jake Dalziel" && survol.quand === "aujourd'hui",
  JSON.stringify(survol),
);
await p.click('.wm-carte__option[data-wm-option="qui"]');
await p.waitForTimeout(100);

const nonLus = await p.evaluate(() => ({
  carte: [
    ...document.querySelectorAll(".wm-carte__lieu:not(.wm-carte__lieu--nom)[data-wm-non-lu]"),
  ].map((g) => g.dataset.wmForum),
  tags: [...document.querySelectorAll(".wm-carte__tag--nouveau")]
    .filter((t) => !t.hidden)
    .map((t) => t.closest(".wm-carte__entree")?.dataset.wmForum),
}));
dire(
  "UN FORUM NON LU EST REPÉRÉ, et lui seul porte le tag Nouveau",
  JSON.stringify(nonLus.carte) === '["14"]' && JSON.stringify(nonLus.tags) === '["14"]',
  JSON.stringify(nonLus),
);

await p.click('.wm-carte__filtre[data-wm-filtre="palier1"]');
await p.click('.wm-carte__option[data-wm-option="activite"]');
await p.click('.wm-carte__vue[role="tab"]:not([aria-selected="true"])');
await p.waitForTimeout(150);
const filtre = await etat();
dire(
  "LE FILTRE PALIER 1 ÉTEINT LES VINGT AUTRES LIEUX, sur la carte et dans la liste",
  filtre.horsFiltre === 20 && JSON.stringify(filtre.filtre) === '["palier1"]',
  JSON.stringify(filtre),
);
dire(
  "L'ACTIVITÉ COLORE LA CARTE et son onglet compte les sujets des lieux gardés",
  filtre.classes.includes("wm-carte--activite") && filtre.ongletActif === "Activité" &&
    filtre.barres === 6,
  JSON.stringify(filtre),
);

await p.reload();
await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p.waitForTimeout(700);
const relu = await etat();
dire(
  "APRÈS RECHARGEMENT, LES CHOIX DU JOUEUR SONT LÀ",
  JSON.stringify(relu.filtre) === '["palier1"]' && relu.options.includes("activite") &&
    relu.ongletActif === "Activité",
  JSON.stringify(relu),
);

await p.click('.wm-carte__filtre[data-wm-filtre="tout"]');
await p.click('.wm-carte__vue[role="tab"]:not([aria-selected="true"])');
await p.click(".wm-carte__tri");
await p.waitForTimeout(120);
const trie = await etat();
dire(
  "LE TRI « LES PLUS ACTIFS » MET EN TÊTE LE LIEU QUI A LE PLUS DE SUJETS",
  trie.premiere === "9" && trie.entreesVues === 26,
  JSON.stringify(trie),
);
await p.click(".wm-carte__tri");
await p.click('.wm-carte__option[data-wm-option="activite"]');
await p.waitForTimeout(120);

//  ── LES TAGS TIENNENT LE 4,5, EN CLAIR COMME EN SOMBRE ─────────────
//
//  Leur fond est plein : la couleur calculée suffit, pas besoin de
//  photo. En sombre, les jetons de palier deviennent clairs et le tag
//  passe par `color-mix` : c'est là qu'il pourrait tomber.
const tags = {};
for (const theme of ["clair", "sombre"]) {
  await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
  await p.waitForTimeout(60);
  tags[theme] = await p.evaluate(() => {
    const rgb = (t) => {
      const n = (t.match(/-?\d*\.?\d+/g) ?? []).map(Number);
      return t.startsWith("color(") ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3);
    };
    const lum = (c) =>
      c.map((v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const rapport = (a, b) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
      return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
    };
    const vus = [...document.querySelectorAll(".wm-carte__tag")].filter((t) => !t.hidden);
    const mesures = vus.map((t) => {
      const st = getComputedStyle(t);
      return {
        famille: t.dataset.wmFamille ?? "nouveau",
        rapport: rapport(rgb(st.color), rgb(st.backgroundColor)),
      };
    });
    return { n: mesures.length, pire: Math.min(...mesures.map((m) => m.rapport)), mesures };
  });
}
await p.evaluate(() => document.body.classList.remove("wm-sombre"));
dire(
  "CHAQUE TAG DE TUILE TIENT LE 4,5 EN CLAIR",
  tags.clair.n === 27 && tags.clair.pire >= 4.5,
  JSON.stringify({ n: tags.clair.n, pire: tags.clair.pire }),
);
dire(
  "ET EN SOMBRE",
  tags.sombre.n === 27 && tags.sombre.pire >= 4.5,
  JSON.stringify({ n: tags.sombre.n, pire: tags.sombre.pire }),
);

if (Deno.args.includes("--photo")) {
  //  ON ROUVRE UNE ZONE : à la fin du harnais le panneau est revenu à
  //  son message d'attente, et photographier celui-là ne montrerait
  //  pas la bannière.
  await p.click('.wm-carte__entree[data-wm-forum="65"]').catch(() => {});
  await p.waitForTimeout(120);
  const pan = await p.$(".wm-carte__panneau");
  if (pan !== null) {
    await pan.screenshot({ path: R + "carte-panneau.png" });
    console.log("photo : carte-panneau.png");
  }
  //  ── ET LA COLONNE, qui est ce qui a changé le 4 décembre ────────
  const col = await p.$(".wm-carte__liste-cadre");
  if (col !== null) {
    for (const theme of ["clair", "sombre"]) {
      await p.evaluate(
        (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
        theme,
      );
      await p.waitForTimeout(80);
      await col.screenshot({ path: `${R}apercu-territoires-${theme}.png` });
      console.log(`photo : apercu-territoires-${theme}.png`);
    }
    await p.evaluate(() => document.body.classList.remove("wm-sombre"));
  }
}

//  ── UNE LIGNE DE FORUM SURVOLÉE GARDE LA SURFACE DE SA CARTE ───────
//  ModernBB la peint en blanc bleuté ; de nuit, le texte clair posé
//  dessus ne se lit plus. Signalé le 27 décembre.
{
  const survol = {};
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate(
      (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
      theme,
    );
    const l = p.locator("ul.topiclist.forums li.row:visible").first();
    await l.scrollIntoViewIfNeeded();
    await l.hover();
    survol[theme] = await l.evaluate((n) => ({
      survolee: n.matches(":hover"),
      fond: getComputedStyle(n).backgroundColor,
    }));
  }
  await p.evaluate(() => document.body.classList.remove("wm-sombre"));
  dire(
    "une ligne de forum survolée ne vire pas au blanc bleuté",
    Object.values(survol).every((x) => x.survolee && x.fond === "rgba(0, 0, 0, 0)"),
    JSON.stringify(survol),
  );
}

await nav.close();
if (soucis.length > 0) { for (const s of soucis) console.log("  · " + s); }
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
Deno.exit(soucis.length === 0 ? 0 : 1);
