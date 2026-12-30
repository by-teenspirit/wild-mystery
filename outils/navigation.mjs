// ════════════════════════════════════════════════════════════════════
//  outils/navigation.mjs — la barre, le panneau et le menu du compte,
//  vérifiés dans un vrai navigateur, avec le VRAI switcheroo.
//
//  USAGE :  deno task navigation
//
//  POURQUOI CE HARNAIS EXISTE. Tout ce que fait `module-navigation` est
//  du DOM posé sur une page qui n'est pas à nous : une barre qu'on
//  remplace, une barre tierce qu'on habille, un script tiers qu'on
//  relaie. Rien de tout ça ne se teste en pur, et « ça a l'air bon » a
//  déjà coûté une barre qui ne prenait pas la largeur, un panneau qui
//  passait sous la barre, et un switcheroo qu'on ne pouvait pas remplir.
//
//  Il monte un squelette ModernBB — `body#modernbb`, la barre d'origine
//  dans son `.wrap`, la barre Forumactif avec son lien de compte et sa
//  déconnexion à jeton — puis charge NOTRE paquet et laisse notre module
//  aller chercher le switcheroo tout seul, comme sur le forum.
//
//  ── IL VA CHERCHER LE SWITCHEROO SUR LE RÉSEAU ──────────────────────
//
//  À son commit épinglé, celui que `module-switcheroo.ts` sert. Le dépôt
//  ne le recopie pas (il n'a aucune licence), et un harnais qui se
//  contenterait d'un faux switcheroo ne prouverait rien : c'est
//  justement son comportement — démarrer VIDE — qui était le défaut.
//
//  **S'il ne peut pas l'atteindre, il échoue.** Il ne saute pas, il ne
//  se rabat pas sur un bouchon : un harnais qui contourne le code qu'il
//  doit vérifier vaut moins que pas de harnais du tout.
//
//  CE QU'IL NE REMPLACE PAS : le forum. ModernBB sert un DOM plus riche
//  que ce squelette, et la barre Forumactif arrive par un script tiers.
//  Une page vue en vrai reste la dernière vérification.
// ════════════════════════════════════════════════════════════════════
import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

//  La racine du dépôt : ce fichier est dans `outils/`.
const R = new URL("..", import.meta.url).pathname;

//  Le commit épinglé du switcheroo, le MÊME que `module-switcheroo.ts`.
//  S'ils divergent, le harnais ne vérifie plus ce qui est servi.
const SHA = readFileSync(R + "src/adaptateurs/navigateur/module-switcheroo.ts", "utf8")
  .match(/const SHA = "([0-9a-f]{40})"/)?.[1];
if (SHA === undefined) {
  console.error("outils/navigation.mjs : le commit épinglé du switcheroo est introuvable.");
  process.exit(2);
}
//  Deux sources pour le MÊME contenu : à un commit figé, GitHub et
//  jsDelivr servent octet pour octet la même chose — jsDelivr se sert
//  chez GitHub. On essaie les deux parce que le bac à sable atteint l'un
//  et pas l'autre, et qu'une vérification ne doit pas dépendre de quel
//  réseau on a sous la main.
const SOURCES = [
  `https://raw.githubusercontent.com/Lostmindy/switcheroo-fork/${SHA}`,
  `https://cdn.jsdelivr.net/gh/Lostmindy/switcheroo-fork@${SHA}`,
];
//  UN DÉLAI DE GARDE, ET IL EST LÀ POUR UNE RAISON PAYÉE.
//
//  Le 13 octobre, l'étape « Chromium pour le harnais » du CI est restée
//  SIX HEURES PILE sur un téléchargement, jusqu'à la limite de GitHub,
//  sans une ligne d'erreur. Ce `fetch`-ci était de la même famille :
//  aucun délai, deux miroirs, et un miroir qui répond lentement sans
//  jamais fermer bloquait le harnais pour toujours.
//
//  Quinze secondes par source, deux sources, deux fichiers : au pire une
//  minute avant d'échouer en le DISANT. Un échec nommé coûte une minute ;
//  un blocage silencieux a coûté deux passages.
const DELAI_MS = 15_000;

const switcheroo = {};
for (const f of ["monomer.js", "switcheroo.js"]) {
  for (const base of SOURCES) {
    try {
      const r = await fetch(`${base}/${f}`, { signal: AbortSignal.timeout(DELAI_MS) });
      if (r.ok) {
        switcheroo[f] = await r.text();
        break;
      }
      console.error(`   ${base}/${f} : ${r.status}`);
    } catch (e) {
      //  ON DIT POURQUOI. La version muette de cette boucle passait à la
      //  source suivante sans un mot : quand les deux tombaient, on
      //  n'avait que « injoignable » et rien pour savoir si c'était un
      //  404, un délai ou le réseau.
      console.error(
        `   ${base}/${f} : ${e.name === "TimeoutError" ? "délai dépassé" : e.message}`,
      );
    }
  }
  if (switcheroo[f] === undefined) {
    console.error(`outils/navigation.mjs : ${f} injoignable à ${SHA}.`);
    console.error(
      "Le harnais ne se rabat PAS sur un bouchon : c'est le vrai switcheroo qu'il vérifie.",
    );
    process.exit(2);
  }
}
//  Le Chromium du bac à sable n'a pas le numéro que Playwright attend :
//  on prend celui qui est là plutôt que d'en télécharger un. Sur un
//  coureur GitHub, aucun de ces chemins n'existe et Playwright résout le
//  sien — d'où l'étape qui l'installe dans la chaîne.

//  Un squelette ModernBB : `body#modernbb`, la barre d'origine dans son
//  `.wrap`, et la barre Forumactif avec son lien de compte et sa
//  déconnexion à jeton.
//  L'ORDRE DES FEUILLES EST CELUI DU FORUM, et il n'est pas décoratif :
//  ModernBB est servi AVANT nous. Mettre le squelette en dernier
//  inverserait la cascade et un départage à spécificité égale —
//  `html#min-width { height: … }` est exactement de ce genre — se
//  jouerait à l'envers du vrai forum.
const page = `<!doctype html><html lang="fr" id="min-width"><head><meta charset="utf-8">
<style>
/*  LE SQUELETTE REPRODUIT CE QUE MODERNBB IMPOSE, pas une page idéale.
    Deux reglages y ont coute une soiree le 7 octobre :

      · "html#min-width { height: 100% }" — il fige la hauteur du corps,
        donc la plage de collage de notre barre s'arretait a un ecran.
        L'id vient de ModernBB lui-meme : son balise html le porte, et
        nos regles le visent, donc le squelette le porte aussi ;
      · "body { display: flex; flex-direction: column }".

    Sans eux, le harnais disait « collee en haut » pendant que le forum
    la perdait au premier defilement.  */
html#min-width{height:100%}
body{font-size:10px;margin:0;height:100%;display:flex;flex-direction:column;background:var(--wm-fond-page)}
.wrap{max-width:1400px;width:98%;margin:0 auto}
/*  La vraie toolbar, telle qu'elle est servie : FIXÉE, 42 px de haut,
    z-index 20002, et un margin-top de 42 sur le corps pour lui faire
    place. C'est elle qui recouvrait notre barre collée. */
#fa_toolbar{position:fixed;top:0;left:0;right:0;height:42px;z-index:20002;background:#222;color:#fff}
/*  LES TROIS MESURES QUI FONT LA HAUTEUR, relevees mot pour mot sur le
    forum le 7 octobre, apres deux passages ou on avait cru avoir fini.

    Le harnais ne les servait pas, donc la cloche y etait deja a la
    bonne hauteur, et ses deux assertions passaient sur un code faux.
    C'est le meme trou que pour le CSS de ModernBB dans le harnais de
    l'accueil : un test ne vaut que ce que son decor reproduit.

      · "padding: 3px 18px" sur la toolbar : c'est LUI les 43 px — on
        lui avait efface sa hauteur, pas sa marge interieure ;
      · "margin-top: 3px" sur ".rightHeaderLink", qui posait la cloche
        deux pixels sous « Accueil » et le bouton du compte ;
      · "font-size: 1.3rem" sur #fa_right, soit 13 px — contre les 13,5
        de la rangee. Heriter n'y pouvait rien : la barre elle-meme est
        a 10 px, et ce sont les liens qui declarent leurs 13,5.  */
#fa_toolbar{padding:3px 18px;font-family:Roboto,sans-serif;font-size:1.3rem}
#fa_right{float:right;position:relative;font-size:1.3rem}
#fa_right a.rightHeaderLink{margin-left:18px;margin-top:3px;vertical-align:top;line-height:30px;border-radius:3px;padding:0 9px}
.fa_tbMainElement,.fa_tbMainElement a{display:inline-block !important;vertical-align:middle}
/*  LES VRAIES REGLES DE FORUMACTIF, relevees mot pour mot dans
    "8-ltr.css" le 7 octobre. Elles sont recopiees ici parce qu'elles
    portent LE MECANISME, et pas seulement une apparence :

      · la liste n'est montree que par ".notification" sur #fa_right,
        et le selecteur exige la chaine "#fa_toolbar #fa_right ..." —
        c'est ce qui rendait impossible de l'ouvrir quand on avait
        sorti la liste de cette chaine ;
      · la pastille est masquee hors de ".unread" ;
      · le texte d'une notification est fixe a 27em, ce qui debordait
        de notre liste ;
      · et la couleur des liens est forcee en !important.

    Un harnais qui ne reproduirait pas ces quatre regles dirait que
    tout va bien.  */
#fa_toolbar #fa_right #notif_list{display:none;position:absolute;top:42px;right:0;left:41px;z-index:10000;font-size:1.3rem}
#fa_toolbar #fa_right.notification #notif_list{display:block}
/*  LE CONTENEUR D'UNE LIGNE EST TAILLE PAR MODERNBB, releve le 31
    octobre (overflow hidden sur .content) : c'est
    cette coupe qui rognait le haut du fond de la croix, laquelle
    remonte de quatre pixels pour se centrer sur la premiere ligne. */
#fa_toolbar #fa_right #notif_list li .content{overflow:hidden}
#fa_toolbar #fa_right #notif_list li .contentText{float:left;width:27em;overflow:hidden}
#fa_toolbar #fa_right #notif_list li .contentText a{color:rgb(0,86,156) !important;text-decoration:none !important}
#fa_toolbar #fa_right #fa_notifications{line-height:30px;padding:0 5px;color:#fff}
#fa_toolbar #fa_right #fa_notifications #notif_unread{display:none;margin-left:.5em}
#fa_toolbar #fa_right #fa_notifications.unread #notif_unread{display:inline}
#fa_toolbar > #fa_right.notification > #fa_notifications{color:#333;background-color:#fff}
#live_notif{position:absolute;right:47px;visibility:hidden}
/*  DEUX PIEGES DE PLUS, releves le 7 octobre sur le forum connecte, et
    qui ont tous les deux mordu :

      · "fa_fix" est l'option « barre fixee en haut » du profil. Sa
        regle porte un !important, donc elle gagne contre n'importe
        quelle specificite : la barre etait bien demenagee chez nous et
        se peignait quand meme en haut de l'ecran, notifications
        comprises ;
      · les classes de taille posent jusqu'a 980 px de largeur
        minimale, ce qui fait exploser notre barre sur petit ecran.  */
.fa_fix{top:0;right:0;position:fixed !important}
.fa_toolbar_XL_Sized{min-width:980px;width:100%}
.fa_toolbar_M_Sized{min-width:519px}
/*  Et son escamotage de telephone, qui ferait disparaitre les
    notifications une fois la barre chez nous.  */
@media (max-width:800px){#modernbb #fa_toolbar{visibility:hidden;height:0;padding:0}}
body{margin-top:42px}
/*  La barre collante de ModernBB : son script lui ajoute ".is-sticky"
    au defilement. Vide chez nous, elle se reduit a une bande bleue de
    12 px posee PAR-DESSUS tout, a 10000.  */
#headerbar-top.is-sticky{position:fixed;top:0;left:0;right:0;height:12px;z-index:10000;background:rgb(55,147,255)}
/*  LA BANNIERE TELLE QUE MODERNBB LA SERT, releve le 7 octobre sur le
    forum connecte : div.headerbar > div#headerbar-top > div.wrap >
    a#logo > img. La hauteur de 350 px avec overflow cache rognait une
    image de 620, et le .wrap a 98 % la decalait de 49 px.  */
.headerbar{height:350px;overflow:hidden;background-image:url("data:image/gif;base64,R0lGODlhAQABAAAAACw=")}
#headerbar-top > .wrap{padding:0 36px}
a#logo{display:block}
a#logo img{max-width:100%}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style></head>
<body id="modernbb">
<div id="fa_toolbar" class="fa_fix fa_toolbar_XL_Sized"><div id="fa_right" class="fa_tbMainElement">
  <!--  Le balisage REEL de la barre, releve le 7 octobre sur un compte
        connecte. La cloche n'a PAS de href : c'est leur script qui
        l'ouvre, d'ou le demenagement de la BARRE ENTIERE au lieu de la
        copie de la cloche.  -->
  <div id="fa_menu"><span id="fa_welcome">Bienvenue Compte de test</span><ul><li>un menu</li></ul></div>
  <a id="fa_notifications" class="rightHeaderLink unread">Notifications<span id="notif_unread">(2)</span></a>
  <ul id="notif_list">
    <!-- LA VRAIE FORME, relevee le 31 octobre sur le forum : .content
         porte un .contentText, le lien de suppression et la date. Et
         .contentText est fait de TROIS noeuds — lien, texte nu, lien.
         Le decor servait un .content nu : les regles ecrites sur
         .contentText ne touchaient donc rien. -->
    <li class="unread"><div class="content"><div class="contentText ellipsis"><a href="/u4"><strong>Compte de test</strong></a> a ecrit un message dans <a href="/t9">un sujet dont le titre ne tient sur aucune ligne raisonnable et continue encore</a></div><hr><a class="delete" href="#">x</a><div class="contentTime">Jeu 15 Oct 2026 - 9:42</div></li>
    <!-- ET UNE NOTIFICATION D'UN SEUL MORCEAU, qui n'a pas la forme
         lien-texte-lien et ne doit donc PAS etre raccourcie. -->
    <li><div class="content"><div class="contentText ellipsis">Felicitations, tu as gagne le badge de l'arene Feu !</div><hr><a class="delete" href="#">x</a><div class="contentTime">Hier a 15:57</div></li>
    <li class="see_all"><a href="/profile?mode=editprofile&amp;page_profil=notifications">Voir toutes les notifications</a></li>
  </ul>
  <div id="live_notif"></div>
  <a href="/u4">Compte de test</a>
  <a href="/privmsg?folder=inbox">Messagerie 3</a>
  <a href="/login?logout=1&amp;tid=JETON">Déconnexion</a>
  <a id="fa_hide" class="rightHeaderLink"></a>
</div><div id="fa_search"><form><input name="search_keywords"></form></div>
<span id="fa_left"><a id="fa_service" href="https://www.forumactif.com">Forumactif</a></span></div>
<div id="page-header"><div class="headerbar">
<div id="headerbar-top" class="responsive-headerbar w-toolbar"><div class="wrap">
  <!--  L'image a les MESURES DE LA VRAIE banniere, 1280 x 620, parce
        que c'est d'elles que depend le rognage qu'on mesure.  -->
  <a id="logo"><img src="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='1280'%20height='620'%3E%3C/svg%3E" alt="WILD MYSTERY"></a>
  <ul id="modernbb-nav-menu"><li><a href="/">Accueil</a></li></ul>
  <span id="menu-btn"></span>
</div></div>
<p id="site-desc">Forum RPG Pokémon</p>
</div></div>
<div id="page-body"><div class="forabg" style="height:4000px">des forums</div></div>
<!--  LE PIED DE FORUMACTIF, relevé sur le forum le 24 décembre : une
      liste, l'accueil à gauche, les mentions à droite.  -->
<div id="page-footer"><div class="wrap"><ul class="footerbar-system"><li class="footer-home"><a class="icon-home" href="/" accesskey="h"><i class="ion-ios-home"></i>Accueil</a></li><li class="rightside"><strong><a href="https://www.forumactif.com" target="_blank">Créer un forum</a></strong>&nbsp;|&nbsp;<a href="/contact" rel="nofollow">Contact</a></li></ul></div></div>
</body></html>`;

const nav = await ouvrirChromium(chromium);
const p = await nav.newPage({ viewport: { width: 1280, height: 900 } });
const soucis = [];
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));

//  Une vraie origine : `setContent` laisse le document sur une origine
//  opaque, où `localStorage` lève — et le switcheroo comme nos
//  préférences s'en servent. On sert donc la page sur une adresse, sans
//  réseau.
await p.route("**/*", (r) => {
  const u = r.request().url();
  if (u.endsWith("/data/navigation.json")) {
    return r.fulfill({
      contentType: "application/json",
      body: readFileSync(R + "data/navigation.json", "utf8"),
    });
  }
  if (u.endsWith("/js/wild-mystery.js")) {
    return r.fulfill({
      contentType: "text/javascript",
      body: readFileSync(R + "js/wild-mystery.js", "utf8"),
    });
  }
  //  Le switcheroo, servi depuis sa source épinglée. On INTERCEPTE
  //  plutôt que de laisser sortir : la vérification ne doit pas dépendre
  //  de la santé d'un CDN une fois le fichier en main.
  for (const f of ["monomer.js", "switcheroo.js"]) {
    if (u.endsWith("/" + f)) {
      return r.fulfill({ contentType: "text/javascript", body: switcheroo[f] });
    }
  }
  return r.fulfill({ contentType: "text/html; charset=utf-8", body: page });
});
await p.goto("http://wild-mystery.test/");
//  Ce que Forumactif pose sur chaque page, y compris l'avatar en HTML.
await p.evaluate(() => {
  globalThis._userdata = {
    session_logged_in: 1,
    user_id: 4,
    username: "Compte de test",
    avatar: '<img src="https://i.servimg.com/u/f12/avatar.jpg" alt="" />',
  };
});
//  Le switcheroo, à son commit épinglé — les fichiers tels que jsDelivr
//  les sert.
//  Le switcheroo n'est PAS préchargé : c'est notre module qui va le
//  chercher, comme sur le forum. La route sert les fichiers téléchargés
//  à son commit épinglé — le bac à sable n'atteint pas jsDelivr.
//  Notre paquet, celui du dépôt, servi à SON adresse : la racine des
//  données se déduit de `currentScript.src`.
await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
//  `navigation.json` est servi par jsDelivr : le bac à sable ne l'atteint
//  pas, on sert le fichier du dépôt à sa place.
await p.waitForTimeout(600);

const dire = (nom, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "DÉFAUT"} ${nom}${detail ? " — " + detail : ""}`);
  if (!ok) soucis.push(nom + (detail ? " — " + detail : ""));
};

//  1 · la barre est posée, pleine largeur, collée en haut
const barre = await p.evaluate(() => {
  const b = document.querySelector("nav.wm-nav");
  if (b === null) return null;
  const r = b.getBoundingClientRect();
  const s = getComputedStyle(b);
  return {
    x: r.x,
    l: r.width,
    y: r.y,
    pos: s.position,
    parent: b.parentElement.tagName,
    premier: b === document.body.firstElementChild,
    //  Depuis le 8 octobre, un seul nœud la précède : le lien
    //  d'évitement, qui DOIT être avant elle — c'est la barre qu'il
    //  sert à sauter.
    secondApresLEvitement: document.body.firstElementChild?.id === "wm-evitement" &&
      b === document.body.children[1],
    evitement: (() => {
      const l = document.getElementById("wm-evitement");
      if (l === null) return null;
      const cible = document.querySelector(l.getAttribute("href"));
      const avant = l.getBoundingClientRect();
      l.focus();
      const apres = l.getBoundingClientRect();
      const r = cible === null ? null : cible.getBoundingClientRect();
      l.click();
      return {
        cible: cible === null ? null : cible.id,
        focalisable: cible !== null && cible.getAttribute("tabindex") === "-1",
        horsEcranAuRepos: avant.bottom <= 0,
        visibleAuFocus: apres.top >= 0 && apres.bottom <= innerHeight,
        //  Et le focus arrive VRAIMENT dessus, pas seulement le défilement.
        focusSurLaCible: document.activeElement === cible,
        sousLaBarre: r !== null && r.top >= 0,
      };
    })(),
    ancienne: getComputedStyle(document.querySelector("#modernbb-nav-menu")).display,
  };
});
dire("la barre existe", barre !== null);
if (barre !== null) {
  dire("pleine largeur", barre.x === 0 && barre.l === 1280, `x=${barre.x} l=${barre.l}`);
  dire("collée en haut", barre.pos === "sticky", barre.pos);
  dire(
    "le lien d'évitement passe avant elle, et elle vient juste après",
    barre.secondApresLEvitement,
  );
  dire(
    "LE LIEN D'ÉVITEMENT MÈNE AU CONTENU, et le focus y va vraiment",
    barre.evitement !== null && barre.evitement.cible !== null &&
      barre.evitement.focalisable && barre.evitement.focusSurLaCible,
    JSON.stringify(barre.evitement),
  );
  dire(
    "il est hors de l'écran au repos et dedans au focus",
    barre.evitement !== null && barre.evitement.horsEcranAuRepos &&
      barre.evitement.visibleAuFocus,
    JSON.stringify(barre.evitement),
  );
  dire("celle de ModernBB est masquée", barre.ancienne === "none", barre.ancienne);
}

//  1 bis · LA BARRE FORUMACTIF EST RANGÉE, PAS CONTOURNÉE
//
//  Elle était fixée en haut avec un z-index de 20002, et notre barre
//  collée passait dessous au premier défilement. On a d'abord mesuré sa
//  hauteur pour se caler en dessous ; depuis le 7 octobre on lui prend
//  ses adresses et on la masque — la maquette ne montre qu'une barre.
//
//  Ce qu'on vérifie ici : qu'elle est bien masquée, que sa marge de
//  42 px écrite EN STYLE INLINE sur `body` est annulée, et que la barre
//  colle donc au bord.
await p.evaluate(() => scrollTo(0, 600));
await p.waitForTimeout(250);
const colle = await p.evaluate(() => {
  const n = document.querySelector("nav.wm-nav").getBoundingClientRect();
  const tb = document.querySelector("#fa_toolbar");
  return {
    barre: n.y,
    //  ELLE N'EST PLUS MASQUÉE, ELLE EST CHEZ NOUS. Depuis le 7
    //  octobre la barre entière passe dans la nôtre pour ses
    //  notifications : ce qu'on vérifie, c'est qu'elle a perdu tout ce
    //  qui en faisait une barre — sa position fixe et son fond.
    toolbarRangee: tb.closest(".wm-nav__droite") !== null &&
      getComputedStyle(tb).position === "static" &&
      getComputedStyle(tb).backgroundColor === "rgba(0, 0, 0, 0)",
    margeDuCorps: getComputedStyle(document.body).marginTop,
    jeton: getComputedStyle(document.documentElement).getPropertyValue("--wm-haut-toolbar")
      .trim(),
    panneau: document.querySelector("#wm-panneau").getBoundingClientRect().y,
  };
});
dire(
  "la toolbar Forumactif est rangée dans la nôtre",
  colle.toolbarRangee,
  JSON.stringify(colle),
);

//  ET UN REDIMENSIONNEMENT NE LA DÉCOLLE PAS. Un téléphone en envoie un
//  dès que sa barre d'adresse se replie : la toolbar, déjà chez nous,
//  était remesurée et la barre descendait de 40 px. Signalé le 27
//  décembre.
const apresResize = await p.evaluate(() => {
  globalThis.dispatchEvent(new Event("resize"));
  return {
    toolbar: Math.round(document.querySelector("#fa_toolbar").getBoundingClientRect().height),
    barre: document.querySelector("nav.wm-nav").getBoundingClientRect().y,
  };
});
dire(
  "un redimensionnement ne décolle pas la barre du haut",
  apresResize.toolbar > 0 && apresResize.barre === 0,
  JSON.stringify(apresResize),
);

//  SON ÉPINGLE EST RETIRÉE. `.fa_fix` porte un `!important` : la barre
//  se peignait en haut de l'écran tout en étant déménagée chez nous, et
//  les notifications partaient avec elle. C'est le défaut signalé le
//  7 octobre, et il ne se voyait pas sans cette classe dans le décor.
const epingle = await p.evaluate(() => {
  const t = document.querySelector("#fa_toolbar");
  const c = getComputedStyle(t);
  const r = t.getBoundingClientRect();
  const nav = document.querySelector("nav.wm-nav").getBoundingClientRect();
  return {
    classes: t.className,
    position: c.position,
    largeurMini: c.minWidth,
    //  Elle doit être DANS notre barre, pas posée par-dessus la page.
    dedans: r.top >= nav.top - 1 && r.bottom <= nav.bottom + 1,
  };
});
dire(
  "ELLE N'EST PLUS ÉPINGLÉE EN HAUT DE L'ÉCRAN",
  epingle.position === "static" && !epingle.classes.includes("fa_fix"),
  JSON.stringify(epingle),
);
dire("elle tient dans notre barre, et pas par-dessus", epingle.dedans, JSON.stringify(epingle));
dire(
  "et elle n'impose plus ses 980 px de largeur minimale",
  epingle.largeurMini === "0px",
  epingle.largeurMini,
);

//  ELLE COLLE VRAIMENT, ET LOIN. `position: sticky` ne colle que dans
//  son bloc conteneur : avec le `html { height: 100% }` de ModernBB, la
//  plage s'arrêtait à un écran et la barre partait au-delà. Mesuré sur
//  le forum à 1 400 px — `navY: -556` alors que `position` valait bien
//  « sticky ». On défile donc LOIN, pas d'un cran.
const loin = await p.evaluate(async () => {
  const out = {};
  const haut = document.querySelector("#headerbar-top");
  for (const y of [700, 1400, 3000]) {
    scrollTo(0, y);
    //  CE QUE FAIT LE SCRIPT DE MODERNBB au défilement, et qu'aucun
    //  script ne fait ici : il épingle sa propre barre. Sans cette
    //  ligne, la bande bleue n'existe jamais dans le harnais et la
    //  règle qui la dépingle n'est pas éprouvée du tout.
    haut.classList.add("is-sticky");
    await new Promise((r) => setTimeout(r, 120));
    const n = document.querySelector("nav.wm-nav").getBoundingClientRect();
    //  Ce qui est au sommet doit être NOTRE barre, pas la bande bleue
    //  de ModernBB, qui est posée à 10000.
    const dessus = document.elementsFromPoint(300, 20)[0];
    out[y] = {
      y: Math.round(n.y),
      dessus: dessus?.closest("nav.wm-nav") !== null,
      bleue: getComputedStyle(haut).position,
    };
  }
  scrollTo(0, 0);
  haut.classList.remove("is-sticky");
  return out;
});
dire(
  "elle colle encore à 3 000 px de défilement",
  Object.values(loin).every((m) => m.y === 0),
  JSON.stringify(loin),
);
dire(
  "et rien ne passe par-dessus",
  Object.values(loin).every((m) => m.dessus),
  JSON.stringify(loin),
);
dire(
  "LA BANDE BLEUE DE MODERNBB EST DÉPINGLÉE",
  Object.values(loin).every((m) => m.bleue === "static"),
  JSON.stringify(loin),
);
//  ── LA BANNIÈRE ─────────────────────────────────────────────────────
//
//  Elle n'est pas du code : c'est une image déjà posée dans le forum,
//  dans `#headerbar-top > .wrap > a#logo`. Ce qu'on vérifie, c'est
//  qu'aucun réglage de ModernBB ne la rogne ni ne la décale :
//
//    · son `.wrap` est tenu à `max-width: 1400px` + 36 px de marge
//      intérieure + `width: 98%` — l'image mesurait 1 254 au lieu de
//      1 280 et commençait à x = 49 ;
//    · `.headerbar` est forcée à 350 px avec `overflow: hidden`, donc
//      une image de 620 était coupée à mi-hauteur.
const banniere = await p.evaluate(() => {
  const img = document.querySelector("#headerbar-top a#logo img");
  const r = img.getBoundingClientRect();
  //  C'est `.headerbar` — le PARENT de `#headerbar-top` — qui porte les
  //  350 px et l'`overflow: hidden`. Mesurer la mauvaise des deux
  //  rendait un test qui ne pouvait pas échouer.
  const cadre = document.querySelector(".headerbar");
  return {
    x: Math.round(r.x),
    l: Math.round(r.width),
    //  L'image fait 1280 × 620 : si le cadre est plus court qu'elle,
    //  c'est qu'il la rogne.
    hauteurDeLImage: Math.round(r.height),
    hauteurDuCadre: Math.round(cadre.getBoundingClientRect().height),
    rognee: Math.round(cadre.getBoundingClientRect().height) < Math.round(r.height),
    debord: document.documentElement.scrollWidth > innerWidth,
  };
});
dire(
  "la bannière part du bord et prend toute la largeur",
  banniere.x === 0 && banniere.l === 1280,
  JSON.stringify(banniere),
);
dire("et elle n'est plus rognée à 350 px", !banniere.rognee, JSON.stringify(banniere));
dire("sans rien faire déborder à droite", !banniere.debord, JSON.stringify(banniere));

dire("sa marge inline de 42 px est annulée", colle.margeDuCorps === "0px", colle.margeDuCorps);
dire("le jeton repasse à zéro", colle.jeton === "0px", colle.jeton);
dire("la barre colle au bord après défilement", colle.barre === 0, String(colle.barre));
dire("et le panneau part juste dessous", colle.panneau === 56, String(colle.panneau));
await p.evaluate(() => scrollTo(0, 0));
await p.waitForTimeout(250);

//  2 · le switcheroo démarre VIDE : c'est le cœur du défaut signalé
const avant = await p.evaluate(() => ({
  pastilles:
    document.querySelectorAll('#switcheroo [data-action="switcheroo"][data-id]').length,
  ajout: document.querySelectorAll('#switcheroo [data-action="open-login"]').length,
  stock: localStorage.getItem("switcheroo"),
}));
dire("le switcheroo est bien là", avant.ajout === 1, JSON.stringify(avant));
dire("et il démarre sans aucun personnage", avant.pastilles === 0 && avant.stock === "[]");

//  3 · le panneau s'ouvre et porte « Associer un personnage »
await p.click(".wm-nav__logo");
await p.waitForTimeout(400);
const panneau = await p.evaluate(() => {
  const d = document.querySelector("#wm-panneau");
  const r = d.getBoundingClientRect();
  const nav = document.querySelector("nav.wm-nav").getBoundingClientRect();
  return {
    ouvert: d.classList.contains("wm-panneau--ouvert"),
    x: r.x,
    y: r.y,
    sousLaBarre: r.y >= nav.bottom - 1,
    titre: d.querySelector(".wm-panneau__personnages .wm-panneau__titre-section")?.textContent,
    vide: d.querySelector(".wm-panneau__vide")?.textContent ?? null,
    ajout: d.querySelector(".wm-panneau__carte--ajout")?.textContent ?? null,
  };
});
dire(
  "le panneau est ouvert et visible",
  panneau.ouvert && panneau.x === 0,
  JSON.stringify(panneau),
);
dire("il passe SOUS la barre, rien ne se perd", panneau.sousLaBarre, `y=${panneau.y}`);
dire(
  "« Mes personnages » s'affiche quand même",
  panneau.titre === "Mes personnages",
  String(panneau.titre),
);
dire("il dit pourquoi la liste est vide", panneau.vide !== null, String(panneau.vide));
dire(
  "et il porte le bouton d'association",
  /Associer un personnage/.test(panneau.ajout ?? ""),
  String(panneau.ajout),
);

//  3 ter · LE CARNET DE BORD MÈNE AU CARNET, DES DEUX CÔTÉS
//
//  « Mets l'accès au carnet de bord partout : dans la barre latérale et
//  dans "mon carnet de bord (à venir)" dans le profil », 3 novembre.
//  Les deux entrées étaient des « à venir » depuis le 6 octobre.
//
//  ON LIT LES ADRESSES SERVIES, pas le fichier de configuration : c'est
//  le chemin entier — `data/navigation.json`, le domaine, le DOM —
//  qu'on veut tenir, et une entrée peut très bien exister sans son
//  lien. C'est d'ailleurs l'état dont on sort.
//
//  ET C'EST LA LISTE ENTIÈRE, pas la seule entrée du jour. Trois
//  adresses ont été posées en deux demandes ; la quatrième viendra, et
//  une table dit du même coup ce qui mène quelque part et ce qui attend
//  encore. Un contrôle par entrée aurait dit la même chose en sept
//  fois, et aurait laissé passer une entrée disparue.
const ATTENDU = [
  ["Mon Carnet de Bord", "/h17-mon-carnet"],
  //  LE RÉPERTOIRE EST DEUXIÈME. Il se range juste après le carnet
  //  parce que les deux disent « qui je suis » — le carnet pour soi,
  //  le répertoire pour les autres. Sans adresse jusqu'au 12 novembre,
  //  jour où la page a été créée en `h14`.
  ["Répertoire des personnages", "/h16-repertoire-et-bottins"],
  ["Annexes", "/h1-par-ou-commencer"],
  //  LES ÉVENTS PRENNENT LA PLACE DE LA CARTE, 28 décembre 2026 :
  //  « remplace les évents par la carte de rhode ». La carte reste
  //  l'annexe 4, au sommaire des annexes.
  ["Les évents de Rhode", "/h20-les-evenements-de-rhode"],
  ["Marché de Rhode", "/f3-le-marche-de-rhode"],
  //  GRISE JUSQU'AU 8 DÉCEMBRE, le jour où t1031 a existé.
  ["Liste des pensions", "/t1031-liste-des-pensions"],
  ["Laboratoire fossile", "/f25-laboratoire"],
  //  LES ARÈNES ONT CÉDÉ LEUR PLACE AUX LIEUX, 18 novembre : « enlève
  //  la liste des arènes, rajoute à la place la liste des lieux (tu
  //  auras le lien plus tard) ». Le lien est arrivé le 8 décembre :
  //  t1032, les dix-sept ZONES SAUVAGES — les villes n'y sont pas.
  //  Les arènes gardent leur page, c'est l'annexe 13.
  ["Liste des lieux", "/t1032-liste-des-zones-rp"],
];
const utiles = await p.evaluate(() =>
  [...document.querySelectorAll(".wm-panneau__entree")].map((li) => {
    const a = li.querySelector("a.wm-panneau__lien");
    return {
      titre: li.querySelector(".wm-panneau__titre")?.textContent ?? "",
      adresse: a === null ? null : new URL(a.href).pathname,
      //  Le mot « à venir » doit suivre l'adresse : écrit à côté d'un
      //  lien qui marche, il mentirait ; absent d'une entrée muette,
      //  elle ne dirait plus pourquoi elle ne répond pas.
      motAVenir: li.querySelector(".wm-panneau__a-venir") !== null,
    };
  })
);
const lusEtAttendus = utiles.length === ATTENDU.length &&
  ATTENDU.every(([titre, ou], i) =>
    utiles[i].titre === titre && utiles[i].adresse === ou &&
    utiles[i].motAVenir === (ou === null)
  );
dire(
  "LA BARRE LATÉRALE MÈNE OÙ ELLE DIT, ET DIT CE QUI N'EXISTE PAS ENCORE",
  lusEtAttendus,
  JSON.stringify(utiles),
);

//  3 bis · LE « + » EST CENTRÉ, ET LA CARTE SE LIT SUR LE PANNEAU SOMBRE
//
//  Les deux défauts du 7 octobre. Le « + » se posait en haut à gauche :
//  le bloc d'ajout était écrit AVANT `.wm-panneau__vignette`, et à
//  spécificité égale le `display: block` de celle-ci gagnait. Et la
//  carte héritait de l'encre foncée des cartes de personnage, qui elles
//  sont sur fond clair — du brun sur du brun.
await p.evaluate(() => {
  globalThis.__mesureLAjout = () => {
    const voie = (s) => {
      const n = s.match(/-?\d*\.?\d+(?:e-?\d+)?/g)?.map(Number) ?? [];
      if (n.length < 3) return null;
      const srgb = /^color\(/.test(s);
      const a = s.includes("/") ? (n[3] ?? 1) : (n.length > 3 ? n[3] : 1);
      return { rgb: srgb ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3), alpha: a };
    };
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    const lum = (c) => 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    const sur = (d, b, a) => d.map((v, i) => v * a + b[i] * (1 - a));
    //  Le fond RÉEL : on empile les fonds translucides, du plus profond au
    //  plus proche. La carte en pose un, le panneau en pose un autre.
    const fond = (el) => {
      const pile = [];
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const c = voie(getComputedStyle(n).backgroundColor);
        if (c && c.alpha > 0) pile.push(c);
      }
      let base = [255, 255, 255];
      for (const c of pile.reverse()) base = sur(c.rgb, base, c.alpha);
      return base;
    };
    const contraste = (el) => {
      const t = voie(getComputedStyle(el).color);
      const b = fond(el);
      const d = sur(t.rgb, b, t.alpha);
      const [x, y] = [lum(d), lum(b)].sort((m, n) => n - m);
      return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
    };

    const vignette = document.querySelector(".wm-panneau__vignette--plus");
    const nom = document.querySelector(".wm-panneau__carte--ajout .wm-panneau__nom");
    const vide = document.querySelector(".wm-panneau__vide");
    const r = vignette.getBoundingClientRect();
    //  Le glyphe vit dans un nœud de texte : on l'encadre pour le mesurer.
    const p2 = document.createRange();
    p2.selectNodeContents(vignette);
    const g = p2.getBoundingClientRect();
    return {
      affichage: getComputedStyle(vignette).display,
      ecartX: Math.round(((g.left + g.right) / 2 - (r.left + r.right) / 2) * 10) / 10,
      ecartY: Math.round(((g.top + g.bottom) / 2 - (r.top + r.bottom) / 2) * 10) / 10,
      contrasteDuNom: contraste(nom),
      contrasteDuPlus: contraste(vignette),
      contrasteDuVide: contraste(vide),
    };
  };
});
const lisible = await p.evaluate(() => globalThis.__mesureLAjout());
dire(
  "le « + » est centré dans son rectangle",
  lisible.affichage === "flex" && Math.abs(lisible.ecartX) <= 1 &&
    Math.abs(lisible.ecartY) <= 1.5,
  JSON.stringify(lisible),
);
dire(
  "« Associer un personnage » se lit sur le panneau",
  lisible.contrasteDuNom >= 4.5,
  String(lisible.contrasteDuNom),
);
dire("le « + » aussi", lisible.contrasteDuPlus >= 4.5, String(lisible.contrasteDuPlus));
dire(
  "et la phrase qui dit pourquoi la liste est vide",
  lisible.contrasteDuVide >= 4.5,
  String(lisible.contrasteDuVide),
);

//  Le thème sombre retourne toute la palette, `--wm-fond-nuit` compris :
//  une couleur lisible en clair ne l'est pas forcément là.
await p.evaluate(() => document.body.classList.add("wm-sombre"));
await p.waitForTimeout(150);
const nuit = await p.evaluate(() => {
  const m = globalThis.__mesureLAjout();
  return { nom: m.contrasteDuNom, plus: m.contrasteDuPlus, vide: m.contrasteDuVide };
});
dire("en thème sombre aussi", Math.min(...Object.values(nuit)) >= 4.5, JSON.stringify(nuit));
await p.evaluate(() => document.body.classList.remove("wm-sombre"));
await p.waitForTimeout(150);

//  4 · ce bouton ouvre VRAIMENT le formulaire du switcheroo, et il est lisible
await p.click(".wm-panneau__carte--ajout");
await p.waitForTimeout(400);
const modale = await p.evaluate(() => {
  const m = document.querySelector(".monomer-modal");
  if (m === null) return null;
  const r = m.getBoundingClientRect();
  const s = getComputedStyle(m);
  return {
    l: r.width,
    h: r.height,
    x: r.x,
    y: r.y,
    opacite: s.opacity,
    fond: s.backgroundColor,
    champs: m.querySelectorAll("input[name]").length,
    dansLeCache: document.querySelector(".wm-switcheroo-cache")?.contains(m) ?? false,
  };
});
dire("le formulaire s'ouvre", modale !== null);
if (modale !== null) {
  dire(
    "il est visible et dans l'écran",
    Number(modale.opacite) === 1 && modale.x >= 0 && modale.y >= 0 && modale.l > 200,
    JSON.stringify(modale),
  );
  dire("il n'est pas dans le conteneur caché", !modale.dansLeCache);
  dire("il a un fond, il n'est pas nu", modale.fond !== "rgba(0, 0, 0, 0)", modale.fond);
}

//  5 · et il se referme — sans transition CSS il resterait collé pour toujours
await p.evaluate(() => document.querySelector(".monomer-overlay").click());
await p.waitForTimeout(600);
dire(
  "il se referme",
  await p.evaluate(() => document.querySelector(".monomer-modal") === null),
);

//  6 · le menu du compte, maquette 390:3636
//  Le panneau couvre l'écran : Échap le ferme, comme pour un joueur.
await p.keyboard.press("Escape");
await p.waitForTimeout(400);
dire(
  "Échap ferme le panneau",
  !(await p.evaluate(() =>
    document.querySelector("#wm-panneau").classList.contains("wm-panneau--ouvert")
  )),
);

// ── DIX PERSONNAGES DOIVENT TENIR ───────────────────────────────────
//
//  « Il arrive qu'on associe jusqu'à 10 personnages sur un forum. »
//  Dix cartes à 75 px plus leurs écarts faisaient 850 px de
//  personnages SEULS, avant les liens et les titres : sur un portable
//  de 768 px de haut on en voyait sept.
//
//  On en pose donc dix pour de vrai — dans le stock du switcheroo, par
//  son propre format — et on mesure. Un chiffre écrit dans la feuille
//  ne prouve rien ; une hauteur mesurée, si.
await p.click(".wm-nav__compte");
await p.waitForTimeout(200);
const menu = await p.evaluate(() => {
  const m = document.querySelector("#wm-compte-menu");
  if (m === null) return null;
  const r = m.getBoundingClientRect();
  const lien = document.querySelector(".wm-nav__compte").getBoundingClientRect();
  const sortie = m.querySelector(".wm-compte__entree--sortie a");
  return {
    cache: m.hasAttribute("hidden"),
    x: r.x,
    y: r.y,
    l: r.width,
    h: r.height,
    sousLeLien: r.y >= lien.bottom,
    dansLecran: r.x >= 0 && r.right <= 1280,
    parent: m.parentElement.tagName,
    avatar: m.querySelector(".wm-compte__avatar img")?.getAttribute("src") ?? null,
    entrees: [...m.querySelectorAll(".wm-compte__lien")].map((a) => a.textContent.trim()),
    pastilles: m.querySelectorAll(".wm-compte__pastille").length,
    deconnexion: sortie?.getAttribute("href") ?? null,
  };
});
dire("le menu du compte existe", menu !== null);
if (menu !== null) {
  dire("il s'ouvre au clic", !menu.cache);
  dire("il est posé sur le corps, pas dans la barre", menu.parent === "BODY");
  dire(
    "il se place sous le lien du compte, dans l'écran",
    menu.sousLeLien && menu.dansLecran,
    JSON.stringify(menu),
  );
  dire(
    "l'avatar est là, et c'est la SOURCE, pas le HTML",
    menu.avatar === "https://i.servimg.com/u/f12/avatar.jpg",
    String(menu.avatar),
  );
  dire("les six entrées de la maquette", menu.entrees.length === 6, menu.entrees.join(" / "));
  //  CE COMPTE N'EST PAS ADMINISTRATEUR : le coin du staff ne s'y montre pas.
  dire(
    "LE COIN DU STAFF N'APPARAÎT PAS À UN MEMBRE",
    !menu.entrees.some((e) => /coin du staff/i.test(e)),
    menu.entrees.join(" / "),
  );
  dire("chacune a son rond d'icône", menu.pastilles === 6, String(menu.pastilles));
  dire(
    "LA DÉCONNEXION GARDE SON JETON",
    menu.deconnexion === "/login?logout=1&tid=JETON",
    String(menu.deconnexion),
  );

  //  LES ICÔNES DU MENU prennent la couleur de leur pastille, pas
  //  l'accent de la barre. Mesuré en sombre sur le forum le 7 octobre :
  //  un orange (224, 144, 106) sur une pastille bleu clair. Et le
  //  carnet s'affiche comme les autres entrées.
  const icones = await p.evaluate(() => {
    const entrees = [...document.querySelectorAll(".wm-compte__entree")];
    const lire = (li) => {
      const past = li.querySelector(".wm-compte__pastille");
      const ico = li.querySelector(".wm-nav__icone");
      const rp = past.getBoundingClientRect(), ri = ico.getBoundingClientRect();
      return {
        fond: getComputedStyle(past).backgroundColor,
        pastille: getComputedStyle(past).color,
        icone: getComputedStyle(ico).color,
        //  Centrée ET à sa taille : le glyphe mesurait 22 px dans un
        //  rond de 20, donc il mordait des deux côtés.
        ecart: Math.round(Math.abs((ri.x + ri.width / 2) - (rp.x + rp.width / 2)) * 10) / 10,
        tient: ri.width <= rp.width && ri.height <= rp.height,
      };
    };
    return {
      carnet: lire(entrees.find((e) => /carnet/i.test(e.textContent))),
      autre: lire(entrees.find((e) => /Voir mon profil/i.test(e.textContent))),
    };
  });
  dire(
    "L'ICÔNE PREND LA COULEUR DE SA PASTILLE",
    icones.autre.icone === icones.autre.pastille,
    JSON.stringify(icones.autre),
  );
  dire(
    "elle est centrée et tient dans son rond",
    icones.autre.ecart === 0 && icones.autre.tient,
    JSON.stringify(icones.autre),
  );
  dire(
    "ET LE CARNET S'AFFICHE COMME LES AUTRES",
    icones.carnet.fond === icones.autre.fond && icones.carnet.icone === icones.autre.icone,
    JSON.stringify(icones),
  );

  //  ET IL MÈNE QUELQUE PART. Le menu du compte sert des `modele`, pas
  //  des adresses : celui du carnet n'a pas de `{id}` à remplacer, donc
  //  il doit arriver tel quel. Mesuré ici plutôt que déduit, parce que
  //  `adresseDeCompte` pourrait rendre `null` sans que rien ne le dise
  //  — c'est ce qu'elle faisait jusqu'au 3 novembre.
  const carnetDuMenu = await p.evaluate(() => {
    const e = [...document.querySelectorAll(".wm-compte__entree")]
      .find((li) => /carnet/i.test(li.textContent ?? ""));
    if (e === undefined) return null;
    const a = e.querySelector("a");
    return { estUnLien: a !== null, adresse: a === null ? null : new URL(a.href).pathname };
  });
  dire(
    "DANS LE MENU DU PROFIL AUSSI, LE CARNET EST UN LIEN",
    carnetDuMenu !== null && carnetDuMenu.estUnLien &&
      carnetDuMenu.adresse === "/h17-mon-carnet",
    JSON.stringify(carnetDuMenu),
  );
}

//  6 bis · LE GROUPE DE DROITE EST DANS NOTRE BARRE
//
//  C'est la demande du 7 octobre : la maquette ne montre qu'une barre.
const adroite = await p.evaluate(() => {
  const g = document.querySelector(".wm-nav__droite");
  //  `startsWith` ET PAS L'ÉGALITÉ : l'adresse porte son dossier
  //  depuis le 13 novembre — `/privmsg` tout nu répond « Le dossier
  //  n'existe pas ». Le contrôle cherche le lien de la messagerie,
  //  pas une adresse exacte qu'il faudrait recopier à chaque fois.
  const msg = [...document.querySelectorAll(".wm-nav__lien")]
    .find((a) => (a.getAttribute("href") ?? "").startsWith("/privmsg"));
  return {
    dansLaBarre: g?.closest("nav.wm-nav") !== null,
    avatar: g?.querySelector(".wm-nav__avatar img")?.getAttribute("src") ?? null,
    pseudo: g?.querySelector(".wm-nav__pseudo")?.textContent ?? null,
    compteur: msg?.querySelector(".wm-nav__compteur")?.textContent ?? null,
    messagerie: msg?.getAttribute("aria-label") ?? null,
  };
});
dire("le compte est dans NOTRE barre", adroite.dansLaBarre, JSON.stringify(adroite));
dire(
  "avec son avatar",
  adroite.avatar === "https://i.servimg.com/u/f12/avatar.jpg",
  String(adroite.avatar),
);
dire(
  "et son pseudo, lu dans _userdata",
  adroite.pseudo === "Compte de test",
  String(adroite.pseudo),
);
dire(
  "« Messagerie 3 » : le compteur est dans le lien",
  adroite.compteur === "3",
  String(adroite.compteur),
);
dire(
  "et il est dit en toutes lettres",
  /3 messages non lus/.test(adroite.messagerie ?? ""),
  String(adroite.messagerie),
);

//  6 ter · LA CLOCHE DE FORUMACTIF EST DÉMÉNAGÉE, PAS CLONÉE
//
//  Elle n'a pas de href : c'est leur script qui l'ouvre. Un clone serait
//  mort. On vérifie que c'est bien LE MÊME nœud, qu'il a gardé son
//  identifiant — leur script le retrouve par là — et que sa liste est
//  recalée sur notre conteneur au lieu de l'ancienne barre.
//  LEUR ÉCOUTEUR, REPRODUIT. Il est délégué sur `document` et branche
//  sur `e.target.id` : c'est le code de `FAToolbar.js`, lu le 7
//  octobre, réduit à ce qui compte.
//
//      case NOTIFICATIONS:
//        $('#'+RIGHT).toggleClass('notification')…
//      default:  // hors de #notif_list
//        $('#'+RIGHT).removeClass('notification')
//
//  Sans lui, le harnais ne peut PAS voir le défaut que Callista a
//  signalé : la liste ne s'ouvrait jamais, et le seul lien visible
//  menait à la page des notifs.
await p.evaluate(() => {
  document.addEventListener("click", (e) => {
    const droite = document.querySelector("#fa_right");
    const liste = document.querySelector("#notif_list");
    if (e.target.id === "fa_notifications") {
      droite.classList.toggle("notification");
      e.stopPropagation();
      return;
    }
    if (!liste.contains(e.target)) droite.classList.remove("notification");
  });
});

const cloche = await p.evaluate(() => {
  const c = document.querySelector("#fa_notifications");
  const l = document.querySelector("#notif_list");
  const barre = document.querySelector("#fa_toolbar");
  const st = c === null ? null : getComputedStyle(c);
  const autre = document.querySelector(".wm-nav__lien");
  return {
    dansNotreBarre: c?.closest(".wm-nav__droite") !== null,
    uneSeule: document.querySelectorAll("#fa_notifications").length,
    aria: c?.getAttribute("aria-label") ?? null,
    //  ELLE DIT « Notifications », en clair : c'est la demande du 7
    //  octobre, et l'ancienne version la rendait muette (`font-size: 0`
    //  et une icône en `::before`).
    mot: c.textContent.replace(/\s+/g, " ").trim(),
    taille: st.fontSize,
    tailleDesAutres: autre === null ? null : getComputedStyle(autre).fontSize,
    //  PAS UN GROS BOUTON : ni fond, ni cadre, ni rondeur.
    fond: st.backgroundColor,
    cadre: st.borderTopWidth,
    rondeur: st.borderTopLeftRadius,
    rondeurDesAutres: autre === null ? null : getComputedStyle(autre).borderTopLeftRadius,
    //  PAS DE TRAIT SOUS LE TEXTE : c'est le soulignement par défaut
    //  d'un `<a>`, et il revient dès qu'on cesse de le poser.
    souligne: st.textDecorationLine,
    //  Et elle s'aligne sur la rangée : même hauteur que les liens.
    hauteur: Math.round(c.getBoundingClientRect().height),
    hauteurDesAutres: autre === null ? null : Math.round(autre.getBoundingClientRect().height),
    largeur: Math.round(c.getBoundingClientRect().width),
    //  ── ET ELLE EST SUR LA MÊME LIGNE, AU PIXEL ─────────────────────
    //
    //  « Les notifs sont encore trop hautes », 7 octobre, APRÈS deux
    //  passages où la hauteur était déjà la bonne. Elle l'était : 40,
    //  comme les autres. Ce qui n'allait pas, c'était le reste de la
    //  rangée — la cloche posée deux pixels plus bas par le
    //  `margin-top: 3px` de `.rightHeaderLink`, et son enveloppe à
    //  43 px à cause du `padding: 3px 18px` de la toolbar.
    //
    //  **Mesurer une hauteur ne dit pas si c'est aligné.** D'où ces
    //  trois-là, qui regardent les BORDS et l'enveloppe.
    hautDeLaCloche: Math.round(c.getBoundingClientRect().top),
    hautDuCompte: (() => {
      const e = document.querySelector(".wm-nav__compte");
      return e === null ? null : Math.round(e.getBoundingClientRect().top);
    })(),
    hautDesAutres: autre === null ? null : Math.round(autre.getBoundingClientRect().top),
    hauteurDeLEnveloppe: barre === null
      ? null
      : Math.round(barre.getBoundingClientRect().height),
    //  La barre entière est venue, et c'est ce qui fait marcher leur
    //  mécanique : la liste est restée dans la chaîne
    //  `#fa_toolbar #fa_right …`.
    barreChezNous: barre?.closest(".wm-nav__droite") !== null,
    listeDansLaChaine: l.closest("#fa_toolbar #fa_right") !== null,
    //  On ne touche JAMAIS à leur display : c'est leur interrupteur.
    listeFermee: getComputedStyle(l).display === "none",
    //  La pastille est pleine ici (« 2 ») : leur classe `.unread` est
    //  posée, donc elle doit se voir.
    pastille: getComputedStyle(document.querySelector("#notif_unread")).display,
    //  …et ne JAMAIS attraper le clic : il doit arriver sur la cloche.
    pastilleTransparenteAuClic:
      getComputedStyle(document.querySelector("#notif_unread")).pointerEvents === "none",
    //  Ce qu'on remplace nous-mêmes est masqué.
    menuMasque: getComputedStyle(document.querySelector("#fa_menu")).display === "none",
    rechercheMasquee: getComputedStyle(document.querySelector("#fa_search")).display === "none",
    logoFaMasque: getComputedStyle(document.querySelector("#fa_left")).display === "none",
    flottantAbsent: document.querySelector(".wm-notifs") === null,
  };
});
dire("la cloche est passée dans notre barre", cloche.dansNotreBarre, JSON.stringify(cloche));
dire("et c'est LE MÊME nœud, pas un clone", cloche.uneSeule === 1, String(cloche.uneSeule));
dire("son libellé est dit à voix haute", cloche.aria === "Notifications", String(cloche.aria));
dire(
  "ELLE AFFICHE SIMPLEMENT « Notifications »",
  cloche.mot.startsWith("Notifications") && cloche.taille !== "0px",
  `${cloche.mot} / ${cloche.taille}`,
);
dire(
  "à la taille des autres liens de la barre",
  cloche.taille === cloche.tailleDesAutres,
  `${cloche.taille} contre ${cloche.tailleDesAutres}`,
);
dire(
  "ET CE N'EST PAS UN GROS BOUTON : ni fond, ni cadre, et l'arrondi des liens",
  cloche.fond === "rgba(0, 0, 0, 0)" && cloche.cadre === "0px" &&
    cloche.rondeur === cloche.rondeurDesAutres,
  JSON.stringify(cloche),
);
dire(
  "PAS DE TRAIT SOUS LE TEXTE",
  cloche.souligne === "none",
  cloche.souligne,
);
dire(
  "et elle s'aligne sur la rangée, comme « Accueil »",
  cloche.hauteur === cloche.hauteurDesAutres,
  `${cloche.hauteur} px contre ${cloche.hauteurDesAutres}`,
);
//  LA HAUTEUR N'EST PAS L'ALIGNEMENT. Les deux assertions ci-dessus
//  passaient pendant que la cloche était posée deux pixels trop bas et
//  que son enveloppe dépassait de trois : elles mesuraient la bonne
//  chose au mauvais endroit.
dire(
  "ELLE EST SUR LA MÊME LIGNE QUE SES DEUX VOISINS, AU PIXEL",
  cloche.hautDeLaCloche === cloche.hautDuCompte &&
    cloche.hautDeLaCloche === cloche.hautDesAutres,
  `cloche ${cloche.hautDeLaCloche} · compte ${cloche.hautDuCompte} · liens ${cloche.hautDesAutres}`,
);
dire(
  "et son enveloppe ne dépasse pas de la rangée",
  cloche.hauteurDeLEnveloppe === cloche.hauteurDesAutres,
  `${cloche.hauteurDeLEnveloppe} px contre ${cloche.hauteurDesAutres}`,
);
//  À DROITE DU COMPTE, et pas à sa gauche : l'ordre du DOM fait
//  l'ordre à l'écran, et c'est la demande du 7 octobre.
dire(
  "LES NOTIFICATIONS SONT À DROITE DU COMPTE",
  await p.evaluate(() => {
    const d = document.querySelector(".wm-nav__droite");
    const compte = d.querySelector(".wm-nav__compte");
    const barre = d.querySelector("#fa_toolbar");
    if (compte === null || barre === null) return false;
    return compte.compareDocumentPosition(barre) & Node.DOCUMENT_POSITION_FOLLOWING;
  }),
);

dire(
  "LA BARRE ENTIÈRE EST VENUE, et la liste est restée dans leur chaîne",
  cloche.barreChezNous && cloche.listeDansLaChaine,
  JSON.stringify(cloche),
);
dire("et on n'a pas touché à son interrupteur", cloche.listeFermee);
dire("une pastille pleine s'affiche", cloche.pastille !== "none", cloche.pastille);
dire("et elle n'attrape pas le clic", cloche.pastilleTransparenteAuClic);

//  ── LE COMPTEUR, ET LES PARENTHÈSES DE FORUMACTIF ─────────────────
//
//  « Le petit (3) en haut, tu pourrais le rendre plus visible ? »,
//  13 novembre. Deux choses, et une seule se règle au CSS.
//
//  Le fac-similé écrit « (2) » parce que c'est CE QUE FORUMACTIF
//  ÉCRIT — relevé le 13 novembre sur le forum connecté. Il écrivait
//  « 2 » jusqu'ici, et le contrôle ne pouvait donc rien dire du
//  nettoyage.
const compteur = await p.evaluate(() => {
  const past = document.querySelector("#notif_unread");
  const c = getComputedStyle(past);
  const barre = getComputedStyle(document.querySelector("nav.wm-nav")).backgroundColor;
  //  Le rapport de contraste, calculé ici plutôt qu'affirmé : c'est la
  //  mesure du défaut. La pastille terre faisait 1,97 sur la barre.
  const lum = (couleur) => {
    const [r, v, b] = couleur.match(/\d+/g).slice(0, 3).map(Number);
    const f = (
      x,
    ) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(v) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
    return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
  };
  return {
    texte: past.textContent,
    contreLaBarre: ratio(c.backgroundColor, barre),
    chiffreSurLaPastille: ratio(c.color, c.backgroundColor),
    hauteur: Math.round(past.getBoundingClientRect().height),
    corps: c.fontSize,
  };
});
dire(
  "le compteur a perdu les parenthèses de Forumactif",
  compteur.texte === "2",
  JSON.stringify(compteur.texte),
);
//  CE QUI NE SE VOYAIT PAS, C'ÉTAIT LA PASTILLE, PAS LE CHIFFRE : le
//  chiffre sur la pastille était déjà à 6,74, mais la pastille sur la
//  barre à 1,97. Deux bruns sombres l'un sur l'autre.
dire(
  "LA PASTILLE SE DÉTACHE DE LA BARRE",
  compteur.contreLaBarre >= 4.5,
  `${compteur.contreLaBarre} contre la barre de nuit`,
);
dire(
  "et le chiffre se lit toujours dessus",
  compteur.chiffreSurLaPastille >= 4.5,
  `${compteur.chiffreSurLaPastille}`,
);
dire(
  "elle a grandi avec",
  compteur.hauteur >= 18 && parseFloat(compteur.corps) >= 11,
  `${compteur.hauteur} px, corps ${compteur.corps}`,
);

//  ── LES DEUX COMPTES DE LA BARRE DISENT LA MÊME CHOSE ─────────────
//
//  « Le petit 3 de la messagerie, tu peux le faire visuellement comme
//  les notifs ? », 13 novembre. Les deux annoncent ce qui attend
//  d'être lu, à dix centimètres l'un de l'autre dans la même barre.
//
//  CE CONTRÔLE GARDE LA RÈGLE PARTAGÉE. Les deux pastilles sortent
//  d'un seul bloc ; le jour où quelqu'un le dédouble « pour y voir
//  clair », les deux se ressembleront encore — et divergeront au
//  réglage suivant. Ici elles doivent être identiques au pixel et à
//  la couleur près, pas « semblables ».
const deuxPastilles = await p.evaluate(() => {
  const forme = (e) => {
    const c = getComputedStyle(e);
    return [
      c.backgroundColor,
      c.color,
      c.borderRadius,
      c.fontSize,
      c.fontWeight,
      c.minWidth,
      c.height,
      c.padding,
      c.marginLeft,
    ].join(" | ");
  };
  return {
    notifs: forme(document.querySelector("#notif_unread")),
    messagerie: forme(document.querySelector(".wm-nav__compteur")),
  };
});
dire(
  "LE COMPTE DE LA MESSAGERIE EST LA MÊME PASTILLE QUE CELUI DES NOTIFS",
  deuxPastilles.notifs === deuxPastilles.messagerie,
  `notifs ${deuxPastilles.notifs}\n       messagerie ${deuxPastilles.messagerie}`,
);

//  ── ET QUAND LEUR SCRIPT LE RÉÉCRIT ───────────────────────────────
//
//  C'est le cas qui compte vraiment : leur script remet le compteur à
//  jour quand une notification arrive. Nettoyé une seule fois au
//  chargement, le chiffre reviendrait entre parenthèses à la première
//  mise à jour — celle qu'on regarde.
const apresLeur = await p.evaluate(async () => {
  const past = document.querySelector("#notif_unread");
  past.textContent = "(5)";
  //  L'observateur est asynchrone : on lui laisse un tour.
  await new Promise((r) => setTimeout(r, 30));
  return past.textContent;
});
dire(
  "LE NETTOYAGE TIENT QUAND LEUR SCRIPT RÉÉCRIT LE COMPTE",
  apresLeur === "5",
  JSON.stringify(apresLeur),
);

//  ET ON NE DÉDUIT PAS UN CHIFFRE DE CE QUI N'EN EST PAS UN. « 99+ »
//  veut dire PLUS de 99 : le lire comme « 99 » serait annoncer moins
//  de notifications qu'il n'y en a.
const pasUnNombre = await p.evaluate(async () => {
  const past = document.querySelector("#notif_unread");
  past.textContent = "99+";
  await new Promise((r) => setTimeout(r, 30));
  const garde = past.textContent;
  past.textContent = "(2)";
  await new Promise((r) => setTimeout(r, 30));
  return garde;
});
dire(
  "et un « 99+ » garde son texte plutôt que de devenir « 99 »",
  pasUnNombre === "99+",
  JSON.stringify(pasUnNombre),
);
//  « JE NE VEUX RIEN VOIR » de la barre Forumactif, 7 octobre. On
//  vérifie donc l'INVERSE de d'habitude : non pas que les quelques
//  nœuds qu'on connaît sont masqués, mais qu'il ne reste QUE les
//  notifications de visible — y compris les nœuds qu'on n'a pas
//  nommés, comme `#fa_hide`, qui résistait à la feuille.
const resteVisible = await p.evaluate(() => {
  const tb = document.querySelector("#fa_toolbar");
  const garde = new Set(["fa_right", "fa_notifications", "notif_list", "live_notif"]);
  return [...tb.querySelectorAll("*")]
    .filter((e) => {
      if (garde.has(e.id)) return false;
      if (e.closest("#notif_list") || e.closest("#live_notif")) return false;
      if (e.closest("#fa_notifications")) return false;
      return getComputedStyle(e).display !== "none";
    })
    .map((e) => e.id || e.tagName + "." + String(e.className).trim().split(/\s+/)[0]);
});
dire(
  "IL NE RESTE QUE LES NOTIFICATIONS de la barre Forumactif",
  resteVisible.length === 0,
  resteVisible.join(", "),
);
dire(
  "et le groupe de droite se réduit à son contenu",
  await p.evaluate(() => {
    const tb = document.querySelector("#fa_toolbar");
    return tb.getBoundingClientRect().width < 260;
  }),
  await p.evaluate(() =>
    Math.round(document.querySelector("#fa_toolbar").getBoundingClientRect().width) + " px"
  ),
);

dire(
  "ce qu'on remplace nous-mêmes est masqué",
  cloche.menuMasque && cloche.rechercheMasquee && cloche.logoFaMasque,
  JSON.stringify(cloche),
);
dire("le bloc flottant s'efface devant la vraie cloche", cloche.flottantAbsent);

// ── LE CLIC OUVRE LA LISTE, ET C'EST TOUT L'OBJET DE LA CORRECTION ──
await p.evaluate(() => document.querySelector("#fa_notifications").click());
await p.waitForTimeout(120);
const ouverte = await p.evaluate(() => {
  const l = document.querySelector("#notif_list");
  const r = l.getBoundingClientRect();
  return {
    affichee: getComputedStyle(l).display,
    classe: document.querySelector("#fa_right").className,
    l: Math.round(r.width),
    h: Math.round(r.height),
    dansLecran: r.left >= 0 && r.right <= innerWidth,
    //  Le texte d'une notification se lit : leur feuille le fixait à
    //  27em, ce qui débordait de notre liste.
    texteBorne: (() => {
      const t = l.querySelector(".contentText");
      return t === null || t.getBoundingClientRect().right <= r.right + 1;
    })(),
    debord: document.documentElement.scrollWidth > innerWidth,
  };
});
dire(
  "LE CLIC SUR LA CLOCHE OUVRE LA LISTE DES NOTIFICATIONS",
  ouverte.affichee === "block" && ouverte.h > 0,
  JSON.stringify(ouverte),
);
dire("elle tient dans l'écran", ouverte.dansLecran && !ouverte.debord, JSON.stringify(ouverte));
dire(
  "et le texte d'une notification ne déborde pas",
  ouverte.texteBorne,
  JSON.stringify(ouverte),
);

//  UN CLIC SUR LA PASTILLE OUVRE AUSSI. C'est le second piège de leur
//  `switch (e.target.id)` : un clic sur un enfant de la cloche tombe
//  dans le `default`, qui REFERME. `pointer-events: none` le rend
//  impossible.
await p.evaluate(() => document.querySelector("#page-body").click());
await p.waitForTimeout(80);
await p.evaluate(() => {
  const pastille = document.querySelector("#notif_unread");
  const r = pastille.getBoundingClientRect();
  //  On clique aux COORDONNÉES de la pastille, pas sur le nœud : c'est
  //  la seule façon de voir qui attrape vraiment le clic.
  document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).click();
});
await p.waitForTimeout(120);
dire(
  "un clic sur la pastille ouvre la liste, il ne la referme pas",
  await p.evaluate(() => getComputedStyle(document.querySelector("#notif_list")).display) ===
    "block",
);

await p.evaluate(() => document.querySelector("#page-body").click());
await p.waitForTimeout(100);
dire(
  "et un clic à côté la referme",
  await p.evaluate(() => getComputedStyle(document.querySelector("#notif_list")).display) ===
    "none",
);

//  7 · il se ferme en cliquant à côté
await p.evaluate(() => document.querySelector("#page-body").click());
await p.waitForTimeout(150);
dire(
  "il se ferme au clic à côté",
  await p.evaluate(() => document.querySelector("#wm-compte-menu").hasAttribute("hidden")),
);

//  8 · les notifications : le compteur a été lu AVANT la réécriture
//  L'encart flottant n'est plus posé quand la cloche est là : c'est
//  vérifié plus haut, au 6 ter. Ce qui reste vrai, c'est que le compteur
//  est lu AVANT la réécriture de la barre — on le voit dans le lien
//  central, vérifié au 6 bis.

//  9 · sur téléphone
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(150);
const petit = await p.evaluate(() => {
  const b = document.querySelector("nav.wm-nav");
  return {
    enroule: getComputedStyle(b).flexWrap,
    l: b.getBoundingClientRect().width,
    h: Math.round(b.getBoundingClientRect().height),
    debord: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
});
//  « Repasse complète de la version mobile », 26 décembre : enroulée,
//  elle prenait 196 px et restait collée. Les liens défilent.
dire(
  "la barre tient sur une ligne sur petit écran",
  petit.enroule === "nowrap" && petit.h === 56 && !petit.debord,
  JSON.stringify(petit),
);
dire("et rien ne déborde", !petit.debord);

//  10 · DÉCONNECTÉE, ON NE PERD PAS « CONNEXION »
//
//  C'est le risque de ranger la barre Forumactif : ses deux seuls liens
//  utiles à un visiteur sont là-dedans. On recharge la page sans
//  `_userdata` connecté et on vérifie qu'ils sont passés dans la nôtre.
const p2 = await nav.newPage({ viewport: { width: 1280, height: 900 } });
p2.on("pageerror", (e) => soucis.push("erreur JS (déconnectée) : " + e.message));
await p2.route("**/*", (r) => {
  const u = r.request().url();
  if (u.endsWith("/data/navigation.json")) {
    return r.fulfill({
      contentType: "application/json",
      body: readFileSync(R + "data/navigation.json", "utf8"),
    });
  }
  if (u.endsWith("/js/wild-mystery.js")) {
    return r.fulfill({
      contentType: "text/javascript",
      body: readFileSync(R + "js/wild-mystery.js", "utf8"),
    });
  }
  for (const f of ["monomer.js", "switcheroo.js"]) {
    if (u.endsWith("/" + f)) {
      return r.fulfill({ contentType: "text/javascript", body: switcheroo[f] });
    }
  }
  //  La même page, mais la barre Forumactif d'un visiteur : deux liens,
  //  relevés sur le forum le 7 octobre.
  return r.fulfill({
    contentType: "text/html; charset=utf-8",
    body: page
      .replace('<a href="/u4">Compte de test</a>', '<a href="/login">Connexion</a>')
      .replace(
        '<a href="/privmsg?folder=inbox">Messagerie 3</a>',
        '<a href="/register">S\'enregistrer</a>',
      )
      .replace('<a href="/login?logout=1&amp;tid=JETON">Déconnexion</a>', ""),
  });
});
await p2.goto("http://wild-mystery.test/");
await p2.evaluate(() => {
  globalThis._userdata = { session_logged_in: 0 };
});
await p2.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p2.waitForTimeout(600);
const invite = await p2.evaluate(() => ({
  liens: [...document.querySelectorAll(".wm-nav__droite a")].map((a) => ({
    t: a.textContent.trim(),
    h: a.getAttribute("href"),
  })),
  compte: document.querySelector(".wm-nav__compte") !== null,
  switcheroo: document.querySelector("#switcheroo") !== null,
  toolbar: getComputedStyle(document.querySelector("#fa_toolbar")).display,
}));
dire(
  "déconnectée, « Connexion » et « S'enregistrer » sont repris",
  invite.liens.length === 2 && invite.liens[0].h === "/login" &&
    invite.liens[1].h === "/register",
  JSON.stringify(invite),
);
dire("et il n'y a pas de menu de compte", !invite.compte);
//  LE SWITCHEROO TOURNE AUSSI DÉCONNECTÉE, depuis le 31 octobre.
//  « Pourquoi y'a pas le switcheroo quand on est déconnecté ? » — il
//  était fermé, sur l'idée qu'un visiteur déconnecté n'a rien à
//  gérer. C'était faux : ses comptes vivent dans le `localStorage`
//  du navigateur, pas dans la session du forum, et se déconnecter ne
//  les efface pas. C'est même le moment où il sert.
dire("et le switcheroo est là quand même : ses comptes lui survivent", invite.switcheroo);
dire("la toolbar est rangée là aussi", invite.toolbar === "none", invite.toolbar);

// ── 11 · DIX PERSONNAGES DOIVENT TENIR ──────────────────────────────
//
//  « Il arrive qu'on associe jusqu'à 10 personnages sur un forum. »
//  Dix cartes à 75 px plus leurs écarts faisaient 850 px DE
//  PERSONNAGES SEULS, avant les liens et les titres : sur un portable
//  de 768 px de haut, on en voyait sept et on cherchait les trois
//  autres.
//
//  Une troisième page, et pas un rechargement de la première : le
//  stock du switcheroo doit être écrit AVANT que le module parte, et
//  `addInitScript` est le seul endroit qui passe avant tout le reste.
//  Lui demander de se redessiner en cours de route voudrait que le
//  paquet expose son remplisseur — or il ne fuit rien dans la page, et
//  c'est la règle 6 du garde-fou.
const p3 = await nav.newPage({ viewport: { width: 1280, height: 900 } });
p3.on("pageerror", (e) => soucis.push("erreur JS (dix personnages) : " + e.message));
await p3.route("**/*", (r) => {
  const u = r.request().url();
  if (u.endsWith("/data/navigation.json")) {
    return r.fulfill({
      contentType: "application/json",
      body: readFileSync(R + "data/navigation.json", "utf8"),
    });
  }
  if (u.endsWith("/js/wild-mystery.js")) {
    return r.fulfill({
      contentType: "text/javascript",
      body: readFileSync(R + "js/wild-mystery.js", "utf8"),
    });
  }
  for (const f of ["monomer.js", "switcheroo.js"]) {
    if (u.endsWith("/" + f)) {
      return r.fulfill({ contentType: "text/javascript", body: switcheroo[f] });
    }
  }
  return r.fulfill({ contentType: "text/html; charset=utf-8", body: page });
});
await p3.addInitScript(() => {
  globalThis._userdata = {
    session_logged_in: 1,
    user_id: 4,
    username: "Compte de test",
    avatar: '<img src="https://i.servimg.com/u/f12/avatar.jpg" alt="" />',
  };
  //  LA FORME EXACTE DU SWITCHEROO, relue dans son code à son commit
  //  épinglé : `id`, `username`, et `avatar` qui est du HTML — c'est
  //  ce que Forumactif met dans `_userdata.avatar`.
  //
  //  Un avatar vide ne marche PAS : il fait
  //  `avatar.querySelector('img').draggable = false`, donc il lève sur
  //  la première entrée et la boucle meurt. Mesuré en l'essayant : une
  //  seule pastille au lieu de dix.
  const faux = [];
  for (let i = 1; i <= 10; i++) {
    faux.push({
      //  EN TEXTE, et c'est indispensable : `catchID` les tire d'une
      //  expression régulière, donc le switcheroo range des chaînes. Son
      //  `deleteSwitcheroo` filtre sur `obj.id !== id` avec l'`id` d'un
      //  `dataset`, qui est toujours du texte — un décor à identifiants
      //  numériques rend sa propre suppression sans effet, et
      //  `findSwitcheroo` rend `undefined`. Mesuré en l'essayant : dix
      //  personnages avant, dix après.
      id: String(1000 + i),
      username: "Personnage numéro " + i,
      avatar: '<img src="https://i.servimg.com/u/f12/avatar.jpg" alt="" />',
    });
  }
  localStorage.setItem("switcheroo", JSON.stringify(faux));
});
await p3.goto("http://wild-mystery.test/");
await p3.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p3.waitForTimeout(900);
await p3.evaluate(() => document.querySelector('[aria-controls="wm-panneau"]')?.click());
await p3.waitForTimeout(400);

const place = await p3.evaluate(() => {
  const panneau = document.querySelector("#wm-panneau");
  if (panneau === null) return { personnages: -1 };
  const toutes = [...panneau.querySelectorAll(".wm-panneau__carte")];
  //  La carte « Associer un personnage » n'est pas un personnage.
  const persos = toutes.filter((c) => !c.classList.contains("wm-panneau__carte--ajout"));
  const liens = [...panneau.querySelectorAll(".wm-panneau__lien")];
  const h = (e) => Math.round(e.getBoundingClientRect().height);
  return {
    personnages: persos.length,
    hauteurCarte: persos.length > 0 ? h(persos[0]) : 0,
    hauteurLien: liens.length > 0 ? h(liens[0]) : 0,
    //  LA MESURE QUI COMPTE : tout le contenu du panneau contre la
    //  place qu'il a. `scrollHeight` inclut ce qui dépasse.
    contenu: panneau.scrollHeight,
    place: Math.round(panneau.getBoundingClientRect().height),
    //  Et le dernier doit être ATTEIGNABLE : on y défile, et on
    //  vérifie qu'il entre dans la fenêtre du panneau.
    //  La liste des dix, SEULE : c'est la garantie stable. Le panneau
    //  entier dépend du nombre de liens, qui bougera ; la section des
    //  personnages, elle, doit toujours pouvoir se voir d'un coup.
    hauteurDesDix: (() => {
      if (persos.length === 0) return 0;
      const a = persos[0].getBoundingClientRect(), z = persos[persos.length - 1];
      return Math.round(z.getBoundingClientRect().bottom - a.top);
    })(),
    dernierAtteignable: (() => {
      if (persos.length === 0) return false;
      const dernier = persos[persos.length - 1];
      dernier.scrollIntoView({ block: "nearest" });
      const rd = dernier.getBoundingClientRect(), rp = panneau.getBoundingClientRect();
      return rd.top >= rp.top - 1 && rd.bottom <= rp.bottom + 1;
    })(),
  };
});
dire("les dix personnages sont posés", place.personnages === 10, JSON.stringify(place));
dire(
  "une carte de personnage a maigri : 46 px au lieu de 75",
  place.hauteurCarte > 0 && place.hauteurCarte <= 46,
  `${place.hauteurCarte} px`,
);
dire(
  "et une entrée de menu, 28 au lieu de 36",
  place.hauteurLien > 0 && place.hauteurLien <= 28,
  `${place.hauteurLien} px`,
);
//  LA GARANTIE STABLE : les dix cartes se voient d'un coup. Le nombre
//  de liens du menu bougera ; dix personnages, non.
dire(
  "LES DIX CARTES SE VOIENT D'UN COUP",
  place.hauteurDesDix > 0 && place.hauteurDesDix <= place.place,
  `${place.hauteurDesDix} px de cartes pour ${place.place} de panneau`,
);
//  ── LE BUDGET A ÉTÉ DÉPASSÉ, ET C'EST ASSUMÉ (10 nov.) ────────────
//
//  L'assertion disait : à 900 px de haut, le panneau entier tient
//  tout juste. Elle est tombée le jour où « Répertoire des
//  personnages » est devenu le huitième lien utile — 884 px de
//  contenu pour 844 de place, quarante de trop, soit exactement une
//  entrée.
//
//  CE QU'ON NE SACRIFIE PAS : les dix cartes de personnage, qui ont
//  leur propre assertion juste au-dessus et doivent se voir d'un
//  coup. Le panneau défile déjà, et le contrôle « le dernier est
//  atteignable » le dit ; quarante pixels de défilement sur un écran
//  de neuf cents ne valent pas qu'on retire une entrée que Callista
//  vient de demander.
//
//  LA BORNE RESTE RÉELLE : une entrée de débordement, pas plus. Trois
//  liens de plus et ce contrôle rougira — ce jour-là il faudra
//  vraiment décider laquelle des deux sections rend sa hauteur.
dire(
  "et le panneau ne déborde pas de plus d'une entrée sur un écran de 900",
  place.contenu <= place.place + place.hauteurLien + 12,
  `${place.contenu} px de contenu pour ${place.place} de place` +
    ` — ${place.contenu - place.place} de débordement, une entrée en vaut` +
    ` ${place.hauteurLien}`,
);
dire("et le dixième personnage s'atteint", place.dernierAtteignable, JSON.stringify(place));

// ── 11 bis · RETIRER UN PERSONNAGE ──────────────────────────────────
//
//  « Je viens de voir aussi dans le switcheroo qu'on peut pas supprimer
//  un personnage », 17 novembre. C'était nous : le switcheroo a une
//  croix par pastille, et notre conteneur caché la rendait
//  inatteignable.
//
//  CE HARNAIS TOURNE AVEC LE VRAI SWITCHEROO, à son commit épinglé.
//  C'est donc la suppression RÉELLE qu'on mesure — le `localStorage`
//  après coup — et pas le fait d'avoir cliqué quelque part.
const boutons = await p3.evaluate(() => {
  //  `--ajout` PORTE LE MÊME `li` : « Associer un personnage » n'est pas
  //  un personnage, et il n'a rien à retirer.
  const liste = [...document.querySelectorAll(
    "#wm-panneau .wm-panneau__personnage:not(.wm-panneau__personnage--ajout)",
  )];
  return {
    cartes: liste.length,
    retirer: liste.filter((li) => li.querySelector(".wm-panneau__retirer") !== null).length,
    //  L'intitulé NOMME le personnage : « supprimer » seul, dix fois
    //  dans une colonne, ne dit pas lequel part.
    nomme: liste.filter((li) => {
      const b = li.querySelector(".wm-panneau__retirer");
      const nom = li.querySelector(".wm-panneau__nom")?.textContent?.trim() ?? "";
      return b !== null && nom !== "" && (b.getAttribute("aria-label") ?? "").includes(nom);
    }).length,
    //  UN BOUTON DANS UN BOUTON N'EST PAS DU HTML : le navigateur le
    //  ressort du parent, et le clic part au mauvais endroit.
    imbrique: liste.some((li) =>
      li.querySelector(".wm-panneau__carte .wm-panneau__retirer") !== null
    ),
    //  Aucun avatar à rafraîchir ici : le compte en session est le 4,
    //  et aucun des dix n'est actif.
    rafraichir: liste.filter((li) =>
      li.querySelector(".wm-panneau__rafraichir") !== null
    ).length,
  };
});
dire(
  "CHAQUE PERSONNAGE A SON BOUTON POUR LE RETIRER",
  boutons.cartes === 10 && boutons.retirer === 10,
  JSON.stringify(boutons),
);
dire(
  "et l'intitulé nomme celui qui partirait",
  boutons.nomme === 10,
  `${boutons.nomme} / 10`,
);
dire(
  "les boutons sont à CÔTÉ de la carte, pas dedans",
  boutons.imbrique === false,
);
dire(
  "et rien ne propose de rafraîchir un avatar qui n'est pas en jeu",
  boutons.rafraichir === 0,
  `${boutons.rafraichir}`,
);

//  LES DIALOGUES SONT ENREGISTRÉS, et c'est le contrôle central. Si
//  notre bouton cliquait la PASTILLE au lieu de sa croix, le
//  switcheroo demanderait « Changer de personnage ? » et basculerait de
//  compte — en déconnectant. On vérifie donc à la fois ce qui a été
//  retiré et ce qui a été demandé.
const dialogues = [];
p3.on("dialog", (d) => {
  dialogues.push(d.message());
  d.accept();
});

const stockAvant = await p3.evaluate(() =>
  JSON.parse(localStorage.getItem("switcheroo")).length
);
await p3.evaluate(() => {
  //  ON RETIENT LE RECHARGEMENT, et sans ça le contrôle ne mesure rien :
  //  `deleteRecord` écrit le stockage PUIS appelle `monomer.reload()`, et
  //  au rechargement l'`addInitScript` du harnais repose ses dix
  //  personnages. On observait donc le décor, pas le retrait. Mesuré en
  //  l'essayant : dix avant, dix après, et la suppression marchait.
  globalThis.monomer.reload = () => {};
  document.querySelectorAll(
    "#wm-panneau .wm-panneau__personnage:not(.wm-panneau__personnage--ajout)",
  )[2]
    ?.querySelector(".wm-panneau__retirer")?.click();
});
await p3.waitForTimeout(400);
const stockApres = await p3.evaluate(() => {
  const brut = JSON.parse(localStorage.getItem("switcheroo"));
  return { combien: brut.length, ids: brut.map((e) => String(e.id)) };
});
dire(
  "LE PERSONNAGE EST VRAIMENT RETIRÉ DU STOCKAGE DU SWITCHEROO",
  stockAvant === 10 && stockApres.combien === 9 && !stockApres.ids.includes("1003"),
  JSON.stringify({ stockAvant, ...stockApres }),
);
dire(
  "et le seul dialogue a été NOTRE confirmation, pas une bascule de compte",
  dialogues.length === 1 && /Retirer/i.test(dialogues[0]) &&
    !dialogues.some((m) => /changer de personnage/i.test(m)),
  JSON.stringify(dialogues),
);

//  ET UN REFUS NE RETIRE RIEN. Le switcheroo, lui, ne confirme pas la
//  suppression : c'est la nôtre, et elle doit pouvoir s'annuler.
const p3bis = await nav.newPage({ viewport: { width: 1280, height: 900 } });
p3bis.on("pageerror", (e) => soucis.push("erreur JS (retirer) : " + e.message));
p3bis.on("dialog", (d) => d.dismiss());
await p3bis.route("**/*", (r) => {
  const u = r.request().url();
  if (u.endsWith("/data/navigation.json")) {
    return r.fulfill({
      contentType: "application/json",
      body: readFileSync(R + "data/navigation.json", "utf8"),
    });
  }
  if (u.endsWith("/js/wild-mystery.js")) {
    return r.fulfill({
      contentType: "text/javascript",
      body: readFileSync(R + "js/wild-mystery.js", "utf8"),
    });
  }
  for (const f of ["monomer.js", "switcheroo.js"]) {
    if (u.endsWith("/" + f)) {
      return r.fulfill({ contentType: "text/javascript", body: switcheroo[f] });
    }
  }
  return r.fulfill({ contentType: "text/html; charset=utf-8", body: page });
});
//  LE DÉCOR DIFFÈRE SUR DEUX POINTS, et les deux servent : le compte en
//  session EST l'un des personnages, et son avatar a changé depuis
//  l'association. C'est le seul cas où le switcheroo sait relire un
//  avatar — `updateAvatar` lit celui de la SESSION.
await p3bis.addInitScript(() => {
  globalThis._userdata = {
    session_logged_in: 1,
    user_id: 1001,
    username: "Jake Dalziel",
    avatar: '<img src="https://i.servimg.com/u/f12/neuf.jpg" alt="" />',
  };
  localStorage.setItem(
    "switcheroo",
    JSON.stringify([
      {
        id: "1001",
        username: "Compte de test",
        avatar: '<img src="https://i.servimg.com/u/f12/vieux.jpg" alt="" />',
      },
      {
        id: "1002",
        username: "Personnage numéro 2",
        avatar: '<img src="https://i.servimg.com/u/f12/vieux.jpg" alt="" />',
      },
    ]),
  );
});
await p3bis.goto("http://wild-mystery.test/");
await p3bis.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p3bis.waitForTimeout(900);
await p3bis.evaluate(() => document.querySelector('[aria-controls="wm-panneau"]')?.click());
await p3bis.waitForTimeout(400);

const refus = await p3bis.evaluate(() => {
  const li = document.querySelectorAll(
    "#wm-panneau .wm-panneau__personnage:not(.wm-panneau__personnage--ajout)",
  )[1];
  li?.querySelector(".wm-panneau__retirer")?.click();
  return li === undefined ? -1 : 0;
});
await p3bis.waitForTimeout(600);
dire(
  "UN REFUS NE RETIRE RIEN",
  refus === 0 &&
    await p3bis.evaluate(() => JSON.parse(localStorage.getItem("switcheroo")).length) === 2,
);

//  ── L'AVATAR QUI A CHANGÉ ─────────────────────────────────────────
const avatars = await p3bis.evaluate(() => {
  const lis = [...document.querySelectorAll(
    "#wm-panneau .wm-panneau__personnage:not(.wm-panneau__personnage--ajout)",
  )];
  return lis.map((li) => ({
    nom: li.querySelector(".wm-panneau__nom")?.textContent?.trim() ?? "",
    actif: li.classList.contains("wm-panneau__personnage--actif"),
    propose: li.querySelector(".wm-panneau__rafraichir") !== null,
  }));
});
dire(
  "LE PERSONNAGE EN JEU DONT L'AVATAR A CHANGÉ PEUT LE METTRE À JOUR",
  avatars.length === 2 && avatars[0].actif && avatars[0].propose,
  JSON.stringify(avatars),
);
dire(
  "et les autres ne le proposent pas — le switcheroo ne sait relire que la session",
  avatars.filter((a) => a.propose).length === 1,
  JSON.stringify(avatars.map((a) => a.propose)),
);

//  ET LE GESTE ARRIVE À DESTINATION. Son écouteur est posé sur
//  `document`, pour un `contextmenu` sur la pastille ACTIVE : l'envoyer
//  sans `bubbles` ne ferait rien du tout, en silence.
const vuAvatar = await p3bis.evaluate(() => {
  //  MÊME RETENUE QUE POUR LE RETRAIT : `updateAvatar` écrit puis
  //  recharge, et un rechargement au milieu d'un harnais détruit le
  //  contexte des mesures suivantes.
  globalThis.monomer.reload = () => {};
  let recu = 0;
  document.addEventListener("contextmenu", (e) => {
    if (e.target.matches('[data-action="switcheroo"].active')) recu += 1;
  });
  document.querySelectorAll(
    "#wm-panneau .wm-panneau__personnage:not(.wm-panneau__personnage--ajout)",
  )[0]
    ?.querySelector(".wm-panneau__rafraichir")?.click();
  return recu;
});
dire(
  "le clic envoie bien un contextmenu qui remonte jusqu'à son écouteur",
  vuAvatar === 1,
  `${vuAvatar}`,
);

//  ── ET UN NOM LONG NE POUSSE PAS LES BOUTONS HORS DU PANNEAU ──────
const largeurs = await p3bis.evaluate(() => {
  const li = document.querySelectorAll(
    "#wm-panneau .wm-panneau__personnage:not(.wm-panneau__personnage--ajout)",
  )[0];
  const nom = li.querySelector(".wm-panneau__nom");
  nom.textContent = "Un personnage au nom beaucoup trop long pour cette colonne";
  const panneau = document.querySelector("#wm-panneau").getBoundingClientRect();
  const r = li.querySelector(".wm-panneau__retirer").getBoundingClientRect();
  return {
    bordDuBouton: Math.round(r.right),
    bordDuPanneau: Math.round(panneau.right),
    largeurDuBouton: Math.round(r.width),
  };
});
dire(
  "UN NOM TROP LONG NE POUSSE PAS LES BOUTONS HORS DU PANNEAU",
  largeurs.bordDuBouton <= largeurs.bordDuPanneau + 1 && largeurs.largeurDuBouton >= 28,
  JSON.stringify(largeurs),
);

//  ── LES DEUX BOUTONS SE LISENT, DANS LES DEUX THÈMES ──────────────
const lisibilite = async () =>
  await p3bis.evaluate(() => {
    const lin = (c) => (c /= 255, c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    const lum = (t) => {
      const [r, g, b] = (t.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const opaque = (el) => {
      for (let n = el; n; n = n.parentElement) {
        const f = getComputedStyle(n).backgroundColor;
        const a = (f.match(/[\d.]+/g) || [])[3];
        if (!/rgba\(0, 0, 0, 0\)/.test(f) && a !== "0") return f;
      }
      return "rgb(255, 255, 255)";
    };
    const rap = (a, b) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
    };
    const sortie = {};
    for (const cl of ["wm-panneau__retirer", "wm-panneau__rafraichir"]) {
      const el = document.querySelector("." + cl);
      if (el === null) continue;
      //  L'ICÔNE EST LE TEXTE : c'est elle qu'on lit, pas le bouton.
      const ico = el.querySelector(".wm-nav__icone") ?? el;
      sortie[cl] = rap(getComputedStyle(ico).color, opaque(el));
    }
    return sortie;
  });
const clairB = await lisibilite();
await p3bis.evaluate(() => document.body.classList.add("wm-sombre"));
await p3bis.waitForTimeout(150);
const sombreB = await lisibilite();
dire(
  "les deux icônes tiennent les 4,5 sur leur fond, clair et sombre",
  Object.values(clairB).every((v) => v >= 4.5) &&
    Object.values(sombreB).every((v) => v >= 4.5) &&
    Object.keys(clairB).length === 2,
  JSON.stringify({ clair: clairB, sombre: sombreB }),
);

// ── 12 · L'AVATAR NE CLIGNOTE PLUS ──────────────────────────────────
//
//  « Quand la page recharge, j'ai mon avatar qui s'affiche en haut puis
//  qui disparaît » — Callista, 8 octobre. Ce n'est pas le nôtre :
//  `.wm-nav__avatar` est là et le reste. C'est `#fa_avatar`, dans la
//  barre Forumactif, qui se peint en haut de l'écran pendant qu'on va
//  chercher `navigation.json`.
//
//  CE QUI SE TESTE ICI N'EST PAS L'ÉTAT FINAL — il est déjà couvert
//  plus haut. C'est L'ENTRE-DEUX, et il ne se voit qu'en retenant la
//  réponse : la route attend 700 ms avant de servir le fichier, et on
//  regarde la barre pendant ce temps-là.
const p4 = await nav.newPage({ viewport: { width: 1280, height: 900 } });
p4.on("pageerror", (e) => soucis.push("erreur JS (clignotement) : " + e.message));
await p4.route("**/*", async (r) => {
  const u = r.request().url();
  if (u.endsWith("/data/navigation.json")) {
    //  LE RETARD EST LE DÉCOR. Sans lui, le fichier arrive avant qu'on
    //  ait pu regarder, et l'assertion passerait sur du code faux.
    await new Promise((f) => setTimeout(f, 700));
    return r.fulfill({
      contentType: "application/json",
      body: readFileSync(R + "data/navigation.json", "utf8"),
    });
  }
  if (u.endsWith("/js/wild-mystery.js")) {
    return r.fulfill({
      contentType: "text/javascript",
      body: readFileSync(R + "js/wild-mystery.js", "utf8"),
    });
  }
  for (const f of ["monomer.js", "switcheroo.js"]) {
    if (u.endsWith("/" + f)) {
      return r.fulfill({ contentType: "text/javascript", body: switcheroo[f] });
    }
  }
  return r.fulfill({ contentType: "text/html; charset=utf-8", body: page });
});
await p4.goto("http://wild-mystery.test/");
await p4.evaluate(() => {
  globalThis._userdata = {
    session_logged_in: 1,
    user_id: 4,
    username: "Compte de test",
    avatar: '<img src="https://i.servimg.com/u/f12/avatar.jpg" alt="" />',
  };
});
//  On n'attend PAS le script : `addScriptTag` rend la main quand il est
//  exécuté, et c'est justement l'instant où la classe doit déjà être là.
await p4.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p4.waitForTimeout(150);
const pendant = await p4.evaluate(() => {
  const tb = document.querySelector("#fa_toolbar");
  return {
    attendue: document.documentElement.classList.contains("wm-toolbar-attendue"),
    visibilite: getComputedStyle(tb).visibility,
    //  Elle est TOUJOURS DANS LA PAGE et toujours mesurable : c'est la
    //  raison du `visibility` plutôt que du `display`. Leur script lit
    //  cette hauteur pour écrire la marge du corps.
    hauteur: Math.round(tb.getBoundingClientRect().height),
    chezNous: tb.closest(".wm-nav__droite") !== null,
  };
});
dire(
  "PENDANT L'ATTENTE, la barre Forumactif est retenue",
  pendant.attendue && pendant.visibilite === "hidden" && !pendant.chezNous,
  JSON.stringify(pendant),
);
dire(
  "et elle garde sa hauteur : invisible, pas absente",
  pendant.hauteur > 0,
  `${pendant.hauteur} px`,
);
await p4.waitForTimeout(900);
const apres = await p4.evaluate(() => {
  const tb = document.querySelector("#fa_toolbar");
  return {
    attendue: document.documentElement.classList.contains("wm-toolbar-attendue"),
    visibilite: getComputedStyle(tb).visibility,
    chezNous: tb.closest(".wm-nav__droite") !== null,
    cloche: getComputedStyle(document.querySelector("#fa_notifications")).visibility,
  };
});
dire(
  "APRÈS, elle est chez nous et l'attente est levée",
  !apres.attendue && apres.chezNous && apres.visibilite === "visible",
  JSON.stringify(apres),
);
dire("et la cloche se voit", apres.cloche === "visible", apres.cloche);

//  LE REPLI, ET C'EST LUI QUI COMPTE LE PLUS. Si `navigation.json`
//  n'arrive jamais — panne de Pages, extension qui bloque —, la barre
//  Forumactif redevient la seule issue vers les notifications et la
//  déconnexion. Une classe d'attente qui survit à l'attente les perd
//  toutes les deux, et personne ne saurait pourquoi.
const p5 = await nav.newPage({ viewport: { width: 1280, height: 900 } });
p5.on("pageerror", (e) => soucis.push("erreur JS (repli) : " + e.message));
await p5.route("**/*", (r) => {
  const u = r.request().url();
  if (u.endsWith("/data/navigation.json")) return r.fulfill({ status: 503, body: "" });
  if (u.endsWith("/js/wild-mystery.js")) {
    return r.fulfill({
      contentType: "text/javascript",
      body: readFileSync(R + "js/wild-mystery.js", "utf8"),
    });
  }
  for (const f of ["monomer.js", "switcheroo.js"]) {
    if (u.endsWith("/" + f)) {
      return r.fulfill({ contentType: "text/javascript", body: switcheroo[f] });
    }
  }
  return r.fulfill({ contentType: "text/html; charset=utf-8", body: page });
});
await p5.goto("http://wild-mystery.test/");
await p5.evaluate(() => {
  globalThis._userdata = { session_logged_in: 1, user_id: 4, username: "Compte de test" };
});
await p5.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
await p5.waitForTimeout(600);
const repli = await p5.evaluate(() => {
  const tb = document.querySelector("#fa_toolbar");
  const d = document.querySelector("#fa_notifications");
  return {
    attendue: document.documentElement.classList.contains("wm-toolbar-attendue"),
    visibilite: getComputedStyle(tb).visibility,
    deconnexion: [...tb.querySelectorAll("a[href]")].some((a) =>
      /logout/.test(a.getAttribute("href") ?? "")
    ),
    cloche: d === null ? "absente" : getComputedStyle(d).visibility,
  };
});
dire(
  "SANS `navigation.json`, LA BARRE FORUMACTIF EST RENDUE",
  !repli.attendue && repli.visibilite === "visible",
  JSON.stringify(repli),
);
dire(
  "et le joueur garde sa déconnexion et ses notifications",
  repli.deconnexion && repli.cloche === "visible",
  JSON.stringify(repli),
);

// ── LE TCHAT ET LE PANNEAU LATÉRAL, JAMAIS LES DEUX À LA FOIS ───────
//
//  « Le placer à gauche au clic. Prendre toute la hauteur, comme un
//  panneau latéral qui s'ouvre, et pouvoir refermer au même endroit
//  qu'on ouvre. Collé au bord de gauche, juste en dessous de la barre
//  de navigation. Si on ouvre la barre latérale de la barre de
//  navigation, messenger se ferme, et inversement. »
//
//  QUATRE CHOSES QUI NE SE VÉRIFIENT QU'ICI, parce qu'il faut les DEUX
//  panneaux sur la même page : la géométrie du tiroir, le fait que la
//  bulle reste cliquable PAR-DESSUS lui, l'exclusion dans les deux
//  sens, et l'absence de boucle.
//
//  FAM n'est pas chargé : on le remplace par son balisage et SES
//  DÉCLARATIONS, recopiées mot pour mot du `fam.js` du fork le
//  11 octobre — y compris `min-width: 300px`, `width: 40%`,
//  `z-index: 99999` et sa fermeture en `bottom: -100%`, qui sont
//  précisément ce que notre feuille doit battre. Le `toggle` reproduit
//  le sien : il bascule `data-hidden`, et rien d'autre.
//  LA PAGE ÉTAIT RESTÉE À 390 DE LARGE depuis les contrôles de la
//  bannière. On la remet au bureau : une largeur oubliée fait mesurer
//  la mise en page mobile et rend tous les chiffres faux — c'est une
//  erreur déjà payée deux fois sur ce projet.
await p.setViewportSize({ width: 1280, height: 900 });
await p.waitForTimeout(200);

await p.evaluate(() => {
  const css = document.createElement("style");
  css.textContent =
    "#FAM{color:#333;font-size:13px;background:#FFF;border:1px solid #DDD;position:fixed;" +
    "height:70%;width:40%;min-height:400px;min-width:300px;right:3px;z-index:99999;" +
    "visibility:visible;opacity:1;bottom:35px;transition-property:top,right,bottom,left," +
    "height,width,margin,opacity,visibility;transition-duration:500ms}" +
    "#FAM[data-hidden=true]{visibility:hidden;opacity:0;bottom:-100%}" +
    "#FAM-button{color:#FFF;background:#39F;position:fixed;width:30px;height:30px;right:3px;" +
    "bottom:3px;cursor:pointer;z-index:99999;transition-property:right;" +
    "transition-duration:500ms}";
  document.head.appendChild(css);

  const tiroir = document.createElement("div");
  tiroir.id = "FAM";
  tiroir.dataset.hidden = "true";
  tiroir.innerHTML = '<div id="FAM-toolbar"><span class="FAM-maintitle">Tchat</span></div>' +
    '<div id="FAM-content"></div>';
  document.body.appendChild(tiroir);

  const b = document.createElement("a");
  b.id = "FAM-button";
  b.title = "Forumactif Messenger";
  b.innerHTML = '<i class="fa fa-comment"></i>';
  //  `FAM.toggle` : il ne fait que basculer `data-hidden`.
  b.addEventListener("click", () => {
    tiroir.dataset.hidden = tiroir.dataset.hidden === "true" ? "false" : "true";
  });
  document.body.appendChild(b);
});
//  L'observateur du module prend le bouton au vol et l'habille.
await p.waitForTimeout(250);
//  On part du panneau FERMÉ : il est resté ouvert des contrôles d'avant.
if (
  await p.evaluate(() =>
    document.querySelector(".wm-nav__logo")?.getAttribute("aria-expanded") === "true"
  )
) {
  await p.click(".wm-nav__logo");
  await p.waitForTimeout(300);
}

const etat = () =>
  p.evaluate(() => {
    const t = document.querySelector("#FAM");
    const b = document.querySelector("#FAM-button");
    const barre = document.querySelector("nav.wm-nav");
    const r = t.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    const nb = barre.getBoundingClientRect();
    //  CE QUE LE CLIC ATTEINT au centre de la bulle : si le tiroir
    //  passe par-dessus, on ne peut plus refermer là où on a ouvert.
    const sousLaSouris = document.elementFromPoint(
      Math.round(rb.left + rb.width / 2),
      Math.round(rb.top + rb.height / 2),
    );
    return {
      tchat: t.dataset.hidden === "false",
      panneau:
        document.querySelector(".wm-nav__logo")?.getAttribute("aria-expanded") === "true",
      x: Math.round(r.left),
      haut: Math.round(r.top),
      basDeLaBarre: Math.round(nb.bottom),
      sousLeBas: Math.round(innerHeight - r.bottom),
      l: Math.round(r.width),
      rang: getComputedStyle(t).zIndex,
      rangBulle: getComputedStyle(b).zIndex,
      bulleAtteignable: sousLaSouris !== null &&
        (sousLaSouris === b || b.contains(sousLaSouris)),
      bulleX: Math.round(rb.left),
      bulleBas: Math.round(innerHeight - rb.bottom),
    };
  });

const ferme = await etat();
dire("AU DÉPART, NI L'UN NI L'AUTRE", !ferme.tchat && !ferme.panneau, JSON.stringify(ferme));

//  1 · la bulle ouvre le tiroir, et sa géométrie
await p.click("#FAM-button");
await p.waitForTimeout(400);
const ouvert = await etat();
dire("LA BULLE OUVRE LE TIROIR", ouvert.tchat, JSON.stringify(ouvert));
dire(
  "il est collé au bord gauche",
  ouvert.x === 0,
  String(ouvert.x),
);
dire(
  "il part JUSTE SOUS la barre de navigation",
  ouvert.haut === ouvert.basDeLaBarre,
  JSON.stringify({ haut: ouvert.haut, barre: ouvert.basDeLaBarre }),
);
dire(
  "et il descend jusqu'en bas de l'écran",
  ouvert.sousLeBas === 0,
  String(ouvert.sousLeBas),
);
//  560 depuis le 11 octobre au soir — « élargit le cadre complet ». Le
//  chiffre vit ici ET dans `outils/messenger.mjs`, qui mesure le dedans
//  du tiroir ; c'est le harnais du messenger qui en est le propriétaire,
//  celui-ci ne vérifie que la place du panneau dans la page.
dire(
  "560 de large, et pas les 40 % de FAM",
  ouvert.l === 560,
  String(ouvert.l),
);
dire(
  "il passe SOUS la barre en rang, pas par-dessus",
  ouvert.rang === "60",
  ouvert.rang,
);
//  ── CE QUE CE CONTRÔLE-LÀ GARDE ───────────────────────────────────
//
//  La bulle est à (16, bas−16), donc DANS le tiroir, qui est collé au
//  bord sur toute la hauteur. Si elle passait dessous, il faudrait
//  chercher ailleurs de quoi refermer — alors que la demande est de
//  « refermer au même endroit qu'on ouvre ».
dire(
  "LA BULLE RESTE ATTEIGNABLE PAR-DESSUS LE TIROIR",
  ouvert.bulleAtteignable && Number(ouvert.rangBulle) > Number(ouvert.rang),
  JSON.stringify({
    atteignable: ouvert.bulleAtteignable,
    bulle: ouvert.rangBulle,
    tiroir: ouvert.rang,
  }),
);
//  ── ELLE A BOUGÉ, ET C'EST VOULU ─────────────────────────────────
//
//  Cette mesure attendait (16, bas−16) : la bulle immobile, le tiroir
//  s'ouvrant par-dessus elle. Elle datait d'avant le 11 octobre.
//
//  `15-messenger.css` § 945 la déplace maintenant à la volée —
//  `left: calc(min(560px, 100vw − 32px) + 16px)` — avec sa raison
//  écrite juste au-dessus : « il flotte sur la liste des messages,
//  jamais sur les commandes ». 576 est exactement ce que ce calcul
//  donne, et le relevé disait donc la vérité pendant que la mesure
//  disait le contraire.
//
//  CE QU'ON MESURE MAINTENANT, parce que c'est ce qui compte : qu'elle
//  se pose JUSTE À DROITE DU TIROIR, à la même distance du bord que
//  le tiroir du sien, et qu'elle reste à 16 du bas. Un nombre écrit en
//  dur redeviendrait faux le jour où le tiroir changera de largeur —
//  et c'est précisément ce qui vient d'arriver.
dire(
  "et elle se pose juste à droite du tiroir, toujours à 16 du bas",
  ouvert.bulleX === ouvert.l + 16 && ouvert.bulleBas === 16,
  JSON.stringify({ x: ouvert.bulleX, tiroir: ouvert.l, bas: ouvert.bulleBas }),
);

//  2 · le même geste au même endroit referme
await p.click("#FAM-button");
await p.waitForTimeout(400);
const referme = await etat();
dire("LE MÊME CLIC AU MÊME ENDROIT LE REFERME", !referme.tchat, JSON.stringify(referme));

//  3 · ouvrir le panneau latéral ferme le tchat
await p.click("#FAM-button");
await p.waitForTimeout(300);
await p.click(".wm-nav__logo");
await p.waitForTimeout(400);
const bascule1 = await etat();
dire(
  "OUVRIR LE PANNEAU FERME LE TCHAT",
  bascule1.panneau && !bascule1.tchat,
  JSON.stringify(bascule1),
);

//  4 · et l'inverse
await p.click("#FAM-button");
await p.waitForTimeout(400);
const bascule2 = await etat();
dire(
  "OUVRIR LE TCHAT FERME LE PANNEAU",
  bascule2.tchat && !bascule2.panneau,
  JSON.stringify(bascule2),
);

//  5 · PAS DE BOUCLE. Fermer l'un en cliquant son bouton rejoue
//  l'écouteur ; si la garde était un drapeau mal posé, les deux
//  finiraient fermés, ou l'un se rouvrirait. Dix allers-retours, et à
//  la fin il doit y en avoir EXACTEMENT un d'ouvert.
for (let i = 0; i < 5; i++) {
  await p.click(".wm-nav__logo");
  await p.waitForTimeout(120);
  await p.click("#FAM-button");
  await p.waitForTimeout(120);
}
await p.waitForTimeout(300);
const finBascules = await etat();
dire(
  "DIX BASCULES PLUS TARD, EXACTEMENT UN DES DEUX EST OUVERT",
  finBascules.tchat !== finBascules.panneau,
  JSON.stringify({ tchat: finBascules.tchat, panneau: finBascules.panneau }),
);

//  6 · À 390, LES DEUX PANNEAUX FONT LA MÊME CHOSE
//
//  CE QUE CE CONTRÔLE A CORRIGÉ CHEZ MOI. Une première version
//  mesurait la hauteur de la barre, parce que ce harnais la relevait à
//  236 et le tiroir à 96 : j'ai cru à un défaut. Le relevé venait d'une
//  page restée à 390 depuis les contrôles de la bannière, et mesurée
//  proprement, la barre fait exactement 56 de 1 280 à 600. En dessous
//  de 500 elle passe à 156 — mais le bloc `@media (max-width: 760px)`
//  a déjà pris le relais pour les deux panneaux.
//
//  On vérifie donc la VRAIE règle à cette largeur : les deux partent de
//  la même ligne et prennent tout l'écran. À 390,
//  un panneau latéral est un écran, pas un côté — et comme ils sont
//  exclusifs, un seul le couvre à la fois.
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(400);
const etroit = await p.evaluate(() => {
  const barre = document.querySelector("nav.wm-nav").getBoundingClientRect();
  const t = document.querySelector("#FAM").getBoundingClientRect();
  const pan = document.querySelector("#wm-panneau").getBoundingClientRect();
  return {
    hauteurBarre: Math.round(barre.height),
    tiroir: Math.round(t.top),
    panneau: Math.round(pan.top),
    toolbar: getComputedStyle(document.documentElement)
      .getPropertyValue("--wm-haut-toolbar").trim(),
    largeurTiroir: Math.round(t.width),
    largeurPanneau: Math.round(pan.width),
  };
});
dire(
  "À 390, LE TIROIR ET LE PANNEAU PARTENT DE LA MÊME LIGNE",
  etroit.tiroir === etroit.panneau,
  JSON.stringify(etroit),
);
//  ── CE QUE CETTE ASSERTION NE DOIT PAS MESURER ────────────────────
//
//  Première version : elle exigeait AUSSI `hauteurBarre > 56`, pour
//  dire « la barre a bien passé ses liens à la ligne ici ». Elle passait
//  dans le bac à sable et elle était FAUSSE comme test : le retour à la
//  ligne dépend de la largeur du texte, donc des polices installées. Un
//  coureur de CI n'a pas les mêmes qu'ici, les cinq liens peuvent tenir
//  sur une ligne, et le test tombe sur une machine où le code est juste.
//
//  DEPUIS LE 26 DÉCEMBRE, la barre tient sur une ligne de 56 à toute
//  largeur : elle ne dépend plus des polices. Les deux panneaux partent
//  donc de SON bas — partis de la toolbar, ils avaient leurs premières
//  lignes derrière elle.
dire(
  "et c'est le bas de la barre, sous la toolbar : rien n'est caché",
  etroit.tiroir === parseInt(etroit.toolbar, 10) + etroit.hauteurBarre,
  JSON.stringify({ haut: etroit.tiroir, toolbar: etroit.toolbar, barre: etroit.hauteurBarre }),
);
dire(
  "les deux prennent tout l'écran : à cette largeur, c'est un écran",
  etroit.largeurTiroir === 390 && etroit.largeurPanneau === 390,
  JSON.stringify({ tiroir: etroit.largeurTiroir, panneau: etroit.largeurPanneau }),
);

// ── le panneau de notifications ─────────────────────────────────────

/*  « Ça dépasse à droite quand le texte est trop long », « y'a une
    barre qui traîne », « elles sont trop collées », « le texte est
    affiché en plus gros », « améliore le bouton voir toutes les
    notifications », 30 octobre au soir.

    Le décor sert une notification volontairement interminable : sans
    elle, rien ne déborde et le contrôle ne mesurerait rien. Et il
    faut OUVRIR le panneau — Forumactif le montre par une classe sur
    `#fa_right`, et fermé il n'a aucune boîte à mesurer. */
await p.evaluate(() => {
  document.querySelector("#fa_right")?.classList.add("notification");
});

const notifs = await p.evaluate(() => {
  const liste = document.querySelector("#notif_list");
  if (liste === null) return null;
  const lignes = [...liste.querySelectorAll("li:not(.see_all)")];
  const voirTout = liste.querySelector("li.see_all");
  if (lignes.length < 2) return null;
  const r = (e) => e.getBoundingClientRect();
  const longue = lignes[0];
  return {
    combien: lignes.length,
    //  RIEN NE SORT DU PANNEAU PAR LA DROITE.
    deborde: Math.round(
      Math.max(0, ...lignes.map((l) => r(l).right - r(liste).right)),
    ),
    //  LA PLUS LONGUE TIENT SUR DEUX LIGNES, pas une ni quatre.
    lignesDuTexte: (() => {
      const t = longue.querySelector(".content") ??
        longue.querySelector(".contentText") ?? longue;
      const st = getComputedStyle(t);
      return {
        hauteur: Math.round(r(t).height),
        interligne: st.lineHeight,
        display: st.display,
        clamp: st.webkitLineClamp,
        overflow: st.overflow,
        lignes: Math.round(r(t).height / parseFloat(st.lineHeight)),
      };
    })(),
    //  PLUS DE FILET ENTRE DEUX LIGNES — « la barre qui traîne » —
    //  mais de l'espace à la place.
    //  LE FILET ENTRE DEUX LIGNES EST UN `::before`, pas une bordure :
    //  il doit aller d'un bord à l'autre de la liste, donc il déborde
    //  du rembourrage de la ligne par deux marges négatives, ce qu'une
    //  bordure ne sait pas faire. On mesure donc le pseudo.
    filetEntre: (() => {
      const st = getComputedStyle(lignes[1], "::before");
      if (st.content === "none") return null;
      return {
        epaisseur: Math.round(parseFloat(st.height)),
        //  ET IL VA JUSQU'AUX BORDS : plus large que la ligne elle-même.
        pleineLargeur: parseFloat(st.width) >=
          lignes[1].getBoundingClientRect().width,
        teinte: st.backgroundColor,
      };
    })(),
    //  LE TEXTE NE DÉBORDE PAS DE LA LISTE. ModernBB pose
    //  `width: 27em` sur `.contentText` — 345 px dans une ligne de
    //  302, mesuré, 58 dehors. Il est maintenant un élément de
    //  rangée et prend ce qui reste.
    texteDansLaBoite: (() => {
      const t = lignes[0].querySelector(".contentText");
      if (t === null) return null;
      return Math.round(t.getBoundingClientRect().right) <=
        Math.round(liste.getBoundingClientRect().right);
    })(),
    //  ET LA CROIX EST AU MILIEU DE LA PREMIÈRE LIGNE DE TEXTE, pas
    //  posée en absolu six pixels plus bas.
    croixSurLaLigne: (() => {
      const t = lignes[0].querySelector(".contentText");
      const x = lignes[0].querySelector("a.delete");
      if (t === null || x === null) return null;
      const rt = t.getBoundingClientRect();
      const rx = x.getBoundingClientRect();
      const ligneUne = rt.top +
        parseFloat(getComputedStyle(t).lineHeight) / 2;
      return Math.abs((rx.top + rx.height / 2) - ligneUne) <= 2;
    })(),
    //  ET PAS DE FILET AU-DESSUS DU BOUTON DU BAS, qui est déjà détaché.
    filetAvantLeBouton: voirTout === null
      ? null
      : getComputedStyle(voirTout, "::before").content !== "none",
    ecartEntre: Math.round(r(lignes[1]).top - r(lignes[0]).bottom),
    //  LE TEXTE A RAPETISSÉ.
    taille: parseFloat(getComputedStyle(lignes[0]).fontSize),
    //  ── CE QUE LE FORUM SERT VRAIMENT, relevé le 31 octobre ────
    //
    //  LE NON-LU EST UN POINT ROUGE, PAS UN FOND.
    nonLuSansFond: getComputedStyle(lignes[0]).backgroundColor === "rgba(0, 0, 0, 0)",
    point: (() => {
      const st = getComputedStyle(lignes[0], "::after");
      const lu = getComputedStyle(lignes[1], "::after");
      const m = (st.backgroundColor.match(/\d+/g) || []).map(Number);
      return {
        surLeNonLu: st.content !== "none" && m.length >= 3 && m[0] > m[1] + 40,
        pasSurLeLu: lu.content === "none",
        rond: st.borderTopLeftRadius === "999px",
      };
    })(),
    //  LA BARRE QUI TRAÎNE EST UN VRAI `<hr>`, un par notification.
    hrCache: [...liste.querySelectorAll("hr")]
      .every((h) => getComputedStyle(h).display === "none"),
    //  LA DATE NE S'AFFICHE PLUS.
    dateCachee: [...liste.querySelectorAll(".contentTime")]
      .every((d) => getComputedStyle(d).display === "none"),
    //  ET LA SUPPRESSION SE MONTRE AU SURVOL, sans jamais quitter
    //  l'arbre : `opacity`, pas `display`.
    suppression: (() => {
      const a = lignes[0].querySelector("a.delete");
      if (a === null) return null;
      const st = getComputedStyle(a);
      return {
        presente: st.display !== "none" && st.visibility !== "hidden",
        //  VISIBLE SANS SURVOL depuis le 31 au soir : une action qui
        //  n'apparaît qu'au survol n'existe pas pour qui ne survole
        //  pas. Elle se fait discrète par sa teinte, pas par son
        //  absence.
        toujoursVisible: Number(st.opacity) === 1,
        //  ET À GAUCHE, loin du point rouge du non-lu qui est à droite :
        //  les deux se chevauchaient.
        aGauche: Math.round(a.getBoundingClientRect().left) <
          Math.round(lignes[0].getBoundingClientRect().left) +
            Math.round(lignes[0].getBoundingClientRect().width / 2),
        cible: Math.round(a.getBoundingClientRect().width),
        //  ET SON FOND N'EST ROGNÉ PAR AUCUN ANCÊTRE. « Au survol,
        //  le haut du fond de la croix est coupé » : on remonte la
        //  chaîne jusqu'à la ligne en intersectant les boîtes de
        //  ceux qui coupent, et on exige que la croix tienne
        //  entière dedans. Lire `overflow` aurait relu la règle ;
        //  ceci mesure ce qu'on en voit.
        entiere: (() => {
          const b = a.getBoundingClientRect();
          let h = -1e9, bas = 1e9, e = a.parentElement;
          const li = a.closest("li");
          while (e !== null) {
            if (getComputedStyle(e).overflow !== "visible") {
              const q = e.getBoundingClientRect();
              h = Math.max(h, q.top);
              bas = Math.min(bas, q.bottom);
            }
            if (e === li) break;
            e = e.parentElement;
          }
          return Math.round(b.top) >= Math.round(h) &&
            Math.round(b.bottom) <= Math.round(bas);
        })(),
      };
    })(),
    //  ET « VOIR TOUTES LES NOTIFICATIONS » EST UN BOUTON.
    bouton: voirTout === null ? null : (() => {
      const a = voirTout.querySelector("a");
      return {
        hauteur: Math.round(r(a).height),
        plein: getComputedStyle(a).backgroundColor !== "rgba(0, 0, 0, 0)",
        centre: getComputedStyle(voirTout).textAlign === "center",
        separe: parseFloat(getComputedStyle(voirTout).borderTopWidth) >= 1,
        //  LE TEXTE EST CENTRÉ DANS LA HAUTEUR DU BOUTON. « Un
        //  espace trop grand en dessous » : le `min-height` de 44
        //  ajoute trois pixels à des parties qui en font 41, et dans
        //  une boîte en bloc ils tombent tous en bas.
        //
        //  On mesure le TEXTE lui-même, par un `Range` : un nœud de
        //  texte n'a pas de boîte, et comparer des rembourrages
        //  n'aurait rien dit de ce qu'on voit.
        decalageDuTexte: (() => {
          const plage = document.createRange();
          plage.selectNodeContents(a);
          const rt = plage.getBoundingClientRect();
          const ra = r(a);
          return Math.round(
            (rt.top - ra.top) - (ra.bottom - rt.bottom),
          );
        })(),
      };
    })(),
  };
});

dire(
  "une notification trop longue passe sur deux lignes au lieu de déborder",
  notifs !== null && notifs.deborde <= 0 && notifs.lignesDuTexte.lignes === 2,
  JSON.stringify(notifs),
);

dire(
  "un filet complet entre deux notifications, et le texte assez grand pour se lire",
  //  Les deux sont des retours en arrière assumés : le filet avait
  //  été retiré (« deux blocs séparés n'ont pas besoin qu'on dise où
  //  l'un finit ») et le texte posé à 10. À l'usage, les blocs se
  //  touchaient et le texte était trop petit.
  notifs !== null && notifs.filetEntre !== null &&
    notifs.filetEntre.epaisseur === 1 && notifs.filetEntre.pleineLargeur &&
    notifs.filetAvantLeBouton === false &&
    notifs.taille >= 11.5 &&
    notifs.texteDansLaBoite === true && notifs.croixSurLaLigne === true &&
    notifs.suppression?.entiere === true,
  JSON.stringify(notifs),
);

dire(
  "le non-lu est un point rouge, pas un fond, et le `<hr>` a disparu",
  notifs !== null && notifs.nonLuSansFond && notifs.point.surLeNonLu &&
    notifs.point.pasSurLeLu && notifs.point.rond && notifs.hrCache,
  JSON.stringify({ fond: notifs?.nonLuSansFond, point: notifs?.point, hr: notifs?.hrCache }),
);

dire(
  "la date ne s'affiche plus, et la suppression se voit, à gauche",
  notifs !== null && notifs.dateCachee && notifs.suppression !== null &&
    notifs.suppression.presente && notifs.suppression.toujoursVisible &&
    notifs.suppression.aGauche && notifs.suppression.cible >= 20,
  JSON.stringify({ date: notifs?.dateCachee, suppression: notifs?.suppression }),
);

dire(
  "« voir toutes les notifications » est un vrai bouton, séparé de la liste",
  notifs !== null && notifs.bouton !== null && notifs.bouton.plein &&
    notifs.bouton.centre && notifs.bouton.separe &&
    notifs.bouton.hauteur >= 40 &&
    Math.abs(notifs.bouton.decalageDuTexte) <= 1,
  JSON.stringify(notifs?.bouton),
);

//  ── LA PHRASE DE LIAISON D'UNE NOTIFICATION ───────────────────────
//
//  « La date, ne pas la mettre en vrai, ni le "a écrit un message" »,
//  31 octobre. La date est partie en CSS ; la phrase est un nœud de
//  texte nu, qu'aucune feuille ne sait retirer.
//
//  Ce qu'on vérifie, c'est que la règle est STRUCTURELLE et pas
//  lexicale : la ligne faite de trois nœuds — lien, texte, lien —
//  perd son texte du milieu, et celle d'un seul morceau n'est pas
//  touchée. Une liste de phrases françaises à couper serait la même
//  faute que les trois classes inventées.
const phrases = await p.evaluate(() => {
  const lignes = [...document.querySelectorAll("#notif_list li .contentText")];
  return lignes.map((e) => {
    const etui = e.querySelector(".wm-notifs__liaison");
    return {
      enveloppee: etui !== null,
      phrase: etui === null ? null : etui.textContent.replace(/\s+/g, " "),
      //  ELLE SE FAIT DISCRÈTE PAR SA TEINTE, et c'est tout l'objet :
      //  elle doit être plus pâle que les deux noms qui l'entourent.
      palie: etui === null ? null : getComputedStyle(etui).color !== getComputedStyle(e).color,
      texte: e.textContent.replace(/\s+/g, " ").trim(),
    };
  });
});

dire(
  "la phrase de liaison reste lisible mais s'efface, et l'autre notification n'est pas touchée",
  //  Retour en arrière assumé : elle était remplacée par un point
  //  médian, et « du coup la notification ne veut plus rien dire ».
  //  La demande visait le bruit, pas le sens.
  phrases.length >= 2 &&
    phrases[0].enveloppee && phrases[0].palie &&
    /a ecrit un message/i.test(phrases[0].phrase) &&
    /a ecrit un message/i.test(phrases[0].texte) &&
    phrases[1].enveloppee === false &&
    phrases[1].texte.startsWith("Felicitations"),
  JSON.stringify(phrases),
);

// ── « SUGGÉRER UNE AMÉLIORATION » : LA LIGNE DU PIED ──────────────
//
//  24 décembre, placements validés sur aperçu. Le 25 : « en pied de
//  page, c'est très bien. Enlève juste celui de la barre de navigation. »
await p.evaluate(() => {
  const voie = (s) => {
    const n = s.match(/-?\d*\.?\d+(?:e-?\d+)?/g)?.map(Number) ?? [];
    if (n.length < 3) return null;
    const srgb = /^color\(/.test(s);
    const a = s.includes("/") ? (n[3] ?? 1) : (n.length > 3 ? n[3] : 1);
    return { rgb: srgb ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3), alpha: a };
  };
  const f = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = (c) => 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  const sur = (d, b, a) => d.map((v, i) => v * a + b[i] * (1 - a));
  const fond = (el) => {
    const pile = [];
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const c = voie(getComputedStyle(n).backgroundColor);
      if (c && c.alpha > 0) pile.push(c);
    }
    let base = [255, 255, 255];
    for (const c of pile.reverse()) base = sur(c.rgb, base, c.alpha);
    return base;
  };
  globalThis.__contraste = (el) => {
    const t = voie(getComputedStyle(el).color);
    const b = fond(el);
    const d = sur(t.rgb, b, t.alpha);
    const [x, y] = [lum(d), lum(b)].sort((m, n) => n - m);
    return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
  };
  globalThis.__suggestion = () => {
    const li = document.querySelector("#page-footer .footerbar-system > li.wm-pied-suggestion");
    const lien = li?.querySelector("a.wm-pied-suggestion__lien");
    const parent = li?.parentElement;
    return {
      dansLaBarre: document.querySelectorAll(
        'nav.wm-nav a[href="/t997-faq-suggestions"], nav.wm-nav .wm-nav__suggestion',
      ).length,
      compteArrive: (document.querySelector(".wm-nav__droite")?.childElementCount ?? 0) > 0,
      lignes: document.querySelectorAll("li.wm-pied-suggestion").length,
      enTete: li !== null && li !== undefined && parent.firstElementChild === li,
      lienHref: lien?.getAttribute("href") ?? null,
      question: li?.querySelector(".wm-pied-suggestion__question")?.textContent ?? null,
      //  CONTRE LA BOÎTE DE CONTENU de la liste : sa marge intérieure
      //  n'est pas à nous, et la ligne doit remplir ce qui reste.
      toutLeLarge: li && parent
        ? Math.abs(
          li.getBoundingClientRect().width -
            (parent.clientWidth - parseFloat(getComputedStyle(parent).paddingLeft) -
              parseFloat(getComputedStyle(parent).paddingRight)),
        ) <= 1
        : false,
      contrasteQuestion: li
        ? globalThis.__contraste(li.querySelector(".wm-pied-suggestion__question"))
        : null,
      contrasteLien: lien ? globalThis.__contraste(lien) : null,
    };
  };
});

await p.setViewportSize({ width: 1280, height: 900 });
await p.waitForTimeout(150);
const bureau = await p.evaluate(() => globalThis.__suggestion());
dire(
  "PAS DE PASTILLE « SUGGÉRER » DANS LA BARRE DU HAUT, et le compte y arrive toujours",
  bureau.dansLaBarre === 0 && bureau.compteArrive,
  JSON.stringify(bureau),
);
dire(
  "la ligne du pied est posée une fois, en tête, sur toute la largeur, vers le sujet 997",
  bureau.lignes === 1 && bureau.enTete && bureau.toutLeLarge &&
    bureau.lienHref === "/t997-faq-suggestions" &&
    bureau.question === "Une idée pour améliorer le forum ?",
  JSON.stringify(bureau),
);
dire(
  "la ligne du pied se lit en clair",
  Math.min(bureau.contrasteQuestion, bureau.contrasteLien) >= 4.5,
  JSON.stringify([bureau.contrasteQuestion, bureau.contrasteLien]),
);
await p.evaluate(() => document.body.classList.add("wm-sombre"));
await p.waitForTimeout(150);
const sombre = await p.evaluate(() => globalThis.__suggestion());
await p.evaluate(() => document.body.classList.remove("wm-sombre"));
dire(
  "ET EN SOMBRE : le pied s'inverse avec l'encre, la ligne le suit",
  Math.min(sombre.contrasteQuestion, sombre.contrasteLien) >= 4.5,
  JSON.stringify([sombre.contrasteQuestion, sombre.contrasteLien]),
);

//  ── LE CARNET À RELIER (30 décembre) ──────────────────────────────
//
//  Le bouton « Mon carnet » à côté du nom, sa pastille « à relier », le
//  bandeau de l'accueil et sa fermeture. « Validé » se demande à la base
//  (`carte_dresseur`) ; un carnet déjà relié sur ce navigateur ne
//  demande rien.
async function monterLeRappel({ cle = true, relie = false, ferme = null, largeur = 1280 } = {}) {
  const ctx = await nav.newContext({ viewport: { width: largeur, height: 900 } });
  const q = await ctx.newPage();
  const lus = { profil: 0 };
  await q.route("**/*", (r) => {
    const u = r.request().url();
    if (u.endsWith("/data/navigation.json")) {
      return r.fulfill({ contentType: "application/json", body: readFileSync(R + "data/navigation.json", "utf8") });
    }
    if (u.endsWith("/js/wild-mystery.js")) {
      return r.fulfill({ contentType: "text/javascript", body: readFileSync(R + "js/wild-mystery.js", "utf8") });
    }
    for (const f of ["monomer.js", "switcheroo.js"]) {
      if (u.endsWith("/" + f)) return r.fulfill({ contentType: "text/javascript", body: switcheroo[f] });
    }
    if (u.endsWith("/data/supabase.json")) {
      return r.fulfill({ contentType: "application/json", body: JSON.stringify({ url: "https://base.test", clePubliable: "publique" }) });
    }
    if (u.endsWith("/rest/v1/rpc/carte_dresseur")) {
      lus.profil += 1;
      return r.fulfill({ contentType: "application/json", body: JSON.stringify(cle ? { forumUserId: 4, pseudo: "Compte de test" } : null) });
    }
    if (u.includes("base.test")) return r.fulfill({ contentType: "application/json", body: "null" });
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: page });
  });
  await q.addInitScript(({ relie, ferme }) => {
    if (relie) localStorage.setItem("wm.carnet.laissez", JSON.stringify({ jeton: "j", rafraichir: "r", expireLe: 4e12 }));
    if (ferme !== null) localStorage.setItem("wm.carnet.rappel-ferme", String(ferme));
  }, { relie, ferme });
  await q.goto("http://wild-mystery.test/");
  await q.evaluate(() => {
    globalThis._userdata = { session_logged_in: 1, user_id: 4, username: "Compte de test" };
  });
  await q.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await q.waitForTimeout(700);
  const vu = await q.evaluate(() => {
    const b = document.querySelector(".wm-nav__carnet");
    const pastille = document.querySelector(".wm-nav__carnet-pastille");
    const nom = document.querySelector(".wm-nav__compte");
    return {
      bouton: b === null ? null : { href: b.getAttribute("href"), mot: b.querySelector(".wm-nav__carnet-mot")?.textContent },
      avantLeNom: b !== null && nom !== null && (b.compareDocumentPosition(nom) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      pastille: pastille === null ? null : getComputedStyle(pastille).display,
      motVisible: b === null ? null : getComputedStyle(b.querySelector(".wm-nav__carnet-mot")).display,
      bandeau: document.querySelectorAll(".wm-rappel-carnet").length,
      liens: [...document.querySelectorAll(".wm-rappel-carnet a")].map((a) => a.getAttribute("href")),
      deborde: document.documentElement.scrollWidth > innerWidth + 1,
    };
  });
  return { ctx, q, vu, lus };
}

{
  const { ctx, q, vu, lus } = await monterLeRappel();
  dire(
    "LE CARNET A SON BOUTON DANS LA BARRE, AVANT LE NOM",
    vu.bouton?.href === "/h17-mon-carnet" && vu.bouton?.mot === "Mon carnet" && vu.avantLeNom,
    JSON.stringify(vu.bouton),
  );
  dire("VALIDÉ, PAS RELIÉ : la pastille « à relier » s'allume", vu.pastille !== "none", vu.pastille ?? "");
  dire(
    "ET LE BANDEAU DIT LA DERNIÈRE ÉTAPE, avec le carnet et le tuto",
    vu.bandeau === 1 && vu.liens[0] === "/h17-mon-carnet" && vu.liens[1] === "/h1-par-ou-commencer#carnet",
    JSON.stringify(vu.liens),
  );
  dire("LA BASE N'EST INTERROGÉE QU'UNE FOIS", lus.profil === 1, String(lus.profil));
  await q.click(".wm-rappel-carnet__fermer");
  const apres = await q.evaluate(() => ({
    bandeau: document.querySelectorAll(".wm-rappel-carnet").length,
    ferme: localStorage.getItem("wm.carnet.rappel-ferme") !== null,
    pastille: getComputedStyle(document.querySelector(".wm-nav__carnet-pastille")).display,
  }));
  dire("LA CROIX FERME LE BANDEAU ET S'EN SOUVIENT, la pastille reste", apres.bandeau === 0 && apres.ferme && apres.pastille !== "none", JSON.stringify(apres));
  await ctx.close();
}
{
  const { ctx, vu, lus } = await monterLeRappel({ relie: true });
  dire("RELIÉ SUR CE NAVIGATEUR : ni pastille, ni bandeau, ni question à la base", vu.pastille === "none" && vu.bandeau === 0 && lus.profil === 0, JSON.stringify([vu.pastille, vu.bandeau, lus.profil]));
  await ctx.close();
}
{
  const { ctx, vu } = await monterLeRappel({ cle: false });
  dire("PAS ENCORE VALIDÉ : on ne rappelle pas une étape impossible", vu.pastille === "none" && vu.bandeau === 0, JSON.stringify([vu.pastille, vu.bandeau]));
  await ctx.close();
}
{
  const { ctx, vu } = await monterLeRappel({ ferme: Date.now() - 60_000 });
  dire("FERMÉ IL Y A UNE MINUTE : pas de bandeau, mais la pastille", vu.bandeau === 0 && vu.pastille !== "none", JSON.stringify([vu.bandeau, vu.pastille]));
  await ctx.close();
}
{
  const { ctx, q, vu } = await monterLeRappel({ largeur: 390 });
  const point = await q.evaluate(() => {
    const e = document.querySelector('.wm-bas__entree[data-wm-bas="carnet"]');
    return { bouton: getComputedStyle(document.querySelector(".wm-nav__carnet")).display, point: e === null ? null : getComputedStyle(e, "::after").content };
  });
  dire("AU TÉLÉPHONE : le carnet de la barre du bas porte le point, le bouton du haut s'efface, rien ne déborde", point.bouton === "none" && point.point === '""' && !vu.deborde, JSON.stringify(point));
  if (Deno.args.includes("--photo")) {
    await q.screenshot({ path: "rappel-tel.png" });
    console.log("photo : rappel-tel.png");
  }
  await ctx.close();
}
if (Deno.args.includes("--photo")) {
  const { ctx, q } = await monterLeRappel();
  await q.screenshot({ path: "rappel-bureau.png", clip: { x: 0, y: 0, width: 1280, height: 420 } });
  console.log("photo : rappel-bureau.png");
  await ctx.close();
}

//  Une photo de la barre, pour l'œil : `--photo`.
if (Deno.args.includes("--photo")) {
  //  Le harnais finit ses mesures à 390 : on revient à la largeur de
  //  bureau avant de photographier, sinon c'est le menu replié.
  await p.setViewportSize({ width: 1384, height: 400 });
  await p.waitForTimeout(120);
  const ou = await p.evaluate(() => {
    const b = document.querySelector("nav.wm-nav").getBoundingClientRect();
    return { x: 0, y: Math.round(b.top), width: 1384, height: Math.round(b.height) };
  });
  await p.screenshot({ path: "barre.png", clip: ou });
  console.log("photo : barre.png");
}

await nav.close();
if (soucis.length > 0) { for (const x of soucis) console.log("  · " + x); }
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
process.exit(soucis.length === 0 ? 0 : 1);
