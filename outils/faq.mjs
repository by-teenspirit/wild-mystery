// ════════════════════════════════════════════════════════════════════
//  outils/faq.mjs — la page d'aide, dans un vrai navigateur.
//
//  COUVRE : css/37-faq.css
//
//      deno run -A outils/faq.mjs
//
//  ── CE QU'IL ÉPROUVE, ET POURQUOI ─────────────────────────────────
//
//  La feuille ne pose pas seulement des couleurs : elle LIT L'ÉTAT de
//  l'accordéon de Forumactif, qui n'est écrit nulle part ailleurs que
//  dans un attribut `style` en ligne. Fermée, une réponse porte
//  `style="display:none;"` ; ouverte, l'attribut est vide. Le chevron
//  se retourne sur cette seule différence, par `:has(+ …)`.
//
//  C'est exactement le genre de règle qu'un test de chaîne ne peut pas
//  tenir : il faut un moteur qui résolve `:has`, applique la cascade,
//  et rende une transformation. D'où ce harnais.
//
//  LE BALISAGE VIENT D'UN RELEVÉ fait le 3 décembre sur `/faq`, dans
//  le navigateur de Callista — la page est derrière la connexion, et
//  on ne s'y connecte pas d'ici. Les mesures d'origine sont dans
//  l'en-tête de la feuille.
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

/** Une paire question / réponse, telle que Forumactif l'écrit.
 *
 *  `ouverte` reproduit l'état que le `onclick` laisse derrière lui :
 *  l'attribut `style` VIDE, et non retiré. C'est cette nuance que la
 *  feuille lit, donc le gabarit doit la porter exactement. */
const paire = (n, question, ouverte = false) => `
  <dd><a href="void(0)">${question}</a></dd>
  <dd id="faq_a_${n}" style="${ouverte ? "" : "display:none;"}">
    <p>Une réponse de deux phrases, assez longue pour qu'on voie
    l'interligne et le rembourrage du bloc. Elle en a une seconde.</p>
  </dd>`;

const PAGE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>FAQ</title>
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
</head><body><div id="modernbb"><div id="container">
<h1 class="page-title">Page d’aide</h1>

<div class="block row1"><div class="inner">
  <dl class="faq">
    <dt>Utilisation des cookies</dt>
    ${paire(0, "Utilisation des cookies")}
  </dl>
</div></div>

<div class="block row1"><div class="inner">
  <dl class="faq">
    <dt>Connexion et Enregistrement</dt>
    ${paire(1, "Pourquoi ne puis-je pas me connecter ?", true)}
    ${paire(2, "Pourquoi n'ai-je pas besoin de m'enregistrer ?")}
    ${
  paire(
    3,
    "Comment puis-je éviter que mon nom d'utilisateur apparaisse dans la liste des utilisateurs en ligne ?",
  )
}
  </dl>
</div></div>

</div></div></body></html>`;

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
const p = await nav.newPage({ viewport: { width: 1280, height: 1000 } });
await p.route("**/*", (r) => {
  const u = r.request().url();
  if (/\/faq$/.test(u)) {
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
await p.goto("https://exemple.test/faq", { waitUntil: "load" });
await p.waitForTimeout(150);

const vu = await p.evaluate(() => {
  const q = (s) => document.querySelector(s);
  const boite = (e) => {
    const r = e.getBoundingClientRect();
    return { g: Math.round(r.left), d: Math.round(r.right), h: Math.round(r.height) };
  };
  //  Les deux états, côte à côte : la première rubrique est fermée, la
  //  deuxième porte une réponse ouverte.
  const fermee = q('dd[id="faq_a_2"]');
  const ouverte = q('dd[id="faq_a_1"]');
  const lienFerme = fermee.previousElementSibling.querySelector("a");
  const lienOuvert = ouverte.previousElementSibling.querySelector("a");
  const dts = [...document.querySelectorAll("dl.faq dt")];
  return {
    fermee: { disp: getComputedStyle(fermee).display },
    ouverte: {
      disp: getComputedStyle(ouverte).display,
      fond: getComputedStyle(ouverte).backgroundColor,
      rayon: getComputedStyle(ouverte).borderRadius,
      ...boite(ouverte),
      //  Les marges que ModernBB met sur le `<p>` : 9 / 18 / 18 à
      //  gauche. Elles décalaient le texte et laissaient un vide en bas.
      pMarge: getComputedStyle(ouverte.querySelector("p")).margin,
      pTaille: getComputedStyle(ouverte.querySelector("p")).fontSize,
    },
    //  LE CHEVRON. Fermé il pointe vers le bas (45°), ouvert vers le
    //  haut (225°) — une matrice de rotation, qu'on compare en entier.
    chevrons: {
      ferme: getComputedStyle(lienFerme, "::after").transform,
      ouvert: getComputedStyle(lienOuvert, "::after").transform,
      dessine: getComputedStyle(lienFerme, "::after").borderRightWidth,
    },
    //  LA RANGÉE ENTIÈRE EST CLIQUABLE : le lien était en ligne, donc
    //  seule la longueur du texte répondait.
    lien: {
      disp: getComputedStyle(lienFerme).display,
      large: Math.round(lienFerme.getBoundingClientRect().width),
      carte: Math.round(q(".block.row1 .inner").getBoundingClientRect().width),
      souligne: getComputedStyle(lienFerme).textDecorationLine,
      police: getComputedStyle(lienFerme).fontFamily,
    },
    //  LE NUMÉRO DE RUBRIQUE est un compteur.
    //
    //  ON NE PEUT PAS LIRE LE NOMBRE RENDU : `getComputedStyle` rend
    //  `counter(wm-faq, …)` sans le résoudre, et aucune API du
    //  navigateur ne donne le texte peint d'un pseudo-élément. Ce qui
    //  SE vérifie, c'est le montage — et c'est là qu'est le risque :
    //  si `:has(dl.faq)` ne tombait pas sur la carte, le compteur ne
    //  s'incrémenterait jamais et les huit rubriques porteraient
    //  toutes « 01 ».
    compteur: {
      cartes: [...document.querySelectorAll(".block.row1")]
        .map((b) => getComputedStyle(b).counterIncrement),
      rubriques: dts.length,
      contenu: getComputedStyle(dts[0], "::before").content,
    },
    titre: {
      police: getComputedStyle(dts[0]).fontFamily,
      taille: getComputedStyle(dts[0]).fontSize,
      filet: getComputedStyle(dts[0]).borderBottomWidth,
    },
    //  « Ne mets pas un border à gauche. Ne mets ça nulle part. »
    bordsGauche: [...document.querySelectorAll("#modernbb dl.faq, #modernbb dl.faq *")]
      .filter((e) => parseFloat(getComputedStyle(e).borderLeftWidth) > 0)
      .map((e) => e.tagName + "." + e.className),
    //  CHAQUE QUESTION EST UNE CARTE BLANCHE, sans filet au-dessus.
    cartes: [...document.querySelectorAll("dl.faq dd:has(> a)")].map((d) => {
      const s = getComputedStyle(d);
      return {
        filet: parseFloat(s.borderTopWidth),
        blanche: s.backgroundColor !== "rgba(0, 0, 0, 0)",
        fond: s.backgroundColor,
      };
    }),
    question: { fond: getComputedStyle(lienOuvert.parentElement).backgroundColor },
    rubriqueFond: getComputedStyle(q(".block.row1")).backgroundColor,
    //  LA SOUDURE : la question ouverte perd son rayon bas, la réponse
    //  garde le sien, et rien ne passe entre les deux.
    soudure: (() => {
      const qd = lienOuvert.parentElement;
      const s = getComputedStyle(qd), r = getComputedStyle(ouverte);
      return {
        questionBas: s.borderBottomLeftRadius,
        reponseBas: r.borderBottomLeftRadius,
        ecart: Math.round(
          ouverte.getBoundingClientRect().top - qd.getBoundingClientRect().bottom,
        ),
      };
    })(),
  };
});

console.log("\n── l'accordéon ──");
ok("une réponse fermée reste fermée", vu.fermee.disp === "none", vu.fermee);
//  LA RÉPONSE EST LE BAS DE LA CARTE DE SA QUESTION — « Mets un fond
//  blanc sur les questions de la FAQ », 8 décembre. La rubrique est
//  passée en sable et les questions en cartes blanches : une réponse
//  restée sable se serait fondue dans le fond de la rubrique.
ok(
  "une réponse ouverte porte le blanc de sa question",
  vu.ouverte.disp === "block" && vu.ouverte.fond === vu.question.fond,
  { reponse: vu.ouverte.fond, question: vu.question.fond },
);
//  ET LES DEUX NE FONT QU'UNE CARTE : la question ouverte perd son
//  rayon bas, la réponse n'a que le sien. Sans ça, la réponse
//  flottait sous sa question comme si elle appartenait à la suivante.
ok(
  "et les deux se soudent en une seule carte",
  vu.soudure.questionBas === "0px" && parseFloat(vu.soudure.reponseBas) > 0 &&
    vu.soudure.ecart <= 1,
  vu.soudure,
);
//  C'EST LA RÈGLE QUI JUSTIFIE CE HARNAIS : le chevron se retourne sur
//  la seule foi de l'attribut `style` du voisin.
ok("le chevron est dessiné, pas chargé", parseFloat(vu.chevrons.dessine) > 0, vu.chevrons);
ok(
  "il pointe vers le bas quand c'est fermé, vers le haut quand c'est ouvert",
  vu.chevrons.ferme !== vu.chevrons.ouvert && vu.chevrons.ferme !== "none",
  vu.chevrons,
);

console.log("\n── la rangée ──");
ok(
  "la rangée entière est cliquable, pas seulement le texte",
  vu.lien.disp === "flex" && vu.lien.large >= vu.lien.carte - 1,
  vu.lien,
);
ok("elle n'est plus un lien souligné", vu.lien.souligne === "none", vu.lien.souligne);
ok("et elle porte la police du forum", vu.lien.police.includes("Nunito"), vu.lien.police);
//  LES FILETS ONT DISPARU AVEC LE FOND : deux cartes espacées se
//  séparent toutes seules, et un trait entre elles ferait une couture.
ok(
  "chaque question est une carte blanche, sans filet",
  vu.cartes.length >= 4 && vu.cartes.every((x) => x.filet === 0 && x.blanche),
  vu.cartes.filter((x) => x.filet !== 0 || !x.blanche),
);
//  LA RUBRIQUE RECULE D'UN CRAN. Posées sur le blanc qu'elle portait,
//  les cartes blanches n'auraient rien montré.
ok(
  "et la rubrique qui les porte n'est plus blanche",
  vu.rubriqueFond !== vu.question.fond,
  { rubrique: vu.rubriqueFond, question: vu.question.fond },
);

console.log("\n── la rubrique ──");
ok("son nom est en Fraunces", vu.titre.police.includes("Fraunces"), vu.titre);
//  Les rubriques de Forumactif changent avec les réglages du forum :
//  une liste de numéros écrite à la main se serait désaccordée au
//  premier ajout. Le compteur doit donc être porté par CHAQUE carte —
//  s'il n'en coiffait qu'une, les huit rubriques porteraient « 01 ».
ok(
  "et son numéro vient d'un compteur posé sur chaque rubrique",
  vu.compteur.cartes.length === vu.compteur.rubriques &&
    vu.compteur.cartes.every((c) => c.startsWith("wm-faq")) &&
    vu.compteur.contenu.includes("counter(wm-faq"),
  vu.compteur,
);

console.log("\n── ce qu'on ne fait pas ──");
//  « Ne mets pas un border à gauche. Ne mets ça nulle part, ce n'est
//  pas beau. »
ok("aucun filet à gauche nulle part", vu.bordsGauche.length === 0, vu.bordsGauche);
//  Les marges de ModernBB décalaient le texte de la réponse et
//  laissaient dix-huit pixels de vide au bas du bloc.
ok(
  "le texte de la réponse n'est plus décalé par les marges de ModernBB",
  vu.ouverte.pMarge === "0px",
  vu.ouverte.pMarge,
);
ok(
  "et sa taille est bien la nôtre, pas celle écrite sur le paragraphe",
  parseFloat(vu.ouverte.pTaille) >= 13,
  vu.ouverte.pTaille,
);

console.log("\n── la page tient ──");
for (const largeur of [1280, 900, 760, 390]) {
  await p.setViewportSize({ width: largeur, height: 1000 });
  await p.waitForTimeout(80);
  const trop = await p.evaluate(() =>
    [...document.querySelectorAll("#modernbb *")]
      .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
      .map((e) => e.tagName + "." + e.className).slice(0, 3)
  );
  ok(`rien ne déborde à ${largeur}`, trop.length === 0, trop);
}

//  AU TÉLÉPHONE, une question de trois lignes ne doit pas laisser son
//  chevron au milieu du pavé.
const haut = await p.evaluate(() => {
  const a = [...document.querySelectorAll("dl.faq dd > a")].at(-1);
  const r = a.getBoundingClientRect();
  return { h: Math.round(r.height), align: getComputedStyle(a).alignItems };
});
ok("et le chevron reste en haut d'une question longue", haut.align === "flex-start", haut);

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
