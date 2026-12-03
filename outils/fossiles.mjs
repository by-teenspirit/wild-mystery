// ════════════════════════════════════════════════════════════════════
//  outils/fossiles.mjs — la planche des fossiles, montée pour de vrai
//
//  COUVRE : src/adaptateurs/navigateur/module-fossiles.ts
//  (La décision — qui est réveillable, avec quoi — est dans
//   `src/navigateur/fossiles.ts`, testée à part. Ici on regarde ce que
//   le module FAIT sur une page de sujet et sur une page de réponse.)
//
//  ── POURQUOI UN HARNAIS, ET PAS SEULEMENT DES ESSAIS ────────────────
//
//  « si elle ne l'a pas, x0 en gris/noir et blanc » est une demande
//  VISUELLE : elle se mesure sur une page, avec la feuille, ou pas du
//  tout. Un essai unitaire dirait que la case porte `data-wm-a="rien"`
//  et passerait au vert le jour où la règle du gris disparaît.
//
//  LE DÉCOR PREND SES NUMÉROS DANS LE VRAI `data/fossiles.json` : le
//  Vieil Ambre est 991005, son morceau 991105. Un décor aux numéros
//  inventés passerait contre un fichier qui dit autre chose.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { Buffer } from "node:buffer";
import { chromium } from "npm:playwright@1.56.0";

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

const FOSSILES = JSON.parse(lire("data/fossiles.json"));
//  LES DEUX QU'ON MANIPULE, relevés dans le fichier plutôt qu'écrits
//  ici : si Callista renomme un fossile, ce harnais suit.
const AMBRE = FOSSILES.fossiles.find((f) => f.clef === "ambre");
const RACINE = FOSSILES.fossiles.find((f) => f.clef === "racine");

//  LE GABARIT TEL QU'IL SERA COLLÉ : c'est `templates/
//  ramener-un-fossile.a-coller.html`, dont on ne garde que le corps.
//  On ne recopie pas son texte ici — on sert le vrai fichier, donc
//  une faute de collage se verrait.
//
//  LA `codebox` EST HABILLÉE PAR FORUMACTIF, pas par nous : sa règle
//  `white-space: pre` vient de la feuille du forum, qu'on ne sert pas
//  ici. Sur les photos ses trois lignes se suivent donc à la file ;
//  en ligne elles sont bien l'une sous l'autre.
const GABARIT = lire("templates/ramener-un-fossile.a-coller.html")
  .replace(/^<!--[\s\S]*?-->\s*/, "");

const PAGE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>Ramener un fossile à la vie</title>
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
</head><body id="modernbb"><div id="container">
<div class="postbody"><div class="content">
${GABARIT}
</div></div>
</div></body></html>`;

//  LA PAGE DE RÉPONSE, avec la zone de saisie que Forumactif sert.
const REPONSE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>Répondre</title></head><body id="modernbb">
<textarea id="text_editor_textarea"></textarea>
</body></html>`;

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

const nav = await chromium.launch(CHROME === undefined ? {} : { executablePath: CHROME });
const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
await p.route("**/*", (r) => {
  const u = r.request().url();
  if (/\/fossiles$/.test(u)) {
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
  }
  if (/mode=reply/.test(u)) {
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: REPONSE });
  }
  if (/jetons\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("panneau-admin/jetons.css") });
  }
  if (/wild-mystery\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("css/wild-mystery.css") });
  }
  //  UNE VIGNETTE DE 1 × 1 : c'est la BOÎTE qu'on mesure, pas le
  //  dessin, et une image absente ferait un cadre vide qu'on prendrait
  //  pour une règle de mise en page.
  if (/\.png$/.test(u)) {
    return r.fulfill({
      contentType: "image/gif",
      body: Buffer.from(
        "R0lGODlhAQABAIAAAMzMzAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==",
        "base64",
      ),
    });
  }
  return r.fulfill({ status: 404, body: "" });
});

const regarder = () =>
  Array.from(document.querySelectorAll(".wm-fossiles__case")).map((li) => {
    const s = getComputedStyle(li);
    const img = li.querySelector(".wm-fossiles__image");
    const bouton = li.querySelector(".wm-fossiles__bouton");
    return {
      clef: li.dataset.wmFossile,
      a: li.dataset.wmA,
      nom: li.querySelector(".wm-fossiles__nom")?.textContent?.trim() ?? "",
      espece: li.querySelector(".wm-fossiles__espece")?.textContent?.trim() ?? "",
      compte: li.querySelector(".wm-fossiles__compte")?.textContent?.trim() ?? "",
      manque: li.querySelector(".wm-fossiles__manque")?.textContent?.trim() ?? null,
      bouton: bouton === null ? null : bouton.getAttribute("href"),
      gris: img === null ? null : getComputedStyle(img).filter,
      opacite: s.opacity,
    };
  });

await p.goto("https://exemple.test/fossiles", { waitUntil: "load" });
await p.addScriptTag({ path: R + "js/harnais-sommaire.js" });
await p.waitForTimeout(80);

// ── 1 · LE GABARIT PORTE LA PLACE, ET RIEN D'AUTRE ──────────────────
console.log("\n── le gabarit ──");
{
  const avant = await p.evaluate(() => ({
    cible: document.querySelector("[data-wm-fossiles]") !== null,
    vide: (document.querySelector("[data-wm-fossiles]")?.textContent ?? "").trim(),
    //  LE TEXTE DE CALLISTA EST DANS LA PAGE, et il doit y rester : le
    //  module remplit SA place, il ne touche pas au reste du message.
    paragraphes: document.querySelectorAll(".wm-annonce__texte").length,
    titre: document.querySelector(".wm-annonce__titre")?.textContent?.trim() ?? "",
  }));
  ok(
    "le gabarit porte la place de la planche, et elle part vide",
    avant.cible && avant.vide === "",
    avant,
  );
  //  SANS SCRIPT, LE SUJET SE LIT. C'est le même coût que la grille du
  //  répertoire, accepté pour la même raison : on ne peut pas coller
  //  un sac dans un message.
  ok(
    "et le sujet se lit sans script : trois paragraphes, un titre, un sous-titre",
    avant.paragraphes === 3 && avant.titre.includes("Prenez mon fossile !") &&
      avant.titre.includes("Ramener un fossile à la vie"),
    avant,
  );
}

// ── 2 · SANS RIEN DANS LE SAC ───────────────────────────────────────
console.log("\n── le sac vide ──");
{
  await p.evaluate(([f]) => globalThis.wmPoserLaPlanche(f, []), [FOSSILES]);
  const cases = await p.evaluate(regarder);
  ok(
    "les onze fossiles sont là, même ceux qu'on n'a pas",
    cases.length === FOSSILES.fossiles.length,
    cases.length,
  );
  ok(
    "tous à ×0, et tous en gris",
    cases.every((c) => c.compte === "×0" && c.a === "rien") &&
      cases.every((c) => c.gris === "grayscale(1)") &&
      cases.every((c) => Number(c.opacite) < 1),
    cases.slice(0, 2),
  );
  //  « ×0 » SEUL NE DIT PAS COMBIEN IL EN FAUT : à onze cases, on ne
  //  rouvre pas le règlement.
  ok(
    "et chacune dit ce qu'il faudrait",
    cases.every((c) => c.manque === "3 morceaux, ou le fossile entier"),
    cases[0]?.manque,
  );
  ok(
    "aucun bouton : il n'y a rien à réveiller",
    cases.every((c) => c.bouton === null),
    cases.filter((c) => c.bouton !== null).length,
  );
  //  L'ESPÈCE QU'IL REND est la vraie question devant un fossile, et
  //  le sujet ne la disait nulle part.
  ok(
    "chaque case dit quel pokémon elle rend",
    cases.every((c) => c.espece !== ""),
    cases.map((c) => [c.nom, c.espece]).slice(0, 3),
  );

  //  ── LES MARGES DE `p`, MESURÉES ─────────────────────────────────
  //
  //  `05-sujet.css` donne 16 px de marge basse à tout `<p>` d'un corps
  //  de message, avec une classe de plus que nos règles : il gagnait
  //  sur les trois `<p>` d'une case, et sur le mot. La planche était
  //  trois fois trop haute et le mot collé au paragraphe du dessus —
  //  invisible à la lecture du code, évident une fois mesuré.
  const marges = await p.evaluate(() => {
    const une = document.querySelector('[data-wm-fossile="racine"]');
    const m = (s) => getComputedStyle(une.querySelector(s));
    return {
      nom: m(".wm-fossiles__nom").marginBottom,
      espece: m(".wm-fossiles__espece").marginBottom,
      manqueHaut: m(".wm-fossiles__manque").marginTop,
      manqueBas: m(".wm-fossiles__manque").marginBottom,
      mot: getComputedStyle(document.querySelector(".wm-fossiles__mot")).marginTop,
    };
  });
  ok(
    "les marges de message ne gonflent pas les cases",
    marges.nom === "0px" && marges.espece === "0px" && marges.manqueBas === "0px" &&
      marges.manqueHaut === "4px",
    marges,
  );
  ok("et le mot garde son air au-dessus", marges.mot === "16px", marges.mot);
}

// ── 3 · DEUX MORCEAUX : EN COULEUR, MAIS PAS ENCORE ─────────────────
console.log("\n── deux morceaux ──");
{
  await p.evaluate(
    ([f, m]) => globalThis.wmPoserLaPlanche(f, [{ objetId: m, quantite: 2 }]),
    [FOSSILES, AMBRE.morceauId],
  );
  const cases = await p.evaluate(regarder);
  const ambre = cases.find((c) => c.clef === "ambre");
  ok(
    "« ×2 », en couleur, et pas de bouton",
    ambre.compte === "×2" && ambre.a === "morceaux" && ambre.gris === "none" &&
      ambre.bouton === null,
    ambre,
  );
  ok(
    "et elle dit combien il en manque",
    ambre.manque === "encore 1 morceau",
    ambre.manque,
  );
  //  LES AUTRES N'ONT PAS BOUGÉ : une case qui se colore parce que la
  //  voisine l'est serait pire que pas de couleur du tout.
  ok(
    "les dix autres restent à ×0",
    cases.filter((c) => c.compte === "×0").length === cases.length - 1,
    cases.filter((c) => c.compte !== "×0").map((c) => c.clef),
  );
}

// ── 4 · TROIS MORCEAUX : LE BOUTON PARAÎT ───────────────────────────
console.log("\n── trois morceaux ──");
{
  await p.evaluate(
    ([f, m]) => globalThis.wmPoserLaPlanche(f, [{ objetId: m, quantite: 3 }]),
    [FOSSILES, AMBRE.morceauId],
  );
  const ambre = (await p.evaluate(regarder)).find((c) => c.clef === "ambre");
  ok(
    "« ×3 » et le bouton « Ramener ce fossile à la vie »",
    ambre.compte === "×3" && ambre.bouton !== null && ambre.manque === null,
    ambre,
  );
  //  DEUX MORCEAUX ET TROIS MORCEAUX portent le même `data-wm-a` :
  //  c'est le bouton qui les sépare, donc c'est lui que la bordure
  //  doit suivre. Elle suivait `entier` et laissait cette case-ci
  //  plate, alors que c'est elle qu'on vient chercher.
  const bords = await p.evaluate(() =>
    ["ambre", "racine"].map((clef) => {
      const li = document.querySelector(`[data-wm-fossile="${clef}"]`);
      return { clef, pret: li.dataset.wmPret ?? null, bord: getComputedStyle(li).borderTopColor };
    })
  );
  ok(
    "et trois morceaux font se détacher la case, comme un entier",
    bords[0].pret === "oui" && bords[0].bord === "rgb(39, 94, 122)" &&
      bords[1].pret === null && bords[1].bord !== "rgb(39, 94, 122)",
    bords,
  );
  //  LE BOUTON MÈNE AU BON SUJET, AVEC CE QU'ON UTILISE : c'est tout
  //  ce que le fragment porte, et il est relu à l'arrivée.
  ok(
    "et il mène à la réponse de t99, en disant ce qu'on sort du sac",
    ambre.bouton.startsWith("/post?t=99&mode=reply#wm-fossile=") &&
      decodeURIComponent(ambre.bouton.split("#wm-fossile=")[1]) ===
        '{"f":"ambre","q":"morceaux"}',
    ambre.bouton,
  );
}

// ── 5 · UN FOSSILE ENTIER PASSE AVANT TROIS MORCEAUX ────────────────
console.log("\n── le fossile entier ──");
{
  await p.evaluate(
    ([f, e, m]) =>
      globalThis.wmPoserLaPlanche(f, [
        { objetId: e, quantite: 1 },
        { objetId: m, quantite: 3 },
      ]),
    [FOSSILES, AMBRE.id, AMBRE.morceauId],
  );
  const ambre = (await p.evaluate(regarder)).find((c) => c.clef === "ambre");
  //  « si vous possédez un fossile, il ne vous faudra qu'un seul
  //  morceau » : un entier en main se consomme avant d'en casser trois.
  ok(
    "l'entier l'emporte : « ×1 », et le fragment dit « entier »",
    ambre.compte === "×1" && ambre.a === "entier" &&
      decodeURIComponent(ambre.bouton).includes('"q":"entier"'),
    ambre,
  );
  //  ET LA CASE SE DÉTACHE : sur une planche de onze, c'est là qu'il y
  //  a quelque chose à faire.
  const bord = await p.evaluate(() =>
    getComputedStyle(document.querySelector('[data-wm-fossile="ambre"]')).borderTopColor
  );
  ok("et elle se détache des dix autres", bord === "rgb(39, 94, 122)", bord);
}

// ── 6 · UN AUTRE FOSSILE, UN AUTRE BOUTON ───────────────────────────
console.log("\n── deux à la fois ──");
{
  await p.evaluate(
    ([f, a, r]) =>
      globalThis.wmPoserLaPlanche(f, [
        { objetId: a, quantite: 1 },
        { objetId: r, quantite: 1 },
      ]),
    [FOSSILES, AMBRE.id, RACINE.id],
  );
  const cases = await p.evaluate(regarder);
  const avecBouton = cases.filter((c) => c.bouton !== null);
  ok(
    "deux fossiles entiers, deux boutons, chacun le sien",
    avecBouton.length === 2 &&
      avecBouton.every((c) => decodeURIComponent(c.bouton).includes(`"f":"${c.clef}"`)),
    avecBouton.map((c) => [c.clef, c.bouton]),
  );
}

// ── 7 · LA PAGE DE RÉPONSE SE REMPLIT ───────────────────────────────
console.log("\n── le formulaire ──");
{
  const q = await nav.newPage({ viewport: { width: 1280, height: 900 } });
  q.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await q.route("**/*", (r) => {
    const u = r.request().url();
    if (/mode=reply/.test(u)) {
      return r.fulfill({ contentType: "text/html; charset=utf-8", body: REPONSE });
    }
    return r.fulfill({ status: 404, body: "" });
  });
  await q.goto(
    'https://exemple.test/post?t=99&mode=reply#wm-fossile=' +
      encodeURIComponent('{"f":"ambre","q":"morceaux"}'),
    { waitUntil: "load" },
  );
  await q.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  await q.waitForTimeout(80);
  const vu = await q.evaluate(
    ([f]) => {
      const pose = globalThis.wmRemplirLaReponse(f);
      return {
        pose,
        texte: document.querySelector("#text_editor_textarea").value,
        //  LE FRAGMENT PART TOUT DE SUITE : rechargée, la page le
        //  rejouerait et doublerait le texte.
        hash: location.hash,
      };
    },
    [FOSSILES],
  );
  ok("le formulaire s'écrit", vu.pose === true && vu.texte !== "", vu.pose);
  //  LES TROIS LIGNES DE CALLISTA, mot pour mot, et la quatrième qui
  //  dit ce qu'on sort du sac — que le staff devait deviner.
  ok(
    "il garde les trois lignes du sujet, et en ajoute une",
    vu.texte.split("\n").length === 4 &&
      vu.texte.includes("Lien vers la carte dresseur :") &&
      vu.texte.includes('Scientifique aidant à la démarche : @"Pseudo du joueur"') &&
      vu.texte.includes("Nombre de morceaux de fossile : 3") &&
      vu.texte.includes("Ce que je sors de mon sac : 3 Morceaux de Vieil Ambre"),
    vu.texte,
  );
  ok("et le fragment est parti", vu.hash === "", vu.hash);

  //  ── ON N'ÉCRASE PAS UN BROUILLON ────────────────────────────────
  const garde = await q.evaluate(
    ([f]) => {
      const zone = document.querySelector("#text_editor_textarea");
      zone.value = "J'avais commencé à écrire.";
      location.hash = "wm-fossile=" + encodeURIComponent('{"f":"racine","q":"entier"}');
      globalThis.wmRemplirLaReponse(f);
      return zone.value;
    },
    [FOSSILES],
  );
  ok(
    "et un brouillon déjà commencé n'est pas perdu",
    garde.startsWith("J'avais commencé à écrire.") &&
      garde.includes("1 Fossile Racine"),
    garde,
  );

  //  ── UN FRAGMENT FABRIQUÉ NE DONNE RIEN ──────────────────────────
  //
  //  N'importe qui peut en écrire un et l'envoyer à quelqu'un d'autre.
  const faux = await q.evaluate(
    ([f]) => {
      const zone = document.querySelector("#text_editor_textarea");
      zone.value = "";
      location.hash = "wm-fossile=" + encodeURIComponent('{"f":"licorne","q":"entier"}');
      const pose = globalThis.wmRemplirLaReponse(f);
      return { pose, texte: zone.value };
    },
    [FOSSILES],
  );
  ok(
    "un fossile qui n'existe pas n'écrit rien",
    faux.pose === false && faux.texte === "",
    faux,
  );
  await q.close();
}

// ── 8 · ET AILLEURS SUR LE FORUM, RIEN ──────────────────────────────
console.log("\n── ailleurs ──");
{
  const q = await nav.newPage({ viewport: { width: 1280, height: 900 } });
  await q.route("**/*", (r) =>
    r.fulfill({
      contentType: "text/html; charset=utf-8",
      body: '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"></head>' +
        '<body id="modernbb"><p>un sujet ordinaire</p></body></html>',
    }));
  await q.goto("https://exemple.test/t1020-test", { waitUntil: "load" });
  await q.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  const pose = await q.evaluate(([f]) => globalThis.wmPoserLaPlanche(f, []), [FOSSILES]);
  ok("une page sans la place ne reçoit aucune planche", pose === 0, pose);
  await q.close();
}

if (Deno.args.includes("--photo")) {
  await p.evaluate(
    ([f, a, m, r]) =>
      globalThis.wmPoserLaPlanche(f, [
        { objetId: a, quantite: 1 },
        { objetId: m, quantite: 2 },
        { objetId: r, quantite: 3 },
      ]),
    [FOSSILES, AMBRE.id, FOSSILES.fossiles[1].morceauId, FOSSILES.fossiles[2].morceauId],
  );
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await p.waitForTimeout(80);
    await p.screenshot({ path: `${R}apercu-fossiles-${theme}.png`, fullPage: true });
    console.log(`photo : apercu-fossiles-${theme}.png`);
  }
}

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
