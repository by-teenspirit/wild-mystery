// ════════════════════════════════════════════════════════════════════
//  outils/petites-pieces.mjs — les quatre petites pièces, dans un vrai
//  navigateur.
//
//  COUVRE : css/38-les-petites-pieces.css
//           src/adaptateurs/navigateur/module-infobulle.ts
//
//      deno run -A outils/petites-pieces.mjs
//
//  ── POURQUOI UN NAVIGATEUR ────────────────────────────────────────
//
//  Le module pose un `MutationObserver` et écrit dans une bulle que
//  Forumactif insère APRÈS coup. Il n'y a pas de DOM de synthèse qui
//  rende ça honnêtement : il faut un vrai moteur, un vrai nœud
//  inséré, et un vrai tour de boucle avant de mesurer.
//
//  Et la règle qui habille la bulle repose sur `:has(.wm-bulle)` posé
//  sur l'enveloppe de tooltipster, qu'on ne peut pas éprouver non plus
//  sans sélecteur résolu.
//
//  LE BALISAGE VIENT DU RELEVÉ du 3 décembre sur `/t1020` : tooltipster
//  insère `div.tooltipster-base > div.tooltipster-content` dans le
//  `<body>`, qui EST `#modernbb` sur ce forum.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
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

/** Notre gabarit `mentions_tooltip`, variables remplies.
 *
 *  LE NOMBRE DE MESSAGES EST DANS LA PAGE ET CACHÉ : c'est le gabarit
 *  qui l'écrit, et le module le relit plutôt que de le redemander. */
const bulle = (compte, nom, rang, messages) => `
  <div class="wm-bulle">
    <div class="wm-bulle__tete">
      <img class="wm-bulle__avatar" src="data:image/gif;base64,R0lGODlhAQABAIAAAMzMzAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==" alt="">
      <div class="wm-bulle__texte">
        <p class="wm-bulle__nom"><span class="usr_grp_clr">${nom}</span></p>
        <p class="wm-bulle__rang"><span class="wm-bulle__pastille">${rang}</span></p>
        <p class="wm-bulle__messages" hidden>Messages: ${messages}</p>
        <p class="wm-bulle__chiffres" hidden></p>
      </div>
    </div>
    <p class="wm-bulle__liens">
      <a class="wm-bulle__lien" href="/u${compte}">Voir le profil</a>
      <a class="wm-bulle__lien" href="/privmsg?mode=post&amp;u=${compte}" rel="nofollow">Envoyer un message</a>
    </p>
  </div>`;

//  LA PAGE : un sujet avec des liens de profil, comme `/t1020`, et de
//  quoi ouvrir des bulles à la demande.
const PAGE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>Les petites pièces</title>
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
</head><body id="modernbb"><div id="container">
  <p><a href="/u4">Jake Dalziel</a> · <a href="/u4rpgsheet">sa fiche</a>
     · <a href="/u5">Erin Kavanagh</a> · <a href="/u4">encore Jake</a>
     · <a href="/t1020-test">le sujet</a> · <a href="/unanswered">sans réponse</a></p>
</div>
<script>
  //  Ce que tooltipster fait : insérer son enveloppe dans le <body>.
  window.ouvrir = (html) => {
    const base = document.createElement("div");
    base.className = "tooltipster-base tooltipster-default";
    base.innerHTML = '<div class="tooltipster-content">' + html +
      '</div><div class="tooltipster-arrow tooltipster-arrow-top"><span></span></div>';
    document.body.appendChild(base);
    return base;
  };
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
    console.log(`  NON  ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  }
}

const nav = await chromium.launch(CHROME === undefined ? {} : { executablePath: CHROME });
const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
await p.route("**/*", (r) => {
  const u = r.request().url();
  if (/\/pieces$/.test(u)) return r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
  if (/jetons\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("panneau-admin/jetons.css") });
  }
  if (/wild-mystery\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("css/wild-mystery.css") });
  }
  return r.fulfill({ status: 404, body: "" });
});
await p.goto("https://exemple.test/pieces", { waitUntil: "load" });
await p.addScriptTag({ path: R + "js/harnais-sommaire.js" });
await p.waitForTimeout(80);
await p.evaluate(
  ([gabarit]) => {
    globalThis.gabarit = new Function("compte", "nom", "rang", "messages", "return " + gabarit);
  },
  [
    "`" + bulle("${compte}", "${nom}", "${rang}", "${messages}").replace(/`/g, "\\`") + "`",
  ],
);

// ── 1 · UN SEUL APPEL, AVEC LES COMPTES DÉDOUBLONNÉS ────────────────
console.log("\n── l'appel ──");
const appel = await p.evaluate(async () => {
  const vus = [];
  globalThis.repondre = null;
  globalThis.arreter = globalThis.poserLInfobulle({
    doc: document,
    demander: (comptes) => {
      vus.push([...comptes]);
      return new Promise((res) => {
        globalThis.repondre = res;
      });
    },
  });
  await new Promise((r) => setTimeout(r, 30));
  return vus;
});
ok("un seul appel part pour toute la page", appel.length === 1, appel);
//  49 liens pour quatre joueurs sur la vraie page : c'est tout
//  l'intérêt de dédoublonner avant d'envoyer.
ok("et il porte les comptes sans doublon", JSON.stringify(appel[0]) === "[4,5]", appel[0]);

// ── 2 · UNE BULLE OUVERTE AVANT LA RÉPONSE RESTE LISIBLE ────────────
console.log("\n── avant la réponse ──");
const avant = await p.evaluate(async () => {
  globalThis.ouvrir(globalThis.gabarit(4, "Jake Dalziel", "en découverte", 12));
  await new Promise((r) => setTimeout(r, 30));
  const c = document.querySelector(".wm-bulle__chiffres");
  return { texte: c.textContent, cache: c.hidden };
});
//  « Une bulle qui attend un réseau est pire qu'une bulle courte. »
ok(
  "elle affiche les messages sans attendre la base",
  avant.texte === "12 messages" && avant.cache === false,
  avant,
);

// ── 3 · ET ELLE SE COMPLÈTE QUAND LA RÉPONSE TOMBE ──────────────────
console.log("\n── après la réponse ──");
const apres = await p.evaluate(async () => {
  globalThis.repondre([{ forumUserId: 4, palier: 2, badges: 2 }]);
  await new Promise((r) => setTimeout(r, 40));
  const dejaOuverte = document.querySelector(".wm-bulle__chiffres").textContent;
  //  Une bulle ouverte APRÈS la réponse se remplit d'un coup.
  globalThis.ouvrir(globalThis.gabarit(4, "Jake Dalziel", "en découverte", 12));
  await new Promise((r) => setTimeout(r, 40));
  const neuve = [...document.querySelectorAll(".wm-bulle__chiffres")].at(-1).textContent;
  return { dejaOuverte, neuve };
});
ok(
  "la bulle déjà ouverte est reprise sous l'œil",
  apres.dejaOuverte === "palier 2 · 2 badges · 12 messages",
  apres,
);
ok(
  "et la suivante se remplit d'un coup",
  apres.neuve === "palier 2 · 2 badges · 12 messages",
  apres,
);

// ── 4 · UN JOUEUR QUE LA BASE NE CONNAÎT PAS ────────────────────────
const inconnu = await p.evaluate(async () => {
  const b = globalThis.ouvrir(globalThis.gabarit(5, "Erin Kavanagh", "en découverte", 3));
  await new Promise((r) => setTimeout(r, 40));
  return b.querySelector(".wm-bulle__chiffres").textContent;
});
//  Compte sans fiche validée : la phrase se raccourcit, elle ne dit
//  pas « palier ? », qui ferait croire à une panne.
ok("garde ce que le forum en dit", inconnu === "3 messages", inconnu);

// ── 5 · CE QUE ÇA DONNE À L'ÉCRAN ───────────────────────────────────
console.log("\n── le dessin ──");
const vu = await p.evaluate(() => {
  const base = document.querySelector(".tooltipster-base");
  const b = base.querySelector(".wm-bulle");
  const g = (s) => getComputedStyle(base.querySelector(s));
  const r = (s) => base.querySelector(s).getBoundingClientRect();
  return {
    carte: {
      fond: getComputedStyle(base).backgroundColor,
      rayon: getComputedStyle(base).borderRadius,
      bord: getComputedStyle(base).borderTopWidth,
      ombre: getComputedStyle(base).boxShadow !== "none",
      large: Math.round(base.getBoundingClientRect().width),
    },
    //  44 × 70 : les avatars du forum font 400 × 640, et la case
    //  carrée de ModernBB écrasait tous les visages.
    avatar: { w: Math.round(r(".wm-bulle__avatar").width), h: Math.round(r(".wm-bulle__avatar").height), fit: g(".wm-bulle__avatar").objectFit },
    pastille: { casse: g(".wm-bulle__pastille").textTransform, fond: g(".wm-bulle__pastille").backgroundColor },
    liens: { police: g(".wm-bulle__lien").fontFamily, souligne: g(".wm-bulle__lien").textDecorationLine },
    //  « Ne mets pas un border à gauche. Ne mets ça nulle part. »
    bordsGauche: [...b.querySelectorAll("*"), b]
      .filter((e) => parseFloat(getComputedStyle(e).borderLeftWidth) > 0).length,
    //  La flèche prend le fond de la carte, sinon elle fait une
    //  encoche grise sous la bulle.
    fleche: getComputedStyle(base.querySelector(".tooltipster-arrow span")).borderTopColor,
  };
});
ok("la bulle est une carte de la charte", vu.carte.ombre && parseFloat(vu.carte.rayon) >= 8 && parseFloat(vu.carte.bord) > 0, vu.carte);
ok("l'avatar est un portrait 44 × 70, pas un carré écrasé", vu.avatar.w === 44 && vu.avatar.h === 70 && vu.avatar.fit === "cover", vu.avatar);
ok("le rang est une pastille en capitales", vu.pastille.casse === "uppercase" && vu.pastille.fond !== "rgba(0, 0, 0, 0)", vu.pastille);
ok("les deux liens sont du texte, pas des icônes", vu.liens.police.includes("Nunito") && vu.liens.souligne === "none", vu.liens);
ok("aucun filet à gauche nulle part", vu.bordsGauche === 0, vu.bordsGauche);
ok("la flèche prend le fond de la carte", vu.fleche === vu.carte.fond, { fleche: vu.fleche, carte: vu.carte.fond });

// ── 6 · UNE BASE MUETTE N'EST PAS UNE PANNE DE PAGE ─────────────────
console.log("\n── quand la base ne répond pas ──");
const muette = await p.evaluate(async () => {
  globalThis.arreter();
  for (const b of document.querySelectorAll(".tooltipster-base")) b.remove();
  const erreurs = [];
  globalThis.addEventListener("error", (e) => erreurs.push(String(e.message)));
  globalThis.arreter = globalThis.poserLInfobulle({
    doc: document,
    demander: () => Promise.reject(new Error("SANS_CONFIG")),
  });
  await new Promise((r) => setTimeout(r, 40));
  const b = globalThis.ouvrir(globalThis.gabarit(4, "Jake Dalziel", "en découverte", 12));
  await new Promise((r) => setTimeout(r, 40));
  return { texte: b.querySelector(".wm-bulle__chiffres").textContent, erreurs };
});
ok("la bulle reste lisible", muette.texte === "12 messages", muette);
ok("et rien ne remonte dans la console", muette.erreurs.length === 0, muette.erreurs);

// ── 7 · AUCUN PROFIL SUR LA PAGE, AUCUN APPEL ───────────────────────
const sansProfil = await p.evaluate(async () => {
  globalThis.arreter();
  const vide = document.implementation.createHTMLDocument("vide");
  vide.body.innerHTML = '<a href="/t1-x">un sujet</a>';
  let demande = 0;
  globalThis.poserLInfobulle({
    doc: vide,
    demander: () => {
      demande += 1;
      return Promise.resolve([]);
    },
  });
  await new Promise((r) => setTimeout(r, 30));
  return demande;
});
//  C'est le cas de la plupart des pages d'annexes : une requête pour
//  rien s'y verrait dans les journaux de Supabase.
ok("une page sans lien de profil n'appelle pas la base", sansProfil === 0, sansProfil);

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
