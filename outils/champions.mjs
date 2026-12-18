// ════════════════════════════════════════════════════════════════════
//  outils/champions.mjs — les deux messages de t1002, mesurés
//
//  Ils étaient écrits à la main, et ça s'est vu : un `<br>` de
//  l'éditeur entre chaque `<li>`, et sur l'Arène Acier l'état collé au
//  palier — « PALIER 2POSTE VACANT ». Ils sont générés maintenant ; ce
//  harnais est ce qui empêche la même chose de revenir autrement.
//
//  IL LES MONTE DANS UN VRAI CORPS DE MESSAGE ModernBB, parce que
//  c'est là qu'ils vivent et que c'est là que les règles du forum
//  disputent les nôtres. Une mesure prise ailleurs ne dirait rien.
//
//  Lancé par `deno task champions`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");

const postes = lire("templates/champions-1-postes.min.html");
const lexique = lire("templates/champions-2-lexique.min.html");
const donnees = JSON.parse(lire("data/champions.json"));
const arenes = JSON.parse(lire("data/arenes.json")).arenes;
//  LES TROIS ÉTATS SE COMPTENT DANS LES DONNÉES, pas en dur : réserver
//  un poste ne doit pas casser le harnais, seulement changer ce qu'il
//  attend.
const statuts = Object.values(donnees.champions).map((c) => c.statut);
const combien = (s) => statuts.filter((x) => x === s).length;

//  ── LES RÈGLES DE MODERNBB, RELEVÉES SUR LE FORUM ─────────────────
//
//  Pas inventées : mesurées le 10 novembre 2026 dans un vrai corps de
//  message de mysteryinrhode, en y insérant une balise nue et en
//  lisant son style calculé.
//
//  J'AVAIS ÉCRIT `padding-left: 24px` SUR LES LISTES. C'est faux : le
//  forum met `margin-left: 48px` et `padding: 0`. Un `padding` se
//  retranche du contenu, une `margin` pousse la boîte — et notre
//  `.wm-lexique` remet la marge à zéro mais n'avait rien à dire d'un
//  rembourrage. Le harnais retirait donc 24 px à chaque liste, et le
//  lexique y perdait sa deuxième colonne. UNE MESURE FAUSSE COÛTE PLUS
//  CHER QU'AUCUNE MESURE : celle-ci a failli me faire changer un
//  design qui allait bien.
//  ET LEUR SPÉCIFICITÉ COMPTE AUTANT QUE LEUR VALEUR. Écrites
//  `#modernbb .postbody .content ul`, elles passaient devant nos
//  règles de composant — ce que le forum NE FAIT PAS : sur la vraie
//  page, `.wm-postes` garde sa marge à zéro. Elles sont donc posées
//  au plus faible, `#modernbb ul`, ce qui reproduit l'ordre observé :
//  elles s'appliquent à une balise nue, et cèdent à la première
//  classe. La règle du `p`, elle, n'est pas d'eux — elle est à nous,
//  dans `05-sujet.css`, donc déjà dans la feuille montée.
const MODERNBB = `
#modernbb ul, #modernbb ol { margin: 0 0 16px 48px; padding: 0; }
#modernbb li { margin: 0; padding: 0; }
#modernbb h2 { margin: -3px 0 9px; padding: 0 0 3px; }
#modernbb h3 { margin: 0 0 12px; padding: 0 0 3px; }
`;

const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${MODERNBB}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>
  html, body { margin: 0; }
  body { background: var(--wm-fond-page); padding: 24px; }
  /*  586 px : la largeur RÉELLE d'un message sur le forum, relevée le
      10 novembre. C'est à cette largeur que les deux colonnes doivent
      tenir, pas à celle d'un écran de développement. */
  .essai { width: 586px; margin: 0 auto 48px; }
</style></head>
<body id="modernbb"><div id="page-body"><div class="post post--9001"><div class="postbody">
<div class="content">
<div class="essai" data-m="postes">${postes}</div>
<div class="essai" data-m="lexique">${lexique}</div>
</div></div></div></div></body></html>`;

//  `ouvrirChromium` ET PAS `chromium.launch()` : le chemin du
//  navigateur préinstallé change de version en version, et un
//  lancement raté ici rendait le code 0 — le CI lisait « réussi »
//  sur un harnais qui n'avait pas ouvert une page. Relevé le 30
//  novembre : ces deux-là étaient les derniers à ne pas être
//  passés au helper du 23.
const nav = await ouvrirChromium(chromium);
const p = await nav.newPage({ viewport: { width: 1000, height: 1200 } });
const soucis = [];
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
await p.route("**/*", (r) => {
  const u = new URL(r.request().url());
  //  LES PHOTOS D'ARÈNE SONT SERVIES POUR DE VRAI, depuis le disque.
  //  Un SVG vide à leur place rend la mesure aveugle à ce qui se voit
  //  : une photo qui ne remplit pas sa boîte, un bandeau qui passe
  //  dessous au lieu de passer dessus, un cadrage qui coupe le sujet.
  //  C'est la leçon du harnais de `/login`, vert pendant huit jours
  //  parce qu'il ne servait que notre propre CSS.
  if (/\/img\/arenes\/[a-z]+\.jpg$/.test(u.pathname)) {
    try {
      return r.fulfill({
        contentType: "image/jpeg",
        //  L'EN-TÊTE CORS EST CE QUI PERMET DE LIRE LES PIXELS. Les
        //  photos portent l'adresse de Pages, donc une autre origine
        //  que la page : sans lui, le canvas est souillé et
        //  `getImageData` lève. Sur le vrai forum la question ne se
        //  pose pas — personne n'y lit les pixels —, c'est la MESURE
        //  qui en a besoin.
        headers: { "Access-Control-Allow-Origin": "*" },
        //  LE CHEMIN DE PAGES PORTE `/wild-mystery/` EN TÊTE, et le
        //  dépôt non : on lit à partir de `img/`, pas du début.
        body: readFileSync(R + u.pathname.slice(u.pathname.indexOf("/img/") + 1)),
      });
    } catch {
      //  UN 404, PAS UN SVG VIDE : une photo manquante doit se voir
      //  comme une photo manquante, pas comme un cadre gris.
      return r.fulfill({ status: 404, body: "" });
    }
  }
  if (r.request().resourceType() === "image") {
    return r.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"></svg>',
    });
  }
  return r.fulfill({ contentType: "text/html; charset=utf-8", body: page });
});
await p.goto("https://exemple.test/");

let fautes = 0;
const dire = (quoi, ok, detail = "") => {
  if (ok) console.log("  ok   " + quoi + (detail ? " — " + detail : ""));
  else {
    fautes += 1;
    console.log("   ✗ " + quoi + (detail ? " — " + detail : ""));
  }
};

// ── 1 · LES ONZE POSTES, ET RIEN DE COLLÉ ───────────────────────────
//
//  « PALIER 2POSTE VACANT » : l'état s'était collé au palier dans le
//  message écrit à la main. Ça ne se voit que si on mesure l'écart
//  entre les deux boîtes — le texte, lui, est parfaitement valide.
const p1 = await p.evaluate(() => {
  const e = document.querySelector('[data-m="postes"]');
  const liens = [...e.querySelectorAll("a.wm-poste")];
  return {
    combien: liens.length,
    sansAdresse: liens.filter((a) => !a.getAttribute("href")).length,
    cadres: e.querySelectorAll(".wm-annonce__bloc").length,
    soustitres: [...e.querySelectorAll(".wm-annonce__soustitre")].map((x) =>
      x.textContent.trim()
    ),
    //  L'écart entre les mots du poste et son état, sur chaque ligne.
    colles: liens.filter((a) => {
      const m = a.querySelector(".wm-poste__mots").getBoundingClientRect();
      const s = a.querySelector(".wm-poste__etat").getBoundingClientRect();
      return s.left - m.right < 8;
    }).map((a) => a.querySelector(".wm-poste__nom").textContent.trim()),
    etats: [...e.querySelectorAll(".wm-poste__etat")].map((x) => x.textContent.trim()),
    debord: e.scrollWidth > e.clientWidth + 1,
  };
});
dire(
  "le premier message porte les onze postes, tous adressés",
  p1.combien === 11 && p1.sansAdresse === 0,
  JSON.stringify(p1.combien),
);
dire("ses quatre conditions sont dans quatre cadres", p1.cadres === 4, `${p1.cadres} cadres`);
dire("AUCUN ÉTAT N'EST COLLÉ À SON PALIER", p1.colles.length === 0, JSON.stringify(p1.colles));
dire(
  "chaque poste dit son état : pris, réservé ou vacant, comme les données",
  p1.etats.filter((x) => x === "poste pris").length === combien("joue") &&
    p1.etats.filter((x) => x === "poste réservé").length === combien("reserve") &&
    p1.etats.filter((x) => x === "poste vacant").length === combien("libre"),
  JSON.stringify([...new Set(p1.etats)]),
);
//  LES DEUX TITRES COMPTENT EUX-MÊMES. « Sept arènes » et « Quatre
//  colosseums » étaient écrits en toutes lettres et deviendraient faux
//  le jour où une douzième arrive.
const sept = arenes.filter((a) => a.genre === "arene").length;
const quatre = arenes.filter((a) => a.genre === "colosseum").length;
dire(
  "et les titres de section comptent ce qu'ils annoncent",
  p1.soustitres.some((t) =>
    t.startsWith(["", "Une", "Deux", "Trois", "Quatre", "Cinq", "Six", "Sept"][sept])
  ) &&
    p1.soustitres.some((t) => t.startsWith(["", "Une", "Deux", "Trois", "Quatre"][quatre])),
  JSON.stringify(p1.soustitres),
);
dire("rien ne déborde du premier message", !p1.debord);

// ── 2 · LE LEXIQUE SUR DEUX COLONNES ────────────────────────────────
//
//  « Mets les champions sur 2 colonnes. » Une colonne se mesure : on
//  compte les abscisses distinctes des fiches d'une même ligne.
const p2 = await p.evaluate(() => {
  const e = document.querySelector('[data-m="lexique"]');
  const fiches = [...e.querySelectorAll(".wm-lexique__fiche")];
  const lignes = new Map();
  for (const f of fiches) {
    const r = f.getBoundingClientRect();
    const y = Math.round(r.top);
    lignes.set(y, (lignes.get(y) ?? 0) + 1);
  }
  const hauteursParLigne = {};
  for (const f of fiches) {
    const r = f.getBoundingClientRect();
    const y = Math.round(r.top);
    (hauteursParLigne[y] ??= []).push(Math.round(r.height));
  }
  const corps = fiches[0].querySelector(".wm-lexique__corps");
  return {
    combien: fiches.length,
    parLigne: [...new Set(lignes.values())],
    //  ── TOUTES LES FICHES ONT LA MÊME LARGEUR ─────────────────
    //
    //  « Le dernier bloc prend toute la largeur. » Ils sont onze :
    //  la onzième fiche se retrouve seule sur sa ligne, et en flex
    //  `flex-grow` la faisait s'étaler sur les deux colonnes. On
    //  compte les largeurs distinctes — il doit y en avoir UNE, et
    //  ça ne se vérifie qu'avec un nombre IMPAIR de fiches.
    largeurs: [...new Set(fiches.map((f) => Math.round(f.getBoundingClientRect().width)))],
    //  Les fiches d'une même rangée doivent faire la même hauteur.
    lignesInegales: Object.values(hauteursParLigne)
      .filter((h) => new Set(h).size > 1).length,
    //  L'état vient AVANT le nom : c'est ce qu'on cherche d'abord.
    etatAvantNom: fiches.every((f) => {
      const et = f.querySelector(".wm-lexique__etat");
      const nom = f.querySelector(".wm-lexique__nom");
      return et !== null && nom !== null &&
        (et.compareDocumentPosition(nom) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    }),
    joues: fiches.filter((f) => f.querySelector(".wm-lexique__etat--joue")).length,
    reserves: fiches.filter((f) => f.querySelector(".wm-lexique__etat--reserve")).length,
    //  La clé doit peser MOINS que ce qu'elle annonce : c'est toute la
    //  hiérarchie qu'on est venu réparer.
    tailleCle: parseFloat(getComputedStyle(corps.querySelector(".wm-lexique__cle")).fontSize),
    tailleValeur: parseFloat(
      getComputedStyle(corps.querySelector(".wm-lexique__jeton")).fontSize,
    ),
    cleEnCapitales: getComputedStyle(corps.querySelector(".wm-lexique__cle")).textTransform,
    sansPastille: fiches.filter((f) =>
      f.querySelector(".wm-lexique__repere .wm-type") === null
    ).length,
    //  ── L'AFFICHE EST DEBOUT ──────────────────────────────────
    //
    //  « L'image fournie fonctionne mieux en vertical qu'en
    //  horizontal. » Elle était en 16/9 : d'une illustration debout,
    //  on ne voyait qu'une tranche du milieu. On mesure le rapport de
    //  la BOÎTE, parce que c'est lui qui décide du recadrage.
    affiches: [
      ...new Set(fiches.map((f) => {
        const r = f.querySelector(".wm-lexique__affiche").getBoundingClientRect();
        return Math.round((r.width / r.height) * 100) / 100;
      })),
    ],
    //  ON GARDE LE HAUT DE L'IMAGE : en raccourcissant l'affiche,
    //  `cover` centré ne laissait voir que la bande du milieu.
    //  `top center` se calcule en « 50% 0% » — on lit la verticale.
    ancrage: [
      ...new Set(fiches.map((f) =>
        getComputedStyle(f.querySelector(".wm-lexique__image")).objectPosition
      )),
    ],
    nomSurLImage: fiches.every((f) => {
      const img = f.querySelector(".wm-lexique__image").getBoundingClientRect();
      const nom = f.querySelector(".wm-lexique__nom").getBoundingClientRect();
      return nom.top >= img.top - 1 && nom.bottom <= img.bottom + 1;
    }),
    //  ── LES RELATIONS PORTENT LEUR PASTILLE ───────────────────
    //
    //  C'est ça, « plus visuel » : une affinité désigne une AUTRE
    //  arène, donc un autre type, et la pastille le dit sans qu'on
    //  ait à savoir par cœur que Samaragd est l'arène Plante.
    relations: fiches.map((f) => ({
      pour: f.querySelectorAll(
        ".wm-lexique__relations:not(.wm-lexique__relations--contre) .wm-lexique__relation",
      ).length,
      contre: f.querySelectorAll(".wm-lexique__relations--contre .wm-lexique__relation").length,
      sansPastille: [...f.querySelectorAll(".wm-lexique__relation")]
        .filter((r) =>
          r.querySelector(".wm-type") === null
        ).length,
      //  Creux contre plein : c'est ce qui sépare les deux familles,
      //  et ça ne se lit pas dans le HTML.
      pleines: [...f.querySelectorAll(
        ".wm-lexique__relations:not(.wm-lexique__relations--contre) .wm-lexique__relation",
      )].every((r) => getComputedStyle(r).backgroundColor !== "rgba(0, 0, 0, 0)"),
      creuses: [...f.querySelectorAll(".wm-lexique__relations--contre .wm-lexique__relation")]
        .every((r) => getComputedStyle(r).backgroundColor === "rgba(0, 0, 0, 0)"),
    })),
    jetons: fiches.map((f) => f.querySelectorAll(".wm-lexique__jeton").length),
    debord: e.scrollWidth > e.clientWidth + 1,
  };
});
dire("le lexique porte les onze champions", p2.combien === 11);
dire(
  "SUR DEUX COLONNES",
  p2.parLigne.every((n) => n === 2 || n === 1) && p2.parLigne.includes(2),
  JSON.stringify(p2.parLigne),
);
dire(
  "et les fiches d'une même ligne ont la même hauteur",
  p2.lignesInegales === 0,
  `${p2.lignesInegales} ligne(s) inégale(s)`,
);
dire(
  "et TOUTES font la même largeur, la onzième comprise",
  p2.largeurs.length === 1,
  `${p2.largeurs.length} largeur(s) : ${JSON.stringify(p2.largeurs)}`,
);
dire("l'état se lit avant le nom", p2.etatAvantNom);
dire(
  "les fiches jouées et réservées sont celles des données",
  p2.joues === combien("joue") && p2.reserves === combien("reserve"),
  `${p2.joues} jouée(s), ${p2.reserves} réservée(s)`,
);
dire("chaque fiche porte sa pastille de type", p2.sansPastille === 0);
dire(
  "LA CLÉ PÈSE MOINS QUE SA VALEUR, et elle est en capitales",
  p2.tailleCle < p2.tailleValeur && p2.cleEnCapitales === "uppercase",
  `${p2.tailleCle}px contre ${p2.tailleValeur}px`,
);
// ── 2 ter · LES ONZE IMAGES SONT RANGÉES ────────────────────────────
//
//  « sur les forums, ils n'aiment pas forcément l'usage de l'IA,
//  surtout en image. […] tu vas les mettre de côté et ajouter un
//  bouton pour montrer comme on visualise les arènes. On précise que
//  les images sont faites en IA mais permettent d'illustrer notre
//  vision. » — 7 décembre 2026.
//
//  LES ONZE PHOTOGRAPHIES, 7 décembre au soir. La fiche fermée ne
//  montre plus un bandeau nu : elle montre la PHOTO de l'arène, et
//  c'est l'image produite par IA qui attend derrière le bouton.
//
//  CE QU'ON MESURE ICI, et qu'aucun test unitaire ne peut mesurer :
//  qu'UNE SEULE DES DEUX se voit à la fois. Les deux sont dans le
//  HTML — la bascule est une règle CSS, pour que le sujet tienne sans
//  JavaScript — donc rien n'empêche structurellement de les afficher
//  toutes les deux, superposées, et de ne jamais s'en apercevoir.
console.log("\n── les onze images sont rangées ──");

const range = await p.evaluate(() => {
  const fiches = [...document.querySelectorAll(".wm-lexique__fiche")];
  const affiche = fiches[0].querySelector(".wm-lexique__affiche").getBoundingClientRect();
  const mention = document.querySelector(".wm-arenes__mention");
  const premiere = document.querySelector(".wm-lexique__fiche");
  return {
    ancienBouton: document.querySelector(".wm-arenes, .wm-arenes__bouton") !== null,
    boutons: fiches.map((f) => f.querySelector(".wm-lexique__ia")?.textContent?.trim() ?? null),
    mention: mention?.textContent?.trim() ?? null,
    //  LA MENTION SE LIT AVANT LA PREMIÈRE FICHE, et hors de tout
    //  pliage : sinon on peut ouvrir une image sans l'avoir lue.
    mentionEnTete: mention !== null && mention.closest("details") === null &&
      (mention.compareDocumentPosition(premiere) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    ouverts: fiches.filter((f) => f.querySelector(".wm-lexique__bascule")?.hasAttribute("open"))
      .length,
    //  EN HAUT À DROITE DE L'IMAGE, et au-dessus d'elle.
    coins: fiches.map((f) => {
      const a = f.querySelector(".wm-lexique__affiche").getBoundingClientRect();
      const t = f.querySelector(".wm-lexique__ia-texte").getBoundingClientRect();
      const x = t.left + t.width / 2, y = t.top + t.height / 2;
      const dessus = document.elementFromPoint(x, y);
      return {
        droite: Math.round(a.right - t.right),
        haut: Math.round(t.top - a.top),
        moitie: t.left > a.left + a.width / 2 &&
          t.top + t.height < a.top + a.height / 2,
        cible: Math.round(f.querySelector(".wm-lexique__ia").getBoundingClientRect().height),
        cliquable: dessus === null || f.querySelector(".wm-lexique__ia").contains(dessus) ||
          // hors de l'écran, elementFromPoint ne voit rien : on ne le compte pas
          y < 0 || y > innerHeight,
      };
    }),
    //  AUCUNE IMAGE D'IA VISIBLE : c'est l'état par défaut, donc
    //  celui qu'on voit si quoi que ce soit échoue.
    imagesVues: fiches.filter((f) =>
      getComputedStyle(f.querySelector(".wm-lexique__image")).display !== "none"
    ).length,
    //  ET LES ONZE PHOTOS, ELLES, SE VOIENT. Sans cette mesure, une
    //  règle qui cacherait les deux passerait : « aucune image d'IA
    //  visible » serait toujours vrai, et les fiches seraient vides.
    photosVues: fiches.filter((f) => {
      const ph = f.querySelector(".wm-lexique__photo");
      return ph !== null && getComputedStyle(ph).display !== "none";
    }).length,
    photosAttendues: fiches.length,
    //  CHAQUE PHOTO PORTE LE SLUG DE SON ARÈNE : `acier`, pas
    //  `metal` ; `electrik`, pas `electrique`. Un nom qui diverge
    //  donne un 404 que seule une relecture de la page trouve.
    adresses: fiches.map((f) =>
      (f.querySelector(".wm-lexique__photo")?.getAttribute("src") ?? "").split("/").pop()
    ),
    //  ET L'AFFICHE A UNE HAUTEUR : une photo en `object-fit: cover`
    //  dans une boîte haute de zéro ne se voit pas davantage qu'une
    //  image cachée.
    rapport: Math.round((affiche.width / affiche.height) * 100) / 100,
    hauteur: Math.round(affiche.height),
    //  LES QUATRE INFORMATIONS SONT TOUJOURS LÀ, et lisibles : sans
    //  image, le bandeau ne doit pas perdre son fond sombre, sinon
    //  son texte clair se pose sur le sable de la carte.
    quatre: fiches.every((f) =>
      f.querySelector(".wm-lexique__etat") !== null &&
      f.querySelector(".wm-lexique__nom") !== null &&
      f.querySelector(".wm-lexique__repere .wm-type") !== null &&
      f.querySelector(".wm-lexique__niveau") !== null
    ),
  };
});

dire("l'ancien bouton unique a disparu", range.ancienBouton === false);
dire(
  "UN BOUTON « illustration IA » SUR CHACUNE DES ONZE FICHES",
  range.boutons.length === 11 && range.boutons.every((b) => b === "illustration IA"),
  JSON.stringify(range.boutons),
);
dire(
  "LA MENTION EST LE TEXTE DE CALLISTA, mot pour mot",
  range.mention ===
    'Le bouton "illustration IA" sur chaque arène vous permet de visualiser les lieux afin ' +
      "que vous puissiez en faire des descriptions fidèles. Ce sont des images générées par " +
      "IA, ce ne sont pas des illustrations du forum. Elles ont simplement pour but de vous " +
      "montrer notre vision des lieux.",
  `${range.mention}`,
);
dire("et elle est en tête, hors de tout pliage", range.mentionEnTete);
dire("les onze boutons sont FERMÉS au chargement", range.ouverts === 0, `${range.ouverts}`);
dire(
  "chaque bouton est EN HAUT À DROITE de son image",
  range.coins.every((c) =>
    c.moitie && c.droite >= 0 && c.droite <= 12 && c.haut >= 0 && c.haut <= 12
  ),
  JSON.stringify(range.coins.map((c) => [c.droite, c.haut])),
);
dire(
  "sa zone cliquable fait au moins 44 px",
  range.coins.every((c) => c.cible >= 44),
  JSON.stringify(range.coins.map((c) => c.cible)),
);
dire(
  "et rien ne passe dessus — ni l'image ni le bandeau",
  range.coins.every((c) => c.cliquable),
);
dire(
  "aucune des onze images d'IA n'est visible",
  range.imagesVues === 0,
  `${range.imagesVues}`,
);
//  LA MESURE QUI A REMPLACÉ « pas un carré vide » : ce garde-fou
//  datait du jour où ranger les images laissait onze trous. Il n'y a
//  plus de trou — il y a une photo —, donc il garde maintenant la
//  chose qui peut encore mal tourner.
dire(
  "LES ONZE PHOTOS, ELLES, SE VOIENT",
  range.photosVues === range.photosAttendues && range.photosAttendues === 11,
  `${range.photosVues} / ${range.photosAttendues}`,
);
dire(
  "et chacune porte le slug de son arène",
  range.adresses.length === 11 && range.adresses.every((n) => /^[a-z]+\.jpg$/.test(n)) &&
    new Set(range.adresses).size === 11,
  JSON.stringify(range.adresses),
);
dire(
  "l'affiche a une vraie hauteur — une photo dans une boîte plate ne se voit pas",
  range.hauteur > 120,
  `rapport ${range.rapport}, ${range.hauteur} px de haut`,
);
dire("les quatre informations sont toujours là", range.quatre);

// ── LE NOM RESTE-T-IL LISIBLE SUR CHACUNE DES ONZE PHOTOS ? ─────────
//
//  LA MESURE QUI A REMPLACÉ « un fond plein, pas un dégradé sur rien ».
//  Ce garde-fou datait du matin, quand il n'y avait RIEN sous le
//  bandeau et qu'un dégradé vers le transparent laissait l'état blanc
//  sur le sable de la carte. Il y a maintenant une photo, le dégradé
//  est redevenu le bon choix, et le risque a changé de place.
//
//  LE RISQUE D'AUJOURD'HUI : onze photographies différentes, et
//  certaines sont très claires — une cascade en plein soleil, une
//  serre blanche, le Colisée sur ciel bleu. Un dégradé qui suffit sur
//  un volcan sombre peut laisser le nom illisible sur celles-là.
//
//  ON NE PEUT PAS LE DÉDUIRE D'UN `getComputedStyle` : il rend la
//  déclaration du dégradé, jamais ce qui se compose avec la photo
//  dessous. La mesure d'avant s'en tirait en SUPPOSANT un fond
//  (`rgb(22, 16, 13)` écrit en dur) — exactement le genre de mesure
//  qui continue de passer quand le monde a changé.
//
//  ALORS ON COMPOSE POUR DE VRAI : la photo est redessinée dans un
//  canvas avec son cadrage, le dégradé est repeint par-dessus avec
//  ses cinq arrêts, et on lit les pixels sous le texte. Les images
//  viennent de notre propre route, donc le canvas n'est pas souillé.
const lisibilite = await p.evaluate(async () => {
  //  UNE COPIE DEMANDÉE EN `anonymous` : l'image de la page a été
  //  chargée sans en-tête CORS, et le navigateur ne revient pas sur
  //  cette décision. On la redemande, en annonçant cette fois qu'on
  //  veut la lire.
  const propre = (src) =>
    new Promise((ok) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.onload = () => ok(i);
      i.onerror = () => ok(null);
      i.src = src;
    });

  const ARRETS = [[0, 0.94], [0.22, 0.88], [0.48, 0.62], [0.76, 0.24], [1, 0]];
  const FOND = [18, 12, 10];

  const canal = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const lum = (r, g, b) => 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);

  const pires = [];
  for (const f of document.querySelectorAll(".wm-lexique__fiche")) {
    const aff = f.querySelector(".wm-lexique__affiche");
    const ph = f.querySelector(".wm-lexique__photo");
    const nom = f.querySelector(".wm-lexique__nom");
    //  PAS DE `ph.complete` ICI : les photos portent `loading="lazy"`,
    //  donc neuf des onze ne sont pas chargées tant qu'on n'a pas
    //  défilé jusqu'à elles — et la mesure n'en voyait que deux en
    //  disant « tout passe ». La copie se charge de toute façon.
    if (aff === null || ph === null || nom === null) continue;
    const img = await propre(ph.src);
    if (img === null) continue;

    const ba = aff.getBoundingClientRect(), bn = nom.getBoundingClientRect();
    const L = Math.round(ba.width), H = Math.round(ba.height);
    if (L < 2 || H < 2) continue;

    const c = document.createElement("canvas");
    c.width = L;
    c.height = H;
    const g = c.getContext("2d");

    //  `object-fit: cover` + `object-position: top center`, refaits à
    //  la main : le canvas ne les connaît pas.
    const ech = Math.max(L / img.naturalWidth, H / img.naturalHeight);
    const lp = img.naturalWidth * ech, hp = img.naturalHeight * ech;
    g.drawImage(img, (L - lp) / 2, 0, lp, hp);

    const deg = g.createLinearGradient(0, H, 0, 0);
    for (const [pos, a] of ARRETS) {
      deg.addColorStop(pos, `rgba(${FOND[0]}, ${FOND[1]}, ${FOND[2]}, ${a})`);
    }
    g.fillStyle = deg;
    g.fillRect(0, 0, L, H);

    //  LA BANDE DU NOM, et seulement elle.
    const y0 = Math.max(0, Math.round(bn.top - ba.top));
    const y1 = Math.min(H, Math.round(bn.bottom - ba.top));
    const x0 = Math.max(0, Math.round(bn.left - ba.left));
    const x1 = Math.min(L, Math.round(bn.right - ba.left));
    if (y1 - y0 < 2 || x1 - x0 < 2) continue;
    const px = g.getImageData(x0, y0, x1 - x0, y1 - y0).data;

    //  LE PIXEL LE PLUS CLAIR, pas la moyenne : une moyenne sombre
    //  avec un reflet blanc derrière une lettre, c'est une lettre
    //  qu'on ne lit pas.
    let pire = 0;
    for (let i = 0; i < px.length; i += 4) {
      const l = lum(px[i], px[i + 1], px[i + 2]);
      if (l > pire) pire = l;
    }
    const encre = getComputedStyle(nom).color.match(/[\d.]+/g).slice(0, 3).map(Number);
    const le = lum(encre[0], encre[1], encre[2]);
    const [hi, lo] = [le, pire].sort((x, y) => y - x);
    pires.push({
      arene: (f.querySelector(".wm-lexique__nom").textContent || "").trim().slice(0, 28),
      rapport: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100,
    });
  }
  return pires;
});

const sousLes45 = lisibilite.filter((x) => x.rapport < 4.5);
dire(
  "LE NOM TIENT LES 4,5 SUR LES ONZE PHOTOS, au pixel le plus clair",
  lisibilite.length === 11 && sousLes45.length === 0,
  lisibilite.length !== 11
    ? `seulement ${lisibilite.length} fiches mesurées`
    : JSON.stringify(sousLes45),
);

// ── ET OUVERT, L'AFFICHE REPREND SA FORME DU 10 NOVEMBRE ────────────
console.log("\n── et quand on demande à voir ──");

//  UN VRAI CLIC SUR UN SEUL BOUTON : il révèle l'image de SA fiche, et
//  aucune autre.
await p.locator(".wm-lexique__fiche").nth(3).locator(".wm-lexique__ia").click();
const seul = await p.evaluate(() =>
  [...document.querySelectorAll(".wm-lexique__fiche")].map((f) => ({
    image: getComputedStyle(f.querySelector(".wm-lexique__image")).display !== "none",
    photo: getComputedStyle(f.querySelector(".wm-lexique__photo")).display !== "none",
  }))
);
dire(
  "UN CLIC RÉVÈLE L'IMAGE DE SA FICHE, et d'aucune autre",
  seul.every((f, i) => i === 3 ? f.image && !f.photo : !f.image && f.photo),
  JSON.stringify(seul.map((f) => (f.image ? "IA" : "photo"))),
);
await p.locator(".wm-lexique__fiche").nth(3).locator(".wm-lexique__ia").click();
const referme = await p.evaluate(() => {
  const f = document.querySelectorAll(".wm-lexique__fiche")[3];
  return getComputedStyle(f.querySelector(".wm-lexique__photo")).display !== "none" &&
    getComputedStyle(f.querySelector(".wm-lexique__image")).display === "none";
});
dire("un second clic rend la photo", referme);

const vu = await p.evaluate(() => {
  for (const d of document.querySelectorAll(".wm-lexique__bascule")) d.setAttribute("open", "");
  const fiches = [...document.querySelectorAll(".wm-lexique__fiche")];
  return {
    imagesVues: fiches.filter((f) =>
      getComputedStyle(f.querySelector(".wm-lexique__image")).display !== "none"
    ).length,
    affiches: [
      ...new Set(fiches.map((f) => {
        const r = f.querySelector(".wm-lexique__affiche").getBoundingClientRect();
        return Math.round((r.width / r.height) * 100) / 100;
      })),
    ],
    ancrage: [
      ...new Set(fiches.map((f) =>
        getComputedStyle(f.querySelector(".wm-lexique__image")).objectPosition
      )),
    ],
    nomSurLImage: fiches.every((f) => {
      const img = f.querySelector(".wm-lexique__image").getBoundingClientRect();
      const nom = f.querySelector(".wm-lexique__nom").getBoundingClientRect();
      return nom.top >= img.top - 1 && nom.bottom <= img.bottom + 1;
    }),
  };
});

dire("les onze images paraissent", vu.imagesVues === 11, `${vu.imagesVues}`);
dire(
  "L'AFFICHE EST CARRÉE, et on en garde le haut",
  vu.affiches.length === 1 && Math.abs(vu.affiches[0] - 1) < 0.02 &&
    vu.ancrage.length === 1 && /\s0%$/.test(vu.ancrage[0]),
  `${JSON.stringify(vu.affiches)} · ${JSON.stringify(vu.ancrage)}`,
);
dire("et le nom se pose SUR l'image", vu.nomSurLImage);
dire(
  "chaque fiche a ses deux affinités et ses deux rivalités",
  p2.relations.every((r) => r.pour === 2 && r.contre === 2),
  JSON.stringify(p2.relations.filter((r) => r.pour !== 2 || r.contre !== 2)),
);
dire(
  "CHAQUE RELATION PORTE LA PASTILLE DE L'ARÈNE QU'ELLE DÉSIGNE",
  p2.relations.every((r) => r.sansPastille === 0),
);
dire(
  "les affinités sont pleines, les rivalités creuses",
  p2.relations.every((r) => r.pleines && r.creuses),
);

// ── LES PASTILLES DE RELATION RESPIRENT ─────────────────────────────
//
//  « Laisse un minimum de padding à droite et à gauche des tags dans
//  les affinités et rivalités, y'en a pas assez. Pareil pour l'écart
//  entre l'icône et le nom. »
//
//  Elles étaient reprises des cases d'équipe, où six pastilles
//  doivent tenir dans cent pixels : un réglage de DISETTE, serré au
//  pixel, sans raison d'être ici. Le contrôle fixe un plancher, et il
//  mesure aussi ce qui reste — ce sont ces pixels disponibles qui
//  permettent de desserrer, et c'est eux qu'un nom d'arène plus long
//  mangerait un jour sans prévenir.
const souffle = await p.evaluate(() => {
  const rs = [...document.querySelectorAll('[data-m="lexique"] .wm-lexique__relation')];
  const s = getComputedStyle(rs[0].querySelector(".wm-type"));
  let pire = null;
  for (const r of rs) {
    const t = r.querySelector(".wm-type");
    const n = r.querySelector(".wm-lexique__lieu");
    const dispo = r.clientWidth - parseFloat(getComputedStyle(r).paddingLeft) * 2;
    const besoin = t.getBoundingClientRect().width + n.scrollWidth +
      parseFloat(getComputedStyle(r).gap);
    const marge = Math.round(dispo - besoin);
    if (pire === null || marge < pire.marge) pire = { mot: n.textContent.trim(), marge };
  }
  return {
    gauche: parseFloat(s.paddingLeft),
    droite: parseFloat(s.paddingRight),
    entre: parseFloat(s.columnGap || s.gap),
    ecartAuNom: parseFloat(getComputedStyle(rs[0]).columnGap || getComputedStyle(rs[0]).gap),
    //  Une relation tient sur UNE ligne : sinon le nom passe sous la
    //  pastille et la paire se désolidarise.
    surUneLigne: rs.every((r) => Math.round(r.getBoundingClientRect().height) <= 30),
    pire,
  };
});
dire(
  "la pastille d'une relation a six pixels à gauche et huit à droite",
  souffle.gauche >= 6 && souffle.droite >= 8,
  JSON.stringify(souffle),
);
dire(
  "et l'icône n'est collée ni à son nom, ni au nom de l'arène",
  souffle.entre >= 4 && souffle.ecartAuNom >= 8,
  JSON.stringify(souffle),
);
dire(
  "chaque relation tient sur une ligne, la plus longue avec de la marge",
  souffle.surUneLigne && souffle.pire.marge >= 8,
  JSON.stringify(souffle.pire),
);
dire(
  "les traits sont des jetons, un par mot",
  p2.jetons.every((n) => n >= 6),
  JSON.stringify([...new Set(p2.jetons)]),
);
dire("rien ne déborde du lexique", !p2.debord);

// ── 2 bis · UNE ÉTIQUETTE APPARTIENT À CE QU'ELLE ANNONCE ───────────
//
//  « Revoir les espacements entre eux, des fois on sent pas que le
//  titre va avec le bloc. » C'est la loi de proximité, et elle se
//  mesure : l'écart SOUS une étiquette doit être nettement plus petit
//  que l'écart AU-DESSUS, sinon l'œil ne sait pas à qui elle est.
//
//  ON MESURE D'ENCRE À ENCRE, pas de boîte à boîte. Une étiquette de
//  10 px dans une ligne de 13 porte trois pixels de vide invisible
//  sous elle, et un paragraphe de 11,5 dans une ligne de 19 en porte
//  presque quatre au-dessus : la marge déclarée ne dit pas ce qu'on
//  voit. C'est d'ailleurs ce qui rendait le défaut difficile à
//  trouver à l'œil nu — les marges avaient l'air justes.
//
//  RELEVÉ AVANT CORRECTION : « Ce qu'on demande » 28,9 contre 21,5,
//  soit 1,34 ; « Quatre colosseums » 7,5 contre 17,5, soit 0,43 —
//  INVERSÉ, le titre collait à la liste du dessus.
const proximite = await p.evaluate(() => {
  const encre = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    const fs = parseFloat(s.fontSize);
    const lh = parseFloat(s.lineHeight) || fs * 1.2;
    const demi = (lh - fs) / 2;
    return {
      haut: r.top + parseFloat(s.paddingTop) + demi,
      bas: r.bottom - parseFloat(s.paddingBottom) - demi,
    };
  };
  const out = [];
  for (
    const et of document.querySelectorAll(
      ".wm-annonce__soustitre, .wm-lexique__cle",
    )
  ) {
    const suiv = et.nextElementSibling;
    const prec = et.previousElementSibling;
    //  Sans voisin au-dessus, il n'y a pas d'ambiguïté à lever.
    if (suiv === null || prec === null) continue;
    const e = encre(et);
    const dessus = Math.round((e.haut - encre(prec).bas) * 10) / 10;
    const dessous = Math.round((encre(suiv).haut - e.bas) * 10) / 10;
    out.push({
      mot: et.textContent.trim().slice(0, 24),
      dessus,
      dessous,
      ratio: Math.round((dessus / Math.max(dessous, 0.1)) * 100) / 100,
    });
  }
  const vus = new Set();
  return out.filter((x) => {
    if (vus.has(x.mot)) return false;
    vus.add(x.mot);
    return true;
  });
});
dire(
  `les ${proximite.length} étiquettes tiennent à ce qu'elles annoncent`,
  proximite.length >= 6 && proximite.every((x) => x.ratio >= 1.8),
  JSON.stringify(proximite.filter((x) => x.ratio < 1.8)),
);

// ── 3 · LES TEXTES SONT CEUX DE CALLISTA ────────────────────────────
//
//  LE SEUL CONTRÔLE QUI COMPTE VRAIMENT ICI. On a relevé ces onze
//  fiches sur le forum pour les mettre en données ; si une tournure
//  s'est perdue dans le passage, c'est son forum qu'on a réécrit.
const rendu = await p.evaluate(() =>
  [...document.querySelectorAll('[data-m="lexique"] .wm-lexique__fiche')].map((f) => ({
    nom: f.querySelector(".wm-lexique__nom").textContent.trim(),
    jetons: [...f.querySelectorAll(".wm-lexique__jeton")].map((x) => x.textContent.trim()),
    lieux: [...f.querySelectorAll(".wm-lexique__lieu")].map((x) => x.textContent.trim()),
  }))
);
const attendus = Object.values(donnees.champions);
const perdus = [];
for (const c of attendus) {
  const f = rendu.find((x) => x.nom === c.nomDuPoste);
  if (f === undefined) {
    perdus.push(`${c.nomDuPoste} : fiche absente`);
    continue;
  }
  //  ON RECOMPOSE LA PHRASE DE DÉPART à partir de ce qui est affiché,
  //  et on la compare mot pour mot. C'est plus sévère que de chercher
  //  les morceaux un par un : un mot perdu, un ordre changé, une
  //  virgule avalée, tout se voit.
  const recolle = {
    age: f.jetons[0],
    traits: f.jetons.slice(1).join(", "),
    affinites: f.lieux.slice(0, 2).join(" et "),
    rivalites: f.lieux.slice(2).join(" et "),
  };
  for (const champ of ["age", "traits", "affinites", "rivalites"]) {
    //  Le point final tombe à l'affichage — un jeton ne se ponctue
    //  pas — et c'est de la typographie, pas du texte en moins.
    if (recolle[champ] !== c[champ].replace(/\.$/, "")) {
      perdus.push(`${c.nomDuPoste} / ${champ} : « ${recolle[champ]} »`);
    }
  }
}
dire(
  "LES QUARANTE-QUATRE TEXTES SONT RENDUS MOT POUR MOT",
  perdus.length === 0,
  JSON.stringify(perdus.slice(0, 3)),
);

// ── 4 · EN SOMBRE, AUCUNE PLAQUE CLAIRE ─────────────────────────────
await p.evaluate(() => document.body.classList.add("wm-sombre"));
await p.waitForTimeout(150);
const sombre = await p.evaluate(() => {
  const lin = (c) => (c /= 255, c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = (t) => {
    const [r, g, b] = (t.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  const clairs = [];
  for (
    const el of document.querySelectorAll(
      ".wm-annonce, .wm-lexique__fiche, .wm-annonce__bloc, .wm-lexique__etat, .wm-poste, .wm-encart",
    )
  ) {
    //  L'AFFICHE EST SOMBRE DANS LES DEUX THÈMES — c'est un dégradé
    //  posé sur une illustration, pas une couleur de thème. Une
    //  plaque claire y est donc VOULUE : c'est ainsi que la pastille
    //  « Joué » se détache. La règle qu'on protège ici est « pas de
    //  plaque claire sur une PAGE sombre », et le bandeau n'est pas
    //  la page. Son contraste à lui est mesuré juste en dessous.
    if (el.closest(".wm-lexique__bandeau") !== null) continue;
    const f = getComputedStyle(el).backgroundColor;
    if (!/rgba\(0, 0, 0, 0\)/.test(f) && lum(f) > 0.35) clairs.push(el.className + " → " + f);
  }
  const f0 = document.querySelector(".wm-lexique__fiche");
  const rap = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  };
  const fond = getComputedStyle(f0).backgroundColor;
  return {
    clairs: [...new Set(clairs)],
    cle: rap(getComputedStyle(f0.querySelector(".wm-lexique__cle")).color, fond),
    valeur: rap(
      getComputedStyle(f0.querySelector(".wm-lexique__jeton")).color,
      getComputedStyle(f0.querySelector(".wm-lexique__jeton")).backgroundColor,
    ),
    niveau: rap(getComputedStyle(f0.querySelector(".wm-lexique__niveau")).color, fond),
    //  LA PASTILLE « JOUÉ » EST LA SEULE PLEINE, et c'est elle qu'il
    //  faut mesurer : « Libre » n'a qu'un contour, donc son texte se
    //  lit sur le dégradé, pas sur un fond à lui.
    etat: (() => {
      const j = document.querySelector(".wm-lexique__etat--joue, .wm-lexique__etat--reserve");
      const s = getComputedStyle(j);
      return rap(s.color, s.backgroundColor);
    })(),
    etatLibre: (() => {
      const l = document.querySelector(".wm-lexique__etat--libre");
      return rap(
        getComputedStyle(l).color,
        getComputedStyle(l.closest(".wm-lexique__bandeau")).backgroundColor ===
            "rgba(0, 0, 0, 0)"
          ? "rgb(22, 16, 13)"
          : getComputedStyle(l.closest(".wm-lexique__bandeau")).backgroundColor,
      );
    })(),
  };
});
dire("EN SOMBRE, AUCUNE PLAQUE CLAIRE", sombre.clairs.length === 0, sombre.clairs.join(" · "));
dire(
  "et les quatre textes d'une fiche tiennent les 4,5",
  [sombre.cle, sombre.valeur, sombre.niveau, sombre.etat, sombre.etatLibre]
    .every((r) => r >= 4.5),
  JSON.stringify(sombre),
);

for (const s of soucis) {
  fautes += 1;
  console.log("   ✗ " + s);
}

//  ── LA PHOTO, SUR DEMANDE ───────────────────────────────────────────
//
//  Les deux états, parce que c'est là tout le sujet du 7 décembre : ce
//  qu'on voit par défaut, et ce qu'on voit quand on le demande. Une
//  seule photo ne dirait pas si la fiche sans image tient debout.
if (Deno.args.includes("--photo")) {
  await p.evaluate(() => {
    for (const d of document.querySelectorAll(".wm-lexique__bascule")) {
      d.removeAttribute("open");
    }
    globalThis.scrollTo(0, 0);
  });
  await p.waitForTimeout(120);
  await p.screenshot({ path: R + "apercu-champions-range.png", fullPage: true });
  await p.evaluate(() => {
    for (const d of document.querySelectorAll(".wm-lexique__bascule")) {
      d.setAttribute("open", "");
    }
  });
  await p.waitForTimeout(200);
  await p.screenshot({ path: R + "apercu-champions-montre.png", fullPage: true });
  console.log("\n   deux photos : apercu-champions-range.png et -montre.png");
}

console.log(
  "\n" + (fautes === 0 ? "TOUT PASSE." : `${fautes} défaut(s).`) +
    `  ${postes.length + lexique.length} caractères pour les deux messages.`,
);
await nav.close();
Deno.exit(fautes === 0 ? 0 : 1);
