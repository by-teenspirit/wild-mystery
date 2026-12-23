// ════════════════════════════════════════════════════════════════════
//  outils/carte-bouton.mjs — un nouveau sujet dans /f45
//
//      deno task carte-bouton
//
//  LE NOM EST RESTÉ, LE BOUTON EST PARTI. Il écrivait sa carte au joueur
//  pendant que le Maître du Jeu en postait une aussi. « Le maître du
//  jeu » — 23 décembre. Ce harnais tient ce qui reste : on dit au joueur
//  qu'il n'a rien à poster, là et seulement là, et rien ne s'écrit.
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
 *  forum. */
async function monter({ url, html, connecte = true }) {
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
    if (u.pathname.startsWith("/data/")) {
      try {
        return r.fulfill({ contentType: "application/json", body: lire(u.pathname.slice(1)) });
      } catch {
        return r.fulfill({ status: 404, body: "{}" });
      }
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
  });
  await p.addInitScript((co) => {
    globalThis._userdata = co
      ? { user_id: 4, username: "Jake Dalziel", session_logged_in: 1, tpl_used: "modernbb" }
      : { user_id: -1, session_logged_in: 0, tpl_used: "modernbb" };
  }, connecte);
  await p.goto("http://wild-mystery.test" + url);
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(200);
  return { p, erreurs };
}

const presence = (p) =>
  p.evaluate(() => {
    const d = document.querySelector("[data-wm-carte-dit]");
    return {
      dit: d?.textContent ?? null,
      vers: d?.querySelector("a")?.getAttribute("href") ?? null,
      avantLeFormulaire: d?.closest(".wm-carte-bouton")?.nextElementSibling?.id ?? null,
      bouton: document.querySelector("[data-wm-carte-ecrire]") !== null,
      code: globalThis.__ecritDansEditeur ?? null,
      titre: document.querySelector('input[name="subject"]').value,
      envoye: globalThis.__envoye,
    };
  });

//  L'ANCIEN LIEN DU CARNET (`#wm-carte`) TRAÎNE DANS DES PAGES OUVERTES :
//  il n'écrit plus rien non plus.
for (const fragment of ["", "#wm-carte"]) {
  const { p, erreurs } = await monter({
    url: `/post?f=45&mode=newtopic${fragment}`,
    html: pageDeRedaction({}),
  });
  const vu = await presence(p);
  ok(
    `nouveau sujet dans /f45${fragment} : on dit que le Maître du Jeu s'en charge`,
    /rien à poster/.test(vu.dit ?? "") && /Maître du Jeu/.test(vu.dit ?? "") &&
      vu.vers === "/f45-cartes-dresseur" && vu.avantLeFormulaire === "postingbox",
    vu,
  );
  ok(
    "   plus de bouton, et rien ne s'écrit ni ne part",
    !vu.bouton && vu.code === null && vu.titre === "" && vu.envoye === false,
    vu,
  );
  ok("   et rien n'a crié", erreurs.length === 0, erreurs.join(" | "));
  await p.close();
}

for (
  const [quoi, url] of [
    ["dans une AUTRE section", "/post?f=7&mode=newtopic"],
    ["en RÉPONSE", "/post?f=45&mode=reply&t=1200"],
    ["en ÉDITION d'un message", "/post?p=15999&mode=editpost"],
  ]
) {
  const { p } = await monter({ url, html: pageDeRedaction({}) });
  const vu = await presence(p);
  ok(`${quoi}, pas de phrase`, vu.dit === null, vu);
  await p.close();
}

await nav.close();
console.log(fautes === 0 ? "\nTOUT PASSE." : `\n${fautes} DÉFAUT(S).`);
if (fautes > 0) Deno.exit(1);
