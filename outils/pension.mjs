// ════════════════════════════════════════════════════════════════════
//  outils/pension.mjs — le tableau des pensionnaires, dans un vrai
//  navigateur
//
//  COUVRE : src/adaptateurs/navigateur/module-pension.ts
//
//  POURQUOI CE HARNAIS EXISTE. Le tableau vit dans un MESSAGE de
//  forum, c'est-à-dire sous `#modernbb .postbody .content`, et c'est
//  précisément là que ce dépôt s'est fait prendre CINQ FOIS :
//
//      #modernbb .postbody .content p { margin: 0 0 16px }
//
//  Un id, DEUX classes et un type. Les cases des fossiles ont été
//  gonflées au triple de leur hauteur par cette règle sans que
//  personne le voie, parce qu'aucun test de chaîne ne peut mesurer une
//  marge. Les paragraphes de ce tableau — il y en a six par ligne —
//  tombent sous la même règle.
//
//  CE QU'IL MESURE :
//    · le tableau se pose, et ne s'empile pas à deux passages ;
//    · rien n'est annoncé qui soit faux — un dépôt en attente ne
//      promet aucun niveau ;
//    · les marges des six paragraphes ne sont pas celles du message ;
//    · l'état reste collé au bord droit, quel que soit le surnom ;
//    · à 360 px la ligne s'empile et rien ne déborde ;
//    · une liste illisible dit qu'elle l'est, et ne laisse pas un trou.
//
//  LA LISTE EST CELLE DE LA BASE, dans la forme que
//  `pensionnaires_du_sujet` (0106) rend vraiment — relevée dans l'essai
//  de contrat, pas inventée.
//
//  Lancé par `deno task pension`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;

//  LA FORME EXACTE DE `pensionnaires_du_sujet`, relevée dans
//  `src/contrat/services.supabase.test.ts` contre un vrai PostgreSQL.
//  Un balisage inventé testerait le module contre une idée de la base.
const LISTE = [
  {
    pensionId: "dddd1111-0000-0000-0000-0000000000a1",
    pseudo: "Anna",
    especeId: 25,
    espece: "Pikachu",
    surnom: "Pika",
    niveauAuDepot: 12,
    deposeLe: "2026-10-30T10:00:00+00",
    acceptePar: "2026-10-30T11:00:00+00",
    jours: 35,
    niveauxGagnes: 3,
    tarif: 500,
  },
  {
    //  SANS SURNOM : c'est l'espèce qui sert de nom, et elle ne doit
    //  pas être écrite deux fois.
    pensionId: "dddd1111-0000-0000-0000-0000000000a2",
    pseudo: "Boris",
    especeId: 133,
    espece: "Évoli",
    surnom: "",
    niveauAuDepot: 30,
    deposeLe: "2026-11-20T10:00:00+00",
    acceptePar: "2026-11-21T10:00:00+00",
    jours: 13,
    niveauxGagnes: 1,
    tarif: 500,
  },
  {
    //  EN ATTENTE : déposé il y a longtemps, jamais pris. Zéro niveau,
    //  et `rendre_pension` refuserait même de le rendre.
    pensionId: "dddd1111-0000-0000-0000-0000000000a3",
    pseudo: "Chloé",
    especeId: 1,
    espece: "Bulbizarre",
    surnom: "Bulbi",
    niveauAuDepot: 5,
    deposeLe: "2026-11-04T10:00:00+00",
    acceptePar: null,
    jours: 0,
    niveauxGagnes: 0,
    tarif: 500,
  },
  {
    //  AU PLAFOND : dix niveaux, et plus rien à attendre.
    pensionId: "dddd1111-0000-0000-0000-0000000000a4",
    pseudo: "Dalia",
    especeId: 6,
    espece: "Dracaufeu",
    surnom: "Un surnom vraiment très long pour éprouver la colonne",
    niveauAuDepot: 40,
    deposeLe: "2026-06-01T10:00:00+00",
    acceptePar: "2026-06-02T10:00:00+00",
    jours: 150,
    niveauxGagnes: 10,
    tarif: 500,
  },
];

const RYTHME = { joursParNiveau: 10, plafond: 10 };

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
  <div class="post post--16200"><div class="postbody"><div class="content">
    <div class="wm-annonce wm-annonce--centre wm-annonce--sable">
      <h2 class="wm-annonce__titre">Pension d'Aulne</h2>
      <p class="wm-annonce__texte">Le texte de Callista, qu'on ne touche pas.</p>
    </div>
    <div data-wm-pension></div>
    <div data-wm-pension-confier></div>
    <div data-wm-pension-reprendre></div>
  </div></div></div>
</div>
</div>
<script type="module">
  globalThis.wmPoserLaPension = null;
</script>
</body></html>`;

const nav = await ouvrirChromium(chromium);
const soucis = [];

function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

async function monter(largeur = 1100) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url()).pathname;
    if (u === "/js/harnais-sommaire.js") {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/harnais-sommaire.js", "utf8"),
      });
    }
    /*  LES VRAIS SPRITES DU DÉPÔT, et pas une vignette de 1 × 1.

        C'est le piège que `outils/fossiles.mjs` a documenté le
        7 décembre : « un placeholder qui réussit toujours » a caché
        pendant une semaine une planche sans images. Ici il cachait
        autre chose — avec une image qui ne charge pas, c'est
        l'ALTERNATIVE qui s'affiche, sur deux lignes, et la carte
        mesurée n'est pas celle que le joueur verra.  */
    if (/^\/sprites\/(\d+)\.png$/.test(u)) {
      const id = u.match(/^\/sprites\/(\d+)\.png$/)[1];
      try {
        return r.fulfill({
          contentType: "image/png",
          body: readFileSync(`${R}assets/sprites-figes/forum/${id}.png`),
        });
      } catch {
        //  UNE ESPÈCE QUE LE DÉPÔT N'A PAS doit se voir comme un 404,
        //  pas comme une image vide.
        return r.fulfill({ status: 404, body: "" });
      }
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: page() });
  });
  await p.goto("http://wild-mystery.test/t1028-pension-d-aulne");
  await p.addScriptTag({ url: "http://wild-mystery.test/js/harnais-sommaire.js" });
  await p.waitForTimeout(200);
  return p;
}

/** Monte le tableau par la porte du harnais, avec la liste donnée.
 *
 *  `mien` est ce que `ma_pension` rendrait au lecteur : sans lui, la
 *  liste s'affiche comme la voit un visiteur, sans bouton. */
const poser = (p, liste, rythme = RYTHME, mien = null) =>
  p.evaluate(
    ([l, r, m]) => globalThis.wmPoserLaPension(l, r, m),
    [liste, rythme, mien],
  );

// ── 1 · le tableau se pose ──────────────────────────────────────────
console.log("\n── LE TABLEAU SE POSE DANS LE NOEUD COLLÉ ─────────────");
let p = await monter();
await poser(p, LISTE);
const pose = await p.evaluate(() => {
  const bloc = document.querySelector("[data-wm-pension]");
  if (bloc === null) return null;
  return {
    classe: bloc.classList.contains("wm-pension"),
    lignes: bloc.querySelectorAll(".wm-pension__ligne").length,
    compte: bloc.querySelector(".wm-pension__compte")?.textContent.trim() ?? "",
    pied: bloc.querySelector(".wm-pension__pied")?.textContent.trim() ?? "",
    etats: [...bloc.querySelectorAll(".wm-pension__ligne")].map((l) => l.dataset.wmA),
  };
});
dire("le bloc est équipé", pose !== null && pose.classe);
dire("quatre lignes", pose?.lignes === 4, `${pose?.lignes}`);
dire(
  "le compte dit combien, et combien attendent",
  /4 Pokémon en pension, dont 1 qui attend/.test(pose?.compte ?? ""),
  pose?.compte,
);
dire(
  "les trois états sont distingués",
  JSON.stringify(pose?.etats) ===
    JSON.stringify(["en-cours", "en-cours", "attente", "plafond"]),
  JSON.stringify(pose?.etats),
);
dire(
  "le rythme est dit une fois, en pied",
  /10 jours, 10 au plus/.test(pose?.pied ?? "") &&
    /commence quand la pension prend/.test(pose?.pied ?? ""),
  pose?.pied,
);

// ── 2 · DEUX PASSAGES N'EMPILENT PAS DEUX TABLEAUX ─────────────────
console.log("\n── UN SECOND PASSAGE REMPLACE, IL N'AJOUTE PAS ────────");
await poser(p, LISTE);
dire(
  "toujours quatre lignes",
  (await p.evaluate(() => document.querySelectorAll(".wm-pension__ligne").length)) === 4,
);
dire(
  "et un seul compte",
  (await p.evaluate(() => document.querySelectorAll(".wm-pension__compte").length)) === 1,
);

// ── 3 · RIEN DE FAUX N'EST ANNONCÉ ─────────────────────────────────
console.log("\n── CE QUI ATTEND NE PROMET AUCUN NIVEAU ───────────────");
const dits = await p.evaluate(() =>
  [...document.querySelectorAll(".wm-pension__ligne")].map((l) => {
    //  LE NOM SE LIT SANS SA PASTILLE : depuis le 18 décembre le niveau
    //  vit DANS le `__nom`, et un `textContent` brut rendrait
    //  « PikaNiv. 12 → 15 ». On enlève la pastille d'une copie plutôt
    //  que de découper la chaîne — un découpage se tromperait le jour
    //  où un surnom contient « Niv. ».
    const titre = l.querySelector(".wm-pension__nom")?.cloneNode(true) ?? null;
    titre?.querySelector(".wm-pension__pastille")?.remove();
    return {
      etat: l.dataset.wmA,
      nom: titre?.textContent.trim(),
      pastille: l.querySelector(".wm-pension__pastille")?.textContent.trim() ?? null,
      espece: l.querySelector(".wm-pension__espece")?.textContent.trim() ?? null,
      compteur: l.querySelector(".wm-pension__compteur")?.textContent.trim(),
      gain: l.querySelector(".wm-pension__gain")?.textContent.trim(),
    };
  })
);
dire(
  "Anna : 12 → 15, trois niveaux sur dix",
  dits[0].pastille === "Niv. 12 → 15" && dits[0].compteur === "3 / 10 niv.",
  JSON.stringify(dits[0]),
);
dire(
  "et le suivant dans 5 jours, pas dans 10",
  dits[0].gain === "le prochain dans 5 jours",
  dits[0].gain,
);
dire(
  "sans surnom, l'espèce ne s'écrit pas deux fois",
  dits[1].nom === "Évoli" && dits[1].espece === null,
  `${dits[1].nom} / ${dits[1].espece}`,
);
dire(
  "en attente : « en attente », et PAS « 0 niveau »",
  dits[2].compteur === "en attente" && dits[2].gain === "pas encore pris" &&
    dits[2].pastille === "Niv. 5",
  JSON.stringify(dits[2]),
);
dire(
  "au plafond : on ne promet plus de suivant",
  dits[3].gain === "plafond atteint, le temps ne compte plus" &&
    dits[3].compteur === "10 / 10 niv.",
  `${dits[3].compteur} · ${dits[3].gain}`,
);

// ── 4 · LE PIÈGE DE SPÉCIFICITÉ, SIXIÈME PASSAGE ───────────────────
//
//  `#modernbb .postbody .content p { margin: 0 0 16px }` prend TOUS les
//  paragraphes d'un message. Il y en a six par ligne ici : le nom,
//  l'espèce, le dresseur, le niveau, le séjour, le gain. À seize pixels
//  de marge basse chacun, une ligne ferait trois fois sa hauteur.
console.log("\n── LES MARGES SONT CELLES DU TABLEAU, PAS DU MESSAGE ──");
const marges = await p.evaluate(() => {
  const noms = [
    "wm-pension__nom",
    "wm-pension__espece",
    "wm-pension__dresseur",
    "wm-pension__niveau",
    "wm-pension__sejour",
    "wm-pension__gain",
    "wm-pension__compte",
    "wm-pension__pied",
  ];
  const out = {};
  for (const n of noms) {
    const e = document.querySelector("." + n);
    if (e === null) continue;
    const s = getComputedStyle(e);
    out[n] = [parseFloat(s.marginTop), parseFloat(s.marginBottom)];
  }
  return out;
});
dire(
  "aucun paragraphe ne garde les 16 px du message",
  Object.values(marges).every(([, bas]) => bas < 16),
  JSON.stringify(marges),
);
//  LE NOM N'A AUCUNE MARGE : c'est la première ligne de son bloc.
dire(
  "le nom ne décolle pas du haut de sa case",
  marges["wm-pension__nom"]?.[0] === 0,
  JSON.stringify(marges["wm-pension__nom"]),
);

// ── 5 · L'ÉTAT RESTE À DROITE ──────────────────────────────────────
console.log("\n── L'ÉTAT RESTE COLLÉ AU BORD DROIT ───────────────────");
const colonnes = await p.evaluate(() => {
  const lignes = [...document.querySelectorAll(".wm-pension__ligne")];
  const droites = lignes.map((l) => {
    const e = l.querySelector(".wm-pension__etat").getBoundingClientRect();
    return Math.round(l.getBoundingClientRect().right - e.right);
  });
  //  LE SURNOM TRÈS LONG NE POUSSE PAS L'ÉTAT DEHORS.
  const long = lignes[3];
  return {
    droites,
    debordement: long.scrollWidth > long.clientWidth + 1,
    nomCoupe: (() => {
      const n = long.querySelector(".wm-pension__nom");
      return n.scrollWidth > n.clientWidth + 1;
    })(),
  };
});
dire(
  "les quatre états sont sur la même verticale",
  new Set(colonnes.droites).size === 1,
  colonnes.droites.join(", "),
);
dire("un surnom très long ne fait rien déborder", !colonnes.debordement);
dire("et il n'est pas tronqué non plus", !colonnes.nomCoupe);

// ── 6 · UNE LISTE QU'ON N'A PAS SE DIT ─────────────────────────────
console.log("\n── UN TROU SE LIT COMME UNE PANNE, DONC ON PARLE ──────");
await p.evaluate(() => globalThis.wmPoserLaPension(null, { joursParNiveau: 10, plafond: 10 }));
const muet = await p.evaluate(() => ({
  mot: document.querySelector(".wm-pension__mot")?.textContent.trim() ?? "",
  lignes: document.querySelectorAll(".wm-pension__ligne").length,
}));
dire("la panne est dite", /n'a pas pu être lue/.test(muet.mot), muet.mot);
dire("et le tableau d'avant a disparu", muet.lignes === 0, `${muet.lignes}`);

await p.evaluate(() => globalThis.wmPoserLaPension([], { joursParNiveau: 10, plafond: 10 }));
dire(
  "personne en pension est une réponse, pas un vide",
  /Personne en pension/.test(
    await p.evaluate(() => document.querySelector(".wm-pension__mot")?.textContent ?? ""),
  ),
);

// ── 7 · SUR UN TÉLÉPHONE ───────────────────────────────────────────
console.log("\n── À 360 PX, LA LIGNE S'EMPILE ────────────────────────");
await p.close();
p = await monter(360);
await poser(p, LISTE);
const etroit = await p.evaluate(() => {
  const l = document.querySelector(".wm-pension__ligne");
  const corps = l.querySelector(".wm-pension__corps").getBoundingClientRect();
  const etat = l.querySelector(".wm-pension__etat").getBoundingClientRect();
  const trop = [];
  for (const n of document.querySelectorAll(".wm-pension, .wm-pension *")) {
    if (n.scrollWidth > n.clientWidth + 1 && n.clientWidth > 0) {
      trop.push(`${n.className || n.tagName} ${n.scrollWidth}>${n.clientWidth}`);
    }
  }
  return {
    //  EMPILÉ : l'état est SOUS le corps, pas à sa droite.
    empile: etat.top >= corps.bottom - 1,
    aGauche: Math.abs(etat.left - corps.left) <= 1,
    trop,
    page: document.documentElement.scrollWidth,
  };
});
dire("l'état passe sous le pokémon", etroit.empile);
dire("et s'aligne à gauche comme le reste", etroit.aGauche);
dire("rien ne déborde", etroit.trop.length === 0, etroit.trop.join(" · "));
dire("la page ne défile pas de côté", etroit.page <= 361, `${etroit.page} px`);

// ── photo ───────────────────────────────────────────────────────────
if (Deno.args.includes("--photo")) {
  await p.close();
  p = await monter(1100);
  await poser(p, LISTE);
  await p.waitForTimeout(200);
  await p.locator("[data-wm-pension]").screenshot({ path: R + "apercu-pension.png" });
  console.log("   photo : apercu-pension.png");
}

/*  ── LA PLANCHE DE DÉPÔT ET LES BOUTONS DE REPRISE (14 décembre) ───

    « Il faudrait pouvoir mettre les pokémons que l'on veut en pension,
    que ça vienne de l'équipe ou des boîtes. […] Du coup, pas de
    formulaire. Et quand on a mis un pokémon en pension, avoir un
    bouton pour le faire sortir. »

    CE QUI SE MESURE ICI, et pas dans les essais : que les cartes
    soient de VRAIS liens vers la page de réponse, avec le bon
    fragment. Un essai unitaire dit que la fonction rend la bonne
    chaîne ; il ne dit pas qu'un `<a>` a été posé, ni qu'il porte un
    `href` qu'un clic suivra.

    LA RÉPONSE PASSE BRUTE, dans la forme que `ma_pension` rend
    vraiment — relevée en montant la 0120 contre un vrai PostgreSQL,
    pas inventée.  */
const MA_PENSION = {
  aConfier: [
    {
      id: "aaaaaaaa-0000-0000-0000-000000000001",
      especeId: 359, surnom: "Nuit", niveau: 20,
      ou: "equipe", boite: 0, place: 1, empeche: null,
    },
    {
      id: "aaaaaaaa-0000-0000-0000-000000000002",
      especeId: 25, surnom: null, niveau: 7,
      ou: "equipe", boite: 0, place: 2, empeche: "EN_COMBAT",
    },
    {
      id: "aaaaaaaa-0000-0000-0000-000000000003",
      especeId: 345, surnom: null, niveau: 5,
      ou: "boite", boite: 4, place: 7, empeche: null,
    },
  ],
  sejours: [
    {
      pensionId: "bbbbbbbb-0000-0000-0000-000000000001",
      pokemonId: "aaaaaaaa-0000-0000-0000-000000000009",
      especeId: 25, surnom: "Pika", niveau: 14, tarif: 300,
      publique: true, gerant: null, accepte: true,
      jours: 23, niveaux: 2, reprenableIci: true,
    },
  ],
  joursParNiveau: 10,
  tarif: 300,
  //  LE PLAFOND DES NIVEAUX D'UN SÉJOUR — dix.
  plafond: 10,
  //  ET CELUI DU NOMBRE DE DÉPÔTS — deux (0126). Deux noms, parce que
  //  les confondre ouvrirait la pension à dix Pokémon ou plafonnerait
  //  les séjours à deux niveaux.
  depotsMax: 2,
};

console.log("");
console.log("── la planche de dépôt ──");
await p.evaluate((ma) => globalThis.wmPoserLaPlancheDePension(ma, true), MA_PENSION);
await p.waitForTimeout(150);
{
  const vu = await p.evaluate(() => {
    const dans = document.querySelector("[data-wm-pension-confier]");
    const cartes = [...dans.querySelectorAll(".wm-pension__carte")];
    return {
      titres: [...dans.querySelectorAll(".wm-pension__titre")].map((t) => t.textContent),
      cartes: cartes.map((c) => ({
        balise: c.tagName,
        href: c.getAttribute("href"),
        nom: c.querySelector(".wm-pension__nom")?.textContent,
        bloquee: c.classList.contains("wm-pension__carte--bloquee"),
        choisie: c.classList.contains("wm-pension__carte--choisie"),
        presse: c.getAttribute("aria-pressed"),
        ferme: c.disabled === true,
        texte: c.innerText.replace(/\s+/g, " ").trim(),
      })),
      //  LA BARRE DE VALIDATION (17 décembre) : on coche, puis on
      //  valide. Sans elle, les cartes se cochent et rien ne part.
      barre: (() => {
        const b = dans.querySelector(".wm-pension__deposer");
        const c = dans.querySelector(".wm-pension__compte");
        return b === null ? null : {
          texte: b.textContent,
          ferme: b.disabled === true,
          compte: c?.textContent ?? "",
        };
      })(),
      //  LES MARGES DU MESSAGE : c'est le piège que ce harnais existe
      //  pour attraper, et il vaut pour les nouveaux paragraphes aussi.
      margeDuSous: (() => {
        const e = dans.querySelector(".wm-pension__sous");
        return e === null ? null : getComputedStyle(e).marginBottom;
      })(),
      deborde: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    };
  });

  dire(
    "L'ÉQUIPE ET LA BOÎTE ONT CHACUNE LEUR TITRE",
    JSON.stringify(vu.titres) === JSON.stringify(["Ton équipe", "Boîte 4"]),
    JSON.stringify(vu.titres),
  );
  //  CELUI-LÀ EST LA DEMANDE : un pokémon de BOÎTE doit être
  //  déposable, et il ne l'était pas avant la 0120.
  //
  //  UN BOUTON DEPUIS LE 17 DÉCEMBRE, ET PLUS UN LIEN. La carte se
  //  coche et se décoche — « comme les fossiles, on peut en déposer
  //  plusieurs » —, donc elle ne mène nulle part : un lien aurait
  //  promis une page, et le clic du milieu en aurait ouvert une.
  const deLaBoite = vu.cartes[2];
  dire(
    "LE POKÉMON DE LA BOÎTE SE COCHE, ET N'EST PAS UN LIEN",
    deLaBoite?.balise === "BUTTON" && deLaBoite.href === null &&
      deLaBoite.presse === "false" && deLaBoite.ferme === false,
    JSON.stringify(deLaBoite),
  );
  dire(
    "ET IL PORTE SON NOM D'ESPÈCE ET SON NIVEAU",
    /Lilia/.test(deLaBoite?.texte ?? "") && /niv\. 5/.test(deLaBoite?.texte ?? ""),
    deLaBoite?.texte ?? "",
  );
  //  CE QUI NE PEUT PAS PARTIR RESTE LÀ, ET DIT POURQUOI. Un pokémon
  //  qui disparaît fait chercher.
  const auCombat = vu.cartes[1];
  dire(
    "CELUI QUI EST AU COMBAT RESTE VISIBLE ET DIT POURQUOI",
    auCombat?.bloquee === true && auCombat.balise === "SPAN" &&
      /au combat/.test(auCombat.texte ?? ""),
    JSON.stringify(auCombat),
  );
  //  UN `<span>`, PAS UN LIEN MORT : un `<a>` sans `href` se lit comme
  //  un lien et n'est pas focalisable.
  dire(
    "et il n'est pas un lien",
    auCombat?.href === null,
    String(auCombat?.href),
  );
  dire(
    "LES PARAGRAPHES NE PRENNENT PAS LA MARGE DU MESSAGE",
    vu.margeDuSous === "0px" || vu.margeDuSous === "",
    String(vu.margeDuSous),
  );
  dire("rien ne déborde", vu.deborde === false);
}

console.log("");
console.log("");
console.log("── le choix multiple (17 décembre) ──");
{
  //  UN SÉJOUR EN COURS SUR DEUX PLACES : il reste UNE place, et c'est
  //  le cas que la demande nomme — « si y'en a déjà 1, on peut en
  //  déposer qu'un ».
  const lire = () =>
    p.evaluate(() => {
      const dans = document.querySelector("[data-wm-pension-confier]");
      const cartes = [...dans.querySelectorAll(".wm-pension__carte")];
      const b = dans.querySelector(".wm-pension__deposer");
      return {
        choisies: cartes.filter((c) => c.classList.contains("wm-pension__carte--choisie"))
          .length,
        fermees: cartes.filter((c) => c.disabled === true).length,
        presse: cartes.map((c) => c.getAttribute("aria-pressed")),
        bouton: b?.textContent ?? null,
        boutonFerme: b?.disabled === true,
        compte: dans.querySelector(".wm-pension__compte")?.textContent ?? "",
      };
    });

  const avant = await lire();
  dire(
    "AU DÉPART, RIEN N'EST COCHÉ ET LE BOUTON NE PART PAS",
    avant.choisies === 0 && avant.boutonFerme === true,
    JSON.stringify(avant),
  );
  //  LE COMPTEUR DIT CE QUI RESTE, et c'est la réponse à la question
  //  qu'on se pose en regardant les cartes — pas après avoir trouvé le
  //  bouton.
  dire(
    "ET LE COMPTEUR DIT COMBIEN DE PLACES IL RESTE",
    /1 de plus/.test(avant.compte),
    avant.compte,
  );

  //  ON COCHE LE POKÉMON DE LA BOÎTE.
  await p.evaluate(() =>
    document.querySelectorAll(".wm-pension__carte")[2].dispatchEvent(
      new MouseEvent("click", { bubbles: true }),
    )
  );
  const apres = await lire();
  dire(
    "COCHÉE, LA CARTE LE DIT AU LECTEUR D'ÉCRAN AUSSI",
    apres.choisies === 1 && apres.presse[2] === "true",
    JSON.stringify(apres.presse),
  );
  dire(
    "ET LE BOUTON DIT CE QU'IL VA FAIRE",
    apres.boutonFerme === false && /ce Pokémon/.test(apres.bouton ?? ""),
    `${apres.bouton} (fermé : ${apres.boutonFerme})`,
  );
  //  AU MAXIMUM, LES AUTRES SE FERMENT — c'est le plafond de la base,
  //  lu par la planche et pas recopié dedans.
  dire(
    "AU MAXIMUM, LES AUTRES SE FERMENT — SAUF CELLE QUI EST COCHÉE",
    apres.fermees === 1 && apres.presse[0] === "false",
    `fermées : ${apres.fermees}`,
  );
  dire(
    "ET LE COMPTEUR DIT QUE C'EST LE MAXIMUM",
    /maximum/.test(apres.compte),
    apres.compte,
  );

  //  DÉCOCHER DOIT ROUVRIR LES AUTRES : sans ça, le seul recours pour
  //  changer d'avis serait de recharger la page.
  await p.evaluate(() =>
    document.querySelectorAll(".wm-pension__carte")[2].dispatchEvent(
      new MouseEvent("click", { bubbles: true }),
    )
  );
  const rouvert = await lire();
  dire(
    "DÉCOCHER ROUVRE LES AUTRES",
    rouvert.choisies === 0 && rouvert.fermees === 0 && rouvert.boutonFerme === true,
    JSON.stringify(rouvert),
  );
}

console.log("");
console.log("── des boîtes pleines ──");
{
  /*  « Comment est l'affichage du sujet si j'ai beaucoup de pokémons
      dans chaque boîte ? » — 18 décembre.

      ON LE MESURE, on ne l'estime pas. La planche liste TOUT ce qui
      est confiable, groupé par boîte : avec huit boîtes de trente, ça
      fait deux cent quarante cartes dans un message de forum. */
  const pokemon = (i, boite) => ({
    id: `aaaaaaaa-0000-0000-0000-${String(i).padStart(12, "0")}`,
    especeId: 25,
    surnom: null,
    niveau: 10 + (i % 40),
    ou: boite === 0 ? "equipe" : "boite",
    boite,
    place: i,
    empeche: null,
  });

  const mesures = [];
  for (const [combien, boites] of [[6, 1], [30, 1], [30, 4], [30, 8]]) {
    const aConfier = [];
    for (let b = 0; b < boites; b++) {
      for (let i = 1; i <= combien; i++) {
        aConfier.push(pokemon(b * 100 + i, b === 0 ? 0 : b));
      }
    }
    await p.evaluate(
      (m) => globalThis.wmPoserLaPlancheDePension(m, true),
      { ...MA_PENSION, aConfier, sejours: [] },
    );
    await p.waitForTimeout(80);
    const vu = await p.evaluate(() => {
      const dans = document.querySelector("[data-wm-pension-confier]");
      return {
        hauteur: Math.round(dans.getBoundingClientRect().height),
        cartes: dans.querySelectorAll(".wm-pension__carte").length,
        deborde: document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
        //  LA BARRE DOIT RESTER ATTEIGNABLE : si elle est à 9 000 px du
        //  haut, elle existe et personne ne la trouve.
        barreY: Math.round(
          dans.querySelector(".wm-pension__deposer")?.getBoundingClientRect().top ?? -1,
        ),
      };
    });
    mesures.push({ combien, boites, ...vu });
    console.log(
      `     ${String(combien).padStart(2)} par boîte × ${boites} → ` +
        `${String(vu.cartes).padStart(3)} cartes, ${String(vu.hauteur).padStart(5)} px de haut`,
    );
  }

  //  RIEN NE DÉBORDE, À AUCUNE TAILLE. C'est la grille qui le tient :
  //  elle enroule, elle ne pousse pas la page.
  dire(
    "MÊME À DEUX CENT QUARANTE CARTES, LA PAGE NE DÉBORDE PAS DE CÔTÉ",
    mesures.every((m) => m.deborde === false),
    mesures.map((m) => `${m.cartes}:${m.deborde}`).join(" "),
  );
  //  ET TOUTES LES CARTES SONT LÀ — aucune n'est coupée en silence.
  dire(
    "TOUT CE QUI EST CONFIABLE EST AFFICHÉ, RIEN N'EST COUPÉ",
    mesures.every((m) => m.cartes === m.combien * m.boites),
    mesures.map((m) => `${m.combien}×${m.boites}=${m.cartes}`).join(" "),
  );
}

console.log("");
console.log("── les onglets et la recherche ──");
{
  /*  « J'aime bien mettre les onglets de boîte + la recherche »
      — 18 décembre, après la mesure des boîtes pleines.

      LE DÉCOR : l'équipe, puis deux boîtes. On nomme les espèces pour
      pouvoir chercher par nom. */
  const pk = (i, boite, especeId) => ({
    id: `aaaaaaaa-0000-0000-0000-${String(i).padStart(12, "0")}`,
    especeId,
    surnom: null,
    niveau: 10 + i,
    ou: boite === 0 ? "equipe" : "boite",
    boite,
    place: i,
    empeche: null,
  });
  //  25 Pikachu · 359 Absol · 345 Lilia, les trois que le harnais nomme.
  const aConfier = [
    pk(1, 0, 25),
    pk(2, 0, 359),
    pk(3, 4, 345),
    pk(4, 4, 25),
    pk(5, 7, 359),
  ];
  await p.evaluate(
    (m) => globalThis.wmPoserLaPlancheDePension(m, true),
    { ...MA_PENSION, aConfier, sejours: [] },
  );
  await p.waitForTimeout(100);

  const lire = () =>
    p.evaluate(() => {
      const dans = document.querySelector("[data-wm-pension-confier]");
      const visibles = [...dans.querySelectorAll(".wm-pension__choix > li")]
        .filter((li) => !li.hidden)
        .map((li) => li.querySelector(".wm-pension__nom")?.textContent ?? "");
      return {
        onglets: [...dans.querySelectorAll(".wm-pension__onglet")].map((b) => ({
          nom: b.querySelector(".wm-pension__onglet-nom")?.textContent,
          compte: b.querySelector(".wm-pension__onglet-compte")?.textContent,
          ouvert: b.getAttribute("aria-pressed") === "true",
        })),
        visibles,
        titresVisibles: [...dans.querySelectorAll(".wm-pension__groupe")]
          .filter((g) => !g.hidden)
          .map((g) => g.querySelector(".wm-pension__titre")?.textContent),
        recherche: dans.querySelector(".wm-pension__chercher") !== null,
        vide: dans.querySelector(".wm-pension__mot--vide")?.hidden === false,
        choisies: dans.querySelectorAll(".wm-pension__carte--choisie").length,
      };
    });

  const debut = await lire();
  dire(
    "UN ONGLET PAR GROUPE, AVEC SON COMPTE",
    JSON.stringify(debut.onglets.map((o) => `${o.nom}:${o.compte}`)) ===
      JSON.stringify(["Ton équipe:2", "Boîte 4:2", "Boîte 7:1"]),
    JSON.stringify(debut.onglets),
  );
  //  AU DÉPART, LE PREMIER GROUPE — et lui seul. C'est tout l'objet :
  //  ne plus dérouler quinze boîtes d'un coup.
  dire(
    "AU DÉPART, SEUL LE PREMIER GROUPE EST MONTRÉ",
    debut.onglets[0].ouvert === true && debut.visibles.length === 2 &&
      JSON.stringify(debut.titresVisibles) === JSON.stringify(["Ton équipe"]),
    `${debut.visibles.length} visibles · ${JSON.stringify(debut.titresVisibles)}`,
  );
  //  SUR CINQ POKÉMON, PAS DE RECHERCHE : elle coûterait une ligne et
  //  ne ferait rien gagner.
  dire("SOUS TREIZE POKÉMON, PAS DE CHAMP DE RECHERCHE", debut.recherche === false, "");

  //  ON COCHE DANS L'ÉQUIPE, PUIS ON CHANGE D'ONGLET.
  await p.evaluate(() => {
    const dans = document.querySelector("[data-wm-pension-confier]");
    dans.querySelectorAll(".wm-pension__carte")[0]
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    [...dans.querySelectorAll(".wm-pension__onglet")][1]
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  const apresOnglet = await lire();
  dire(
    "CHANGER D'ONGLET MONTRE L'AUTRE BOÎTE",
    JSON.stringify(apresOnglet.titresVisibles) === JSON.stringify(["Boîte 4"]) &&
      apresOnglet.onglets[1].ouvert === true,
    JSON.stringify(apresOnglet.titresVisibles),
  );
  /*  ET LA SÉLECTION SURVIT. C'est la raison d'être de la
      construction unique : on dépose un Pokémon de l'équipe ET un de
      la boîte 4, donc il FAUT changer d'onglet entre les deux coches.
      Reconstruire les cartes perdrait la première.  */
  dire(
    "LA COCHE FAITE DANS L'AUTRE ONGLET SURVIT",
    apresOnglet.choisies === 1,
    `cochées : ${apresOnglet.choisies}`,
  );
}

console.log("");
console.log("── la recherche, sur des boîtes pleines ──");
{
  //  AU-DELÀ DE DOUZE, LE CHAMP APPARAÎT. On remplit pour de bon.
  const aConfier = [];
  for (let b = 0; b <= 3; b++) {
    for (let i = 1; i <= 8; i++) {
      aConfier.push({
        id: `bbbbbbbb-0000-0000-0000-${String(b * 10 + i).padStart(12, "0")}`,
        //  Une seule Lilia dans toute la réserve, en boîte 3 : c'est
        //  elle qu'on cherchera.
        especeId: b === 3 && i === 5 ? 345 : 25,
        surnom: null,
        niveau: 10 + i,
        ou: b === 0 ? "equipe" : "boite",
        boite: b,
        place: i,
        empeche: null,
      });
    }
  }
  await p.evaluate(
    (m) => globalThis.wmPoserLaPlancheDePension(m, true),
    { ...MA_PENSION, aConfier, sejours: [] },
  );
  await p.waitForTimeout(100);

  const taper = (mot) =>
    p.evaluate((m) => {
      const c = document.querySelector(".wm-pension__chercher");
      c.value = m;
      c.dispatchEvent(new Event("input", { bubbles: true }));
      const dans = document.querySelector("[data-wm-pension-confier]");
      return {
        visibles: [...dans.querySelectorAll(".wm-pension__choix > li")]
          .filter((li) => !li.hidden)
          .map((li) => li.querySelector(".wm-pension__nom")?.textContent ?? ""),
        titres: [...dans.querySelectorAll(".wm-pension__groupe")]
          .filter((g) => !g.hidden)
          .map((g) => g.querySelector(".wm-pension__titre")?.textContent),
        ongletAllume: [...dans.querySelectorAll(".wm-pension__onglet")]
          .some((b) => b.getAttribute("aria-pressed") === "true"),
        vide: dans.querySelector(".wm-pension__mot--vide")?.hidden === false,
      };
    }, mot);

  const champ = await p.evaluate(() =>
    document.querySelector(".wm-pension__chercher") !== null
  );
  dire("AU-DELÀ DE DOUZE POKÉMON, LE CHAMP DE RECHERCHE APPARAÎT", champ === true, "");

  /*  LA RECHERCHE TRAVERSE LES ONGLETS. C'est tout son intérêt : un
      nom qu'on a en tête sans savoir dans quelle boîte il est rangé.
      S'il fallait d'abord trouver la bonne boîte, le champ ne
      servirait à rien.  */
  const lilia = await taper("lilia");
  dire(
    "LA RECHERCHE TRAVERSE LES BOÎTES, ET DIT D'OÙ VIENT LE RÉSULTAT",
    lilia.visibles.length === 1 && /Lilia/.test(lilia.visibles[0]) &&
      JSON.stringify(lilia.titres) === JSON.stringify(["Boîte 3"]),
    `${JSON.stringify(lilia.visibles)} dans ${JSON.stringify(lilia.titres)}`,
  );
  //  ET AUCUN ONGLET N'EST ALLUMÉ PENDANT UNE RECHERCHE : en laisser
  //  un dirait que la liste vient de lui, alors qu'elle vient de
  //  partout.
  dire("PENDANT UNE RECHERCHE, AUCUN ONGLET N'EST ALLUMÉ", lilia.ongletAllume === false, "");

  const rien = await taper("zzzz");
  dire(
    "UNE RECHERCHE SANS RÉSULTAT LE DIT, AU LIEU DE LAISSER DU VIDE",
    rien.vide === true && rien.visibles.length === 0,
    `vide : ${rien.vide}`,
  );

  //  EFFACER LA RECHERCHE REVIENT À L'ONGLET OUVERT, et pas à tout.
  const efface = await taper("");
  dire(
    "EFFACER LA RECHERCHE REVIENT À L'ONGLET, PAS À TOUT",
    JSON.stringify(efface.titres) === JSON.stringify(["Ton équipe"]) &&
      efface.ongletAllume === true,
    JSON.stringify(efface.titres),
  );
}

console.log("");
console.log("── la pension pleine ──");
{
  //  DEUX SÉJOURS SUR DEUX PLACES : « si y'en a 2, il faut faire un
  //  message pour dire qu'il y a déjà 2 pokémons en pension et qu'il
  //  faut en retirer au moins 1 ».
  const pleine = {
    ...MA_PENSION,
    sejours: [MA_PENSION.sejours[0], { ...MA_PENSION.sejours[0], pensionId: "bbbbbbbb-2" }],
  };
  await p.evaluate((ma) => globalThis.wmPoserLaPlancheDePension(ma, true), pleine);
  await p.waitForTimeout(120);
  const vu = await p.evaluate(() => {
    const dans = document.querySelector("[data-wm-pension-confier]");
    return {
      mot: dans.querySelector(".wm-pension__mot--fort")?.textContent ?? "",
      boutons: dans.querySelectorAll("button.wm-pension__carte").length,
      barre: dans.querySelector(".wm-pension__deposer") !== null,
      bloquees: dans.querySelectorAll(".wm-pension__carte--bloquee").length,
    };
  });
  dire(
    "LA PLANCHE LE DIT AVANT DE CLIQUER, ET NOMME LE GESTE À FAIRE",
    /déjà 2 Pokémon/.test(vu.mot) && /Reprends-en au moins un/.test(vu.mot),
    vu.mot,
  );
  //  AUCUN BOUTON ET AUCUNE BARRE : cocher n'aurait aucun sens, et une
  //  barre vide ferait chercher ce qu'on a mal fait.
  dire(
    "ET PLUS RIEN NE SE COCHE — NI CARTE, NI BARRE",
    vu.boutons === 0 && vu.barre === false && vu.bloquees === 3,
    JSON.stringify(vu),
  );
}

console.log("");
console.log("── l'encart d'un message de dépôt ──");
{
  /*  « affiche plutôt la carte comme pour quand on reçoit un fossile :
      nom en avant, niveau actuel, sexe, surnom si y'en a un »
      — 18 décembre.

      LE MESSAGE EST DU TEXTE, et l'encart se dessine par-dessus. On
      pose donc ici un vrai bloc de message, avec son marqueur EN
      CLAIR : c'est `masquerLesMarqueurs` qui l'enferme, comme dans la
      vraie page, et le module le lit là.  */
  const A = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
  const B = "8c71f0d2-6e3a-4b91-9d47-2f8a0c6b1e35";

  /*  ── LE BLOC D'ESSAI A SON PROPRE COIN ────────────────────────────

      La première version faisait `document.querySelector(".postbody")
      .remove()`, et ÇA SUPPRIMAIT CELUI DE LA PAGE : la planche de la
      pension vit dedans, dans `.postbody .content`, avec ses trois
      points d'ancrage. Le bloc des boutons de reprise tombait ensuite
      sur un `null`, vingt contrôles plus loin, sans rapport visible
      avec ce qui l'avait cassé.

      On pose donc le nôtre dans un conteneur à nous, qu'on est seul à
      viser.  */
  const poser = (corps) =>
    p.evaluate((c) => {
      document.querySelector("#wm-essai-depot")?.remove();
      const coin = document.createElement("div");
      coin.id = "wm-essai-depot";
      coin.innerHTML = `<div class="postbody"><div class="content">${c}</div></div>`;
      document.body.append(coin);
      return globalThis.wmDessinerLesDepots();
    }, corps);

  const lire = () =>
    p.evaluate(() => {
      const e = document.querySelector("#wm-essai-depot .wm-depot");
      const corps = document.querySelector("#wm-essai-depot .content");
      return {
        encarts: document.querySelectorAll(".wm-depot").length,
        noms: [...document.querySelectorAll(".wm-depot__nom")]
          .map((n) => n.textContent),
        pastilles: [...document.querySelectorAll(".wm-depot__pastille")]
          .map((n) => n.textContent),
        sexes: [...document.querySelectorAll(".wm-depot .wm-labo__sexe")]
          .map((n) => n.getAttribute("data-wm-sexe")),
        especes: [...document.querySelectorAll(".wm-depot__apres")]
          .map((n) => n.textContent),
        sprites: [...document.querySelectorAll(".wm-depot img")].map((i) =>
          i.getAttribute("src")
        ),
        /*  CE QUI RESTE DE LA PROSE, une fois l'encart posé et les
            légendes masquées. `innerText` ne rend pas ce qui est
            `hidden`, donc c'est ce que la joueuse voit — MAIS L'ENCART
            EST DEDANS, puisqu'on le pose dans le corps du message.

            Première version de cet essai : elle comparait la prose
            attendue à « la phrase PLUS toute la carte », et criait au
            défaut alors que le masquage marchait. On retire donc
            l'encart de la mesure, le temps de lire.  */
        reste: (() => {
          if (corps === null) return "";
          const copie = corps.cloneNode(true);
          copie.querySelector(".wm-depot")?.remove();
          corps.append(copie);
          const lu = copie.innerText;
          copie.remove();
          return lu.replace(/\s+/g, " ").trim();
        })(),
        marqueurs: document.querySelectorAll(".wm-marqueur").length,
        hauteurSprite: e === null ? 0 : Math.round(
          document.querySelector(".wm-depot__sprite")?.getBoundingClientRect().height ?? 0,
        ),
        //  L'ÉCRIN SABLE FONCÉ ET SON CONTOUR : c'est ce qu'elle a
        //  demandé, donc c'est ce qu'on mesure — la couleur calculée,
        //  pas la présence d'une classe.
        fond: e === null ? "" : getComputedStyle(e).backgroundColor,
        contour: e === null ? "" : getComputedStyle(e).borderTopWidth,
      };
    });

  /*  ── LES LIGNES SÉPARÉES PAR DES `<br>` ───────────────────────────

      C'EST LA FORME DU VRAI FORUM, mesurée sur #15851 : Forumactif ne
      met pas les lignes dans des `<p>`, il les sépare par des `<br>`.
      Ce sont donc des NŒUDS DE TEXTE nus. La première version de
      l'encart ne voyait que les `<p>`, et les légendes restaient
      visibles sous la carte.  */
  const deux = `Je souhaite déposer 2 pokémons en pension :<br><br>` +
    `— Absol, niveau 20.<br>— Kranidos, niveau 5.<br><br>` +
    `[[WM-PENSION:${A}@359:20:f:|${B}@408:5:m:Cailloux]]`;
  const poses = await poser(deux);
  const vu = await lire();

  dire("UN ENCART EST POSÉ, ET UN SEUL", poses === 1 && vu.encarts === 1, `posés : ${poses}`);
  //  LE MARQUEUR NE DOIT PLUS S'AFFICHER : il ne l'était pas dans le
  //  motif de `marqueurs.ts` jusqu'au 18 décembre, et sortait en clair
  //  sous le message posté.
  dire(
    "LE MARQUEUR EST MASQUÉ, ET IL RESTE DANS LA PAGE",
    vu.reste.includes("[[WM-PENSION") === false && vu.marqueurs === 1,
    `reste : ${vu.reste} · marqueurs : ${vu.marqueurs}`,
  );
  dire(
    "LES DEUX SPRITES, DANS L'ORDRE DU MARQUEUR",
    JSON.stringify(vu.sprites) === JSON.stringify(["/sprites/359.png", "/sprites/408.png"]),
    JSON.stringify(vu.sprites),
  );
  /*  ── LA CARTE VIENT DU MARQUEUR, PLUS DE LA PROSE ─────────────────

      Le nom en avant, puis le niveau et le sexe. Absol n'a pas de
      surnom : son nom EST son espèce, et l'espèce ne se redit pas en
      dessous. Kranidos en a un : « Cailloux » mène, et « Kranidos »
      redescend d'un rang.  */
  dire(
    "LE NOM MÈNE : LE SURNOM S'IL Y EN A UN, L'ESPÈCE SINON",
    JSON.stringify(vu.noms) === JSON.stringify(["Absol", "Cailloux"]),
    JSON.stringify(vu.noms),
  );
  dire(
    "LE NIVEAU EST UNE PASTILLE SUR LA LIGNE",
    JSON.stringify(vu.pastilles) === JSON.stringify(["Niv. 20", "Niv. 5"]),
    JSON.stringify(vu.pastilles),
  );
  dire(
    "LE SEXE SUIT, ET IL N'EST PAS INVENTÉ",
    JSON.stringify(vu.sexes) === JSON.stringify(["f", "m"]),
    JSON.stringify(vu.sexes),
  );
  dire(
    "L'ESPÈCE N'APPARAÎT QUE SOUS UN SURNOM",
    JSON.stringify(vu.especes) === JSON.stringify(["Kranidos"]),
    JSON.stringify(vu.especes),
  );
  /*  ET LES LÉGENDES PARTENT, puisqu'elles sont redites par la carte.
      C'est le défaut du 18 décembre, « pourquoi est-ce que j'ai autant
      de choses », et sa rechute sur #15851 où elles revenaient parce
      qu'elles n'étaient pas dans des `<p>`.  */
  dire(
    "LES LÉGENDES EN NŒUDS DE TEXTE SONT MASQUÉES",
    vu.reste === "Je souhaite déposer 2 pokémons en pension :",
    `reste : « ${vu.reste} »`,
  );
  dire(
    "LE SPRITE FAIT 36, COMME DANS LA LISTE DES PENSIONNAIRES",
    vu.hauteurSprite === 36,
    `${vu.hauteurSprite} px`,
  );
  /*  « Par contre un contour avec un fond sable foncé » — 18 décembre.
      `--wm-fond-ecrin` vaut #e3c9b4, soit rgb(227, 201, 180).  */
  dire(
    "L'ENCART A SON ÉCRIN SABLE FONCÉ ET SON CONTOUR",
    vu.fond === "rgb(227, 201, 180)" && vu.contour === "1px",
    `${vu.fond} · contour ${vu.contour}`,
  );

  //  DEUX PASSAGES NE POSENT PAS DEUX ENCARTS — défaut du 23 novembre
  //  sur la boutique : « trois cartes au lieu de deux ».
  const encore = await p.evaluate(() => globalThis.wmDessinerLesDepots());
  const apres = await lire();
  dire(
    "UN SECOND PASSAGE NE REDESSINE RIEN",
    encore === 0 && apres.encarts === 1,
    `posés : ${encore} · encarts : ${apres.encarts}`,
  );

  //  LES LÉGENDES EN `<p>` MARCHENT ENCORE : un message retouché dans
  //  l'éditeur visuel peut les emballer, et les deux formes vivent.
  await poser(
    `<p>Je souhaite déposer 2 pokémons en pension :</p>` +
      `<p>— Absol, niveau 20.</p><p>— Kranidos, niveau 5.</p>` +
      `<p>[[WM-PENSION:${A}@359:20:f:|${B}@408:5:m:Cailloux]]</p>`,
  );
  const enP = await lire();
  dire(
    "LES LÉGENDES EN PARAGRAPHES AUSSI",
    enP.reste === "Je souhaite déposer 2 pokémons en pension :",
    `reste : « ${enP.reste} »`,
  );

  /*  ── UN VIEUX MARQUEUR GARDE SA PROSE ─────────────────────────────

      `@359` sans niveau : la carte ne peut pas dire « Niv. 20 », donc
      la légende « — Absol, niveau 20. » en dit PLUS qu'elle. On la
      garde, quitte à lire le nom deux fois — c'est le cas du dépôt
      posté le 18 à 10:53, qui attend toujours son passage.  */
  await poser(
    `Je souhaite déposer 2 pokémons en pension :<br>— Absol, niveau 20.<br>` +
      `— Kranidos, niveau 5.<br>[[WM-PENSION:${A}@359|${B}@408]]`,
  );
  const ancien = await lire();
  dire(
    "SANS NIVEAU DANS LE MARQUEUR, LA PROSE RESTE",
    ancien.encarts === 1 && ancien.reste.includes("Absol, niveau 20."),
    `reste : « ${ancien.reste} »`,
  );
  /*  AUCUNE PASTILLE, PAS UNE PASTILLE VIDE. La version en carte
      posait un rang d'identité même sans rien à y mettre, et laissait
      deux paragraphes blancs sous les noms. La ligne n'ajoute
      l'élément que s'il a quelque chose à dire.  */
  dire(
    "SANS NIVEAU NI SEXE, LA LIGNE N'AJOUTE RIEN DE VIDE",
    ancien.pastilles.length === 0 && ancien.sexes.length === 0,
    JSON.stringify(ancien.pastilles),
  );

  //  UN MARQUEUR SANS ESPÈCE : pas de vignette vide. Un cadre autour de
  //  rien se lit comme une image qui n'a pas chargé.
  await poser(`<p>Je souhaite déposer Absol en pension.</p><p>[[WM-PENSION:${A}]]</p>`);
  const vieux = await lire();
  dire(
    "UN MARQUEUR SANS ESPÈCE DONNE UN ENCART SANS VIGNETTE VIDE",
    vieux.encarts === 1 && vieux.sprites.length === 0 && vieux.hauteurSprite === 0,
    JSON.stringify(vieux.sprites),
  );
  dire(
    "ET IL SE RABAT SUR « Pokémon » PLUTÔT QUE SUR RIEN",
    JSON.stringify(vieux.noms) === JSON.stringify(["Pokémon"]),
    JSON.stringify(vieux.noms),
  );

  /*  UN SEXE INVENTÉ N'EST PAS AFFICHÉ. `inconnu` ne donne pas « ♂ » :
      dire le mauvais sexe d'un personnage est pire que ne rien dire —
      c'est la règle du « iel » du 10 décembre.  */
  await poser(`Je souhaite déposer Absol en pension.<br>[[WM-PENSION:${A}@359:20:inconnu:]]`);
  const sansSexe = await lire();
  dire(
    "UN SEXE INCONNU NE DEVIENT PAS UN SIGNE",
    sansSexe.sexes.length === 0 && sansSexe.pastilles[0] === "Niv. 20",
    `${JSON.stringify(sansSexe.sexes)} · ${JSON.stringify(sansSexe.pastilles)}`,
  );

  /*  UN SURNOM EST ÉCRIT PAR UN JOUEUR, donc il peut porter du HTML.
      Il arrive ici encodé, et il est posé par `textContent` : il ne
      doit jamais devenir une balise dans le sujet de quelqu'un.  */
  const vilain = '<img src=x onerror="alert(1)">';
  await poser(
    `Je souhaite déposer Absol en pension.<br>` +
      `[[WM-PENSION:${A}@359:20:f:${encodeURIComponent(vilain)}]]`,
  );
  /*  ── CHERCHER « onerror » DANS DU TEXTE NE PROUVE RIEN ────────────

      Je l'ai déjà écrit à l'envers une fois cette semaine : un surnom
      ÉCHAPPÉ contient toujours le mot `onerror=`, puisque c'est ce que
      la joueuse a tapé. L'essai criait au défaut sur un code juste.

      CE QUI SE MESURE, C'EST LE DOM : combien de balises `<img>` (une
      seule, le sprite), et si un élément porte vraiment l'attribut.  */
  const injecte = await p.evaluate(() => ({
    nom: document.querySelector("#wm-essai-depot .wm-depot__nom")?.textContent ?? "",
    images: document.querySelectorAll("#wm-essai-depot .wm-depot img").length,
    onerror: [...document.querySelectorAll("#wm-essai-depot .wm-depot *")]
      .some((n) => n.hasAttribute("onerror")),
  }));
  dire(
    "UN SURNOM N'INJECTE PAS DE BALISE",
    injecte.nom === vilain && injecte.images === 1 && injecte.onerror === false,
    `images : ${injecte.images} · onerror : ${injecte.onerror} · « ${injecte.nom} »`,
  );

  //  ET UN MARQUEUR D'UNE AUTRE FAMILLE NE DÉCLENCHE PAS CELUI-CI.
  const rien = await poser(`<p>mon panier</p><p>[[WM-PANIER:990020x3]]</p>`);
  dire("UN AUTRE MARQUEUR NE DÉCLENCHE RIEN", rien === 0, `posés : ${rien}`);
}

console.log("");
console.log("── la ligne du pensionnaire : pastille, barre, bouton ──");
{
  /*  ── CE QUE LA LIGNE DIT, ET OÙ ───────────────────────────────────

      18 décembre. Trois retouches sur la même ligne :
      · le niveau passe en pastille contre le nom ;
      · une barre dit où en est le séjour ;
      · le bouton de reprise remonte depuis la carte du bas.  */
  const q = await monter();
  await poser(q, LISTE);
  const vu = await q.evaluate(() => {
    const l = [...document.querySelectorAll(".wm-pension__ligne")];
    return {
      pastilles: l.map((n) => n.querySelector(".wm-pension__pastille")?.textContent ?? null),
      //  LA PASTILLE EST DANS LE NOM, pas à côté : c'est ce qui la fait
      //  suivre le nom quand la ligne se replie sur mobile.
      dansLeNom: l.every((n) =>
        n.querySelector(".wm-pension__pastille") === null ||
        n.querySelector(".wm-pension__nom .wm-pension__pastille") !== null
      ),
      compteurs: l.map((n) => n.querySelector(".wm-pension__compteur")?.textContent ?? null),
      gains: l.map((n) => n.querySelector(".wm-pension__gain")?.textContent ?? null),
      parts: l.map((n) => n.querySelector(".wm-pension__jauge > i")?.style.width ?? null),
      teintes: l.map((n) =>
        n.querySelector(".wm-pension__jauge")?.classList.contains("wm-pension__jauge--niveaux") ?? null
      ),
      hauteurs: l.map((n) =>
        Math.round(n.querySelector(".wm-pension__jauge")?.getBoundingClientRect().height ?? 0)
      ),
      //  AUCUN BOUTON SANS LECTEUR : la liste est publique.
      boutons: document.querySelectorAll(".wm-pension__bouton").length,
      ancienNiveau: document.querySelectorAll(".wm-pension__niveau").length,
    };
  });

  dire(
    "LE NIVEAU EST UNE PASTILLE, ET ELLE EST DANS LE NOM",
    vu.dansLeNom && vu.pastilles[0] === "Niv. 12 → 15",
    `${JSON.stringify(vu.pastilles)} · dans le nom : ${vu.dansLeNom}`,
  );
  dire(
    "L'ANCIENNE COLONNE DU NIVEAU A DISPARU",
    vu.ancienNiveau === 0,
    `${vu.ancienNiveau} reste(s)`,
  );
  dire(
    "LA COLONNE NE DIT PLUS QUE LE TEMPS",
    vu.compteurs[0] === "3 / 10 niv." && vu.gains[0] === "le prochain dans 5 jours",
    `${JSON.stringify(vu.compteurs[0])} · ${JSON.stringify(vu.gains[0])}`,
  );
  /*  LA BARRE EST UN FILET DE 3 PX, et sa part sort du domaine : 3
      niveaux sur 10, c'est 30 %. Mesurer le pourcentage écrit plutôt
      que de recalculer évite l'essai qui recopie le code.  */
  dire(
    "LA BARRE EST REMPLIE DE CE QUE DIT LE COMPTEUR",
    vu.parts[0] === "30%",
    `${JSON.stringify(vu.parts)}`,
  );
  dire(
    "ELLE FAIT TROIS PIXELS, PAS UNE JAUGE DE JEU",
    vu.hauteurs.every((h) => h === 3 || h === 0),
    `${JSON.stringify(vu.hauteurs)}`,
  );
  /*  DEUX TEINTES PARCE QU'ELLE CHANGE D'UNITÉ : bleu tant qu'elle
      compte les jours, terre dès qu'elle compte les niveaux. Un même
      bleu laisserait croire l'échelle continue.  */
  dire(
    "LA TEINTE DIT L'UNITÉ",
    vu.teintes[0] === true,
    `${JSON.stringify(vu.teintes)}`,
  );
  dire(
    "SANS LECTEUR, AUCUN BOUTON : LA LISTE EST PUBLIQUE",
    vu.boutons === 0,
    `${vu.boutons} bouton(s)`,
  );

  /*  ── ET AVEC MES SÉJOURS, LE BOUTON SUR MA LIGNE ─────────────────

      La jonction est `pensionId` : la liste publique vient de
      `pensionnaires_du_sujet`, la reprise de `ma_pension`, et rien
      d'autre ne les relie.  */
  const MIEN = {
    joursParNiveau: 10,
    plafond: 10,
    tarif: 500,
    aConfier: [],
    sejours: [
      {
        pensionId: LISTE[0].pensionId,
        pokemonId: "cccc1111-0000-0000-0000-00000000aaa1",
        especeId: 25,
        surnom: "Pika",
        niveau: 15,
        tarif: 500,
        publique: true,
        gerant: null,
        accepte: true,
        jours: 35,
        niveaux: 3,
        reprenableIci: true,
      },
    ],
  };
  await poser(q, LISTE, RYTHME, MIEN);
  const miennes = await q.evaluate(() => {
    const l = [...document.querySelectorAll(".wm-pension__ligne")];
    const a = document.querySelector(".wm-pension__ligne--mienne a.wm-pension__bouton");
    return {
      marquees: l.filter((n) => n.classList.contains("wm-pension__ligne--mienne")).length,
      lien: a?.getAttribute("href") ?? null,
      sous: document.querySelector(".wm-pension__sous-bouton")?.textContent ?? null,
      //  LA QUATRIÈME PISTE N'EXISTE QUE SUR MA LIGNE : une colonne
      //  vide sur chaque ligne d'autrui creuserait un couloir.
      pistes: l.map((n) => getComputedStyle(n).gridTemplateColumns.split(" ").length),
    };
  });
  dire(
    "UNE SEULE LIGNE EST LA MIENNE, ET ELLE PORTE LE LIEN",
    miennes.marquees === 1 && (miennes.lien ?? "").includes("#wm-reprendre="),
    `${miennes.marquees} marquée(s) · ${miennes.lien}`,
  );
  dire(
    "LE PRIX EST SOUS LE BOUTON",
    (miennes.sous ?? "").includes("₽"),
    `${JSON.stringify(miennes.sous)}`,
  );
  dire(
    "LES LIGNES DES AUTRES RESTENT À TROIS COLONNES",
    miennes.pistes.filter((n) => n === 4).length === 1,
    `${JSON.stringify(miennes.pistes)}`,
  );
  await q.close();
}

console.log("");
console.log("── la section « Rendez-moi mon Pokémon » ──");
{
  /*  ── ELLE NE PORTE PLUS LES BOUTONS (18 décembre) ────────────────

      Elle dessinait une carte par séjour — sprite, nom, état, prix —
      sous un second portrait du Pokémon déjà listé en haut. Les
      boutons sont remontés sur les lignes du tableau ; il reste ici le
      texte qui explique la reprise, et une phrase qui dit où aller.

      CE QUE CES CONTRÔLES GARDENT, c'est qu'elle ne devienne pas vide :
      un titre « Rendez-moi mon Pokémon » suivi de rien se lit comme
      une panne.  */
  const vu = await p.evaluate(() => {
    const dans = document.querySelector("[data-wm-pension-reprendre]");
    return {
      cartes: dans.querySelectorAll(".wm-pension__carte").length,
      mot: dans.querySelector(".wm-pension__mot")?.textContent.trim() ?? "",
      vide: dans.textContent.trim() === "",
    };
  });
  dire("PLUS AUCUNE CARTE EN DOUBLE", vu.cartes === 0, `${vu.cartes} carte(s)`);
  dire("ET LA SECTION N'EST PAS VIDE POUR AUTANT", vu.vide === false, vu.mot);
  //  ON DIT COMBIEN ET OÙ : « le bouton est plus haut » sans dire
  //  combien laisserait chercher lequel.
  dire(
    "ELLE DIT COMBIEN ET OÙ",
    /en haut/.test(vu.mot) && /bouton/.test(vu.mot),
    vu.mot,
  );
}

console.log("");
/*  ══ L'ENCART DE LA REPRISE ══════════════════════════════════════════

    « quand je veux reprendre mon pokémon, le message qui s'affiche
    n'affiche même pas mon pokémon » — 18 décembre. Il n'existait pas :
    le dépôt avait le sien depuis le matin, la reprise n'avait rien.

    ON MESURE LES DEUX CÔTE À CÔTE, parce que la faute de la journée a
    été de ne changer qu'un seul des deux messages d'un même séjour. */
/*  ══ LE LIEN « REPRENDRE » EMPORTE LES DÉPÔTS COCHÉS ═════════════════

    « est-ce que tu peux faire en sorte qu'en un seul message je puisse
    reprendre un pokémon et en déposer un autre si je veux ? »
    — 22 décembre 2026.

    ON MESURE L'ADRESSE, pas la présence d'un bouton : c'est elle qui
    décide ce que la page de réponse écrira. */
console.log("── un seul message pour reprendre et déposer ──");

/*  LES DEUX MONTAGES, parce que les deux contrôles vivent dans deux
    sections montées par deux portes : le tableau des séjours porte les
    liens « Reprendre », la planche porte les cartes à cocher. C'est
    tout l'intérêt de l'essai — vérifier qu'elles se parlent. */
const MIEN_ET_A_CONFIER = {
  ...MA_PENSION,
  //  LA JONCTION EST `pensionId` : la liste publique vient de
  //  `pensionnaires_du_sujet`, la reprise de `ma_pension`, et rien
  //  d'autre ne les relie. Sans ça, aucune ligne n'est « mienne » et
  //  il n'y a pas de bouton à mesurer — ce que la sonde a dit avant
  //  que je croie mesurer autre chose.
  sejours: [{ ...MA_PENSION.sejours[0], pensionId: LISTE[0].pensionId }],
};
await poser(p, LISTE, RYTHME, MIEN_ET_A_CONFIER);
await p.evaluate(
  (ma) => globalThis.wmPoserLaPlancheDePension(ma, true),
  MIEN_ET_A_CONFIER,
);
await p.waitForTimeout(150);

/*  CE QUE LA PAGE PORTE, AVANT D'AFFIRMER QUOI QUE CE SOIT SUR UNE
    ADRESSE. Sans ce contrôle, les trois suivants échouaient en disant
    « l'adresse ne porte pas la reprise » — alors qu'il n'y avait
    AUCUN lien : les deux décors ne se joignaient pas par `pensionId`.
    Un essai qui ne vérifie pas son propre décor accuse le code. */
const monte = await p.evaluate(() => ({
  miennes: document.querySelectorAll(".wm-pension__ligne--mienne").length,
  liens: document.querySelectorAll("a[data-wm-pension]").length,
  cartes: document.querySelectorAll(".wm-pension__carte").length,
}));
dire(
  "LE DÉCOR TIENT : UNE LIGNE À MOI, SON LIEN, ET DES CARTES",
  monte.miennes === 1 && monte.liens === 1 && monte.cartes > 0,
  JSON.stringify(monte),
);

const avantCoche = await p.evaluate(() => {
  const a = document.querySelector("a.wm-pension__bouton[data-wm-pension]");
  const sous = a?.closest(".wm-pension__reprendre")
    ?.querySelector(".wm-pension__sous-bouton");
  return { href: a?.getAttribute("href") ?? "", sous: sous?.textContent ?? "" };
});
dire(
  "SANS RIEN DE COCHÉ, L'ADRESSE NE PORTE QUE LA REPRISE",
  avantCoche.href.includes("wm-reprendre=") && !avantCoche.href.includes("wm-confier="),
  avantCoche.href,
);

const apresCoche = await p.evaluate(() => {
  const cartes = [...document.querySelectorAll(".wm-pension__carte:not([disabled])")];
  cartes[0]?.click();
  const a = document.querySelector("a.wm-pension__bouton[data-wm-pension]");
  const sous = a?.closest(".wm-pension__reprendre")
    ?.querySelector(".wm-pension__sous-bouton");
  return {
    coches: cartes.length,
    href: a?.getAttribute("href") ?? "",
    sous: sous?.textContent ?? "",
  };
});
dire(
  "UNE FOIS COCHÉ, ELLE PORTE LES DEUX CLÉS",
  apresCoche.href.includes("wm-reprendre=") && apresCoche.href.includes("wm-confier="),
  apresCoche.href,
);
/*  ELLE LE DIT. Une adresse qui change en silence ferait poster autre
    chose que ce qu'on croyait demander — le défaut de la semaine. */
dire(
  "ET LA LIGNE SOUS LE BOUTON L'ANNONCE",
  apresCoche.sous.includes("et dépose"),
  apresCoche.sous,
);

const apresDecoche = await p.evaluate(() => {
  document.querySelector(".wm-pension__carte--choisie")?.click();
  const a = document.querySelector("a.wm-pension__bouton[data-wm-pension]");
  const sous = a?.closest(".wm-pension__reprendre")
    ?.querySelector(".wm-pension__sous-bouton");
  return { href: a?.getAttribute("href") ?? "", sous: sous?.textContent ?? "" };
});
/*  DÉCOCHER REVIENT EN ARRIÈRE : sans ça, la ligne garderait « et
    dépose le Pokémon choisi » pour une adresse qui n'en porte plus. */
dire(
  "DÉCOCHER REMET L'ADRESSE ET LA LIGNE COMME AVANT",
  apresDecoche.href === avantCoche.href && apresDecoche.sous === avantCoche.sous,
  `${apresDecoche.href} · ${apresDecoche.sous}`,
);

console.log("── l'encart d'un message de reprise ──");

const REPRIS = "3f2a9c4e-1b7d-4a2f-8e60-5c9d1a3b7e42";
await p.evaluate((a) => {
  const d = document.createElement("div");
  d.id = "wm-essai-reprise";
  d.className = "post postbody";
  d.innerHTML = '<div class="content">Je souhaite reprendre Lilia.<br><br>' +
    "[[WM-ACTION:reprendre]]<br>[[WM-REPRISE:" + a + "@359:5::Lilia]]</div>";
  document.body.append(d);
}, REPRIS);

const posesDeReprise = await p.evaluate(() => globalThis.wmDessinerLesReprises());
dire("UN ENCART DE REPRISE EST POSÉ", posesDeReprise === 1, `posés : ${posesDeReprise}`);

const vuReprise = await p.evaluate(() => {
  const e = document.querySelector("#wm-essai-reprise .wm-depot");
  return {
    surtitre: e?.querySelector(".wm-depot__surtitre")?.textContent ?? "",
    nom: e?.querySelector(".wm-depot__nom")?.textContent ?? "",
    pastille: e?.querySelector(".wm-depot__pastille")?.textContent ?? "",
    espece: e?.querySelector(".wm-depot__apres")?.textContent ?? "",
    sexes: e === null ? -1 : e.querySelectorAll(".wm-labo__sexe").length,
    fond: e === null ? "" : getComputedStyle(e).backgroundColor,
    /*  `innerText` ET PAS `textContent` : le second lit aussi ce qui
        est masqué, et il voyait donc toujours les marqueurs. Première
        version de cet essai, et c'est exactement la faute déjà faite
        le matin sur l'encart du dépôt. On mesure ce que la joueuse
        voit, et on vérifie à part que les marqueurs RESTENT. */
    vuParLaJoueuse: document.querySelector("#wm-essai-reprise .content").innerText,
    marqueursGardes: document.querySelectorAll(
      "#wm-essai-reprise .wm-marqueur",
    ).length,
  };
});

dire(
  "IL DIT « REPRISE », PAS « DÉPÔT »",
  vuReprise.surtitre === "Reprise de pension",
  vuReprise.surtitre,
);
dire(
  "LE POKÉMON Y EST, AVEC SON NIVEAU",
  vuReprise.nom === "Lilia" && vuReprise.pastille === "Niv. 5",
  `${vuReprise.nom} · ${vuReprise.pastille}`,
);
dire("L'ESPÈCE SUIT, À DROITE", vuReprise.espece === "Absol", vuReprise.espece);
/*  `ma_pension` NE REND PAS LE SEXE d'un séjour : le marqueur part avec
    la place vide, et la ligne ne doit rien inventer pour la combler. */
dire("AUCUN SEXE INVENTÉ", vuReprise.sexes === 0, `${vuReprise.sexes} marque(s)`);
dire(
  "MÊME ÉCRIN SABLE FONCÉ QUE LE DÉPÔT",
  vuReprise.fond === "rgb(227, 201, 180)",
  vuReprise.fond,
);
dire(
  "AUCUN MARQUEUR N'EST LU PAR LA JOUEUSE",
  !vuReprise.vuParLaJoueuse.includes("[[WM-"),
  JSON.stringify(vuReprise.vuParLaJoueuse),
);
/*  ILS RESTENT DANS LA PAGE : « un module qui consomme le DOM casse
    celui qui le lit ». Les deux, action et décor.  */
dire(
  "MAIS LES DEUX SONT TOUJOURS LÀ, MASQUÉS",
  vuReprise.marqueursGardes === 2,
  `${vuReprise.marqueursGardes} marqueur(s)`,
);

console.log("── sans laissez-passer ──");
{
  await p.evaluate(() => globalThis.wmPoserLaPlancheDePension(null, false));
  await p.waitForTimeout(100);
  const vu = await p.evaluate(() => ({
    confier: document.querySelector("[data-wm-pension-confier]").innerText.trim(),
    liens: document.querySelectorAll("[data-wm-pension-confier] a").length,
  }));
  //  « Tu n'as aucun pokémon » serait FAUX : on ne sait pas, on n'a pas
  //  demandé. La phrase dit la raison.
  dire(
    "UN VISITEUR DÉCONNECTÉ LIT LA RAISON, PAS UNE LISTE VIDE",
    /[Cc]onnecte/.test(vu.confier) && vu.liens === 0,
    vu.confier,
  );
}

/*  ── LES ŒUFS SOUS LA PLANCHE (22 décembre) ──────────────────────

    « affiche les oeufs […] dans la pension pour pouvoir les faire
    éclore de là-bas ». Un lien par œuf qui peut éclore, vers la page de
    réponse avec son fragment ; la raison sinon.  */
const MES_OEUFS = {
  oeufs: [
    { id: "cccccccc-0000-4000-8000-000000000001", origine: "sauvage", zoneId: 9, mereEspeceId: null, trouveLe: "2026-12-22T19:06:24Z" },
    { id: "cccccccc-0000-4000-8000-000000000002", origine: "elevage", zoneId: null, mereEspeceId: 25, trouveLe: "2026-12-20T10:00:00Z" },
    { id: "cccccccc-0000-4000-8000-000000000003", origine: "mystere", zoneId: null, mereEspeceId: null, trouveLe: "2026-12-21T10:00:00Z" },
  ],
  peutEclore: true,
  joursAvantLaProchaine: 0,
};

console.log("");
console.log("── les œufs ──");
async function oeufsVus(mes, connecte) {
  await p.evaluate((ma) => globalThis.wmPoserLaPlancheDePension(ma, true), MA_PENSION);
  await p.evaluate(([m, c]) => globalThis.wmPoserLesOeufsALaPension(m, c), [mes, connecte]);
  await p.waitForTimeout(100);
  return await p.evaluate(() => {
    const bloc = document.querySelector("[data-wm-pension-confier] .wm-pension__oeufs");
    return {
      titre: bloc?.querySelector(".wm-pension__titre")?.textContent ?? null,
      lignes: [...(bloc?.querySelectorAll(".wm-pension__oeufs-liste > li") ?? [])].map((li) => ({
        titre: li.querySelector(".wm-oeuf__titre")?.textContent,
        lien: li.querySelector("a.wm-pension__bouton")?.getAttribute("href") ?? null,
        reprise: li.querySelector("a[data-wm-pension]") !== null,
        pas: li.querySelector(".wm-pension__sous--bloque")?.textContent ?? null,
      })),
    };
  });
}
{
  const vu = await oeufsVus(MES_OEUFS, true);
  dire(
    "LES ŒUFS SONT SOUS LA PLANCHE, ET CHACUN QUI PEUT ÉCLORE A SON LIEN",
    vu.titre === "Tes œufs" && vu.lignes.length === 3 &&
      vu.lignes[0].lien === "/post?t=1028&mode=reply#wm-eclore=cccccccc-0000-4000-8000-000000000001" &&
      vu.lignes[1].lien === "/post?t=1028&mode=reply#wm-eclore=cccccccc-0000-4000-8000-000000000002" &&
      vu.lignes.every((l) => !l.reprise),
    JSON.stringify(vu),
  );
  dire(
    "L'ŒUF MYSTÈRE N'A PAS DE LIEN, IL DIT POURQUOI",
    vu.lignes[2].lien === null && /mystère/.test(vu.lignes[2].pas ?? ""),
    JSON.stringify(vu.lignes[2]),
  );
}
{
  const vu = await oeufsVus({ ...MES_OEUFS, peutEclore: false, joursAvantLaProchaine: 3 }, true);
  dire(
    "UN PAR SEMAINE : AUCUN LIEN, ET LE DÉLAI SE DIT",
    vu.lignes.every((l) => l.lien === null) && vu.lignes[0].pas === "Prochaine éclosion dans 3 jours.",
    JSON.stringify(vu.lignes),
  );
}
{
  const vu = await oeufsVus(MES_OEUFS, false);
  dire("un visiteur déconnecté ne voit aucun œuf", vu.titre === null, JSON.stringify(vu));
}

if (Deno.args.includes("--photo")) {
  await p.evaluate((ma) => globalThis.wmPoserLaPlancheDePension(ma, true), MA_PENSION);
  await p.waitForTimeout(150);
  await p.locator(".post").first().screenshot({ path: R + "apercu-pension-planche.png" });
  console.log("photo : apercu-pension-planche.png");
}

await p.close();
await nav.close();

console.log("");
if (soucis.length > 0) {
  console.log(`${soucis.length} défaut(s) :`);
  for (const s of soucis) console.log("  · " + s);
  Deno.exit(1);
}
console.log("Le tableau des pensionnaires dit ce qui est, et rien d'autre.");
