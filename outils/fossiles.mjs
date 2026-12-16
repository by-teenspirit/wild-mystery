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
import { ouvrirChromium } from "./chromium.mjs";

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

/*  ── LA MÊME PAGE, MAIS AVEC SCEDITOR DESSUS ───────────────────────

    « Quand je clique sur "Ramener ce fossile à la vie", ça ouvre la
    page de réponse mais elle ne contient rien. » — 8 décembre 2026.

    LA PAGE CI-DESSUS SERT UN TEXTAREA NU, et c'est pour ça que ce
    banc était vert sur du code cassé. Sur le vrai forum, SCEditor
    habille ce textarea ET LE CACHE : lui poser une valeur ne se voit
    nulle part. L'éditeur tient son propre contenu.

    LE FAUX ÉDITEUR GARDE SA VALEUR À PART du textarea — c'est tout
    l'intérêt : c'est ce qui distingue « rempli » de « rempli au
    mauvais endroit ». Un faux éditeur qui écrirait dans le textarea
    laisserait passer exactement le défaut qu'on vient de corriger.

    Et il n'existe QU'APRÈS un instant, comme le vrai : SCEditor se
    monte après nous. Le code doit donc l'attendre, et on mesure
    qu'il l'attend. */
const REPONSE_SCEDITOR = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>Répondre</title></head><body id="modernbb">
<form id="postingbox"><textarea id="text_editor_textarea" style="display:none"></textarea></form>
<script>
  window.__editeur = {
    valeur: "",
    focus: function () {},
    val: function (v) {
      if (v === undefined) return this.valeur;
      this.valeur = v;
      return this;
    }
  };
  //  MONTÉ APRÈS UN INSTANT, comme le vrai : jusque-là, jQuery répond
  //  qu'il n'y a pas d'instance.
  window.__monte = false;
  window.jQuery = function () {
    return { sceditor: function () {
      return window.__monte ? window.__editeur : undefined;
    } };
  };
  setTimeout(function () { window.__monte = true;
    document.body.appendChild(document.createElement("span")); }, 120);
<\/script>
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

const nav = await ouvrirChromium(chromium);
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
  //  LES VRAIES IMAGES DES FOSSILES, depuis le 7 décembre. Ce harnais
  //  servait une vignette de 1 × 1 à TOUT ce qui finit par `.png` —
  //  « c'est la boîte qu'on mesure, pas le dessin » — et c'est
  //  exactement ce qui a caché pendant une semaine que la planche
  //  n'avait aucune image à poser : la carte des vignettes ne
  //  connaissait aucun fossile. Un placeholder qui réussit toujours
  //  ne mesure pas ce qu'on croit.
  const img = /\/img\/(fossiles\/[a-z]+\/(?:entier|[123])\.png)$/.exec(u);
  if (img !== null) {
    return r.fulfill({
      contentType: "image/png",
      body: readFileSync(R + "img/" + img[1]),
    });
  }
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
    //  LE DESSIN EST L'UN OU L'AUTRE depuis le 7 décembre : le fossile
    //  entier, ou la pile de ses morceaux. Mesurer `__image` seule
    //  rendait `null` dès qu'une case montrait des morceaux, et
    //  l'assertion sur le gris lisait « pas d'image » comme « pas de
    //  gris ».
    const img = li.querySelector(".wm-fossiles__image, .wm-fossiles__morceau");
    const bouton = li.querySelector(".wm-fossiles__bouton");
    return {
      clef: li.dataset.wmFossile,
      a: li.dataset.wmA,
      moitie: li.dataset.wmMoitie ?? null,
      nom: li.querySelector(".wm-fossiles__nom")?.textContent?.trim() ?? "",
      espece: li.querySelector(".wm-fossiles__espece")?.textContent?.trim() ?? "",
      compte: li.querySelector(".wm-fossiles__compte")?.textContent?.trim() ?? "",
      manque: li.querySelector(".wm-fossiles__manque")?.textContent?.trim() ?? null,
      //  LE BOUTON CHOISIT, IL NE PART PLUS (9 décembre) : il n'a
      //  plus de `href`, il porte ce qu'il ajoute au panier. Ce que
      //  les assertions lisaient dans l'adresse se lit maintenant
      //  ici, et l'adresse se vérifie sur la barre, une fois cliqué.
      bouton: bouton === null ? null : {
        choix: bouton.dataset.wmChoix ?? null,
        avec: bouton.dataset.wmAvec ?? null,
        mot: bouton.textContent?.trim() ?? "",
        appuye: bouton.getAttribute("aria-pressed"),
      },
      gris: img === null ? null : getComputedStyle(img).filter,
      //  COMBIEN DE MORCEAUX SONT DESSINÉS, et c'est la vraie mesure
      //  du nouveau cadre : deux morceaux en main, deux images.
      morceaux: li.querySelectorAll(".wm-fossiles__morceau").length,
      //  LES CREUX, DEPUIS LE 16 DÉCEMBRE : les trois portions sont
      //  toujours dessinées, celles qu'on n'a pas en retrait. C'est ce
      //  qui fait qu'une case montre la forme à venir et pas seulement
      //  un chiffre.
      absents: li.querySelectorAll(".wm-fossiles__morceau--absent").length,
      //  LA LARGEUR RENDUE, pas la naturelle : les quinze vignettes du
      //  dépôt vont de 32×32 à 160×160, et c'est la case qui doit les
      //  ramener toutes à la même taille.
      large: img === null ? null : Math.round(img.getBoundingClientRect().width),
      entier: li.querySelector(".wm-fossiles__image") !== null,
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
    "les quinze fossiles sont là, même ceux qu'on n'a pas",
    cases.length === FOSSILES.fossiles.length,
    cases.length,
  );
  ok(
    "tous à 0/3, et le fossile entier en creux",
    cases.every((c) => c.compte === "0/3" && c.a === "rien"),
    cases.slice(0, 2),
  );
  //  ── LE CREUX A REMPLACÉ LE GRIS, 16 DÉCEMBRE ──────────────────
  //
  //  La case vide posait la vignette entière EN COULEUR, passée au
  //  gris par la feuille. Ça se lisait comme une image qui n'avait pas
  //  chargé. Elle dessine maintenant les trois portions en creux :
  //  c'est le même fossile, en devenir, et la fraction « 0/3 » dit
  //  qu'il n'en manque aucune de moins.
  ok(
    "les trois portions sont dessinées, et les trois sont en creux",
    cases.every((c) => c.absents === 3 && c.morceaux === 3),
    cases.slice(0, 2).map((c) => [c.clef, c.morceaux, c.absents]),
  );
  //  ET PLUS DE PHRASE : « 3 morceaux, ou le fossile entier » disait ce
  //  que « 0/3 » dit déjà, à deux centimètres de distance.
  ok(
    "et aucune phrase ne répète ce que la fraction dit",
    cases.every((c) => c.manque === null),
    cases.filter((c) => c.manque !== null).map((c) => [c.clef, c.manque]),
  );
  ok(
    "aucun bouton : il n'y a rien à réveiller",
    cases.every((c) => c.bouton === null),
    cases.filter((c) => c.bouton !== null).length,
  );
  //  L'ESPÈCE QU'IL REND est la vraie question devant un fossile, et
  //  le sujet ne la disait nulle part.
  //
  //  SAUF POUR LES QUATRE MOITIÉS, et ce n'est pas un trou : un
  //  Fossile Oiseau ne rend aucune espèce à lui seul. Écrire
  //  « Galvagon » sur sa case serait mentir dans les deux sens — il
  //  peut aussi donner Galvagla. Ce sont les rangées de paires, en
  //  dessous, qui disent les quatre espèces.
  const seuls = FOSSILES.fossiles.filter((f) => f.moitie == null).map((f) => f.objet);
  ok(
    "chaque case qui rend quelque chose dit quoi",
    cases.filter((c) => seuls.includes(c.nom)).every((c) => c.espece !== ""),
    cases.map((c) => [c.nom, c.espece]).slice(0, 3),
  );
  ok(
    "et les quatre moitiés n'en annoncent aucune",
    cases.filter((c) => !seuls.includes(c.nom)).length === 4 &&
      cases.filter((c) => !seuls.includes(c.nom)).every((c) => c.espece === ""),
    cases.filter((c) => !seuls.includes(c.nom)).map((c) => [c.nom, c.espece]),
  );

  //  ── LES MARGES DE `p`, MESURÉES ─────────────────────────────────
  //
  //  `05-sujet.css` donne 16 px de marge basse à tout `<p>` d'un corps
  //  de message, avec une classe de plus que nos règles : il gagnait
  //  sur les trois `<p>` d'une case, et sur le mot. La planche était
  //  trois fois trop haute et le mot collé au paragraphe du dessus —
  //  invisible à la lecture du code, évident une fois mesuré.
  //  LA PHRASE DE MANQUE NE VIT PLUS QUE SUR UNE MOITIÉ, depuis le 16
  //  décembre : ailleurs, la fraction « 2/3 » porte le compte ET le
  //  but, et répéter « encore 1 morceau » dirait deux fois la même
  //  chose dans la même case. On va donc chercher ses marges là où
  //  elle est restée.
  const marges = await p.evaluate(() => {
    const une = document.querySelector('[data-wm-fossile="racine"]');
    const m = (s) => getComputedStyle(une.querySelector(s));
    const manque = document.querySelector(".wm-fossiles__manque");
    return {
      nom: m(".wm-fossiles__nom").marginBottom,
      espece: m(".wm-fossiles__espece").marginBottom,
      manqueHaut: manque === null ? null : getComputedStyle(manque).marginTop,
      manqueBas: manque === null ? null : getComputedStyle(manque).marginBottom,
      mot: getComputedStyle(document.querySelector(".wm-fossiles__mot")).marginTop,
    };
  });
  ok(
    "les marges de message ne gonflent pas les cases",
    //  CE QU'ON MESURE EST LE 16 PX DE `05-sujet.css`, pas une valeur
    //  précise : un `<p>` d'un corps de message en reçoit seize, avec
    //  une classe de plus que nos règles, et il gagnait sur les trois
    //  `<p>` d'une case. La planche était trois fois trop haute.
    //
    //  LA PHRASE DE MANQUE A CHANGÉ DE VOISINAGE le 16 décembre : elle
    //  ne vit plus que sur une moitié prête, qui est dans une rangée de
    //  paire et non dans une case. Exiger ses 4 px d'alors mesurerait
    //  un détail de l'ancien agencement ; ce qui compte reste qu'aucune
    //  des quatre n'ait hérité des seize.
    marges.nom === "0px" && marges.espece === "0px" &&
      marges.manqueBas !== "16px" && marges.manqueHaut !== "16px",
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
    ambre.compte === "2/3" && ambre.a === "morceaux" && ambre.gris === "none" &&
      ambre.bouton === null,
    ambre,
  );
  //  ── DEUX MORCEAUX EN MAIN, DEUX MORCEAUX DESSINÉS ───────────────
  //
  //  C'est tout l'intérêt des images de Callista : ses morceaux sont
  //  découpés À LEUR PLACE, donc deux sur trois font un fossile aux
  //  deux tiers dessiné, et on voit du premier coup d'œil ce qui
  //  manque. Un chiffre seul ne montrait rien.
  ok(
    "et on voit LES TROIS portions, dont une en creux",
    ambre.morceaux === 3 && ambre.absents === 1 && ambre.entier === false,
    { morceaux: ambre.morceaux, absents: ambre.absents, entier: ambre.entier },
  );
  //  ── CE QUE LE CREUX APPORTE QUE LE CHIFFRE N'APPORTE PAS ──────
  //
  //  Les trois images d'un fossile sont trois PORTIONS superposées :
  //  réunies, elles redonnent le fossile entier. Dessiner la troisième
  //  en creux montre la forme qui vient — et c'est ce qu'elle a retenu
  //  des maquettes du 16 décembre, la fraction à côté disant le compte.
  ok(
    "et la phrase a disparu : « 2/3 » dit le compte et le but",
    ambre.manque === null,
    ambre.manque,
  );
  //  LES AUTRES N'ONT PAS BOUGÉ : une case qui se colore parce que la
  //  voisine l'est serait pire que pas de couleur du tout.
  ok(
    "les quatorze autres restent à ×0",
    cases.filter((c) => c.compte === "0/3").length === cases.length - 1,
    cases.filter((c) => c.compte !== "0/3").map((c) => c.clef),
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
    ambre.compte === "3/3" && ambre.bouton !== null && ambre.manque === null,
    ambre,
  );
  //  DEUX MORCEAUX ET TROIS MORCEAUX portent le même `data-wm-a` :
  //  c'est le bouton qui les sépare, donc c'est lui que la bordure
  //  doit suivre. Elle suivait `entier` et laissait cette case-ci
  //  plate, alors que c'est elle qu'on vient chercher.
  const bords = await p.evaluate(() =>
    ["ambre", "racine"].map((clef) => {
      const li = document.querySelector(`[data-wm-fossile="${clef}"]`);
      return {
        clef,
        pret: li.dataset.wmPret ?? null,
        bord: getComputedStyle(li).borderTopColor,
      };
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
  //  LE PANIER PART VERS LE BON SUJET, AVEC CE QU'ON UTILISE : c'est
  //  tout ce que le fragment porte, et il est relu à l'arrivée.
  const parti = await p.evaluate(() => {
    const b = document.querySelector('button[data-wm-choix="ambre"]');
    b.click();
    const a = document.querySelector(".wm-fossiles__partir");
    return {
      href: a?.getAttribute("href") ?? null,
      mot: a?.textContent?.trim() ?? "",
      compte: document.querySelector(".wm-fossiles__combien")?.textContent?.trim() ?? "",
      cache: document.querySelector(".wm-fossiles__panier")?.hidden,
    };
  });
  ok(
    "LE PANIER MÈNE À LA RÉPONSE DE t99, EN DISANT CE QU'ON SORT DU SAC",
    parti.href !== null &&
      parti.href.startsWith("/post?t=99&mode=reply#wm-fossile=") &&
      decodeURIComponent(parti.href.split("#wm-fossile=")[1]) ===
        '{"d":[{"f":"ambre","q":"morceaux"}]}',
    parti.href,
  );
  ok(
    "et la barre sort de sa cachette en disant combien",
    parti.cache === false && parti.compte === "1 pokémon à réveiller" &&
      parti.mot === "Faire la demande",
    JSON.stringify(parti),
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
    "l'entier l'emporte, et les morceaux restent comptés : « 3/3 + ×1 »",
    ambre.compte === "3/3 + ×1" && ambre.a === "entier" &&
      ambre.bouton.avec === "entier",
    ambre,
  );
  //  ET LA CASE SE DÉTACHE : sur une planche de quinze, c'est là qu'il y
  //  a quelque chose à faire.
  const bord = await p.evaluate(() =>
    getComputedStyle(document.querySelector('[data-wm-fossile="ambre"]')).borderTopColor
  );
  ok("et elle se détache des quatorze autres", bord === "rgb(39, 94, 122)", bord);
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
      avecBouton.every((c) => c.bouton.choix === c.clef),
    avecBouton.map((c) => [c.clef, c.bouton]),
  );

  //  ── DEUX D'UN COUP ──────────────────────────────────────────────
  //
  //  « Fossile : comment on en ramène plusieurs à la vie en même
  //  temps ? » — 9 décembre 2026. On ne pouvait pas : un clic, un
  //  fossile, un message. Le staff recevait trois demandes pour trois
  //  fossiles sortis du même sac le même soir.
  const deux = await p.evaluate(() => {
    for (const c of ["ambre", "racine"]) {
      document.querySelector(`button[data-wm-choix="${c}"]`).click();
    }
    const a = document.querySelector(".wm-fossiles__partir");
    const h = a?.getAttribute("href") ?? "";
    return {
      compte: document.querySelector(".wm-fossiles__combien")?.textContent?.trim() ?? "",
      mot: a?.textContent?.trim() ?? "",
      charge: JSON.parse(decodeURIComponent(h.slice(h.indexOf("#wm-fossile=") + 12))),
      appuyes: Array.from(document.querySelectorAll('button[aria-pressed="true"]')).length,
    };
  });
  ok(
    "LES DEUX PARTENT ENSEMBLE, DANS UNE SEULE ADRESSE",
    deux.charge.d.length === 2 &&
      deux.charge.d[0].f === "ambre" && deux.charge.d[1].f === "racine",
    JSON.stringify(deux.charge),
  );
  ok(
    "et la barre compte au pluriel, les deux cases marquées",
    deux.compte === "2 pokémons à réveiller" &&
      deux.mot === "Faire la demande (2)" && deux.appuyes === 2,
    JSON.stringify(deux),
  );

  //  ON RETIRE CE QU'ON A COCHÉ PAR ERREUR, et la barre repart à un.
  const retire = await p.evaluate(() => {
    document.querySelector('button[data-wm-choix="ambre"]').click();
    const a = document.querySelector(".wm-fossiles__partir");
    const h = a?.getAttribute("href") ?? "";
    return {
      compte: document.querySelector(".wm-fossiles__combien")?.textContent?.trim() ?? "",
      charge: JSON.parse(decodeURIComponent(h.slice(h.indexOf("#wm-fossile=") + 12))),
      cache: document.querySelector(".wm-fossiles__panier").hidden,
    };
  });
  ok(
    "LE MÊME BOUTON RETIRE CE QU'IL A MIS",
    retire.charge.d.length === 1 && retire.charge.d[0].f === "racine" &&
      retire.compte === "1 pokémon à réveiller" && retire.cache === false,
    JSON.stringify(retire),
  );

  //  ET LA BARRE DISPARAÎT QUAND LE PANIER SE VIDE : une barre vide
  //  dirait au joueur qu'il lui manque un geste, alors qu'il lui
  //  manque des morceaux.
  const vide = await p.evaluate(() => {
    document.querySelector('button[data-wm-choix="racine"]').click();
    const b = document.querySelector('button[data-wm-choix="racine"]');
    return {
      cache: document.querySelector(".wm-fossiles__panier").hidden,
      mot: b.textContent.trim(),
      appuye: b.getAttribute("aria-pressed"),
    };
  });
  ok(
    "LA BARRE SE RETIRE QUAND LE PANIER SE VIDE, ET LE BOUTON REPREND SON MOT",
    vide.cache === true && vide.mot === "Ajouter à la demande" &&
      vide.appuye === "false",
    JSON.stringify(vide),
  );
}

// ── 5 ter · LE MESSAGE D'UN PANIER DE DEUX ──────────────────────────
console.log("\n── deux fossiles dans un seul message ──");
{
  await p.evaluate(
    ([f, a, r]) =>
      globalThis.wmPoserLaPlanche(f, [
        { objetId: a, quantite: 1 },
        { objetId: r, quantite: 1 },
      ]),
    [FOSSILES, AMBRE.id, RACINE.id],
  );
  const lien = await p.evaluate(() => {
    for (const c of ["ambre", "racine"]) {
      document.querySelector(`button[data-wm-choix="${c}"]`).click();
    }
    return document.querySelector(".wm-fossiles__partir").getAttribute("href");
  });
  const q = await nav.newPage();
  await q.route(
    "**/*",
    (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: REPONSE }),
  );
  await q.goto(`https://exemple.test${lien}`);
  await q.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  await q.waitForTimeout(80);
  const texte = await q.evaluate(
    ([f]) => {
      globalThis.wmRemplirLaReponse(f);
      return document.querySelector("#text_editor_textarea").value;
    },
    [FOSSILES],
  );
  const l = texte.split("\n");
  ok(
    "LE MESSAGE DIT LE NOMBRE, PUIS UNE LIGNE PAR POKÉMON",
    l[0] === "Je souhaite ramener 2 pokémons à la vie :" &&
      l[1].startsWith("— Ptéra, avec mon Vieil Ambre.") &&
      l[2].startsWith("— "),
    texte,
  );
  ok(
    "ET UN SEUL MARQUEUR POUR LES DEUX",
    texte.split("[[WM-FOSSILE").length - 1 === 1 &&
      l.at(-1) === "[[WM-FOSSILE:ambre:entier|racine:entier]]",
    l.at(-1),
  );
  await q.close();
}

// ── 6 bis · LES QUATRE QUI VONT PAR DEUX ────────────────────────────
//
//  « Certains fonctionnent à 2 pour faire arriver un pokémon
//  différent. » — 7 décembre 2026.
//
//  CE QU'ON MESURE ICI, et qu'aucun test unitaire ne peut mesurer :
//  qu'une moitié n'ouvre AUCUN bouton toute seule, même avec le
//  fossile entier en main. Si elle en ouvrait un, la demande partirait
//  et la base la refuserait par « MOITIE_SEULE » cinq minutes plus
//  tard — un bouton qui mène à un refus est pire que pas de bouton.
console.log("\n── ceux qui vont par deux ──");
{
  const lignes = () =>
    Array.from(document.querySelectorAll(".wm-paires__ligne")).map((li) => ({
      paire: li.dataset.wmPaire,
      pret: li.dataset.wmPret ?? null,
      espece: li.querySelector(".wm-fossiles__espece")?.textContent?.trim() ?? "",
      manque: li.querySelector(".wm-fossiles__manque")?.textContent?.trim() ?? null,
      //  LE BOUTON D'UNE PAIRE CHOISIT, LUI AUSSI (9 décembre) : il
      //  porte les deux clefs dans `data-wm-choix`, « haut+bas ».
      bouton: li.querySelector(".wm-fossiles__bouton")?.dataset.wmChoix ?? null,
      avec: li.querySelector(".wm-fossiles__bouton")?.dataset.wmAvec ?? null,
      second: li.querySelector(".wm-fossiles__bouton")?.dataset.wmSecondAvec ?? null,
      cadres: li.querySelectorAll(".wm-fossiles__cadre").length,
    }));

  //  ── SAC VIDE ────────────────────────────────────────────────────
  await p.evaluate(([f]) => globalThis.wmPoserLaPlanche(f, []), [FOSSILES]);
  const vides = await p.evaluate(lignes);
  ok("les quatre paires sont là", vides.length === 4, vides.length);
  ok(
    "chacune dit son espèce et ses deux moitiés",
    vides.every((l) => l.espece !== "" && l.cadres === 2),
    vides.map((l) => [l.paire, l.espece]),
  );
  ok(
    "aucune n'est prête, et chacune dit ce qui manque",
    vides.every((l) => l.pret === null && l.bouton === null && /^il te manque /.test(l.manque)),
    vides[0],
  );

  //  ── UNE MOITIÉ SEULE, ENTIÈRE : TOUJOURS PAS DE BOUTON ──────────
  const OISEAU = FOSSILES.fossiles.find((f) => f.clef === "oiseau");
  const DRAGON = FOSSILES.fossiles.find((f) => f.clef === "dragon");
  await p.evaluate(
    ([f, o]) => globalThis.wmPoserLaPlanche(f, [{ objetId: o, quantite: 1 }]),
    [FOSSILES, OISEAU.id],
  );
  const seule = await p.evaluate(regarder);
  const oiseau = seule.find((c) => c.clef === "oiseau");
  ok(
    "UNE MOITIÉ ENTIÈRE N'OUVRE AUCUN BOUTON — elle ne réveille rien seule",
    oiseau.compte === "×1" && oiseau.bouton === null && oiseau.moitie === "haut",
    oiseau,
  );
  ok(
    "et elle le dit : il lui faut l'autre moitié",
    oiseau.manque === "prêt — il lui faut son autre moitié",
    oiseau.manque,
  );
  const demi = await p.evaluate(lignes);
  ok(
    "les deux paires de l'Oiseau ne manquent plus que d'un côté",
    demi.filter((l) => /^oiseau\+/.test(l.paire))
      .every((l) => l.pret === null && !/Oiseau/.test(l.manque)),
    demi.filter((l) => /^oiseau\+/.test(l.paire)).map((l) => l.manque),
  );

  //  ── LES DEUX MOITIÉS : LE BOUTON PARAÎT ─────────────────────────
  await p.evaluate(
    ([f, o, d]) =>
      globalThis.wmPoserLaPlanche(f, [
        { objetId: o, quantite: 1 },
        { objetId: d, quantite: 1 },
      ]),
    [FOSSILES, OISEAU.id, DRAGON.id],
  );
  const pretes = await p.evaluate(lignes);
  const galvagon = pretes.find((l) => l.paire === "oiseau+dragon");
  ok(
    "OISEAU + DRAGON : la ligne se détache et ouvre « Combiner les deux »",
    galvagon.pret === "oui" && galvagon.manque === null &&
      galvagon.bouton !== null && galvagon.espece === "Galvagon",
    galvagon,
  );
  //  LE FRAGMENT PORTE LES DEUX CLEFS, et dans le bon ordre : le haut
  //  d'abord. C'est ce que la base attend — `fossile_paire` ne connaît
  //  qu'un sens, et `demander_une_analyse` range avant de chercher.
  const partParDeux = await p.evaluate(() => {
    document.querySelector('button[data-wm-choix="oiseau+dragon"]').click();
    return document.querySelector(".wm-fossiles__partir")?.getAttribute("href") ?? "";
  });
  const charge = JSON.parse(
    decodeURIComponent(partParDeux.slice(partParDeux.indexOf("#wm-fossile=") + 12)),
  ).d[0];
  ok(
    "et le fragment dit les deux moitiés, le haut d'abord",
    charge.f === "oiseau" && charge.g === "dragon" && charge.q === "entier" &&
      charge.r === "entier",
    charge,
  );
  ok(
    "les trois autres paires attendent toujours",
    pretes.filter((l) => l.pret === "oui").length === 1,
    pretes.map((l) => [l.paire, l.pret]),
  );

  //  ── ET LE FORMULAIRE D'UNE PAIRE ────────────────────────────────
  const q = await nav.newPage();
  await q.route(
    "**/*",
    (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: REPONSE }),
  );
  await q.goto(`https://exemple.test${partParDeux}`);
  await q.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  await q.waitForTimeout(80);
  const texte = await q.evaluate(
    ([f]) => {
      globalThis.wmRemplirLaReponse(f);
      return document.querySelector("#text_editor_textarea").value;
    },
    [FOSSILES],
  );
  ok(
    "LE MESSAGE D'UNE PAIRE DIT LES DEUX FOSSILES ET CE QU'ILS DONNENT",
    //  UNE SEULE PHRASE POUR LES DEUX MOITIÉS, et c'est l'espèce de
    //  la PAIRE qu'elle nomme — ni l'une ni l'autre ne la rend seule.
    texte.split("\n")[0] ===
        "Je souhaite ramener Galvagon à la vie avec mon Fossile Oiseau " +
          "et mon Fossile Dragon." &&
      texte.split("\n").at(-1) === "[[WM-FOSSILE:oiseau:entier;dragon:entier]]",
    texte,
  );
  await q.close();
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
    "https://exemple.test/post?t=99&mode=reply#wm-fossile=" +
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
    //  UNE PHRASE DEPUIS LE 8 DÉCEMBRE, et plus les trois lignes du
    //  deux infos pour le moment » a retiré le scientifique du sujet,
    //  donc la ligne qui le demandait part aussi. La garder ferait
    //  répondre les joueurs à une question qui n'est plus posée.
    "LE MESSAGE EST UNE PHRASE, ET LE MARQUEUR EN DESSOUS",
    vu.texte.split("\n").length === 3 &&
      vu.texte.split("\n")[0] ===
        "Je souhaite ramener Ptéra à la vie avec mes 3 Morceaux de Vieil Ambre." &&
      vu.texte.split("\n")[1] === "" &&
      vu.texte.split("\n")[2] === "[[WM-FOSSILE:ambre:morceaux]]",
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
      garde.includes("mon Fossile Racine"),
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

// ── 7 bis · LE VRAI PAQUET, SUR UNE PAGE QUI A SCEDITOR ─────────────
//
//  LE BLOC 7 APPELLE `wmRemplirLaReponse` À LA MAIN, sur un textarea
//  nu. Il mesure donc ce que le texte DIT — ce qui est utile — mais
//  pas le chemin que le joueur emprunte, et c'est par là que le défaut
//  du 8 décembre est passé : le code écrivait dans le textarea, que
//  SCEditor cache, et le banc regardait ce même textarea.
//
//  ICI ON LIVRE `js/wild-mystery.js` et on laisse `poserLesFossiles`
//  partir toute seule, comme sur le forum. On regarde ensuite CE QUE
//  L'ÉDITEUR CONTIENT, pas ce que le textarea contient.
console.log("\n── le vrai paquet, avec SCEditor ──");
{
  const q = await nav.newPage({ viewport: { width: 1280, height: 900 } });
  const erreurs = [];
  q.on("pageerror", (e) => erreurs.push(e.message));
  await q.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === "/js/wild-mystery.js") {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/wild-mystery.js", "utf8"),
      });
    }
    if (u.pathname.endsWith("/fossiles.json")) {
      return r.fulfill({
        contentType: "application/json",
        body: readFileSync(R + "data/fossiles.json", "utf8"),
      });
    }
    if (u.pathname.startsWith("/data/")) {
      try {
        return r.fulfill({
          contentType: "application/json",
          body: readFileSync(R + u.pathname.slice(1), "utf8"),
        });
      } catch {
        return r.fulfill({ status: 404, body: "{}" });
      }
    }
    if (u.pathname.endsWith(".js")) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (/mode=reply/.test(r.request().url()) || u.pathname === "/post") {
      return r.fulfill({ contentType: "text/html; charset=utf-8", body: REPONSE_SCEDITOR });
    }
    return r.fulfill({ status: 404, body: "" });
  });
  await q.addInitScript(() => {
    globalThis._userdata = {
      user_id: 4,
      username: "Jake Dalziel",
      session_logged_in: 1,
      tpl_used: "modernbb",
    };
  });
  await q.goto(
    "https://exemple.test/post?t=99&mode=reply#wm-fossile=" +
      encodeURIComponent('{"f":"ambre","q":"morceaux"}'),
  );
  //  LE SCRIPT EST POSÉ PAR SON ADRESSE, pas par son chemin de
  //  disque : `RACINE` se déduit de l'adresse du script, et un script
  //  sans adresse ne trouve pas `fossiles.json`.
  await q.addScriptTag({ url: "https://exemple.test/js/wild-mystery.js" });
  //  ON ATTEND L'ÉDITEUR, pas un délai : il se monte après 120 ms
  //  dans ce gabarit, et le code doit le guetter.
  await q.waitForFunction(() => globalThis.__editeur?.valeur !== "", null, { timeout: 5000 })
    .catch(() => {});

  const vu = await q.evaluate(() => ({
    editeur: globalThis.__editeur?.valeur ?? "",
    //  LE TEXTAREA RESTE VIDE, et c'est la mesure qui compte : s'il
    //  portait le texte, on serait revenu au défaut du 8 décembre
    //  sans que rien ne tombe.
    textarea: document.querySelector("#text_editor_textarea")?.value ?? "",
    hash: location.hash,
  }));

  ok(
    "LE TEXTE ARRIVE DANS SCEDITOR, pas dans le textarea caché",
    //  LA PHRASE A CHANGÉ LE 8 DÉCEMBRE : « ça génère une réponse avec
    //  un joli code : Je souhaite ramener "tel" pokémon à la vie
    //  avec… ». Les trois lignes du vieux formulaire sont parties.
    vu.editeur.includes(
      "Je souhaite ramener Ptéra à la vie avec mes 3 Morceaux de Vieil Ambre.",
    ) &&
      vu.textarea === "",
    JSON.stringify({ editeur: vu.editeur.slice(0, 90), textarea: vu.textarea }),
  );
  //  ET LE MARQUEUR PART AVEC. « on met un marqueur sur le message, le
  //  maître du jeu passe derrière » : sans lui, la demande n'est
  //  qu'une phrase, et rien ne la distingue d'un RP.
  ok(
    "et le marqueur est dans le message",
    vu.editeur.includes("[[WM-FOSSILE:ambre:morceaux]]"),
    vu.editeur.slice(-40),
  );
  ok("et le fragment est parti", vu.hash === "", vu.hash);
  ok("la console est muette", erreurs.length === 0, erreurs.join(" | "));
  await q.close();
}

// ── LA DEMANDE, DESSINÉE ────────────────────────────────────────────
//
//  « Et on met un marqueur sur le message, le maître du jeu passe
//  derrière ? » — 8 décembre 2026. Le marqueur devient une carte : le
//  fossile, ce qu'on en sort, et l'espèce attendue.
console.log("\n── la demande dessinée ──");
{
  const q = await nav.newPage({ viewport: { width: 900, height: 900 } });
  const erreurs = [];
  q.on("pageerror", (e) => erreurs.push(e.message));
  //  DEUX MESSAGES : une demande simple et une paire. La paire est le
  //  cas qui compte — son espèce n'est celle d'aucune des deux
  //  moitiés, et une carte qui nommerait l'une des deux serait fausse.
  await q.route("**/*", (r) => {
    const u = new URL(r.request().url()).pathname;
    //  LE SWITCHEROO ET LE MONOMER SERVIS VIDES. Sans route, le serveur
    //  du harnais rend la page HTML en réponse et le navigateur essaie
    //  de l'exécuter : « Unexpected token < », deux fois, et le reste
    //  du script ne part jamais.
    if (/(monomer|switcheroo)\.js/.test(u)) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u === "/js/wild-mystery.js") {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/wild-mystery.js", "utf8"),
      });
    }
    if (u.startsWith("/data/")) {
      try {
        return r.fulfill({
          contentType: "application/json",
          body: readFileSync(R + u.slice(1), "utf8"),
        });
      } catch {
        return r.fulfill({ status: 404, body: "" });
      }
    }
    //  LES IMAGES DE FOSSILES VIENNENT DU DÉPÔT, pour de vrai. Sans
    //  cette route, le harnais leur rendait la page HTML : les cadres
    //  étaient vides et `naturalWidth` à zéro n'aurait rien prouvé —
    //  c'est l'erreur qui a laissé 134 vignettes cassées en boutique
    //  jusqu'au 8 décembre.
    //  `path` ET PAS `body` : `readFileSync` de Deno rend un
    //  Uint8Array, que Playwright ne reconnaît pas comme un corps
    //  binaire — l'image partait vide, et `naturalWidth` restait à
    //  zéro sur un code juste.
    if (/\/img\/fossiles\/.+\.png$/.test(u)) {
      return r.fulfill({
        contentType: "image/png",
        path: R + u.replace(/^.*\/img\//, "img/"),
      }).catch(() => r.fulfill({ status: 404, body: "" }));
    }
    return r.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
</head><body id="modernbb">
<div class="postbody"><div class="content">
<p>Le sujet des demandes porte la planche — c'est là que vivent les
boutons, et c'est là que les réponses arrivent.</p>
<div data-wm-fossiles></div>
</div></div>
<div class="postbody"><div class="content">
Je souhaite ramener Ptéra à la vie avec mes 3 Morceaux de Vieil Ambre.<br><br>[[WM-FOSSILE:ambre:morceaux]]
</div></div>
<div class="postbody"><div class="content">
Je souhaite ramener Galvagon à la vie avec mon Fossile Oiseau et mes 3 Morceaux de Fossile Dragon.<br><br>[[WM-FOSSILE:oiseau:entier;dragon:morceaux]]
</div></div>
<div class="postbody"><div class="content">un sujet ordinaire, sans marqueur</div></div>
</body></html>`,
    });
  });
  await q.goto("https://exemple.test/t99-ramener-un-fossile", { waitUntil: "load" });
  await q.addScriptTag({ url: "https://exemple.test/js/wild-mystery.js" });
  await q.waitForFunction(
    () => document.querySelectorAll(".wm-reveil").length >= 2,
    null,
    { timeout: 6000 },
  ).catch(() => {});

  //  ON FORCE LE CHARGEMENT AVANT DE MESURER. Les images sont en
  //  `loading="lazy"` et les cartes sont sous la ligne de flottaison :
  //  `naturalWidth` y vaut zéro même quand l'image existe. C'est le
  //  même piège qu'en boutique le 8 décembre.
  await q.evaluate(async () => {
    const toutes = [...document.querySelectorAll("img.wm-reveil__image")];
    for (const i of toutes) i.loading = "eager";
    await Promise.all(toutes.map((i) => i.decode().catch(() => {})));
  });

  const vu = await q.evaluate(() => {
    const cartes = [...document.querySelectorAll(".wm-reveil")].map((c) => ({
      titre: (c.querySelector(".wm-reveil__titre")?.textContent ?? "").trim(),
      pieces: [...c.querySelectorAll(".wm-reveil__piece")].map((li) => ({
        nom: (li.querySelector(".wm-reveil__nom")?.textContent ?? "").trim(),
        quoi: (li.querySelector(".wm-reveil__quoi")?.textContent ?? "").trim(),
        large: li.querySelector(".wm-reveil__image")?.naturalWidth ?? 0,
        src: li.querySelector(".wm-reveil__image")?.getAttribute("src") ?? null,
      })),
      //  LE MARQUEUR RESTE DANS LE MESSAGE, caché : c'est lui que le
      //  staff recopie, et le retirer de l'affichage le retirerait
      //  aussi d'une citation.
      marqueur: c.querySelector(".wm-marqueur")?.textContent ?? "",
      marqueurVu: (c.querySelector(".wm-marqueur")?.getBoundingClientRect().height ?? 0) > 0,
      //  LES TROIS FONDS, demandés le 14 décembre. Ce qui compte n'est
      //  pas leur valeur — elle changera — mais leur ÉTAGEMENT : la
      //  page, puis le cadre, puis les pièces. Trois niveaux, chacun
      //  distinct du précédent.
      fond: getComputedStyle(c).backgroundColor,
      fondDesPieces: [
        ...new Set(
          [...c.querySelectorAll(".wm-reveil__piece")]
            .map((li) => getComputedStyle(li).backgroundColor),
        ),
      ],
    }));
    return {
      cartes,
      //  AUCUN MARQUEUR VISIBLE. Il RESTE dans le message — caché dans
      //  la carte, pour qu'une citation l'emporte — donc compter le
      //  texte entier le trouverait toujours. Ce qui compte, c'est
      //  qu'aucun ne se voie.
      enClair: [...document.querySelectorAll(".postbody .content")]
        .filter((c) => /\[\[WM-FOSSILE:/.test(c.innerText ?? "")).length,
      phrases: (document.body.textContent.match(/Je souhaite ramener/g) ?? []).length,
      fondPage: getComputedStyle(document.body).backgroundColor,
    };
  });

  ok("deux cartes, et pas une de plus", vu.cartes.length === 2, `${vu.cartes.length}`);
  ok(
    "LA DEMANDE SIMPLE nomme l'espèce et ce qu'on sort",
    vu.cartes[0]?.titre === "Ramener Ptéra à la vie" &&
      vu.cartes[0]?.pieces.length === 1 &&
      vu.cartes[0]?.pieces[0].nom === "Vieil Ambre" &&
      vu.cartes[0]?.pieces[0].quoi === "3 morceaux",
    JSON.stringify(vu.cartes[0]),
  );
  //  L'ESPÈCE D'UNE PAIRE N'EST CELLE D'AUCUNE DES DEUX MOITIÉS :
  //  c'est tout l'intérêt des quatre de Galar, et une carte qui
  //  nommerait l'Oiseau serait fausse.
  ok(
    "LA PAIRE nomme ce que les deux donnent, et montre les deux",
    vu.cartes[1]?.titre === "Ramener Galvagon à la vie" &&
      vu.cartes[1]?.pieces.length === 2 &&
      vu.cartes[1]?.pieces[0].quoi === "le fossile entier",
    JSON.stringify(vu.cartes[1]),
  );
  ok(
    "les images sont là",
    vu.cartes.every((c) => c.pieces.every((p) => p.large > 0)),
    JSON.stringify(vu.cartes.map((c) => c.pieces.map((p) => [p.large, p.src]))),
  );
  ok("plus aucun marqueur en clair", vu.enClair === 0, `${vu.enClair}`);
  ok(
    "le marqueur est gardé, caché",
    vu.cartes.every((c) => /WM-FOSSILE/.test(c.marqueur) && !c.marqueurVu),
  );
  //  LA PHRASE RESTE : c'est elle qu'on lit sans JavaScript, et c'est
  //  elle qui part dans une citation.
  ok("et la phrase du joueur reste", vu.phrases === 2, `${vu.phrases}`);

  //  ── LES TROIS ÉTAGES DU CADRE (14 décembre) ─────────────────────
  //
  //  « Tu peux mettre un fond pour le card du labo. » Elle était
  //  blanche sur une page couleur sable : visible, mais comme un
  //  encart neutre plutôt que comme une des cartes du jeu.
  //
  //  CE QUI SE MESURE EST L'ÉTAGEMENT, pas la teinte — elle changera.
  //  La page, puis le cadre, puis les pièces : trois niveaux, chacun
  //  distinct du précédent. Les pièces sont passées de
  //  `surface-haute` à `surface` en même temps, parce que la première
  //  n'est qu'à cinq points de la teinte de terre que le cadre vient
  //  de prendre : sans ce décalage, une paire cessait de se lire comme
  //  deux morceaux.
  ok(
    "le cadre du labo ne porte plus le fond de la page",
    vu.cartes.every((c) => c.fond !== vu.fondPage),
    `${vu.cartes[0]?.fond} contre ${vu.fondPage}`,
  );
  ok(
    "les pièces se détachent du cadre",
    vu.cartes.every((c) => c.fondDesPieces.length === 1 && c.fondDesPieces[0] !== c.fond),
    vu.cartes.map((c) => `${c.fondDesPieces.join("/")} dans ${c.fond}`).join(" · "),
  );
  ok(
    "et les deux cartes sont habillées pareil",
    new Set(vu.cartes.map((c) => c.fond)).size === 1,
    [...new Set(vu.cartes.map((c) => c.fond))].join(" / "),
  );
  ok("la console est muette", erreurs.length === 0, erreurs.join(" | "));

  if (Deno.args.includes("--photo")) {
    const cadre = await q.evaluate(() => {
      const t = [...document.querySelectorAll(".wm-reveil")];
      const a = t[0].getBoundingClientRect(), z = t[t.length - 1].getBoundingClientRect();
      return {
        x: 0,
        y: Math.max(0, Math.round(a.top + scrollY) - 16),
        width: 900,
        height: Math.round(z.bottom - a.top) + 32,
      };
    });
    await q.screenshot({ path: `${R}apercu-demande-fossile.png`, clip: cadre, fullPage: true });
    console.log("photo : apercu-demande-fossile.png");
  }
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

// ── TOUS À LA MÊME TAILLE, 16 DÉCEMBRE ──────────────────────────────
//
//  « On peut faire en sorte que les fossiles aient tous la même
//  taille ? » Ils ne l'étaient pas : les vignettes du dépôt vont de
//  32×32 à 160×160, et `max-width` laissait une image plus petite que
//  sa boîte à SA taille. Fossile Plaque s'affichait à 32 px à côté
//  d'un Vieil Ambre à 72, dans des cases identiques.
//
//  ── ET CE CONTRÔLE A D'ABORD ÉTÉ UN FAUX VERT ──────────────────────
//
//  Je l'avais posé sur le sac vide. Depuis le 16 décembre, une case
//  vide dessine ses trois portions en creux — et les portions sont
//  déjà uniformes, leur règle écrit `width: 100%`. Il ne touchait donc
//  JAMAIS `.wm-fossiles__image`, et il passait au vert même avec le
//  défaut remis. Il mesure maintenant des ENTIERS, et les trois
//  extrêmes du dépôt : 32, 40 et 160 pixels de source.
console.log("\n── la même taille pour tous ──");
{
  await p.evaluate(
    ([f, ...ids]) =>
      globalThis.wmPoserLaPlanche(f, ids.map((id) => ({ objetId: id, quantite: 1 }))),
    [FOSSILES, 991008, 991001, 991005, 991010],
  );
  const vus = (await p.evaluate(regarder)).filter((c) => c.entier);
  ok(
    "quatre entiers de 32, 40, 160 et 160 pixels s'affichent à la même largeur",
    vus.length === 4 && new Set(vus.map((c) => c.large)).size === 1,
    { combien: vus.length, largeurs: [...new Set(vus.map((c) => c.large))] },
  );
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
