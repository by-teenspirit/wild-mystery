// ════════════════════════════════════════════════════════════════════
//  outils/retour-du-labo.mjs — la carte du laboratoire, montée pour de
//  vrai
//
//  COUVRE : src/application/message-de-laboratoire.ts et les règles
//  `.wm-labo__*` de `css/13-composants.css`.
//
//  « Améliore visuellement, affiche le pokémon en question, fais une
//  card comme d'habitude » — 14 décembre, sur /t99#15814.
//
//  ── POURQUOI UN HARNAIS EN PLUS DES ESSAIS ──────────────────────────
//
//  `message-de-laboratoire.test.ts` mesure les MOTS : que la carte dise
//  les phrases de `resurrection.ts` sans en changer une. C'est
//  l'essentiel, et ça se mesure sans navigateur.
//
//  Ce qu'il ne peut pas mesurer, c'est ce qu'elle a demandé : que ça se
//  voie. Un sprite de 96 px déclaré dans la balise et ramené à zéro par
//  `height: auto` de ModernBB, un cadre dont le fond se confond avec la
//  page, une carte qui déborde du sujet au téléphone — tout ça passe au
//  vert dans un essai unitaire.
//
//  ── LE SPRITE EST LE VRAI ───────────────────────────────────────────
//
//  `assets/sprites-figes/forum/345.png`, celui du dépôt. Pas une
//  vignette de 1 × 1 servie à tout ce qui finit par `.png` : c'est le
//  piège que `outils/fossiles.mjs` a documenté le 7 décembre, et qui a
//  caché pendant une semaine une planche sans images.
//
//  CE QUI N'EST PAS MESURÉ ICI, et il faut le dire : la carte telle
//  qu'elle arrive sur le forum dépend aussi de la feuille de ModernBB,
//  qu'on ne sert pas. `height: auto` sur les images d'un message en est
//  la trace — on s'en protège par les attributs `width`/`height`, et on
//  vérifie ici qu'ils sont posés.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import {
  blocMontre,
  blocRefuseMontre,
  redigerLeMessageDuLaboratoire,
} from "../src/application/message-de-laboratoire.ts";
import { annoncer } from "../src/application/annonce.ts";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

//  LES TYPES VIENNENT DU VRAI FICHIER, pas d'une liste écrite ici : si
//  `data/especes-fiches.json` change, ce harnais suit. C'est la règle
//  de `outils/fossiles.mjs`, qui prend ses numéros dans
//  `data/fossiles.json` pour la même raison.
const TYPES_DE_LILIA = JSON.parse(lire("data/especes-fiches.json")).fiches["345"].types;

//  LA RACINE DU HARNAIS, interceptée plus bas. Celle de production est
//  `by-teenspirit.github.io`, que ce conteneur n'atteint pas.
const RACINE = "https://exemple.test/depot/";

//  LILIA, 345, DU FOSSILE RACINE : le réveil qu'elle a posté sur
//  /t99#15814, et celui qui a demandé cette carte.
const LILIA = {
  pseudo: "Jake Dalziel",
  fossile: "Fossile Racine",
  espece: "Lilia",
  especeId: 345,
  niveau: 5,
  sexe: "m",
  chromatique: false,
  ou: "equipe",
  //  CE QUE LA BULLE AJOUTE — « tu peux mettre une infobulle au
  //  pokémon qu'on récupère ? », 14 décembre. Les vrais types de Lilia,
  //  relevés dans `data/especes-fiches.json` plus bas.
  talent: "Succion",
  types: TYPES_DE_LILIA,
};

//  UN SECOND, pour le panier à plusieurs : Anorith, 347.
const ANORITH = {
  ...LILIA,
  fossile: "Fossile Griffe",
  espece: "Anorith",
  especeId: 347,
  ou: "boite",
};

const ENTETE = annoncer("laboratoire", "le laboratoire a terminé.");

/*  ── LE TÉMOIN, ET POURQUOI IL EST LÀ ──────────────────────────────

    Sans lui, ce harnais passait au vert sur un cadre SANS FOND. Le
    contrôle comparait le fond du cadre à celui de la page — mais
    `.wm-combat` porte déjà `--wm-fond-surface` à la base, donc un
    laboratoire qui n'ajouterait rien garderait quand même un fond
    différent de la page, et le contrôle ne verrait rien.

    C'EST LE DÉFAUT DU 11 DÉCEMBRE, MOT POUR MOT : « la fouille gardait
    le fond de surface, c'est-à-dire aucun ». Il a fallu le refaire
    pour s'en souvenir.

    LE TÉMOIN EST UN `.wm-combat` NU, dans la même page, avec la même
    feuille. Comparer à lui, c'est mesurer ce que la VARIANTE ajoute,
    et pas ce que la base donne déjà. */
//  LE NUMÉRO DANS LA CLASSE, COMME SUR LE FORUM. ModernBB écrit
//  « post post--15815 » sur un message publié, et « div.post » tout
//  court sur la prévisualisation et sur la revue du sujet. Les deux ne
//  sont PAS habillés par les mêmes règles : 06-ecrire.css repeint les
//  descendants du second. Un harnais qui sert un div.post nu mesure
//  donc la prévisualisation en croyant mesurer un message — et c'est ce
//  qu'il faisait, ce qui a sorti une infobulle illisible le
//  14 décembre. La revue du sujet est mesurée à part, plus bas.
function page(corps) {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>Ramener un fossile à la vie</title>
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
</head><body id="modernbb"><div id="container">
<div class="post post--15815"><div class="postbody"><div class="content">
${corps}
<div class="wm-combat" id="temoin"><p class="wm-combat__titre">témoin</p></div>
</div></div></div>
</div></body></html>`;
}

const UN = page(
  redigerLeMessageDuLaboratoire(ENTETE, [blocMontre(LILIA, RACINE)], "WM-YWQE-WEL"),
);
const DEUX = page(
  redigerLeMessageDuLaboratoire(
    ENTETE,
    [blocMontre(LILIA, RACINE), blocMontre(ANORITH, RACINE)],
    "WM-ACDE-FGH",
  ),
);
/*  LA REVUE DU SUJET ET LA PRÉVISUALISATION : le même message, dans un
    `div.post` SANS numéro. C'est là que l'infobulle sortait illisible,
    et c'est le seul endroit du forum où ce balisage existe. */
function pageEnRevue(corps) {
  return page(corps).replace('class="post post--15815"', 'class="post"');
}

const REFUS = page(
  redigerLeMessageDuLaboratoire(
    ENTETE,
    [blocRefuseMontre("Vieil Ambre", "Le fossile n'est plus dans ton sac.")],
    "WM-REFU-SEE",
  ),
);

const REVUE = pageEnRevue(
  redigerLeMessageDuLaboratoire(ENTETE, [blocMontre(LILIA, RACINE)], "WM-YWQE-WEL"),
);

let passes = 0;
const soucis = [];
function ok(quoi, vrai, detail) {
  if (vrai) {
    passes += 1;
    console.log(`  ok   ${quoi}`);
  } else {
    soucis.push(quoi);
    console.log(`  NON  ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  }
}

const nav = await ouvrirChromium(chromium);
const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));

/*  ── LES SPRITES SONT SERVIS DEPUIS LE DÉPÔT ───────────────────────

    `route.fulfill` EST ATTENDU. Le 13 décembre, un `fulfill` lancé
    sans `await` dans un corps de bloc a laissé la seconde image
    pendante pendant deux heures de recherche. Ici la fonction est
    `async` et chaque branche rend sa promesse. */
await p.route("**/*", async (r) => {
  const u = r.request().url();
  if (/\/depot\/assets\/sprites-figes\//.test(u)) {
    const nom = u.split("/sprites-figes/")[1];
    try {
      return await r.fulfill({
        contentType: "image/png",
        body: readFileSync(`${R}assets/sprites-figes/${nom}`),
      });
    } catch {
      //  UN SPRITE QUE LE DÉPÔT N'A PAS doit se voir comme un 404, pas
      //  comme une image vide : c'est la différence entre « la règle
      //  est fausse » et « le fichier manque ».
      return await r.fulfill({ status: 404, body: "" });
    }
  }
  if (/jetons\.css$/.test(u)) {
    return await r.fulfill({ contentType: "text/css", body: lire("panneau-admin/jetons.css") });
  }
  if (/wild-mystery\.css$/.test(u)) {
    return await r.fulfill({ contentType: "text/css", body: lire("css/wild-mystery.css") });
  }
  if (/\/un$/.test(u)) {
    return await r.fulfill({ contentType: "text/html; charset=utf-8", body: UN });
  }
  if (/\/deux$/.test(u)) {
    return await r.fulfill({ contentType: "text/html; charset=utf-8", body: DEUX });
  }
  if (/\/refus$/.test(u)) {
    return await r.fulfill({ contentType: "text/html; charset=utf-8", body: REFUS });
  }
  if (/\/revue$/.test(u)) {
    return await r.fulfill({ contentType: "text/html; charset=utf-8", body: REVUE });
  }
  return await r.abort();
});

const releve = () =>
  p.evaluate(() => {
    const vu = (s) => document.querySelector(s);
    const cadre = vu(".wm-combat--laboratoire");
    const img = vu(".wm-labo__sprite");
    const dit = vu(".wm-labo__dit");
    const code = vu(".wm-labo__code");
    const boite = (e) => (e === null ? null : e.getBoundingClientRect());
    const style = (e, prop) => (e === null ? null : getComputedStyle(e)[prop]);
    return {
      cadres: document.querySelectorAll(".wm-combat--laboratoire").length,
      reveils: document.querySelectorAll(".wm-labo__reveil").length,
      images: document.querySelectorAll(".wm-labo__sprite").length,
      chargee: img === null ? null : img.complete && img.naturalWidth > 0,
      source: img === null ? null : img.getAttribute("src"),
      alt: img === null ? null : img.getAttribute("alt"),
      declare: img === null ? null : [img.getAttribute("width"), img.getAttribute("height")],
      imgBoite: boite(img),
      //  ── CE QU'IL FAUT POUR ATTRAPER UN AGRANDISSEMENT ──────────
      //
      //  La taille du FICHIER, pas celle de la boîte. Les 955 sprites
      //  figés sont rognés au contenu : quinze seulement sont carrés,
      //  et ils vont de 29 × 15 à 207 × 185. Une boîte carrée de 96
      //  est donc plus grande que la plupart des fichiers, et c'est
      //  exactement la situation où `contain` souffle l'image.
      naturelle: img === null ? null : [img.naturalWidth, img.naturalHeight],
      ajustement: img === null ? null : getComputedStyle(img).objectFit,
      ditBoite: boite(dit),
      cadreBoite: boite(cadre),
      fondCadre: style(cadre, "backgroundColor"),
      fondPage: getComputedStyle(document.body).backgroundColor,
      fondTemoin: style(vu("#temoin"), "backgroundColor"),
      //  ── LES QUATRE RANGS, 14 DÉCEMBRE AU SOIR ──────────────────
      //
      //  « Félicitations, Anorith rejoint ton équipe ! Et ensuite,
      //  mettre le nom du pokémon, et affiche en dessous, son sexe et
      //  son niveau de manière hiérarchique. »
      //
      //  UNE HIÉRARCHIE SE MESURE EN PIXELS, pas en classes CSS. Un
      //  essai unitaire dit que les quatre `<p>` sont dans l'ordre ;
      //  lui seul peut dire que le nom est plus gros que l'annonce.
      rangs: ["bravo", "identite", "venu"].map((n) => {
        const e = vu(`.wm-labo__${n}`);
        return e === null ? null : {
          n,
          taille: parseFloat(getComputedStyle(e).fontSize),
          encre: getComputedStyle(e).color,
          haut: e.getBoundingClientRect().top,
          texte: e.innerText.replace(/\s+/g, " ").trim(),
        };
      }),
      //  ── LES TROIS MORCEAUX DE LA LIGNE D'IDENTITÉ ─────────────
      //
      //  La variante B les met sur UNE SEULE ligne : ce ne sont plus
      //  trois rangs qu'on compare de haut en bas, mais trois
      //  morceaux d'une même suite. C'est là que l'écart doit se voir,
      //  donc c'est là qu'on mesure.
      trio: ["nom", "sexe", "niveau"].map((n) => {
        const e = vu(`.wm-labo__identite .wm-labo__${n}`);
        return e === null ? null : {
          n,
          taille: parseFloat(getComputedStyle(e).fontSize),
          encre: getComputedStyle(e).color,
          gauche: e.getBoundingClientRect().left,
        };
      }),
      //  LE CODE HORS DU CADRE : on le cherche DANS le cadre, et on
      //  veut ne rien trouver.
      codeDedans: cadre === null ? null : cadre.querySelector(".wm-labo__code") !== null,
      codeExiste: code !== null,
      texte: (vu(".content")?.innerText ?? "").trim(),
      //  AUCUN FILET À GAUCHE NULLE PART — « ne mets pas un border à
      //  gauche. Ne mets ça nulle part, ce n'est pas beau. »
      gauches: [...document.querySelectorAll(".wm-combat--laboratoire *")]
        .map((e) => getComputedStyle(e).borderLeftWidth)
        .filter((w) => w !== "0px"),
      deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });

console.log("── un réveil, en clair ──");
await p.goto("https://exemple.test/un", { waitUntil: "load" });
let r = await releve();

ok("la carte est posée, une seule fois", r.cadres === 1, r.cadres);
ok("le réveil a son bloc", r.reveils === 1, r.reveils);
ok("le sprite est là", r.images === 1, r.images);
ok("et il a chargé pour de vrai", r.chargee === true, { src: r.source, ok: r.chargee });
ok("c'est le sprite de l'espèce du verdict", /\/345\.png$/.test(r.source ?? ""), r.source);
ok("l'alternative porte le nom", r.alt === "Lilia", r.alt);
//  CE CONTRÔLE EST LE SEUL REMPART CONTRE `height: auto` DE MODERNBB :
//  sans les attributs, le texte saute quand l'image arrive.
ok(
  "les dimensions sont déclarées dans la balise",
  r.declare?.[0] === "96" && r.declare?.[1] === "96",
  r.declare,
);
ok(
  "et la boîte mesurée fait bien 96 × 96",
  Math.round(r.imgBoite?.width ?? 0) === 96 && Math.round(r.imgBoite?.height ?? 0) === 96,
  r.imgBoite,
);

/*  ── LE SPRITE NE DOIT JAMAIS ÊTRE AGRANDI (14 décembre, le soir) ──

    « Le sprite est déformé, il est pixellisé. »

    IL L'ÉTAIT, ET CE HARNAIS NE LE VOYAIT PAS. Il vérifiait que la
    boîte faisait 96 × 96 — elle les faisait. Ce qu'il ne regardait
    jamais, c'est la taille du FICHIER posé dedans : Lilia fait 74 × 68,
    Anorith 64 × 37. `object-fit: contain` remplit la boîte, donc il
    soufflait Anorith d'un facteur 1,5, et `image-rendering: pixelated`
    à 1,5 donne des blocs de un et deux pixels en alternance.

    LES DEUX CONTRÔLES SE TIENNENT L'UN L'AUTRE, et c'est voulu :

    — le premier établit que la boîte est PLUS GRANDE que le fichier,
      donc que l'agrandissement est un risque réel et pas une crainte
      théorique. Si quelqu'un ramène un jour la boîte à la taille des
      sprites, ce contrôle tombe et dit que la prémisse a changé ;

    — le second exige `scale-down`, le seul ajustement qui réduit sans
      jamais agrandir. Remettre `contain` le fait tomber.

    UN SEUL DES DEUX NE PROUVERAIT RIEN : exiger `scale-down` sur une
    boîte à la taille du fichier serait une formalité sans objet. */
{
  const [nw, nh] = r.naturelle ?? [0, 0];
  const facteur = Math.min((r.imgBoite?.width ?? 0) / nw, (r.imgBoite?.height ?? 0) / nh);
  ok(
    "la boîte est plus grande que le fichier — l'agrandissement est un vrai risque",
    nw > 0 && nh > 0 && facteur > 1,
    { fichier: r.naturelle, boite: [r.imgBoite?.width, r.imgBoite?.height], facteur },
  );
  ok(
    "donc l'ajustement réduit sans jamais agrandir (`scale-down`, pas `contain`)",
    r.ajustement === "scale-down",
    { ajustement: r.ajustement, auraitSoufle: `× ${facteur.toFixed(2)}` },
  );
}
//  LE SPRITE À GAUCHE, LE TEXTE À CÔTÉ, SUR LA MÊME LIGNE : c'est la
//  différence avec la vignette de la fouille, centrée et seule.
ok(
  "le texte est à côté du sprite, pas dessous",
  (r.ditBoite?.left ?? 0) > (r.imgBoite?.right ?? 1e9) - 2,
  { sprite: r.imgBoite, texte: r.ditBoite },
);
ok(
  "le cadre ne porte pas le fond de la page",
  r.fondCadre !== r.fondPage,
  { cadre: r.fondCadre, page: r.fondPage },
);
//  LA MESURE QUI COMPTE : ce que la VARIANTE ajoute à l'encadré de
//  base. Voir le commentaire du témoin plus haut.
ok(
  "et il se distingue d'un encadré sans variante",
  r.fondCadre !== r.fondTemoin,
  { laboratoire: r.fondCadre, temoin: r.fondTemoin },
);
/*  LE CODE NE S'ÉCRIT PLUS (16 décembre).

    « N'affiche pas le code stp » était un impératif ; je l'avais lu
    comme une constatation, et j'avais répondu en lui ajoutant un cadre
    pour qu'on le voie mieux.

    ON MESURE SON ABSENCE, pas seulement qu'il est hors de l'encadré :
    le contrôle d'avant serait resté vert sur un code posé n'importe où
    dans la page. */
ok("le code ne s'écrit nulle part dans le message", r.codeExiste === false, r.codeExiste);
ok("et pas davantage dans l'encadré", r.codeDedans === false, r.codeDedans);
ok("aucun filet à gauche", r.gauches.length === 0, r.gauches);
ok("rien ne déborde en largeur", r.deborde === false);

/*  ── LA HIÉRARCHIE SE MESURE EN PIXELS ─────────────────────────────

    « Affiche en dessous son sexe et son niveau de manière
    hiérarchique. »

    CE QU'UN ESSAI UNITAIRE NE PEUT PAS DIRE : que le nom est plus gros
    que l'annonce, et les traits plus petits que le nom. Quatre `<p>`
    dans l'ordre avec quatre tailles identiques, c'est une liste, pas
    une hiérarchie — et ça passerait au vert dans `*.test.ts`. */
console.log("\n── les quatre rangs ──");
{
  const [bravo, identite, venu] = r.rangs ?? [];
  ok("les trois rangs sont posés", (r.rangs ?? []).every((x) => x !== null), r.rangs);
  //  VARIANTE B : l'annonce ne nomme plus le pokémon, elle porte un
  //  pronom accordé. Le rang d'identité dit qui, sur une seule ligne.
  ok(
    "l'annonce félicite sans répéter le nom",
    /^Félicitations, il rejoint ton équipe !$/.test(bravo?.texte ?? ""),
    bravo?.texte,
  );
  ok(
    "le rang d'identité tient le nom, le sexe et le niveau",
    /^Lilia ♂ Niv\. 5$/.test(identite?.texte ?? ""),
    identite?.texte,
  );
  ok(
    "la provenance nomme le fossile",
    venu?.texte === "Depuis ton Fossile Racine.",
    venu?.texte,
  );

  /*  ── LA HIÉRARCHIE SE MESURE DANS LA LIGNE, PAS ENTRE LES RANGS ──

      La variante B met le nom, le sexe et le niveau sur UNE SEULE
      ligne. Les trois tailles ne sont donc plus trois rangs empilés
      qu'on compare de haut en bas : ce sont trois morceaux d'une même
      suite, et c'est là que l'écart doit se voir.

      ON MESURE DONC LES TROIS `<span>` directement. Un essai unitaire
      dit qu'ils sont dans l'ordre ; lui seul peut dire que le nom
      l'emporte sur le niveau. */
  const trio = Object.fromEntries((r.trio ?? []).filter(Boolean).map((x) => [x.n, x]));

  //  L'ÉCART DOIT SE VOIR SANS COMPARER : on exige un tiers de plus,
  //  pas un pixel de plus. Deux morceaux à 13,5 et 14 px se liraient
  //  comme un seul.
  ok(
    "le nom l'emporte nettement sur l'annonce",
    (trio.nom?.taille ?? 0) >= (bravo?.taille ?? 0) * 1.33,
    { annonce: bravo?.taille, nom: trio.nom?.taille },
  );
  ok(
    "et le niveau se range nettement sous le nom",
    (trio.niveau?.taille ?? 1e9) <= (trio.nom?.taille ?? 0) * 0.7,
    { nom: trio.nom?.taille, niveau: trio.niveau?.taille },
  );
  //  LE SIGNE DU SEXE TIENT LE MILIEU : plus petit, il disparaît à côté
  //  du nom ; plus gros, il se lit avant lui.
  ok(
    "le signe du sexe tient entre les deux",
    (trio.sexe?.taille ?? 0) < (trio.nom?.taille ?? 0) &&
      (trio.sexe?.taille ?? 0) > (trio.niveau?.taille ?? 1e9),
    { nom: trio.nom?.taille, sexe: trio.sexe?.taille, niveau: trio.niveau?.taille },
  );
  //  ET ILS SE SUIVENT DE GAUCHE À DROITE, dans l'ordre demandé —
  //  « son sexe et son niveau », après le nom.
  ok(
    "le nom, puis le sexe, puis le niveau",
    (trio.nom?.gauche ?? 0) < (trio.sexe?.gauche ?? 0) &&
      (trio.sexe?.gauche ?? 0) < (trio.niveau?.gauche ?? 0),
    { nom: trio.nom?.gauche, sexe: trio.sexe?.gauche, niveau: trio.niveau?.gauche },
  );
  ok(
    "la provenance est le rang le plus discret",
    (venu?.taille ?? 1e9) <= (trio.niveau?.taille ?? 0),
    { niveau: trio.niveau?.taille, provenance: venu?.taille },
  );
  ok(
    "les trois rangs s'empilent de haut en bas",
    (bravo?.haut ?? 0) < (identite?.haut ?? 0) && (identite?.haut ?? 0) < (venu?.haut ?? 0),
    (r.rangs ?? []).map((x) => [x?.n, Math.round(x?.haut ?? -1)]),
  );
  //  L'ANNONCE PREND L'ACCENT, LE NOM PREND L'ENCRE : deux morceaux de
  //  la même couleur à deux tailles, c'est un titre et son sous-titre ;
  //  ce qu'on veut, c'est une phrase et une étiquette.
  ok("l'annonce et le nom n'ont pas la même encre", bravo?.encre !== trio.nom?.encre, {
    annonce: bravo?.encre,
    nom: trio.nom?.encre,
  });
}

//  ── LA BULLE S'OUVRE SANS JAVASCRIPT ──────────────────────────────
//
//  C'est tout l'intérêt de la mesurer ici : un essai unitaire dit que
//  le balisage est là, pas qu'elle apparaît. Et elle doit apparaître
//  DES DEUX FAÇONS — au survol et au clavier —, parce qu'un message
//  posé dans un sujet n'a personne pour l'animer après coup.
console.log("\n── l'infobulle ──");
{
  const avant = await p.evaluate(() => {
    const b = document.querySelector(".wm-labo__vignette .wm-infobulle");
    return b === null ? null : {
      visibilite: getComputedStyle(b).visibility,
      opacite: getComputedStyle(b).opacity,
      texte: b.textContent.replace(/\s+/g, " ").trim(),
    };
  });
  ok("la bulle est dans la page", avant !== null);
  ok("mais fermée au repos", avant?.visibilite === "hidden", avant);
  ok(
    "elle porte le talent et les types",
    (avant?.texte ?? "").includes("Succion") &&
      TYPES_DE_LILIA.every((t) => (avant?.texte ?? "").toLowerCase().includes(t)),
    avant?.texte,
  );

  await p.hover(".wm-labo__vignette");
  await p.waitForTimeout(200);
  const survol = await p.evaluate(() => {
    const b = document.querySelector(".wm-labo__vignette .wm-infobulle");
    const r = b.getBoundingClientRect();
    const sprite = document.querySelector(".wm-labo__sprite").getBoundingClientRect();
    return {
      visibilite: getComputedStyle(b).visibility,
      opacite: Number(getComputedStyle(b).opacity),
      boite: { w: r.width, h: r.height, bas: r.bottom, gauche: r.left, droite: r.right },
      auDessus: r.bottom <= sprite.top + 1,
      dansLaPage: r.left >= 0 && r.right <= window.innerWidth,
    };
  });
  ok("elle s'ouvre au survol", survol.visibilite === "visible" && survol.opacite > 0.9, survol);
  ok("elle a une taille", survol.boite.w > 60 && survol.boite.h > 20, survol.boite);
  //  AU-DESSUS DU SPRITE, pas par-dessus : sinon elle cache ce qu'elle
  //  décrit.
  ok("au-dessus du sprite", survol.auDessus === true, survol);
  ok("et elle ne sort pas de la page", survol.dansLaPage === true, survol.boite);

  //  AU CLAVIER AUSSI. On quitte le survol avant, sinon on mesurerait
  //  encore `:hover`.
  await p.mouse.move(0, 0);
  await p.waitForTimeout(200);
  const apresSurvol = await p.evaluate(() =>
    getComputedStyle(document.querySelector(".wm-labo__vignette .wm-infobulle")).visibility
  );
  ok("elle se referme quand on s'en va", apresSurvol === "hidden", apresSurvol);

  await p.focus(".wm-labo__vignette");
  await p.waitForTimeout(200);
  const clavier = await p.evaluate(() =>
    getComputedStyle(document.querySelector(".wm-labo__vignette .wm-infobulle")).visibility
  );
  ok("elle s'ouvre au clavier", clavier === "visible", clavier);
}

/*  ── LE CONTRASTE DE LA BULLE, ET POURQUOI IL EST MESURÉ ICI ───────

    La bulle a son fond à elle — vert foncé — et son texte clair. Les
    deux viennent de jetons, donc « ça devrait aller ». Ça n'allait
    pas : une règle de `06-ecrire.css` repeignait les descendants d'un
    message en `color: inherit` avec une spécificité supérieure, et la
    bulle sortait en brun sur vert. Le job « Contraste des pages » du
    CI ne la voit pas : il mesure des pages, et cette bulle n'existe
    que dans un message, au survol.

    LE SEUIL EST CELUI DE LA MAISON, 4,5 pour du texte courant. */
function luminance([r, v, b]) {
  const c = [r, v, b].map((x) => {
    const n = x / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contraste(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
const enRvb = (s) => (s.match(/\d+(\.\d+)?/g) ?? []).slice(0, 3).map(Number);

async function mesurerLeContraste(ou) {
  const lu = await p.evaluate(() => {
    const b = document.querySelector(".wm-infobulle");
    if (b === null) return null;
    const fond = getComputedStyle(b).backgroundColor;
    const part = (s) => {
      const e = b.querySelector(s);
      return e === null ? null : getComputedStyle(e).color;
    };
    return {
      fond,
      bulle: getComputedStyle(b).color,
      nom: part(".wm-infobulle__nom"),
      talent: part(".wm-infobulle__talent"),
      type: part(".wm-infobulle__type"),
    };
  });
  ok(`${ou} : la bulle est là`, lu !== null);
  if (lu === null) return;
  const f = enRvb(lu.fond);
  for (const [quoi, couleur] of Object.entries(lu)) {
    if (quoi === "fond" || couleur === null) continue;
    const r = contraste(f, enRvb(couleur));
    ok(
      `${ou} : ${quoi} se lit sur le fond (${r.toFixed(2)})`,
      r >= 4.5,
      { fond: lu.fond, texte: couleur, rapport: Number(r.toFixed(2)) },
    );
  }
}

console.log("\n── le contraste de la bulle ──");
await p.goto("https://exemple.test/un", { waitUntil: "load" });
await mesurerLeContraste("message publié");
//  LA REVUE DU SUJET : même message, `div.post` sans numéro. C'est le
//  cas qui était cassé.
await p.goto("https://exemple.test/revue", { waitUntil: "load" });
await mesurerLeContraste("revue du sujet");

console.log("\n── deux réveils dans un panier ──");
await p.goto("https://exemple.test/deux", { waitUntil: "load" });
{
  const d = await releve();
  ok("les deux blocs sont là", d.reveils === 2, d.reveils);
  ok("dans un seul encadré", d.cadres === 1, d.cadres);
  const filet = await p.evaluate(() => {
    const seconds = document.querySelectorAll(".wm-labo__reveil");
    const s = getComputedStyle(seconds[1]);
    const premier = getComputedStyle(seconds[0]);
    return { second: s.borderTopWidth, premier: premier.borderTopWidth };
  });
  //  LE FILET SÉPARE, IL N'ENCADRE PAS : sur le premier bloc il ferait
  //  un trait juste sous le surtitre.
  ok("un filet entre les deux blocs", filet.second !== "0px", filet);
  ok("et pas au-dessus du premier", filet.premier === "0px", filet);
  ok("rien ne déborde", d.deborde === false);
}

console.log("\n── un refus ──");
await p.goto("https://exemple.test/refus", { waitUntil: "load" });
{
  const f = await releve();
  ok("le refus n'a pas de sprite", f.images === 0, f.images);
  ok("mais il a son encadré", f.cadres === 1, f.cadres);
  ok(
    "et il dit ce que la base a répondu",
    f.texte.includes("Le fossile n'est plus dans ton sac."),
    f.texte.slice(0, 200),
  );
}

console.log("\n── au téléphone, 320 px ──");
await p.setViewportSize({ width: 320, height: 900 });
await p.goto("https://exemple.test/deux", { waitUntil: "load" });
{
  const t = await releve();
  ok("rien ne déborde du sujet", t.deborde === false);
  //  LE SPRITE REND DE LA PLACE AU TEXTE sous 420 px.
  ok(
    "le sprite est descendu à 72 px",
    Math.round(t.imgBoite?.width ?? 0) === 72,
    t.imgBoite,
  );
  //  ── CE SEUIL A SERVI, ET IL N'A PAS ÉTÉ BAISSÉ ──────────────────
  //
  //  À 320 px, le sprite en ligne laissait 146 px au texte. Le CSS est
  //  passé en colonne ; le chiffre attendu est celui de la largeur
  //  utile du message, pas celui qu'on mesurait.
  ok(
    "et le texte reprend toute la largeur",
    (t.ditBoite?.width ?? 0) > 200,
    t.ditBoite,
  );
  //  EMPILÉ, DONC : le texte commence sous le sprite, pas à côté.
  ok(
    "le texte passe sous le sprite",
    (t.ditBoite?.top ?? 0) >= (t.imgBoite?.bottom ?? 1e9) - 2,
    { sprite: t.imgBoite, texte: t.ditBoite },
  );
  ok("le cadre tient dans la largeur", (t.cadreBoite?.width ?? 1e9) <= 320, t.cadreBoite);
}

console.log("\n── le thème sombre ──");
await p.setViewportSize({ width: 1280, height: 900 });
await p.goto("https://exemple.test/un", { waitUntil: "load" });
{
  const clair = await releve();
  //  LA CLASSE EST SUR LE CORPS, pas un attribut sur `html` : c'est
  //  l'erreur qu'on a faite une fois, et le thème ne s'appliquait pas.
  await p.evaluate(() => document.body.classList.add("wm-sombre"));
  await p.waitForTimeout(60);
  const sombre = await releve();
  ok(
    "le fond du cadre change en sombre",
    sombre.fondCadre !== clair.fondCadre,
    { clair: clair.fondCadre, sombre: sombre.fondCadre },
  );
  ok(
    "le cadre ne prend pas le fond de la page en sombre",
    sombre.fondCadre !== sombre.fondPage,
    { cadre: sombre.fondCadre, page: sombre.fondPage },
  );
  ok(
    "et il se distingue encore du témoin en sombre",
    sombre.fondCadre !== sombre.fondTemoin,
    { laboratoire: sombre.fondCadre, temoin: sombre.fondTemoin },
  );
  //  `encreQuoi` VISAIT `.wm-labo__quoi`, QUI A QUITTÉ LE RÉVEIL le
  //  14 décembre au soir — il ne reste que dans les refus. Le contrôle
  //  visait donc `null !== null` et passait au vert sur un thème sombre
  //  qui n'aurait repeint aucun texte. C'est le NOM qu'on mesure
  //  maintenant : le rang le plus gros, celui qu'on verrait en premier
  //  s'il restait noir sur fond nuit.
  //  LE NOM A QUITTÉ `rangs` POUR `trio` avec la variante B : il n'est
  //  plus un rang, il est un morceau de la ligne d'identité. Le
  //  contrôle visait donc `null !== null` et serait repassé au vert
  //  sur un thème sombre qui n'aurait repeint aucun texte — la même
  //  panne silencieuse que `encreQuoi` deux jours plus tôt.
  const encre = (etat) => etat.trio?.find((x) => x?.n === "nom")?.encre ?? null;
  ok(
    "et l'encre du nom change aussi",
    encre(sombre) !== null && encre(sombre) !== encre(clair),
    { clair: encre(clair), sombre: encre(sombre) },
  );
  ok("le sprite a toujours chargé", sombre.chargee === true);
}

if (Deno.args.includes("--photo")) {
  await p.goto("https://exemple.test/deux", { waitUntil: "load" });
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await p.waitForTimeout(80);
    await p.screenshot({ path: `${R}apercu-retour-du-labo-${theme}.png`, fullPage: true });
    console.log(`photo : apercu-retour-du-labo-${theme}.png`);
  }
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
