// ════════════════════════════════════════════════════════════════════
//  outils/porte.mjs — la connexion et le règlement, dans un vrai
//  navigateur.
//
//  COUVRE : css/41-la-porte.css
//           css/26-formulaires-fa.css, sur `.fld_connexion`
//
//      deno run -A outils/porte.mjs
//      deno run -A outils/porte.mjs --photo
//
//  ── POURQUOI UN NAVIGATEUR ────────────────────────────────────────
//
//  Il n'y a pas une ligne de JavaScript dans cette feuille : tout ce
//  qu'elle fait est de la mise en page, et la mise en page ne se
//  vérifie qu'avec un moteur qui résout `grid`, `:has()`, `flex` et
//  une largeur de fenêtre. Les trois défauts qu'on répare — le champ
//  à 199 px, l'œil du mot de passe tombé sous son champ, le bouton
//  social flottant à 464 px du bord — sont tous des POSITIONS.
//
//  ── LE DÉCOR EST LE VRAI BALISAGE, RELEVÉ EN LIGNE ────────────────
//
//  Relevé le 3 décembre 2026 sur `/login` et `/register`, dans un
//  navigateur NON connecté — c'est l'état dans lequel un visiteur les
//  voit, et le seul où elles existent. `.login-tabbed`, `.login-tabs`,
//  `[aria-selected]`, `#panel-magic[hidden]` et la double
//  `.password-container` viennent de ce relevé : le dépôt de gabarits
//  de 2019 ne les connaît pas.
//
//  L'ÉTAPE 2 DE L'INSCRIPTION N'EST PAS ICI, et il n'y a rien à y
//  faire : elle sert `profile_add_body.tpl`, c'est-à-dire
//  `#cp-main.ucp-main`, que la feuille 26 habille depuis le
//  10 novembre et que `outils/formulaires.mjs` monte déjà. Vérifié
//  sur `/profile?mode=editprofile`, qui sert le même fichier — la
//  seule façon de le voir sans accepter le règlement du forum à la
//  place de quelqu'un d'autre.
//
//  LES CHAMPS NON PLUS NE SONT PAS MESURÉS ICI pour eux-mêmes : la
//  feuille 26 les tient, et `.fld_connexion` est entré dans son
//  périmètre le 3 décembre. Ce qu'on mesure ci-dessous, c'est que la
//  page de connexion en PROFITE — l'étiquette à côté du champ, le
//  champ large — et les quatre choses que la feuille 41 ajoute.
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

/*  ── /login ────────────────────────────────────────────────────────
    Les `span.corners-top` et `.corners-bottom` sont les coins que
    ModernBB sert partout et qui ne contiennent rien : ils sont là
    parce qu'ils sont là dans la page, et qu'une règle qui les oublie
    se verrait ici. */
const LOGIN = `
<div class="panel login-tabbed"><div class="inner">
  <span class="corners-top"><span></span></span>
  <div class="content">
    <div class="h3">Connexion</div>
    <div class="login-tabs" role="tablist" aria-label="Login method">
      <button type="button" id="tab-password" class="login-tab" role="tab" aria-selected="true"><i class="ion-key"></i> Mot de passe</button>
      <button type="button" id="tab-magic" class="login-tab" role="tab" aria-selected="false"><i class="ion-email"></i> Lien par e-mail</button>
    </div>
    <div class="login-body">
      <form action="/login" method="post" id="panel-password">
        <fieldset class="fields1 fld_connexion">
          <dl>
            <dt><label for="username">Nom d'utilisateur:</label></dt>
            <dd><input type="text" id="username" name="username" size="25" class="inputbox autowidth"></dd>
          </dl>
          <dl>
            <dt><label for="password">Mot de passe:</label></dt>
            <dd><div class="password-container"><div class="password-container">
              <input type="password" id="password" name="password" size="25" maxlength="64" class="inputbox autowidth" autocomplete="current-password" required>
              <img class="show_hide_pwd" src="/oeil.svg" height="13" width="13" alt="">
            </div></div></dd>
            <dd><a href="/profile?mode=sendpassword">Récupérer mon mot de passe</a></dd>
          </dl>
          <dl>
            <dd><label><input type="checkbox" class="radio" id="autologin" name="autologin" checked> Connexion automatique</label></dd>
          </dl>
          <dl>
            <dd>
              <input type="hidden" name="login" value="1">
              <input type="submit" class="button1" value="Connexion">
            </dd>
            <input type="hidden" name="redirect" value="">
            <input type="hidden" name="query" value="">
          </dl>
        </fieldset>
      </form>
      <form action="/login" method="post" id="panel-magic" hidden>
        <fieldset class="fields1 fld_connexion">
          <div class="login-hint">Obtenez un lien par e-mail pour vous connecter instantanément.</div>
          <dl>
            <dt><label for="magic_email">E-mail:</label></dt>
            <dd><input type="email" id="magic_email" name="email" class="inputbox"></dd>
          </dl>
          <dl>
            <dt></dt>
            <dd><input type="hidden" name="magic_request" value="1"><input type="submit" class="button1" value="Recevoir le lien"></dd>
          </dl>
        </fieldset>
      </form>
      <div class="social_btn">
        <div class="fb_or">Ou</div>
        <div class="ti-connect"><iframe title="Connexion sociale" width="156" height="50" src="about:blank"></iframe></div>
      </div>
    </div>
  </div>
  <span class="corners-bottom"><span></span></span>
</div></div>

<div class="panel"><div class="inner">
  <span class="corners-top"><span></span></span>
  <div class="content">
    <div class="h3">S'enregistrer</div>
    <p>Vous n'avez pas encore de compte ?<br>Vous pouvez vous enregistrer</p>
    <hr class="dashed">
    <p><a class="button2" href="/register">S'enregistrer</a></p>
  </div>
  <span class="corners-bottom"><span></span></span>
</div></div>`;

/*  ── /register (étape 1 : les conditions) ─────────────────────────
    Le texte du règlement est celui de Forumactif, coupé : ce qu'on
    mesure est sa LARGEUR et son rythme, pas ses mots. */
const PARAGRAPHE =
  "En vous inscrivant à ce forum, vous vous engagez à en faire un usage conforme, et à vous abstenir de poster tout contenu agressif, insultant, diffamant, incitant à la haine, ou contrevenant aux lois et règlements en vigueur.";

const REGISTER = `
<p>La date/heure actuelle est Jeu 3 Déc - 22:26</p>
<form action="/register" method="get" id="frmAgreement" class="has-validation-callback">
  <div class="panel"><div class="inner">
    <span class="corners-top"><span></span></span>
    <h2 class="u">Conditions d'utilisation du forum</h2>
    <p><strong>Utilisation du forum</strong>. ${PARAGRAPHE}</p>
    <p>${PARAGRAPHE}</p>
    <p><strong>Recueil de vos données personnelles</strong>. ${PARAGRAPHE} <a href="/privacy"><u>notre politique de confidentialité</u></a>.</p>
    <br><span>En cliquant sur le bouton ci-dessous, vous reconnaissez avoir lu le présent règlement.</span><br><br>
    <div><div>
      <input type="hidden" name="step" value="2">
      <p><input type="checkbox" id="frmAgreeChkAgree" name="agreement"> <label for="frmAgreeChkAgree">J'ai lu et j'accepte les présentes conditions d'utilisation</label><br></p>
      <p><input type="checkbox" id="frmAgreeChkPrivacy" name="privacy"> <label for="frmAgreeChkPrivacy"><span>J'ai lu et j'accepte les <a href="/privacy">règles de confidentialité</a> liées à mes informations et Cookies</span></label></p>
    </div></div>
    <br>
    <span class="corners-bottom"><span></span></span>
  </div></div>
  <div class="panel"><div class="inner">
    <span class="corners-top"><span></span></span>
    <p class="center"><input type="submit" class="button1 cgu-buttons" value="J'accepte le règlement"></p>
    <span class="corners-bottom"><span></span></span>
  </div></div>
</form>`;

/*  ── CE QUE FORUMACTIF POSE AVANT NOUS ─────────────────────────────
//
//  LE BANC MENTAIT, ET IL A MENTI HUIT JOURS. Il ne servait que nos
//  deux feuilles : la page qu'il mesurait n'était pas celle que
//  Callista voit, et tout ce que cette section rétablit est ce qui
//  manquait pour que le défaut du 7 décembre apparaisse ici.
//
//  RELEVÉ LE 7 DÉCEMBRE sur `/login`, dans le navigateur, en lisant
//  les valeurs CALCULÉES — les feuilles de Forumactif sont servies
//  depuis un autre domaine et leur texte n'est pas lisible. Ce qui
//  suit n'est donc pas leur code : c'est ce que leur code produit,
//  et c'est ce qui compte pour une mise en page.
//
//  CES QUATRE-LÀ ET PAS D'AUTRES, parce que ce sont celles qui
//  gagnaient contre nous :
//
//    1. `.login-body` en flex-colonne qui ne s'étire pas — le
//       formulaire tombait à 300 px dans une carte de 760 ;
//    2. le `fieldset` qui ne suit pas son formulaire ;
//    3. la double `.password-container` en `inline-flex` — le champ
//       du mot de passe à 201 px sous celui du pseudo à 406 ;
//    4. le point de 2007 en fin de `dl`, qui est un élément de flex
//       de plus et vole dix-neuf pixels à la colonne des champs.
*/
const FORUMACTIF = `
.login-body { display: flex; flex-direction: column; flex-wrap: wrap; align-items: flex-start; }
.login-body > form { flex: 0 1 360px; }
fieldset.fields1 { width: 300px; max-width: 100%; }
.password-container { display: inline-flex; }
dl::after { content: "."; display: block; }
`;

const page = (corps) =>
  `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8">
<title>La porte</title>
<style>${FORUMACTIF}</style>
<link rel="stylesheet" href="/jetons.css"><link rel="stylesheet" href="/wild-mystery.css">
</head><body id="modernbb"><div id="container"><div id="main-content">
${corps}
</div></div></body></html>`;

const PAGES = { login: LOGIN, register: REGISTER };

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
const p = await nav.newPage({ viewport: { width: 1280, height: 1100 } });
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
await p.route("**/*", (r) => {
  const u = r.request().url();
  const nom = u.split("/").pop().split("?")[0];
  if (nom in PAGES) {
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: page(PAGES[nom]) });
  }
  if (/jetons\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("panneau-admin/jetons.css") });
  }
  if (/wild-mystery\.css$/.test(u)) {
    return r.fulfill({ contentType: "text/css", body: lire("css/wild-mystery.css") });
  }
  if (/\.svg$/.test(u)) {
    return r.fulfill({
      contentType: "image/svg+xml",
      body:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="#6e5749"/></svg>',
    });
  }
  return r.fulfill({ status: 404, body: "" });
});

const boite = (sel) =>
  p.evaluate((s) => {
    const e = document.querySelector(s);
    if (e === null) return null;
    const r = e.getBoundingClientRect();
    const c = getComputedStyle(e);
    return {
      x: Math.round(r.x),
      y: Math.round(r.y),
      l: Math.round(r.width),
      h: Math.round(r.height),
      display: c.display,
      fond: c.backgroundColor,
      couleur: c.color,
      bordBas: c.borderBottomColor,
      position: c.position,
    };
  }, sel);

// ── /login ──────────────────────────────────────────────────────────
console.log("\n── la connexion, à 1280 ──");
await p.goto("https://exemple.test/login", { waitUntil: "load" });
{
  const carte = await boite(".panel.login-tabbed");
  const vue = 1280;
  //  « Tu peux faire le parcours de connexion plus large ? »
  //  — 4 décembre. Les deux écrans du parcours ont maintenant la même
  //  largeur, et c'est ce qu'on mesure plus bas.
  ok(
    "la carte est une colonne centrée, pas toute la page",
    carte.l <= 760 && Math.abs(carte.x - (vue - carte.l) / 2) <= 24,
    carte,
  );
  //  LE DÉFAUT MESURÉ LE 3 DÉCEMBRE : 199 px de champ dans 931 px de
  //  carte, parce que la largeur venait de l'attribut `size="25"` du
  //  gabarit et que rien ne la reprenait. C'est la feuille 26 qui le
  //  reprend maintenant — on mesure qu'elle y arrive ICI, sur cette
  //  page-là, et pas qu'elle existe.
  const champ = await boite("#username");
  const dd = await boite("#panel-password dl:first-child dd");
  const dt = await boite("#panel-password dl:first-child dt");
  //  299 px mesurés sur 560 de carte, contre 199 sur 931 avant : ce
  //  qu'on garde, c'est que le champ remplit sa colonne et qu'il en
  //  vaut au moins la moitié — pas un nombre de pixels qu'on aurait
  //  relevé puis érigé en règle.
  ok(
    "le champ remplit sa colonne, et vaut la moitié de la carte",
    champ.l === dd.l && champ.l >= carte.l / 2,
    { champ: champ.l, dd: dd.l, carte: carte.l },
  );

  //  ── LE DÉFAUT DU 7 DÉCEMBRE ────────────────────────────────────
  //
  //  « il manque encore l'amélioration de cette page ». Le formulaire
  //  faisait 300 px dans une carte de 760, collé au bord gauche : les
  //  quatre cinquièmes de la carte étaient vides. Le `max-width: 640`
  //  de la feuille 41 ne pouvait rien — il plafonne une largeur, il
  //  n'en donne pas, et `align-items: flex-start` ne la donnait pas.
  const formulaire = await boite("#panel-password");
  ok(
    "le formulaire occupe vraiment sa colonne, et elle est centrée",
    formulaire.l >= carte.l * 0.8 &&
      Math.abs(formulaire.x - (carte.x + (carte.l - formulaire.l) / 2)) <= 2,
    { formulaire, carte },
  );

  //  LES DEUX CHAMPS SE SUPERPOSENT. 406 et 201 avant : le pseudo
  //  perdait dix-neuf pixels au point de 2007, le mot de passe en
  //  perdait deux cents à sa `.password-container` en `inline-flex`.
  const motDePasse = await boite("#password");
  ok(
    "le pseudo et le mot de passe ont la même largeur, au pixel",
    Math.abs(champ.l - motDePasse.l) <= 1 && Math.abs(champ.x - motDePasse.x) <= 1,
    { pseudo: champ, motDePasse },
  );
  //  SUR LA MÊME LIGNE, PAS AU MÊME `y` : la feuille 26 aligne la
  //  `dl` sur la LIGNE DE BASE, donc l'étiquette de 13 px tombe
  //  quinze pixels plus bas que le haut du champ de 44. Ce qu'on
  //  mesure est le chevauchement, pas l'égalité.
  ok(
    "l'étiquette est à côté du champ, pas au-dessus",
    dt.x < dd.x && dt.y < dd.y + dd.h && dd.y < dt.y + dt.h,
    { dt, dd },
  );
  ok("et le champ est assez haut pour le doigt", champ.h >= 44, champ.h);

  //  LE LIEN DE RÉCUPÉRATION est un second `dd` de la même `dl` : en
  //  flex, il se mettait à côté du champ et le rétrécissait.
  const recup = await boite('#panel-password dd:has(> a[href*="sendpassword"])');
  ok(
    "« Récupérer mon mot de passe » passe sous le champ, bord droit aligné",
    recup.y > champ.y && Math.abs((recup.x + recup.l) - (champ.x + champ.l)) <= 2,
    { recup, champ },
  );

  //  L'ŒIL DU MOT DE PASSE tombait SOUS son champ : il est posé après
  //  lui dans le gabarit, sans position.
  const oeil = await boite("img.show_hide_pwd");
  const mdp = await boite("#password");
  ok(
    "l'œil du mot de passe est dans le champ, à droite",
    oeil.position === "absolute" &&
      oeil.y > mdp.y && oeil.y + oeil.h < mdp.y + mdp.h &&
      oeil.x + oeil.l < mdp.x + mdp.l && oeil.x > mdp.x + mdp.l - 60,
    { oeil, mdp },
  );

  //  L'ONGLET ACTIF SE VOIT. Il se distinguait par `aria-selected`
  //  seul — vrai pour le lecteur d'écran, invisible à l'œil.
  const actif = await boite('.login-tab[aria-selected="true"]');
  const dormant = await boite('.login-tab[aria-selected="false"]');
  ok(
    "l'onglet choisi porte le trait d'accent, l'autre non",
    actif.bordBas === "rgb(39, 94, 122)" && dormant.bordBas !== actif.bordBas,
    { actif: actif.bordBas, dormant: dormant.bordBas },
  );
  ok("et les deux onglets sont des cibles de 44 px", actif.h >= 44 && dormant.h >= 44, [
    actif.h,
    dormant.h,
  ]);

  //  LE BOUTON SOCIAL flottait à 464 px du bord, à hauteur du mot de
  //  passe, sans rien autour.
  const social = await boite(".social_btn");
  const bouton = await boite('#panel-password input[type="submit"]');
  ok(
    "le bloc « Ou » est sous le formulaire, pas à côté",
    social.y > bouton.y + bouton.h,
    { social: social.y, bouton: bouton.y + bouton.h },
  );
  //  SUR LA MÊME COLONNE QUE LE FORMULAIRE, et pas sur toute la
  //  carte : un trait qui dépasse des champs qu'il sépare donne deux
  //  largeurs à une carte qui n'en a qu'une.
  ok(
    "et le « Ou » barre la colonne du formulaire, bord à bord",
    Math.abs(social.l - formulaire.l) <= 2 && Math.abs(social.x - formulaire.x) <= 2,
    { social, formulaire },
  );
  ok("le bouton de connexion est une cible de 44 px", bouton.h >= 44, bouton);
  //  LA CASE ET LE BOUTON SOUS LE CHAMP, pas sous l'étiquette : leurs
  //  `dl` n'ont pas de `dt`, et le flex les collait au bord gauche.
  const auto = await boite("#panel-password dd:has(> label)");
  const ligneBouton = await boite("#panel-password dd:has(> .button1)");
  ok(
    "la case et le bouton se rangent sous les champs, pas sous les étiquettes",
    Math.abs(auto.x - dd.x) <= 2 && Math.abs(ligneBouton.x - dd.x) <= 2,
    { auto: auto.x, bouton: ligneBouton.x, champ: dd.x },
  );

  //  LE FORMULAIRE CACHÉ reste caché : une règle d'affichage posée
  //  sur `.login-body` ou sur les `dl` pourrait le rallumer.
  const magique = await boite("#panel-magic");
  ok(
    "le formulaire « lien par e-mail » reste caché",
    magique.display === "none",
    magique.display,
  );

  //  ModernBB peint tout `fieldset` comme un groupe de champs : son
  //  filet dessinait une boîte dans la carte.
  const groupe = await boite("fieldset.fld_connexion");
  ok(
    "le fieldset ne dessine pas une seconde boîte dans la carte",
    groupe.fond === "rgba(0, 0, 0, 0)",
    groupe,
  );

  const deuxieme = await boite(".panel.login-tabbed + .panel");
  ok(
    "la carte « S'enregistrer » a la même largeur et suit la première",
    deuxieme.l === carte.l && deuxieme.y >= carte.y + carte.h,
    { deuxieme, carte: carte.y + carte.h },
  );
}

// ── /register, étape 1 ──────────────────────────────────────────────
console.log("\n── les conditions ──");
await p.goto("https://exemple.test/register", { waitUntil: "load" });
{
  const carte = await boite("#frmAgreement > .panel");
  ok(
    "le règlement se lit dans une colonne de 760, centrée",
    carte.l <= 760 && Math.abs(carte.x - (1280 - carte.l) / 2) <= 24,
    carte,
  );
  //  LES DEUX CASES sont les seules choses à FAIRE sur mille mots.
  const casePremiere = await boite("#frmAgreement p:has(> input[type=checkbox])");
  ok(
    "les cases à cocher sortent du gris du règlement",
    casePremiere.fond !== "rgba(0, 0, 0, 0)" && casePremiere.display === "flex",
    casePremiere,
  );
  const accepte = await boite(".cgu-buttons");
  const barre = await boite("#frmAgreement > .panel:has(.cgu-buttons)");
  ok(
    "le bouton d'acceptation prend la ligne, et sa carte n'en est plus une",
    accepte.h >= 44 && barre.fond === "rgba(0, 0, 0, 0)",
    { accepte, barre },
  );
  //  LA LIGNE D'HEURE restait collée au bord gauche pendant que le
  //  règlement était au milieu.
  const heure = await boite("#main-content:has(> #frmAgreement) > p");
  ok(
    "la ligne d'heure revient dans la colonne du règlement",
    Math.abs((heure.x + heure.l) - (carte.x + carte.l)) <= 2,
    { heure, carte },
  );
  const caseACocher = await boite("#frmAgreeChkAgree");
  ok("et la case à cocher est assez grande pour le doigt", caseACocher.l >= 18, caseACocher);
  ok(
    "le bouton d'acceptation est plein, pas nu",
    accepte.fond === "rgb(39, 94, 122)",
    accepte.fond,
  );

  //  LE TITRE N'EST PLUS SOULIGNÉ : `.u` de ModernBB lui mettait un
  //  filet, et la carte en a déjà un.
  const titre = await p.evaluate(() => {
    const h = document.querySelector("#frmAgreement h2.u");
    const s = getComputedStyle(h);
    return { police: s.fontFamily, deco: s.textDecorationLine, taille: s.fontSize };
  });
  ok(
    "et le titre des conditions est en Fraunces, sans soulignement",
    /Fraunces/.test(titre.police) && titre.deco === "none",
    titre,
  );
}

// ── le téléphone ────────────────────────────────────────────────────
console.log("\n── à 390 de large ──");
await p.setViewportSize({ width: 390, height: 900 });
await p.goto("https://exemple.test/login", { waitUntil: "load" });
{
  const debord = await p.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    vue: document.documentElement.clientWidth,
  }));
  ok("rien ne déborde en largeur", debord.page <= debord.vue, debord);
  const onglets = await p.evaluate(() =>
    [...document.querySelectorAll(".login-tab")].map((b) => ({
      mot: (b.textContent ?? "").trim(),
      l: Math.round(b.getBoundingClientRect().width),
      casse: getComputedStyle(b).textTransform,
    }))
  );
  const barre = await boite(".login-tabs");
  ok(
    "les deux onglets tiennent encore sur une ligne",
    onglets.reduce((s, o) => s + o.l, 0) <= barre.l,
    { onglets, barre: barre.l },
  );
  //  SOUS 640, la feuille 26 empile l'étiquette au-dessus du champ.
  const dt = await boite("#panel-password dl:first-child dt");
  const champ = await boite("#username");
  ok("l'étiquette passe au-dessus du champ", dt.y + dt.h <= champ.y, { dt, champ });
  ok("et le champ tient dans la carte", champ.l > 280 && champ.l < 390, champ.l);
  const recup = await boite('#panel-password dd:has(> a[href*="sendpassword"])');
  ok("le lien de récupération perd son décalage", recup.x <= champ.x + 2, {
    recup: recup.x,
    champ: champ.x,
  });
}

if (Deno.args.includes("--photo")) {
  await p.setViewportSize({ width: 1280, height: 1000 });
  for (const nom of ["login", "register"]) {
    await p.goto(`https://exemple.test/${nom}`, { waitUntil: "load" });
    for (const theme of ["clair", "sombre"]) {
      await p.evaluate(
        (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
        theme,
      );
      await p.waitForTimeout(80);
      await p.screenshot({ path: `${R}apercu-porte-${nom}-${theme}.png`, fullPage: true });
      console.log(`photo : apercu-porte-${nom}-${theme}.png`);
    }
  }
}

await nav.close();
console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
