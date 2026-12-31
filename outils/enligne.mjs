// ════════════════════════════════════════════════════════════════════
//  outils/enligne.mjs — « Qui est en ligne ? » dans un vrai navigateur.
//
//  CE QUE CE HARNAIS REGARDE :
//
//    · les trois chiffres sont lus par POSITION et pas par phrase —
//      on sert donc la même page en anglais, et elle doit donner les
//      mêmes nombres ;
//    · les milliers à la française se lisent (« 3 214 », avec une
//      espace insécable, et pas 3) ;
//    · les deux listes de connectés se remplissent quand Forumactif
//      les sert, et disent « personne » quand il ne les sert pas —
//      c'est le cas de Wild Mystery aujourd'hui, l'option n'est pas
//      cochée ;
//    · la carte du groupe prend la couleur de SON groupe, et un groupe
//      encore vide ne donne pas de carte creuse ;
//    · rien ne déborde, à 1 440 comme à 390.
//
//  LE DÉCOR REPRODUIT `.statistics` TEL QUE MODERNBB LE SERT, relevé
//  sur le forum le 8 octobre, balisage et libellés compris.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;

/** `.statistics`, mot pour mot. Les nombres passent en paramètre pour
 *  qu'on puisse servir « 3 214 » avec son espace insécable. */
const statistiques = (messages, membres, dernier) => `
<div class="statistics"><div class="wrap">
  <div class="statistics-item">Nos membres ont posté un total de <strong>${messages}</strong> messages</div>
  <div class="statistics-item">Nous avons <strong>${membres}</strong> membres enregistrés</div>
  <div class="statistics-item">L'utilisateur enregistré le plus récent est <strong><a href="/u4"><span class="group-4 usr_grp_clr" style="color:#B56A45"><strong>${dernier}</strong></span></a></strong></div>
</div></div>`;

/** Le bloc que Forumactif sert QUAND l'option est cochée. Il ne l'est
 *  pas sur Wild Mystery : ce balisage est celui d'un forum ModernBB
 *  ordinaire, et c'est pour ça que le module cherche large. */
const enLigne = `
<div id="onlinelist">
  <p>Il y a en tout <strong>3</strong> utilisateurs en ligne</p>
  <a href="/u3" class="group-2 usr_grp_clr">Maître du Jeu</a>,
  <a href="/u1">Arceus</a>,
  <a href="/u4">Compte de test</a>
</div>
<div id="onlinelist_24h">
  <a href="/u3">Maître du Jeu</a>, <a href="/u7">Lyra</a>
</div>`;

/** Le bloc de `templates/index_body.nouveau.html`, tel que Forumactif
 *  le sert une fois les balises nommées posées. C'est LA SOURCE : le
 *  panneau doit se mettre à sa place, et le retirer. */
const source = `
<div class="block wm-qeel" id="wm-qeel">
  <div class="h3"><a href="/viewonline" rel="nofollow">Qui est en ligne ?</a></div>
  <div id="wm-qeel-maintenant">
    <!-- LES TROIS FAÇONS dont Forumactif écrit la couleur d'un groupe,
         relevées sur des forums ModernBB : sur le lien, sur un span
         DEDANS, et sur un span qui ENVELOPPE le lien. Le module doit
         les lire toutes les trois. Et « Compte de test » n'a pas de
         groupe : il ne doit pas hériter d'une couleur. -->
    <a href="/u3" class="group-2 usr_grp_clr" style="color:#B56A45">Maître du Jeu</a>,
    <span class="group-1 usr_grp_clr" style="color:#c7a008"><a href="/u1">Arceus</a></span>,
    <a href="/u5"><span class="group-3 usr_grp_clr" style="color:#4f7a4f">Ines Kervadec</span></a>,
    <a href="/u4">Compte de test</a>
  </div>
  <!-- LES TROIS CHIFFRES, dans les balises du gabarit. Les variables de
       Forumactif rendent des PHRASES, pas des nombres : on sert donc
       la phrase telle qu'elle arrive, balise forte comprise. -->
  <div id="wm-qeel-chiffres" style="display:none">
    <div id="wm-qeel-messages">Nos membres ont posté un total de <strong>1&nbsp;204</strong> messages</div>
    <div id="wm-qeel-membres">Nous avons <strong>42</strong> membres enregistrés</div>
    <div id="wm-qeel-dernier">L'utilisateur enregistré le plus récent est <strong><a href="/u9">Ines Kervadec</a></strong></div>
  </div>
  <div id="wm-qeel-24h">
    <a href="/u3">Maître du Jeu</a>, <a href="/u7">Lyra</a>
  </div>
</div>
`;

/** Une catégorie, telle que `index_box` la sert. Sortie de `page` pour
 *  qu'on puisse servir un index qui n'en a aucune. */
const categorie = `
<div class="forabg"><ul class="topiclist"><li class="header"><dl class="icon">
  <dd class="dterm"><div class="table-title"><h2>Une catégorie</h2></div></dd>
</dl></li></ul></div>`;

const page = (stats, liste, cats = categorie) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>body{margin:0;font-size:10px;background:var(--wm-fond-page)}#page-body{padding:24px}</style>
</head><body id="modernbb"><div id="page-body">
${cats}
${liste}
${stats}
</div></body></html>`;

const nav = await ouvrirChromium(chromium);
const soucis = [];
const dire = (nom, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "DÉFAUT"} ${nom}${detail ? " — " + detail : ""}`);
  if (!ok) soucis.push(nom + (detail ? " — " + detail : ""));
};

/** Ouvre une page avec le décor voulu et le paquet dessus. */
async function ouvrir(corps, groupes) {
  const p = await nav.newPage({ viewport: { width: 1440, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const u = r.request().url();
    if (u.endsWith("/data/groupes.json")) {
      return groupes === null
        ? r.fulfill({ status: 503, body: "" })
        : r.fulfill({ contentType: "application/json", body: JSON.stringify(groupes) });
    }
    //  LE SWITCHEROO EST SERVI VIDE. Depuis le 31 octobre il se charge
    //  aussi pour une visiteuse déconnectée, donc ces deux scripts
    //  partent sur toutes les pages. Sans route, le serveur du harnais
    //  rendait la page HTML en réponse et le navigateur essayait de
    //  l'exécuter : « Unexpected token < ». Seul `navigation.mjs`
    //  charge le vrai switcheroo, depuis sa source.
    if (/(monomer|switcheroo)\.js/.test(u)) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u.endsWith("/js/wild-mystery.js")) {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/wild-mystery.js", "utf8"),
      });
    }
    //  ── LES IMAGES DU DÉPÔT SONT SERVIES POUR DE VRAI ──────────────
    //
    //  Le 18 novembre, en voulant placer le Sabelette : son `<img>`
    //  est en `height: auto`, et sans image le navigateur lui donne
    //  une hauteur de ZÉRO. Toutes les mesures de position tombaient
    //  donc sur son bord haut, et l'essai mesurait un rectangle plat.
    //
    //  Les six vignettes de groupe et le Sabelette sont dans le dépôt :
    //  on les sert depuis le disque, et la géométrie devient vraie.
    if (/\/assets\/.+\.(png|jpg|gif)$/.test(u)) {
      try {
        return r.fulfill({
          contentType: u.endsWith(".png") ? "image/png" : "image/jpeg",
          body: readFileSync(R + u.replace(/^\//, "")),
        });
      } catch {
        return r.fulfill({ status: 404, body: "" });
      }
    }
    if (u.endsWith("/data/carte.json") || u.endsWith("/data/navigation.json")) {
      return r.fulfill({ status: 404, body: "" });
    }
    //  ── LA PAGE DE PROFIL DU DERNIER ARRIVÉ ──────────────────────
    //
    //  « Le rond à côté c'est pour afficher son avatar. » Forumactif
    //  ne le sert nulle part sur l'index : le module va le lire ici.
    //  On sert donc une page de profil TELLE QU'ELLE EST — avec son
    //  drapeau, son icône de rang et sa pub, pour que le choix de la
    //  bonne image soit vraiment exercé.
    if (/\/u\d+$/.test(u)) {
      return r.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<!doctype html><html><body>
          <img src="/images/flags/fr.png" width="16" height="11">
          <img src="/pub/728.jpg" width="728" height="90">
          <div class="avatar-profile"><img src="https://i.servimg.com/u/f11/20/12/34/visage.png" width="200" height="320"></div>
          <img src="/images/rangs/mj.png" width="60" height="20">
        </body></html>`,
      });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: corps });
  });
  await p.goto("http://wild-mystery.test/");
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(500);
  return p;
}

const GROUPES = JSON.parse(readFileSync(R + "data/groupes.json", "utf8"));

// ── 1 · le cas du forum réel : l'option n'est pas cochée ────────────
const p = await ouvrir(page(statistiques("436", "3", "Compte de test"), ""), GROUPES);

const pose = await p.evaluate(() => {
  const b = document.querySelector(".wm-enligne");
  if (b === null) return null;
  return {
    titre: b.querySelector(".wm-enligne__titre")?.textContent.trim(),
    colonnes: b.querySelectorAll(".wm-enligne__colonne").length,
    compteurs: [...b.querySelectorAll(".wm-enligne__compteur")].map((c) => ({
      n: c.querySelector(".wm-enligne__compteur-n").textContent.trim(),
      mot: c.querySelector(".wm-enligne__compteur-mot").textContent.trim(),
    })),
    arrive: b.querySelector(".wm-enligne__arrive-nom")?.textContent.trim(),
    arriveUrl: b.querySelector(".wm-enligne__arrive-nom")?.getAttribute("href"),
    //  SA COULEUR DE GROUPE (3 décembre). On lit le style CALCULÉ :
    //  c'est ce que l'œil voit, et c'est la seule façon de dire que
    //  le nom n'est pas resté à l'encre du forum.
    arriveCouleur: (() => {
      const a = b.querySelector(".wm-enligne__arrive-nom");
      return a === null ? null : getComputedStyle(a).color;
    })(),
    personne: [...b.querySelectorAll(".wm-enligne__personne")].length,
    //  Il se range APRÈS la dernière catégorie.
    apresLesForums: b.previousElementSibling?.classList.contains("forabg") === true ||
      [...document.querySelectorAll(".forabg")].every((f) =>
        f.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
      ),
  };
});
dire("LE BLOC EST POSÉ", pose !== null, JSON.stringify(pose));
dire(
  "il a son titre et ses trois colonnes",
  pose?.titre === "Qui est en ligne ?" && pose?.colonnes === 3,
);
dire("et il se range après les forums", pose?.apresLesForums === true);
dire(
  "LES DEUX COMPTEURS SONT LUS DANS LA PAGE",
  pose?.compteurs[0]?.n === "436" && pose?.compteurs[0]?.mot === "messages" &&
    pose?.compteurs[1]?.n === "3" && pose?.compteurs[1]?.mot === "membres",
  JSON.stringify(pose?.compteurs),
);
dire(
  "le dernier arrivé aussi, avec l'adresse de son profil",
  pose?.arrive === "Compte de test" && pose?.arriveUrl === "/u4",
  JSON.stringify({ n: pose?.arrive, u: pose?.arriveUrl }),
);
//  « Si la personne est validée : lui attribuer la couleur de son
//  groupe et pas laisser le texte en noir. » Le décor donne
//  `#B56A45` sur le lien de Forumactif, donc rgb(181, 106, 69).
dire(
  "ET LA COULEUR DE SON GROUPE, au lieu de l'encre du forum",
  pose?.arriveCouleur === "rgb(181, 106, 69)",
  pose?.arriveCouleur,
);
dire(
  "SANS L'OPTION DE FORUMACTIF, LES DEUX CARTES DISENT « PERSONNE »",
  pose?.personne === 2,
  `${pose?.personne} carte(s) sur 2`,
);

// ── LES SIX ONGLETS, ET LE SABELETTE ───────────────────────────────
//
//  « Je vois le premier groupe mais je peux pas cliquer sur les autres
//  onglets » : les cinq groupes n'avaient pas de description, donc leurs
//  onglets étaient éteints — par construction, mais ça ne se devine
//  pas. Le lorem ipsum du 9 octobre les allume, et ce cas le garde.
//
//  « Le Sabelette doit être beaucoup plus décalé vers la droite, il
//  doit pas être placé comme ça sur les groupes » : la maquette le met
//  à x = 1300 dans un bloc de 1172, donc ENTIÈREMENT hors du bloc. On
//  vérifie que son bord gauche est à droite du bord droit du bloc.
const bande = await p.evaluate(() => {
  const b = document.querySelector(".wm-enligne");
  const onglets = [...document.querySelectorAll(".wm-enligne__onglet")];
  const m = document.querySelector(".wm-enligne__mascotte");
  return {
    combien: onglets.length,
    eteints: onglets.filter((o) => o.disabled).length,
    //  Un onglet ouvrable doit porter `aria-selected` : c'est ce qui
    //  dit au lecteur d'écran lequel est ouvert.
    annonces: onglets.filter((o) => o.hasAttribute("aria-selected")).length,
    //  ── « ATTENTION À CE QUE ÇA NE DÉPLACE RIEN D'AUTRE » ───────
    //
    //  C'est la consigne du 9 octobre, et c'est elle qu'on mesure —
    //  pas sa position, qu'elle a fixée elle-même à -103 px. On
    //  relève donc la largeur des colonnes AVEC le Sabelette, puis on
    //  le retire et on relève à nouveau : les deux doivent être
    //  identiques. Un essai précédent lui réservait 282 px, ce qui
    //  rétrécissait les trois colonnes — c'est exactement la panne
    //  que ce cas attrape.
    mascotte: m === null ? null : (() => {
      const r = m.getBoundingClientRect();
      const bloc = b.getBoundingClientRect();
      const avant = [...document.querySelectorAll(".wm-enligne__colonne")]
        .map((e) => Math.round(e.getBoundingClientRect().width));
      const place = getComputedStyle(m).position;
      m.style.display = "none";
      const apres = [...document.querySelectorAll(".wm-enligne__colonne")]
        .map((e) => Math.round(e.getBoundingClientRect().width));
      m.style.display = "";
      return {
        largeur: Math.round(r.width),
        horsDuFlux: place === "absolute",
        colonnesAvec: avant,
        colonnesSans: apres,
        neDeplaceRien: JSON.stringify(avant) === JSON.stringify(apres),
        //  DE COMBIEN IL DÉPASSE PAR LE HAUT. Positif = il sort du
        //  bloc, et c'est ce débordement qui le fait décorer au lieu
        //  d'illustrer. Mesuré, pas supposé : la feuille dit -28 px,
        //  et un parent qui le rognerait rendrait 0 ici.
        depasseDe: Math.round(bloc.top - r.top),
        //  ── OÙ TOMBENT SES GRIFFES ───────────────────────────────
        //
        //  « Remonte le sablaireau pour que ses griffes soient au
        //  niveau du titre du groupe et qu'il ne chevauche pas le
        //  texte. » — 18 novembre. Les griffes sont le bas de
        //  l'image ; on mesure donc son bas contre le nom du groupe
        //  et contre le haut de la description.
        basContreLeNom: (() => {
          const n = document.querySelector(".wm-enligne__groupe-nom");
          return n === null ? null : Math.round(r.bottom - n.getBoundingClientRect().bottom);
        })(),
        couvreLeTexte: (() => {
          const t = document.querySelector(".wm-enligne__groupe-texte");
          if (t === null) return null;
          const b = t.getBoundingClientRect();
          return r.bottom > b.top && r.right > b.left && r.left < b.right;
        })(),
        //  Il mord à droite, c'est voulu — mais il ne doit pas aller
        //  se poser sur le texte du groupe.
        mordDe: Math.round(bloc.right - r.left),
      };
    })(),
  };
});
dire(
  "LES SIX ONGLETS SONT LÀ, ET TOUS CLIQUABLES",
  bande.combien === 6 && bande.eteints === 0,
  JSON.stringify({ combien: bande.combien, eteints: bande.eteints }),
);
dire(
  "et chacun s'annonce ouvert ou fermé",
  bande.annonces === 6,
  `${bande.annonces}/6`,
);
dire(
  "LE SABELETTE NE DÉPLACE RIEN",
  bande.mascotte !== null && bande.mascotte.horsDuFlux === true &&
    bande.mascotte.neDeplaceRien === true,
  JSON.stringify(bande.mascotte),
);
//  « REMONTE UN PEU LE SABLAIREAU » — 18 novembre. L'essai disait
//  avant que son haut était ALIGNÉ sur celui du bloc ; il demande
//  maintenant le contraire, et il dit de combien. Une borne haute avec
//  la basse : remonté de deux cents pixels, il ne décorerait plus rien,
//  il flotterait au-dessus.
//  CETTE MESURE A CHANGÉ DE SENS LE 18 NOVEMBRE. Tant que le
//  Sabelette pendait au bloc entier, « dépasser par le haut » était
//  ce qui le faisait décorer au lieu d'illustrer. Il vit maintenant
//  dans la colonne du groupe, et c'est la position de ses GRIFFES qui
//  compte — l'essai juste en dessous. On garde quand même une borne :
//  il ne doit pas descendre dans le bloc au point de devenir une
//  illustration posée dedans.
dire(
  "il reste au-dessus du corps du bloc",
  bande.mascotte !== null && bande.mascotte.depasseDe >= -140,
  `${bande.mascotte?.depasseDe} px par rapport au haut du bloc`,
);
dire(
  "SES GRIFFES TOMBENT AU NIVEAU DU NOM DU GROUPE",
  bande.mascotte !== null && bande.mascotte.basContreLeNom !== null &&
    Math.abs(bande.mascotte.basContreLeNom) <= 24,
  `${bande.mascotte?.basContreLeNom} px sous le bas du nom`,
);
dire(
  "ET IL NE CHEVAUCHE PLUS LA DESCRIPTION",
  bande.mascotte?.couvreLeTexte === false,
  String(bande.mascotte?.couvreLeTexte),
);

//  ON CLIQUE VRAIMENT, et la carte doit changer de groupe. Sans ça on
//  vérifierait qu'un bouton n'est pas grisé, pas qu'il sert à quelque
//  chose.
const bascule = await p.evaluate(async () => {
  const avant = document.querySelector(".wm-enligne__groupe")?.dataset.wmGroupe ?? null;
  const autre = [...document.querySelectorAll(".wm-enligne__onglet")]
    .find((o) => o.dataset.wmGroupe !== avant && !o.disabled);
  if (autre === undefined) return { avant, apres: null, vise: null };
  autre.click();
  await new Promise((r) => setTimeout(r, 60));
  const c = document.querySelector(".wm-enligne__groupe");
  return {
    avant,
    apres: c?.dataset.wmGroupe ?? null,
    vise: autre.dataset.wmGroupe,
    nom: c?.querySelector(".wm-enligne__groupe-nom")?.textContent.trim() ?? null,
    texte: (c?.querySelector(".wm-enligne__groupe-texte")?.textContent ?? "").length,
    selectionne: autre.getAttribute("aria-selected"),
  };
});
//  ON REMET LE GROUPE DU MOMENT. Les cas qui suivent mesurent la carte
//  de Ho-Oh ; les laisser lire celle qu'on vient d'ouvrir ferait
//  échouer un test juste à cause de l'ordre, et on chercherait le
//  défaut dans la feuille.
await p.evaluate(async () => {
  const o = [...document.querySelectorAll(".wm-enligne__onglet")]
    .find((x) => x.dataset.wmGroupe === "hardi");
  o?.click();
  await new Promise((r) => setTimeout(r, 60));
});
dire(
  "CLIQUER SUR UN ONGLET OUVRE SON GROUPE",
  bascule.apres === bascule.vise && bascule.apres !== bascule.avant &&
    bascule.selectionne === "true" && bascule.texte > 0,
  JSON.stringify(bascule),
);

//  ── CE QU'ON COMPARE VIENT DU FICHIER, PAS D'ICI ──────────────────
//
//  Ces quatre contrôles comparaient à « Ho-Oh », à « + 10 % » et à des
//  longueurs de texte recopiées de `data/groupes.json` au jour où il a
//  été écrit. Le 26 octobre les six groupes sont devenus six natures :
//  les quatre ont cassé d'un coup, sans qu'une seule ligne de code
//  mesurée soit fausse. C'est exactement la leçon de `fossiles.test.ts`
//  — un test qui recopie une valeur de jeu interdit à cette valeur de
//  changer. On relit donc le fichier.
const ATTENDU = GROUPES.groupes.find((c) => c.cle === GROUPES.duMoment);

const groupe = await p.evaluate(() => {
  const c = document.querySelector(".wm-enligne__groupe");
  if (c === null) return null;
  const s = getComputedStyle(c);
  return {
    cle: c.dataset.wmGroupe,
    nom: c.querySelector(".wm-enligne__groupe-nom")?.textContent.trim(),
    texte: (c.querySelector(".wm-enligne__groupe-texte")?.textContent ?? "").length,
    avantage: c.querySelector(".wm-enligne__avantage-texte")?.textContent.trim(),
    fond: s.backgroundColor,
    //  La couleur doit venir du JETON du groupe, pas d'une valeur écrite
    //  dans la feuille : on compare à ce que le panneau déclare.
    jeton: getComputedStyle(document.documentElement)
      .getPropertyValue(`--wm-groupe-${c.dataset.wmGroupe}-fond`).trim(),
  };
});
dire("LA CARTE DU GROUPE EST LÀ", groupe !== null, JSON.stringify(groupe));
dire(
  "elle nomme le groupe du moment",
  groupe?.cle === GROUPES.duMoment && groupe?.nom === ATTENDU.nom,
  `${groupe?.cle} · ${groupe?.nom}`,
);
dire(
  "elle porte sa description entière",
  groupe?.texte === ATTENDU.description.length,
  `${groupe?.texte} caractères pour ${ATTENDU.description.length} dans le fichier`,
);

//  « La taille du texte en normal, pas en petit », 11 octobre : 11,5
//  était la taille d'une légende, appliquée à un paragraphe de quatre
//  lignes qu'on lit vraiment. Et la griffe du Sabelette mord 100 px,
//  plus 128.
const lisible = await p.evaluate(() => {
  const t = document.querySelector(".wm-enligne__groupe-texte");
  const n = document.querySelector(".wm-enligne__groupe-nom");
  const carte = document.querySelector(".wm-enligne__groupe");
  if (t === null || carte === null) return null;
  const dedans = carte.getBoundingClientRect();
  const mot = t.getBoundingClientRect();
  return {
    taille: getComputedStyle(t).fontSize,
    reserveTexte: getComputedStyle(t).paddingRight,
    reserveNom: n === null ? null : getComputedStyle(n).paddingRight,
    //  LA LARGEUR RÉELLE, pas seulement le rembourrage : une réserve
    //  retirée d'un côté et remise de l'autre ne se verrait pas dans
    //  `padding-right` seul.
    jeuADroite: Math.round(dedans.right - mot.right),
    //  LE PLANCHER ET LE DÉFILEMENT, demandés le 18 novembre.
    hauteurCarte: Math.round(dedans.height),
    texteDefile: t.scrollHeight > t.clientHeight,
    debordeDeLaCarte: Math.round(mot.bottom) > Math.round(dedans.bottom),
  };
});
dire(
  "LE TEXTE DU GROUPE EST À LA TAILLE NORMALE",
  lisible?.taille === "13.5px",
  JSON.stringify({ taille: lisible?.taille }),
);
//  « Fais en sorte que le texte prenne toute la largeur du bloc, qu'il
//  n'y ait plus de décalage » — 18 novembre. L'essai disait l'inverse
//  depuis le 9 octobre ; il dit maintenant ce qu'elle a demandé, et il
//  le mesure en pixels rendus, pas en propriété déclarée. Le jeu
//  restant est le rembourrage de la carte, 16 px.
dire(
  "et il prend toute la largeur : plus de réserve pour le Sabelette",
  lisible?.reserveTexte === "0px" && lisible?.reserveNom === "0px" &&
    lisible?.jeuADroite <= 20,
  JSON.stringify({
    reserveTexte: lisible?.reserveTexte,
    reserveNom: lisible?.reserveNom,
    jeuADroite: lisible?.jeuADroite,
  }),
);
//  « Veille à mettre une taille minimum et un scroll » — 18 novembre.
//  LA CARTE NE COMMANDE PLUS LA HAUTEUR DU BLOC : son texte défile
//  chez lui, et rien ne sort par le bas. La description du Hardi fait
//  une dizaine de lignes, donc ce cas-ci défile pour de vrai.
dire(
  "LA CARTE A UN PLANCHER DE HAUTEUR",
  lisible !== null && lisible.hauteurCarte >= 437,
  `${lisible?.hauteurCarte} px`,
);
dire(
  "et rien ne sort de la carte",
  lisible !== null && lisible.debordeDeLaCarte === false,
  JSON.stringify({ deborde: lisible?.debordeDeLaCarte }),
);
//  ── ON PROVOQUE LE DÉBORDEMENT, ON NE L'ATTEND PAS ────────────────
//
//  Première version de cet essai : il exigeait que la description du
//  Hardi défile. Elle ne défile plus — une fois rendue à toute la
//  largeur, elle tient. L'essai annonçait donc un défaut pour une
//  amélioration, et il n'aurait rien prouvé du jour où une
//  description serait vraiment trop longue.
//
//  On en écrit une de trente lignes à la place, et on regarde : elle
//  doit défiler DANS la carte, et la carte ne doit pas grandir.
const trop = await p.evaluate(() => {
  const t = document.querySelector(".wm-enligne__groupe-texte");
  const carte = document.querySelector(".wm-enligne__groupe");
  if (t === null || carte === null) return null;
  const avant = Math.round(carte.getBoundingClientRect().height);
  const garde = t.textContent;
  t.textContent = (garde + " ").repeat(8);
  const apres = Math.round(carte.getBoundingClientRect().height);
  const etat = {
    hauteurAvant: avant,
    hauteurApres: apres,
    defile: t.scrollHeight > t.clientHeight,
    deborde: Math.round(t.getBoundingClientRect().bottom) >
      Math.round(carte.getBoundingClientRect().bottom),
  };
  t.textContent = garde;
  return etat;
});
dire(
  "UNE DESCRIPTION TROP LONGUE DÉFILE, ET LA CARTE NE GRANDIT PAS",
  trop !== null && trop.defile === true && trop.deborde === false &&
    trop.hauteurApres === trop.hauteurAvant,
  JSON.stringify(trop),
);
dire(
  "et son avantage, entier",
  groupe?.avantage === ATTENDU.avantage,
  groupe?.avantage,
);
dire(
  "SA COULEUR VIENT DU JETON DE SON GROUPE",
  //  `#f3d8c0` rendu en rgb : on compare les deux après conversion.
  (() => {
    const j = groupe?.jeton ?? "";
    const m = j.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (m === null) return false;
    const attendu = `rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})`;
    return groupe?.fond === attendu;
  })(),
  JSON.stringify({ fond: groupe?.fond, jeton: groupe?.jeton }),
);

//  ── LA BANDE DES SIX, UNE VIGNETTE À LA FOIS ───────────────────────
//
//  Le test du dessus passait alors que la carte n'avait PAS son
//  `data-wm-groupe` : la règle sans attribut sert la couleur de hardi,
//  qui est justement le groupe du moment. Une seule carte, une seule
//  clé, et l'erreur se cache derrière la coïncidence.
//
//  Les six onglets ne peuvent pas coïncider tous les six. On lit donc
//  la clé posée sur chaque bouton, le jeton qu'elle désigne et le fond
//  que le navigateur calcule, et on exige les trois d'accord.
const vignettes = await p.evaluate(() => {
  const hex = (j) => {
    const m = j.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    return m === null
      ? null
      : `rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})`;
  };
  //  Les douze jetons sombres sont déclarés sur `body.wm-sombre` et
  //  non sur la racine : on les lit donc tels que le CORPS les voit,
  //  ce qui donne la bonne valeur dans les deux modes.
  const racine = getComputedStyle(document.body);
  return [...document.querySelectorAll("button.wm-enligne__onglet")].map((b) => {
    const cle = b.dataset.wmGroupe;
    return {
      cle,
      fond: getComputedStyle(b).backgroundColor,
      attendu: hex(racine.getPropertyValue(`--wm-groupe-${cle}-fond`).trim()),
      image: b.querySelector("img")?.getAttribute("src") ?? null,
    };
  });
});
dire("LA BANDE PORTE SIX ONGLETS", vignettes.length === 6, `${vignettes.length}`);
dire(
  "chacun porte la clé de son groupe",
  vignettes.every((o, i) => o.cle === GROUPES.groupes[i].cle),
  vignettes.map((o) => o.cle).join(" · "),
);
dire(
  "et chacun a le FOND de son groupe, pas celui du voisin",
  vignettes.every((o) => o.attendu !== null && o.fond === o.attendu),
  JSON.stringify(vignettes.map((o) => ({ c: o.cle, f: o.fond, a: o.attendu }))),
);
dire(
  "six fonds différents : aucune case n'a hérité de la règle par défaut",
  new Set(vignettes.map((o) => o.fond)).size === 6,
  [...new Set(vignettes.map((o) => o.fond))].join(" · "),
);
dire(
  "et chacun montre l'image de son groupe",
  vignettes.every((o) => o.image !== null && o.image.endsWith(`groupes/${o.cle}.png`)),
  vignettes.map((o) => o.image).join(" · "),
);

//  ── ET LA MÊME BANDE EN THÈME SOMBRE ───────────────────────────────
//
//  « Je te laisse mettre toi-même le fond pour qu'il soit dynamique en
//  clair et en sombre », 26 octobre. Aucune couleur n'est écrite dans
//  la feuille : les six règles pointent sur les jetons, et `jetons.css`
//  redéclare les douze sous `body.wm-sombre`. Ce test est là pour que
//  ça reste vrai — qu'une couleur en dur glissée plus tard dans
//  `17-en-ligne.css` ne passe pas inaperçue parce qu'elle est jolie en
//  clair.
await p.evaluate(() => document.body.classList.add("wm-sombre"));
const enSombre = await p.evaluate(() => {
  const hex = (j) => {
    const m = j.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    return m === null
      ? null
      : `rgb(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)})`;
  };
  //  Les douze jetons sombres sont déclarés sur `body.wm-sombre` et
  //  non sur la racine : on les lit donc tels que le CORPS les voit,
  //  ce qui donne la bonne valeur dans les deux modes.
  const racine = getComputedStyle(document.body);
  return {
    cases: [...document.querySelectorAll("button.wm-enligne__onglet")].map((b) => ({
      cle: b.dataset.wmGroupe,
      fond: getComputedStyle(b).backgroundColor,
      attendu: hex(racine.getPropertyValue(`--wm-groupe-${b.dataset.wmGroupe}-fond`).trim()),
    })),
    carte: getComputedStyle(document.querySelector(".wm-enligne__groupe")).backgroundColor,
  };
});
dire(
  "EN SOMBRE, CHAQUE VIGNETTE BASCULE SUR LE JETON SOMBRE",
  enSombre.cases.every((o) => o.attendu !== null && o.fond === o.attendu),
  JSON.stringify(enSombre.cases),
);
dire(
  "et aucune n'est restée sur sa couleur claire",
  enSombre.cases.every((o, i) => o.fond !== vignettes[i].fond),
  enSombre.cases.map((o) => `${o.cle} ${o.fond}`).join(" · "),
);
dire(
  "la carte du groupe bascule avec elles",
  enSombre.carte !== groupe.fond,
  `${groupe.fond} → ${enSombre.carte}`,
);
await p.evaluate(() => document.body.classList.remove("wm-sombre"));

// ── 2 · rien ne déborde ─────────────────────────────────────────────
for (const [l, h] of [[1440, 900], [900, 800], [390, 844]]) {
  await p.setViewportSize({ width: l, height: h });
  //  Au téléphone, une colonne à la fois : les groupes sont le dernier
  //  onglet (26 décembre).
  if (l < 760) {
    const vues = p.locator("button.wm-enligne__vue");
    dire(`à ${l} px, trois onglets, un par colonne`, await vues.count() === 3);
    await vues.last().click();
  }
  await p.waitForTimeout(120);
  const d = await p.evaluate(() => ({
    debord: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    groupe: Math.round(
      document.querySelector(".wm-enligne__groupe").getBoundingClientRect().width,
    ),
  }));
  dire(`à ${l} px, rien ne déborde`, !d.debord, JSON.stringify(d));
  dire(`à ${l} px, la carte du groupe a une largeur`, d.groupe > 0, `${d.groupe} px`);
}
await p.close();

// ── 3 · l'option cochée : les listes se remplissent ─────────────────
const p2 = await ouvrir(
  page(statistiques("3&nbsp;214", "27", "Ines Kervadec"), enLigne),
  GROUPES,
);
const avecListes = await p2.evaluate(() => {
  const b = document.querySelector(".wm-enligne");
  const listes = [...b.querySelectorAll(".wm-enligne__gens")];
  return {
    personne: b.querySelectorAll(".wm-enligne__personne").length,
    gens: listes.map((l) => [...l.querySelectorAll("a")].map((a) => a.textContent.trim())),
    messages: b.querySelector(".wm-enligne__compteur-n").textContent.trim(),
    arrive: b.querySelector(".wm-enligne__arrive-nom")?.textContent.trim(),
  };
});
dire(
  "QUAND FORUMACTIF SERT LES LISTES, ELLES SE REMPLISSENT",
  avecListes.personne === 0 && avecListes.gens.length === 2,
  JSON.stringify(avecListes.gens),
);
dire(
  "les trois connectés sont là, sans doublon",
  avecListes.gens[0]?.length === 3 && avecListes.gens[0].includes("Arceus"),
  JSON.stringify(avecListes.gens[0]),
);
dire("et les deux des vingt-quatre heures", avecListes.gens[1]?.length === 2);
dire(
  "LES MILLIERS À LA FRANÇAISE SE LISENT",
  //  « 3 214 » avec une espace insécable. `parseInt` rendrait 3.
  avecListes.messages === "3 214" || avecListes.messages === "3 214" ||
    avecListes.messages === "3 214",
  JSON.stringify(avecListes.messages),
);
await p2.close();

// ── 4 · UN GROUPE ENCORE VIDE NE DONNE PAS DE CARTE CREUSE ────────────
//
//  Cinq des six groupes n'ont pas encore leur texte. Si `duMoment` en
//  désigne un, mieux vaut pas de carte qu'un cadre au nom d'un groupe et
//  au corps vide : celui-là ferait croire à une panne, et on
//  chercherait le défaut dans le code.
//  ON VIDE UN GROUPE DANS LE DÉCOR, plutôt que de compter sur « mew » :
//  les cinq groupes ont reçu leur lorem ipsum le 9 octobre, donc aucun
//  n'est plus vide dans `data/groupes.json`. Un test qui dépend d'un
//  trou dans les données meurt le jour où le trou est bouché, et ce
//  jour-là c'est le test qu'on accuse. Ici le trou est explicite.
const p3 = await ouvrir(
  page(statistiques("436", "3", "Compte de test"), ""),
  {
    duMoment: "jovial",
    groupes: GROUPES.groupes.map((c) =>
      c.cle === "jovial" ? { ...c, description: "", avantage: "" } : c
    ),
  },
);
const vide = await p3.evaluate(() => ({
  bloc: document.querySelector(".wm-enligne") !== null,
  groupe: document.querySelector(".wm-enligne__groupe") !== null,
  compteurs: document.querySelectorAll(".wm-enligne__compteur").length,
}));
dire(
  "un groupe encore vide ne donne pas de carte",
  vide.groupe === false,
  JSON.stringify(vide),
);
dire("mais le reste du bloc tient", vide.bloc && vide.compteurs === 2, JSON.stringify(vide));
await p3.close();

// ── 5 · SANS `groupes.json`, LE BLOC TIENT QUAND MÊME ─────────────────
const p4 = await ouvrir(page(statistiques("436", "3", "Compte de test"), ""), null);
const sansFichier = await p4.evaluate(() => ({
  bloc: document.querySelector(".wm-enligne") !== null,
  groupe: document.querySelector(".wm-enligne__groupe") !== null,
  messages: document.querySelector(".wm-enligne__compteur-n")?.textContent.trim(),
}));
dire(
  "SANS LE FICHIER DES GROUPES, ON PERD LA CARTE ET PAS LES CHIFFRES",
  sansFichier.bloc && !sansFichier.groupe && sansFichier.messages === "436",
  JSON.stringify(sansFichier),
);
await p4.close();

// ── 6 · LES CHIFFRES SE LISENT PAR POSITION, PAS PAR PHRASE ─────────
//
//  C'est la raison d'être de ce bloc. La même page en anglais, avec
//  d'autres libellés : les nombres doivent être les mêmes. Une lecture
//  par expression régulière sur « Nos membres ont posté » rendrait
//  zéro ici, sans rien dire.
const anglais = `
<div class="statistics"><div class="wrap">
  <div class="statistics-item">Our users have posted a total of <strong>436</strong> messages</div>
  <div class="statistics-item">We have <strong>3</strong> registered users</div>
  <div class="statistics-item">The newest registered user is <strong><a href="/u4">Compte de test</a></strong></div>
</div></div>`;
const p5 = await ouvrir(page(anglais, ""), GROUPES);
const enAnglais = await p5.evaluate(() => ({
  n: [...document.querySelectorAll(".wm-enligne__compteur-n")].map((e) => e.textContent.trim()),
  arrive: document.querySelector(".wm-enligne__arrive-nom")?.textContent.trim(),
}));
dire(
  "LE FORUM EN ANGLAIS DONNE LES MÊMES NOMBRES",
  enAnglais.n[0] === "436" && enAnglais.n[1] === "3" && enAnglais.arrive === "Compte de test",
  JSON.stringify(enAnglais),
);
await p5.close();

// ── 7 · LE GABARIT POSÉ : UN SEUL BLOC, ET À LA BONNE PLACE ─────────
//
//  « Pourquoi est-ce que j'en ai 2 qui s'affiche ? », 9 octobre. Le
//  gabarit imprimait son bloc, le script en ajoutait un second. Ce cas
//  est celui qui tombe en panne si la faute revient.
const p6 = await ouvrir(page(statistiques("436", "3", "Compte de test"), source), GROUPES);
const unSeul = await p6.evaluate(() => {
  const b = document.querySelector(".wm-enligne");
  return {
    //  Combien de blocs « qui est en ligne » à l'écran, tous dessins
    //  confondus : le nôtre, et celui du gabarit s'il traîne encore.
    panneaux: document.querySelectorAll(".wm-enligne").length,
    source: document.getElementById("wm-qeel") !== null,
    //  ── COMBIEN DE BLOCS PARLENT DE QUI EST EN LIGNE ─────────────
    //
    //  « Le QEEL est toujours pas bon, il est en double. » Compter les
    //  `.wm-enligne` ne suffisait pas : le second bloc n'était pas un
    //  panneau à moi, c'était un `.block` de ModernBB que le gabarit
    //  gardait à côté. Vu de la page, c'est pourtant bien un second
    //  « qui est en ligne ».
    //
    //  On compte donc ce que le LECTEUR compte : tout bloc de premier
    //  rang dont le texte propre parle de connexion. Il doit y en
    //  avoir UN.
    parlentDEnLigne: [...document.querySelectorAll(
      "#page-body > *, #page-body .block, #page-body .wm-enligne",
    )]
      .filter((e) =>
        /qui est en ligne|utilisateurs? en ligne|connect[ée]s?|record de connexions/i.test(
          [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(
            " ",
          ) +
            " " +
            [...e.querySelectorAll(":scope > *")].filter((c) => c.children.length === 0)
              .map((c) => c.textContent).join(" "),
        )
      ).length,
    reste: document.querySelector(".wm-qeel-reste") !== null,
    gens: [...b.querySelectorAll(".wm-enligne__gens")].map((l) =>
      [...l.querySelectorAll("a")].map((a) => a.textContent.trim())
    ),
    //  ── LA COULEUR DE SON GROUPE ────────────────────────────────
    //  On lit la couleur RENDUE, pas l'attribut : c'est ce que l'œil
    //  voit, et ça vérifie du même coup que la feuille ne l'écrase
    //  pas. Un membre sans groupe doit garder l'accent du thème, donc
    //  être d'une autre couleur que les trois autres.
    couleurs: [...b.querySelectorAll(".wm-enligne__gens-lien")].map((a) => ({
      qui: a.textContent.trim(),
      rendue: getComputedStyle(a).color,
      gras: getComputedStyle(a).fontWeight,
      colore: a.hasAttribute("data-wm-groupe-colore"),
      groupes: [...a.classList].filter((c) => c.startsWith("group-")),
    })),
    personne: b.querySelectorAll(".wm-enligne__personne").length,
    //  Il prend la place du bloc du gabarit, donc il reste après les
    //  forums — c'est là que `{BOARD_INDEX}` le met.
    apresLesForums: [...document.querySelectorAll(".forabg")].every((f) =>
      f.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
    ),
  };
});
dire("IL N'Y A QU'UN SEUL BLOC EN LIGNE", unSeul.panneaux === 1, JSON.stringify(unSeul));
dire("LA SOURCE DU GABARIT A ÉTÉ RETIRÉE", unSeul.source === false);
dire("et le panneau reste après les forums", unSeul.apresLesForums === true);
dire(
  "LES LISTES SE LISENT DANS LES BALISES DU GABARIT",
  unSeul.personne === 0 && unSeul.gens[0]?.length === 4 && unSeul.gens[1]?.length === 2,
  JSON.stringify(unSeul.gens),
);

const ronds = await p6.evaluate(() =>
  [...document.querySelectorAll(".wm-enligne__gens-item")].map((li) => ({
    initiale: li.querySelector("[data-wm-initiale]")?.dataset.wmInitiale,
    enLigne: li.hasAttribute("data-wm-en-ligne"),
    deborde: li.scrollWidth > li.clientWidth,
  }))
);
dire(
  "CHAQUE MEMBRE A SON ROND, et le point dit qui est encore là",
  ronds.length === 6 && ronds.every((r) => /^[A-Z]$/.test(r.initiale) && !r.deborde) &&
    ronds.map((r) => r.enLigne).join() === "false,false,false,false,true,false",
  JSON.stringify(ronds),
);

// ── LA COULEUR DE GROUPE, DANS SES TROIS ÉCRITURES ─────────────────
//
//  « Les joueurs connectés, on doit voir la couleur de leur groupe. »
//  Trois membres colorés, chacun par une écriture différente, et un
//  quatrième sans groupe qui doit garder l'accent du thème.
const attendu = {
  "Maître du Jeu": "rgb(181, 106, 69)",
  "Arceus": "rgb(199, 160, 8)",
  "Ines Kervadec": "rgb(79, 122, 79)",
};
const colores = unSeul.couleurs.filter((c) => c.colore);
dire(
  "CHAQUE GROUPE DONNE SA COULEUR AU PSEUDO",
  colores.length === 3 && colores.every((c) => c.rendue === attendu[c.qui]),
  JSON.stringify(colores.map((c) => [c.qui, c.rendue])),
);
dire(
  "et le gras va avec, pour qu'une couleur pâle reste lisible",
  colores.every((c) => Number(c.gras) >= 700),
  JSON.stringify(colores.map((c) => c.gras)),
);
dire(
  "UN MEMBRE SANS GROUPE N'HÉRITE PAS D'UNE COULEUR",
  (() => {
    const sans = unSeul.couleurs.find((c) => c.qui === "Compte de test");
    return sans !== undefined && sans.colore === false &&
      !Object.values(attendu).includes(sans.rendue);
  })(),
  JSON.stringify(unSeul.couleurs.find((c) => c.qui === "Compte de test")),
);
// ── L'AVATAR DU DERNIER ARRIVÉ ─────────────────────────────────────
//
//  Le rond se remplit APRÈS coup : le module lance la requête et pose
//  l'image au retour. On attend donc, et on vérifie que c'est bien le
//  visage qui a été choisi — pas le drapeau, pas la pub, pas l'icône
//  de rang, qui sont tous dans la même page.
await p6.waitForTimeout(600);
const avatar = await p6.evaluate(() => {
  const rond = document.querySelector(".wm-enligne__arrive-rond");
  const img = rond?.querySelector("img") ?? null;
  return {
    rond: rond !== null,
    src: img?.getAttribute("src") ?? null,
    alt: img?.getAttribute("alt") ?? null,
    //  Il doit remplir le cercle, pas flotter dedans.
    //  LE BORD DU ROND COMPTE : `getBoundingClientRect` rend la boîte
    //  de bordure du rond (56) et celle de l'image, qui vit DANS le
    //  rembourrage (54). Les comparer à l'identique faisait échouer
    //  un test juste — on tolère les deux pixels du liseré.
    taille: img === null ? null : (() => {
      const r = rond.getBoundingClientRect();
      const i = img.getBoundingClientRect();
      return r.width - i.width <= 2 && i.width > 40 &&
        getComputedStyle(img).objectFit === "cover";
    })(),
  };
});
dire(
  "LE ROND DU DERNIER ARRIVÉ PORTE SON AVATAR",
  avatar.src === "https://i.servimg.com/u/f11/20/12/34/visage.png",
  JSON.stringify(avatar),
);
dire(
  "et pas le drapeau, la pub ou l'icône de rang de la même page",
  avatar.src !== null && !/flags|pub|rangs/.test(avatar.src),
  avatar.src,
);
dire(
  "il remplit le cercle, et ne s'annonce pas — le pseudo est à côté",
  avatar.taille === true && avatar.alt === "",
  JSON.stringify({ taille: avatar.taille, alt: avatar.alt }),
);

dire(
  "UN SEUL BLOC PARLE DE QUI EST EN LIGNE, PANNEAUX ET `.block` CONFONDUS",
  unSeul.parlentDEnLigne === 1,
  `${unSeul.parlentDEnLigne} bloc(s)`,
);
dire(
  "le gabarit ne garde plus de pavé ModernBB à côté",
  unSeul.reste === false,
);

// ── LES CHIFFRES VIENNENT DU GABARIT, PLUS DE `.statistics` ────────
//
//  « Pourquoi j'ai plus le nombre de messages et le nombre de membres
//  dans le QEEL ? » Parce qu'ils venaient de `div.statistics`, qui est
//  dans `overall_footer_begin` — un gabarit qu'on ne touche pas, et
//  qui peut cesser de servir ce bloc. Le décor ici ne porte AUCUN
//  `.statistics` : les nombres ne peuvent venir que du gabarit.
//  UNE PAGE SANS `.statistics` DU TOUT : le décor des autres cas en
//  porte un, donc il ne prouvait rien — c'est ce qu'il m'a dit au
//  premier essai, et il avait raison.
const p6b = await ouvrir(page("", source), GROUPES);
const duGabarit = await p6b.evaluate(() => ({
  statistics: document.querySelector(".statistics") !== null,
  compteurs: [...document.querySelectorAll(".wm-enligne__compteur")].map((c) => ({
    n: c.querySelector(".wm-enligne__compteur-n").textContent.trim(),
    mot: c.querySelector(".wm-enligne__compteur-mot").textContent.trim(),
  })),
  arrive: document.querySelector(".wm-enligne__arrive-nom")?.textContent.trim() ?? null,
  arriveUrl: document.querySelector(".wm-enligne__arrive-nom")?.getAttribute("href") ?? null,
  //  Les balises de relevé partent avec la source : elles ne sont là
  //  que pour être lues une fois.
  chiffresRestants: document.getElementById("wm-qeel-chiffres") !== null,
}));
//  ON COMPARE SANS LES ESPACES. Le panneau écrit « 1 204 » avec
//  l'espace fine insécable de `toLocaleString("fr-FR")`, le décor
//  servait un `&nbsp;` : deux caractères différents pour la même
//  séparation de milliers. Comparer les glyphes ferait échouer un
//  test juste, et c'est ce qu'il a fait au premier essai.
const sansEspaces = (x) => (x ?? "").replace(/[\s\u00a0\u202f]/g, "");
dire(
  "SANS AUCUN `.statistics`, LES CHIFFRES ARRIVENT QUAND MÊME",
  duGabarit.statistics === false &&
    sansEspaces(duGabarit.compteurs[0]?.n) === "1204" &&
    sansEspaces(duGabarit.compteurs[1]?.n) === "42",
  JSON.stringify(duGabarit.compteurs),
);
dire(
  "LE NOMBRE SE LIT DANS LA PHRASE, PAR SA BALISE FORTE",
  //  « Nos membres ont posté un total de 1 204 messages » : la phrase
  //  change avec la langue du forum, la balise forte non.
  sansEspaces(duGabarit.compteurs[0]?.n) === "1204",
  JSON.stringify(duGabarit.compteurs[0]),
);
dire(
  "et le dernier arrivé vient de la même source, avec son profil",
  duGabarit.arrive === "Ines Kervadec" && duGabarit.arriveUrl === "/u9",
  JSON.stringify({ n: duGabarit.arrive, u: duGabarit.arriveUrl }),
);
dire(
  "et les balises de relevé partent avec leur source",
  duGabarit.chiffresRestants === false,
);
await p6b.close();
await p6.close();

// ── 8 · LA SOURCE SEULE SUFFIT, SANS AUCUNE CATÉGORIE ───────────────
//
//  Un index vide — un forum neuf, ou toutes les catégories masquées —
//  n'a pas de `.forabg` : l'ancienne version se taisait, faute d'avoir
//  où se poser. Avec le gabarit, elle a une place, et les noms ne
//  peuvent venir QUE de la source.
const p7 = await ouvrir(page(statistiques("436", "3", "Compte de test"), source, ""), GROUPES);
const sansCategorie = await p7.evaluate(() => ({
  categories: document.querySelectorAll(".forabg").length,
  panneaux: document.querySelectorAll(".wm-enligne").length,
  noms: [...document.querySelectorAll(".wm-enligne__gens-lien")].map((a) =>
    a.textContent.trim()
  ),
  source: document.getElementById("wm-qeel") !== null,
}));
dire(
  "SANS AUCUNE CATÉGORIE, LA SOURCE DONNE QUAND MÊME SA PLACE",
  sansCategorie.categories === 0 && sansCategorie.panneaux === 1 &&
    sansCategorie.source === false,
  JSON.stringify(sansCategorie),
);
dire(
  "et les noms survivent au retrait de leur source",
  sansCategorie.noms.includes("Arceus") && sansCategorie.noms.includes("Lyra"),
  JSON.stringify(sansCategorie.noms),
);
await p7.close();

//  ── « IMAGINE SI ON EST 50 ? » ───────────────────────────────────────
const cinquante = Array.from(
  { length: 50 },
  (_, i) => `<a href="/u${i + 20}" style="color:#4f7a4f">Winnifred Sinclair ${i}</a>`,
).join(", ");
const foule = source.replace(
  '<a href="/u3">Maître du Jeu</a>, <a href="/u7">Lyra</a>',
  cinquante,
);
const p8 = await ouvrir(page(statistiques("436", "3", "x"), foule), GROUPES);
const mesurer = () =>
  p8.evaluate(() => {
    const l = [...document.querySelectorAll(".wm-enligne__gens")].at(-1);
    return {
      vus: [...l.querySelectorAll("a")].filter((a) => a.offsetParent !== null).length,
      haut: Math.round(l.getBoundingClientRect().height),
      bouton: l.querySelector("button")?.textContent ?? null,
      justifie: getComputedStyle(l).textAlign,
    };
  });
const tous = await mesurer();
dire(
  "À CINQUANTE, TOUT LE MONDE SE VOIT, en texte justifié",
  tous.vus === 50 && tous.bouton === null && tous.justifie === "justify" && tous.haut < 800,
  JSON.stringify(tous),
);
//  « QEEL : les blocs sont pas alignés en bas » — 31 décembre.
const bas = await p8.evaluate(() =>
  [
    ".wm-enligne__compteurs",
    ".wm-enligne__colonne:nth-child(3) > :last-child",
    ".wm-enligne__groupe",
    ".wm-enligne__onglet:last-child",
  ].map((c) => Math.round(document.querySelector(c).getBoundingClientRect().bottom))
);
dire("LES COLONNES FINISSENT AU MÊME NIVEAU", new Set(bas).size === 1, JSON.stringify(bas));
if (Deno.args.includes("--foule")) {
  await p8.locator(".wm-enligne").screenshot({ path: "/tmp/foule-ouverte.png" });
}
await p8.close();

//  ── UNE PHOTO, QUAND ON LA DEMANDE ────────────────────────────────
//
//  `deno task enligne --photo`. Les mesures disent des nombres ; le
//  bloc en ligne est un DESSIN, et certaines demandes ne se mesurent
//  pas en pixels — « remonte un peu le Sabelette », « je veux voir ce
//  que ça donne sans ». On remonte une page propre et on la
//  photographie, dans les deux thèmes.
if (Deno.args.includes("--photo")) {
  const pp = await ouvrir(page(statistiques("436", "3", "Compte de test"), ""), GROUPES);
  const bloc = await pp.$(".wm-enligne");
  for (const theme of ["clair", "sombre"]) {
    await pp.evaluate(
      (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
      theme,
    );
    await pp.waitForTimeout(120);
    //  LA PHOTO DÉBORDE DU BLOC EXPRÈS : le Sabelette est posé HORS de
    //  lui, à droite. Une capture bornée au bloc le couperait, et
    //  c'est justement lui qu'on regarde.
    const b = await bloc.boundingBox();
    await pp.screenshot({
      path: `${R}en-ligne-${theme}.png`,
      clip: {
        x: Math.max(0, b.x - 20),
        y: Math.max(0, b.y - 60),
        width: Math.min(1440 - Math.max(0, b.x - 20), b.width + 180),
        height: b.height + 80,
      },
    });
  }
  await pp.close();
  console.log("photos : en-ligne-clair.png, en-ligne-sombre.png");
}

await nav.close();
if (soucis.length > 0) { for (const s of soucis) console.log("  · " + s); }
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
Deno.exit(soucis.length === 0 ? 0 : 1);
