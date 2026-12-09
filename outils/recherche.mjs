// ════════════════════════════════════════════════════════════════════
//  outils/recherche.mjs — la page des résultats de recherche, dans un
//  vrai navigateur.
//
//  COUVRE : css/29-recherche.css
//
//      deno run -A outils/recherche.mjs
//      deno run -A outils/recherche.mjs --photo
//
//  ── CE QU'IL ÉPROUVE, ET POURQUOI DEUX LISTES ─────────────────────
//
//  La demande portait autant sur ce qu'il faut corriger que sur ce
//  qu'il ne faut PAS casser : « comment on pourrait faire sans venir
//  toucher aux catégories / liste des forums ? ». La page montée ici
//  porte donc LES DEUX listes côte à côte — celle de la recherche,
//  marquée `.search`, et celle d'un forum ordinaire qui ne l'est pas.
//  Chaque correction est vérifiée d'un côté ET son absence de l'autre.
//
//  Le balisage vient d'un relevé fait le 13 novembre dans le
//  navigateur de Callista, sur la vraie page : la page est derrière la
//  connexion, et on ne s'y connecte pas d'ici. Les mesures d'origine
//  qui ont servi à écrire la feuille sont dans son en-tête.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";

//  `CHROME` D'ABORD, comme `combat.mjs` et `arenes.mjs` : les deux
//  chemins en dur valent pour le CI, et pas pour une machine où
//  Playwright est posé ailleurs. Sans ça, le harnais tombe sur le
//  navigateur par défaut de Playwright — qui n'est pas installé — et
//  l'erreur parle d'un `headless_shell` qu'on n'a jamais demandé.
const CHROME = [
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
const lire = (c) => readFileSync(R + c, "utf8");

/** Une ligne de liste de sujets, telle que Forumactif l'écrit.
 *
 *  ── LE TITRE EST UN `h2` DANS UN `div`, ET ÇA COMPTE ──────────────
 *
 *  Le gabarit disait `<a class="topic-title">` directement dans le
 *  conteneur. Relevé le 3 décembre sur la vraie page : c'est
 *  `<div class="topic-title-container"><h2 class="topic-title">
 *  <a class="topictitle">`. Un harnais qui monte un balisage plus
 *  simple que le vrai éprouve des sélecteurs qui ne toucheront rien.
 *
 *  `marque` reproduit les deux choses que ModernBB glisse DEVANT le
 *  titre et qui le poussaient à droite : `"epingle"` pour le
 *  `<strong>Annonce:</strong>` d'un sujet épinglé, `"fleche"` pour la
 *  petite icône « Vous avez posté dans ce sujet », `"les-deux"` pour
 *  les deux. */
const ligne = (n, titre, vues, reponses, marque = "") => `
  <li class="row row${n % 2 === 0 ? 2 : 1}" data-wm-etat="lu">
    <dl class="icon">
      <span class="wm-pastille"></span>
      <dd class="dterm">
        <div class="topic-title-container">
          ${
  marque === "fleche" || marque === "les-deux"
    ? '<img src="data:image/gif;base64,R0lGODlhCwALAIAAAAAAAP///yH5BAEAAAEALAAAAAALAAsAAAIPjI+py+0Po5y02ouz3rwAADs=" alt="Vous avez posté dans ce sujet." title="Vous avez posté dans ce sujet.">'
    : ""
}
          ${marque === "epingle" || marque === "les-deux" ? "<strong>Annonce:</strong>" : ""}
          <h2 class="topic-title"><a class="topictitle" href="/t${n}-x">${titre}</a></h2>
        </div>
        <span class="topic-author"><a href="/u1">Maître du Jeu</a></span>
      </dd>
      <dd class="posts">${reponses}</dd>
      <dd class="views">${vues}</dd>
      <dd class="lastpost"><span><a href="/t${n}-x">Hier à 17:54</a></span></dd>
    </dl>
  </li>`;

const entete = `
  <ul class="topiclist topics">
    <li class="header">
      <dl class="icon">
        <dt><div class="list-inner">Sujets</div></dt>
        <dd class="posts">Réponses</dd>
        <dd class="views">Vues</dd>
        <dd class="lastpost"><span>Derniers Messages</span></dd>
      </dl>
    </li>
  </ul>`;

const PAGE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>- Rechercher</title>
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
</head><body><div id="modernbb"><div class="wrap">

<!-- LA PAGE DE RECHERCHE : un en-tête seul, puis la liste marquée -->
<div class="forabg" id="recherche">
  ${entete}
  <ul class="topiclist topics search">
    ${ligne(1, "Un sujet sans réponse au titre un peu long", 8, 0)}
    ${ligne(2, "Un autre", 142, 1)}
    ${ligne(4, "Un sujet épinglé", 9, 0, "epingle")}
    ${ligne(5, "Un sujet où j'ai posté", 17, 3, "fleche")}
    ${ligne(6, "Épinglé, et j'y ai posté", 11, 2, "les-deux")}
  </ul>
</div>

<!-- UNE LISTE DE FORUM ORDINAIRE : rien ne doit lui arriver -->
<div class="forabg" id="forum">
  ${entete}
  <ul class="topiclist topics">
    ${ligne(3, "Un sujet de forum", 51, 12)}
  </ul>
</div>

</div></div></body></html>`;

let passes = 0;
const soucis = [];
function ok(quoi, vrai, detail) {
  if (vrai) {
    passes += 1;
    console.log(`  ok   ${quoi}`);
  } else {
    soucis.push(quoi);
    console.log(
      `  NON  ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`,
    );
  }
}

const nav = await chromium.launch(CHROME === undefined ? {} : { executablePath: CHROME });
const p = await nav.newPage({ viewport: { width: 1280, height: 1000 } });
await p.route("**/*", (r) => {
  const u = r.request().url();
  if (/\/recherche$/.test(u)) {
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
  }
  if (/jetons\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("panneau-admin/jetons.css") });
  }
  if (/wild-mystery\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("css/wild-mystery.css") });
  }
  return r.fulfill({ status: 404, body: "" });
});
await p.goto("https://exemple.test/recherche", { waitUntil: "load" });
await p.waitForTimeout(150);

const vu = await p.evaluate(() => {
  const g = (s) => document.querySelector(s);
  const bord = (e) => {
    const b = e.getBoundingClientRect();
    return { g: Math.round(b.left), d: Math.round(b.right), h: Math.round(b.height) };
  };
  const mesurer = (ou) => {
    const dl = g(`${ou} li.row dl.icon`);
    const ligneLi = g(`${ou} li.row`);
    //  L'ICÔNE D'ÉTAT EST UN VRAI ÉLÉMENT, PLUS UN `::before`.
    //
    //  Jusqu'au 9 décembre c'était un rond dessiné en CSS, et ce
    //  harnais mesurait son pseudo-élément. « Il faut enlever ça et
    //  afficher la bonne image » : le rond est parti, et c'est
    //  maintenant `.wm-pastille` — un `<span>` où les modules posent
    //  l'image servie par Forumactif.
    //
    //  Le pseudo-élément n'existant plus, `getComputedStyle` rendait
    //  `width: auto` : la mesure valait `NaN`, et `NaN < 30` est faux,
    //  donc le harnais criait sur une page correcte. On mesure
    //  désormais la boîte réelle, ce qui est aussi plus honnête — un
    //  rond dessiné pouvait mentir sur sa taille, une image non.
    const pastille = ligneLi.querySelector(".wm-pastille");
    const gauche = bord(pastille).g;
    const droite = bord(pastille).d;
    const titre = g(`${ou} li.row .topic-title`);
    const posts = g(`${ou} li.row dd.posts`);
    const views = g(`${ou} li.row dd.views`);
    const tete = g(`${ou} li.header`);
    return {
      //  L'ÉCART QU'ELLE A VU : de la fin de l'icône au début du titre.
      ecartIconeTitre: Math.round(bord(titre).g - droite),
      //  De quoi lire un échec sans relancer : où est chaque pièce.
      ou: {
        dl: bord(dl).g,
        icone: [gauche, droite],
        titre: bord(titre).g,
        rembourrage: getComputedStyle(dl).paddingLeft,
        gouttiere: getComputedStyle(dl).columnGap,
        colonne1: getComputedStyle(dl).gridTemplateColumns.split(" ")[0],
      },
      enTeteVisible: tete !== null && tete.getBoundingClientRect().height > 0,
      etiquettes: [
        getComputedStyle(posts, "::before").content,
        getComputedStyle(views, "::before").content,
      ],
      //  Le mot doit être AVANT le chiffre, et sur la même ligne.
      memeLigne: Math.abs(bord(posts).h - bord(views).h) < 40,
      //  L'icône ne doit pas non plus être collée au bord de la ligne :
      //  48 px lui sont réservés, elle se pose au milieu.
      ecartIconeBord: Math.round(gauche - bord(ligneLi).g),
      //  Un chiffre avec son étiquette dans une colonne de 104 px se
      //  fait rogner sans rien dire : on compare les deux largeurs.
      rognes: [posts, views].filter((d) => d.scrollWidth > d.clientWidth + 1).length,
      policeTitre: getComputedStyle(titre).fontFamily,
      hauteurLigne: bord(g(`${ou} li.row`)).h,
      colonnes: getComputedStyle(dl).gridTemplateColumns,
      //  Les deux chiffres restent lisibles et à leur place.
      chiffres: [posts.textContent.trim(), views.textContent.trim()],
    };
  };
  /** Ce que le 3 décembre a demandé : la hauteur des lignes, et le
   *  bord d'où partent les titres. */
  const lignes = (ou) => {
    const rangs = [...document.querySelectorAll(`${ou} li.row`)];
    return {
      combien: rangs.length,
      hauteurs: [
        ...new Set(
          rangs.map((li) =>
            Math.round(li.querySelector("dl.icon").getBoundingClientRect().height)
          ),
        ),
      ].sort((a, b) => a - b),
      //  UN SEUL BORD, et c'est tout l'objet de la correction : l'œil
      //  suit ce bord quand il descend une liste.
      bords: [
        ...new Set(
          rangs.map((li) =>
            Math.round(li.querySelector(".topic-title").getBoundingClientRect().left)
          ),
        ),
      ],
      //  L'étiquette d'un sujet épinglé est-elle habillée ?
      etiquette: (() => {
        const s = document.querySelector(`${ou} li.row .topic-title-container > strong`);
        if (s === null) return null;
        const g = getComputedStyle(s);
        return { transform: g.textTransform, taille: g.fontSize, fond: g.backgroundColor };
      })(),
      //  Rien ne doit être coupé par la hauteur fixe qu'on retire.
      coupes: rangs.filter((li) => {
        const d = li.querySelector("dd.dterm");
        return d.scrollHeight > d.clientHeight + 1;
      }).length,
      //  DE QUOI LIRE UN ÉCHEC SANS RELANCER : si une ligne est trop
      //  haute, c'est l'une de ses cellules qui la tire, et on veut
      //  savoir laquelle sans remonter le harnais.
      cellules: rangs.map((li) => {
        const dl = li.querySelector("dl.icon");
        const h = (s) => {
          const e = li.querySelector(s);
          return e === null ? null : Math.round(e.getBoundingClientRect().height);
        };
        return {
          ligne: Math.round(dl.getBoundingClientRect().height),
          rangees: getComputedStyle(dl).gridTemplateRows,
          dterm: h("dd.dterm"),
          titre: h(".topic-title-container"),
          auteur: h(".topic-author"),
          dernier: h("dd.lastpost"),
        };
      }),
    };
  };

  return {
    recherche: mesurer("#recherche"),
    forum: mesurer("#forum"),
    lignesRecherche: lignes("#recherche"),
    lignesForum: lignes("#forum"),
    deborde: [...document.querySelectorAll("#modernbb *")]
      .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .length,
  };
});

console.log("\n── la page des résultats ──");
//  « L'icône à gauche est très loin du titre » : cent pixels mesurés
//  sur la vraie page, le 13 novembre.
ok(
  "l'icône n'est plus loin du titre",
  vu.recherche.ecartIconeTitre < 30,
  { ecart: vu.recherche.ecartIconeTitre, ...vu.recherche.ou },
);
//  LE SEUIL A CHANGÉ AVEC LA PASTILLE, ET VOICI POURQUOI.
//
//  Quatorze pixels, c'était la marge d'un rond DESSINÉ de quelques
//  pixels perdu au milieu des 48 qui lui sont réservés. L'image servie
//  par Forumactif en fait 42 dans son cadre : elle occupe la bande,
//  elle ne flotte plus dedans. Exiger 14 reviendrait à exiger une
//  bande de 70 px — c'est-à-dire à refuser l'image qu'elle a demandée.
//
//  Ce qu'on garde, c'est la règle derrière le chiffre : la pastille ne
//  touche NI le bord de la ligne NI le titre. Les deux côtés sont donc
//  mesurés maintenant, là où l'ancien essai n'en voyait qu'un.
ok(
  "et elle garde un filet de marge des deux côtés",
  vu.recherche.ecartIconeBord >= 4 && vu.recherche.ecartIconeTitre >= 4,
  {
    bord: vu.recherche.ecartIconeBord,
    titre: vu.recherche.ecartIconeTitre,
    ...vu.recherche.ou,
  },
);
//  « Des colonnes sujets et vues tout en haut mais ça ne correspond à
//  rien » : l'en-tête vit dans une seconde liste et ne tombe en face
//  de rien.
ok(
  "l'en-tête qui n'annonçait rien a disparu",
  !vu.recherche.enTeteVisible,
  vu.recherche,
);
//  « On a le chiffre tout seul, sans le mot à côté. »
ok(
  "les deux chiffres portent leur mot",
  vu.recherche.etiquettes[0] === '"Réponses"' &&
    vu.recherche.etiquettes[1] === '"Vues"',
  vu.recherche.etiquettes,
);
ok(
  "et les chiffres eux-mêmes sont toujours là",
  JSON.stringify(vu.recherche.chiffres) === JSON.stringify(["0", "8"]),
  vu.recherche.chiffres,
);
ok(
  "et ni le mot ni le chiffre ne sont rognés",
  vu.recherche.rognes === 0,
  vu.recherche.rognes,
);
ok(
  "le titre porte la police du forum, plus celle de ModernBB",
  vu.recherche.policeTitre.includes("Fraunces"),
  vu.recherche.policeTitre,
);

//  ── CE QUE LE 3 DÉCEMBRE A DEMANDÉ ────────────────────────────────
//
//  « Y'a trop d'espace, en haut et en bas de chaque sujet. » Mesuré
//  sur `unanswered` : cinquante lignes de 150 px exactement, pour un
//  titre de 18 — la géométrie des cartes de catégorie, appliquée à des
//  lignes qui ne portent ni description, ni sous-forums, ni avatar.
console.log("\n── la hauteur des lignes, et le bord des titres ──");
//
//  ── ON MESURE LE MÉCANISME, PAS UN NOMBRE DE PIXELS ───────────────
//
//  Sur le forum servi, la ligne est passée de 150 à 68 — relevé dans
//  Chrome sur les cinquante lignes de `unanswered`, le 3 décembre. Ici
//  elle sort plus haute : cette page ne charge QUE nos feuilles, et
//  les compteurs n'héritent pas des mêmes tailles que sur le forum.
//  Exiger 68 ici éprouverait la fidélité du gabarit, pas la feuille.
//
//  CE QUI SE MESURE DONC : que les rangées ne soient plus FIXES — la
//  cause exacte des 150 px — et que la ligne ne dépasse pas son
//  contenu de plus que son rembourrage. Les deux tiennent quelle que
//  soit la taille du texte autour.
ok(
  "les rangées ne sont plus fixées à 52 px, elles mesurent leur contenu",
  vu.lignesRecherche.cellules.every((c) => !/^52px 52px$/.test(c.rangees)),
  vu.lignesRecherche.cellules.map((c) => c.rangees),
);
//  ET LA COMPARAISON QUI DIT TOUT : la MÊME ligne, le même balisage,
//  le même texte, montée dans la liste d'un forum ordinaire — qui
//  garde la géométrie des cartes de catégorie — et dans celle de la
//  recherche. L'écart entre les deux EST la correction.
ok(
  "la même ligne est nettement plus basse qu'en liste ordinaire",
  vu.lignesForum.hauteurs[0] - vu.lignesRecherche.hauteurs[0] >= 40,
  { forum: vu.lignesForum.hauteurs, recherche: vu.lignesRecherche.hauteurs },
);
//  LES LIGNES ÉPINGLÉES SONT PLUS HAUTES, ET C'EST VOULU : leur
//  étiquette prend sa propre ligne, pour que le titre parte du même
//  bord que les autres. UNE LIGNE DE PLUS, PAS DAVANTAGE.
ok(
  "une ligne épinglée ne coûte qu'une ligne de plus",
  vu.lignesRecherche.hauteurs.length <= 2 &&
    vu.lignesRecherche.hauteurs[vu.lignesRecherche.hauteurs.length - 1] -
          vu.lignesRecherche.hauteurs[0] <= 28,
  vu.lignesRecherche.hauteurs,
);
//  « Les sujets ne sont pas alignés », 28 octobre, sur l'autre liste.
//  Ici : cinq abscisses de titre mesurées sur la vraie page, 98 px
//  entre la première et la dernière.
ok(
  "les cinq lignes font partir leur titre du MÊME bord",
  vu.lignesRecherche.bords.length === 1,
  vu.lignesRecherche.bords,
);
ok(
  "l'étiquette d'un sujet épinglé est habillée, pas en gras nu",
  vu.lignesRecherche.etiquette !== null &&
    vu.lignesRecherche.etiquette.transform === "uppercase" &&
    vu.lignesRecherche.etiquette.fond !== "rgba(0, 0, 0, 0)",
  vu.lignesRecherche.etiquette,
);
//  RIEN N'EST COUPÉ : des rangées qui mesurent leur contenu ne peuvent
//  plus rogner un titre, et c'est ce qu'on vérifie plutôt que de le
//  supposer.
ok(
  "et rien n'est coupé par la nouvelle hauteur",
  vu.lignesRecherche.coupes === 0,
  vu.lignesRecherche.coupes,
);

console.log("\n── et la liste d'un forum ne bouge pas ──");
//  C'EST LA MOITIÉ DE LA DEMANDE : « sans venir toucher aux
//  catégories / liste des forums ». Chaque correction est vérifiée ici
//  EN NÉGATIF — si l'une d'elles débordait, ce bloc le dirait.
ok(
  "son en-tête est toujours là",
  vu.forum.enTeteVisible,
  vu.forum,
);
ok(
  "ses chiffres n'ont pas reçu d'étiquette",
  vu.forum.etiquettes.every((c) => c === "none" || c === "normal"),
  vu.forum.etiquettes,
);
ok(
  "et sa grille garde sa première colonne",
  vu.forum.colonnes !== vu.recherche.colonnes &&
    !vu.forum.colonnes.startsWith("0px"),
  { forum: vu.forum.colonnes, recherche: vu.recherche.colonnes },
);

console.log("\n── la page tient ──");
ok("rien ne déborde à 1280", vu.deborde === 0, vu.deborde);
for (const largeur of [900, 760, 390]) {
  await p.setViewportSize({ width: largeur, height: 1000 });
  await p.waitForTimeout(80);
  const trop = await p.evaluate(() =>
    [...document.querySelectorAll("#modernbb *")]
      .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .map((e) => e.className).slice(0, 3)
  );
  ok(`rien ne déborde à ${largeur}`, trop.length === 0, trop);
}
await p.setViewportSize({ width: 1280, height: 1000 });

if (Deno.args.includes("--photo")) {
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate(
      (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
      theme,
    );
    await p.waitForTimeout(80);
    await p.screenshot({ path: `${R}recherche-${theme}.png` });
  }
  console.log("photos : recherche-<thème>.png");
}

await p.close();
await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
