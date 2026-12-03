// ════════════════════════════════════════════════════════════════════
//  outils/pre-liens.mjs — le pré-lien publié, dans un vrai navigateur.
//
//  COUVRE : css/39-les-pre-liens.css
//
//      deno run -A outils/pre-liens.mjs
//
//  ── CE QU'IL ÉPROUVE, ET POURQUOI ─────────────────────────────────
//
//  Une seule phrase commande tout ce fichier :
//
//    « Ce bloc ne doit pas être plus haut que l'image. La description
//      est en overflow auto. »
//
//  C'est une contrainte de MISE EN PAGE, et aucun test de chaîne ne
//  peut la tenir : il faut un moteur qui résolve le couple flex /
//  overflow, mesure une boîte et dise si son contenu déborde. Le
//  défaut qu'on garde ici — une boîte qui grandit avec son texte au
//  lieu de le faire défiler — ne se voit qu'avec une description
//  longue, donc pas sur un gabarit d'essai écrit court.
//
//  LE BALISAGE N'EST PAS RECOPIÉ À LA MAIN : il vient de `publier()`,
//  la fonction même qui écrira le message sur le forum. Une feuille
//  vérifiée contre un faux balisage ne vérifie rien.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { IDENTITE, preLienVide, publier } from "../src/navigateur/pre-lien.ts";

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

//  UNE IMAGE SERVIE EN LOCAL : un pré-lien dont les images viennent du
//  réseau mesurerait la latence d'un CDN, pas la feuille.
const PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAMzMzAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==";

/** Une description assez longue pour déborder, parce que c'est le seul
 *  cas où la règle se voit. */
const LONGUE = Array.from(
  { length: 14 },
  (_, i) => `Ligne ${i + 1} de la description, assez longue pour occuper la largeur du bloc.`,
).join(" ");

const CLASSIQUE = publier({
  ...preLienVide("classique"),
  titre: "L'enfant de 2021",
  sousTitre: "huit ans à l'époque, vingt-deux aujourd'hui",
  avatar: PIXEL,
  identite: Object.fromEntries(IDENTITE.map((c) => [c.clef, c.invite])),
  caractere: "Méfiant, poli, et tenace.",
  histoire: { mode: "pave", texte: "Un pavé.\n\nAvec un blanc au milieu." },
  personnes: [
    { image: PIXEL, ronde: false, nom: "Laetitia", intitule: "sa sœur", description: LONGUE },
    { image: PIXEL, ronde: true, nom: "James", intitule: "le flic", description: "Court." },
    //  Un bloc sans image : il ne doit pas s'effondrer.
    { image: "", ronde: false, nom: "Quelqu'un", intitule: "plus tard", description: "" },
  ],
  attentes: "Quelqu'un qui n'a pas d'avis tranché sur l'affaire.",
});

const GROUPE = publier({
  ...preLienVide("groupe"),
  titre: "La famille Sainclair",
  sousTitre: "trois noms sur la même boîte aux lettres",
  histoire: {
    mode: "chronologie",
    moments: [
      { date: "2019", texte: "Le père part.", image: PIXEL, credit: "Oshiruko" },
      { date: "2026", texte: "Le laboratoire ouvre.", image: "", credit: "" },
    ],
  },
  personnes: [
    { image: PIXEL, ronde: true, nom: "Winifred", intitule: "la mère", description: LONGUE },
    { image: PIXEL, ronde: true, nom: "Iseult", intitule: "la fille", description: LONGUE },
  ],
  attentes: "Deux joueurs, pas plus.",
});

const PAGE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>Les pré-liens</title>
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
<style>html,body{margin:0}.sujet{max-width:1000px;margin:0 auto}</style>
</head><body id="modernbb">
<div class="sujet"><div class="post"><div class="postbody"><div class="content">
<div id="classique">${CLASSIQUE}</div>
<hr>
<div id="groupe">${GROUPE}</div>
</div></div></div></div>

<!-- LA PAGE DE RÉPONSE : le formulaire se pose devant #postingbox et
     l'efface. Le bouton d'envoi vit dans un AUTRE panneau, donc il
     survit — c'est ce qui permet au joueur d'envoyer lui-même. -->
<div id="reponse">
  <div id="postingbox"><textarea id="faux-editeur"></textarea></div>
  <div id="faux-envoi"><input type="submit" value="Envoyer"></div>
</div>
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
const p = await nav.newPage({ viewport: { width: 1200, height: 1200 } });
await p.route("**/*", (r) => {
  const u = r.request().url();
  if (/\/preliens$/.test(u)) {
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
  }
  if (/jetons\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("panneau-admin/jetons.css") });
  }
  if (/wild-mystery\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("css/wild-mystery.css") });
  }
  return r.fulfill({ status: 404, body: "" });
});
await p.goto("https://exemple.test/preliens", { waitUntil: "load" });
await p.addScriptTag({ path: R + "js/harnais-sommaire.js" });
await p.waitForTimeout(150);

// ── 1 · LA RÈGLE DU BLOC DE LIEN ────────────────────────────────────
console.log("\n── le bloc de lien ──");
const liens = await p.evaluate(() =>
  [...document.querySelectorAll(".wmp__lien")].map((b) => {
    const img = b.querySelector(".wmp__lien-image");
    const d = b.querySelector(".wmp__lien-description");
    const r = (e) => (e === null ? null : Math.round(e.getBoundingClientRect().height));
    return {
      bloc: r(b),
      image: r(img),
      //  LE NOM NE SE LAISSE PAS ÉCRASER. Dans une colonne flex tout
      //  se rétrécit : une description de quatorze lignes comprimait
      //  le nom à deux pixels, et seulement dans ces blocs-là.
      nom: r(b.querySelector(".wmp__lien-nom")),
      intitule: r(b.querySelector(".wmp__lien-intitule")),
      rond: b.classList.contains("wmp__lien--rond"),
      rayon: img === null ? null : getComputedStyle(img).borderRadius,
      //  La description déborde-t-elle, et défile-t-elle ?
      deborde: d.scrollHeight > d.clientHeight + 1,
      defile: getComputedStyle(d).overflowY,
      //  Le bloc lui-même ne doit JAMAIS déborder : c'est la
      //  description qui cède, pas la boîte.
      blocDeborde: b.scrollHeight > b.clientHeight + 1,
    };
  })
);
ok("les blocs ont tous la même hauteur", new Set(liens.map((l) => l.bloc)).size === 1, liens.map((l) => l.bloc));
//  « Ce bloc ne doit pas être plus haut que l'image. »
ok(
  "aucun bloc n'est plus haut que son image, rembourrage compris",
  liens.every((l) => l.image === null || l.bloc <= l.image + 26),
  liens,
);
ok("et aucun ne déborde de lui-même", liens.every((l) => !l.blocDeborde), liens);
//  « La description est en overflow auto. »
ok("la description défile", liens.every((l) => l.defile === "auto"), liens.map((l) => l.defile));
//  LE CAS QUI COMPTE : une description longue doit DÉBORDER, sinon on
//  ne mesure rien. Un gabarit d'essai écrit court passerait sans rien
//  prouver.
ok(
  "et une description longue déborde vraiment, sinon le contrôle ne prouve rien",
  liens.some((l) => l.deborde),
  liens.map((l) => l.deborde),
);
//  « Carrée ou ronde. »
ok(
  "une image ronde est ronde, une carrée ne l'est pas",
  liens.filter((l) => l.rond).every((l) => parseFloat(l.rayon) > 40) &&
    liens.filter((l) => !l.rond && l.rayon !== null).every((l) => parseFloat(l.rayon) < 40),
  liens.map((l) => [l.rond, l.rayon]),
);
//  Un bloc sans image ne doit pas s'effondrer : il garde sa hauteur.
ok("un bloc sans image garde sa hauteur", liens.every((l) => l.bloc > 100), liens.map((l) => l.bloc));
ok(
  "le nom et l'intitulé ne sont pas écrasés par une longue description",
  liens.every((l) => l.nom >= 14 && l.intitule >= 12),
  liens.map((l) => [l.nom, l.intitule]),
);

// ── 2 · CE QUE LE MODÈLE CHANGE À L'ÉCRAN ───────────────────────────
console.log("\n── les deux modèles ──");
const modeles = await p.evaluate(() => ({
  classique: {
    infos: document.querySelectorAll("#classique .wmp__info").length,
    avatar: document.querySelectorAll("#classique .wmp__avatar-image").length,
    caractere: document.querySelectorAll("#classique .wmp__caractere").length,
    bandeau: document.querySelector("#classique .wmp__bandeau").textContent.trim(),
  },
  groupe: {
    infos: document.querySelectorAll("#groupe .wmp__info").length,
    avatar: document.querySelectorAll("#groupe .wmp__avatar-image").length,
    moments: document.querySelectorAll("#groupe .wmp__moment").length,
    bandeau: document.querySelector("#groupe .wmp__bandeau").textContent.trim(),
  },
}));
ok("le classique porte ses six informations", modeles.classique.infos === 6, modeles.classique);
ok("le groupe n'en porte aucune, ni avatar", modeles.groupe.infos === 0 && modeles.groupe.avatar === 0, modeles.groupe);
ok("et il porte sa chronologie", modeles.groupe.moments === 2, modeles.groupe);
ok(
  "le bandeau des blocs change de mot",
  modeles.classique.bandeau === "LES LIENS" && modeles.groupe.bandeau === "LES PERSONNAGES",
  modeles,
);

// ── 3 · CE QUI NE DOIT PAS SE VOIR ──────────────────────────────────
console.log("\n── ce qui ne se voit pas ──");
const caches = await p.evaluate(() => {
  const vus = [];
  for (const s of ["wmp-modele", "wmp-h-mode", ".wmp__lien-adresse", ".wmp__avatar-adresse"]) {
    for (const e of document.querySelectorAll(s)) {
      if (e.getBoundingClientRect().height > 0) vus.push(s);
    }
  }
  //  Mais ils doivent être DANS le message : c'est par eux que le
  //  formulaire se rouvre.
  return {
    vus: [...new Set(vus)],
    presents: document.querySelectorAll("wmp-modele, .wmp__lien-adresse").length,
  };
});
ok("le modèle et les adresses ne s'affichent pas", caches.vus.length === 0, caches.vus);
ok("mais ils restent dans le message", caches.presents >= 4, caches.presents);

// ── 4 · LA PAGE TIENT ───────────────────────────────────────────────
console.log("\n── la page tient ──");
for (const largeur of [1200, 900, 760, 390]) {
  await p.setViewportSize({ width: largeur, height: 1200 });
  await p.waitForTimeout(80);
  const vu = await p.evaluate(() => ({
    deborde: [...document.querySelectorAll("#modernbb *")]
      .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .map((e) => e.tagName + "." + e.className).slice(0, 3),
    //  LA RÈGLE TIENT À TOUTES LES LARGEURS, et c'est là qu'elle casse
    //  d'habitude : la description s'allonge quand la colonne rétrécit.
    trop: [...document.querySelectorAll(".wmp__lien")]
      .filter((b) => b.scrollHeight > b.clientHeight + 1).length,
  }));
  ok(`rien ne déborde à ${largeur}`, vu.deborde.length === 0, vu.deborde);
  ok(`et le bloc tient sa hauteur à ${largeur}`, vu.trop === 0, vu.trop);
}

//  UNE PHOTO, QUAND ON LA DEMANDE. « Visuellement, c'est un bloc
//  avec l'image à gauche » : une mise en page se regarde.
if (Deno.args.includes("--photo")) {
  await p.setViewportSize({ width: 1200, height: 1200 });
  await p.waitForTimeout(120);
  await p.screenshot({ path: R + "pre-liens.png", fullPage: true });
  console.log("\nphoto : pre-liens.png");
}

// ── 5 · LE FORMULAIRE ───────────────────────────────────────────────
//
//  « Pouvoir avoir un formulaire et l'éditer comme on veut. » Éditer
//  veut dire rouvrir, et rouvrir veut dire relire le message.
await p.setViewportSize({ width: 1200, height: 1200 });
await p.waitForTimeout(80);

console.log("\n── le formulaire s'ouvre ──");
const ouverture = await p.evaluate(() => {
  //  Un brouillon de synthèse : ce qu'on mesure est le formulaire,
  //  pas l'éditeur de Forumactif.
  const etat = { texte: "" };
  globalThis.brouillon = {
    lire: () => etat.texte,
    ecrire: (t) => {
      etat.texte = t;
    },
    surChangement: () => {},
  };
  globalThis.etatDuBrouillon = etat;
  const pose = globalThis.poserLePreLien({ doc: document, brouillon: globalThis.brouillon });
  return {
    pose,
    //  LE BLOC D'ÉDITION S'EFFACE, le bouton d'envoi survit.
    boiteCachee: document.querySelector("#postingbox").hidden,
    envoiLa: document.querySelector("#faux-envoi input") !== null,
    //  ON N'ÉCRIT PAS À L'OUVERTURE D'UN MESSAGE VIDE : un joueur qui
    //  change d'avis et ferme la page ne doit pas laisser un gabarit
    //  vide dans ses brouillons Forumactif.
    brouillonVide: etat.texte === "",
    zones: document.querySelectorAll("#wm-prelien [data-wmp-zone]").length,
  };
});
ok("il se pose sur la page de réponse", ouverture.pose === true, ouverture);
ok("il efface le bloc d'édition et garde le bouton d'envoi", ouverture.boiteCachee && ouverture.envoiLa, ouverture);
ok("il n'écrit rien tant qu'on n'a pas tapé", ouverture.brouillonVide, ouverture);
ok("et chaque valeur est une zone où l'on écrit", ouverture.zones >= 14, ouverture.zones);

console.log("\n── ce qu'on tape part dans le message ──");
const frappe = await p.evaluate(async () => {
  const z = document.querySelector('#wm-prelien [data-wmp-zone="titre"]');
  z.textContent = "L'enfant de 2021";
  z.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 20));
  return {
    ecrit: globalThis.etatDuBrouillon.texte.includes("L'enfant de 2021"),
    //  ET LE MESSAGE EST UN VRAI PRÉ-LIEN, relisible.
    balise: globalThis.etatDuBrouillon.texte.includes("<wmp-titre>"),
  };
});
ok("le titre tapé part dans le message", frappe.ecrit, frappe);
ok("et il y part en balise, donc il se relira", frappe.balise, frappe);

console.log("\n── on change de modèle sans rien perdre ──");
const bascule = await p.evaluate(async () => {
  const bouton = (mot) =>
    [...document.querySelectorAll("#wm-prelien .wmp-form__bouton")]
      .find((b) => b.textContent.toLowerCase().includes(mot));
  //  On remplit un champ du classique…
  const age = document.querySelector('#wm-prelien [data-wmp-zone="i-age"]');
  age.textContent = "26 ans";
  age.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 20));
  //  …on passe en groupe…
  bouton("groupe").click();
  await new Promise((r) => setTimeout(r, 20));
  const enGroupe = {
    identiteALEcran: document.querySelectorAll("#wm-prelien .wmp__info").length,
    bandeau: document.querySelector("#wm-prelien .wmp__bandeau").textContent.trim(),
    dansLeMessage: globalThis.etatDuBrouillon.texte.includes("26 ans"),
  };
  //  …et on revient.
  bouton("classique").click();
  await new Promise((r) => setTimeout(r, 20));
  return {
    enGroupe,
    deRetour: document.querySelector('#wm-prelien [data-wmp-zone="i-age"]').textContent,
  };
});
ok("le groupe n'affiche pas l'identité", bascule.enGroupe.identiteALEcran === 0, bascule.enGroupe);
ok("et son bandeau change de mot", bascule.enGroupe.bandeau === "LES PERSONNAGES", bascule.enGroupe);
ok("ce que le groupe n'affiche pas ne part pas dans le message", !bascule.enGroupe.dansLeMessage, bascule.enGroupe);
//  C'EST LA RAISON DU TYPE UNIQUE : on change d'avis, et on ne perd
//  pas ce qu'on a tapé.
ok("mais on le retrouve en revenant au classique", bascule.deRetour === "26 ans", bascule);

console.log("\n── les blocs s'ajoutent et se retirent ──");
const blocs = await p.evaluate(async () => {
  const bouton = (mot) =>
    [...document.querySelectorAll("#wm-prelien .wmp-form__bouton")]
      .find((b) => b.textContent.toLowerCase().includes(mot));
  const avant = document.querySelectorAll("#wm-prelien .wmp__lien").length;
  bouton("ajouter un lien").click();
  await new Promise((r) => setTimeout(r, 20));
  const apres = document.querySelectorAll("#wm-prelien .wmp__lien").length;
  //  On retire les deux : il doit en rester un.
  for (let i = 0; i < 4; i++) {
    const b = [...document.querySelectorAll("#wm-prelien .wmp-form__bouton")]
      .find((x) => x.textContent === "retirer");
    if (b === undefined) break;
    b.click();
    await new Promise((r) => setTimeout(r, 20));
  }
  return { avant, apres, reste: document.querySelectorAll("#wm-prelien .wmp__lien").length };
});
ok("un bloc s'ajoute", blocs.apres === blocs.avant + 1, blocs);
//  Un pré-lien sans lien n'a pas de raison d'être, et une liste vide
//  ne se remplit plus.
ok("et il en reste toujours au moins un", blocs.reste === 1, blocs);

console.log("\n── et il s'arrête si on retouche à la main ──");
const garde = await p.evaluate(async () => {
  //  Quelqu'un réécrit le message dans l'éditeur du forum.
  globalThis.etatDuBrouillon.texte = globalThis.etatDuBrouillon.texte
    .replace(/<wmp-titre>[^<]*<\/wmp-titre>/, "<wmp-titre>réécrit à la main</wmp-titre>");
  const z = document.querySelector('#wm-prelien [data-wmp-zone="soustitre"]');
  z.textContent = "une frappe de plus";
  z.dispatchEvent(new Event("input", { bubbles: true }));
  await new Promise((r) => setTimeout(r, 20));
  return {
    //  LE FORMULAIRE N'A PAS ÉCRASÉ.
    garde: globalThis.etatDuBrouillon.texte.includes("réécrit à la main"),
    dit: document.querySelector("#wm-prelien .wmp-form__dit").textContent,
    //  ET IL REND LE BLOC D'ÉDITION, plutôt que de laisser une impasse.
    boiteRendue: document.querySelector("#postingbox").hidden === false,
  };
});
ok("il n'écrase pas la retouche", garde.garde, garde);
ok("il le dit", garde.dit.includes("modifié à la main"), garde.dit);
ok("et il rend le bloc d'édition", garde.boiteRendue, garde);

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
