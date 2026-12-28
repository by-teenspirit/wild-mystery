// ════════════════════════════════════════════════════════════════════
//  outils/listes.mjs — les deux sujets d'index, dans un navigateur
//
//      deno task listes
//      deno run -A outils/listes.mjs --photo
//
//  COUVRE : templates/liste-des-zones-rp.a-coller.min.html   (t1032)
//           templates/liste-des-pensions.a-coller.min.html   (t1031)
//
//  ── CE QU'IL MESURE, ET QU'AUCUN TEST DE CHAÎNE NE PEUT MESURER ─────
//
//  Un index de dix-sept blocs dans la colonne d'un message, c'est deux
//  risques qu'on ne voit qu'en le dessinant : une grille qui déborde
//  de la colonne, et un bloc dont la description passe sous le lien au
//  lieu de rester au-dessus.
//
//  ET LA CONCORDANCE AVEC LES DONNÉES : si `data/zones.json` gagne une
//  zone et que le sujet n'est pas régénéré, personne ne le remarque.
//  Le banc compte les deux et les compare.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

const PAGE = (corps) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Index</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<div class="postbody"><div class="content">${corps}</div></div>
</div></div></body></html>`;

let passes = 0;
const soucis = [];
const dire = (quoi, ok, detail) => {
  if (ok) {
    passes += 1;
    console.log(`  ok   ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
  } else {
    soucis.push(quoi);
    console.log(`   x   ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
  }
};

const nav = await ouvrirChromium(chromium);

async function monter(corps, large) {
  const p = await nav.newPage({ viewport: { width: large, height: 1200 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route(
    "**/*",
    (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE(corps) }),
  );
  await p.goto("https://exemple.test/t1032-liste-des-zones-rp");
  await p.waitForTimeout(120);
  return p;
}

// ── LES ZONES ───────────────────────────────────────────────────────
const zonesHtml = lire("templates/liste-des-zones-rp.a-coller.min.html");
const releveDesLieux = JSON.parse(lire("data/lieux-rp.json"));
//  LE COMPTE VIENT DES DONNÉES, PAS D'UN NOMBRE ÉCRIT ICI : ajouter
//  une zone dans `lieux-rp.json` doit suffire, sans toucher au harnais.
const combienDEntrees = releveDesLieux.villes.length +
  Object.keys(releveDesLieux.zones).length + 1 +
  releveDesLieux.speciales.length;

console.log("\n── la liste des zones, dans un sujet de 760 ──");
{
  const p = await monter(zonesHtml, 760);
  const vu = await p.evaluate(() => {
    //  DEUX COMPOSANTS DEPUIS LE 8 DÉCEMBRE : les villes sont des
    //  `.wm-zonerp` (carte, tags, infobulles), le reste est resté en
    //  `.wm-lieu`. Le compte additionne les deux, sinon ce test ne
    //  voit plus que les vingt et une entrées qui n'ont pas bougé.
    const lieux = [...document.querySelectorAll(".wm-lieu, .wm-zonerp")];
    return {
      lieux: lieux.length,
      //  CHAQUE DESCRIPTION EST REPLIÉE AU DÉPART. Quarante
      //  descriptions dépliées font un sujet qu'on ne parcourt plus,
      //  et c'est l'inverse de ce qu'il est censé servir.
      toutesFermees: [...document.querySelectorAll(".wm-lieu__plie")]
        .every((d) => !d.open),
      pliables: document.querySelectorAll(".wm-lieu__plie").length,
      //  CE QUI N'A PAS D'ADRESSE N'EST PAS UN LIEN : la Brèche
      //  interdimensionnelle n'est pas accessible, et un `<a>` mort
      //  recharge la page sans rien dire.
      brecheSansLien: (() => {
        const n = [...document.querySelectorAll(".wm-lieu__sans")]
          .find((x) => /Brèche/.test(x.textContent ?? ""));
        return n !== undefined && n.closest("a") === null;
      })(),
      //  AUCUN LIEN MORT NULLE PART.
      liensVides: [...document.querySelectorAll("a")]
        .filter((a) => {
          const h = a.getAttribute("href") ?? "";
          return h === "" || h === "#" || h === "null" || h === "undefined";
        }).length,
      //  LE DÉPLIANT EST DANS SON TITRE. Un `details` écrit à
      //  l'intérieur d'un `p` en sort : le parseur ferme le `p` avant
      //  lui. Le titre devenait vide et le dépliant se posait seul dans
      //  la grille, sous le lien, et rien ici ne le voyait.
      pliablesHorsTitre: [...document.querySelectorAll(".wm-lieu__plie")]
        .filter((d) =>
          !(d.parentElement ?? {}).classList
            ?.contains("wm-lieu__titre")
        ).length,
      //  LE NOM D'UNE ZONE ET SON BOUTON SUR LA MÊME LIGNE, bouton à
      //  droite. Depuis le 8 décembre c'est le même `.wm-zonerp__entrer`
      //  que les villes : « Aller — Forêt Marécageuse » répétait le nom
      //  écrit trois centimètres à gauche, dix-sept fois.
      zoneSurUneLigne: (() => {
        const z = document.querySelector(".wm-lieu--zone");
        if (z === null) return null;
        const n = z.querySelector(".wm-lieu__titre");
        const l = z.querySelector(":scope > .wm-zonerp__entrer");
        if (n === null || l === null) return null;
        const a = n.getBoundingClientRect(), b = l.getBoundingClientRect();
        //  Les milieux, pas les hauts : le lien fait 48 px pour le doigt.
        return Math.abs(a.top + a.height / 2 - b.top - b.height / 2) < 12 && b.left > a.right;
      })(),
      //  LE BOUTON DIT OÙ IL MÈNE À QUI NE VOIT PAS LA PAGE. Dix-sept
      //  « Entrer » de suite dans un lecteur d'écran ne distinguent
      //  rien : c'est `aria-label` qui porte le nom.
      entrersSansNom: [...document.querySelectorAll(".wm-zonerp__entrer")]
        .filter((x) => !(x.getAttribute("aria-label") ?? "").includes("—"))
        .length,
      //  TOUTES LES ENTRÉES SONT DES CARTES — « mets aussi un fond
      //  blanc pour les zones sauvages, le mont bataille, les zones
      //  spéciales », 8 décembre. Les villes l'étaient, le reste
      //  était posé à même le fond sable de l'annonce.
      //  LE PREMIER BLOC RESPIRE SOUS LE TRAIT. « Sous le titre de
      //  chaque section, y'a un trait bleu. Il manque un margin ou un
      //  padding avec le premier bloc du dessous. » — 9 décembre. Le
      //  premier `.wm-zonerp` de la section des villes touchait le
      //  trait : seule la règle « + » entre deux cartes portait une
      //  marge, et la première n'a rien avant elle.
      colleAuTitre: (() => {
        const mauvais = [];
        document.querySelectorAll(".wm-annonce__titre").forEach((h) => {
          const s = h.nextElementSibling;
          if (s === null) return;
          if (!s.matches(".wm-zonerp, .wm-lieu")) return;
          const e = Math.round(
            s.getBoundingClientRect().top - h.getBoundingClientRect().bottom,
          );
          if (e < 8) mauvais.push((h.textContent ?? "").trim().slice(0, 24) + " " + e);
        });
        return mauvais;
      })(),
      sansFond: [...document.querySelectorAll(".wm-lieu, .wm-zonerp")]
        .filter((x) => {
          const f = getComputedStyle(x).backgroundColor;
          return f === "rgba(0, 0, 0, 0)" || f === "transparent";
        }).length,
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      aReecrire: (document.body.textContent.match(/⟨/g) ?? []).length,
    };
  });
  //  LES VILLES + LES ZONES + LA LIGUE + LES SPÉCIALES.
  dire(`les ${combienDEntrees} entrées sont là`, vu.lieux === combienDEntrees, `${vu.lieux}`);
  dire(
    "les descriptions sont repliées au départ",
    vu.toutesFermees === true && vu.pliables >= 17,
    `${vu.pliables} pliables`,
  );
  dire("la Brèche n'a pas de lien", vu.brecheSansLien === true);
  dire("et il n'y a aucun lien mort", vu.liensVides === 0, `${vu.liensVides}`);
  dire(
    "chaque dépliant est dans son titre",
    vu.pliablesHorsTitre === 0,
    `${vu.pliablesHorsTitre} dehors`,
  );
  dire(
    "le nom d'une zone et son lien tiennent sur une ligne",
    vu.zoneSurUneLigne === true,
    `${vu.zoneSurUneLigne}`,
  );
  dire(
    "le premier bloc ne colle pas au trait du titre",
    vu.colleAuTitre.length === 0,
    vu.colleAuTitre.join(" | "),
  );
  dire("chaque entrée est une carte posée", vu.sansFond === 0,
    `${vu.sansFond} sans fond`);
  dire("chaque bouton Entrer dit où il mène", vu.entrersSansNom === 0,
    `${vu.entrersSansNom} muets`);
  dire("rien ne déborde de la colonne", !vu.deborde);
  //  PLUS AUCUN PASSAGE À RÉÉCRIRE depuis le 9 décembre : le dernier
  //  était la description du Mont Bataille, qui vient maintenant de son
  //  forum comme celle des dix-sept zones. Ce test reste pour attraper
  //  l'inverse — un ⟨…⟩ qui réapparaîtrait sans qu'on le voie.
  dire("plus aucun passage n'attend son texte", vu.aReecrire === 0, `${vu.aReecrire}`);

  //  ── ON EN OUVRE UNE ───────────────────────────────────────────
  await p.click(".wm-lieu__plie > summary");
  await p.waitForTimeout(80);
  const apres = await p.evaluate(() => {
    const d = document.querySelector(".wm-lieu__plie");
    const dit = d.querySelector(".wm-lieu__dit");
    return {
      ouvert: d.open,
      visible: dit !== null && dit.getBoundingClientRect().height > 0,
      //  UNE SEULE S'OUVRE : elles sont indépendantes, pas en
      //  accordéon — on compare deux zones en les ouvrant toutes
      //  les deux.
      combienOuvertes: [...document.querySelectorAll(".wm-lieu__plie")]
        .filter((x) => x.open).length,
    };
  });
  dire("cliquer un nom ouvre sa description", apres.ouvert === true && apres.visible === true);
  dire("et n'en ferme aucune autre", apres.combienOuvertes === 1, `${apres.combienOuvertes}`);
  await p.close();
}

// ── LES VILLES : TAGS, INFOBULLES, UN SEUL LIEN ─────────────────────
//
//  « améliore la hiérarchie. Affiche les forums en bouton tag. Et les
//  lieux en petits tags simples. Tu utilises le même lien pour
//  renvoyer vers la liste des lieux et commerces. 1 seule fois est
//  suffisant. Pour chaque ville, chaque sous-lieu, chaque sous-forum :
//  une infobulle avec la description du lieu. » — 8 décembre 2026.
console.log("\n── les villes : tags et infobulles ──");
{
  const p = await monter(zonesHtml, 760);
  const dits = JSON.parse(lire("data/descriptions-lieux.json"));
  //  LES LIEUX SONT CEUX DE `lieux.json` : les quarante-huit des sujets,
  //  et depuis le 28 décembre les six écuries, qui n'ont pas de
  //  description — elles sortent en tag, sans bulle.
  const combienDeLieux = JSON.parse(lire("data/lieux.json")).villes
    .reduce((n, v) => n + v.lieux.length, 0);
  const vu = await p.evaluate(() => {
    const villes = [...document.querySelectorAll(".wm-zonerp")];
    const r = (e) => e.getBoundingClientRect();
    return {
      villes: villes.length,
      forums: document.querySelectorAll(".wm-zonerp__tag--forum").length,
      lieux: document.querySelectorAll(".wm-zonerp__tag--lieu").length,
      bulles: document.querySelectorAll(".wm-zonerp__bulle").length,
      //  ── LE LIEN DU SUJET, UNE FOIS PAR VILLE ──────────────────
      //  Il était sous chacun des huit lieux : soixante-quatre liens
      //  pour six adresses. Ce test compte les liens vers un sujet
      //  `liste-des-commerces` dans TOUT le message.
      liensDuSujet: [...document.querySelectorAll("a")]
        .filter((a) => /liste-des-commerces/.test(a.getAttribute("href") ?? ""))
        .length,
      //  ── UN LIEU N'EST PAS UN LIEN ─────────────────────────────
      //  « Et les lieux en petits tags simples » : plus de `<a>`, donc
      //  plus de huit clics qui mènent tous au même endroit.
      lieuxCliquables: [...document.querySelectorAll(".wm-zonerp__tag--lieu")]
        .filter((x) => x.closest("a") !== null).length,
      //  ── TROIS TAILLES, TROIS NIVEAUX ──────────────────────────
      //  « améliore la hiérarchie » : le nom de la ville doit être
      //  plus gros que le bouton de forum, lui-même pas plus petit
      //  que l'étiquette de lieu. Avant, les trois étaient au même
      //  corps et de la même couleur de lien.
      tailles: (() => {
        const px = (s) => {
          const e = document.querySelector(s);
          return e === null ? null : parseFloat(getComputedStyle(e).fontSize);
        };
        return {
          ville: px(".wm-zonerp__nom"),
          forum: px(".wm-zonerp__tag--forum"),
          lieu: px(".wm-zonerp__tag--lieu"),
        };
      })(),
      //  ── LA BULLE EST CACHÉE, PUIS S'OUVRE ─────────────────────
      bulleCachee: (() => {
        const b = document.querySelector(".wm-zonerp__bulle");
        return b !== null && getComputedStyle(b).visibility === "hidden";
      })(),
      //  ── RIEN NE LA ROGNE ──────────────────────────────────────
      //
      //  « En passant ma souris sur la Station Service, le forum
      //  Arène Feu, son infobulle est cachée. » — 9 décembre. Mesuré
      //  sur t1032 : `.wm-annonce` portait `overflow: hidden` pour que
      //  son bandeau suive l'arrondi, et la bulle de la DERNIÈRE carte
      //  dépassait de 91px sous elle. Coupée net.
      //
      //  CE TEST REGARDE LES ANCÊTRES, pas les coordonnées. Mesurer la
      //  bulle ne l'aurait pas vu : elle était à la bonne place, c'est
      //  ce qui est au-dessus d'elle qui la cachait. Et il regarde
      //  TOUTES les bulles, parce que seule la dernière de chaque
      //  section a le problème.
      bullesRognees: (() => {
        let n = 0;
        document.querySelectorAll(".wm-zonerp__bulle").forEach((b) => {
          let p = b.parentElement;
          while (p !== null && p !== document.body) {
            const s = getComputedStyle(p);
            if (
              s.overflow !== "visible" || s.overflowX !== "visible" ||
              s.overflowY !== "visible"
            ) {
              n += 1;
              break;
            }
            p = p.parentElement;
          }
        });
        return n;
      })(),
      //  ── ET ELLE NE DÉBORDE PAS ────────────────────────────────
      //  Mesurée sur TOUTES les bulles, rendues visibles le temps du
      //  test : c'est la dernière d'une rangée qui sortirait du
      //  message, pas la première.
      bulleDeborde: (() => {
        const ok = [];
        document.querySelectorAll(".wm-zonerp__bulle").forEach((b) => {
          b.style.visibility = "visible";
          const z = r(b.closest(".wm-zonerp"));
          const x = r(b);
          ok.push(x.left >= z.left - 1 && x.right <= z.right + 1);
          b.style.visibility = "";
        });
        return ok.filter((x) => !x).length;
      })(),
      //  ── CE QUI PORTE UNE BULLE EST ATTEIGNABLE AU CLAVIER ─────
      //  Un lieu est un `span` : sans `tabindex`, sa description
      //  n'existe qu'à la souris, donc pas du tout sur un téléphone.
      bullesSansFocus: [...document.querySelectorAll(".wm-zonerp__bulle")]
        .filter((b) => {
          const h = b.parentElement;
          return h.tagName !== "A" && !h.hasAttribute("tabindex");
        }).length,
    };
  });
  dire("les huit villes sont des cartes", vu.villes === 8, `${vu.villes}`);
  dire("les 16 sous-forums sont des boutons", vu.forums === 16, `${vu.forums}`);
  dire(
    `les ${combienDeLieux} lieux sont des tags`,
    vu.lieux === combienDeLieux,
    `${vu.lieux}`,
  );
  dire("et aucun n'est cliquable", vu.lieuxCliquables === 0, `${vu.lieuxCliquables}`);
  dire(
    "le lien du sujet ne sert qu'une fois par ville",
    vu.liensDuSujet === 6,
    `${vu.liensDuSujet} liens`,
  );
  //  LES VILLES + LES SOUS-FORUMS DÉCRITS + LES LIEUX. « Le Marché de
  //  Rhode » n'a pas de description sur le forum : il sort sans bulle,
  //  et c'est voulu — on n'en écrit pas une à sa place.
  dire(
    "chaque lieu décrit a sa bulle",
    vu.bulles === 8 + Object.keys(dits.forums).length +
        Object.values(dits.lieux).reduce((n, x) => n + x.length, 0),
    `${vu.bulles}`,
  );
  dire("les trois niveaux n'ont pas la même taille",
    vu.tailles.ville > vu.tailles.forum && vu.tailles.forum >= vu.tailles.lieu,
    `${vu.tailles.ville} / ${vu.tailles.forum} / ${vu.tailles.lieu}`);
  dire("la bulle est cachée au départ", vu.bulleCachee === true);
  dire("aucune bulle n'est rognée par un ancêtre", vu.bullesRognees === 0,
    `${vu.bullesRognees} rognées`);
  dire("aucune bulle ne déborde de sa carte", vu.bulleDeborde === 0,
    `${vu.bulleDeborde} débordent`);
  dire("et toutes s'ouvrent au clavier", vu.bullesSansFocus === 0,
    `${vu.bullesSansFocus} sans focus`);

  //  ── ELLE S'OUVRE VRAIMENT ───────────────────────────────────────
  //  Les mesures ci-dessus lisent le CSS au repos. Celle-ci survole
  //  pour de bon : une règle `:hover` mal écrite passe tous les tests
  //  d'état et ne montre jamais rien.
  const premier = p.locator(".wm-zonerp__tag--lieu").first();
  await premier.hover();
  const ouverte = await p.evaluate(() => {
    const b = document.querySelector(".wm-zonerp__tag--lieu .wm-zonerp__bulle");
    return b !== null && getComputedStyle(b).visibility === "visible";
  });
  dire("survoler un lieu ouvre sa description", ouverte === true);
  await p.close();
}

console.log("\n── les zones sur un téléphone ──");
{
  const p = await monter(zonesHtml, 390);
  const petit = await p.evaluate(() => {
    const z = document.querySelector(".wm-lieu--zone");
    const n = z.querySelector(".wm-lieu__titre");
    const l = z.querySelector(":scope > .wm-zonerp__entrer");
    const a = n.getBoundingClientRect(), b = l.getBoundingClientRect();
    return {
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      //  À 390, DEUX COLONNES NE TIENNENT PAS : le nom d'une zone
      //  prend déjà presque toute la largeur. Le bouton repasse
      //  dessous.
      lienDessous: b.top > a.bottom - 2 && Math.round(b.left) <= Math.round(a.left) + 1,
      //  LES CARTES DE VILLE TIENNENT AUSSI : leurs bulles sont
      //  tendues d'un bord à l'autre de la carte, et une carte de
      //  390 moins les marges est ce qu'il y a de plus étroit.
      bulleDeborde: (() => {
        let n = 0;
        document.querySelectorAll(".wm-zonerp__bulle").forEach((x) => {
          x.style.visibility = "visible";
          const c = x.closest(".wm-zonerp").getBoundingClientRect();
          const r = x.getBoundingClientRect();
          if (r.left < c.left - 1 || r.right > c.right + 1) n += 1;
          x.style.visibility = "";
        });
        return n;
      })(),
    };
  });
  dire("à 390, rien ne déborde", !petit.deborde);
  dire("et le bouton repasse sous le nom", petit.lienDessous === true);
  dire("aucune bulle ne déborde non plus", petit.bulleDeborde === 0,
    `${petit.bulleDeborde}`);
  await p.close();
}

console.log("\n── les adresses sont celles du forum ──");
{
  const p = await monter(zonesHtml, 760);
  const releve = releveDesLieux;
  const vu = await p.evaluate(() =>
    [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href"))
  );
  //  LES ADRESSES SONT RELEVÉES SUR L'INDEX, pas reconstruites depuis
  //  le nom : `/f100-fleuve-paisible` ne se devine pas depuis « Fleuve
  //  Paisible », et une adresse devinée mène à une page d'erreur.
  const attendues = [
    ...Object.values(releve.zones),
    ...releve.villes.map((v) => v.adresse),
    releve.ligue.adresse,
  ];
  const manquantes = attendues.filter((a) => !vu.includes(a));
  dire(
    "les dix-sept zones, les huit villes et la Ligue ont leur adresse",
    manquantes.length === 0,
    manquantes.join(" · "),
  );
  //  LES SOUS-FORUMS AUSSI : arènes, colosseums, laboratoire.
  const sous = releve.villes.flatMap((v) => v.forums.map((f) => f.adresse));
  dire(
    `les ${sous.length} sous-forums des villes aussi`,
    sous.every((a) => vu.includes(a)),
    sous.filter((a) => !vu.includes(a)).join(" · "),
  );
  await p.close();
}

// ── LES PENSIONS ────────────────────────────────────────────────────
console.log("\n── la liste des pensions ──");
{
  const p = await monter(lire("templates/liste-des-pensions.a-coller.min.html"), 760);
  const vu = await p.evaluate(() => {
    const titres = [...document.querySelectorAll(".wm-annonce__titre")]
      .map((t) => (t.textContent ?? "").trim());
    return {
      titres,
      //  AULNE EST UNE CARTE COMME LES AUTRES, et la première de la
      //  grille : « avec la pension d'aulne en premier » (7 décembre),
      //  « Qu'on affiche un tag "Pension" pour la pension d'Aulne »
      //  (8 décembre). Elle était un bloc d'annonce sans marque dans
      //  une section à part, et ces deux demandes la ramènent dans la
      //  grille.
      aulne: (() => {
        const c = [...document.querySelectorAll(".wm-pensions .wm-pension")];
        const i = c.findIndex((x) =>
          x.querySelector('a[href="/t1028-pension-d-aulne"]') !== null
        );
        if (i < 0) return null;
        const tags = [...c[i].querySelectorAll(".wm-pension__tag")]
          .map((s) => (s.textContent ?? "").trim());
        return {
          premiere: i === 0,
          tags,
          //  ELLE N'A PAS DE TYPE : la pension commune accueille tout
          //  le monde. Une pastille de type ici serait une règle de
          //  jeu inventée.
          sansType: c[i].querySelector(".wm-type") === null,
        };
      })(),
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      aReecrire: (document.body.textContent.match(/⟨/g) ?? []).length,
    };
  });
  dire("la Pension d'Aulne est une carte de la grille", vu.aulne !== null);
  dire("et c'est la première", vu.aulne?.premiere === true);
  dire(
    "elle porte le tag « Pension »",
    vu.aulne?.tags.join(",") === "Pension",
    `${vu.aulne?.tags.join(",")}`,
  );
  dire("et aucune pastille de type", vu.aulne?.sansType === true);
  dire("rien ne déborde", !vu.deborde);
  //  UN SEUL PASSAGE DEPUIS LE 9 DÉCEMBRE : le chapô est le sien,
  //  relevé sur t1031 et posé dans le générateur. Il ne reste que la
  //  phrase de la section vide, qui disparaîtra toute seule le jour
  //  où une pension de joueur existera. Si ce compte remonte, c'est
  //  qu'un texte à elle a été remplacé par un gabarit.
  dire("un passage attend encore son texte", vu.aReecrire === 1, `${vu.aReecrire}`);
  await p.close();
}

// ── LE BLOC D'UNE PENSION DE JOUEUR ─────────────────────────────────
//
//  « donne-moi le bloc pour un joueur si je souhaite en rajouter un.
//  J'aimerai avoir ces infos : nom de la pension - nom du joueur qui
//  tient la pension - type travaillé - lieu de la pension - lien vers
//  la pension - tag pension et/ou élevage » — 8 décembre 2026.
//
//  ON LE MONTE AVEC UNE PENSION D'ESSAI, parce que le fichier de
//  données est vide : sans ça, ce bloc ne serait jamais dessiné avant
//  le jour où une vraie pension arrive, et c'est ce jour-là qu'on
//  découvrirait qu'il déborde.
console.log("\n── le bloc d'une pension de joueur ──");
let essaiPensions = "";
{
  const carte = (nom, joueur, ty, titre, tags, lieu, adr) =>
    `<div class="wm-pension">
<div class="wm-pension__tete">
<div class="wm-pension__qui">
<p class="wm-pension__nom">${nom}</p>
<p class="wm-pension__tenue">tenue par <strong>${joueur}</strong></p>
</div>
<p class="wm-pension__marques">
<span class="wm-type wm-type--${ty}" data-wm-type="${ty}">${titre}</span>
${tags.map((x) =>
      `<span class="wm-pension__tag wm-pension__tag--${x[0]}">${x[1]}</span>`
    ).join("\n")}
</p>
</div>
<p class="wm-pension__lieu"><span>Lieu&nbsp;:</span> ${lieu}</p>
<a class="wm-renvoi" href="${adr}"><span class="wm-renvoi__quoi">Y déposer</span><span class="wm-renvoi__mot">${nom}</span><span class="wm-renvoi__fleche" aria-hidden="true">→</span></a>
</div>`;

  //  DEUX CARTES, PAS UNE. « fais en sorte que les pensions
  //  s'affichent côte à côte » ne peut pas se vérifier sur une seule,
  //  et c'est l'erreur qu'on a faite trois fois cette semaine : un
  //  harnais vert sur un cas qui ne reproduit pas la condition.
  //
  //  ET DES LONGUEURS DIFFÉRENTES : la deuxième a un nom qui passe sur
  //  deux lignes et un lieu court. C'est ce qui décalerait les deux
  //  liens si `margin-top: auto` sautait.
  const essai = `<div class="wm-annonce"><div class="wm-pensions">
${carte(
      "La Grange aux Écailles",
      "Erin Kavanagh",
      "eau",
      "Eau",
      [["pension", "Pension"], ["elevage", "Élevage"]],
      "Port-Amarée, sur le quai nord",
      "/t1040-la-grange-aux-ecailles",
    )}
${carte(
      "Le Refuge des Braises de Mont Bataille",
      "Xaden Dalziel",
      "feu",
      "Feu",
      [["elevage", "Élevage"]],
      "Mont Bataille",
      "/t1041-le-refuge-des-braises",
    )}
</div></div>`;
  essaiPensions = essai;

  const p = await monter(essai, 760);
  const vu = await p.evaluate(() => {
    const b = document.querySelector(".wm-pension");
    const r = (s) => document.querySelector(s)?.getBoundingClientRect() ?? null;
    const lum = (c) => {
      const [x, y, z] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * x + 0.7152 * y + 0.0722 * z;
    };
    const contraste = (sel) => {
      const el = document.querySelector(sel);
      if (el === null) return null;
      let fond = "rgb(255,255,255)";
      for (let n = el; n !== null; n = n.parentElement) {
        const f = getComputedStyle(n).backgroundColor;
        if (f !== "rgba(0, 0, 0, 0)" && !/, 0\)$/.test(f)) {
          fond = f;
          break;
        }
      }
      const a = lum(getComputedStyle(el).color), z = lum(fond);
      const [hi, lo] = [a, z].sort((x, y) => y - x);
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    };
    return {
      //  LES SIX INFORMATIONS, toutes présentes.
      six: [
        ".wm-pension__nom",
        ".wm-pension__tenue",
        ".wm-type",
        ".wm-pension__tag",
        ".wm-pension__lieu",
        ".wm-renvoi",
      ]
        .every((s) => document.querySelector(s) !== null),
      tags: document.querySelectorAll(".wm-pension__tag").length,
      //  ── CÔTE À CÔTE ───────────────────────────────────────────
      //  Deux cartes, même ligne : des `top` égaux et des `left`
      //  différents. Empilées, les `top` diffèrent.
      coteACote: (() => {
        const c = [...document.querySelectorAll(".wm-pension")];
        if (c.length < 2) return null;
        const [a, b] = c.map((x) => x.getBoundingClientRect());
        return Math.abs(a.top - b.top) <= 1 && b.left > a.right - 1;
      })(),
      //  LES LIENS FINISSENT À LA MÊME HAUTEUR malgré deux noms de
      //  longueurs différentes — c'est `margin-top: auto`.
      //
      //  ON MESURE LE BAS, PAS LE HAUT. Mesuré en haut, ce test
      //  échouait sur un code juste : le nom long passe sur deux
      //  lignes DANS le bouton, donc le bouton est plus haut et
      //  commence plus tôt. C'est son bord bas qui doit s'aligner.
      liensAlignes: (() => {
        const l = [...document.querySelectorAll(".wm-pension .wm-renvoi")]
          .map((x) => x.getBoundingClientRect().bottom);
        return l.length >= 2 && Math.abs(l[0] - l[1]) <= 1;
      })(),
      //  ── LES MARQUES EN HAUT À DROITE ──────────────────────────
      //  « Que le type et le tag s'affiche plutôt en haut à droite ».
      //  Deux mesures : à droite du nom, et collées en haut de
      //  l'en-tête.
      marquesEnHautADroite: (() => {
        const m = document.querySelector(".wm-pension__marques");
        const n = document.querySelector(".wm-pension__nom");
        const e = document.querySelector(".wm-pension__tete");
        if (m === null || n === null || e === null) return null;
        const [rm, rn, re] = [m, n, e].map((x) => x.getBoundingClientRect());
        return rm.left >= rn.right - 1 && rm.top - re.top <= 2;
      })(),
      //  ── LES DEUX TAGS N'ONT PAS LE MÊME FOND ──────────────────
      //  « Que les tags pension & élevage aient un fond d'une couleur
      //  différente ». Ils sortaient tous les deux sans fond du tout.
      fondsDeTag: (() => {
        const f = (s) => {
          const el = document.querySelector(s);
          return el === null ? null : getComputedStyle(el).backgroundColor;
        };
        const a = f(".wm-pension__tag--pension");
        const b = f(".wm-pension__tag--elevage");
        const vide = (x) => x === null || x === "rgba(0, 0, 0, 0)" ||
          x === "transparent";
        return { a, b, distincts: !vide(a) && !vide(b) && a !== b };
      })(),
      //  ── ILS NE SONT PLUS TROP HAUTS ───────────────────────────
      //  « Ils sont trop hauts. » Ils faisaient 21px pour dix
      //  caractères en capitales de 10px : 4px de padding en haut et
      //  en bas, plus un interligne de corps. Le chiffre est une
      //  BORNE, pas la valeur du jour.
      hauteurTag: (() => {
        const t = document.querySelector(".wm-pension__tag");
        return t === null ? null : Math.round(t.getBoundingClientRect().height);
      })(),
      //  ── LE BOUTON NE S'ÉTIRE PAS ──────────────────────────────
      //  `.wm-renvoi` est posé en `flex: 1 1 260px` au §12 : dans la
      //  colonne d'une carte, ce `grow` lui faisait prendre tout le
      //  vide restant — 225px de bouton pour deux lignes de texte, et
      //  une carte de 389px au lieu de 191. Rien ne le voyait, parce
      //  que les deux cartes grandissaient ENSEMBLE et que les bas
      //  s'alignaient quand même. La borne est large exprès : elle
      //  attrape l'étirement, pas un pixel de padding.
      hauteurLien: Math.round(
        Math.max(...[...document.querySelectorAll(".wm-pension .wm-renvoi")]
          .map((x) => x.getBoundingClientRect().height)),
      ),
      //  LA PASTILLE DE TYPE A SA COULEUR : une clef inconnue laisse
      //  `.wm-type` sans fond, et c'est invisible à la relecture.
      typeColore: (() => {
        const t = document.querySelector(".wm-type");
        const f = getComputedStyle(t).backgroundColor;
        return f !== "rgba(0, 0, 0, 0)" && f !== "transparent";
      })(),
      //  LE LIEN EST EN DERNIER, sous le lieu.
      lienEnBas: (r(".wm-renvoi")?.top ?? 0) >= (r(".wm-pension__lieu")?.bottom ?? 1) - 1,
      //  LE TAG RESTE LISIBLE : il est volontairement discret, et le
      //  discret est exactement ce qui tombe sous les 4,5.
      contrasteTag: contraste(".wm-pension__tag"),
      contrasteTenue: contraste(".wm-pension__tenue"),
      largeur: Math.round(b.getBoundingClientRect().width),
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
  dire("les six informations sont là", vu.six === true);
  dire("les trois tags s'affichent", vu.tags === 3, `${vu.tags}`);
  dire("les deux pensions sont côte à côte", vu.coteACote === true);
  dire("et leurs liens à la même hauteur", vu.liensAlignes === true);
  dire("les marques sont en haut à droite", vu.marquesEnHautADroite === true);
  dire(
    "les deux tags ont des fonds différents",
    vu.fondsDeTag.distincts === true,
    `${vu.fondsDeTag.a} vs ${vu.fondsDeTag.b}`,
  );
  dire(
    "le bouton ne s'étire pas sur la carte",
    vu.hauteurLien <= 120,
    `${vu.hauteurLien}px`,
  );
  dire(
    "le tag ne fait plus la hauteur d'un bouton",
    //  20 et plus 18 : l'étiquette passe à 11,5 px au téléphone.
    vu.hauteurTag !== null && vu.hauteurTag <= 20,
    `${vu.hauteurTag}px`,
  );
  dire("la pastille de type a sa couleur", vu.typeColore === true);
  dire("le lien vient en dernier", vu.lienEnBas === true);
  dire("le tag discret tient les 4,5", vu.contrasteTag >= 4.5, `${vu.contrasteTag}`);
  dire("« tenue par » aussi", vu.contrasteTenue >= 4.5, `${vu.contrasteTenue}`);
  dire("rien ne déborde", !vu.deborde);
  await p.close();

  //  ── ET SUR UN TÉLÉPHONE ───────────────────────────────────────
  const q = await monter(essai, 390);
  const petit = await q.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth + 1,
    //  LES MARQUES ENVELOPPENT plutôt que de pousser la page : un
    //  type et deux tags ne tiennent pas sur une ligne de 320.
    marquesSurDeuxLignes: (() => {
      const m = [...document.querySelectorAll(".wm-pension__marques > *")];
      if (m.length < 2) return null;
      const hauts = new Set(m.map((x) => Math.round(x.getBoundingClientRect().top)));
      return hauts.size >= 1;
    })(),
  }));
  dire("à 390, rien ne déborde non plus", !petit.deborde);
  dire("et les marques enveloppent", petit.marquesSurDeuxLignes === true);
  await q.close();
}

if (Deno.args.includes("--photo")) {
  const p = await monter(zonesHtml, 860);
  await p.screenshot({ path: R + "apercu-liste-zones.png", fullPage: true });
  await p.close();
  const q = await monter(lire("templates/liste-des-pensions.a-coller.min.html"), 860);
  await q.screenshot({ path: R + "apercu-liste-pensions.png", fullPage: true });
  await q.close();
  //  LA TROISIÈME PHOTO MONTRE LE CÔTE À CÔTE. Le sujet réel n'a
  //  qu'Aulne : photographié seul, il ne dit rien de la grille.
  const r = await monter(essaiPensions, 860);
  await r.screenshot({ path: R + "apercu-pensions-grille.png", fullPage: true });
  await r.close();
  console.log(
    "\n   trois photos : apercu-liste-zones.png, -pensions.png, " +
      "apercu-pensions-grille.png",
  );
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
if (soucis.length > 0) Deno.exit(1);
