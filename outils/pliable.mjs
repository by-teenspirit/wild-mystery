// ════════════════════════════════════════════════════════════════════
//  outils/pliable.mjs — la FAQ qui se replie
//
//  POURQUOI CE HARNAIS EXISTE. « Tu peux faire aussi la FAQ plutôt avec
//  des questions et les infos refermables en dessous ? » — 4 décembre.
//  Le composant `wm-pliable` n'a pas une ligne de JavaScript : c'est le
//  `<details>` natif, habillé. Donc rien à tester côté module… et tout
//  à mesurer côté feuille, parce que c'est exactement là que ce dépôt
//  s'est fait prendre QUATRE FOIS :
//
//      #modernbb .postbody .content p { margin: 0 0 16px }
//
//  Un id, deux classes, un type. Cette règle-là bat toute règle de
//  composant qui n'a qu'un id et une classe, et elle a déjà gonflé les
//  cases des fossiles au triple de leur hauteur sans que personne le
//  voie. Le pli a le même problème : le premier paragraphe d'une
//  réponse hérite d'un `margin-top`, et la réponse décolle de sa
//  question.
//
//  CE QU'IL MESURE, sur le VRAI gabarit produit par
//  `minifier-le-code.py` — pas sur un balisage inventé :
//    · fermé, la réponse n'occupe pas un pixel ;
//    · ouvert, elle s'affiche ;
//    · le triangle du navigateur est parti ;
//    · la question fait au moins 44 px de haut (on la touche au doigt) ;
//    · le chevron tourne entre les deux états ;
//    · le premier paragraphe d'une réponse n'a PAS de marge en haut ;
//    · à 360 px, rien ne dépasse.
//
//  Lancé par `deno task pliable`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
const CHROME = [
  Deno.env.get("CHROME"),
  "/opt/pw-browsers/chromium",
  "/opt/pw-browsers/chromium-1140/chrome-linux/chrome",
].filter((c) => c !== undefined).find((c) => {
  try {
    readFileSync(c);
    return true;
  } catch {
    return false;
  }
});

//  LE GABARIT TEL QU'IL SERA COLLÉ. Le `.min.html` est ce qui part dans
//  le message : les sauts de ligne y sont retirés parce que Forumactif
//  les transforme en `<br>`. Servir le `.a-coller.html` mesurerait un
//  fichier que personne ne colle.
const FAQ = readFileSync(R + "templates/faq-suggestions.a-coller.min.html", "utf8");

const page = () =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0;min-height:100%}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>${readFileSync(R + "data/fam-base.css", "utf8")}</style>
</head>
<body id="modernbb">
<div class="conteneur_minwidth_IE modern-resp">
<div id="page-body">
  <div class="post post--16100"><div class="postbody"><div class="content">
${FAQ}
  </div></div></div>
</div>
</div>
</body></html>`;

const nav = await chromium.launch(CHROME === undefined ? {} : { executablePath: CHROME });
const soucis = [];

function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

async function monter(largeur = 1440) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route(
    "**/*",
    (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: page() }),
  );
  await p.goto("http://wild-mystery.test/t997-faq-suggestions");
  await p.waitForTimeout(200);
  return p;
}

// ── 1 · le gabarit pose bien des plis ───────────────────────────────
console.log("\n── LA FAQ EST FAITE DE PLIS ───────────────────────────");
let p = await monter();
const pose = await p.evaluate(() => {
  const plis = [...document.querySelectorAll("details.wm-pliable")];
  return {
    combien: plis.length,
    questions: document.querySelectorAll("summary.wm-pliable__question").length,
    reponses: document.querySelectorAll(".wm-pliable__reponse").length,
    //  Le premier est ouvert d'office : une page où tout est fermé ne
    //  montre pas à quoi ressemble une réponse.
    premierOuvert: plis[0]?.open === true,
    autresFermes: plis.slice(1).every((d) => d.open === false),
  };
});
dire("il y a au moins deux plis", pose.combien >= 2, `${pose.combien} plis`);
dire("chaque pli a sa question", pose.questions === pose.combien);
dire("chaque pli a sa réponse", pose.reponses === pose.combien);
dire("le premier est ouvert", pose.premierOuvert);
dire("les suivants sont fermés", pose.autresFermes);

// ── 2 · fermé, la réponse ne prend pas de place ─────────────────────
console.log("\n── FERMÉ, ON NE VOIT QUE LA QUESTION ──────────────────");
const ferme = await p.evaluate(() => {
  const d = document.querySelectorAll("details.wm-pliable")[1];
  const r = d.querySelector(".wm-pliable__reponse");
  const q = d.querySelector("summary").getBoundingClientRect();
  //  ON NE MESURE PAS LE RECTANGLE DE LA RÉPONSE. Chromium ferme un
  //  `<details>` avec `content-visibility: hidden` sur son contenu :
  //  l'enfant n'est ni peint ni cliquable, mais il déclare encore sa
  //  dernière hauteur connue (36 px ici). La question à laquelle on
  //  tient est « est-ce qu'on voit quelque chose sous la question », et
  //  elle se mesure sur le pli et au point.
  return {
    visible: r.checkVisibility(),
    hauteurPli: d.getBoundingClientRect().height,
    hauteurQuestion: q.height,
    //  Trois pixels sous le bas de la question : si la réponse était
    //  là, c'est elle qu'on toucherait.
    sousLaQuestion: document.elementFromPoint(q.left + q.width / 2, q.bottom + 3)
      ?.closest(".wm-pliable__reponse") !== null,
  };
});
dire("la réponse ne s'affiche pas", !ferme.visible);
dire("rien ne se touche sous la question", !ferme.sousLaQuestion);
dire(
  "le pli fermé ne fait que sa question",
  Math.abs(ferme.hauteurPli - ferme.hauteurQuestion) <= 2,
  `pli ${Math.round(ferme.hauteurPli)} px, question ${Math.round(ferme.hauteurQuestion)} px`,
);
dire(
  "la question se touche au doigt",
  ferme.hauteurQuestion >= 44,
  `${Math.round(ferme.hauteurQuestion)} px`,
);

// ── 3 · le triangle du navigateur est parti ─────────────────────────
console.log("\n── LE MARQUEUR EST LE NÔTRE ───────────────────────────");
const marqueur = await p.evaluate(() => {
  const s = document.querySelectorAll("summary.wm-pliable__question")[1];
  const st = getComputedStyle(s);
  const apres = getComputedStyle(s, "::after");
  return {
    listStyle: st.listStyleType,
    display: st.display,
    chevron: apres.content !== "none" && parseFloat(apres.width) > 0,
    largeurChevron: parseFloat(apres.width),
  };
});
dire("pas de puce native", marqueur.listStyle === "none", marqueur.listStyle);
dire("la question est un flex", marqueur.display === "flex", marqueur.display);
dire("le chevron est dessiné", marqueur.chevron, `${marqueur.largeurChevron} px`);

// ── 4 · ouvert, la réponse s'affiche et le chevron tourne ───────────
console.log("\n── UN CLIC OUVRE, ET LE CHEVRON LE DIT ────────────────");
const avant = await p.evaluate(() =>
  getComputedStyle(document.querySelectorAll("summary.wm-pliable__question")[1], "::after")
    .transform
);
await p.evaluate(() => document.querySelectorAll("summary.wm-pliable__question")[1].click());
await p.waitForTimeout(300);
const ouvert = await p.evaluate(() => {
  const d = document.querySelectorAll("details.wm-pliable")[1];
  const r = d.querySelector(".wm-pliable__reponse");
  return {
    open: d.open,
    visible: r.checkVisibility(),
    hauteur: r.getBoundingClientRect().height,
    apres: getComputedStyle(d.querySelector("summary"), "::after").transform,
  };
});
dire("le pli s'ouvre au clic", ouvert.open && ouvert.visible);
dire("la réponse a une hauteur", ouvert.hauteur > 10, `${Math.round(ouvert.hauteur)} px`);
dire("le chevron a tourné", ouvert.apres !== avant, `${avant} → ${ouvert.apres}`);

// ── 5 · LE PIÈGE DE SPÉCIFICITÉ, cinquième passage ──────────────────
//  `#modernbb .postbody .content p` (un id, deux classes, un type) bat
//  toute règle de composant à un id et une classe. Si la réponse hérite
//  de son `margin-top`, elle décolle de sa question — et c'est
//  exactement ce qui est arrivé aux fossiles.
console.log("\n── LA RÉPONSE COLLE À SA QUESTION ─────────────────────");
const marges = await p.evaluate(() => {
  const mesures = [];
  for (const r of document.querySelectorAll(".wm-pliable__reponse")) {
    const premier = r.firstElementChild;
    const dernier = r.lastElementChild;
    if (premier === null) continue;
    mesures.push({
      premier: premier.tagName.toLowerCase(),
      hautPremier: parseFloat(getComputedStyle(premier).marginTop),
      basDernier: parseFloat(getComputedStyle(dernier).marginBottom),
    });
  }
  return mesures;
});
dire(
  "aucun premier élément de réponse n'a de marge en haut",
  marges.every((m) => m.hautPremier === 0),
  marges.map((m) => `${m.premier} ${m.hautPremier}px`).join(", "),
);
dire(
  "aucun dernier élément n'a de marge en bas",
  marges.every((m) => m.basDernier === 0),
  marges.map((m) => `${m.basDernier}px`).join(", "),
);

// ── 6 · à 360 px, rien ne dépasse ───────────────────────────────────
console.log("\n── SUR UN TÉLÉPHONE ───────────────────────────────────");
await p.close();
p = await monter(360);
await p.evaluate(() => {
  for (const d of document.querySelectorAll("details.wm-pliable")) d.open = true;
});
await p.waitForTimeout(200);
const etroit = await p.evaluate(() => {
  const trop = [];
  for (const n of document.querySelectorAll(".wm-pliable, .wm-pliable *")) {
    if (n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0) {
      trop.push(`${n.className || n.tagName} ${n.scrollWidth}>${n.clientWidth}`);
    }
  }
  return {
    trop,
    pageTrop: document.documentElement.scrollWidth > 361,
    largeurPage: document.documentElement.scrollWidth,
    //  La question garde sa place au doigt même quand elle passe sur
    //  deux lignes.
    questions: [...document.querySelectorAll("summary.wm-pliable__question")].map((s) =>
      Math.round(s.getBoundingClientRect().height)
    ),
  };
});
dire("rien ne déborde dans les plis", etroit.trop.length === 0, etroit.trop.join(" · "));
dire("la page ne défile pas de côté", !etroit.pageTrop, `${etroit.largeurPage} px`);
dire(
  "les questions restent touchables",
  etroit.questions.every((h) => h >= 44),
  etroit.questions.join(", ") + " px",
);

// ── CHAQUE QUESTION DANS SON ENCART ─────────────────────────────────
//
//  « Un encart blanc pour chaque question » — 9 décembre 2026. Avant,
//  c'était une liste de lignes séparées par des filets, posée sur le
//  sable d'une annonce : rien ne disait où une question commençait.
{
  const encarts = await p.evaluate(() => {
    const q = Array.from(document.querySelectorAll(".wm-pliable"));
    const fondDe = (e) => getComputedStyle(e).backgroundColor;
    const sable = fondDe(document.querySelector(".wm-annonce") ?? document.body);
    return {
      combien: q.length,
      tousEncartes: q.every((e) => e.classList.contains("wm-pliable--encart")),
      fonds: [...new Set(q.map(fondDe))],
      sable,
      rayons: [...new Set(q.map((e) => getComputedStyle(e).borderRadius))],
      //  DEUX QUESTIONS NE DOIVENT PAS SE TOUCHER : des encarts collés
      //  redeviennent la liste à filets qu'on vient de quitter.
      ecart: q.length < 2 ? null : Math.round(
        q[1].getBoundingClientRect().top - q[0].getBoundingClientRect().bottom,
      ),
    };
  });
  dire(
    "CHAQUE QUESTION EST UN ENCART, ET SON FOND N'EST PAS CELUI DE L'ANNONCE",
    encarts.tousEncartes && encarts.fonds.length === 1 &&
      encarts.fonds[0] !== encarts.sable,
    JSON.stringify(encarts),
  );
  dire(
    "les encarts sont arrondis et ne se touchent pas",
    encarts.rayons.length === 1 && encarts.rayons[0] !== "0px" &&
      encarts.ecart !== null && encarts.ecart >= 4,
    `${encarts.rayons[0]} · ${encarts.ecart} px entre deux`,
  );
}

await p.close();
await nav.close();

console.log("");
if (soucis.length > 0) {
  console.log(`${soucis.length} défaut(s) :`);
  for (const s of soucis) console.log("  · " + s);
  Deno.exit(1);
}

console.log("La FAQ se replie, et la réponse colle à sa question.");
