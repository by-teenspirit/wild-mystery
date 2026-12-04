// ════════════════════════════════════════════════════════════════════
//  outils/membres.mjs — la liste des membres, montée dans un navigateur
//
//  Maquette `307:295`, note de code `307:503`.
//
//  CE QU'IL MESURE, ET POURQUOI C'EST CELUI-LÀ : une liste en colonnes
//  tient ou ne tient pas à UNE chose — qu'une valeur tombe sous son
//  titre. Le reste est de la décoration. L'en-tête et les lignes sont
//  deux rangées de flex distinctes ; rien dans le CSS ne les force à
//  s'accorder, c'est la même grammaire de parts qui le fait. Un test
//  qui ne vérifie que la présence des colonnes ne vérifie rien.
//
//      deno task membres
//      deno task membres --apercu     écrit `apercu-membres.html`
// ════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";

//  LE MÊME CHROMIUM QUE LES AUTRES HARNAIS, et la même façon de le
//  trouver : le garde-fou n° 20 vérifie qu'il n'y en a qu'un.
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
const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAD0lEQVR4nGP4z8DAxIAEAB0GAwMBHe4bAAAAAElFTkSuQmCC";

// ── résoudre le gabarit ─────────────────────────────────────────────

/** Retire un bloc Forumactif AVEC son contenu. */
function sansBloc(s, nom) {
  const re = new RegExp(
    `<!--\\s*BEGIN ${nom}\\s*-->[\\s\\S]*?<!--\\s*END ${nom}\\s*-->`,
    "g",
  );
  return s.replace(re, "");
}

/** Garde le contenu d'un bloc et retire ses deux marqueurs. */
function gardeBloc(s, nom) {
  return s.replace(
    new RegExp(`<!--\\s*(BEGIN|END) ${nom}\\s*-->`, "g"),
    "",
  );
}

/** Déplie un bloc `combien` fois. */
function repeteBloc(s, nom, combien) {
  const re = new RegExp(
    `<!--\\s*BEGIN ${nom}\\s*-->([\\s\\S]*?)<!--\\s*END ${nom}\\s*-->`,
  );
  const m = s.match(re);
  if (m === null) return s;
  return s.replace(re, m[1].repeat(combien));
}

//  ── LES MEMBRES DU DÉCOR ───────────────────────────────────────────
//
//  Sept, comme la maquette. Les longueurs comptent plus que les noms :
//  un pseudo court à côté d'un pseudo long, un rang d'un mot à côté
//  d'un rang de trois, un compteur à trois chiffres à côté d'un à
//  quatre. Une colonne qui tient pour « Nael » et casse pour
//  « Elijah Smithson » n'aurait pas été vue avec sept « Nael ».
const MEMBRES = [
  {
    nom: "Calliste Vanne",
    rang: "Dresseuse",
    messages: "148",
    inscrit: "Jeu 12 Mar 2026 - 14:03",
    vu: "Aujourd'hui à 9:41",
  },
  {
    nom: "Nael",
    rang: "Dresseur",
    messages: "390",
    inscrit: "Dim 4 Jan 2026 - 21:55",
    vu: "Aujourd'hui à 11:08",
  },
  {
    nom: "Ines Kervadec",
    rang: "Personnel",
    messages: "1 204",
    inscrit: "Ven 2 Jan 2026 - 8:12",
    vu: "Hier à 23:47",
  },
  {
    nom: "Iseult",
    rang: "Dresseuse",
    messages: "61",
    inscrit: "Ven 28 Aoû 2026 - 17:30",
    vu: "Hier à 18:02",
  },
  {
    nom: "Orion",
    rang: "Champion d'arène",
    messages: "806",
    inscrit: "Dim 15 Fév 2026 - 12:00",
    vu: "Dim 27 Sep 2026 - 10:21",
  },
  {
    nom: "Maëlis",
    rang: "Dresseuse",
    messages: "102",
    inscrit: "Jeu 3 Sep 2026 - 6:45",
    vu: "Sam 26 Sep 2026 - 19:13",
  },
  {
    nom: "Elijah Smithson",
    rang: "Personnel",
    messages: "2 118",
    inscrit: "Ven 2 Jan 2026 - 9:00",
    vu: "Aujourd'hui à 7:55",
  },
];

/**
 * Monte `memberlist_body` avec les données du décor.
 *
 * `colonnes` dit quelles colonnes facultatives le panneau sert. C'est
 * tout l'intérêt du harnais : la maquette en montre cinq, le gabarit
 * peut en servir huit ou trois, et la grammaire doit tenir dans les
 * trois cas.
 */
function pageDesMembres({ groupe = true, point = false, mp = true } = {}) {
  let t = readFileSync(
    R +
      (Deno.args.includes("--publiable")
        ? "templates/memberlist_body.a-publier.html"
        : "templates/memberlist_body.nouveau.html"),
    "utf8",
  );

  for (
    const [nom, servi] of [
      ["switch_td_group", groupe],
      ["switch_th_group", groupe],
      ["switch_td_point", point],
      ["switch_th_point", point],
      ["switch_td_pm", mp],
      ["switch_th_pm", mp],
      ["switch_pagination", true],
    ]
  ) t = servi ? gardeBloc(t, nom) : sansBloc(t, nom);

  t = sansBloc(t, "switch_no_user");
  t = repeteBloc(t, "memberrow", MEMBRES.length);

  let i = 0;
  t = t.replace(/\{memberrow\.(\w+)\}/g, (_, nom) => {
    const m = MEMBRES[Math.min(i, MEMBRES.length - 1)];
    if (nom === "ROW_NUMBER") return String(i + 1);
    if (nom === "ROW_CLASS") return i % 2 === 0 ? "row1" : "row2";
    if (nom === "USERNAME") {
      //  Forumactif sert le pseudo DÉJÀ COLORÉ, en style inline, dans
      //  un `span.usr_grp_clr`. On reproduit la forme : une règle qui
      //  marcherait sur du texte nu et pas sur ce span ne marcherait
      //  pas sur le forum.
      return `<span class="usr_grp_clr" style="color:#B56A45">${m.nom}</span>`;
    }
    if (nom === "U_VIEWPROFILE") return `/u${i + 3}`;
    if (nom === "AVATAR_IMG") {
      return `<img src="${PIXEL}" alt="" width="34" height="34" />`;
    }
    if (nom === "GROUPS") {
      //  Le rang arrive LUI AUSSI colorié par le groupe, et c'est un
      //  lien vers la page du groupe.
      return `<a href="/g${i + 1}" style="color:#46849C">${m.rang}</a>`;
    }
    if (nom === "POSTS") return m.messages;
    if (nom === "POINTS") return "250";
    if (nom === "JOINED") return m.inscrit;
    if (nom === "LASTVISIT") {
      i++;
      return m.vu;
    }
    //  LE FACECLAIM arrive par le champ « Intérêts » — le seul champ
    //  de profil libre que Forumactif expose sur cette page. Le décor
    //  en sert un long et un vide : la ligne doit tenir dans les deux
    //  cas, et surtout garder sa hauteur quand il n'y en a pas.
    if (nom === "INTERESTS") {
      return i % 3 === 2
        ? ""
        : ["Florence Pugh", "Dev Patel", "Anya Taylor-Joy", "Idris Elba", "Jodie Comer"][i % 5];
    }
    if (nom === "PM_IMG") return `<img src="${PIXEL}" alt="MP" />`;
    if (nom === "WWW_IMG") return `<img src="${PIXEL}" alt="Site" />`;
    return "";
  });

  //  Les scripts de Forumactif ne tournent pas ici : chacun lève
  //  « $ is not defined » et noierait une vraie erreur de page.
  t = t.replace(/<script[\s\S]*?<\/script>/g, "");

  const globales = {
    PAGE_TITLE: "Membres",
    S_MODE_ACTION: "/memberlist",
    L_USER_SELECT: "Chercher un membre",
    L_USER_SELECT_VALUE: "",
    //  La vraie phrase de Forumactif, pas le mot que j'avais inventé.
    L_ORDER_OR_SELECT: "Rechercher un utilisateur ou modifier l'ordre d'affichage",
    L_SELECT_SORT_METHOD: "Méthode de tri",
    L_ORDER: "Ordre",
    L_SUBMIT: "OK",
    S_HIDDEN_SID: "",
    //  ── LES VRAIES OPTIONS, RELEVÉES SUR LA PAGE LE 30 OCTOBRE ────
    //
    //  `{S_MODE_SELECT}` n'est pas une liste de deux mots : il
    //  énumère TOUS les champs de profil du forum, renommés compris.
    //  Mon décor en servait deux, courts. Résultat : la rangée tenait
    //  au harnais et débordait sur la vraie page.
    //
    //  Une liste déroulante est large de sa plus longue option. C'est
    //  « Messages postés » et « OKÉDOLLARS » qui décident de sa
    //  largeur, pas « Ordre ».
    S_MODE_SELECT: '<select name="mode">' +
      [
        "Dernière visite",
        "Date d'inscription",
        "Nom d'utilisateur",
        "Faceclaim",
        "Messages postés",
        "PRÉSENTATION",
        "Groupes",
        "\u20BDOKÉDOLLARS",
      ]
        .map((o) => "<option>" + o + "</option>").join("") +
      "</select>",
    S_ORDER_SELECT: '<select name="order"><option>Croissant</option>' +
      "<option>Décroissant</option></select>",
    L_USERNAME: "Dresseur",
    L_GROUPS: "Rang",
    L_POINT: "Points",
    L_POSTS: "Messages",
    L_JOINED: "Inscrit le",
    L_VISITED: "Dernière visite",
    L_PM: "MP",
    L_WEBSITE: "Site",
    PAGINATION: "<span>Page <strong>1</strong> sur 8</span>",
  };
  return t.replace(/\{([\w.]+)\}/g, (_, n) => globales[n] ?? "");
}

/*  LA FEUILLE DE MODERNBB, RÉDUITE À CE QUI PIÈGE.

    Quatre défauts de décor ont été payés cette semaine sur le harnais
    du sujet, et les quatre sont ici :

      · `box-sizing: border-box` partout — sans lui une colonne mesure
        sa largeur plus ses rembourrages, et le harnais accuse notre
        règle au lieu de son propre décor ;
      · `#wrap` ET `.wrap` — ModernBB écrit la laisse du forum DEUX
        fois, et un id bat une classe quel que soit l'ordre des
        feuilles ;
      · `dfn { display: none }` — ModernBB le cache, pas nous ;
      · les icônes de fonte font ZÉRO pixel sans Ionicons. On leur pose
        une doublure de 14 px : ce qui est mesuré est la PLACE qu'elles
        prennent, pas leur forme. */
const BASE_MODERNBB = `
*, *::before, *::after { box-sizing: border-box; }
dfn { display: none; }
[class^="ion-"], [class*=" ion-"] {
  display: inline-block; width: 14px; height: 14px;
  background: currentColor; border-radius: 2px; opacity: .55;
}
body { margin: 0; font-family: sans-serif; font-size: 13px; }
ul { margin: 0; padding: 0; list-style: none; }
h1.page-title { border-bottom: 1px solid #3793ff; }
#wrap { max-width: 1400px; margin: 0 auto; }
.wrap { max-width: 1400px; margin: 0 auto; }`;

const page = (corps) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${BASE_MODERNBB}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
</head><body id="modernbb">
<div class="conteneur_minwidth_IE modern-resp">
<div id="wrap"><div id="page-body">${corps}</div></div>
</div>
</body></html>`;

// ── l'aperçu ────────────────────────────────────────────────────────

if (Deno.args.includes("--apercu")) {
  const brut = page(pageDesMembres())
    .replace("<head>", "<head><title>Les membres — Wild Mystery</title>");
  writeFileSync(
    R + "apercu-membres.html",
    brut.replace(
      /<link(?![^>]*fonts\.(?:googleapis|gstatic)\.com)[^>]*href=["']?(?:https?:)?\/\/[^>]*>/g,
      "",
    ),
  );
  console.log("  apercu-membres.html écrit");
  Deno.exit(0);
}

// ── le navigateur ───────────────────────────────────────────────────

const nav = await chromium.launch(
  CHROME === undefined ? {} : { executablePath: CHROME },
);
const soucis = [];

function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

console.log("\n── la liste des membres ──");

const p = await nav.newPage({ viewport: { width: 1440, height: 1200 } });
await p.setContent(page(pageDesMembres()), { waitUntil: "load" });

// ── les colonnes tombent-elles en face ? ────────────────────────────

const colonnes = await p.evaluate(() => {
  const entete = document.querySelector(".wm-membres__entete");
  const lignes = [...document.querySelectorAll(".wm-membres__ligne")];
  if (entete === null || lignes.length === 0) return null;
  const x = (e) => Math.round(e.getBoundingClientRect().x);
  const l = (e) => Math.round(e.getBoundingClientRect().width);
  const cols = (r) => [...r.querySelectorAll(":scope > .wm-membres__col")];

  const titres = cols(entete);
  //  L'ÉCART MAXIMAL entre le bord gauche d'un titre et celui de la
  //  valeur qui doit tomber dessous, sur TOUTES les lignes. Une seule
  //  ligne décalée suffit à casser la lecture d'une liste.
  let pire = 0;
  for (const ligne of lignes) {
    const vals = cols(ligne);
    if (vals.length !== titres.length) return { desaccord: true };
    for (let n = 0; n < titres.length; n++) {
      pire = Math.max(pire, Math.abs(x(titres[n]) - x(vals[n])));
    }
  }
  return {
    combien: titres.length,
    mots: titres.map((t) => t.textContent.trim()),
    pire,
    largeurs: titres.map(l),
    interieur: l(entete),
  };
});

dire(
  "LES SEPT MEMBRES SONT MONTÉS, AVEC LEURS COLONNES",
  colonnes !== null && colonnes.desaccord !== true && colonnes.combien === 6,
  JSON.stringify(colonnes?.mots ?? colonnes),
);

dire(
  "CHAQUE VALEUR TOMBE SOUS SON TITRE",
  //  C'est LE contrôle de cette page. L'en-tête et les lignes sont
  //  deux rangées de flex distinctes : rien ne les force à s'accorder
  //  sinon la même grammaire de parts.
  colonnes !== null && colonnes.pire <= 1,
  `écart maximal : ${colonnes?.pire} px`,
);

dire(
  "ET LES LARGEURS SUIVENT LES PARTS DE LA MAQUETTE",
  //  376 · 170 · 100 · 144 · 166 sur 956 utiles. On compare des
  //  PROPORTIONS, pas des pixels : la maquette fait 1 000 de contenu,
  //  le forum 1 200 depuis le 30 octobre.
  (() => {
    if (colonnes === null || colonnes.largeurs === undefined) return false;
    const voulu = [376, 170, 100, 144, 166];
    //  La colonne des liens est en `flex: 0 0 auto` : elle ne suit
    //  aucune part, on la laisse de côté.
    const mesure = colonnes.largeurs.slice(0, 5);
    const total = mesure.reduce((a, b) => a + b, 0);
    const voulues = voulu.reduce((a, b) => a + b, 0);
    return voulu.every((v, n) => Math.abs(v / voulues - mesure[n] / total) < 0.02);
  })(),
  JSON.stringify(colonnes?.largeurs),
);

// ── la forme d'une ligne ────────────────────────────────────────────

const ligne = await p.evaluate(() => {
  const li = document.querySelector(".wm-membres__ligne");
  if (li === null) return null;
  const rond = li.querySelector(".wm-membres__avatar");
  const nom = li.querySelector(".wm-membres__nom");
  const rang = li.querySelector(".wm-membres__col--rang");
  const past = rang?.querySelector("a, span") ?? null;
  const r = (e) => e.getBoundingClientRect();
  return {
    hauteur: Math.round(r(li).height),
    avatar: {
      l: Math.round(r(rond).width),
      h: Math.round(r(rond).height),
      rayon: getComputedStyle(rond).borderTopLeftRadius,
      //  L'image remplit le rond sans déborder : `overflow: hidden`.
      coupe: getComputedStyle(rond).overflow,
    },
    //  LE PSEUDO GARDE LA COULEUR DE SON GROUPE. Forumactif la pose en
    //  style inline ; une règle de couleur à nous l'écraserait.
    couleurDuGroupe: getComputedStyle(nom.querySelector(".usr_grp_clr") ?? nom).color,
    //  LE RANG EST UNE PASTILLE, CENTRÉE DANS SA COLONNE.
    pastille: past === null ? null : {
      h: Math.round(r(past).height),
      rayon: getComputedStyle(past).borderTopLeftRadius,
      ecartAuCentre: Math.abs(
        Math.round(r(past).x + r(past).width / 2) -
          Math.round(r(rang).x + r(rang).width / 2),
      ),
    },
  };
});

dire(
  "UNE LIGNE FAIT 61 DE HAUT, SON AVATAR EST UN ROND DE 34",
  ligne !== null && ligne.hauteur === 61 && ligne.avatar.l === 34 &&
    ligne.avatar.h === 34 && ligne.avatar.rayon === "999px" &&
    ligne.avatar.coupe === "hidden",
  JSON.stringify(ligne),
);

dire(
  "LE RANG EST UNE PASTILLE DE 21, CENTRÉE DANS SA COLONNE",
  ligne?.pastille !== null && ligne.pastille.h >= 21 &&
    ligne.pastille.rayon === "999px" && ligne.pastille.ecartAuCentre <= 1,
  JSON.stringify(ligne?.pastille),
);

dire(
  "LE PSEUDO GARDE LA COULEUR DE SON GROUPE",
  //  `#B56A45`, celle que le décor pose en style inline.
  ligne !== null && ligne.couleurDuGroupe === "rgb(181, 106, 69)",
  ligne?.couleurDuGroupe,
);

// ── la rangée d'outils ──────────────────────────────────────────────

const outils = await p.evaluate(() => {
  const barre = document.querySelector(".wm-membres__outils");
  const champ = barre?.querySelector(".wm-membres__recherche input") ?? null;
  const modes = barre?.querySelector(".wm-membres__modes") ?? null;
  const tri = barre?.querySelector(".wm-membres__tri") ?? null;
  if (champ === null || modes === null || tri === null) return null;
  const r = (e) => e.getBoundingClientRect();
  const milieu = (e) => Math.round(r(e).y + r(e).height / 2);
  return {
    champ: { l: Math.round(r(champ).width), h: Math.round(r(champ).height) },
    liens: [...modes.querySelectorAll("a")].map((a) => a.textContent.trim()),
    adresses: [...modes.querySelectorAll("a")].map((a) => a.getAttribute("href")),
    modesADroite: Math.round(r(modes).right) >= Math.round(r(barre).right) - 1,
    //  Le bloc a un rembourrage depuis le 30 octobre : la recherche
    //  est à gauche DU CONTENU, pas du bord de la carte.
    champAGauche: Math.round(r(champ).x) <=
      Math.round(r(barre).x + parseFloat(getComputedStyle(barre).paddingLeft)) + 1,
    //  LA RECHERCHE ET LE TRI sur la même ligne, le tri à droite…
    memeLigne: Math.abs(milieu(champ) - milieu(tri)) <= 2,
    triADroite: Math.round(r(tri).right) <=
      Math.round(r(barre).right - parseFloat(getComputedStyle(barre).paddingRight)) + 1,
    //  …et les trois modes EN DESSOUS.
    modesDessous: Math.round(r(modes).top) >= Math.round(r(champ).bottom) - 1,
    //  LA RANGÉE EST UN BLOC : une surface à elle, un filet, un rayon.
    bloc: {
      fond: getComputedStyle(barre).backgroundColor,
      fondPage: getComputedStyle(document.body).backgroundColor,
      filet: getComputedStyle(barre).borderTopWidth,
      rayon: getComputedStyle(barre).borderTopLeftRadius,
    },
    //  ── LA FLÈCHE EST LA NÔTRE ────────────────────────────────
    //
    //  Première version du contrôle : « le rembourrage droit vaut au
    //  moins 24 ». Il passait, et la flèche collait toujours — le
    //  rembourrage écarte le TEXTE, pas le chevron que le système
    //  dessine au bord. Un contrôle qui mesure la mauvaise chose
    //  passe avec le défaut dedans.
    //
    //  On vérifie donc ce qui est vrai maintenant : l'apparence
    //  native est éteinte, et le chevron est une image de fond posée
    //  à 12 px du bord — les mêmes 12 que le texte a à gauche.
    flecheRespire: [...tri.querySelectorAll("select")].every((e) => {
      const st = getComputedStyle(e);
      return (st.appearance === "none" ||
        st.webkitAppearance === "none") &&
        st.backgroundImage.startsWith("url(") &&
        st.backgroundPosition.includes("12px") &&
        parseFloat(st.paddingRight) >= 30;
    }),
    //  ET LE TRI COLLE À LA RECHERCHE, au lieu de filer au bord.
    triPresDuChamp: Math.round(r(tri).x - r(champ).right) <= 24,
    //  LE CHAMP PORTE UNE ÉTIQUETTE VISIBLE.
    etiquetteDuChamp: (() => {
      const l = barre.querySelector(".wm-membres__recherche-nom");
      if (l === null) return null;
      return {
        mot: l.textContent.trim(),
        vue: Math.round(l.getBoundingClientRect().width) > 10,
        //  …et elle est AU-DESSUS du champ, pas à côté.
        dessus: Math.round(l.getBoundingClientRect().bottom) <=
          Math.round(r(champ).top) + 1,
      };
    })(),
    //  LES TROIS CONTRÔLES S'ALIGNENT SUR LE CHAMP, pas sur le bloc.
    memeBas: [...tri.querySelectorAll("select, .button2")].every((e) =>
      Math.abs(
        Math.round(e.getBoundingClientRect().bottom) -
          Math.round(r(champ).bottom),
      ) <= 1
    ),
    //  ── ET ILS FONT TOUS LA MÊME HAUTEUR ──────────────────────────
    //
    //  « Qu'ils fassent la même taille. » Quatre contrôles d'une même
    //  rangée de hauteurs différentes se lisent comme un défaut
    //  d'alignement.
    hauteurs: [
      ...new Set(
        [champ, ...tri.querySelectorAll("select, .button2")].map((e) =>
          Math.round(e.getBoundingClientRect().height)
        ),
      ),
    ],
    //  ── LA RANGÉE REMPLIT LA CARTE ────────────────────────────────
    //
    //  Ce qui reste entre le dernier contrôle et le bord du contenu :
    //  c'est ça, « que ça prenne toute la largeur du bloc ».
    resteADroite: Math.round(
      r(barre).right - parseFloat(getComputedStyle(barre).paddingRight) -
        r(tri).right,
    ),
    //  RIEN NE SORT DE LA RANGÉE. Une liste large de sa plus longue
    //  option déborde sans faire grandir son parent : c'est le défaut
    //  du 30 octobre, invisible à toute mesure de hauteur.
    deborde: Math.max(
      0,
      ...[...barre.querySelectorAll("*")].map((e) =>
        Math.round(e.getBoundingClientRect().right) -
        Math.round(r(barre).right)
      ),
    ),
    //  LES ÉTIQUETTES DES DEUX LISTES SONT LÀ POUR QUI ÉCOUTE LA PAGE :
    //  hors de l'écran, pas hors de l'arbre.
    etiquettes: [...tri.querySelectorAll(".wm-membres__tri-nom")].map((e) => ({
      mot: e.textContent.trim(),
      affichage: getComputedStyle(e).display,
      large: Math.round(r(e).width),
    })),
  };
});

dire(
  "LA RECHERCHE ET LE TRI PARTAGENT LA PREMIÈRE LIGNE, LES MODES SONT DESSOUS",
  //  ── CE CONTRÔLE A CHANGÉ D'INTENTION DEUX FOIS LE 30 OCTOBRE ───
  //
  //  1 · les trois blocs sur une ligne — intenable, les listes de tri
  //      énumèrent les champs de profil du forum ;
  //  2 · recherche et onglets ensemble, tri dessous — mon choix ;
  //  3 · recherche et TRI ensemble, onglets dessous — celui de
  //      Callista, et il est meilleur : chercher et trier sont la même
  //      action au même moment, tandis que les trois modes sont trois
  //      PAGES. Collés à la recherche, ils avaient l'air de la filtrer.
  //
  //  À chaque fois l'intention est réécrite, jamais affaiblie.
  outils !== null && outils.champAGauche && outils.memeLigne &&
    outils.modesDessous && outils.champ.h === 44,
  JSON.stringify(outils),
);
dire(
  "LA RANGÉE D'OUTILS EST UN BLOC, PAS TROIS CONTRÔLES DANS LE VIDE",
  outils !== null && outils.bloc.fond !== outils.bloc.fondPage &&
    outils.bloc.filet === "1px" && outils.bloc.rayon === "10px",
  JSON.stringify(outils?.bloc),
);
dire(
  "LA FLÈCHE DES LISTES EST LA NÔTRE, POSÉE À 12 px DU BORD",
  outils !== null && outils.flecheRespire,
  "",
);
dire(
  "LE CHAMP PORTE UNE ÉTIQUETTE VISIBLE, AU-DESSUS DE LUI",
  outils?.etiquetteDuChamp != null &&
    outils.etiquetteDuChamp.mot === "Rechercher" &&
    outils.etiquetteDuChamp.vue && outils.etiquetteDuChamp.dessus,
  JSON.stringify(outils?.etiquetteDuChamp),
);
dire(
  "LE TRI COLLE À LA RECHERCHE ET S'ALIGNE SUR ELLE",
  outils !== null && outils.triPresDuChamp && outils.memeBas,
  JSON.stringify({
    ecart: outils?.triPresDuChamp,
    memeBas: outils?.memeBas,
  }),
);
dire(
  "LES QUATRE CONTRÔLES FONT LA MÊME HAUTEUR, ET LA RANGÉE REMPLIT LA CARTE",
  outils !== null && outils.hauteurs.length === 1 &&
    //  44, LA CIBLE TACTILE DU SOCLE — et pas 40, la hauteur que
    //  j'avais choisie. Le bouton de soumission porte
    //  `min-height: var(--wm-cible-tactile)`, et aligner les quatre
    //  en rognant une cible tactile serait régler un défaut visible
    //  en en créant un qui ne se voit pas.
    outils.hauteurs[0] === 44 && Math.abs(outils.resteADroite) <= 1,
  JSON.stringify({
    hauteurs: outils?.hauteurs,
    resteADroite: outils?.resteADroite,
  }),
);
dire(
  "LES TROIS MODES POINTENT SUR LES TROIS ADRESSES DE LA NOTE DE CODE",
  outils !== null &&
    outils.adresses.join(" ") ===
      "/memberlist /memberlist?mode=overall_posters /memberlist?mode=today_posters",
  JSON.stringify(outils?.adresses),
);

dire(
  "LES DEUX LISTES DE TRI GARDENT UNE ÉTIQUETTE LISIBLE PAR UN LECTEUR",
  outils !== null && outils.etiquettes.length === 2 &&
    outils.etiquettes.every((e) => e.mot.length > 0 && e.affichage !== "none" && e.large <= 1),
  JSON.stringify(outils?.etiquettes),
);

// ── le bandeau de section ───────────────────────────────────────────

const bande = await p.evaluate(() => {
  const b = document.querySelector(".wm-membres__section .wm-forum__bande");
  const liste = document.querySelector(".wm-membres");
  if (b === null || liste === null) return null;
  const st = getComputedStyle(b);
  return {
    titre: b.querySelector(".wm-forum__bande-titre")?.textContent.trim() ?? null,
    hauteur: Math.round(b.getBoundingClientRect().height),
    //  LA BANDE ET LA LISTE NE FONT QU'UN BLOC : la bande arrondit le
    //  haut, la liste garde le bas, et il n'y a pas d'écart entre les
    //  deux.
    hautArrondi: st.borderTopLeftRadius,
    basDroit: st.borderBottomLeftRadius,
    ecart: Math.round(
      liste.getBoundingClientRect().top - b.getBoundingClientRect().bottom,
    ),
  };
});

dire(
  "LA SECTION PORTE SON BANDEAU, COLLÉ À LA LISTE",
  bande !== null && bande.titre === "LES MEMBRES" && bande.hauteur >= 74 &&
    bande.hautArrondi === "10px" && bande.basDroit === "0px" &&
    bande.ecart === 0,
  JSON.stringify(bande),
);

// ── une colonne coupée au panneau ───────────────────────────────────
//
//  C'est le cas que la maquette ne montre pas et que le forum peut
//  servir n'importe quand : `switch_td_group` et `switch_td_pm` ne
//  sortent que si le panneau les a activés. Des largeurs en dur
//  donneraient une ligne qui ne remplit plus sa carte, et un en-tête
//  qui ne tombe plus en face.

const sansGroupe = await nav.newPage({ viewport: { width: 1440, height: 1200 } });
await sansGroupe.setContent(
  page(pageDesMembres({ groupe: false, mp: false, point: true })),
  { waitUntil: "load" },
);
const coupe = await sansGroupe.evaluate(() => {
  const entete = document.querySelector(".wm-membres__entete");
  const lignes = [...document.querySelectorAll(".wm-membres__ligne")];
  const cols = (r) => [...r.querySelectorAll(":scope > .wm-membres__col")];
  const x = (e) => Math.round(e.getBoundingClientRect().x);
  const titres = cols(entete);
  let pire = 0;
  for (const ligne of lignes) {
    const vals = cols(ligne);
    if (vals.length !== titres.length) return { desaccord: true };
    for (let n = 0; n < titres.length; n++) {
      pire = Math.max(pire, Math.abs(x(titres[n]) - x(vals[n])));
    }
  }
  const der = titres[titres.length - 1].getBoundingClientRect();
  return {
    combien: titres.length,
    mots: titres.map((t) => t.textContent.trim()),
    pire,
    //  ET LA LIGNE REMPLIT TOUJOURS SA CARTE : la dernière colonne
    //  arrive au bord, à son rembourrage près.
    remplit: Math.round(entete.getBoundingClientRect().right - der.right) <= 21,
  };
});
await sansGroupe.close();

dire(
  "UNE COLONNE COUPÉE AU PANNEAU REFERME LA LIGNE SANS LA CASSER",
  coupe.desaccord !== true && coupe.combien === 5 && coupe.pire <= 1 &&
    coupe.remplit,
  JSON.stringify(coupe),
);

// ── SUR UN ÉCRAN ÉTROIT ────────────────────────────────────────────
//
//  La borne de largeur des listes ne servait à rien à 1 280 : la
//  seconde ligne leur laisse toute la place. Elle sert à 980 — un
//  portable, ou une fenêtre qu'on n'a pas mise en plein écran — et
//  c'est là qu'il faut la mesurer, sinon c'est une règle qu'on croit
//  utile sans jamais l'avoir vue agir.
//
//  Au-dessus de 740 : on reste dans la mise en page large, celle qui
//  a les deux lignes. Le repli du téléphone est une autre histoire.

const etroit = await nav.newPage({ viewport: { width: 980, height: 1000 } });
await etroit.setContent(page(pageDesMembres()), { waitUntil: "load" });
const serre = await etroit.evaluate(() => {
  const barre = document.querySelector(".wm-membres__outils");
  const bord = Math.round(barre.getBoundingClientRect().right);
  return {
    deborde: Math.max(
      0,
      ...[...barre.querySelectorAll("*")].map((e) =>
        Math.round(e.getBoundingClientRect().right) - bord
      ),
    ),
    listes: [...barre.querySelectorAll("select")].map((e) =>
      Math.round(e.getBoundingClientRect().width)
    ),
  };
});
await etroit.close();

dire(
  "À 980 DE LARGE, LA RANGÉE REMPLIT ENCORE SA CARTE SANS DÉBORDER",
  //  ── CE CONTRÔLE A CHANGÉ D'INTENTION LE 30 OCTOBRE ─────────────
  //
  //  Il demandait des listes BORNÉES à 170. La borne a sauté : les
  //  quatre contrôles se partagent maintenant la largeur de la carte,
  //  et une borne contredirait une part — les listes s'arrêteraient à
  //  170 au lieu de remplir. Ce qui compte à 980 n'est plus la borne
  //  mais son résultat : rien ne déborde, et les deux listes font la
  //  même largeur.
  serre.deborde <= 1 && serre.listes[0] === serre.listes[1] &&
    serre.listes.every((l) => l > 0),
  JSON.stringify(serre),
);

// ── LE DÉCOR HOSTILE ───────────────────────────────────────────────
//
//  « Ça passe souvent sur deux lignes », 30 octobre. Pas dans mon
//  décor — et c'est bien le problème : un décor poli ne trouve rien.
//
//  Celui-ci sert ce que le forum sert vraiment et que je n'avais pas
//  reproduit : un membre dans TROIS groupes — `{memberrow.GROUPS}`
//  rend un lien par groupe, séparés par des virgules — un pseudo très
//  long, un avatar aux dimensions de Forumactif (200 × 320, pas 34),
//  et une date complète. Tout ce qui peut faire grandir une cellule,
//  sur la même ligne.
//
//  LA PAGE EST MONTÉE À 1 200, la largeur du forum depuis le 30
//  octobre, et pas à la largeur de la fenêtre : c'est là que ça se
//  joue.

const dur = await nav.newPage({ viewport: { width: 1280, height: 1200 } });
await dur.setContent(
  page(pageDesMembres({ groupe: true, point: true, mp: true }))
    .replace(
      /<a href="\/g\d+" style="color:#46849C">[^<]*<\/a>/,
      '<a href="/g1" style="color:#46849C">Champion d\'arène</a>, ' +
        '<a href="/g2" style="color:#46849C">Conseil des Quatre</a>, ' +
        '<a href="/g3" style="color:#46849C">Modération</a>',
    )
    .replace(
      /<span class="usr_grp_clr" style="color:#B56A45">Calliste Vanne<\/span>/,
      '<span class="usr_grp_clr" style="color:#B56A45">' +
        "Calliste Vanne de la Roche-aux-Fées</span>",
    )
    //  L'AVATAR TEL QUE FORUMACTIF LE SERT : avec ses dimensions à
    //  lui, qui sont celles du profil et pas celles d'une liste.
    .replace(/width="34" height="34"/g, 'width="200" height="320"'),
  { waitUntil: "load" },
);

const resiste = await dur.evaluate(() => {
  const lignes = [...document.querySelectorAll(".wm-membres__ligne")];
  const entete = document.querySelector(".wm-membres__entete");
  const h = (e) => Math.round(e.getBoundingClientRect().height);
  const rond = lignes[0].querySelector(".wm-membres__avatar img");
  return {
    entete: h(entete),
    //  TOUTES les lignes, pas la première : c'est celle qui porte les
    //  trois groupes qui casserait.
    hauteurs: [...new Set(lignes.map(h))],
    avatar: [
      Math.round(rond.getBoundingClientRect().width),
      Math.round(rond.getBoundingClientRect().height),
    ],
    //  ET LES COLONNES TOMBENT TOUJOURS EN FACE.
    pire: (() => {
      const cols = (r) => [...r.querySelectorAll(":scope > .wm-membres__col")];
      const x = (e) => Math.round(e.getBoundingClientRect().x);
      const t = cols(entete);
      let pire = 0;
      for (const l of lignes) {
        const v = cols(l);
        for (let n = 0; n < t.length; n++) {
          pire = Math.max(pire, Math.abs(x(t[n]) - x(v[n])));
        }
      }
      return pire;
    })(),
  };
});
await dur.close();

dire(
  "TROIS GROUPES, UN PSEUDO LONG ET UN AVATAR DE PROFIL NE CASSENT RIEN",
  //  Une seule hauteur pour sept lignes : aucune n'a grandi.
  resiste.hauteurs.length === 1 && resiste.hauteurs[0] === 61 &&
    resiste.entete === 37 && resiste.pire <= 1 &&
    //  L'avatar garde son rond : Forumactif sert ses dimensions à lui.
    resiste.avatar[0] === 34 && resiste.avatar[1] === 34,
  JSON.stringify(resiste),
);

//  ── CE QUI EST VRAIMENT TESTABLE, ET CE QUI NE L'EST PAS ───────────
//
//  « Les valeurs ont toutes la même taille » a été écrit d'abord comme
//  un contrôle. Ça n'en était pas un : la règle qui les unifie porte
//  deux classes, celles des colonnes n'en portent qu'une, donc elle
//  gagne quoi qu'on remette. Retirer la règle testée ne faisait pas
//  tomber le contrôle — il passait par construction.
//
//  On garde la mesure, mais contre une VALEUR : 11,5, le jeton
//  `taille-petit`. Si quelqu'un unifie un jour sur une autre taille,
//  ou gagne en spécificité, le contrôle le dira.

const tailles = await p.evaluate(() => {
  const vals = [...document.querySelectorAll(
    ".wm-membres__ligne > .wm-membres__col--chiffre," +
      ".wm-membres__ligne > .wm-membres__col--date",
  )];
  return {
    combien: vals.length,
    distinctes: [...new Set(vals.map((e) => getComputedStyle(e).fontSize))],
  };
});

dire(
  "LES VALEURS ONT TOUTES LA MÊME TAILLE, CELLE DU JETON `taille-petit`",
  tailles.combien >= 10 && tailles.distinctes.length === 1 &&
    tailles.distinctes[0] === "11.5px",
  JSON.stringify(tailles),
);

//  ── RIEN NE DÉBORDE DE SA LIGNE ────────────────────────────────────
//
//  C'est LUI, le contrôle que « sans la coupe des cellules » devait
//  faire tomber. La hauteur ne bougeait pas — la colonne des rangs
//  est en flex, donc trois groupes débordent sur le côté au lieu de
//  passer à la ligne — mais ils SORTAIENT de la carte. Une hauteur
//  juste et du texte qui dépasse, c'est pire qu'une ligne haute :
//  on ne le voit pas en mesurant.

const deborde = await p.evaluate(() => {
  const lignes = [
    document.querySelector(".wm-membres__entete"),
    ...document.querySelectorAll(".wm-membres__ligne"),
  ];
  let pires = [];
  for (const l of lignes) {
    const bord = Math.round(l.getBoundingClientRect().right);
    for (const c of l.querySelectorAll(":scope > .wm-membres__col")) {
      //  Deux débordements possibles : la cellule sort de la ligne, ou
      //  son contenu sort de la cellule.
      const hors = Math.round(c.getBoundingClientRect().right) - bord;
      const dedans = c.scrollWidth - c.clientWidth;
      pires.push(Math.max(hors, dedans));
    }
  }
  return Math.max(...pires);
});

//  ── LE FACECLAIM SOUS LE PSEUDO ────────────────────────────────────
//
//  « On peut afficher aussi son faceclaim en dessous du pseudo ? »,
//  30 octobre. Oui, par `{memberrow.INTERESTS}` — le seul champ de
//  profil libre que Forumactif expose ici. Le décor en sert un sur
//  trois à vide : c'est le cas qui ferait onduler la liste.

const faceclaims = await p.evaluate(() => {
  const lignes = [...document.querySelectorAll(".wm-membres__ligne")];
  const h = (e) => Math.round(e.getBoundingClientRect().height);
  return {
    remplis: lignes.filter((l) =>
      (l.querySelector(".wm-membres__fc")?.textContent.trim() ?? "") !== ""
    ).length,
    vides: lignes.filter((l) =>
      (l.querySelector(".wm-membres__fc")?.textContent.trim() ?? "") === ""
    ).length,
    //  UNE SEULE HAUTEUR : avec ou sans faceclaim, la ligne fait 61.
    hauteurs: [...new Set(lignes.map(h))],
    //  ET IL SE COUPE au lieu de pousser la colonne.
    coupe: lignes.every((l) => {
      const e = l.querySelector(".wm-membres__sous");
      return e === null || getComputedStyle(e).textOverflow === "ellipsis";
    }),
  };
});

dire(
  "LE FACECLAIM S'AFFICHE SOUS LE PSEUDO, ET SON ABSENCE NE CREUSE RIEN",
  faceclaims.remplis >= 4 && faceclaims.vides >= 2 &&
    faceclaims.hauteurs.length === 1 && faceclaims.hauteurs[0] === 61 &&
    faceclaims.coupe,
  JSON.stringify(faceclaims),
);

dire(
  "AUCUNE CELLULE NE DÉBORDE DE SA LIGNE",
  deborde <= 1,
  `débordement maximal : ${deborde} px`,
);

// ── LA PAGE D'UN GROUPE ────────────────────────────────────────────
//
//  `groupcp_info_body`, réécrit le 30 octobre. Il mérite son harnais
//  ici plutôt qu'un fichier à lui : c'est la page vers laquelle pointe
//  la colonne RANG de la liste des membres, et les deux partagent le
//  vocabulaire des cartes.

function pageDuGroupe({ moderation = false, membres = 5 } = {}) {
  let t = readFileSync(R + "templates/groupcp_info_body.nouveau.html", "utf8");
  for (
    const [nom, servi] of [
      ["switch_user_logged_in", true],
      ["switch_count_users_group", true],
      ["switch_anonymous_auth", true],
      ["switch_subscribe_group_input", true],
      ["switch_unsubscribe_group_input", false],
      ["switch_mod_option", moderation],
      ["switch_grp_admin", moderation],
      ["switch_no_members", false],
      ["switch_hidden_group", false],
    ]
  ) t = servi ? gardeBloc(t, nom) : sansBloc(t, nom);

  t = repeteBloc(t, "member_row", membres);
  const GENS = [
    "Calliste Vanne",
    "Nael",
    "Ines Kervadec",
    "Iseult",
    "Elijah Smithson de la Roche-aux-Fées",
  ];
  let i = 0;
  t = t.replace(/\{member_row\.(\w+)\}/g, (_, nom) => {
    if (nom === "ROW_CLASS") return i % 2 === 0 ? "row1" : "row2";
    if (nom === "USERNAME") return GENS[i % GENS.length];
    if (nom === "U_VIEWPROFILE") return `/u${i + 3}`;
    if (nom === "POSTS") return ["148", "1 204", "61", "2 118", "806"][i % 5];
    //  `FROM` est « Humeur » en français — un champ libre, donc
    //  potentiellement long. C'est lui qui ferait grandir une carte.
    if (nom === "FROM") {
      return i % 3 === 0 ? "Quelque part entre Pyrite et la Tour Titanite" : "Rhode";
    }
    if (nom === "PM_IMG") return `<img src="${PIXEL}" alt="MP" />`;
    if (nom === "EMAIL_IMG") return `<img src="${PIXEL}" alt="E-mail" />`;
    if (nom === "WWW_IMG") {
      const v = `<img src="${PIXEL}" alt="Site" />`;
      i++;
      return v;
    }
    if (nom === "USER_ID") return String(i + 3);
    return "";
  });

  t = t.replace(/<script[\s\S]*?<\/script>/g, "");
  const g = {
    GROUP_NAME: "Deoxys",
    GROUP_DESC: "Les scientifiques, archéologues, paléontologues et " +
      "professeurs — étudiants compris dès la première année.",
    GROUP_DETAILS: "Groupe ouvert",
    L_GROUP_NAME: "Nom du groupe",
    L_GROUP_DESC: "Description",
    L_GROUP_MEMBERSHIP: "Adhésion",
    L_GROUP_TYPE: "Type de groupe",
    L_GROUP_OPEN: "Ouvert",
    L_GROUP_CLOSED: "Fermé",
    L_GROUP_HIDDEN: "Caché",
    L_GROUP_MODERATOR: "Modérateur du groupe",
    L_GROUP_MEMBERS: "Membres du groupe",
    L_POSTS: "Messages",
    L_FROM: "Humeur",
    L_SELECT: "Choisir",
    L_UPDATE: "Mettre à jour",
    L_JOIN_GROUP: "Rejoindre",
    L_ADD_MEMBER: "Ajouter",
    L_FIND_USERNAME: "Chercher",
    L_REMOVE_SELECTED: "Retirer les sélectionnés",
    L_ADMIN_GRP_EXPLAIN: "Vous modérez ce groupe.",
    MOD_USERNAME: "Maître du Jeu",
    U_MOD_VIEWPROFILE: "/u3",
    MOD_POSTS: "2 118",
    MOD_FROM: "Rhode",
    MOD_PM_IMG: `<img src="${PIXEL}" alt="MP" />`,
    MOD_EMAIL_IMG: `<img src="${PIXEL}" alt="E-mail" />`,
    MOD_WWW_IMG: `<img src="${PIXEL}" alt="Site" />`,
    "switch_count_users_group.L_GROUP_COUNT": "Membres",
    "switch_count_users_group.GROUP_COUNT": "12",
    PAGINATION: "<span>Page <strong>1</strong> sur 1</span>",
    L_JUMP_TO: "Aller à",
    L_GO: "Ok",
    //  LE SAUT DE FORUM : une liste déroulante qui n'est dans AUCUNE
    //  de nos rangées d'outils. C'est elle qui prouve que la flèche
    //  est traitée au socle et pas page par page.
    S_JUMPBOX_SELECT: '<select name="f"><option>Zones Palier 1</option>' +
      "<option>Montagnes Embrumées</option></select>",
  };
  return t.replace(/\{([\w.]+)\}/g, (_, n) => g[n] ?? "");
}

const grp = await nav.newPage({ viewport: { width: 1280, height: 1200 } });
await grp.setContent(page(pageDuGroupe({ moderation: true })), {
  waitUntil: "load",
});

const groupe = await grp.evaluate(() => {
  const fiche = document.querySelector(".wm-groupe");
  const gens = document.querySelector(".wm-groupe__gens");
  const cartes = [...document.querySelectorAll(".wm-groupe__carte")];
  if (fiche === null || gens === null) return null;
  const st = getComputedStyle(fiche);
  const h = (e) => Math.round(e.getBoundingClientRect().height);
  return {
    //  PLUS AUCUN TABLEAU, c'est la règle de la planche 49.
    tableaux: document.querySelectorAll("table").length,
    //  ET PLUS DE DOUBLE RENDU : le gabarit d'origine écrivait chaque
    //  membre deux fois, une fois pour l'écran et une fois pour le
    //  téléphone.
    doubleRendu: document.querySelectorAll(".mobile-visible, .mobile-hidden")
      .length,
    //  LA FICHE EST UN BLOC BLANC.
    fond: st.backgroundColor,
    fondPage: getComputedStyle(document.body).backgroundColor,
    filet: st.borderTopWidth,
    rayon: st.borderTopLeftRadius,
    //  LES MEMBRES SONT UNE GRILLE DE CARTES, sur plusieurs colonnes.
    cartes: cartes.length,
    colonnes: new Set(
      cartes.map((c) => Math.round(c.getBoundingClientRect().x)),
    ).size,
    //  ── MÊME HAUTEUR DANS UNE MÊME GRILLE ────────────────────
    //
    //  Première version : toutes les cartes de la page. Elle tombait,
    //  et elle avait tort — la carte du modérateur n'a pas de case de
    //  sélection, donc elle est plus courte, et c'est juste.
    //
    //  Ce qui compte est qu'une carte ne grandisse pas TOUTE SEULE à
    //  côté de ses voisines : une humeur longue ne doit pas faire une
    //  rangée en escalier. On mesure donc par grille.
    hauteurs: [...document.querySelectorAll(".wm-groupe__grille")].map((
      g,
    ) => [...new Set([...g.children].map(h))]),
    //  LE MODÉRATEUR SE DISTINGUE.
    modMarque: getComputedStyle(
      document.querySelector(".wm-groupe__carte--mod"),
    ).borderTopColor !==
      getComputedStyle(cartes[cartes.length - 1]).borderTopColor,
    //  RIEN NE DÉBORDE.
    deborde: Math.max(
      0,
      ...cartes.map((c) => c.scrollWidth - c.clientWidth),
    ),
    //  ET CE QUI SERT À MODÉRER EST TOUJOURS LÀ.
    cases: document.querySelectorAll('input[name="members[]"]').length,
    retirer: document.querySelector(".wm-groupe__retirer") !== null,
    //  ── LA FLÈCHE EST TRAITÉE AU SOCLE ────────────────────────
    //
    //  « Sur CHACUN des champs de sélection il manque un padding à
    //  droite de la flèche », 30 octobre. Le défaut n'était pas dans
    //  la liste des membres mais dans la règle des formulaires du
    //  socle, qui habille tous les `select` et laissait le navigateur
    //  coller sa flèche au bord.
    //
    //  Cette page porte le saut de forum — une liste qui n'est dans
    //  AUCUNE de nos rangées d'outils. Si elle a la flèche, c'est que
    //  le socle la donne à toutes.
    flecheAuSocle: [...document.querySelectorAll("select")].every((e) => {
      const st = getComputedStyle(e);
      return (st.appearance === "none" || st.webkitAppearance === "none") &&
        st.backgroundImage.startsWith("url(") &&
        st.backgroundPosition.includes("12px") &&
        parseFloat(st.paddingRight) >= 30;
    }),
    listes: document.querySelectorAll("select").length,
  };
});
await grp.close();

dire(
  "LA PAGE D'UN GROUPE N'A PLUS DE TABLEAU NI DE DOUBLE RENDU",
  groupe !== null && groupe.tableaux === 0 && groupe.doubleRendu === 0,
  JSON.stringify({
    tableaux: groupe?.tableaux,
    doubleRendu: groupe?.doubleRendu,
  }),
);
dire(
  "LA FICHE DU GROUPE EST UN BLOC BLANC",
  groupe !== null && groupe.fond !== groupe.fondPage &&
    groupe.filet === "1px" && groupe.rayon === "10px",
  JSON.stringify({
    fond: groupe?.fond,
    fondPage: groupe?.fondPage,
    filet: groupe?.filet,
    rayon: groupe?.rayon,
  }),
);
dire(
  "LES MEMBRES SONT UNE GRILLE DE CARTES DE MÊME HAUTEUR",
  groupe !== null && groupe.cartes === 6 && groupe.colonnes >= 3 &&
    groupe.hauteurs.every((g) => g.length === 1) && groupe.deborde <= 1,
  JSON.stringify(groupe),
);
dire(
  "TOUTE LISTE DU FORUM A NOTRE FLÈCHE, PAS SEULEMENT CELLES DU TRI",
  groupe !== null && groupe.listes >= 1 && groupe.flecheAuSocle,
  `${groupe?.listes} liste(s) sur cette page`,
);
dire(
  "LE MODÉRATEUR SE DISTINGUE, ET LA MODÉRATION GARDE SES OUTILS",
  groupe !== null && groupe.modMarque && groupe.cases === 5 &&
    groupe.retirer,
  JSON.stringify({
    marque: groupe?.modMarque,
    cases: groupe?.cases,
  }),
);

// ── LA LISTE DES GROUPES ───────────────────────────────────────────
//
//  `groupcp_user_body`, `/groups`. Le décor sert les deux formes
//  possibles de « mes groupes » : Forumactif rend
//  `{GROUP_MEMBER_SELECT_NEW}` tout fait, et son suffixe `_NEW`
//  annonce qu'il a changé de forme depuis l'ancien — ce peut être une
//  liste déroulante, ce peut être une liste de liens. Le forum n'a pas
//  pu être relevé, le proxy le bloque. Une règle qui ne tiendrait que
//  pour une des deux ne tiendrait pour aucune.

function pageDesGroupes({ liens = true } = {}) {
  let t = readFileSync(R + "templates/groupcp_user_body.nouveau.html", "utf8");
  for (
    const nom of [
      "switch_groups_joined",
      "switch_groups_member",
      "switch_groups_pending",
      "switch_groups_remaining",
      "switch_display_groups_all",
    ]
  ) t = gardeBloc(t, nom);

  const GROUPES = [
    ["Ho-Oh", "#B56A45", "Ouvert", "14 membres"],
    ["Reshiram", "#A37341", "Fermé", "6 membres"],
    ["Deoxys", "#46849C", "Ouvert", "12 membres"],
    ["Xerneas", "#4C8A52", "Ouvert", "9 membres"],
    ["Zamazenta", "#B06692", "Caché", "4 membres"],
    ["Mew", "#6F79B8", "Ouvert", "21 membres"],
  ];
  t = repeteBloc(t, "group_details", GROUPES.length);
  let i = 0;
  t = t.replace(
    /\{switch_display_groups_all\.group_details\.(\w+)\}/g,
    (_, nom) => {
      const [n, c, st] = GROUPES[i % GROUPES.length];
      if (nom === "U_GROUP") return `/g${i + 1}`;
      if (nom === "GROUP_STYLE") return `style="color:${c}"`;
      if (nom === "GROUP_NAME") return n;
      if (nom === "GROUP_ICON") return "";
      if (nom === "GROUP_STATUS") return st;
      if (nom === "NB_GROUP_MEMBERS") {
        const v = GROUPES[i % GROUPES.length][3];
        i++;
        return v;
      }
      return "";
    },
  );

  //  LES DEUX FORMES DE « MES GROUPES ». Des liens d'un côté, une
  //  liste déroulante de l'autre — et on monte la page deux fois.
  const miens = liens
    ? '<ul class="noList"><li><a class="usr_grp_clr" href="/g1" ' +
      'style="color:#B56A45">Ho-Oh</a></li>' +
      '<li><a class="usr_grp_clr" href="/g3" style="color:#46849C">' +
      "Deoxys</a></li></ul>"
    : '<select name="g"><option>Ho-Oh</option><option>Deoxys</option></select>';
  const attente = liens
    ? '<ul class="noList"><li><a href="/g2">Reshiram</a></li></ul>'
    : '<select name="p"><option>Reshiram</option></select>';

  t = t.replace(/<script[\s\S]*?<\/script>/g, "");
  const g = {
    L_USERGROUPS: "Groupes d'utilisateurs",
    L_YOU_BELONG_GROUPS: "Vous appartenez à ces groupes",
    L_PENDING_GROUPS: "Demandes en attente",
    L_SELECT_A_GROUP: "Rejoindre un groupe",
    L_VIEW_INFORMATION: "Voir",
    GROUP_MEMBER_SELECT_NEW: miens,
    GROUP_PENDING_SELECT_NEW: attente,
    GROUP_LIST_SELECT: '<select name="g"><option>Xerneas</option><option>Mew</option></select>',
    U_USERGROUP_ACTION: "/groups",
    S_HIDDEN_FIELDS: "",
    "switch_display_groups_all.L_ALL_GROUPS": "TOUS LES GROUPES",
    L_JUMP_TO: "Aller à",
    L_GO: "Ok",
    S_JUMPBOX_SELECT: '<select name="f"><option>Zones Palier 1</option></select>',
  };
  return t.replace(/\{([\w.]+)\}/g, (_, n) => g[n] ?? "");
}

for (const liens of [true, false]) {
  const lst = await nav.newPage({ viewport: { width: 1280, height: 1200 } });
  await lst.setContent(page(pageDesGroupes({ liens })), { waitUntil: "load" });
  const forme = liens ? "en liens" : "en liste déroulante";

  const liste = await lst.evaluate(() => {
    const outils = document.querySelector(".wm-groupes__outils");
    const cartes = [...document.querySelectorAll(".wm-groupes__carte")];
    const mien = document.querySelector(".wm-groupes__champ--mien");
    if (outils === null || mien === null) return null;
    const r = (e) => e.getBoundingClientRect();
    const h = (e) => Math.round(r(e).height);
    const rejoindre = [...outils.querySelectorAll(".wm-groupes__champ")]
      .find((e) => e.classList.contains("wm-groupes__champ--mien") === false);
    return {
      //  LA GRILLE DE CARTES.
      grille: (() => {
        const g = document.querySelector(".wm-groupes__grille");
        if (g === null) return "pas de .wm-groupes__grille";
        const c = getComputedStyle(g);
        return {
          largeur: Math.round(g.getBoundingClientRect().width),
          display: c.display,
          colonnes: c.gridTemplateColumns,
          parent: g.parentElement.className,
          largeurParent: Math.round(g.parentElement.getBoundingClientRect().width),
          displayParent: getComputedStyle(g.parentElement).display,
          largeurDeclaree: c.width,
          flottant: c.float,
          position: c.position,
          boite: c.boxSizing,
          marge: c.margin,
          maxLargeur: c.maxWidth,
        };
      })(),
      cartes: cartes.length,
      colonnes: new Set(cartes.map((c) => Math.round(r(c).x))).size,
      hauteurs: [...new Set(cartes.map(h))],
      //  LE NOM GARDE LA COULEUR DE SON GROUPE.
      couleurs: [
        ...new Set(
          cartes.map((c) => getComputedStyle(c.querySelector(".wm-groupes__nom")).color),
        ),
      ].length,
      //  LE LIEN COUVRE LA CARTE : sa zone cliquable fait la carte.
      zoneCliquable: (() => {
        const c = cartes[0];
        const a = c.querySelector(".wm-groupes__nom");
        const z = getComputedStyle(a, "::after");
        return z.position === "absolute" && z.content !== "none";
      })(),
      //  MES GROUPES PRENNENT LA LIGNE ENTIÈRE, au-dessus de
      //  « rejoindre », qui est une action et pas un renseignement.
      //  `clientWidth` ET PAS `getBoundingClientRect().width` : le
      //  second compte les bordures, et la carte en a une de chaque
      //  côté. Mesuré 1 158 pour 1 160 attendus — deux pixels, les
      //  deux filets, et le contrôle criait au loup.
      mienPleineLigne: Math.round(r(mien).width) >=
        outils.clientWidth -
          parseFloat(getComputedStyle(outils).paddingLeft) -
          parseFloat(getComputedStyle(outils).paddingRight) - 1,
      mienDessus: rejoindre === undefined ||
        Math.round(r(mien).bottom) <= Math.round(r(rejoindre).top) + 1,
      //  ── LE SAUT VERS UN FORUM RESPIRE ──────────────────────
      //
      //  « La liste des groupes est trop collée à sauter vers »,
      //  30 octobre. Deux formes pour ce bloc et une seule était
      //  habillée : `viewtopic_body` sert un `<fieldset
      //  class="jumpbox">`, les pages de groupes un `<form
      //  name="jumpbox">` sans aucune classe.
      ecartDuSaut: (() => {
        const saut = document.querySelector('form[name="jumpbox"] > p.right');
        const avant = document.querySelector(".wm-groupes__section") ??
          document.querySelector(".wm-groupe__section");
        if (saut === null || avant === null) return null;
        return Math.round(r(saut).top - r(avant).bottom);
      })(),
      //  ET RIEN NE DÉBORDE, quelle que soit la forme servie.
      deborde: Math.max(
        0,
        ...[...outils.querySelectorAll("*")].map((e) =>
          Math.round(r(e).right) - Math.round(r(outils).right)
        ),
      ),
    };
  });
  await lst.close();

  dire(
    `LES GROUPES SONT UNE GRILLE DE CARTES (${forme})`,
    liste !== null && liste.cartes === 6 && liste.colonnes >= 3 &&
      liste.hauteurs.length === 1 && liste.couleurs === 6 &&
      liste.zoneCliquable,
    JSON.stringify(liste),
  );
  dire(
    `et « mes groupes » prend sa ligne, sans déborder (${forme})`,
    liste !== null && liste.mienPleineLigne && liste.mienDessus &&
      liste.deborde <= 1 &&
      //  Le saut vers un forum ne colle plus à la carte au-dessus.
      liste.ecartDuSaut >= 24,
    JSON.stringify({
      pleine: liste?.mienPleineLigne,
      dessus: liste?.mienDessus,
      deborde: liste?.deborde,
      ecartDuSaut: liste?.ecartDuSaut,
    }),
  );
}

//  ── L'ORGANIGRAMME DE L'ANNEXE 13 ─────────────────────────────────
//
//  « Ça dépasse et les blocs sont énormes », 16 novembre, sur la page
//  réelle. Deux défauts à la fois, et aucun ne se voyait dans le CSS :
//
//    · `height: 100%` sur la carte du Boss. Son parent est le `li` qui
//      porte TOUT L'ARBRE : cent pour cent de ce parent-là valaient
//      507 px, et la carte recouvrait le texte en dessous.
//    · une `@media (max-width: 460px)` qui ne se déclenchait jamais.
//      L'écran fait 1200 px, mais LA COLONNE DE L'ANNEXE N'EN FAIT QUE
//      493 — une requête d'écran ne sait rien de la largeur dont le
//      bloc dispose.
//
//  Le harnais reproduit donc la colonne étroite de l'annexe, parce
//  qu'une mesure dans 1400 px n'aurait rien vu.
const LARGEUR_COLONNE = 493;
const ORGANIGRAMME = `<div class="wm-annexe"><div class="wm-annexe__corps">
  <div style="width:${LARGEUR_COLONNE}px"><div class="wm-paras">
  <p>Un paragraphe avant, pour voir si la carte le recouvre.</p>
  <ul class="wm-orga">
    <li>
      <div class="wm-orga__rang">
        <div class="wm-orga__tete">
          <h3 class="wm-orga__nom wm-orga__nom--chef">Boss du Groupe Ombre</h3>
          <span class="wm-orga__compte">1 poste</span>
        </div>
        <ul class="wm-orga__postes">
          <li class="wm-orga__poste"><span class="wm-orga__qui">Identité inconnue</span></li>
        </ul>
      </div>
      ${
  [["Admins", "Lieutenants"], ["Scientifiques", "Sbires"]].map(([g, d]) =>
    `<ul class="wm-orga__paire">${
      [g, d].map((n) =>
        `<li><div class="wm-orga__rang">
          <div class="wm-orga__tete"><h3 class="wm-orga__nom">${n}</h3>
          <span class="wm-orga__compte">2 libres / 2</span></div>
          <ul class="wm-orga__postes">
            <li class="wm-orga__poste wm-orga__poste--libre">
              <span class="wm-orga__role">Premier</span>
              <span class="wm-orga__qui">Poste libre</span>
              <span class="wm-orga__obscur">pokémon obscur</span>
              <span class="wm-orga__libre">Libre</span>
            </li>
          </ul></div></li>`
      ).join("")
    }</ul>`
  ).join("")
}
    </li>
  </ul>
  <p>Un paragraphe après.</p>
  </div></div>
</div></div>`;

const orga = await nav.newPage();
await orga.setViewportSize({ width: 1200, height: 900 });
await orga.setContent(page(ORGANIGRAMME), { waitUntil: "load" });
const vuOrga = await orga.evaluate(() => {
  const o = document.querySelector(".wm-orga");
  const h = (e) => Math.round(e.getBoundingClientRect().height);
  const rangs = [...o.querySelectorAll(".wm-orga__rang")];
  const paire = o.querySelector(".wm-orga__paire");
  return {
    conteneur: Math.round(o.getBoundingClientRect().width),
    totale: h(o),
    chef: h(rangs[0]),
    //  LES DEUX D'UNE RANGÉE ONT LA MÊME HAUTEUR, sans pourcentage.
    rangee: [h(rangs[1]), h(rangs[2])],
    colonnes: getComputedStyle(paire).gridTemplateColumns.split(" ").length,
    //  RIEN NE SORT DE LA COLONNE.
    deborde: [...o.querySelectorAll("*")].some((e) =>
      e.getBoundingClientRect().right > o.getBoundingClientRect().right + 1
    ),
  };
});
dire(
  "L'ORGANIGRAMME : LA CARTE DU CHEF NE PREND PAS TOUT L'ARBRE",
  //  Mesuré sur la page réelle avant correction : 507 px de chef pour
  //  507 px d'arbre. La carte doit en occuper une petite part.
  vuOrga.chef > 0 && vuOrga.chef < vuOrga.totale * 0.5 && !vuOrga.deborde,
  JSON.stringify(vuOrga),
);
dire(
  "et les deux cartes d'une rangée font la même hauteur",
  vuOrga.rangee[0] === vuOrga.rangee[1] && vuOrga.rangee[0] > 0,
  JSON.stringify(vuOrga.rangee),
);

//  ── LES ÉTAGES RESPIRENT, ET LE TRAIT LES RELIE VRAIMENT ──────────
//
//  « Tous les blocs sont trop collés et ce serait bien d'avoir une
//  ligne entre les blocs pour marquer le lien », 16 novembre.
//
//  LES ÉTAGES SE TOUCHAIENT BORD À BORD, et pas par malchance : rien
//  ne les séparait. `ul.wm-orga` est une grille avec son écart, mais
//  les trois étages sont les enfants du `li` qui porte l'arbre, pas
//  les siens — et un `gap` posé sur un parent ne traverse pas un
//  enfant. Le premier contrôle mesure donc l'écart réel entre le bas
//  d'une carte et le haut de la suivante.
//
//  ET UN TRAIT QUI EXISTE N'EST PAS UN TRAIT QUI RELIE. Celui-ci est
//  fait de quatre morceaux — la tige, deux moitiés de fourche, deux
//  descentes — et il suffit qu'un seul soit posé sur la mauvaise
//  référence pour qu'il pointe à côté. C'est arrivé en l'écrivant :
//  une fourche posée de 25 % à 75 % dépassait les descentes de quatre
//  pixels, parce que le centre d'une colonne n'est pas à 25 % dès
//  qu'il y a un écart entre les deux. On vérifie donc les RACCORDS,
//  bout à bout, et pas la présence des morceaux.
const trait = await orga.evaluate(() => {
  const paires = [...document.querySelectorAll(".wm-orga__paire")];
  const chef = document.querySelector(".wm-orga__rang");
  const bord = (el, pseudo) => {
    const s = getComputedStyle(el, pseudo);
    const r = el.getBoundingClientRect();
    //  `left`/`right` d'un pseudo-élément sont résolus en pixels par
    //  le navigateur, relativement au bloc conteneur — ici l'élément
    //  lui-même, qui porte `position: relative`.
    const g = s.left === "auto" ? null : r.left + parseFloat(s.left);
    const d = s.right === "auto" ? null : r.right - parseFloat(s.right);
    return {
      g,
      d,
      y: r.top + parseFloat(s.top),
      h: parseFloat(s.height),
      l: parseFloat(s.width),
      affiche: s.display !== "none",
      fond: s.backgroundColor,
    };
  };
  const centre = (el) => {
    const r = el.getBoundingClientRect();
    return r.left + r.width / 2;
  };
  return paires.map((paire, i) => {
    const lis = [...paire.querySelectorAll(":scope > li")];
    const cartes = lis.map((li) => li.querySelector(".wm-orga__rang"));
    const dessus = i === 0 ? chef : paires[i - 1];
    return {
      //  L'écart entre l'étage du dessus et cette rangée.
      ecart: Math.round(
        cartes[0].getBoundingClientRect().top -
          dessus.getBoundingClientRect().bottom,
      ),
      tige: bord(paire, "::before"),
      fourche: lis.map((li) => bord(li, "::after")),
      descente: lis.map((li) => bord(li, "::before")),
      centrePaire: centre(paire),
      centres: cartes.map(centre),
      hautCarte: cartes[0].getBoundingClientRect().top,
    };
  });
});

const pres = (a, b) => a !== null && b !== null && Math.abs(a - b) <= 1;
dire(
  "LES ÉTAGES NE SE TOUCHENT PLUS",
  trait.every((t) => t.ecart >= 24),
  JSON.stringify(trait.map((t) => t.ecart)),
);
dire(
  "LA TIGE TOMBE AU MILIEU DE LA RANGÉE",
  trait.every((t) =>
    t.tige.l === 1 && t.tige.h === 12 && pres(t.tige.g, t.centrePaire - 0.5) &&
    !/rgba\(0, 0, 0, 0\)/.test(t.tige.fond)
  ),
  JSON.stringify(trait.map((t) => ({ x: t.tige.g, milieu: t.centrePaire }))),
);
dire(
  "LES DEUX MOITIÉS DE FOURCHE SE REJOIGNENT SOUS LA TIGE",
  trait.every((t) =>
    //  La gauche part du centre de sa carte et finit au milieu ; la
    //  droite part du milieu et finit au centre de la sienne.
    pres(t.fourche[0].g, t.centres[0]) && pres(t.fourche[0].d, t.centrePaire) &&
    pres(t.fourche[1].g, t.centrePaire) && pres(t.fourche[1].d, t.centres[1]) &&
    t.fourche.every((f) => f.h === 1)
  ),
  JSON.stringify(trait.map((t) => ({
    gauche: [t.fourche[0].g, t.fourche[0].d],
    droite: [t.fourche[1].g, t.fourche[1].d],
    milieu: t.centrePaire,
    cartes: t.centres,
  }))),
);
dire(
  "ET CHAQUE DESCENTE VA DE LA FOURCHE AU HAUT DE SA CARTE",
  trait.every((t) =>
    t.descente.every((d, k) =>
      d.l === 1 && pres(d.g, t.centres[k] - 0.5) &&
      //  Le bas de la descente touche le haut de la carte, et son
      //  haut touche la fourche : le trait est continu.
      pres(d.y + d.h, t.hautCarte) && pres(d.y, t.fourche[k].y)
    ) &&
    //  La tige s'arrête exactement là où la fourche commence.
    pres(t.tige.y + t.tige.h, t.fourche[0].y)
  ),
  JSON.stringify(trait.map((t) => ({
    descentes: t.descente.map((d) => [d.y, d.y + d.h]),
    fourche: t.fourche[0].y,
    carte: t.hautCarte,
    tige: t.tige.y + t.tige.h,
  }))),
);
//  ── ET IL SE VOIT : MESURÉ SUR LES VRAIS PIXELS ───────────────────
//
//  PAS SUR LA COULEUR DU JETON. Derrière l'organigramme il y a le
//  dégradé de `.wm-annexe`, et une mesure qui remonte les ancêtres à
//  la recherche d'un `backgroundColor` l'ignore — c'est exactement
//  l'erreur qui m'avait donné 2,04 sur le fil d'Ariane, là où le vrai
//  chiffre était 1,70. On photographie donc la bande du trait et celle
//  juste au-dessus, et on compare ce qui est réellement peint.
//
//  UN TRAIT EST UN OBJET GRAPHIQUE : le seuil est 3, pas 4,5.
const premier = trait[0];
const photo = {
  x: Math.round(premier.centres[0]),
  y: Math.round(premier.fourche[0].y),
  w: Math.max(2, Math.round(premier.centres[1] - premier.centres[0])),
};
const photographier = async () => {
  const png = await orga.screenshot({
    clip: { x: photo.x, y: photo.y - 5, width: photo.w, height: 6 },
  });
  //  `String.fromCharCode(...tout)` dépasse la pile sur une image de
  //  quelques kilo-octets : on assemble la chaîne binaire par
  //  tranches, et on l'encode une fois.
  let binaire = "";
  for (let i = 0; i < png.length; i += 8192) {
    binaire += String.fromCharCode(...png.subarray(i, i + 8192));
  }
  return await orga.evaluate(lirelesPixels, btoa(binaire));
};
const lirelesPixels = async (brut) => {
  const img = new Image();
  img.src = "data:image/png;base64," + brut;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d").drawImage(img, 0, 0);
  const px = c.getContext("2d").getImageData(0, 0, img.width, img.height).data;
  const lin = (v) => (v /= 255, v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = (i) => 0.2126 * lin(px[i]) + 0.7152 * lin(px[i + 1]) + 0.0722 * lin(px[i + 2]);
  //  La dernière ligne de la photo est celle du trait ; la première
  //  est le fond, cinq pixels plus haut.
  const ligne = (y) => {
    const l = [];
    for (let x = 0; x < img.width; x += 1) l.push(lum((y * img.width + x) * 4));
    return l.sort((a, b) => a - b);
  };
  const t = ligne(img.height - 1);
  const f = ligne(0);
  const med = (a) => a[Math.floor(a.length / 2)];
  const rap = (a, b) => {
    const [hi, lo] = [a, b].sort((x, y) => y - x);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  };
  return { trait: rap(med(t), med(f)), largeur: img.width };
};
const clairTrait = await photographier();
//  ET EN SOMBRE AUSSI. Le trait est un jeton, donc il change de
//  valeur avec le thème — et le fond derrière lui aussi. Un seul des
//  deux côtés mesuré ne dit rien de l'autre.
await orga.evaluate(() => document.body.classList.add("wm-sombre"));
await orga.waitForTimeout(120);
const sombreTrait = await photographier();
await orga.evaluate(() => document.body.classList.remove("wm-sombre"));
dire(
  "ET LE TRAIT SE VOIT SUR CE QUI EST VRAIMENT PEINT DERRIÈRE",
  clairTrait.trait >= 3 && sombreTrait.trait >= 3,
  JSON.stringify({ clair: clairTrait.trait, sombre: sombreTrait.trait }),
);

//  ── ET LA COUPURE SE DÉCIDE SUR LE CONTENEUR ──────────────────────
//
//  Même fenêtre de 1200 px, conteneur réduit à 380 : la paire doit se
//  défaire. Une `@media` ne le ferait pas, et c'est tout le défaut.
await orga.evaluate(() => {
  document.querySelector(".wm-orga").closest("div[style]").style.width = "380px";
});
const etroitOrga = await orga.evaluate(() => ({
  conteneur: Math.round(document.querySelector(".wm-orga").getBoundingClientRect().width),
  colonnes: getComputedStyle(document.querySelector(".wm-orga__paire"))
    .gridTemplateColumns.split(" ").length,
}));
dire(
  "LA PAIRE SE DÉFAIT SUR LA LARGEUR DU BLOC, PAS DE L'ÉCRAN",
  vuOrga.colonnes === 2 && etroitOrga.colonnes === 1,
  JSON.stringify({ large: vuOrga.colonnes, etroit: etroitOrga }),
);
await orga.close();

//  ── LES DEUX INFOBULLES DE L'ANNEXE 13 ────────────────────────────
//
//  « Rajouter deux infobulles de pokémon au-dessus de "particularités
//  et restrictions" pour que les membres puissent bien voir la
//  différence entre les deux », 16 novembre — version chiffrée.
//
//  ELLES VIVENT DANS LA MÊME COLONNE QUE L'ORGANIGRAMME, d'où ce
//  harnais plutôt qu'un autre : les deux blocs de l'annexe 13 sont
//  mesurés au même endroit, dans les 493 px dont ils disposent.
//
//  CE QU'IL GARDE, ET POURQUOI C'EST ÇA : tout le sens du bloc tient
//  dans « les deux cartes sont rigoureusement identiques, sauf le fond
//  et la dernière ligne ». C'est ce que dit l'annexe — rien ne permet
//  de distinguer un Pokémon Obscur. Un chiffre changé d'un seul côté
//  ferait croire à une différence de statistiques qui n'existe pas, et
//  ça ne se voit pas en relisant : les deux cartes sont loin l'une de
//  l'autre dans le markup.
const BULLES = readFileSync(R + "templates/obscurs-deux-infobulles.a-coller.min.html", "utf8");
const equipe = readFileSync(R + "src/adaptateurs/navigateur/module-equipe.ts", "utf8");
//  LES DEUX POURCENTAGES SONT LUS DANS LE MODULE, pas recopiés ici.
//  `const DEGATS = { pur: "100 %", obscur: "120 %" }` est ce que le
//  script pose sur les bulles des cases d'équipe ; si elle change, ce
//  sont ces deux cartes-ci qui deviennent rouges.
const DEGATS = Object.fromEntries(
  [...(equipe.match(/const DEGATS = \{([^}]*)\}/) ?? [, ""])[1]
    .matchAll(/(\w+):\s*"([^"]*)"/g)].map((m) => [m[1], m[2]]),
);

const bulles = await nav.newPage();
await bulles.setViewportSize({ width: 1200, height: 900 });
await bulles.setContent(
  page(
    `<div class="wm-annexe"><div class="wm-annexe__corps">
      <div style="width:${LARGEUR_COLONNE}px">${BULLES}</div>
    </div></div>`,
  ),
  { waitUntil: "load" },
);
const vuBulles = await bulles.evaluate(() => {
  const cas = [...document.querySelectorAll(".wm-compare__cas")];
  const lire = (c) => {
    const b = c.querySelector(".wm-infobulle");
    const s = getComputedStyle(b);
    return {
      obscur: b.classList.contains("wm-infobulle--obscur"),
      fond: s.backgroundColor,
      //  Chaque ligne de statistique, nom et valeur séparés.
      lignes: [...b.querySelectorAll(".wm-infobulle__stat")].map((l) =>
        [...l.querySelectorAll("span")].map((x) => x.textContent.trim())
      ),
      tete: b.querySelector(".wm-infobulle__nom").textContent.trim() + " / " +
        b.querySelector(".wm-infobulle__niveau").textContent.trim(),
      types: [...b.querySelectorAll(".wm-infobulle__type")].map((t) =>
        t.getAttribute("data-wm-type") + ":" + t.textContent.trim()
      ),
      legende: c.querySelector(".wm-compare__legende").textContent.trim(),
      large: Math.round(b.getBoundingClientRect().width),
      boite: b.getBoundingClientRect(),
    };
  };
  const rangee = document.querySelector(".wm-compare");
  return {
    combien: cas.length,
    cas: cas.map(lire),
    //  CÔTE À CÔTE, et dans la colonne.
    memeLigne: cas.length === 2 &&
      Math.abs(
          cas[0].getBoundingClientRect().top - cas[1].getBoundingClientRect().top,
        ) < 2,
    deborde: [...rangee.querySelectorAll("*")].some((e) =>
      e.getBoundingClientRect().right > rangee.getBoundingClientRect().right + 1
    ),
  };
});

const [pur, obscur] = vuBulles.cas;
dire(
  "LES DEUX INFOBULLES SONT IDENTIQUES, SAUF LES DÉGÂTS",
  vuBulles.combien === 2 &&
    pur.tete === obscur.tete &&
    JSON.stringify(pur.types) === JSON.stringify(obscur.types) &&
    pur.lignes.length === obscur.lignes.length &&
    //  Toutes les lignes sauf la dernière sont les mêmes, valeur
    //  comprise ; la dernière a le même nom et une autre valeur.
    pur.lignes.slice(0, -1).every((l, i) =>
      JSON.stringify(l) === JSON.stringify(obscur.lignes[i])
    ) &&
    pur.lignes.at(-1)[0] === obscur.lignes.at(-1)[0] &&
    pur.lignes.at(-1)[1] !== obscur.lignes.at(-1)[1],
  JSON.stringify({ pur: pur?.lignes, obscur: obscur?.lignes }),
);
dire(
  "ET LES DEUX POURCENTAGES SONT CEUX DU MODULE",
  Object.keys(DEGATS).length === 2 &&
    !pur.obscur && obscur.obscur &&
    pur.lignes.at(-1)[1] === DEGATS.pur &&
    obscur.lignes.at(-1)[1] === DEGATS.obscur,
  JSON.stringify({ module: DEGATS, cartes: [pur?.lignes.at(-1), obscur?.lignes.at(-1)] }),
);
dire(
  "la légende nomme le cas qu'elle légende",
  /pur/i.test(pur.legende) && /obscur/i.test(obscur.legende) &&
    !/obscur/i.test(pur.legende),
  JSON.stringify([pur?.legende, obscur?.legende]),
);
dire(
  "les deux fonds sont différents, et les bulles tiennent la colonne",
  pur.fond !== obscur.fond && vuBulles.memeLigne && !vuBulles.deborde &&
    pur.large === 212 && obscur.large === 212,
  JSON.stringify({
    fonds: [pur?.fond, obscur?.fond],
    largeurs: [pur?.large, obscur?.large],
    memeLigne: vuBulles.memeLigne,
    deborde: vuBulles.deborde,
  }),
);

//  ── ET LEURS TEXTES SE LISENT, DANS LES DEUX THÈMES ───────────────
//
//  Les deux fonds des bulles sont les mêmes dans les deux thèmes — ce
//  sont des couleurs de pokémon, pas de page. Mais la légende, elle,
//  est du texte de page, et c'est elle qui bascule.
const lisible = async () =>
  await bulles.evaluate(() => {
    const lin = (c) => (c /= 255, c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const lum = (t) => {
      const [r, g, b] = (t.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const fond = (el) => {
      for (let n = el; n; n = n.parentElement) {
        const f = getComputedStyle(n).backgroundColor;
        const a = (f.match(/[\d.]+/g) || [])[3];
        if (!/rgba\(0, 0, 0, 0\)/.test(f) && a !== "0") return f;
      }
      return "rgb(255, 255, 255)";
    };
    const rap = (a, b) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    };
    const faibles = [];
    let combien = 0;
    for (const el of document.querySelectorAll(".wm-compare *")) {
      const direct = [...el.childNodes].some((n) =>
        n.nodeType === 3 && n.textContent.trim() !== ""
      );
      if (!direct) continue;
      combien += 1;
      const r = rap(getComputedStyle(el).color, fond(el));
      if (r < 4.5) faibles.push(`${el.className} ${r}`);
    }
    return { faibles, combien };
  });
const bullesClair = await lisible();
await bulles.evaluate(() => document.body.classList.add("wm-sombre"));
await bulles.waitForTimeout(120);
const bullesSombre = await lisible();
dire(
  `les ${bullesClair.combien} textes des deux bulles tiennent les 4,5, clair et sombre`,
  bullesClair.faibles.length === 0 && bullesSombre.faibles.length === 0,
  JSON.stringify({ clair: bullesClair.faibles, sombre: bullesSombre.faibles }),
);
await bulles.close();

await p.close();
await nav.close();

if (soucis.length > 0) console.log("\n-- ce qui reste --\n" + soucis.join("\n"));
console.log(
  soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`,
);
if (soucis.length > 0) Deno.exit(1);
