// ════════════════════════════════════════════════════════════════════
//  outils/passation.mjs — le texte du carnet, posé dans le formulaire
//  du forum, dans un vrai navigateur.
//
//  COUVRE : src/adaptateurs/navigateur/passation.ts
//  (la décision est dans `src/navigateur/brouillon.ts`, testée à
//   part ; ici on regarde ce que le module FAIT sur trois pages.)
//
//  ── CE QU'AUCUN TEST SANS NAVIGATEUR NE VERRAIT ────────────────────
//
//    · L'ÉDITEUR N'EST PAS LE TEXTAREA. Forumactif masque le
//      `<textarea name="message">` sous un SCEditor et écrase sa
//      valeur à l'envoi : écrire dedans donne un message VIDE, sans
//      la moindre erreur. Le harnais monte un faux SCEditor et
//      vérifie que c'est LUI qu'on remplit ;
//    · LE TEXTE NE SE POSE QUE DANS LA PAGE QUI L'ATTEND. Une
//      réponse déposée dans le premier formulaire qui passe mettrait
//      le texte d'un RP dans un autre sujet ;
//    · LA CLÉ EST EFFACÉE APRÈS. Un texte qui ressurgit le lendemain
//      dans un formulaire qu'on vient d'ouvrir est un défaut ;
//    · RIEN N'EST ÉCRASÉ. Si le champ contient déjà quelque chose, on
//      ne pose pas — et on le dit ;
//    · RIEN N'EST ENVOYÉ. Le `submit` est écouté, et le contrôle
//      échoue s'il part tout seul : « aucun robot ne poste ».
//
//  Lancé par `deno task passation`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";
import { ouvrirChromium } from "./chromium.mjs";
import { CLEF_PASSATION, ecrirePassation } from "../src/navigateur/brouillon.ts";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");

const TEXTE = "Elle écarte les roseaux, et la brume ne lève pas.";

/** Une page de sujet avec sa réponse rapide.
 *
 *  LE FAUX ÉDITEUR EST LA PIÈCE UTILE : il garde sa valeur à part du
 *  textarea et note sur `window` ce qu'on lui a écrit — c'est ce qui
 *  distingue « rempli » de « rempli au mauvais endroit ». */
const pageDuSujet = ({ dedans = "" }) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>(3) La brume ne lève pas</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}</style>
</head><body id="modernbb">
<h1>La brume ne lève pas</h1>
<div class="post post--9001" id="p15582"><div class="postbody"><div class="content">Le vent se lève.</div></div></div>
<div class="wm-sujet__section wm-sujet__reponse">
  <form id="quick_reply" action="/post" method="post">
    <textarea name="message" id="text_editor_textarea">${dedans}</textarea>
    <div class="sceditor-container"><iframe title="éditeur"></iframe></div>
    <input class="button2" type="submit" name="post" value="Envoyer">
  </form>
</div>
${fauxEditeur(dedans)}
</body></html>`;

/** Le grand formulaire de création : il a un champ de titre, lui. */
const pageDeCreation = ({ dedans = "", titre = "" }) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Poster un nouveau sujet</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
</head><body id="modernbb">
<form id="postingbox" action="/post" method="post">
  <input type="text" name="subject" value="${titre}">
  <textarea name="message" id="text_editor_textarea" style="display:none">${dedans}</textarea>
  <div class="sceditor-container"><iframe title="éditeur"></iframe></div>
  <input type="submit" name="post" value="Envoyer">
</form>
${fauxEditeur(dedans)}
</body></html>`;

function fauxEditeur(dedans) {
  return `<script>
  window.__envoye = false;
  for (const f of document.querySelectorAll("form")) {
    f.addEventListener("submit", function (e) { e.preventDefault(); window.__envoye = true; });
  }
  window.__editeur = {
    valeur: ${JSON.stringify(dedans)},
    val: function (v) {
      if (v === undefined) return this.valeur;
      this.valeur = v;
      window.__ecritDansEditeur = v;
      return this;
    },
    updateOriginal: function () {
      document.getElementById("text_editor_textarea").value = this.valeur;
    }
  };
  window.jQuery = function () { return { sceditor: function () { return window.__editeur; } }; };
</script>`;
}

let fautes = 0;
const ok = (quoi, bon, detail = "") => {
  if (bon) console.log("  ok   " + quoi + (detail === "" ? "" : " — " + detail));
  else {
    fautes += 1;
    console.log("   ✗ " + quoi + (detail === "" ? "" : " — " + JSON.stringify(detail)));
  }
};

const nav = await ouvrirChromium(chromium);

/** Monte une page avec une passation déjà posée dans `localStorage`,
 *  comme le carnet l'aurait laissée juste avant. */
async function monter({ url, html, passation }) {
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
  await p.addInitScript(
    ([clef, valeur]) => {
      globalThis._userdata = { user_id: 4, tpl_used: "modernbb" };
      try {
        if (valeur !== null) localStorage.setItem(clef, valeur);
      } catch { /* pas de magasin : le harnais le dira */ }
    },
    [CLEF_PASSATION, passation === null ? null : ecrirePassation(passation)],
  );
  await p.goto("http://wild-mystery.test" + url);
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(250);
  return { p, erreurs };
}

const releve = (p) =>
  p.evaluate((clef) => ({
    //  CE QUE L'ÉDITEUR A REÇU, et pas ce qu'il y a dans le textarea :
    //  c'est la distinction qui compte.
    editeur: globalThis.__editeur?.val() ?? null,
    ecrit: globalThis.__ecritDansEditeur ?? null,
    champ: document.getElementById("text_editor_textarea")?.value ?? null,
    titre: document.querySelector('input[name="subject"]')?.value ?? null,
    dit: document.querySelector("[data-wm-passation-dit]")?.textContent ?? null,
    //  LA CLÉ, APRÈS. Posée = effacée ; pas posée = gardée.
    reste: localStorage.getItem(clef),
    envoye: globalThis.__envoye,
  }), CLEF_PASSATION);

// ════════════════════════════════════════════════════════════════════
console.log("\n── la réponse rapide du bon sujet ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, erreurs } = await monter({
    url: "/t1002-la-brume-ne-leve-pas",
    html: pageDuSujet({}),
    passation: {
      sujet: 1002,
      forum: null,
      titre: "",
      corps: TEXTE,
      quand: Date.now(),
    },
  });
  const vu = await releve(p);
  ok(
    "LE TEXTE DU CARNET EST POSÉ DANS L'ÉDITEUR, PAS DANS LE TEXTAREA SEUL",
    vu.ecrit === TEXTE && vu.editeur === TEXTE,
    JSON.stringify({ ecrit: vu.ecrit, editeur: vu.editeur }),
  );
  //  `updateOriginal` RECOPIE DANS LE CHAMP : sans ça, ce qu'on vient
  //  d'écrire ne part pas avec le message.
  ok(
    "   et il est recopié dans le champ du formulaire, pour partir avec",
    vu.champ === TEXTE,
    JSON.stringify({ champ: vu.champ }),
  );
  ok(
    "   et la clé est effacée : un texte ne doit pas ressurgir demain",
    vu.reste === null,
    JSON.stringify({ reste: vu.reste }),
  );
  ok(
    "   et la page le dit, en renvoyant aux options du dessous",
    vu.dit !== null && /options/.test(vu.dit),
    JSON.stringify({ dit: vu.dit }),
  );
  //  AUCUN ROBOT NE POSTE : le module remplit, la personne envoie.
  ok("   et RIEN N'A ÉTÉ ENVOYÉ", vu.envoye === false, JSON.stringify(vu.envoye));
  ok("   et aucune erreur JS", erreurs.length === 0, JSON.stringify(erreurs));
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── et nulle part ailleurs ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p } = await monter({
    url: "/t1003-un-autre-sujet",
    html: pageDuSujet({}),
    passation: {
      sujet: 1002,
      forum: null,
      titre: "",
      corps: TEXTE,
      quand: Date.now(),
    },
  });
  const vu = await releve(p);
  ok(
    "LE TEXTE D'UNE RÉPONSE NE SE POSE PAS DANS UN AUTRE SUJET",
    vu.ecrit === null && vu.editeur === "" && vu.dit === null,
    JSON.stringify({ ecrit: vu.ecrit, editeur: vu.editeur }),
  );
  //  LA CLÉ RESTE : on n'a pas encore atteint la page qui l'attend.
  ok(
    "   et la clé reste : on n'est pas encore arrivé",
    vu.reste !== null,
    JSON.stringify({ reste: vu.reste === null }),
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── le nouveau sujet, avec son titre ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p } = await monter({
    url: "/post?mode=newtopic&f=34",
    html: pageDeCreation({}),
    passation: {
      sujet: null,
      forum: 34,
      titre: "La neige tombe tard",
      corps: TEXTE,
      quand: Date.now(),
    },
  });
  const vu = await releve(p);
  ok(
    "LE TEXTE ET LE TITRE SONT POSÉS DANS LE FORMULAIRE DE CRÉATION",
    vu.ecrit === TEXTE && vu.titre === "La neige tombe tard",
    JSON.stringify({ ecrit: vu.ecrit, titre: vu.titre }),
  );
  ok("   et rien n'est envoyé", vu.envoye === false, JSON.stringify(vu.envoye));
  await p.close();
}

{
  const { p } = await monter({
    url: "/post?mode=newtopic&f=45",
    html: pageDeCreation({}),
    passation: {
      sujet: null,
      forum: 34,
      titre: "",
      corps: TEXTE,
      quand: Date.now(),
    },
  });
  const vu = await releve(p);
  ok(
    "UN NOUVEAU SUJET NE SE POSE PAS DANS UN AUTRE FORUM QUE LE SIEN",
    vu.ecrit === null && vu.reste !== null,
    JSON.stringify({ ecrit: vu.ecrit, cleGardee: vu.reste !== null }),
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── ce qui est déjà écrit n'est jamais écrasé ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p } = await monter({
    url: "/t1002-la-brume-ne-leve-pas",
    html: pageDuSujet({ dedans: "trois phrases déjà commencées" }),
    passation: {
      sujet: 1002,
      forum: null,
      titre: "",
      corps: TEXTE,
      quand: Date.now(),
    },
  });
  const vu = await releve(p);
  ok(
    "UN CHAMP DÉJÀ REMPLI N'EST PAS ÉCRASÉ, ET LA PAGE LE DIT",
    vu.editeur === "trois phrases déjà commencées" && vu.ecrit === null &&
      vu.dit !== null && /déjà quelque chose/.test(vu.dit),
    JSON.stringify({ editeur: vu.editeur, dit: vu.dit }),
  );
  //  LA CLÉ RESTE : dix minutes pour vider le champ et recharger.
  ok(
    "   et la clé reste, le temps de vider le champ",
    vu.reste !== null,
    JSON.stringify({ cleGardee: vu.reste !== null }),
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── une passation périmée ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p } = await monter({
    url: "/t1002-la-brume-ne-leve-pas",
    html: pageDuSujet({}),
    passation: {
      sujet: 1002,
      forum: null,
      titre: "",
      corps: TEXTE,
      //  VINGT MINUTES : dix de trop.
      quand: Date.now() - 20 * 60_000,
    },
  });
  const vu = await releve(p);
  ok(
    "UNE PASSATION PÉRIMÉE NE SE POSE PAS, ET ELLE EST NETTOYÉE",
    vu.ecrit === null && vu.reste === null && vu.dit === null,
    JSON.stringify({ ecrit: vu.ecrit, reste: vu.reste }),
  );
  await p.close();
}

await nav.close();
console.log(fautes === 0 ? "\nTOUT PASSE." : `\n${fautes} DÉFAUT(S).`);
if (fautes > 0) Deno.exit(1);
