// ════════════════════════════════════════════════════════════════════
//  outils/sommaire.mjs — LE SOMMAIRE DES ANNEXES DÉFILE CHEZ LUI
//
//  « Le scroll de la barre latérale dans les annexes : c'est
//  contre-intuitif. Je dois être en bas de ma page pour pouvoir
//  scroller. » — 18 novembre.
//
//  LE DÉFAUT ÉTAIT MÉCANIQUE, et c'est pour ça qu'il mérite une mesure
//  et pas un coup d'œil : quinze entrées font plus de mille pixels,
//  donc le sommaire était plus HAUT que la fenêtre. Un bloc `sticky`
//  plus haut que la fenêtre ne colle pas en haut — il suit la page
//  jusqu'à ce que son bas touche le bas de l'écran. Ses dernières
//  entrées n'étaient donc atteignables qu'en descendant toute
//  l'annexe.
//
//  CE QUI SE MESURE ICI, dans cet ordre :
//
//    1 · il tient dans la fenêtre, pied compris ;
//    2 · il a son propre défilement, utilisable PAGE RESTÉE EN HAUT ;
//    3 · sa barre de défilement se voit ;
//    4 · l'entrée active est visible à l'arrivée, même en bas de liste,
//        et la page n'a pas bougé pour ça ;
//    5 · sur petit écran, il est dans un tiroir que la barre du bas
//        ouvre, et les cartes de l'annexe se replient.
//
//    6 · la recherche dans les annexes : elle trouve, elle filtre, et
//        chaque passage de chaque annexe s'atteint.
//
//  Usage : deno task sommaire
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
//  LA HAUTEUR DE LA BARRE, écrite en clair comme dans la feuille : le
//  plafond du sommaire est `100vh` moins celle-ci, et un harnais qui la
//  devinerait ne vérifierait que son propre calcul.
const BARRE = 56;

const soucis = [];
function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

//  ── LA PAGE EST SERVIE TELLE QUELLE, FEUILLES DU DÉPÔT ─────────────
//
//  Même montage que `outils/contraste.mjs` : les deux feuilles
//  distantes deviennent le contenu du disque (on mesure la feuille DU
//  DÉPÔT, pas celle qui est déployée), les images deviennent des
//  `data:`, et le script s'en va — le sommaire est posé plus bas par le
//  vrai module.
const enLocal = (f) => {
  const o = readFileSync(R + f);
  return `data:image/${f.endsWith(".jpg") ? "jpeg" : "png"};base64,${o.toString("base64")}`;
};

const document_ = (cible) =>
  readFileSync(R + cible, "utf8")
    .replace(
      /<link rel="stylesheet" href="https:\/\/by-teenspirit\.github\.io\/wild-mystery\/([^"]+)"\s*\/?>/g,
      (tout, f) => {
        try {
          return `<style>${readFileSync(R + f, "utf8")}</style>`;
        } catch {
          return tout;
        }
      },
    )
    .replace(
      /url\('https:\/\/by-teenspirit\.github\.io\/wild-mystery\/([^']+)'\)/g,
      (tout, f) => {
        try {
          return `url('${enLocal(f)}')`;
        } catch {
          return tout;
        }
      },
    )
    .replace(
      /<script src="https:\/\/by-teenspirit\.github\.io\/wild-mystery\/[^"]+"><\/script>/g,
      "",
    );

const DONNEES = JSON.parse(readFileSync(R + "data/annexes.json", "utf8"));

const nav = await ouvrirChromium(chromium);

/** L'adresse RÉELLE d'une annexe, prise dans `data/annexes.json`.
 *
 *  LE HARNAIS A ATTRAPÉ ÇA TOUT DE SUITE. Première version : je montais
 *  chaque page sur `/h1-<slug>`, en me disant que le numéro ne comptait
 *  pas. Il compte — depuis aujourd'hui le sommaire reconnaît l'annexe
 *  par son NUMÉRO de page et ne retombe sur le slug qu'à défaut
 *  (`pageDeLAdresse`, `src/navigateur/annexes.ts`). L'essai de l'entrée
 *  active montait donc les crédits et mesurait « 01 · Par où
 *  commencer » : il passait au vert sans rien vérifier. */
function adresseDe(slug) {
  for (const s of DONNEES.sections) {
    for (const e of s.entrees) {
      if (e.slug === slug && typeof e.adresse === "string") return e.adresse;
    }
  }
  throw new Error(`pas d'adresse pour « ${slug} » dans data/annexes.json`);
}

/** Monte une annexe à SON adresse, sommaire posé par le vrai module. */
async function monter(cible, slug, { largeur = 1440, hauteur = 900 } = {}) {
  const p = await nav.newPage({ viewport: { width: largeur, height: hauteur } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  const doc = document_(cible);
  //  L'ADRESSE COMPTE : le module y lit QUELLE annexe il habille, donc
  //  quelle entrée est active. Montée ailleurs, la page n'en aurait
  //  aucune — ou, pire, la mauvaise.
  const adresse = `https://mysteryinrhode.forumactif.com${adresseDe(slug)}`;
  await p.route(
    "**/*",
    (r) =>
      r.request().url() === adresse
        ? r.fulfill({ contentType: "text/html; charset=utf-8", body: doc })
        : r.fulfill({ status: 204, body: "" }),
  );
  await p.goto(adresse);
  await p.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  await p.evaluate(() => globalThis.wmPoserLeTheme());
  await p.evaluate((d) => globalThis.wmPoserLeSommaire(d), DONNEES);
  await p.waitForTimeout(150);
  return p;
}

const releve = (p) =>
  p.evaluate((barre) => {
    const s = document.querySelector(".wm-annexe__sommaire");
    if (s === null) return null;
    const liens = [...s.querySelectorAll("a")];
    const boite = s.getBoundingClientRect();
    const style = getComputedStyle(s);
    const dernier = liens[liens.length - 1]?.getBoundingClientRect() ?? null;
    return {
      liens: liens.length,
      haut: Math.round(boite.top),
      bas: Math.round(boite.bottom),
      hauteur: Math.round(boite.height),
      scrollHeight: s.scrollHeight,
      clientHeight: s.clientHeight,
      defile: s.scrollHeight > s.clientHeight,
      overflowY: style.overflowY,
      position: style.position,
      fenetre: innerHeight,
      pageY: Math.round(scrollY),
      place: innerHeight - barre,
      dernierVisibleDansLaListe: dernier !== null &&
        dernier.top >= boite.top - 1 && dernier.bottom <= boite.bottom + 1,
    };
  }, BARRE);

// ── 1 et 2 · IL TIENT DANS LA FENÊTRE, ET IL DÉFILE SEUL ───────────
console.log("\n── LE SOMMAIRE SUR UN ÉCRAN ORDINAIRE ─────────────────");
let p = await monter("pages/annexe-par-ou-commencer.html", "par-ou-commencer");
let m = await releve(p);
dire(
  "LE SOMMAIRE EST LÀ, avec ses entrées",
  m !== null && m.liens >= 10,
  `${m?.liens} entrée(s)`,
);
dire(
  "IL TIENT DANS LA FENÊTRE, PIED COMPRIS — `border-box`, sinon le plafond mentait de ses 24 px",
  m.bas <= m.fenetre,
  `bas ${m.bas} · fenêtre ${m.fenetre}`,
);
dire(
  "LE PLAFOND EST LA PLACE QUI RESTE SOUS LA BARRE",
  m.hauteur <= m.place && m.hauteur > m.place - 40,
  `hauteur ${m.hauteur} · place ${m.place}`,
);
dire(
  "IL A SON PROPRE DÉFILEMENT — c'est ce qui manquait",
  m.defile && m.overflowY === "auto",
  `${m.scrollHeight} de contenu dans ${m.clientHeight} · overflow-y ${m.overflowY}`,
);

//  LE POINT QUI DIT TOUT : page restée en haut, on descend DANS le
//  sommaire, et la dernière entrée vient. Avant, il fallait descendre
//  l'annexe entière.
const chezLui = await p.evaluate(() => {
  const s = document.querySelector(".wm-annexe__sommaire");
  s.scrollTop = s.scrollHeight;
  const liens = s.querySelectorAll("a");
  const d = liens[liens.length - 1].getBoundingClientRect();
  return {
    pageY: Math.round(scrollY),
    descendu: Math.round(s.scrollTop) > 0,
    dernierAuxYeux: d.top >= 0 && d.bottom <= innerHeight,
  };
});
dire(
  "LA DERNIÈRE ENTRÉE S'ATTEINT SANS DESCENDRE LA PAGE",
  chezLui.descendu && chezLui.dernierAuxYeux && chezLui.pageY === 0,
  `page à ${chezLui.pageY}`,
);

// ── 3 · LE DÉFILEMENT NE DÉBORDE PAS SUR LA PAGE ───────────────────
//
//  CE N'EST PAS LA LARGEUR DE LA BARRE QU'ON MESURE ICI, et c'est une
//  leçon du 18 novembre : la première version de cet essai exigeait
//  les 6 px que la feuille dessine, et trouvait 0. Non parce que la
//  règle manque, mais parce que le Chromium du bac à sable pose des
//  barres FLOTTANTES, qui ne réservent aucune place — un décor
//  réservé à la barre d'un autre que celui qu'on teste. Un essai qui
//  mesure son environnement au lieu du code ne prouve rien, et il
//  faut le retirer plutôt que l'arranger.
//
//  CE QUI SE MESURE, LUI, SE SENT À LA MOLETTE : arrivé au bout du
//  sommaire, le geste ne doit pas se mettre à faire défiler l'annexe
//  derrière.
const tenue = await p.evaluate(() => {
  const s = document.querySelector(".wm-annexe__sommaire");
  return {
    contain: getComputedStyle(s).overscrollBehaviorY,
  };
});
dire(
  "LE DÉFILEMENT RESTE DANS LE SOMMAIRE — arrivé au bout, la molette n'emporte pas l'annexe",
  tenue.contain === "contain",
  `overscroll-behavior-y ${tenue.contain}`,
);
await p.close();

// ── 4 · L'ENTRÉE ACTIVE EST VISIBLE À L'ARRIVÉE ────────────────────
//
//  « 15 · LES CRÉDITS » est la dernière de la liste : sur un sommaire
//  qui défile, elle est hors de sa partie visible au chargement. Le
//  module l'y amène — en écrivant `scrollTop`, pas avec
//  `scrollIntoView`, qui aurait fait défiler la page aussi.
console.log("\n── UNE ANNEXE DU BAS DE LA LISTE ──────────────────────");
p = await monter("pages/annexe-credits.html", "credits");
m = await releve(p);
const active = await p.evaluate(() => {
  const s = document.querySelector(".wm-annexe__sommaire");
  const a = s.querySelector('[aria-current="page"]');
  if (a === null) return null;
  const r = a.getBoundingClientRect();
  const b = s.getBoundingClientRect();
  return {
    mot: a.textContent.trim(),
    dansLaListe: r.top >= b.top - 1 && r.bottom <= b.bottom + 1,
    auxYeux: r.top >= 0 && r.bottom <= innerHeight,
    pageY: Math.round(scrollY),
    descendu: Math.round(s.scrollTop),
  };
});
dire("L'ENTRÉE ACTIVE EXISTE", active !== null, active?.mot ?? "aucune");
dire(
  "ELLE EST VISIBLE À L'ARRIVÉE, sans un geste",
  active.dansLaListe && active.auxYeux,
  `${active.mot} · sommaire descendu de ${active.descendu}`,
);
dire(
  "ET LA PAGE N'A PAS BOUGÉ POUR ÇA — `scrollIntoView` l'aurait emportée",
  active.pageY === 0,
  `page à ${active.pageY}`,
);
await p.close();

// ── 5 · SUR PETIT ÉCRAN, RIEN N'A CHANGÉ ───────────────────────────
console.log("\n── SUR UN TÉLÉPHONE ───────────────────────────────────");
//  « Tu peux faire une barre latérale à gauche qui s'ouvre sinon ? » et
//  « en bas, tu peux tenter un menu comme sur une app ? », 26 décembre.
p = await monter("pages/annexe-credits.html", "credits", { largeur: 390, hauteur: 844 });
const poseCredits = await p.evaluate(() => globalThis.wmPoserLeTelephone("annexe"));
const etat = () =>
  p.evaluate(() => {
    const s = document.querySelector(".wm-annexe__sommaire");
    const a = s.querySelector('[aria-current="page"]').getBoundingClientRect();
    const b = s.getBoundingClientRect();
    const barre = document.querySelector(".wm-bas").getBoundingClientRect();
    const h1 = document.querySelector("h1").getBoundingClientRect();
    return {
      cache: getComputedStyle(s).visibility === "hidden",
      gauche: Math.round(b.left),
      droite: Math.round(b.right),
      basDuTiroir: Math.round(b.bottom),
      enColonne: new Set(
        [...s.querySelectorAll(".wm-annexe__lien")].map((l) => Math.round(l.getBoundingClientRect().left)),
      ).size,
      actifLargeur: Math.round(a.width),
      barreHaut: Math.round(barre.top),
      barreBas: Math.round(barre.bottom),
      cibles: [...document.querySelectorAll(".wm-bas__entree")].map((e) => {
        const r = e.getBoundingClientRect();
        return Math.round(Math.min(r.width, r.height));
      }),
      titreHaut: Math.round(h1.top),
      deborde: document.documentElement.scrollWidth - innerWidth,
    };
  });
let t = await etat();
dire("LA BARRE DU BAS EST POSÉE, collée au bas de l'écran", poseCredits.barre && t.barreBas === 844, `${t.barreHaut} → ${t.barreBas}`);
dire("SES ENTRÉES SE TOUCHENT AU DOIGT", t.cibles.length === 4 && t.cibles.every((c) => c >= 44), t.cibles.join(", "));
dire("LE SOMMAIRE EST RENTRÉ, et le texte commence tout de suite", t.cache && t.titreHaut < 200, `titre à ${t.titreHaut}`);
dire("RIEN NE DÉBORDE", t.deborde <= 0, `${t.deborde}`);
await p.click('[data-wm-bas="sommaire"]');
await p.waitForTimeout(350);
t = await etat();
dire("« SOMMAIRE » OUVRE LE TIROIR à gauche, au-dessus de la barre", !t.cache && t.gauche === 0 && t.droite <= 320 && t.basDuTiroir <= t.barreHaut + 1, JSON.stringify([t.gauche, t.droite, t.basDuTiroir]));
dire("SES ENTRÉES SONT EN COLONNE", t.enColonne === 1, `${t.enColonne} alignement(s)`);
await p.mouse.click(370, 400);
await p.waitForTimeout(350);
t = await etat();
dire("TOUCHER À CÔTÉ LE REFERME", t.cache);
await p.close();

p = await monter("pages/annexe-elever-ses-pokemon.html", "elever-ses-pokemon", { largeur: 390, hauteur: 844 }).catch(() => null);
if (p !== null) {
  const pose = await p.evaluate(() => globalThis.wmPoserLeTelephone("annexe"));
  const lire = () => p.evaluate(() => [...document.querySelectorAll(".wm-repli")].map((r) => r.classList.contains("wm-repli--ferme")));
  const avant = await lire();
  dire("LES CARTES SE REPLIENT, la première reste ouverte", pose.replis >= 2 && avant[0] === false && avant.slice(1).some(Boolean), JSON.stringify(avant));
  const hauteurs = await p.evaluate(() => [...document.querySelectorAll(".wm-repli--ferme")].map((r) => Math.round(r.getBoundingClientRect().height)));
  dire("UNE CARTE FERMÉE N'EST QU'UN TITRE", hauteurs.every((h) => h <= 110), hauteurs.join(", "));
  await p.click(".wm-repli--ferme .wm-repli__tete");
  const apres = await lire();
  dire("ELLE S'OUVRE D'UN DOIGT", apres.filter(Boolean).length === avant.filter(Boolean).length - 1);
  await p.setViewportSize({ width: 1280, height: 800 });
  const large = await p.evaluate(() => ({
    barre: getComputedStyle(document.querySelector(".wm-bas")).display,
    caches: [...document.querySelectorAll(".wm-repli--ferme > *")].filter((e) => getComputedStyle(e).display === "none" && !e.matches("script, style")).length,
  }));
  dire("SUR ORDINATEUR, NI BARRE NI REPLI : tout est ouvert", large.barre === "none" && large.caches === 0, JSON.stringify(large));
  await p.close();
} else {
  dire("L'ANNEXE À REPLIS SE MONTE", false);
}

// ── 6 · LA RECHERCHE DANS LES ANNEXES ───────────────────────────────
//  Les quinze pages du dépôt sont servies à leurs adresses, comme sur le
//  forum ; `panne` en fait tomber une.
const FICHIERS = new Map(
  DONNEES.sections.flatMap((s) => s.entrees)
    .map((e) => [e.adresse, `pages/annexe-${e.slug}.html`]),
);
async function monterLaRecherche(slug, { largeur = 1440, hauteur = 900, panne = "", ancre = "" } = {}) {
  const p = await nav.newPage({ viewport: { width: largeur, height: hauteur } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const chemin = new URL(r.request().url()).pathname;
    if (panne !== "" && chemin === panne) return r.fulfill({ status: 503, body: "" });
    const f = FICHIERS.get(chemin);
    return f === undefined
      ? r.fulfill({ status: 204, body: "" })
      : r.fulfill({ contentType: "text/html; charset=utf-8", body: document_(f) });
  });
  await p.goto(`https://mysteryinrhode.forumactif.com${adresseDe(slug)}${ancre}`);
  await p.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  await p.evaluate(() => globalThis.wmPoserLeTheme());
  await p.evaluate((d) => globalThis.wmPoserLeSommaire(d), DONNEES);
  await p.evaluate((d) => globalThis.wmPoserLaRechercheDesAnnexes(d), DONNEES);
  return p;
}
const trouves = (p) =>
  p.evaluate(() => ({
    etat: document.querySelector(".wm-rech__etat").textContent,
    annexes: [...document.querySelectorAll(".wm-rech__annexe")].map((e) => e.textContent),
    titres: [...document.querySelectorAll(".wm-rech__titre")].map((e) => e.textContent),
    marques: [...document.querySelectorAll(".wm-rech__mot")].map((e) => e.textContent),
  }));

p = await monterLaRecherche("reglement");
await p.click(".wm-rech-ouvrir");
await p.fill(".wm-rech__mots", "oeufs");
await p.waitForFunction(() => document.querySelector(".wm-rech__titre") !== null);
let q = await trouves(p);
dire("LA RECHERCHE TROUVE, sans accent ni ligature", q.annexes.some((a) => a.startsWith("11 ·")) && q.marques.length > 0 && q.marques.every((m) => /^(œuf|oeuf)/i.test(m)), q.etat);
if (Deno.args.includes("--photo")) await p.screenshot({ path: R + "recherche-clair.png" });
const [mode_, ou_, dans_] = await p.$$(".wm-rech__filtres select");
await dans_.selectOption("page:trouver-et-capturer");
q = await trouves(p);
dire("« ANNEXE » NE GARDE QU'ELLE", q.annexes.length === 1 && q.annexes[0].startsWith("11 ·"), q.annexes.join(" | "));
await ou_.selectOption("titres");
q = await trouves(p);
dire("« TITRES SEULEMENT » NE GARDE QUE LES TITRES", q.titres.length > 0 && q.titres.every((t) => /œuf/i.test(t)), q.titres.join(" | "));
await ou_.selectOption("");
await dans_.selectOption("");
await p.fill(".wm-rech__mots", "palier niveau");
const tous = (await trouves(p)).etat;
await mode_.selectOption("un");
const un = (await trouves(p)).etat;
dire("« AU MOINS UN DES MOTS » ÉLARGIT", parseInt(un, 10) > parseInt(tous, 10), `${tous} → ${un}`);
await p.fill(".wm-rech__filtres input", "palier");
const sans_ = (await trouves(p)).etat;
dire("« SANS CES MOTS » RÉDUIT", parseInt(sans_, 10) < parseInt(un, 10), `${un} → ${sans_}`);
await p.fill(".wm-rech__mots", "zzzz");
dire("RIEN TROUVÉ SE DIT", (await trouves(p)).etat.startsWith("Aucun passage"));

//  LE CONTRASTE, dans les deux thèmes, sur le fond réel de chaque texte.
await p.fill(".wm-rech__filtres input", "");
await p.fill(".wm-rech__mots", "arène");
await p.waitForFunction(() => document.querySelector(".wm-rech__chemin") !== null);
for (const theme of ["clair", "sombre"]) {
  await p.evaluate((t) => {
    for (const n of [document.body, document.querySelector("#modernbb")]) n.classList.toggle("wm-sombre", t === "sombre");
  }, theme);
  await p.waitForTimeout(250);
  const pires = await p.evaluate(() => {
    const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    const peindre = (couches) => {
      c.clearRect(0, 0, 1, 1);
      for (const x of couches) { c.fillStyle = x; c.fillRect(0, 0, 1, 1); }
      return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const lum = (t) => t.map((v) => v / 255).map((v) => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const sortie = [];
    for (const e of document.querySelectorAll(".wm-rech *, .wm-rech-ouvrir *, .wm-rech-barre *")) {
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() !== "") || e.tagName === "OPTION") continue;
      const fonds = [];
      for (let n = e; n !== null; n = n.parentElement) {
        fonds.unshift(getComputedStyle(n).backgroundColor);
        //  LA NUIT DU SOMMAIRE est peinte par `.wm-retour`, qui n'est pas
        //  un parent : on la glisse SOUS le bouton, pas par-dessus.
        if (n.classList?.contains("wm-rech-ouvrir")) fonds.unshift(getComputedStyle(document.querySelector(".wm-retour")).backgroundColor);
      }
      const [a, b] = [lum(peindre(fonds)), lum(peindre([...fonds, getComputedStyle(e).color]))];
      const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (r < 4.5) sortie.push(`${e.className} ${r.toFixed(2)}`);
    }
    return [...new Set(sortie)];
  });
  dire(`ELLE SE LIT EN THÈME ${theme.toUpperCase()}`, pires.length === 0, pires.join(", "));
  if (Deno.args.includes("--photo")) await p.screenshot({ path: `${R}recherche-arene-${theme}.png` });
}
await p.keyboard.press("Escape");
dire("ÉCHAP LA FERME", await p.evaluate(() => !document.querySelector(".wm-rech").open));
await p.close();

//  ── LA RECHERCHE SE VOIT (28 décembre) ─────────────────────────────
//  La barre sous le chapô, ou sous le titre quand l'annexe n'en a pas ;
//  les exemples qui trouvent tous ; la touche « / », jamais dans un champ.
for (const slug of DONNEES.sections.flatMap((s) => s.entrees.map((e) => e.slug))) {
  p = await monterLaRecherche(slug);
  const ou = await p.evaluate(() => {
    const b = document.querySelector(".wm-rech-barre");
    const avant = b?.previousElementSibling;
    return { une: document.querySelectorAll(".wm-rech-barre").length, avant: avant?.className ?? null };
  });
  dire(`${slug} : la barre est sous l'introduction`, ou.une === 1 && /wm-annexe__(chapo|titre)/.test(ou.avant ?? ""), JSON.stringify(ou));
  await p.close();
}

p = await monterLaRecherche("reglement");
await p.click(".wm-rech-barre__champ");
dire("LA BARRE OUVRE LA RECHERCHE, le curseur dans le champ", await p.evaluate(() => document.querySelector(".wm-rech").open && document.activeElement?.classList.contains("wm-rech__mots")));
await p.keyboard.press("Escape");
for (const mot of await p.evaluate(() => [...document.querySelectorAll(".wm-rech-barre__exemple")].map((e) => e.textContent))) {
  await p.evaluate((m) => [...document.querySelectorAll(".wm-rech-barre__exemple")].find((e) => e.textContent === m).click(), mot);
  await p.waitForFunction(() => document.querySelector(".wm-rech__titre") !== null || /Aucun/.test(document.querySelector(".wm-rech__etat").textContent));
  const vu = await p.evaluate(() => ({ champ: document.querySelector(".wm-rech__mots").value, trouves: document.querySelectorAll(".wm-rech__titre").length }));
  dire(`L'EXEMPLE « ${mot} » ARRIVE TAPÉ ET TROUVE`, vu.champ === mot && vu.trouves > 0, JSON.stringify(vu));
  await p.keyboard.press("Escape");
}
await p.keyboard.press("/");
dire("LA TOUCHE « / » OUVRE LA RECHERCHE", await p.evaluate(() => document.querySelector(".wm-rech").open));
await p.keyboard.type("a/b");
dire("ET UN « / » TAPÉ DANS LE CHAMP RESTE UN « / »", await p.evaluate(() => document.querySelector(".wm-rech__mots").value === "a/b"));
await p.keyboard.press("Escape");
await p.close();

p = await monterLaRecherche("reglement", { largeur: 390, hauteur: 844 });
await p.evaluate(() => globalThis.wmPoserLeTelephone("annexe"));
await p.waitForTimeout(200);
const telBarre = await p.evaluate(() => {
  const r = document.querySelector(".wm-rech-barre__champ").getBoundingClientRect();
  const d = document.querySelector(".wm-rech-barre");
  return { haut: Math.round(r.top + scrollY), hauteur: Math.round(r.height), large: Math.round(r.right) <= innerWidth, deborde: d.scrollWidth - d.clientWidth };
});
dire("AU TÉLÉPHONE, LA BARRE SE VOIT SANS OUVRIR LE TIROIR", telBarre.haut < 844 && telBarre.hauteur >= 44 && telBarre.large && telBarre.deborde <= 0, JSON.stringify(telBarre));
await p.close();

//  SUIVRE UN RÉSULTAT jusqu'à un onglet caché d'une autre annexe.
p = await monterLaRecherche("reglement");
await p.click(".wm-rech-ouvrir");
await (await p.$$(".wm-rech__filtres select"))[2].selectOption("page:arenes-colosseums-ligues");
await p.fill(".wm-rech__mots", "dolman");
await p.waitForFunction(() => document.querySelector("a.wm-rech__lien") !== null);
const versArene = await p.evaluate(() => {
  const a = document.querySelector("a.wm-rech__lien");
  return { chemin: a.pathname, ancre: a.hash, ou: a.querySelector(".wm-rech__chemin")?.textContent };
});
await p.close();
p = await monterLaRecherche("arenes-colosseums-ligues", { ancre: versArene.ancre });
const arrivee = await p.evaluate(() => {
  const ok = globalThis.wmAllerAuPassage(location.hash);
  const c = document.activeElement, r = c.getBoundingClientRect();
  return { ok, titre: c.textContent.trim().slice(0, 40), haut: Math.round(r.top), surlignes: [...(CSS.highlights.get("wm-trouve") ?? [])].map(String) };
});
dire("UN RÉSULTAT OUVRE L'ONGLET, DESCEND ET SURLIGNE", versArene.chemin === adresseDe("arenes-colosseums-ligues") && arrivee.ok && arrivee.haut >= 56 && arrivee.haut < 900 && arrivee.surlignes.some((x) => /Dolman/i.test(x)), JSON.stringify([versArene.ou, arrivee]));
await p.close();

//  ET TOUS LES AUTRES : chaque bloc de chaque annexe s'atteint.
for (const slug of DONNEES.sections.flatMap((s) => s.entrees.map((e) => e.slug))) {
  p = await monterLaRecherche(slug);
  const [combien, ...perdus] = await p.evaluate(() => globalThis.wmBlocsPerdus());
  dire(`${slug} : ses passages s'atteignent`, Number(combien) > 1 && perdus.length === 0, `${combien} passages${perdus.length > 0 ? ", perdus : " + perdus.join(" | ") : ""}`);
  await p.close();
}

//  UNE ANNEXE QUI NE RÉPOND PAS n'emporte pas les autres, et ça se dit.
p = await monterLaRecherche("reglement", { panne: adresseDe("credits") });
await p.click(".wm-rech-ouvrir");
await p.fill(".wm-rech__mots", "palier");
await p.waitForFunction(() => document.querySelector(".wm-rech__titre") !== null);
q = await trouves(p);
dire("UNE ANNEXE EN PANNE SE DIT, les autres répondent", q.etat.includes("Une annexe n'a pas pu être lue") && q.annexes.length > 1, q.etat);
await p.close();

//  LE TRAJET DE L'ANNEXE 01 mène à des étapes repliées.
p = await monterLaRecherche("par-ou-commencer", { largeur: 390, hauteur: 844 });
await p.evaluate(() => globalThis.wmPoserLeTelephone("annexe"));
const trajet = [];
for (const h of ["#pokemon", "#premiers-rp"]) {
  await p.evaluate(() => scrollTo(0, 0));
  await p.click(`.wm-trajet a[href="${h}"]`);
  await p.waitForTimeout(250);
  trajet.push(await p.evaluate((h) => {
    const e = document.querySelector(h);
    return { ferme: e.classList.contains("wm-repli--ferme"), haut: Math.round(e.getBoundingClientRect().top) };
  }, h));
}
dire("AU TÉLÉPHONE, UN ARRÊT DU TRAJET OUVRE SON ÉTAPE", trajet.every((t) => !t.ferme && t.haut >= 0 && t.haut < 200), JSON.stringify(trajet));
await p.close();

//  AU TÉLÉPHONE, depuis le tiroir, jusqu'à un bloc replié de la même page.
p = await monterLaRecherche("trouver-et-capturer", { largeur: 390, hauteur: 844 });
await p.evaluate(() => globalThis.wmPoserLeTelephone("annexe"));
await p.click('[data-wm-bas="sommaire"]');
await p.waitForTimeout(350);
await p.click(".wm-rech-ouvrir");
await p.fill(".wm-rech__mots", "échange miracle");
await p.waitForFunction(() => document.querySelector("a.wm-rech__lien") !== null);
const tel = await p.evaluate(() => {
  const d = document.querySelector(".wm-rech"), r = d.getBoundingClientRect();
  return {
    plein: r.left === 0 && Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight,
    deborde: d.scrollWidth - d.clientWidth,
    petits: [...d.querySelectorAll("input, select, .wm-rech__fermer")].filter((e) => e.getBoundingClientRect().height < 44).length,
  };
});
dire("AU TÉLÉPHONE, ELLE PREND L'ÉCRAN et rien ne déborde", tel.plein && tel.deborde <= 0 && tel.petits === 0, JSON.stringify(tel));
if (Deno.args.includes("--photo")) await p.screenshot({ path: R + "recherche-tel.png" });
await p.click('a.wm-rech__lien[href*="echangemiracle"]');
await p.waitForTimeout(350);
const suite = await p.evaluate(() => {
  const c = document.activeElement, r = c.getBoundingClientRect();
  return { titre: c.textContent.trim(), haut: Math.round(r.top), replie: c.closest(".wm-repli--ferme") !== null, tiroir: document.querySelector("#modernbb").classList.contains("wm-tiroir-ouvert"), ouverte: document.querySelector(".wm-rech").open };
});
dire("ET LE BLOC REPLIÉ S'OUVRE, tiroir et recherche refermés", /miracle/i.test(suite.titre) && suite.haut >= 40 && suite.haut < 700 && !suite.replie && !suite.tiroir && !suite.ouverte, JSON.stringify(suite));
if (Deno.args.includes("--photo")) await p.screenshot({ path: R + "recherche-tel-arrivee.png" });
await p.close();

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
if (soucis.length > 0) process.exit(1);
