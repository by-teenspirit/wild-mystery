// ════════════════════════════════════════════════════════════════════
//  outils/fiche-de-liens.mjs — la fiche publiée, et le bouton de f78
//
//      deno task fiche-de-liens
//      deno run -A outils/fiche-de-liens.mjs --photo
//
//  COUVRE : css/43-la-fiche-de-liens.css
//           src/adaptateurs/navigateur/module-fiche-a-coller.ts
//
//  « Qu'on poste ici : /f78-repertoires-liens-rp quand on a cliqué sur
//  "poster ma fiche de liens" (depuis le carnet de bord) ou "nouveau
//  sujet" (depuis le forum). » — 3 décembre.
//
//  ── DEUX CHOSES, UN SEUL SUJET ──────────────────────────────────────
//
//  LA FICHE PUBLIÉE vit dans un message, sous `.postbody .content`.
//  C'est là que le piège de spécificité se joue — `#modernbb .postbody
//  .content p { margin: 0 0 16px }` gagne contre une règle à un
//  identifiant et une classe — et c'est pour ça que le modèle n'emploie
//  aucun `<p>`. Un `<p>` qui reviendrait dans la fabrique se verrait
//  ICI, et nulle part ailleurs.
//
//  LE BOUTON vit sur `/post?f=78&mode=newtopic`. Il remplit l'éditeur,
//  il n'envoie rien.
//
//  ── LE VRAI PAQUET, PAS UNE PORTE DÉROBÉE ───────────────────────────
//
//  Ce banc livre `js/wild-mystery.js` et laisse `poserLaFicheAEcrire`
//  partir toute seule, comme sur le forum : le laissez-passer est dans
//  `localStorage`, `supabase.json` est le vrai fichier, et
//  `fiche_a_publier` répond. Un banc qui appellerait le module par une
//  poignée exposée exprès mesurerait la poignée — c'est la leçon du
//  sommaire, écrite dans `js/harnais-sommaire.ts`, et celle du
//  messenger payée une seconde fois.
//
//  Le faux SCEditor garde sa valeur À PART du `textarea` : c'est ce qui
//  distingue « rempli » de « rempli au mauvais endroit ».
//
//  ── LE MODÈLE N'EST PAS ÉCRIT ICI ───────────────────────────────────
//
//  Il vient de `fiche_en_bbcode` (migrations 0110 et 0111), mesurée
//  contre un vrai PostgreSQL par
//  `src/contrat/fiche-de-liens.supabase.test.ts`. Ce que ce banc
//  mesure, c'est ce que le NAVIGATEUR en fait : les colonnes, les
//  marges, et qu'il ne déborde pas d'un message.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

/*  LA FICHE, telle que `fiche_en_bbcode` la rend : UNE SEULE LIGNE,
    parce que l'éditeur de Forumactif change chaque retour du code en
    `<br>`. Recopiée d'une vraie sortie de la fonction, jouée contre
    PostgreSQL — et c'est le contrat, pas ce banc, qui mesure qu'elle
    la rend encore. */
const FICHE = '<div class="wm-fdl"><div class="wm-fdl__tete">' +
  '<div class="wm-fdl__portrait"><img src="/avatar.png" alt=""></div>' +
  '<div class="wm-fdl__qui"><div class="wm-fdl__surtitre">Fiche de liens</div>' +
  '<div class="wm-fdl__nom">Jake Dalziel</div>' +
  '<div class="wm-fdl__traits">têtu · loyal</div>' +
  '<dl class="wm-fdl__champs"><dt>Âge</dt><dd>24 ans</dd>' +
  "<dt>Métier</dt><dd>Garde-pêche</dd></dl></div></div>" +
  '<div class="wm-fdl__bloc"><div class="wm-fdl__titre">Mon histoire</div>' +
  '<div class="wm-fdl__texte">Il a grandi au bord du lac.<br>' +
  "À seize ans il est parti.</div></div>" +
  '<div class="wm-fdl__bloc"><div class="wm-fdl__titre">Quelques dates</div>' +
  '<ul class="wm-fdl__dates"><li><span class="wm-fdl__quand">12/03/2019</span>' +
  '<span class="wm-fdl__date-titre">Le départ</span>' +
  '<span class="wm-fdl__date-dit">Il quitte la ferme.</span></li>' +
  '<li><span class="wm-fdl__quand">02/08/2021</span>' +
  '<span class="wm-fdl__date-titre">La première arène</span></li></ul></div>' +
  '<div class="wm-fdl__bloc"><div class="wm-fdl__titre">Mes liens</div>' +
  '<ul class="wm-fdl__liens wm-fdl__liens--2">' +
  '<li class="wm-fdl__lien"><span class="wm-fdl__lien-cadre">' +
  '<img src="/erin.png" alt="">' +
  '<span class="wm-fdl__lien-credit">par Oshiruko</span></span>' +
  '<span class="wm-fdl__lien-nom">Erin Kavanagh</span>' +
  '<span class="wm-fdl__lien-court">sa sœur de lac</span>' +
  '<span class="wm-fdl__lien-long">Elles ont grandi sur la même rive.<br>' +
  "Elle ne lui pardonne pas.</span></li>" +
  '<li class="wm-fdl__lien"><span class="wm-fdl__lien-nom">Xaden Dalziel</span>' +
  '<span class="wm-fdl__lien-court">le frère</span>' +
  '<span class="wm-fdl__lien-long">Un silence de six ans.</span></li></ul></div>' +
  '<div class="wm-fdl__bloc"><div class="wm-fdl__titre">Mes RP</div>' +
  '<ul class="wm-fdl__rp"><li class="wm-fdl__rp-ligne">' +
  '<span class="wm-fdl__rp-etat">en cours</span>' +
  '<a class="wm-fdl__rp-titre" href="/t1028-">La brume ne lève pas</a>' +
  '<span class="wm-fdl__rp-avec">avec Erin Kavanagh</span>' +
  '<span class="wm-fdl__rp-dit">On cherche le phare.</span></li></ul></div></div>';

const SUJET = (fiche) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>La fiche</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<div class="postbody"><div class="content">${fiche}</div></div>
</div></div></body></html>`;

/*  LA PAGE DE RÉDACTION DE FORUMACTIF, réduite à ce que le module
    cherche : le formulaire, le champ de titre, et le `textarea` que
    SCEditor habille. Le même gabarit que `outils/carte-bouton.mjs`,
    pour la même raison : c'est celui qu'on a relevé sur le forum. */
const POSTER = ({ brouillon = "", titre = "", avecEditeur = true }) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Poster un sujet</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<form id="postingbox" action="/post" method="post">
  <input type="text" name="subject" value="${titre}">
  <textarea name="message" id="text_editor_textarea" style="display:none">${brouillon}</textarea>
  <div class="sceditor-container"><iframe title="éditeur"></iframe></div>
  <input type="submit" name="post" value="Envoyer">
</form>
</div></div>
<script>
  window.__envoye = false;
  document.getElementById("postingbox").addEventListener("submit", function (e) {
    e.preventDefault();
    window.__envoye = true;
  });
  ${
    avecEditeur
      ? `window.__editeur = {
    valeur: ${JSON.stringify(brouillon)},
    focus: function () { window.__focus = true; },
    val: function (v) {
      if (v === undefined) return this.valeur;
      this.valeur = v;
      window.__ecritDansEditeur = v;
      return this;
    }
  };
  window.jQuery = function () { return { sceditor: function () { return window.__editeur; } }; };`
      : `window.jQuery = function () { return { sceditor: function () { return undefined; } }; };`
  }
</script>
</body></html>`;

let passes = 0;
const soucis = [];
function ok(quoi, vrai, detail) {
  if (vrai) {
    passes += 1;
    console.log(`  ok   ${quoi}`);
  } else {
    soucis.push(quoi);
    console.log(`   x   ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  }
}

const nav = await ouvrirChromium(chromium);

/** Monte une page du forum, avec le VRAI paquet livré.
 *
 *  `fiche` est ce que `fiche_a_publier` rendra : une chaîne, ou `null`
 *  pour un refus de la base. `laissez: false` monte la page sans
 *  laissez-passer — le bouton doit alors renvoyer au carnet plutôt
 *  qu'écrire une fiche vide. */
async function monter(
  {
    adresse,
    html,
    connecte = true,
    fiche = FICHE,
    laissez = true,
    large = 1100,
    etat = {},
    moi = 4,
    envoi = null,
  },
) {
  const p = await nav.newPage({ viewport: { width: large, height: 1000 } });
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));
  let demandes = 0;
  const appels = [];
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === "/js/wild-mystery.js") {
      return r.fulfill({ contentType: "text/javascript", body: lire("js/wild-mystery.js") });
    }
    if (u.pathname.endsWith(".js")) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    //  LA FONCTION SQL, et c'est la seule que ce chemin appelle.
    if (u.pathname === "/rest/v1/rpc/fiche_a_publier") {
      demandes += 1;
      return fiche === null
        ? r.fulfill({ status: 403, contentType: "application/json", body: "{}" })
        : r.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ texte: fiche, ...etat }),
        });
    }
    //  CE QUE LA PAGE DE LA FICHE PUBLIÉE DIT AU CARNET.
    if (
      u.pathname === "/rest/v1/rpc/fiche_retrouvee" ||
      u.pathname === "/rest/v1/rpc/fiche_est_publiee"
    ) {
      appels.push({
        fonction: u.pathname.split("/").pop(),
        corps: JSON.parse(r.request().postData() ?? "{}"),
      });
      return r.fulfill({ contentType: "application/json", body: '{"ok":true}' });
    }
    if (u.pathname.startsWith("/rest/v1/") || u.pathname.startsWith("/auth/")) {
      return r.fulfill({ status: 404, contentType: "application/json", body: "{}" });
    }
    if (u.pathname.startsWith("/data/")) {
      try {
        return r.fulfill({ contentType: "application/json", body: lire(u.pathname.slice(1)) });
      } catch {
        return r.fulfill({ status: 404, body: "{}" });
      }
    }
    //  LES IMAGES : c'est la boîte qu'on mesure, pas le dessin — mais
    //  elle doit avoir les PROPORTIONS d'un portrait, sinon la tête se
    //  mesure sur un carré qui n'existe pas.
    if (/\.(png|jpe?g|gif|webp)$/.test(u.pathname)) {
      return r.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300">' +
          '<rect width="200" height="300" fill="#cbb79f"/></svg>',
      });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
  });
  await p.addInitScript(({ co, moi, envoi }) => {
    globalThis._userdata = co
      ? { user_id: moi, username: "Jake Dalziel", session_logged_in: 1, tpl_used: "modernbb" }
      : { user_id: -1, session_logged_in: 0, tpl_used: "modernbb" };
    try {
      localStorage.clear();
      sessionStorage.clear();
      if (envoi !== null) sessionStorage.setItem("wm.fiche.envoyee", String(envoi));
    } catch { /* stockage refusé, tant pis */ }
  }, { co: connecte, moi, envoi });
  await p.goto("http://wild-mystery.test" + adresse);
  //  LE LAISSEZ-PASSER, POSÉ AVANT LE SCRIPT. Sans lui, le module sort
  //  avant tout réseau — et un banc qui l'oublierait mesurerait un
  //  refus en croyant mesurer une fiche.
  if (laissez) {
    await p.evaluate(() =>
      localStorage.setItem(
        "wm.carnet.laissez",
        JSON.stringify({
          jeton: "jeton-d-essai",
          rafraichir: "rafraichir-d-essai",
          expireLe: Date.now() + 3600_000,
        }),
      )
    );
  }
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(250);
  return { p, erreurs, demandes: () => demandes, appels };
}

const presence = (p) =>
  p.evaluate(() => {
    const b = document.querySelector("[data-wm-fiche-ecrire]");
    return {
      bouton: b === null ? null : (b.textContent ?? "").trim(),
      dit: (document.querySelector("[data-wm-fiche-dit]")?.textContent ?? "").trim(),
      //  DANS LE FORMULAIRE, pas en bas de page : un bouton posé après
      //  le bouton « Envoyer » serait trouvé par ce banc et vu par
      //  personne.
      dansLeFormulaire: b !== null && b.closest("#postingbox") !== null,
    };
  });

// ── 1 · le bouton se pose, et écrit dans l'éditeur ──────────────────
console.log("\n── le bouton, sur /post?f=78&mode=newtopic ──");
{
  const { p, erreurs, demandes } = await monter({
    adresse: "/post?f=78&mode=newtopic",
    html: POSTER({}),
  });
  const vu = await presence(p);
  ok(
    "le bouton est posé, dans le formulaire",
    vu.bouton === "Écrire ma fiche de liens" && vu.dansLeFormulaire,
    vu,
  );
  ok("et il dit d'où vient ce qu'il écrira", vu.dit.includes("carnet"), vu.dit);
  //  RIEN N'EST DEMANDÉ AVANT LE CLIC. Lire la fiche de quelqu'un à
  //  chaque arrivée sur le formulaire, c'est un appel par page vue
  //  pour une fiche que personne n'a demandée.
  ok("et rien n'a été demandé à la base avant le clic", demandes() === 0, demandes());

  await p.click("[data-wm-fiche-ecrire]");
  await p.waitForTimeout(400);
  const apres = await p.evaluate(() => ({
    editeur: globalThis.__ecritDansEditeur ?? null,
    zone: document.querySelector("#text_editor_textarea")?.value ?? "",
    titre: document.querySelector('input[name="subject"]')?.value ?? "",
    dit: (document.querySelector("[data-wm-fiche-resultat]")?.textContent ?? "").trim(),
    envoye: globalThis.__envoye === true,
  }));
  ok(
    "le clic écrit la fiche DANS L'ÉDITEUR, pas dans le textarea nu",
    typeof apres.editeur === "string" && apres.editeur.includes("wm-fdl"),
    { editeur: String(apres.editeur).slice(0, 40), zone: apres.zone.slice(0, 40) },
  );
  ok("le titre du sujet est posé", apres.titre === "Jake Dalziel", apres.titre);
  ok("et il dit de relire", apres.dit.includes("Relis"), apres.dit);
  //  « Aucun robot ne poste la fiche de son personnage » : le joueur
  //  clique, le script écrit, LE JOUEUR ENVOIE.
  ok("rien n'a été envoyé", apres.envoye === false);
  ok("et la console est muette", erreurs.length === 0, erreurs);
  await p.close();
}

// ── 2 · là où il ne doit pas se poser ───────────────────────────────
console.log("\n── et là où il ne se pose pas ──");
for (
  const cas of [
    { quoi: "sur un autre forum", adresse: "/post?f=12&mode=newtopic" },
    { quoi: "en réponse à la fiche d'un autre", adresse: "/post?f=78&mode=reply&t=1028" },
    { quoi: "en édition d'un message", adresse: "/post?f=78&mode=editpost&p=15900" },
    { quoi: "sur la page du forum", adresse: "/f78-repertoires-liens-rp" },
    { quoi: "pour un invité", adresse: "/post?f=78&mode=newtopic", connecte: false },
    {
      quoi: "et sans éditeur, rien du tout",
      adresse: "/post?f=78&mode=newtopic",
      sansEditeur: true,
    },
  ]
) {
  const { p } = await monter({
    adresse: cas.adresse,
    connecte: cas.connecte ?? true,
    html: POSTER({ avecEditeur: cas.sansEditeur !== true }),
  });
  const vu = await presence(p);
  ok(cas.quoi + " : aucun bouton", vu.bouton === null, vu);
  await p.close();
}

// ── 3 · ce qu'il fait quand il ne peut pas lire la fiche ────────────
console.log("\n── quand la fiche ne se lit pas ──");
for (
  const cas of [
    { quoi: "la base refuse", fiche: null, laissez: true },
    { quoi: "pas de laissez-passer", fiche: FICHE, laissez: false },
    { quoi: "une fiche vide", fiche: "   ", laissez: true },
  ]
) {
  const { p } = await monter({
    adresse: "/post?f=78&mode=newtopic",
    html: POSTER({}),
    fiche: cas.fiche,
    laissez: cas.laissez,
  });
  await p.click("[data-wm-fiche-ecrire]");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    editeur: globalThis.__ecritDansEditeur ?? null,
    titre: document.querySelector('input[name="subject"]')?.value ?? "",
    dit: (document.querySelector("[data-wm-fiche-resultat]")?.textContent ?? "").trim(),
    //  ET LE BOUTON REDEVIENT CLIQUABLE : un bouton grisé après un
    //  refus passager laisse recharger la page pour seule issue.
    grise: document.querySelector("[data-wm-fiche-ecrire]")?.disabled === true,
  }));
  //  ON NE COLLE PAS UNE FICHE VIDE. Un modèle sans contenu posté dans
  //  le répertoire y reste, et personne ne saura qu'il attendait le
  //  carnet.
  ok(
    `${cas.quoi} : rien n'est collé, et ça renvoie au carnet`,
    vu.editeur === null && vu.titre === "" && vu.dit.includes("carnet de bord"),
    vu,
  );
  ok(`${cas.quoi} : le bouton reste cliquable`, vu.grise === false);
  await p.close();
}

// ── 4 · un brouillon commencé n'est pas écrasé ──────────────────────
console.log("\n── et le brouillon de quelqu'un ──");
{
  const { p } = await monter({
    adresse: "/post?f=78&mode=newtopic",
    html: POSTER({ brouillon: "je commence par une phrase", titre: "Ma fiche à moi" }),
  });
  await p.click("[data-wm-fiche-ecrire]");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    editeur: globalThis.__ecritDansEditeur ?? "",
    titre: document.querySelector('input[name="subject"]')?.value ?? "",
  }));
  ok(
    "la fiche se met À LA SUITE du brouillon",
    vu.editeur.startsWith("je commence par une phrase") && vu.editeur.includes("wm-fdl"),
    vu.editeur.slice(0, 60),
  );
  //  ON N'ÉCRASE PAS CE QUE LE JOUEUR A TAPÉ : il a peut-être écrit son
  //  titre avant de cliquer.
  ok("et le titre qu'il avait écrit reste", vu.titre === "Ma fiche à moi", vu.titre);
  await p.close();
}

// ── 5 · la fiche publiée, dans un message ───────────────────────────
console.log("\n── la fiche, dans un sujet de 760 ──");
{
  const { p, erreurs } = await monter({
    adresse: "/t1-sa-fiche",
    html: SUJET(FICHE),
    large: 760,
  });
  const vu = await p.evaluate(() => {
    const r = (s) => {
      const e = document.querySelector(s);
      if (e === null) return null;
      const b = e.getBoundingClientRect();
      return { l: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.left) };
    };
    const liens = document.querySelector(".wm-fdl__liens");
    return {
      tete: r(".wm-fdl__tete"),
      portrait: r(".wm-fdl__portrait"),
      qui: r(".wm-fdl__qui"),
      colonnes: liens === null ? "" : getComputedStyle(liens).gridTemplateColumns,
      //  AUCUN `<p>` DANS LE MODÈLE : c'est la seule défense contre
      //  `#modernbb .postbody .content p`, qui gagne contre une règle
      //  à un identifiant et une classe.
      paragraphes: document.querySelectorAll(".wm-fdl p").length,
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
      //  LE CRÉDIT EST POSÉ SUR L'IMAGE, pas sous le texte : « image &
      //  crédit » vont ensemble.
      credit: (() => {
        const c = document.querySelector(".wm-fdl__lien-credit");
        const i = document.querySelector(".wm-fdl__lien-cadre img");
        if (c === null || i === null) return null;
        const bc = c.getBoundingClientRect(), bi = i.getBoundingClientRect();
        return bc.bottom <= bi.bottom + 1 && bc.top >= bi.top - 1;
      })(),
      //  LA DATE EST UNE COLONNE, et le titre une autre : c'est ce qui
      //  fait qu'on lit une chronologie en descendant la gauche.
      //
      //  ON MESURE LES DEUX LIGNES, PAS UNE. Sur une seule, « la date
      //  est à gauche du titre » est vrai du simple flux en ligne : la
      //  mesure passait sans la feuille, donc elle ne mesurait rien.
      //  Ce qu'une grille donne et que le flux ne donne pas, c'est que
      //  les deux dates partagent un bord, et les deux titres un
      //  autre — même quand la première date est plus courte.
      dateEnColonne: (() => {
        const q = [...document.querySelectorAll(".wm-fdl__quand")];
        const t = [...document.querySelectorAll(".wm-fdl__date-titre")];
        if (q.length < 2 || t.length < 2) return null;
        const g = (e) => Math.round(e.getBoundingClientRect().left);
        return g(q[0]) === g(q[1]) && g(t[0]) === g(t[1]) &&
          g(t[0]) > Math.round(q[0].getBoundingClientRect().right);
      })(),
    };
  });

  ok("la fiche tient dans la colonne du message", !vu.deborde, vu);
  ok("le modèle n'emploie aucun <p>", vu.paragraphes === 0, { paragraphes: vu.paragraphes });
  ok(
    "les liens sont sur deux colonnes, comme le réglage le dit",
    vu.colonnes.split(" ").length === 2,
    vu.colonnes,
  );
  //  LE PORTRAIT ET LE NOM CÔTE À CÔTE, pas l'un sous l'autre. « on a
  //  l'avatar et les champs classiques » — et deux blocs empilés
  //  satisfaisaient « le portrait est à gauche » sans que la tête soit
  //  en deux colonnes.
  ok(
    "le portrait et le nom sont côte à côte",
    vu.qui.x >= vu.portrait.x + vu.portrait.l,
    { portrait: vu.portrait, qui: vu.qui },
  );
  ok("le crédit est posé SUR l'image", vu.credit === true, vu.credit);
  ok("la date est dans sa colonne, le titre dans la sienne", vu.dateEnColonne === true);
  ok("et la console est muette", erreurs.length === 0, erreurs);
  await p.close();
}

// ── 6 · une et trois colonnes ───────────────────────────────────────
console.log("\n── une, deux, trois colonnes ──");
for (const combien of [1, 3]) {
  const { p } = await monter({
    adresse: "/t1-sa-fiche",
    html: SUJET(FICHE.replace("wm-fdl__liens--2", `wm-fdl__liens--${combien}`)),
    large: 760,
  });
  const colonnes = await p.evaluate(() =>
    getComputedStyle(document.querySelector(".wm-fdl__liens")).gridTemplateColumns.split(" ")
      .length
  );
  ok(`« ${combien} par ligne » donne ${combien} colonne(s)`, colonnes === combien, colonnes);
  await p.close();
}

// ── 7 · le téléphone ────────────────────────────────────────────────
console.log("\n── à 390 de large ──");
{
  const { p } = await monter({ adresse: "/t1-sa-fiche", html: SUJET(FICHE), large: 390 });
  const vu = await p.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth + 1,
    //  TROIS COLONNES DANS 320 PX NE SONT PAS TROIS COLONNES, ce sont
    //  trois mots par ligne. La règle de repli doit battre `--2` et
    //  `--3`, qui ont la même spécificité et viennent avant.
    colonnes: getComputedStyle(document.querySelector(".wm-fdl__liens"))
      .gridTemplateColumns.split(" ").length,
  }));
  ok("rien ne déborde", !vu.deborde, vu);
  ok("les liens repassent en une colonne", vu.colonnes === 1, vu.colonnes);
  await p.close();
}

// ── la fiche publiée, sur son sujet ──────────────────────────────────
//
//  « il ne détecte pas que ma fiche de liens est publiée et ne
//  l'actualise pas » ; « on peut faire un bouton sinon pour actualiser
//  la fiche ? » — 23 décembre, /t1039.

/*  LE SUJET DE LA FICHE, réduit à ce que la page lit : le fil d'Ariane
    (jamais le menu, qui liste f78 partout), le premier message, son
    auteur dans `.postprofile-name`, et la fiche dans `.content`. */
const SUJET_PUBLIE = ({ auteur = 4, forum = "/f78-repertoires-liens-rp", fiche = FICHE } = {}) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Jake Dalziel</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
</head><body id="modernbb"><div id="container"><div id="main-content">
<nav class="wm-sujet__ariane"><a href="/c1-premiers-pas">Premiers pas</a><a href="${forum}">Répertoires</a></nav>
<div class="post" id="p15876">
  <div class="postprofile"><div class="postprofile-name"><a href="/u${auteur}">Jake Dalziel</a></div></div>
  <div class="postbody"><div class="content">${fiche}</div></div>
</div>
<div class="post" id="p15890">
  <div class="postprofile"><div class="postprofile-name"><a href="/u5">Erin Kavanagh</a></div></div>
  <div class="postbody"><div class="content">Une réponse.</div></div>
</div>
</div></div></body></html>`;

const ceQuiSePose = (p) =>
  p.evaluate(() => {
    const b = document.querySelector("[data-wm-fiche-actualiser]");
    return {
      bouton: b === null ? null : (b.textContent ?? "").trim(),
      vers: b?.getAttribute("href") ?? null,
      dit: (document.querySelector("[data-wm-fiche-publiee-dit]")?.textContent ?? "").trim(),
      sousLePremier: b !== null && b.closest("#p15876") !== null &&
        b.closest(".content") === null,
      combien: document.querySelectorAll("[data-wm-fiche-actualiser]").length,
    };
  });

console.log("\n── la fiche publiée, sur son sujet ──");
{
  const { p, erreurs, appels } = await monter({
    adresse: "/t1039-jake-dalziel",
    html: SUJET_PUBLIE(),
    etat: { sujetId: null, messageId: null, publieLe: null, aChange: false },
  });
  await p.waitForTimeout(250);
  const vu = await ceQuiSePose(p);
  const retrouvee = appels.find((a) => a.fonction === "fiche_retrouvee");
  ok(
    "SA FICHE INCONNUE DU CARNET SE RETROUVE : le sujet et le message lui sont donnés",
    retrouvee?.corps?.p?.sujetId === 1039 && retrouvee?.corps?.p?.messageId === 15876 &&
      retrouvee?.corps?.p?.forumUserId === 4 && appels.length === 1,
    appels,
  );
  ok(
    "LE BOUTON « ACTUALISER MA FICHE » SE POSE SOUS LE PREMIER MESSAGE, hors du texte",
    vu.bouton === "Actualiser ma fiche" && vu.sousLePremier && vu.combien === 1,
    vu,
  );
  ok(
    "il rouvre l'édition de CE message, avec le drapeau de la fiche",
    vu.vers === "/post?p=15876&mode=editpost&wm=fiche",
    vu.vers,
  );
  ok(
    "ET IL NE LA DIT PAS À JOUR : le carnet ne sait pas quelle version est en ligne",
    /a changé/.test(vu.dit),
    vu.dit,
  );
  ok("aucune erreur", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p, appels, demandes } = await monter({
    adresse: "/t1039-jake-dalziel",
    html: SUJET_PUBLIE(),
    moi: 5,
  });
  await p.waitForTimeout(250);
  const vu = await ceQuiSePose(p);
  ok(
    "UN AUTRE MEMBRE QUI LIT LA FICHE NE DÉCLARE RIEN et ne voit pas de bouton",
    vu.combien === 0 && appels.length === 0 && demandes() === 0,
    { vu, appels, demandes: demandes() },
  );
  await p.close();
}

{
  const { p, appels } = await monter({
    adresse: "/t1040-une-presentation",
    html: SUJET_PUBLIE({ forum: "/f7-presentations" }),
  });
  await p.waitForTimeout(250);
  ok(
    "hors du forum des fiches, rien ne se pose",
    (await ceQuiSePose(p)).combien === 0 && appels.length === 0,
    appels,
  );
  await p.close();
}

{
  const { p, appels } = await monter({
    adresse: "/t1039-jake-dalziel",
    html: SUJET_PUBLIE(),
    etat: { sujetId: 1039, messageId: 15876, publieLe: "2026-12-20T10:00:00Z", aChange: true },
  });
  await p.waitForTimeout(250);
  const vu = await ceQuiSePose(p);
  ok(
    "UNE FICHE DÉJÀ CONNUE N'EST PAS REDÉCLARÉE, et le bouton propose de l'actualiser",
    appels.length === 0 && vu.bouton === "Actualiser ma fiche" && /a changé/.test(vu.dit),
    { appels, vu },
  );
  await p.close();
}

{
  const { p, appels } = await monter({
    adresse: "/t1039-jake-dalziel",
    html: SUJET_PUBLIE(),
    etat: { sujetId: 1039, messageId: 15876, publieLe: "2026-12-20T10:00:00Z", aChange: true },
    envoi: Date.now(),
  });
  await p.waitForTimeout(250);
  const vu = await ceQuiSePose(p);
  const reste = await p.evaluate(() => sessionStorage.getItem("wm.fiche.envoyee"));
  ok(
    "EN REVENANT D'UN ENVOI, LA FICHE EST DITE PUBLIÉE ET À JOUR",
    appels.length === 1 && appels[0].fonction === "fiche_est_publiee" &&
      appels[0].corps?.p?.messageId === 15876 && /à jour/.test(vu.dit) && reste === null,
    { appels, vu, reste },
  );
  await p.close();
}

console.log("\n── l'édition demandée par « Actualiser » ──");
{
  const { p, erreurs } = await monter({
    adresse: "/post?p=15876&mode=editpost&wm=fiche",
    html: POSTER({
      brouillon: "<div class=\"wm-fdl\"><div>l'ancienne fiche</div></div>\n[i]Un mot à moi.[/i]",
      titre: "Jake Dalziel",
    }),
  });
  await p.waitForTimeout(250);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    dit: (document.querySelector("[data-wm-fiche-actualisation]")?.textContent ?? "").trim(),
    envoye: globalThis.__envoye,
  }));
  ok(
    "LA FICHE À JOUR REMPLACE L'ANCIENNE, garde ce qui est écrit autour, et rien n'est envoyé",
    vu.ecrit === `${FICHE}\n[i]Un mot à moi.[/i]` && vu.envoye === false &&
      /Relis-la, et envoie/.test(vu.dit),
    vu,
  );
  await p.click('#postingbox input[type="submit"]');
  const retenu = await p.evaluate(() => sessionStorage.getItem("wm.fiche.envoyee"));
  ok("ET L'ENVOI EST RETENU pour que le sujet la dise à jour", /^\d+$/.test(retenu ?? ""), retenu);
  ok("aucune erreur", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p } = await monter({
    adresse: "/post?p=15876&mode=editpost&wm=fiche",
    html: POSTER({ brouillon: "Un message qui n'est pas une fiche." }),
  });
  await p.waitForTimeout(250);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    dit: (document.querySelector("[data-wm-fiche-actualisation]")?.textContent ?? "").trim(),
  }));
  ok(
    "UN MESSAGE SANS FICHE N'EST PAS RÉÉCRIT, même avec le drapeau",
    vu.ecrit === null && /ne contient pas ta fiche/.test(vu.dit),
    vu,
  );
  await p.close();
}

{
  const { p } = await monter({
    adresse: "/post?p=15876&mode=editpost",
    html: POSTER({ brouillon: "Une faute à corriger." }),
  });
  await p.waitForTimeout(250);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    note: document.querySelector("[data-wm-fiche-actualisation]") !== null,
  }));
  ok(
    "UNE ÉDITION SANS LE DRAPEAU N'EST PAS TOUCHÉE",
    vu.ecrit === null && !vu.note,
    vu,
  );
  await p.close();
}

{
  const { p } = await monter({
    adresse: "/post?p=15876&mode=editpost&wm=fiche",
    html: POSTER({ brouillon: "Ma fiche d'avant." }),
    fiche: null,
  });
  await p.waitForTimeout(250);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    dit: (document.querySelector("[data-wm-fiche-actualisation]")?.textContent ?? "").trim(),
  }));
  ok(
    "SI LA FICHE NE SE LIT PAS, LE MESSAGE N'EST PAS EFFACÉ, et la page le dit",
    vu.ecrit === null && /pas été touché/.test(vu.dit),
    vu,
  );
  await p.close();
}

if (Deno.args.includes("--photo")) {
  const { p } = await monter({ adresse: "/t1-sa-fiche", html: SUJET(FICHE), large: 860 });
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await p.waitForTimeout(100);
    await p.screenshot({ path: `${R}apercu-fiche-de-liens-${theme}.png`, fullPage: true });
    console.log(`photo : apercu-fiche-de-liens-${theme}.png`);
  }
  await p.close();
}

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
if (soucis.length > 0) Deno.exit(1);
