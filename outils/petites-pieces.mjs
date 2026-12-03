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
  <!-- 02 · LE POP-UP D'ANNIVERSAIRE, tel que « greeting_popup » le rend. -->
  <div id="simple-wrap">
    <div class="wm-fete">
      <p class="wm-fete__titre">Bon anniversaire</p>
      <p class="wm-fete__message">Rhode compte deux ans de plus aujourd'hui.</p>
      <a class="wm-fete__fermer" href="javascript:window.close();">Fermer</a>
    </div>
  </div>

  <!-- 03 · LE CADRE ALLÉGÉ, tel que « simple_header » le rend. -->
  <div class="wm-cadre">
    <p class="wm-cadre__barre">Wild Mystery</p>
    <div class="wm-cadre__corps">
      <p>Pas de bannière, pas de rail, pas de pied de page.</p>
    </div>
  </div>

  <!-- 04 · LE SÉLECTEUR DE FORUM, relevé sur /t1020 : un fieldset,
       un label, le select de {S_JUMPBOX_SELECT}, un champ caché et le
       bouton. -->
  <fieldset class="jumpbox">
    <label for="f">Sauter vers:</label>
    <select name="selected_id" id="f">
      <option value="-1">Sélectionner un forum</option>
      <option value="36">|--Steppes Arides</option>
      <option value="65">|--Mont Bataille, un nom de forum vraiment très long</option>
    </select>
    <input type="hidden" name="tid" value="x">
    <input class="button2" type="submit" value="Aller">
  </fieldset>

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

// ── 8 · LES TROIS AUTRES PIÈCES ─────────────────────────────────────
console.log("\n── le pop-up d'anniversaire ──");
const fete = await p.evaluate(() => {
  const e = document.querySelector(".wm-fete");
  const g = (s) => getComputedStyle(e.querySelector(s));
  const ge = getComputedStyle(e);
  return {
    fond: ge.backgroundColor,
    bord: ge.borderTopWidth,
    rayon: ge.borderRadius,
    large: Math.round(e.getBoundingClientRect().width),
    titre: { police: g(".wm-fete__titre").fontFamily, taille: g(".wm-fete__titre").fontSize },
    //  « Ne mets pas un border à gauche. Ne mets ça nulle part. »
    bordsGauche: [...e.querySelectorAll("*")].filter((x) => parseFloat(getComputedStyle(x).borderLeftWidth) > 0).length,
  };
});
//  Il s'ouvre au premier chargement de la journée, sur n'importe
//  quelle page : en ModernBB brut, il casse la charte au pire moment.
ok("la carte prend le fond terre et son filet", fete.fond !== "rgba(0, 0, 0, 0)" && parseFloat(fete.bord) > 0, fete);
ok("son titre est en Fraunces", fete.titre.police.includes("Fraunces"), fete.titre);
ok("elle ne traverse pas la fenêtre", fete.large <= 420, fete.large);
ok("et aucun filet à gauche", fete.bordsGauche === 0, fete.bordsGauche);

console.log("\n── le cadre allégé ──");
const cadre = await p.evaluate(() => {
  const e = document.querySelector(".wm-cadre");
  const barre = getComputedStyle(e.querySelector(".wm-cadre__barre"));
  return {
    rayon: getComputedStyle(e).borderRadius,
    coupe: getComputedStyle(e).overflow,
    barre: { fond: barre.backgroundColor, couleur: barre.color, casse: barre.textTransform },
    corps: getComputedStyle(e.querySelector(".wm-cadre__corps")).padding,
  };
});
ok("la barre de titre est sombre et en capitales", cadre.barre.casse === "uppercase" && cadre.barre.fond !== "rgba(0, 0, 0, 0)", cadre.barre);
//  `overflow: hidden` : sans lui, la barre déborde des angles arrondis
//  du cadre et on voit deux coins carrés en haut.
ok("et elle tient dans les angles du cadre", cadre.coupe === "hidden" && parseFloat(cadre.rayon) > 0, cadre);

console.log("\n── le sélecteur de forum ──");
const saut = await p.evaluate(() => {
  const f = document.querySelector("fieldset.jumpbox");
  const r = (s) => f.querySelector(s).getBoundingClientRect();
  const lab = getComputedStyle(f.querySelector("label"));
  return {
    large: Math.round(f.getBoundingClientRect().width),
    //  Le libellé prend sa ligne : il était au milieu de la rangée,
    //  en Roboto 13, et se lisait comme une phrase coupée.
    libelleSeul: Math.round(r("label").bottom) <= Math.round(r("select").top) + 1,
    libelle: { casse: lab.textTransform, police: lab.fontFamily, taille: lab.fontSize },
    //  Un select à cent treize options a une largeur intrinsèque
    //  énorme : sans `min-width: 0` il pousse le bouton hors du cadre.
    boutonDedans: Math.round(r("input.button2").right) <= Math.round(f.getBoundingClientRect().right) + 1,
    police: getComputedStyle(f.querySelector("select")).fontFamily,
  };
});
ok("il ne traverse plus la page", saut.large <= 460, saut.large);
ok("le libellé prend sa ligne, en petites capitales", saut.libelleSeul && saut.libelle.casse === "uppercase", saut);
ok("et il porte la police du forum", saut.libelle.police.includes("Nunito") && saut.police.includes("Nunito"), saut);
ok("le bouton reste dans le cadre malgré les cent treize options", saut.boutonDedans, saut);

console.log("\n── et au téléphone ──");
await p.setViewportSize({ width: 390, height: 900 });
await p.waitForTimeout(80);
const etroit = await p.evaluate(() => ({
  //  DE QUOI LIRE UN ÉCHEC SANS RELANCER : c'est `min-width` qui a
  //  mordu la première fois — le navigateur pose `min-content` sur un
  //  `<fieldset>` et sur lui seul.
  min: getComputedStyle(document.querySelector("fieldset.jumpbox")).minWidth,
  deborde: [...document.querySelectorAll("#modernbb *")]
    .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
    .map((e) => e.tagName + "." + e.className).slice(0, 3),
  saut: Math.round(document.querySelector("fieldset.jumpbox").getBoundingClientRect().width),
}));
ok("rien ne déborde à 390", etroit.deborde.length === 0, { deborde: etroit.deborde, minWidth: etroit.min });
ok("et le sélecteur prend la largeur plutôt que de se tasser", etroit.saut > 300, etroit.saut);

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
