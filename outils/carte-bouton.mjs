// ════════════════════════════════════════════════════════════════════
//  outils/carte-bouton.mjs — le bouton qui écrit sa carte, sur /f45
//
//      deno task carte-bouton
//
//  « Au lieu que le staff poste la Trainer Card des joueurs, c'est
//  possible que la personne peut poster elle-même sa trainer card ?
//  avec un bouton ? […] Ce que je veux, c'est poster la Trainer Card
//  ici : /f45 » — 1er décembre.
//
//  ── CE QU'AUCUN TEST DENO NE PEUT DIRE ──────────────────────────────
//
//  Où le bouton se pose, et surtout OÙ IL NE SE POSE PAS. Un bouton
//  « écrire MA carte » qui apparaîtrait en réponse au sujet de
//  quelqu'un d'autre écrirait sa carte dans le message d'un autre — et
//  c'est le genre de chose qu'on ne voit qu'en montant la page.
//
//  Et que l'éditeur reçoive VRAIMENT le code. Le faux SCEditor garde sa
//  valeur à part du `textarea` : c'est ce qui distingue « rempli » de
//  « rempli au mauvais endroit ». La leçon est celle du signalement, le
//  30 novembre.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");

/** La page de rédaction, avec son SCEditor masqué et son champ de
 *  titre. `avecEditeur: false` monte la même page sans éditeur : le
 *  bouton ne doit alors pas se poser du tout. */
const pageDeRedaction = ({ avecEditeur = true, brouillon = "", titre = "" }) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Poster un sujet</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}</style>
</head><body id="modernbb">
<form id="postingbox" action="/post" method="post">
  <input type="text" name="subject" value="${titre}">
  <textarea name="message" id="text_editor_textarea" style="display:none">${brouillon}</textarea>
  <div class="sceditor-container"><iframe title="éditeur"></iframe></div>
  <input type="submit" name="post" value="Envoyer">
</form>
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

/** Une page de profil, telle que `avatarParmi` sait la lire : une image
 *  dont la classe contient « avatar ». */
const PROFIL = `<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body>
<img class="avatar" src="https://exemple.test/jake.jpg" width="200" alt="">
</body></html>`;

let fautes = 0;
const ok = (quoi, bon, detail = "") => {
  if (bon) console.log("  ok   " + quoi + (detail === "" ? "" : " — " + detail));
  else {
    fautes += 1;
    console.log("   ✗ " + quoi + (detail === "" ? "" : " — " + JSON.stringify(detail)));
  }
};

const nav = await ouvrirChromium(chromium);

/** Monte une page, avec `_userdata` posé avant le paquet comme sur le
 *  forum. `arenes: false` fait refuser `data/arenes.json`. */
async function monter({ url, html, connecte = true, profil = true, arenes = true }) {
  const p = await nav.newPage({ viewport: { width: 1100, height: 900 } });
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === "/js/wild-mystery.js") {
      return r.fulfill({ contentType: "text/javascript", body: lire("js/wild-mystery.js") });
    }
    if (u.pathname.endsWith(".js")) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u.pathname === "/data/arenes.json" && !arenes) {
      return r.fulfill({ status: 503, body: "" });
    }
    if (u.pathname.startsWith("/data/")) {
      try {
        return r.fulfill({ contentType: "application/json", body: lire(u.pathname.slice(1)) });
      } catch {
        return r.fulfill({ status: 404, body: "{}" });
      }
    }
    //  LE PROFIL, d'où vient l'avatar. Sans lui, le module doit poser
    //  une adresse VIDE et le dire — pas inventer une image.
    if (/^\/u\d+$/.test(u.pathname)) {
      return profil
        ? r.fulfill({ contentType: "text/html; charset=utf-8", body: PROFIL })
        : r.fulfill({ status: 404, body: "" });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
  });
  await p.addInitScript((co) => {
    globalThis._userdata = co
      ? { user_id: 4, username: "Jake Dalziel", session_logged_in: 1, tpl_used: "modernbb" }
      : { user_id: -1, session_logged_in: 0, tpl_used: "modernbb" };
    //  LE CACHE D'AVATAR EST VIDÉ : `avatarDe` retient dans
    //  `localStorage`, et un essai qui héritait du précédent mesurerait
    //  le cache plutôt que la lecture.
    try {
      localStorage.clear();
    } catch { /* stockage refusé, tant pis */ }
  }, connecte);
  await p.goto("http://wild-mystery.test" + url);
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(200);
  return { p, erreurs };
}

const presence = (p) =>
  p.evaluate(() => {
    const b = document.querySelector("[data-wm-carte-ecrire]");
    return {
      present: b !== null,
      texte: b?.textContent ?? null,
      dit: document.querySelector("[data-wm-carte-dit]")?.textContent ?? null,
      avantLeFormulaire: b?.closest(".wm-carte-bouton")?.nextElementSibling?.id ?? null,
    };
  });

// ════════════════════════════════════════════════════════════════════
console.log("\n── où le bouton se pose, et où il ne se pose pas ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, erreurs } = await monter({
    url: "/post?f=45&mode=newtopic",
    html: pageDeRedaction({}),
  });
  const vu = await presence(p);
  ok("sur /f45, en nouveau sujet, le bouton est là", vu.present, vu);
  ok("il dit ce qu'il écrit", /carte de dresseur/i.test(vu.texte ?? ""), vu.texte);
  //  CE QU'IL DIT AVANT LE CLIC EST LA RÉPONSE À « ET POUR ACTUALISER ? »
  ok(
    "et il dit que la carte se remplit toute seule",
    /remplit toute seule/i.test(vu.dit ?? "") && /rien à actualiser/i.test(vu.dit ?? ""),
    vu.dit,
  );
  ok("il se range avant le formulaire", vu.avantLeFormulaire === "postingbox", vu);
  ok("et rien n'a crié", erreurs.length === 0, erreurs.join(" | "));
  await p.close();
}

for (
  const [quoi, url] of [
    ["dans une AUTRE section", "/post?f=7&mode=newtopic"],
    ["en RÉPONSE à la carte de quelqu'un d'autre", "/post?f=45&mode=reply&t=1200"],
    ["en ÉDITION d'un message", "/post?p=15999&mode=editpost"],
    ["sans numéro de section", "/post?mode=newtopic"],
  ]
) {
  const { p } = await monter({ url, html: pageDeRedaction({}) });
  const vu = await presence(p);
  ok(`${quoi}, pas de bouton`, vu.present === false, vu);
  await p.close();
}

{
  const { p } = await monter({
    url: "/post?f=45&mode=newtopic",
    html: pageDeRedaction({}),
    connecte: false,
  });
  ok("déconnectée, pas de bouton", (await presence(p)).present === false);
  await p.close();
}

{
  //  SANS ÉDITEUR, PAS DE BOUTON. Un bouton qui ne peut rien écrire
  //  vaut moins que pas de bouton : il dit qu'on peut, et il ne peut
  //  pas.
  const { p } = await monter({
    url: "/post?f=45&mode=newtopic",
    html: pageDeRedaction({ avecEditeur: false }),
  });
  ok("sans éditeur, pas de bouton", (await presence(p)).present === false);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── ce qu'un clic écrit ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, erreurs } = await monter({
    url: "/post?f=45&mode=newtopic",
    html: pageDeRedaction({}),
  });
  await p.click("[data-wm-carte-ecrire]");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    //  DANS L'ÉDITEUR, et pas dans le `textarea` : c'est ce qui
    //  distingue « rempli » de « rempli au mauvais endroit ».
    code: globalThis.__ecritDansEditeur ?? null,
    textarea: document.querySelector("#text_editor_textarea").value,
    titre: document.querySelector('input[name="subject"]').value,
    dit: document.querySelector("[data-wm-carte-resultat]")?.textContent ?? null,
    focus: globalThis.__focus === true,
    envoye: globalThis.__envoye,
  }));
  ok("le code part DANS l'éditeur", (vu.code ?? "").includes("data-wm-tcard"), {
    debut: (vu.code ?? "").slice(0, 60),
  });
  ok(
    "avec son pseudo, son numéro sur quatre chiffres, et son avatar du profil",
    (vu.code ?? "").includes(">Jake Dalziel<") &&
      (vu.code ?? "").includes("Dresseur nº 0004") &&
      (vu.code ?? "").includes('src="https://exemple.test/jake.jpg"'),
    {
      pseudo: (vu.code ?? "").includes(">Jake Dalziel<"),
      numero: (vu.code ?? "").includes("Dresseur nº 0004"),
      avatar: (vu.code ?? "").includes("https://exemple.test/jake.jpg"),
    },
  );
  ok(
    "et plus aucune valeur d'attente",
    !(vu.code ?? "").includes("TON PERSONNAGE") &&
      !(vu.code ?? "").includes("ADRESSE DE TON AVATAR"),
    "",
  );
  ok(
    "les onze badges et les six places y sont",
    (() => {
      const c = vu.code ?? "";
      return (c.split("data-wm-badge=").length - 1) === 11 &&
        (c.split("wm-tcard__pkmn--libre").length - 1) === 6;
    })(),
    {
      badges: (vu.code ?? "").split("data-wm-badge=").length - 1,
      places: (vu.code ?? "").split("wm-tcard__pkmn--libre").length - 1,
    },
  );
  ok(
    "le titre du sujet est « Trainer Card de » plus son pseudo",
    vu.titre === "Trainer Card de Jake Dalziel",
    vu.titre,
  );
  ok("le curseur part dans l'éditeur", vu.focus, "");
  //  AUCUN ROBOT NE POSTE : « le joueur clique, notre JavaScript écrit,
  //  le joueur envoie ». Le formulaire ne doit PAS être parti.
  ok("et RIEN n'a été envoyé", vu.envoye === false, vu);
  ok("il dit que c'est écrit", /relis-le et envoie/i.test(vu.dit ?? ""), vu.dit);
  ok("rien n'a crié", erreurs.length === 0, erreurs.join(" | "));
  await p.close();
}

{
  //  ── ON N'ÉCRASE NI LE BROUILLON NI LE TITRE DÉJÀ TAPÉS ──────────
  const { p } = await monter({
    url: "/post?f=45&mode=newtopic",
    html: pageDeRedaction({ brouillon: "J'avais commencé à écrire.", titre: "Ma carte à moi" }),
  });
  await p.click("[data-wm-carte-ecrire]");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    code: globalThis.__ecritDansEditeur ?? "",
    titre: document.querySelector('input[name="subject"]').value,
  }));
  ok(
    "un brouillon est gardé, le code se met à la suite",
    vu.code.startsWith("J'avais commencé à écrire.") && vu.code.includes("data-wm-tcard"),
    vu.code.slice(0, 50),
  );
  ok("et un titre déjà tapé n'est pas remplacé", vu.titre === "Ma carte à moi", vu.titre);
  await p.close();
}

{
  //  ── SANS AVATAR TROUVÉ, L'ADRESSE RESTE VIDE ET ON LE DIT ───────
  const { p } = await monter({
    url: "/post?f=45&mode=newtopic",
    html: pageDeRedaction({}),
    profil: false,
  });
  await p.click("[data-wm-carte-ecrire]");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    code: globalThis.__ecritDansEditeur ?? "",
    dit: document.querySelector("[data-wm-carte-resultat]")?.textContent ?? null,
  }));
  ok(
    "sans avatar, l'adresse est vide — pas inventée",
    vu.code.includes('src=""') && !vu.code.includes("ADRESSE DE TON AVATAR"),
    vu.code.slice(0, 160),
  );
  ok(
    "et le message dit qu'il reste cette ligne à remplir",
    /avatar n'a pas été trouvé/i.test(vu.dit ?? ""),
    vu.dit,
  );
  await p.close();
}

{
  //  ── SANS LES ARÈNES, RIEN N'EST ÉCRIT ───────────────────────────
  //
  //  Une carte sans ses badges se collerait et resterait sans badges
  //  pour toujours : le script les ALLUME, il ne les crée pas. Mieux
  //  vaut ne rien écrire et le dire.
  const { p } = await monter({
    url: "/post?f=45&mode=newtopic",
    html: pageDeRedaction({}),
    arenes: false,
  });
  await p.click("[data-wm-carte-ecrire]");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => ({
    code: globalThis.__ecritDansEditeur ?? null,
    dit: document.querySelector("[data-wm-carte-resultat]")?.textContent ?? null,
    rendu: document.querySelector("[data-wm-carte-ecrire]")?.disabled === false,
  }));
  ok("sans les arènes, rien n'est écrit", vu.code === null, vu.code);
  ok("et le bouton le dit", /arènes n'a pas pu être lue/i.test(vu.dit ?? ""), vu.dit);
  //  ET IL REDEVIENT CLIQUABLE : une panne de réseau passe, et le
  //  joueur doit pouvoir réessayer sans recharger.
  ok("et il redevient cliquable", vu.rendu === true, vu);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── venu du carnet : un seul clic ──");
// ════════════════════════════════════════════════════════════════════
{
  //  « On peut pas plutôt avoir le bouton ici : "Poster ma Trainer
  //  Card" [sur le carnet] » — 1er décembre. Le lien du carnet porte
  //  `#wm-carte`, et ce module écrit alors SANS attendre un second
  //  clic : c'est tout l'objet du lien.
  const { p, erreurs } = await monter({
    url: "/post?f=45&mode=newtopic#wm-carte",
    html: pageDeRedaction({}),
  });
  await p.waitForTimeout(500);
  const vu = await p.evaluate(() => ({
    code: globalThis.__ecritDansEditeur ?? null,
    titre: document.querySelector('input[name="subject"]').value,
    dit: document.querySelector("[data-wm-carte-resultat]")?.textContent ?? null,
    envoye: globalThis.__envoye,
  }));
  ok(
    "venu du carnet, le code est écrit SANS second clic",
    (vu.code ?? "").includes("data-wm-tcard") && (vu.code ?? "").includes(">Jake Dalziel<"),
    { debut: (vu.code ?? "").slice(0, 50) },
  );
  ok(
    "et le titre est posé en entier — « Trainer Card de Jake Dalziel »",
    vu.titre === "Trainer Card de Jake Dalziel",
    vu.titre,
  );
  //  ET TOUJOURS RIEN D'ENVOYÉ. « Le joueur clique, notre JavaScript
  //  écrit, le joueur envoie » : un lien qui postait tout seul serait
  //  un robot qui poste à la place de quelqu'un.
  ok("et RIEN n'a été envoyé pour autant", vu.envoye === false, vu);
  ok("rien n'a crié", erreurs.length === 0, erreurs.join(" | "));
  await p.close();
}

{
  //  UN AUTRE FRAGMENT N'ÉCRIT RIEN. Forumactif en pose lui-même —
  //  `#quick_reply`, `#15739` — et écrire un message parce que
  //  quelqu'un a suivi une ancre serait une surprise désagréable.
  const { p } = await monter({
    url: "/post?f=45&mode=newtopic#quick_reply",
    html: pageDeRedaction({}),
  });
  await p.waitForTimeout(500);
  const vu = await p.evaluate(() => ({
    code: globalThis.__ecritDansEditeur ?? null,
    bouton: document.querySelector("[data-wm-carte-ecrire]") !== null,
  }));
  ok(
    "un autre fragment n'écrit rien, et laisse le bouton",
    vu.code === null && vu.bouton === true,
    vu,
  );
  await p.close();
}

/*  ── L'ÉDITEUR ARRIVE APRÈS NOUS ───────────────────────────────────

    « Le bouton s'affiche dans le carnet. Par contre, quand je clique
    dessus, le message qui s'ouvre est vide. » — 1er décembre.

    ET CE HARNAIS NE POUVAIT PAS LE VOIR. Sa page de rédaction définit
    `window.jQuery` ET son faux SCEditor dans le HTML, donc AVANT que
    le paquet soit injecté : l'éditeur était toujours là au premier
    essai du module. Sur le vrai `/post`, SCEditor est monté par le
    script de Forumactif, après nous — `editeurDeLaPage` rendait `null`,
    le module sortait proprement, et personne ne repassait.

    C'est la leçon des sprites, encore : un harnais qui sert d'avance la
    pièce qui manque mesure parfaitement un chemin que personne ne
    prend. Ici l'éditeur arrive en retard, comme sur le forum, et avec
    une mutation du DOM — c'est elle que le guetteur attend.  */
{
  const sansEditeur = pageDeRedaction({ avecEditeur: false })
    //  ON RETIRE AUSSI LE CONTENEUR : sur le vrai forum c'est son
    //  arrivée qui mute le DOM, et le guetteur se réveille là-dessus.
    .replace('<div class="sceditor-container"><iframe title="éditeur"></iframe></div>', "");
  const { p, erreurs } = await monter({
    url: "/post?f=45&mode=newtopic#wm-carte",
    html: sansEditeur,
  });

  //  AVANT : RIEN. C'est l'état que Callista a vu.
  const avant = await p.evaluate(() => ({
    bouton: document.querySelector("[data-wm-carte-ecrire]") !== null,
    code: globalThis.__ecritDansEditeur ?? null,
  }));
  ok(
    "tant que l'éditeur n'est pas monté, le module ne pose rien",
    avant.bouton === false && avant.code === null,
    avant,
  );

  //  PUIS FORUMACTIF MONTE SON ÉDITEUR.
  await p.evaluate(() => {
    globalThis.__editeur = {
      valeur: "",
      focus: function () {
        globalThis.__focus = true;
      },
      val: function (v) {
        if (v === undefined) return this.valeur;
        this.valeur = v;
        globalThis.__ecritDansEditeur = v;
        return this;
      },
    };
    globalThis.jQuery = function () {
      return {
        sceditor: function () {
          return globalThis.__editeur;
        },
      };
    };
    const bac = document.createElement("div");
    bac.className = "sceditor-container";
    bac.append(document.createElement("iframe"));
    document.querySelector("#postingbox").append(bac);
  });
  await p.waitForTimeout(600);

  const apres = await p.evaluate(() => ({
    bouton: document.querySelector("[data-wm-carte-ecrire]") !== null,
    code: globalThis.__ecritDansEditeur ?? null,
    titre: document.querySelector('input[name="subject"]').value,
    envoye: globalThis.__envoye,
  }));
  ok(
    "dès qu'il est là, le bouton se pose et le code du carnet s'écrit",
    apres.bouton === true && (apres.code ?? "").includes("data-wm-tcard") &&
      (apres.code ?? "").includes(">Jake Dalziel<"),
    { bouton: apres.bouton, debut: (apres.code ?? "").slice(0, 50) },
  );
  ok(
    "et le titre arrive avec",
    apres.titre === "Trainer Card de Jake Dalziel",
    apres.titre,
  );
  ok("et rien n'a été envoyé", apres.envoye === false, String(apres.envoye));
  ok("rien n'a crié", erreurs.length === 0, erreurs.join(" | "));
  await p.close();
}

await nav.close();
console.log(fautes === 0 ? "\nTOUT PASSE." : `\n${fautes} DÉFAUT(S).`);
if (fautes > 0) Deno.exit(1);
