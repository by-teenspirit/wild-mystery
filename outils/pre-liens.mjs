// ════════════════════════════════════════════════════════════════════
//  outils/pre-liens.mjs — le pré-lien publié, dans un vrai navigateur.
//
//  COUVRE : css/39-les-pre-liens.css, css/47-le-repertoire-des-pre-liens.css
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
import { ouvrirChromium } from "./chromium.mjs";
import { IDENTITE, preLienVide, publier } from "../src/navigateur/pre-lien.ts";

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

/*  UNE INFORMATION LONGUE, parce que c'est le cas qu'elle annonce :
    « il est possible ici que les membres remplissent aussi ces
    informations avec un long texte. Adapte. » Une ligne courte ne
    dirait pas si la valeur garde sa colonne. */
const LONG_METIER = "sans emploi déclaré, mais il répare des moteurs de bateau sur le port " +
  "d'Amarée depuis ses dix-sept ans, au noir et pour trois fois rien";

const LE_CLASSIQUE = {
  ...preLienVide("classique"),
  titre: "L'enfant de 2021",
  sousTitre: "huit ans à l'époque, vingt-deux aujourd'hui",
  avatar: PIXEL,
  avatarCredit: "@moonlightsdream",
  identite: {
    ...Object.fromEntries(IDENTITE.map((c) => [c.clef, c.invite])),
    "i-metier": LONG_METIER,
  },
  caractere: "Méfiant, poli, et tenace.",
  histoire: { mode: "pave", texte: "Un pavé.\n\nAvec un blanc au milieu." },
  personnes: [
    {
      image: PIXEL,
      ronde: false,
      nom: "Laetitia",
      intitule: "sa sœur",
      description: LONGUE,
      credit: "@oshiruko",
    },
    {
      image: PIXEL,
      ronde: true,
      nom: "James",
      intitule: "le flic",
      description: "Court.",
      credit: "",
    },
    //  Un bloc sans image : il ne doit pas s'effondrer.
    {
      image: "",
      ronde: false,
      nom: "Quelqu'un",
      intitule: "plus tard",
      description: "",
      credit: "",
    },
  ],
  attentes: "Quelqu'un qui n'a pas d'avis tranché sur l'affaire.",
};

const CLASSIQUE = publier(LE_CLASSIQUE);

//  LES TROIS CHOIX DE COLONNES, PUBLIÉS CÔTE À CÔTE : « proposer
//  l'affichage en ligne, en 2 colonnes, en 3 colonnes ». Trois n'est
//  pas deux plus un : c'est là que la colonne de texte se strangule,
//  et c'est là qu'il faut mesurer.
const DEUX = publier({ ...LE_CLASSIQUE, colonnes: 2 });
const TROIS = publier({ ...LE_CLASSIQUE, colonnes: 3 });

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
    {
      image: PIXEL,
      ronde: true,
      nom: "Winifred",
      intitule: "la mère",
      description: LONGUE,
      credit: "",
    },
    {
      image: PIXEL,
      ronde: true,
      nom: "Iseult",
      intitule: "la fille",
      description: LONGUE,
      credit: "",
    },
  ],
  attentes: "Deux joueurs, pas plus.",
});

const PAGE = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>Les pré-liens</title>
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
<style>html,body{margin:0}.sujet{max-width:1000px;margin:0 auto}</style>
</head><body id="modernbb">
<!-- « post--1024 » ET PAS « post » TOUT SEUL. Un message réel du
     forum porte l'identifiant de son message dans sa classe, et le
     § 17 de « 06-ecrire » habille
     « div.post:not([class*=post--]) » — c'est-à-dire la
     PRÉVISUALISATION et la revue du sujet, qui n'ont pas cet
     identifiant. Un décor en « post » nu faisait donc mesurer un
     pré-lien posé dans un aperçu, dont la règle « color: inherit »
     aplatissait toutes les couleurs. C'est ce qui a fait sortir le
     sous-titre en couleur de corps. -->
<div class="sujet"><div class="post post--1024"><div class="postbody"><div class="content">
<div id="classique">${CLASSIQUE}</div>
<hr>
<div id="groupe">${GROUPE}</div>
<hr>
<div id="deux">${DEUX}</div>
<hr>
<div id="trois">${TROIS}</div>
</div></div></div></div>

<!-- LA PAGE DE RÉPONSE : le formulaire se pose devant #postingbox et
     l'efface. Le bouton d'envoi vit dans un AUTRE panneau, donc il
     survit — c'est ce qui permet au joueur d'envoyer lui-même. -->
<div id="reponse">
  <div id="postingbox">
    <dl><dt><label for="faux-sujet">Titre du message</label></dt>
    <dd><input id="faux-sujet" type="text" name="subject" value=""></dd></dl>
    <textarea id="faux-editeur"></textarea>
  </div>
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

const nav = await ouvrirChromium(chromium);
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
//  ON NE MESURE ICI QUE LES PRÉ-LIENS EN UNE COLONNE : les variantes
//  à deux et trois colonnes ont leur propre section, avec leurs
//  propres chiffres — un bloc de 243 px n'a pas la vignette d'un bloc
//  de 758.
const liens = await p.evaluate(() =>
  [...document.querySelectorAll("#classique .wmp__lien, #groupe .wmp__lien")].map((b) => {
    const img = b.querySelector(".wmp__cadre--lien");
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
ok(
  "les blocs ont tous la même hauteur",
  new Set(liens.map((l) => l.bloc)).size === 1,
  liens.map((l) => l.bloc),
);
//  « Ce bloc ne doit pas être plus haut que l'image. »
ok(
  "aucun bloc n'est plus haut que son image, rembourrage compris",
  liens.every((l) => l.image === null || l.bloc <= l.image + 26),
  liens,
);
ok("et aucun ne déborde de lui-même", liens.every((l) => !l.blocDeborde), liens);
//  « La description est en overflow auto. »
ok(
  "la description défile",
  liens.every((l) => l.defile === "auto"),
  liens.map((l) => l.defile),
);
//  « On ne voit pas la barre dans les cases de description » (1er janvier) :
//  sur Mac elle flotte, sauf si elle est dessinée.
const barres = await p.evaluate(() =>
  ["#classique", "#groupe"].map((q) => {
    const e = document.querySelector(`${q} .wmp__lien-description`);
    return [
      getComputedStyle(e, "::-webkit-scrollbar").width,
      getComputedStyle(e).scrollbarWidth,
      getComputedStyle(e).scrollbarColor,
    ].join();
  })
);
ok(
  "ET SA BARRE EST DESSINÉE, donc visible sans défiler, dans les deux modèles",
  barres.every((b) => b === "6px,auto,auto"),
  barres,
);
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
ok(
  "un bloc sans image garde sa hauteur",
  liens.every((l) => l.bloc > 100),
  liens.map((l) => l.bloc),
);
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
    avatar: document.querySelectorAll("#classique .wmp__cadre--avatar img").length,
    bandeau: document.querySelector("#classique .wmp__liens > .wmp__bandeau").textContent
      .trim(),
  },
  groupe: {
    infos: document.querySelectorAll("#groupe .wmp__info").length,
    avatar: document.querySelectorAll("#groupe .wmp__cadre--avatar").length,
    moments: document.querySelectorAll("#groupe .wmp__moment").length,
    bandeau: document.querySelector("#groupe .wmp__liens > .wmp__bandeau").textContent.trim(),
  },
}));
//  SEPT, ET PAS SIX : le caractère a rejoint la carte d'identité le
//  3 décembre — « le caractère va avec le reste des infos, donc ce
//  n'est pas un bloc solitaire ».
ok(
  "le classique porte ses six informations et son caractère",
  modeles.classique.infos === 7,
  modeles.classique,
);
ok(
  "le groupe n'en porte aucune, ni avatar",
  modeles.groupe.infos === 0 && modeles.groupe.avatar === 0,
  modeles.groupe,
);
ok("et il porte sa chronologie", modeles.groupe.moments === 2, modeles.groupe);
ok(
  "le bandeau des blocs change de mot",
  modeles.classique.bandeau === "LES LIENS" && modeles.groupe.bandeau === "LES PERSONNAGES",
  modeles,
);

// ── 2 bis · LES RETOURS DU 3 DÉCEMBRE AU SOIR, SUR t1024 ET t1025 ───
console.log("\n── le sous-titre, l'écart du champ, l'habillage ──");
const retours = await p.evaluate(() => {
  const g = (s) => {
    const e = document.querySelector(s);
    if (e === null) return null;
    const st = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    return {
      police: st.fontFamily,
      style: st.fontStyle,
      taille: st.fontSize,
      couleur: st.color,
      fond: st.backgroundColor,
      bord: st.borderTopWidth,
      remplissage: st.paddingTop,
      x: Math.round(r.x),
      droite: Math.round(r.right),
      bas: Math.round(r.bottom),
      haut: Math.round(r.y),
      largeur: Math.round(r.width),
    };
  };
  const info = document.querySelector("#classique .wmp__info");
  const etiquette = info.querySelector("y");
  const valeur = info.querySelector(":not(y)");
  //  LA VALEUR LONGUE : c'est elle qui dit si la colonne tient.
  //
  //  LE CARACTÈRE EST À PART, et il doit l'être : son étiquette passe
  //  AU-DESSUS — « le caractère va avec le reste des infos, mais
  //  propose un champ plus haut » — donc sa valeur ne se mesure pas
  //  en face de son étiquette. Le premier jet de ce contrôle l'a
  //  compté avec les autres et a lu un écart de −664.
  const lignes = [...document.querySelectorAll("#classique .wmp__info")]
    .filter((d) => !d.classList.contains("wmp__info--large"))
    .map((d) => {
      const y = d.querySelector("y").getBoundingClientRect();
      const v = d.querySelector(":not(y)").getBoundingClientRect();
      return {
        ecart: Math.round(v.x - y.x),
        dessous: v.y >= y.bottom,
        //  UNE VALEUR SUR PLUSIEURS LIGNES RESTE DANS SA COLONNE :
        //  elle commence À DROITE de son étiquette, et sa deuxième
        //  ligne aussi — c'est sa largeur qui le dit, puisqu'une
        //  valeur repassée sous l'étiquette serait aussi large que la
        //  carte.
        hauteurValeur: Math.round(v.height),
        largeurValeur: Math.round(v.width),
      };
    });
  const carte = Math.round(
    document.querySelector("#classique .wmp__infos").getBoundingClientRect().width,
  );
  return {
    soustitre: g("#classique .wmp__soustitre"),
    titre: g("#classique .wmp__titre"),
    pave: g("#classique .wmp__pave"),
    histoire: g("#classique .wmp__histoire"),
    preLien: g("#classique .wmp"),
    infos: g("#classique .wmp__infos"),
    //  LE DEUX-POINTS EST DANS LA FEUILLE, donc il se lit sur le
    //  pseudo-élément et PAS dans le texte du message.
    etiquetteFlex: getComputedStyle(etiquette).flex,
    valeurFlex: getComputedStyle(valeur).flex,
    lignes,
    carte,
    bandeauGroupe: document.querySelector("#groupe .wmp__histoire > .wmp__bandeau")
      .textContent.trim(),
    bandeauClassique: document.querySelector("#classique .wmp__histoire > .wmp__bandeau")
      .textContent.trim(),
  };
});
//  « Affiche mieux le sous-titre. »
ok(
  "LE SOUS-TITRE NE SE CONFOND PLUS AVEC LE CORPS DU TEXTE",
  retours.soustitre.police === retours.titre.police &&
    retours.soustitre.style === "italic" &&
    retours.soustitre.couleur !== retours.pave.couleur,
  { sous: retours.soustitre, titre: retours.titre.police, pave: retours.pave.couleur },
);
//  « Mets plutôt un after après le champ et rapproche le contenu. »
ok(
  "L'ÉTIQUETTE EST AU-DESSUS de sa valeur, et les deux commencent au même endroit",
  retours.lignes.every((l) => l.ecart === 0 && l.dessous),
  retours.lignes,
);
//  « Il est possible que les membres remplissent avec un long texte. »
ok(
  "   UNE VALEUR LONGUE RESTE DANS SA COLONNE",
  retours.lignes.some((l) => l.hauteurValeur > 24) &&
    retours.lignes.every((l) => l.largeurValeur < retours.carte / 2),
  { lignes: retours.lignes, carte: retours.carte },
);
//  « Son histoire : pourquoi y'a aucun habillage ? »
ok(
  "L'HISTOIRE A SA CARTE, comme la carte d'identité",
  retours.histoire.fond === retours.infos.fond &&
    retours.histoire.fond !== retours.preLien.fond &&
    parseFloat(retours.histoire.bord) > 0 &&
    parseFloat(retours.histoire.remplissage) >= 12,
  { histoire: retours.histoire, infos: retours.infos.fond, preLien: retours.preLien.fond },
);
//  « Ne mets pas son histoire mais description du groupe plutôt. »
ok(
  "ET LE GROUPE DÉCRIT UN GROUPE, il ne raconte pas une histoire",
  retours.bandeauClassique === "SON HISTOIRE" &&
    retours.bandeauGroupe === "DESCRIPTION DU GROUPE",
  retours,
);

// ── 2 ter · LES COLONNES ────────────────────────────────────────────
//
//  « Afficher les liens de la même manière qu'on les édite : en
//  colonne. Proposer l'affichage en ligne, en 2 colonnes, en 3
//  colonnes. »
console.log("\n── une, deux, trois colonnes ──");
const grilles = await p.evaluate(() => {
  const mesurer = (ou) => {
    const g = document.querySelector(ou + " .wmp__liens");
    const blocs = [...document.querySelectorAll(ou + " .wmp__lien")];
    //  ON COMPTE LES COLONNES SUR LES ABSCISSES DES BLOCS, pas sur
    //  `grid-template-columns` : c'est le rendu qui compte, et une
    //  grille qui déborde donnerait la bonne chaîne et la mauvaise
    //  mise en page.
    const colonnes = new Set(blocs.map((b) => Math.round(b.getBoundingClientRect().x))).size;
    return {
      colonnes,
      classe: g.className,
      largeurBloc: Math.round(blocs[0].getBoundingClientRect().width),
      hauteurBloc: Math.round(blocs[0].getBoundingClientRect().height),
      image: Math.round(
        blocs[0].querySelector(".wmp__cadre--lien").getBoundingClientRect().height,
      ),
      //  LA CONTRAINTE TIENT PARTOUT : le bloc n'est pas plus haut
      //  que son image.
      pasPlusHaut: blocs.every((b) => {
        const i = b.querySelector(".wmp__cadre--lien");
        return i === null ||
          b.getBoundingClientRect().height <= i.getBoundingClientRect().height + 26;
      }),
      deborde: blocs.some((b) => b.scrollHeight > b.clientHeight + 1),
      //  ET LE TEXTE A ENCORE DE LA PLACE : une colonne de quarante
      //  pixels ne porte pas un nom.
      texte: Math.min(
        ...blocs.map((b) =>
          Math.round(b.querySelector(".wmp__lien-texte").getBoundingClientRect().width)
        ),
      ),
    };
  };
  return { un: mesurer("#classique"), deux: mesurer("#deux"), trois: mesurer("#trois") };
});
ok(
  "une, deux, trois : le choix se voit à l'écran",
  grilles.un.colonnes === 1 && grilles.deux.colonnes === 2 && grilles.trois.colonnes === 3,
  grilles,
);
ok(
  "   et le bloc n'est jamais plus haut que son image, à aucune largeur",
  grilles.un.pasPlusHaut && grilles.deux.pasPlusHaut && grilles.trois.pasPlusHaut,
  grilles,
);
ok(
  "   la vignette rétrécit avec sa colonne",
  grilles.trois.image < grilles.deux.image && grilles.deux.image <= grilles.un.image,
  [grilles.un.image, grilles.deux.image, grilles.trois.image],
);
ok(
  "   il reste de la place pour le texte, même à trois",
  grilles.trois.texte >= 120,
  [grilles.un.texte, grilles.deux.texte, grilles.trois.texte],
);
ok(
  "   et rien ne dépasse d'un bloc",
  !grilles.un.deborde && !grilles.deux.deborde && !grilles.trois.deborde,
  grilles,
);

// ── 3 · CE QUI NE DOIT PAS SE VOIR ──────────────────────────────────
console.log("\n── ce qui ne se voit pas ──");
const caches = await p.evaluate(() => {
  const vus = [];
  for (const s of ["wmp-modele", "wmp-colonnes", "wmp-h-mode", ".wmp__adresse"]) {
    for (const e of document.querySelectorAll(s)) {
      if (e.getBoundingClientRect().height > 0) vus.push(s);
    }
  }
  //  Mais ils doivent être DANS le message : c'est par eux que le
  //  formulaire se rouvre.
  return {
    vus: [...new Set(vus)],
    presents: document.querySelectorAll("wmp-modele, .wmp__adresse").length,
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
      .map((e) => e.tagName + "." + (typeof e.className === "string" ? e.className : ""))
      .slice(0, 3),
    //  LA RÈGLE TIENT À TOUTES LES LARGEURS, et c'est là qu'elle casse
    //  d'habitude : la description s'allonge quand la colonne rétrécit.
    trop: [...document.querySelectorAll(".wmp__lien")]
      .filter((b) => b.scrollHeight > b.clientHeight + 1).length,
  }));
  ok(`rien ne déborde à ${largeur}`, vu.deborde.length === 0, vu.deborde);
  ok(`et le bloc tient sa hauteur à ${largeur}`, vu.trop === 0, vu.trop);
}

//  SUR 390 PIXELS, TROIS COLONNES N'EN FONT QU'UNE. Le choix vaut
//  pour un message lu sur un écran ; trois colonnes sur un portable
//  seraient trois fentes.
await p.setViewportSize({ width: 390, height: 1200 });
await p.waitForTimeout(80);
const auTelephone = await p.evaluate(() =>
  ["#classique", "#deux", "#trois"].map((ou) =>
    new Set(
      [...document.querySelectorAll(ou + " .wmp__lien")].map((b) =>
        Math.round(b.getBoundingClientRect().x)
      ),
    ).size
  )
);
ok(
  "au téléphone, les trois choix tiennent sur une colonne",
  auTelephone.every((n) => n === 1),
  auTelephone,
);

//  UNE PHOTO, QUAND ON LA DEMANDE. « Visuellement, c'est un bloc
//  avec l'image à gauche » : une mise en page se regarde.
if (Deno.args.includes("--photo")) {
  await p.setViewportSize({ width: 1200, height: 1200 });
  await p.waitForTimeout(120);
  await p.screenshot({ path: R + "pre-liens.png", fullPage: true });
  console.log("\nphoto : pre-liens.png");
}
//  LA PHOTO DU FORMULAIRE SE PREND À LA FIN, une fois qu'il est monté
//  et rempli par les essais : c'est l'écran que la joueuse a sous les
//  yeux, et c'est celui qu'on juge à l'œil.
async function photographierLeFormulaire() {
  if (!Deno.args.includes("--photo")) return;
  const f = await p.$("#wm-prelien");
  if (f === null) return;
  await f.screenshot({ path: R + "pre-liens-formulaire.png" });
  console.log("photo : pre-liens-formulaire.png");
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
ok(
  "il efface le bloc d'édition et garde le bouton d'envoi",
  ouverture.boiteCachee && ouverture.envoiLa,
  ouverture,
);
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

console.log("\n── les smileys ──");
const smileys = await p.evaluate(async () => {
  const z = document.querySelector('#wm-prelien [data-wmp-zone="attentes"]');
  const barre = z.previousElementSibling;
  const b = [...barre.querySelectorAll(".wmf-form__balise")]
    .find((x) => x.getAttribute("aria-label") === "Insérer un smiley");
  if (b === undefined) return null;
  z.textContent = "Deux joueurs";
  z.focus();
  getSelection().selectAllChildren(z);
  getSelection().collapseToEnd();
  b.click();
  const planche = barre.querySelector(".wmf-form__smileys");
  const large = planche.getBoundingClientRect().width / barre.getBoundingClientRect().width;
  for (const s of ["🥳", "✨"]) {
    [...planche.children].find((x) => x.textContent === s).click();
  }
  await new Promise((r) => setTimeout(r, 30));
  const ecrit = globalThis.etatDuBrouillon.texte.match(/<wmp-attentes>([^<]*)/)?.[1];
  b.click();
  const ferme = barre.querySelector(".wmf-form__smileys") === null;
  z.textContent = "";
  z.dispatchEvent(new Event("input", { bubbles: true }));
  const d = document.querySelector("#wm-prelien .wmp__lien-description [data-wmp-zone]");
  const barreDuChamp = getComputedStyle(d, "::-webkit-scrollbar").width;
  return { large, ecrit, ferme, barreDuChamp };
});
ok(
  "et la barre d'une description se voit aussi pendant qu'on l'écrit",
  smileys?.barreDuChamp === "6px",
  smileys,
);
ok(
  "« CE QUE J'ATTENDS » PREND DES SMILEYS, à l'endroit du curseur",
  smileys?.ecrit === "Deux joueurs🥳✨",
  smileys,
);
ok("la planche a sa ligne, et se referme", smileys?.large > 0.9 && smileys?.ferme, smileys);

console.log("\n── on change de modèle sans rien perdre ──");
const bascule = await p.evaluate(async () => {
  const bouton = (mot) =>
    [...document.querySelectorAll("#wm-prelien .wmp-form__onglet")]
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
    bandeau: document.querySelector("#wm-prelien .wmp__liens .wmp__bandeau").textContent
      .trim(),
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
ok(
  "le groupe n'affiche pas l'identité",
  bascule.enGroupe.identiteALEcran === 0,
  bascule.enGroupe,
);
ok(
  "et son bandeau change de mot",
  bascule.enGroupe.bandeau === "LES PERSONNAGES",
  bascule.enGroupe,
);
ok(
  "ce que le groupe n'affiche pas ne part pas dans le message",
  !bascule.enGroupe.dansLeMessage,
  bascule.enGroupe,
);
//  C'EST LA RAISON DU TYPE UNIQUE : on change d'avis, et on ne perd
//  pas ce qu'on a tapé.
ok("mais on le retrouve en revenant au classique", bascule.deRetour === "26 ans", bascule);

console.log("\n── les blocs s'ajoutent et se retirent ──");
const blocs = await p.evaluate(async () => {
  const pause = () => new Promise((r) => setTimeout(r, 20));
  const avant = document.querySelectorAll("#wm-prelien .wmp__lien").length;
  document.querySelector("#wm-prelien .wmp-form__ajouter").click();
  await pause();
  const apres = document.querySelectorAll("#wm-prelien .wmp__lien").length;

  //  ── LA CROIX NE SUPPRIME PAS TOUTE SEULE ──────────────────────
  //
  //  « Une pop-up de confirmation : êtes-vous sûr de vouloir
  //  supprimer ce lien ? » On clique la croix, on vérifie que RIEN
  //  n'a bougé, puis on annule, puis on recommence et on confirme.
  const croix = () => document.querySelector("#wm-prelien .wmp__lien .wmp-form__croix");
  const boite = () => document.querySelector("#wm-prelien .wmp-form__confirme");
  croix().click();
  await pause();
  //  OÙ ELLE SE POSE, mesuré et pas supposé. « tu peux centrer ce bloc
  //  de dialogue dans le cadre ? » — 3 décembre : le `margin: auto`
  //  que le navigateur donne à un `<dialog>` modal saute dès qu'une
  //  règle du forum repose une marge sur ce noeud, et la boîte
  //  retombe en haut à gauche. On compare donc les deux écarts.
  const cadre = boite().getBoundingClientRect();
  const pendant = {
    ouverte: boite().hasAttribute("open"),
    question: boite().querySelector(".wmp-form__confirme-dit").textContent,
    toujoursLa: document.querySelectorAll("#wm-prelien .wmp__lien").length,
    ecarts: {
      gauche: Math.round(cadre.left),
      droite: Math.round(globalThis.innerWidth - cadre.right),
      haut: Math.round(cadre.top),
      bas: Math.round(globalThis.innerHeight - cadre.bottom),
    },
  };
  //  ON ANNULE : rien ne doit partir.
  [...boite().querySelectorAll("button")].find((b) => b.textContent === "Annuler").click();
  await pause();
  const apresAnnulation = document.querySelectorAll("#wm-prelien .wmp__lien").length;

  //  ON RECOMMENCE, ET ON CONFIRME, jusqu'à ce qu'il n'en reste qu'un.
  for (let i = 0; i < 5; i++) {
    const c = croix();
    if (c === null) break;
    c.click();
    await pause();
    const oui = [...boite().querySelectorAll("button")].find((b) =>
      b.textContent === "Supprimer"
    );
    if (oui === undefined) break;
    oui.click();
    await pause();
  }
  return {
    avant,
    apres,
    pendant,
    apresAnnulation,
    reste: document.querySelectorAll("#wm-prelien .wmp__lien").length,
  };
});
ok("un bloc s'ajoute", blocs.apres === blocs.avant + 1, blocs);
{
  const e = blocs.pendant.ecarts;
  ok(
    "LA CONFIRMATION EST CENTRÉE DANS LE CADRE, dans les deux sens",
    Math.abs(e.gauche - e.droite) <= 2 && Math.abs(e.haut - e.bas) <= 2,
    JSON.stringify(e),
  );
}
ok(
  "LA CROIX DEMANDE AVANT DE SUPPRIMER, et le bloc est toujours là pendant la question",
  blocs.pendant.ouverte && blocs.pendant.toujoursLa === blocs.apres &&
    blocs.pendant.question.toLowerCase().includes("supprimer ce lien"),
  blocs.pendant,
);
ok("annuler ne supprime rien", blocs.apresAnnulation === blocs.apres, blocs);
//  Un pré-lien sans lien n'a pas de raison d'être, et une liste vide
//  ne se remplit plus.
ok("et il en reste toujours au moins un", blocs.reste === 1, blocs);

// ── 6 · LES SEPT DEMANDES DU 3 DÉCEMBRE AU SOIR ────────────────────

console.log("\n── les onglets, le titre, le cadre, le crédit ──");
const soir = await p.evaluate(async () => {
  const pause = () => new Promise((r) => setTimeout(r, 30));
  const q = (s) => document.querySelector("#wm-prelien " + s);
  const onglets = [...document.querySelectorAll("#wm-prelien .wmp-form__onglet")].map((b) => ({
    mot: b.textContent,
    choisi: b.getAttribute("aria-pressed"),
    fond: getComputedStyle(b).backgroundColor,
  }));

  //  LE TITRE DU SUJET : on tape dans le titre du pré-lien, le champ
  //  natif de Forumactif doit suivre. C'est lui qui manquait, et sans
  //  lui l'envoi comme le brouillon étaient refusés.
  const t = q('[data-wmp-zone="titre"]');
  t.textContent = "L'enfant de 2021";
  t.dispatchEvent(new Event("input", { bubbles: true }));
  await pause();
  const natif = document.querySelector('input[name="subject"]');

  //  L'IMAGE APPARAÎT À LA FRAPPE : on tape une adresse dans le champ
  //  de l'avatar, et le cadre doit porter une image tout de suite.
  const cadreAvatar = q(".wmp__cadre--avatar");
  const avantImage = cadreAvatar.querySelector("img") !== null;
  const a = q('[data-wmp-zone="avatar"]');
  a.textContent =
    "data:image/gif;base64,R0lGODlhAQABAIAAAMzMzAAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==";
  a.dispatchEvent(new Event("input", { bubbles: true }));
  await pause();
  const apresImage = cadreAvatar.querySelector("img");
  //  ON MESURE AVANT DE VIDER : un nœud retiré du document mesure
  //  zéro, et c'est ce que le premier jet de ce contrôle a mesuré.
  const hauteurDeLImage = apresImage === null
    ? null
    : Math.round(apresImage.getBoundingClientRect().height);
  const hauteurDuCadre = Math.round(cadreAvatar.getBoundingClientRect().height);

  //  …ET ELLE DISPARAÎT QUAND ON VIDE L'ADRESSE.
  a.textContent = "";
  a.dispatchEvent(new Event("input", { bubbles: true }));
  await pause();
  const videe = cadreAvatar.querySelector("img") === null;

  const creditAvatar = q('[data-wmp-zone="avatar-credit"]');
  const creditLien = q('[data-wmp-zone="p-credit"]');
  const adresse = q(".wmp__adresse");
  //  UNE ZONE RESTÉE VIDE : `i-age` a été remplie par l'essai de
  //  bascule plus haut, et un `::before` qui n'existe pas rend une
  //  opacité de 1. C'est ce qu'a mesuré le premier jet.
  const invite = q('[data-wmp-zone="i-metier"]');

  return {
    onglets,
    titreRelaye: natif === null ? null : natif.value,
    champDuSujet: q("#wmp-titre-du-sujet") !== null,
    avantImage,
    apresImage: apresImage !== null,
    hauteurDeLImage,
    hauteurDuCadre,
    videe,
    creditAvatar: creditAvatar !== null,
    creditLien: creditLien !== null,
    //  ── L'ADRESSE DÉFILE AU LIEU DE S'ÉTENDRE ──────────────────
    //
    //  ON MESURE LE DÉFILEMENT, PAS LE NOM DE LA PROPRIÉTÉ. Chrome
    //  impose `white-space: pre` à toute zone en
    //  `contenteditable="plaintext-only"`, et `pre` ne replie pas :
    //  l'effet voulu est déjà là. Un contrôle qui exigeait `nowrap`
    //  mesurait l'orthographe de la règle, pas son résultat.
    adresseDefile: adresse === null
      ? null
      : getComputedStyle(adresse.querySelector("[data-wmp-zone]")).overflowX,
    adresseHauteur: adresse === null
      ? null
      : Math.round(adresse.getBoundingClientRect().height),
    adresseDeborde: adresse === null ? null : (() => {
      const z = adresse.querySelector("[data-wmp-zone]");
      z.textContent = "https://exemple.test/" + "x".repeat(300) + ".png";
      return z.scrollWidth > z.clientWidth + 1;
    })(),
    //  L'INVITE EST ATTÉNUÉE, et elle ne dit plus une réponse.
    inviteOpacite: invite === null ? null : getComputedStyle(invite, "::before").opacity,
    inviteTexte: invite === null ? null : invite.dataset.wmpVide,
  };
});

ok(
  "LES DEUX ONGLETS DISENT LEQUEL EST CHOISI, et leurs fonds diffèrent",
  soir.onglets.length === 2 &&
    soir.onglets.filter((o) => o.choisi === "true").length === 1 &&
    new Set(soir.onglets.map((o) => o.fond)).size === 2,
  soir.onglets,
);
ok(
  "LE TITRE DU SUJET EXISTE, et il suit le titre du pré-lien",
  soir.champDuSujet && soir.titreRelaye === "L'enfant de 2021",
  { champ: soir.champDuSujet, relaye: soir.titreRelaye },
);
ok(
  "UN CADRE EXISTE SANS IMAGE, et l'image apparaît dès qu'on tape l'adresse",
  soir.avantImage === false && soir.apresImage === true,
  soir,
);
ok(
  "   elle remplit le cadre, malgré le « height: auto » de ModernBB",
  soir.hauteurDeLImage !== null && Math.abs(soir.hauteurDeLImage - soir.hauteurDuCadre) <= 1,
  { image: soir.hauteurDeLImage, cadre: soir.hauteurDuCadre },
);
ok("   et elle repart quand on vide l'adresse", soir.videe, soir.videe);
ok(
  "LE CRÉDIT SE SAISIT, sur l'avatar comme sur un lien",
  soir.creditAvatar && soir.creditLien,
  soir,
);
ok(
  "L'ADRESSE DÉFILE au lieu de s'étendre sur trois lignes",
  soir.adresseDefile === "auto" && soir.adresseDeborde === true &&
    soir.adresseHauteur !== null && soir.adresseHauteur < 36,
  { defile: soir.adresseDefile, deborde: soir.adresseDeborde, haut: soir.adresseHauteur },
);
ok(
  "L'INVITE EST ATTÉNUÉE et ne ressemble plus à une réponse",
  Number(soir.inviteOpacite) < 0.7 && soir.inviteTexte === "son métier",
  { opacite: soir.inviteOpacite, texte: soir.inviteTexte },
);

//  ── ON ÉDITE LE LIEN TEL QU'IL S'AFFICHERA ────────────────────────
//
//  « Les liens, j'aimerais les éditer de la même manière qu'ils vont
//  s'afficher. » Le formulaire dépliait le bloc en hauteur
//  automatique : on écrivait dans une boîte qui s'allonge et on
//  découvrait trois lignes et un ascenseur une fois posté.
const commeAffiche = await p.evaluate(() => {
  const dansLeForm = document.querySelector("#wm-prelien .wmp__lien");
  const publie = document.querySelector("#classique .wmp__lien");
  const d = (e) => getComputedStyle(e).display;
  return {
    formDisplay: d(dansLeForm),
    publieDisplay: d(publie),
    formDefile:
      getComputedStyle(dansLeForm.querySelector(".wmp__lien-description [data-wmp-zone]"))
        .overflowY,
    hauteurFixe: getComputedStyle(dansLeForm).height,
    deborde: dansLeForm.scrollHeight > dansLeForm.clientHeight + 1,
  };
});
ok(
  "le bloc s'édite dans la même mise en page qu'il s'affiche",
  commeAffiche.formDisplay === "flex" && commeAffiche.publieDisplay === "flex" &&
    commeAffiche.formDefile === "auto" && commeAffiche.hauteurFixe !== "auto",
  commeAffiche,
);
//  ET RIEN N'EN SORT. Une barre d'outils dans un bloc de cent seize
//  pixels poussait la description hors de la boîte : la photo du
//  harnais l'a montrée coupée avant qu'on la mesure.
ok(
  "   et rien ne dépasse du bloc pendant qu'on écrit dedans",
  commeAffiche.deborde === false,
  commeAffiche,
);

const bouton = await p.evaluate(() => {
  const b = document.querySelector("#wm-prelien .wmp-form__ajouter");
  const s = getComputedStyle(b);
  const r = b.getBoundingClientRect();
  const svg = b.querySelector("svg").getBoundingClientRect();
  return {
    display: s.display,
    justify: s.justifyContent,
    gap: s.gap,
    bouton: [Math.round(r.left), Math.round(r.right)],
    svg: [Math.round(svg.left), Math.round(svg.right)],
  };
});
//  ── LE BOUTON EST UN BOUTON, PAS UN BLOC ──────────────────────────
//
//  Mesure ajoutée après l'avoir vu sur la photo : le plus à gauche, le
//  mot au centre, cinq cents pixels entre les deux. La cause était une
//  règle de `39-…` qui croyait viser les balises de champ et visait en
//  fait les boutons du formulaire, en (1,2,0) contre (1,1,1).
//
//  ON MESURE L'ÉCART ENTRE L'ICÔNE ET LE MOT, parce que c'est ce qui
//  se voyait. `display: flex` seul ne l'aurait pas dit.
ok(
  "le bouton d'ajout est un bouton : son signe est collé à son mot",
  bouton.display === "flex" &&
    bouton.svg[0] - bouton.bouton[0] > 100 &&
    bouton.bouton[1] - bouton.svg[1] > 100,
  bouton,
);
//  ── LE BOUTON EST UN BOUTON, PAS UN BLOC ──────────────────────────
//
//  Mesure ajoutée après l'avoir vu sur la photo : le plus à gauche, le
//  mot au centre, cinq cents pixels entre les deux. La cause était une
//  règle de `39-…` qui croyait viser les balises de champ et visait en
//  fait les boutons du formulaire, en (1,2,0) contre (1,1,1).
//
//  ON MESURE L'ÉCART ENTRE L'ICÔNE ET LE MOT, parce que c'est ce qui
//  se voyait. `display: flex` seul ne l'aurait pas dit.
ok(
  "le bouton d'ajout est un bouton : son signe est collé à son mot",
  bouton.display === "flex" &&
    bouton.svg[0] - bouton.bouton[0] > 100 &&
    bouton.bouton[1] - bouton.svg[1] > 100,
  bouton,
);

//  ── LE CHOIX DES COLONNES, DANS LE FORMULAIRE ─────────────────────
console.log("\n── on choisit ses colonnes en écrivant ──");
const colonnes = await p.evaluate(async () => {
  const pause = () => new Promise((r) => setTimeout(r, 40));
  const rangee = document.querySelector("#wm-prelien .wmp__liens .wmp-form__choix:last-child");
  if (rangee === null) return { rangee: false };
  const b = [...rangee.querySelectorAll("button")];
  const etat = () => ({
    mots: b.map((x) => x.textContent),
    enfonces: [...document.querySelectorAll(
      "#wm-prelien .wmp__liens .wmp-form__choix:last-child button",
    )]
      .filter((x) => x.getAttribute("aria-pressed") === "true").length,
    classe: document.querySelector("#wm-prelien .wmp__liens").className,
  });
  const depart = etat();
  //  LA RANGÉE TRAVERSE LA GRILLE : sinon elle occupe la première
  //  cellule et le premier bloc descend d'une rangée pour rien.
  const traverse = getComputedStyle(rangee.closest(".wmp-form__entete")).gridColumnStart;
  //  ON CHOISIT TROIS, et ça doit se voir à l'écran ET dans le
  //  message.
  [...document.querySelectorAll("#wm-prelien .wmp__liens .wmp-form__choix:last-child button")]
    .find((x) => x.textContent.includes("3")).click();
  await pause();
  const apres = etat();
  return {
    rangee: true,
    depart,
    traverse,
    apres,
    dansLeMessage: globalThis.etatDuBrouillon.texte.includes("<wmp-colonnes>3</wmp-colonnes>"),
    classeDansLeMessage: globalThis.etatDuBrouillon.texte.includes("wmp__liens--c3"),
    //  ET LE BOUTON ENFONCÉ SE DISTINGUE DES DEUX AUTRES.
    fonds: new Set(
      [...document.querySelectorAll(
        "#wm-prelien .wmp__liens .wmp-form__choix:last-child button",
      )]
        .map((x) => getComputedStyle(x).backgroundColor),
    ).size,
  };
});
ok("TROIS BOUTONS PROPOSENT UNE, DEUX, TROIS COLONNES", colonnes.rangee === true, colonnes);
ok(
  "   un seul est enfoncé, et c'est « 1 colonne » au départ",
  colonnes.depart.enfonces === 1 && colonnes.depart.classe.includes("wmp__liens--c1"),
  colonnes.depart,
);
ok("   la rangée traverse la grille", colonnes.traverse === "1", colonnes.traverse);
ok(
  "   choisir trois change l'écran ET le message",
  colonnes.apres.classe.includes("wmp__liens--c3") && colonnes.dansLeMessage &&
    colonnes.classeDansLeMessage && colonnes.apres.enfonces === 1,
  colonnes,
);
ok("   et le bouton choisi se distingue", colonnes.fonds === 2, colonnes.fonds);

//  ── EN SORTANT DU CHAMP D'ADRESSE, ON REVOIT CE QU'ON A ÉCRIT ─────
//
//  « Quand je remplis le lien de l'image et que je sors du champ,
//  rien n'est écrit. » La valeur part bien — mesuré au clavier — mais
//  la pastille reste calée sur la FIN d'une adresse de cent cinquante
//  caractères, et on n'y lit plus rien.
console.log("\n── le champ d'adresse se relit ──");
const zoneAdresse = '#wm-prelien .wmp__lien [data-wmp-zone="p-image"]';
await p.click(zoneAdresse);
await p.keyboard.type("https://exemple.test/" + "a".repeat(120) + "/image-finale.png", {
  delay: 1,
});
const avantSortie = await p.evaluate((s) => document.querySelector(s).scrollLeft, zoneAdresse);
await p.evaluate(() => document.querySelector('#wm-prelien [data-wmp-zone="p-nom"]').focus());
await p.waitForTimeout(60);
const apresSortie = await p.evaluate((s) => {
  const z = document.querySelector(s);
  return {
    defilement: z.scrollLeft,
    infobulle: z.getAttribute("title"),
    //  ET LA VALEUR EST BIEN PARTIE DANS LE MESSAGE : c'est ce qu'il
    //  fallait vérifier avant tout le reste.
    dansLeMessage: globalThis.etatDuBrouillon.texte.includes("image-finale.png"),
    image: z.closest(".wmp__cadre").querySelector("img") !== null,
  };
}, zoneAdresse);
ok(
  "ce qu'on tape dans l'adresse part dans le message, et l'image apparaît",
  apresSortie.dansLeMessage && apresSortie.image,
  apresSortie,
);
ok(
  "EN SORTANT, LA PASTILLE REVIENT AU DÉBUT de l'adresse",
  avantSortie > 0 && apresSortie.defilement === 0,
  { pendant: avantSortie, apres: apresSortie.defilement },
);
ok(
  "   et l'adresse entière est en infobulle",
  (apresSortie.infobulle ?? "").endsWith("image-finale.png"),
  apresSortie.infobulle,
);

console.log("\n── les retours du 23 décembre ──");
const noel = await p.evaluate(async () => {
  const pause = () => new Promise((r) => setTimeout(r, 40));
  const q = (s) => document.querySelector("#wm-prelien " + s);
  const tous = (s) => [...document.querySelectorAll("#wm-prelien " + s)];
  const boite = (e) => e.getBoundingClientRect();
  const clic = async (mot) => {
    tous("button").find((b) => b.textContent.trim().toLowerCase() === mot).click();
    await pause();
  };
  const vu = {};
  const mesurerLeHaut = () => ({
    avatar: [boite(q(".wmp__cadre--avatar")).width, boite(q(".wmp__cadre--avatar")).height],
    carte: boite(q(".wmp__infos")).height,
    deborde: q(".wmp__infos").scrollHeight > q(".wmp__infos").clientHeight + 1,
  });
  vu.haut = mesurerLeHaut();
  vu.pave = [boite(q(".wmp__pave wmp-h-texte")).width, boite(q(".wmp__histoire")).width];
  vu.mots = tous(".wmp__histoire .wmp-form__choix button").map((b) => b.textContent);

  await clic("ajouter un lien");
  await clic("images rondes");
  await clic("ajouter un lien");
  vu.rondes = tous(".wmp__lien").map((l) => l.classList.contains("wmp__lien--rond"));
  await clic("1 colonne");
  vu.liens = tous(".wmp__lien").map((l) => ({
    image: Math.round(boite(l.querySelector(".wmp__cadre--lien")).bottom),
    description: Math.round(boite(l.querySelector("wmp-p-description")).bottom),
    haut: Math.round(boite(l.querySelector("wmp-p-description")).height),
    largeurs: new Set(
      [...l.querySelectorAll(".wmp__lien-texte [data-wmp-zone]")]
        .map((z) => Math.round(boite(z).width)),
    ).size,
  }));

  const chrono = async () => {
    await clic("en chronologie");
    await clic("ajouter une date");
    return tous(".wmp__moment").map((m) => {
      const [d, i, t] = ["wmp-m-date", ".wmp__cadre--moment", "wmp-m-texte"]
        .map((s) => boite(m.querySelector(s)));
      return {
        meme: Math.abs(d.top - t.top) <= 1 && Math.abs(i.top - t.top) <= 1,
        ordre: d.right <= i.left && i.right <= t.left,
        bas: Math.abs(i.bottom - t.bottom) <= 1,
        texte: [Math.round(t.width), Math.round(t.height)],
      };
    });
  };
  vu.chrono = await chrono();
  vu.curseur = document.activeElement?.dataset.wmpZone;
  await clic("en bloc");
  await clic("pré-lien de groupe");
  vu.groupe = await chrono();
  vu.ajout = tous(".wmp-form__ajouter").at(-1).textContent;
  await clic("en bloc");
  await clic("pré-lien classique");
  //  CE QUI S'ÉCRIT SE DISTINGUE DE CE QUI L'ENTOURE.
  vu.fonds = [[".wmp__attentes", "wmp-attentes"], [".wmp__infos", "wmp-i-age"]].map(([b, z]) =>
    getComputedStyle(q(b)).backgroundColor !== getComputedStyle(q(z)).backgroundColor &&
    parseFloat(getComputedStyle(q(z)).borderTopWidth) >= 1
  );
  return vu;
});
ok(
  "L'AVATAR FAIT 200 × 320 ET LA CARTE FAIT SA HAUTEUR",
  noel.haut.avatar.join() === "200,320" && noel.haut.carte === 320 && !noel.haut.deborde,
  noel.haut,
);
ok("L'HISTOIRE PREND LA LARGEUR", noel.pave[1] - noel.pave[0] <= 40, noel.pave);
ok(
  "   « en bloc », plus « en un pavé »",
  noel.mots.join() === "en bloc,en chronologie",
  noel.mots,
);
ok(
  "IMAGE RONDE : POUR TOUS LES LIENS, celui qu'on ajoute après compris",
  noel.rondes.length >= 3 && noel.rondes.every(Boolean),
  noel.rondes,
);
ok(
  "LA DESCRIPTION DESCEND JUSQU'EN BAS DE L'IMAGE, et les trois champs ont la même largeur",
  noel.liens.every((l) => l.image === l.description && l.haut >= 60 && l.largeurs === 1),
  noel.liens,
);
for (const [ou, lus] of [["classique", noel.chrono], ["groupe", noel.groupe]]) {
  ok(
    `LA CHRONOLOGIE (${ou}) : date, image, texte sur une ligne, et de la place pour écrire`,
    lus.length >= 2 &&
      lus.every((m) => m.meme && m.ordre && m.bas && m.texte[0] > 400 && m.texte[1] >= 150),
    lus,
  );
}
ok("   le curseur va dans la date ajoutée", noel.curseur === "m-date", noel.curseur);
ok("   un groupe ajoute un personnage", noel.ajout === "Ajouter un personnage", noel.ajout);
ok("ON VOIT OÙ ÉCRIRE : le champ n'a pas la couleur du bloc", noel.fonds.every(Boolean), noel);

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

await photographierLeFormulaire();

// ── 6 · LE RÉPERTOIRE DE t28 ────────────────────────────────────────
console.log("\n── le répertoire ──");
const sujetDe = (message) =>
  `<div class="post post--1"><div class="postbody"><div class="content">${message}</div></div></div>` +
  //  UNE RÉPONSE QUI CITE UN PRÉ-LIEN n'en est pas un.
  `<div class="post post--2"><div class="postbody"><div class="content">${GROUPE}</div></div></div>`;
const LONG = publier({
  ...LE_CLASSIQUE,
  titre: "Un ancien collègue du port, celui qui a tout vu et n'a jamais rien dit",
  avatar: "https://exemple.test/cassee.png",
  histoire: { mode: "pave", texte: LONGUE },
});
const FORUM = {
  "/f6-": '<a class="topictitle" href="/t28-modele">Modèle</a>' +
    '<a class="topictitle" href="/t1024-1f-soeur">1F - Soeur</a>' +
    '<a class="topictitle" href="/t1025-groupe">Groupe</a>' +
    '<a href="/f6p50-pre-liens">2</a>',
  "/f6p50-pre-liens": '<a class="topictitle" href="/t1040p25-long">Long</a>' +
    '<a class="topictitle" href="/t1041-panne">En panne</a><a href="/f6-pre-liens">1</a>',
  "/t28-modele": sujetDe("<p>Une annonce</p>"),
  "/t1024-1f-soeur": sujetDe(
    publier({ ...LE_CLASSIQUE, avatar: "https://exemple.test/avatar.jpg" }),
  ),
  "/t1025-groupe": sujetDe(GROUPE),
  "/t1040-long": sujetDe(LONG),
};
const DONNEES = Object.fromEntries(
  [["champions", "champions"], ["arenes", "arenes"], ["personnages", "personnages"], [
    "preLiens",
    "pre-liens",
  ]].map(([c, f]) => [c, JSON.parse(lire(`data/${f}.json`))]),
);
const lireImage = (c) => readFileSync(R + c);
const T28 = lire("templates/repertoire-des-pre-liens.a-coller.min.html");
const r = await nav.newPage({ viewport: { width: 1130, height: 1200 } });
await r.route("**/*", (q) => {
  const u = new URL(q.request().url());
  if (u.pathname === "/t28") {
    return q.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
<style>html,body{margin:0}.sujet{max-width:800px;margin:0 auto}
/*  ModernBB agrandit les paragraphes d'un message : sans cette règle,
    le harnais voyait 13,5 px là où le forum en montrait 16,2. */
.content p{font-size:1.2em;line-height:1.4em}</style></head>
<body id="modernbb"><div class="sujet"><div class="post post--28"><div class="postbody">
<div class="content">${T28}</div></div></div></div></body></html>`,
    });
  }
  if (u.pathname === "/jetons.css") {
    return q.fulfill({ contentType: "text/css", body: lire("panneau-admin/jetons.css") });
  }
  if (u.pathname === "/wild-mystery.css") {
    return q.fulfill({ contentType: "text/css", body: lire("css/wild-mystery.css") });
  }
  if (u.pathname.startsWith("/img/arenes/")) {
    return q.fulfill({
      contentType: "image/jpeg",
      body: readFileSync(R + u.pathname.slice(1)),
    });
  }
  if (u.pathname === "/avatar.jpg") {
    return q.fulfill({ contentType: "image/jpeg", body: lireImage("img/arenes/feu.jpg") });
  }
  const page = FORUM[u.pathname];
  return page === undefined
    ? q.fulfill({ status: 404, body: "" })
    : q.fulfill({ contentType: "text/html; charset=utf-8", body: page });
});
await r.goto("https://exemple.test/t28", { waitUntil: "load" });
await r.addScriptTag({ path: R + "js/harnais-sommaire.js" });
ok(
  "sans script, le message mène aux quatre endroits",
  await r.evaluate(() => document.querySelectorAll("[data-wm-pre-liens] a").length) === 4,
);
const lues = await r.evaluate((d) => globalThis.wmPoserLesPreLiens(d), DONNEES);
await r.waitForTimeout(200);
ok("les deux pages du forum sont lues, chacune une fois", lues.length === 7, lues);

const mesurer = () =>
  r.evaluate(() => {
    const vus = (s) =>
      [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length > 0);
    const b = (e) => e.getBoundingClientRect();
    const cote = (s, c) => vus(s).map((e) => Math.round(b(e)[c]));
    return {
      onglets: vus(".wm-prl__onglets-bouton").map((e) => [
        e.textContent,
        e.getAttribute("aria-pressed"),
      ]),
      noms: vus(
        ".wm-prl__portrait .wm-prl__nom, .wm-prl__fiche .wm-prl__nom, .wm-prl__nom--grand",
      )
        .map((e) => e.textContent),
      membres: vus(".wm-prl__membre").map((e) => e.innerText),
      hauts: cote(".wm-prl__portrait", "top"),
      pieds: cote(".wm-prl__portrait", "bottom"),
      liens: cote(".wm-prl__portrait .wm-prl__lien", "top"),
      cadres: vus(".wm-prl__cadre--portrait").map((e) => b(e).height / b(e).width),
      ages: vus(".wm-prl__portrait .wm-prl__info").map((e) => e.textContent),
      adresses: vus(".wm-prl__lien").map((e) => e.getAttribute("href")),
      cartes: vus(".wm-prl__carte").length,
      rayons: vus(".wm-prl__rayon > .wm-prl__titre").map((e) => e.firstChild.textContent),
      tailles: [
        ...new Set(vus(".wm-prl p, .wm-prl-guide p").map((e) => getComputedStyle(e).fontSize)),
      ],
      uneLigne: vus(".wm-prl__etat").map((e) => b(e).bottom > b(e.nextElementSibling).top),
      etapes: vus(".wm-prl-guide__etape").map((e) => Math.round(b(e).height)),
      fiches: vus(".wm-prl__fiche").map((e) => [
        Math.round(b(e).top),
        Math.round(b(e).height),
        e.querySelector(".wm-prl__image") !== null,
      ]),
      marges: vus(".wm-prl p").filter((e) => getComputedStyle(e).marginBottom !== "0px")
        .length,
      deborde: vus(".wm-prl *").filter((e) =>
        b(e).right > b(document.querySelector(".wm-prl")).right + 1
      ).length,
    };
  });
const photo = async (nom) => {
  if (!Deno.args.includes("--photo")) return;
  await (await r.$(".sujet")).screenshot({ path: `${R}pre-liens-${nom}.png` });
};
const membres = await mesurer();
await photo("repertoire-membres");
ok(
  "EN PREMIER, L'ONGLET DES MEMBRES, et ses pré-liens dans l'ordre du forum",
  membres.onglets[0][0] === "Ceux des membres 3" && membres.onglets[0][1] === "true" &&
    membres.onglets[1][0] === "Ceux du staff 27",
  membres.onglets,
);
ok(
  "le sujet sans pré-lien, celui en panne et la réponse qui cite n'y sont pas",
  membres.noms.length === 3 && membres.noms[0] === "L'enfant de 2021" &&
    membres.noms[2] === "La famille Sainclair",
  membres.noms,
);
ok(
  "un groupe montre ses personnages : nom, info, début du texte",
  membres.membres.length === 2 && /Winifred\s+la mère\s+Ligne 1/.test(membres.membres[0]),
  membres.membres,
);
ok(
  "CHAQUE PRÉ-LIEN MÈNE À SON SUJET",
  membres.adresses.join() === "/t1024-1f-soeur,/t1040-long,/t1025-groupe",
  membres.adresses,
);
const pareils = (l) => new Set(l).size === 1;
ok(
  "les cartes d'une rangée ont le même haut, le même pied et leur lien à la même hauteur",
  pareils(membres.hauts) && pareils(membres.pieds) && pareils(membres.liens),
  membres,
);
ok(
  "l'avatar garde son 200 × 320, même cassé",
  membres.cadres.every((c) => Math.abs(c - 1.6) < 0.02),
  membres.cadres,
);
ok("l'âge est écrit", membres.ages.length === 2, membres.ages);

await r.click(".wm-prl__onglets-bouton >> nth=1");
const staff = await mesurer();
await photo("repertoire-staff");
ok(
  "l'onglet du staff : champions, personnages des jeux, intrigues",
  staff.rayons.join() === "Champions,Personnages des jeux,Liés à l'intrigue",
  staff.rayons,
);
ok(
  "les fiches vont par deux, de la même hauteur",
  staff.fiches.every(([haut, h], i) =>
    staff.fiches.every(([h2, hh], j) => i === j || haut !== h2 || h === hh)
  ),
  staff.fiches,
);
ok(
  "les onze arènes ont leur photo",
  staff.fiches.slice(0, 11).every((f) => f[2]),
  staff.fiches,
);
ok("chaque fiche du staff a son lien", staff.adresses.length === staff.cartes, staff.adresses);
await r.click(".wm-prl__filtres-bouton >> nth=2");
const filtre = await mesurer();
ok(
  "un filtre ne laisse que son rayon",
  filtre.rayons.join() === "Personnages des jeux",
  filtre,
);
await r.click(".wm-prl__filtres-bouton >> nth=0");
ok(
  "LE FORUM N'AGRANDIT PAS NOS TEXTES : un seul corps, plus petit que les noms",
  [...membres.tailles, ...staff.tailles].every((t) => t === "13.5px"),
  [membres.tailles, staff.tailles],
);
ok(
  "le mode d'emploi : quatre étapes, égales par rangée",
  membres.etapes.length === 4 && membres.etapes[0] === membres.etapes[1] &&
    membres.etapes[2] === membres.etapes[3],
  membres.etapes,
);
ok(
  "les onze postes font tous la même hauteur",
  pareils(staff.fiches.slice(0, 11).map((f) => f[1])),
  staff.fiches,
);
ok("l'état d'un poste et son lien tiennent sur une ligne", staff.uneLigne.every(Boolean));
ok("les marges du message ne s'en mêlent pas", membres.marges + staff.marges === 0);

await r.setViewportSize({ width: 390, height: 1200 });
const etroits = [await mesurer()];
await photo("repertoire-staff-telephone");
await r.click(".wm-prl__onglets-bouton >> nth=0");
etroits.push(await mesurer());
await photo("repertoire-membres-telephone");
ok(
  "RIEN NE DÉBORDE, large ou sur un téléphone",
  [membres, staff, ...etroits].every((m) => m.deborde === 0),
  [membres, staff, ...etroits].map((m) => m.deborde),
);
if (Deno.args.includes("--photo")) {
  await r.setViewportSize({ width: 1130, height: 1200 });
  await r.evaluate(() => {
    document.documentElement.classList.add("wm-sombre");
    document.body.classList.add("wm-sombre");
  });
  await photo("repertoire-membres-nuit");
  await r.click(".wm-prl__onglets-bouton >> nth=1");
  await photo("repertoire-staff-nuit");
}

// ════════════════════════════════════════════════════════════════════
//  t1002 ET t28 SUIVENT LE BOTTIN DES RÔLES (0201)
//
//  « Ici, faut que les rôles soient actualisés aussi » — 29 décembre
//  2026. Le vrai premier message de t1002 et le vrai répertoire de t28
//  reçoivent une réponse de `les_roles()` de la forme relevée sur la
//  0201 contre PostgreSQL. Un bloc à lui : ses noms ne croisent pas ceux
//  du reste du banc.
// ════════════════════════════════════════════════════════════════════
{
  const place = (cle, famille, titre, plusieurs, tenus) => ({
    cle,
    famille,
    groupe: "",
    titre,
    sousTitre: "",
    pnj: false,
    plusieurs,
    tenus,
  });
  const ROLES = [
    place("champion:eau", "champion", "Arène Eau", false, [
      { id: 1, etat: "joue", qui: "Ondine", compte: 4 },
    ]),
    place("champion:feu", "champion", "Arène Feu", false, [
      { id: 2, etat: "reserve", qui: "Lou", compte: null },
    ]),
    place("champion:dragon", "champion", "Arène Dragon", false, []),
    place("jouable:angeline", "jouable", "Angéline", false, [
      { id: 3, etat: "joue", qui: "Mira", compte: 7 },
    ]),
    place("pre-lien:les-meurtres-du-canyon:journalistes", "pre-lien", "Journalistes", true, [
      { id: 4, etat: "joue", qui: "Ana", compte: 9 },
      { id: 5, etat: "reserve", qui: "Zed", compte: null },
    ]),
  ];

  const coquille = (corps) =>
    `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
  <style>${lire("panneau-admin/jetons.css")}</style><style>${
      lire("css/wild-mystery.css")
    }</style>
  </head><body id="modernbb"><div class="post post--1"><div class="postbody"><div class="content">
  ${corps}</div></div></div></body></html>`;

  // ── t1002 ─────────────────────────────────────────────────────────────
  const p = await nav.newPage({ viewport: { width: 1000, height: 1200 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (q) =>
    new URL(q.request().url()).pathname === "/t1002"
      ? q.fulfill({
        contentType: "text/html; charset=utf-8",
        body: coquille(lire("templates/champions-1-postes.min.html")),
      })
      : q.fulfill({ status: 404, body: "" }));
  await p.goto("https://exemple.test/t1002", { waitUntil: "load" });
  await p.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  const etat = (slug) =>
    p.evaluate((s) => {
      const e = document.querySelector(`[data-wm-role="champion:${s}"] .wm-poste__etat`);
      return e === null
        ? null
        : [e.textContent, e.classList.contains("wm-poste__etat--reserve")];
    }, slug);

  const postes = await p.evaluate(() => document.querySelectorAll("[data-wm-role]").length);
  ok("chaque poste de t1002 porte sa clé du bottin", postes === 11, postes);
  const avant = await etat("eau");
  ok("sans bottin, le message dit ce qu'il dit", avant?.[0] === "poste réservé", avant);
  ok(
    "une réponse vide ne touche à rien",
    await p.evaluate(() => globalThis.wmPoserLesPostes([])) === 0,
  );
  ok(
    "…et l'état reste celui du message",
    JSON.stringify(await etat("eau")) === JSON.stringify(avant),
  );
  const n = await p.evaluate((r) => globalThis.wmPoserLesPostes(r), ROLES);
  ok("les trois postes connus du bottin sont réécrits", n === 3, n);
  ok(
    "un poste joué se dit pris",
    JSON.stringify(await etat("eau")) === '["poste pris",false]',
    await etat("eau"),
  );
  const teintes = await p.evaluate(() =>
    ["eau", "dragon"].map((c) =>
      getComputedStyle(
        document.querySelector(`[data-wm-role="champion:${c}"] .wm-poste__etat`),
      ).color
    )
  );
  ok(
    "PRIS EST ROUGE, vacant reste vert",
    teintes[0] === "rgb(166, 68, 48)" &&
      teintes[1] === "rgb(49, 111, 68)",
    teintes,
  );
  ok(
    "un poste réservé garde sa pastille",
    JSON.stringify(await etat("feu")) === '["poste réservé",true]',
    await etat("feu"),
  );
  ok(
    "un poste libéré redevient vacant",
    JSON.stringify(await etat("dragon")) === '["poste vacant",false]',
    await etat("dragon"),
  );
  const plante = await etat("plante");
  ok(
    "un poste absent du bottin reste comme dans le message",
    plante !== null && plante[0].startsWith("poste "),
    plante,
  );

  // ── t1002 TEL QU'IL EST COLLÉ AUJOURD'HUI, sans `data-wm-role` ────────
  //  « On peut faire en sorte que ça suive automatiquement le bottin ? »
  //  Le lien de chaque poste mène au forum de son arène : il suffit.
  const vieux = await nav.newPage({ viewport: { width: 1000, height: 1200 } });
  vieux.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await vieux.route(
    "**/*",
    (q) =>
      new URL(q.request().url()).pathname === "/t1002"
        ? q.fulfill({
          contentType: "text/html; charset=utf-8",
          body: coquille(
            lire("templates/champions-1-postes.min.html")
              .replace(/ data-wm-role="[^"]*"/g, "")
              //  ET UN LIEN ABSOLU, comme l'éditeur du forum en écrit parfois.
              .replace(
                'href="/f23-arene-eau"',
                'href="https://mysteryinrhode.forumactif.com/f23-arene-eau"',
              ),
          ),
        })
        : q.fulfill({ status: 404, body: "" }),
  );
  await vieux.goto("https://exemple.test/t1002", { waitUntil: "load" });
  await vieux.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  const sansCle = await vieux.evaluate(
    ([roles, arenes]) => {
      const n = globalThis.wmPoserLesPostes(roles, arenes);
      const de = (f) =>
        document.querySelector(`a.wm-poste[href$="${f}"] .wm-poste__etat`)?.textContent;
      return {
        n,
        eau: de("/f23-arene-eau"),
        feu: de("/f19-arene-feu"),
        dragon: de("/f22-colosseum-de-titanite"),
      };
    },
    [ROLES, JSON.parse(lire("data/arenes.json"))],
  );
  ok(
    "SANS RECOLLER t1002, chaque poste suit le bottin par le lien de son arène",
    sansCle.n === 3 && sansCle.eau === "poste pris" && sansCle.feu === "poste réservé" &&
      sansCle.dragon === "poste vacant",
    sansCle,
  );

  // ── t28 ───────────────────────────────────────────────────────────────
  const DONNEES_R = Object.fromEntries(
    [["champions", "champions"], ["arenes", "arenes"], ["personnages", "personnages"], [
      "preLiens",
      "pre-liens",
    ]].map(([c, f]) => [c, JSON.parse(lire(`data/${f}.json`))]),
  );
  const r = await nav.newPage({ viewport: { width: 1130, height: 1200 } });
  r.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await r.route("**/*", (q) => {
    const u = new URL(q.request().url());
    if (u.pathname === "/t28") {
      return q.fulfill({
        contentType: "text/html; charset=utf-8",
        body: coquille(lire("templates/repertoire-des-pre-liens.a-coller.min.html")),
      });
    }
    //  LE FORUM DES PRÉ-LIENS EST VIDE : on ne regarde que ceux du staff.
    return u.pathname.startsWith("/f")
      ? q.fulfill({ contentType: "text/html; charset=utf-8", body: "<p></p>" })
      : q.fulfill({ status: 404, body: "" });
  });
  await r.goto("https://exemple.test/t28", { waitUntil: "load" });
  await r.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  await r.evaluate((d) => globalThis.wmPoserLesPreLiens(d), { ...DONNEES_R, roles: ROLES });
  await r.waitForTimeout(200);
  const vu = await r.evaluate(() => document.querySelector(".wm-prl")?.textContent ?? "");
  ok("t28 : le champion joué dit qui le joue", vu.includes("Joué par Ondine"));
  ok("t28 : le champion réservé dit pour qui", vu.includes("Réservé par Lou"));
  ok("t28 : la célébrité tenue dit par qui", vu.includes("Joué par Mira"));
  ok("t28 : le rôle d'intrigue dit qui l'a pris", vu.includes("Pris par Ana, Zed"));
}

// ── LA MISE EN FORME VIT (1er janvier, t1067) ───────────────────────
//
//  « Le justify ne fonctionne pas » : les balises de la barre se lisaient
//  en toutes lettres. ON PART DU MESSAGE D'AVANT, on le rouvre, et on
//  regarde ce qui en repart : c'est le geste qui répare.
{
  const dit = '<div style="text-align:justify">Née en <b>2011</b>, puis ailleurs.</div>';
  const ancien = publier({
    ...LE_CLASSIQUE,
    histoire: { mode: "pave", texte: "ICI" },
    attentes: dit + "</div>",
  }).replace("ICI", dit.replace(/</g, "&lt;").replace(/>/g, "&gt;"));
  const m = await nav.newPage({ viewport: { width: 1200, height: 1200 } });
  m.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await m.route(
    "**/*",
    (q) => q.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE }),
  );
  await m.goto("https://exemple.test/preliens", { waitUntil: "load" });
  await m.addScriptTag({ path: R + "js/harnais-sommaire.js" });
  const vu = await m.evaluate((avant) => {
    let texte = avant;
    globalThis.poserLePreLien({
      doc: document,
      brouillon: { lire: () => texte, ecrire: (t) => (texte = t), surChangement: () => {} },
    });
    const dansLeFormulaire = document.querySelector('#wm-prelien [data-wmp-zone="h-texte"]')
      .textContent;
    const boite = document.createElement("div");
    boite.innerHTML = texte;
    document.body.append(boite);
    const h = boite.querySelector("wmp-h-texte");
    return {
      dansLeFormulaire,
      aligne: getComputedStyle(h.querySelector("div") ?? h).textAlign,
      gras: h.querySelector("b")?.textContent,
      lu: h.textContent,
      //  LE `</div>` DE TROP RESTE DANS SON CHAMP : la carte tient.
      attentes: boite.querySelector(".wmp > .wmp__attentes wmp-attentes")?.textContent,
      racines: boite.children.length,
    };
  }, ancien);
  ok(
    "ROUVRIR UN ANCIEN PRÉ-LIEN RÉPARE SA MISE EN FORME : justifié, gras, plus de code visible",
    vu.aligne === "justify" && vu.gras === "2011" && vu.lu === "Née en 2011, puis ailleurs.",
    vu,
  );
  ok("le formulaire, lui, montre les balises à corriger", vu.dansLeFormulaire === dit, vu);
  ok(
    "UNE BALISE DE TROP NE CASSE PAS LA CARTE",
    vu.racines === 1 && vu.attentes === "Née en 2011, puis ailleurs.</div>",
    vu,
  );
  await m.close();
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
