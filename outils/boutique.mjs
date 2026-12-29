// ════════════════════════════════════════════════════════════════════
//  outils/boutique.mjs
//
//  POURQUOI CE HARNAIS EXISTE. `module-boutique.ts` était, le
//  15 octobre, le DERNIER module d'interface du dépôt que ni test ni
//  harnais ne montait — la dette que le garde-fou n° 22 comptait. La
//  barre d'actions était dans le même cas la veille, et ça avait coûté
//  un bouton muet sur le forum : Callista a cliqué, rien ne s'est passé,
//  et aucun test ne le voyait.
//
//  LE CATALOGUE N'EST PAS INVENTÉ. Il est produit par
//  `python3 outils/objets.py --forum`, exactement comme celui que
//  Callista a collé dans son sujet : trente-quatre objets, leurs prix,
//  et `data-wm-objet` sur chaque ligne. Un balisage inventé testerait un
//  module contre une idée du balisage.
//
//  CE QU'IL MESURE, et c'est la demande du 15 octobre : « je n'aime pas
//  le fait que ça ajoute une balise dans mon texte […] pareil pour le
//  panier. » Donc **un clic sur « + » ne doit rien écrire**, et le bloc
//  doit partir au bon moment, une seule fois.
//
//  Lancé par `deno task boutique`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { redigerLeRecu, redigerLeRefusDeCommande } from "../src/application/recu.ts";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;
//  LE NOMBRE D'ARTICLES SE LIT DANS LE CATALOGUE : trente-quatre au
//  7 décembre, et les objets d'évolution l'ont fait monter le 29.
const EN_VENTE = JSON.parse(
  Deno.readTextFileSync(new URL("../data/objets.json", import.meta.url)),
).objets.filter((o) => o.enVente).length;


//  LE VRAI CATALOGUE, par le vrai générateur. S'il ne tourne pas, le
//  harnais s'arrête : servir un catalogue de repli reviendrait à mesurer
//  autre chose que ce qui est en ligne.
const sorti = new Deno.Command("python3", {
  args: [R + "outils/objets.py", "--forum"],
  stdout: "piped",
  stderr: "piped",
}).outputSync();
if (!sorti.success) {
  console.log("outils/objets.py --forum a échoué :");
  console.log(new TextDecoder().decode(sorti.stderr));
  Deno.exit(1);
}
const CATALOGUE = new TextDecoder().decode(sorti.stdout);

//  ── ET LE SUJET DES CT, DEPUIS LE 7 DÉCEMBRE ───────────────────────
//
//  « la boutique est trop longue. on va mettre les CT dans la boutique
//  spéciale. » Les deux messages portent le MÊME bloc `.wm-boutique`
//  et donc le même module : il faut mesurer les deux, sinon la moitié
//  du commerce de Rhode n'est gardée par rien.
const sortiCt = new Deno.Command("python3", {
  args: [R + "outils/objets.py", "--ct"],
  stdout: "piped",
  stderr: "piped",
}).outputSync();
if (!sortiCt.success) {
  console.log("outils/objets.py --ct a échoué :");
  console.log(new TextDecoder().decode(sortiCt.stderr));
  Deno.exit(1);
}
const CT = new TextDecoder().decode(sortiCt.stdout);

//  LE FORMULAIRE DE RÉPONSE RAPIDE, relevé sur le sujet 976 le
//  2 octobre (voir l'en-tête de `adaptateurs/navigateur/editeur.ts`) :
//  `#text_editor_textarea` visible, SANS instance sceditor — le repli
//  est le cas courant, et c'est celui que les joueurs ont.
//  LE RAYON EST UN PARAMÈTRE DEPUIS LE 7 DÉCEMBRE : le même gabarit
//  sert la boutique générale et celle des CT, parce que les deux
//  messages portent le même bloc et donc le même module.
//  ── DES MESSAGES DÉJÀ POSTÉS ───────────────────────────────────────
//
//  « Quand je dois acheter ou vendre, est-ce qu'on peut générer une
//  jolie réponse (…) De même, si tu peux faire une jolie réponse par le
//  Maître du Jeu » — 8 décembre 2026.
//
//  LE REÇU VIENT DE `redigerLeRecu`, PAS D'UNE RECOPIE. Le recopier à
//  la main aurait donné un harnais qui se vérifie lui-même : il aurait
//  continué à passer le jour où le serveur change une phrase, et c'est
//  exactement ce jour-là qu'il doit tomber.
//
//  Les `<br>` sont ceux que l'éditeur de Forumactif pose à la place des
//  retours à la ligne — c'est ce que voit le module, pas le texte brut.
const RECU_SERVI = redigerLeRecu({
  pseudo: "Jake Dalziel",
  lignes: [
    { objetId: 990001, nom: "Poké Ball", quantite: 3, prix: 200, sousTotal: 600 },
    { objetId: 990020, nom: "Potion", quantite: 1, prix: 300, sousTotal: 300 },
  ],
  total: 900,
  solde: 3300,
}, "WM-RJCE-VCX").replaceAll("\n", "<br>");

const refus = (raison, code) =>
  redigerLeRefusDeCommande("Jake Dalziel", raison, code).replaceAll("\n", "<br>");

const MESSAGES = `
  <div class="post post--16006"><div class="postbody"><div class="content">
<p><a class="wm-tag mentiontag" href="/u4">@Jake Dalziel</a></p><br>
${refus("Le panier coûte 3000 ₽ et il reste 30 ₽.", "WM-R7DU-QVH")}
  </div></div></div>
  <div class="post post--16007"><div class="postbody"><div class="content">
<p><a class="wm-tag mentiontag" href="/u4">@Jake Dalziel</a></p><br>
${refus("Master Ball n'est pas en vente.", "WM-AAAA-BBB")}
  </div></div></div>
  <div class="post post--16002"><div class="postbody"><div class="content">
Bonjour, je prends ça.<br><br>[[WM-PANIER:990001x3;990020x1]]
  </div></div></div>
  <div class="post post--16003"><div class="postbody"><div class="content">
[[WM-REVENTE:990001x2]]
  </div></div></div>
  <div class="post post--16005"><div class="postbody"><div class="content"><div>
<br><br><br><br><br><br>[[WM-PANIER:990020x1]]<br><br>[[WM-REVENTE:990020x12;990001x1]]<br><br>Merci !<br><br>À bientôt.
  </div></div></div></div>
  <div class="post post--16004"><div class="postbody"><div class="content">
<p><a class="wm-tag mentiontag" href="/u4">@Jake Dalziel</a></p>
${RECU_SERVI}
  </div></div></div>`;

const page = (avecFormulaire = true, rayon = CATALOGUE, messages = "") =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0;min-height:100%}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>${readFileSync(R + "data/fam-base.css", "utf8")}</style>
</head>
<body id="modernbb">
<div class="conteneur_minwidth_IE modern-resp">
<div class="sub-header"><div class="sub-header-info">
  <h1 class="page-title"><a href="/t977-la-boutique">La Boutique</a></h1>
  <div class="sub-header-path">
    <a class="nav" href="/forum"><span>Wild Mystery</span></a>
    <strong>&raquo;</strong> <a class="nav" href="/f106-gestion">Gestion</a>
  </div>
</div></div>
<div id="page-body">
  <div class="post post--16001"><div class="postbody"><div class="content">
${rayon}
  </div></div></div>
${messages}
${
    avecFormulaire
      ? `<a name="quickreply"></a>
<form action="/post" method="post" name="post" id="quick_reply">
  <div id="textarea_content">
    <textarea id="text_editor_textarea" name="message" rows="6" cols="80"></textarea>
  </div>
  <input type="submit" name="post" value="Envoyer" />
  <input type="submit" name="preview" value="Prévisualisation" />
</form>`
      : "<!-- visiteur déconnecté : pas de formulaire -->"
  }
</div>
</div>
</body></html>`;

const nav = await ouvrirChromium(chromium);
const soucis = [];

function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

async function monter(
  { avecFormulaire = true, largeur = 1440, rayon = CATALOGUE, sac = null, messages = "" } = {},
) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  //  ── LE SAC DU JOUEUR, POUR DE VRAI ──────────────────────────────
  //
  //  Le comptoir de rachat ne lit pas le message : il lit le carnet.
  //  Un harnais qui ne sert pas de carnet verrait toujours la phrase
  //  de repli, et ne garderait donc RIEN du comptoir — c'est le défaut
  //  qu'on a payé quatre fois cette saison, à chaque fois pour la même
  //  raison : le harnais ne reproduisait pas la condition réelle.
  //
  //  Trois choses à poser, et ce sont celles que `sac-du-joueur.ts`
  //  demande dans cet ordre : le laissez-passer dans le navigateur, le
  //  profil du forum, puis l'appel à Supabase.
  if (sac !== null) {
    await p.addInitScript(() => {
      localStorage.setItem(
        "wm.carnet.laissez",
        JSON.stringify({
          jeton: "jeton-de-harnais",
          rafraichir: "rafraichir-de-harnais",
          expireLe: Date.now() + 3600000,
        }),
      );
    });
  }
  await p.route("**/*", (r) => {
    const adresse = new URL(r.request().url());
    const u = adresse.pathname;
    //  LES SPRITES PARTENT POUR DE VRAI, et c'est le seul moyen de
    //  savoir qu'ils existent. Cette route attrapait tout, y compris
    //  les images de PokeAPI, et leur rendait la page HTML : les cent
    //  trente-quatre vignettes étaient cassées dans le harnais, et
    //  `sweet-apple.png`, qui répond 404 au commit qu'on épinglait,
    //  n'a donc été vu par personne avant Callista — le 8 décembre.
    if (adresse.hostname === "raw.githubusercontent.com") {
      return r.continue();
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
    if (u === "/js/wild-mystery.js") {
      return r.fulfill({
        contentType: "text/javascript",
        body: readFileSync(R + "js/wild-mystery.js", "utf8"),
      });
    }
    //  LE PROFIL DU FORUM : `compteDansLaPage` ne lit que ces deux
    //  lignes de `_userdata`, relevées le 3 novembre.
    if (u === "/profile" && sac !== null) {
      return r.fulfill({
        contentType: "text/html; charset=utf-8",
        body: '<script>_userdata["session_logged_in"] = 1;' +
          '_userdata["user_id"] = 4;</script>',
      });
    }
    //  L'APPEL À SUPABASE. On ne rend que les deux champs que
    //  `sac-du-joueur.ts` lit — le carnet entier n'apporterait rien
    //  et cacherait ce qui compte.
    if (/\/rest\/v1\/rpc\//.test(u)) {
      if (sac === null) return r.fulfill({ status: 401, body: "" });
      return r.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ sac, dresseur: { pokedollars: 4200 } }),
      });
    }
    if (u.startsWith("/data/")) {
      try {
        return r.fulfill({
          contentType: "application/json",
          body: readFileSync(R + u.slice(1), "utf8"),
        });
      } catch {
        return r.fulfill({ status: 404, body: "" });
      }
    }
    return r.fulfill({
      contentType: "text/html; charset=utf-8",
      body: page(avecFormulaire, rayon, messages),
    });
  });
  await p.goto("http://wild-mystery.test/t977-la-boutique");
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  //  On laisse notre écouteur d'envoi tourner — il est en capture, donc
  //  il passe avant — puis on arrête la navigation : c'est la seule
  //  façon de LIRE ce qui serait parti.
  await p.evaluate(() => {
    globalThis.addEventListener("submit", (e) => e.preventDefault(), { capture: false });
  });
  await p.waitForTimeout(400);
  return p;
}

const lire = (p) => p.evaluate(() => document.querySelector("#text_editor_textarea").value);
/** Clique `n` fois sur le « + » (ou le « − ») de l'objet donné. */
const pas = (p, objetId, signe, n = 1) =>
  p.evaluate(([id, s, combien]) => {
    const li = document.querySelector(`li[data-wm-objet="${id}"]`);
    if (li === null) throw new Error("pas de ligne " + id);
    const b = [...li.querySelectorAll(".wm-boutique__pas")].find((x) =>
      x.textContent.trim() === s
    );
    if (b === undefined) throw new Error("pas de bouton " + s);
    for (let i = 0; i < combien; i++) b.click();
  }, [objetId, signe, n]);
const commander = (p) =>
  p.evaluate(() => document.querySelector(".wm-boutique__valider").click());
const envoyer = (p, nom = "post") =>
  p.evaluate((n) => document.querySelector(`input[name="${n}"]`).click(), nom);
const bouton = (p) =>
  p.evaluate(() => {
    const b = document.querySelector(".wm-boutique__valider");
    return { libelle: b.textContent.trim(), eteint: b.disabled };
  });

/**
 *  LE CONTRASTE DE CHAQUE SÉLECTEUR CONTRE SON FOND RÉEL.
 *
 *  Posée ici parce qu'elle sert maintenant QUATRE fois : les deux
 *  messages, en clair et en sombre. Le fond se cherche en remontant les
 *  parents jusqu'au premier qui en a un : un `li` transparent n'est pas
 *  un fond blanc, et le mesurer comme tel annonçait 21:1 sur du gris.
 *
 *  Un sélecteur absent rend `null` au lieu de lever : c'est ce qui
 *  arrive aux fiches des CT dans la boutique générale depuis qu'elles
 *  sont parties, et un harnais qui s'arrête là ne mesure plus rien.
 */
const contrastes = (p, selecteurs, fondNu = "rgb(255, 255, 255)") =>
  p.evaluate(([sels, nu]) => {
    const voie = (t) => (t.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const lum = (c) => {
      const [r1, g, b] = voie(c).slice(0, 3).map((v) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r1 + 0.7152 * g + 0.0722 * b;
    };
    const rapport = (a, b) => {
      const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
      return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
    };
    const fond = (e) => {
      for (let n = e; n !== null; n = n.parentElement) {
        const c = getComputedStyle(n).backgroundColor;
        if (c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c;
      }
      return nu;
    };
    return sels.map((s) => {
      const e = document.querySelector(s);
      const nom = s.replace(".wm-boutique__", "");
      if (e === null) return [nom, null];
      return [nom, rapport(getComputedStyle(e).color, fond(e))];
    });
  }, [selecteurs, fondNu]);

const BALL = 990001; // Poké Ball, 200 ₽
const POTION = 990020; // Potion, 300 ₽

// ── 1 · le catalogue est reconnu et équipé ──────────────────────────
console.log("\n── LA BOUTIQUE SE RECONNAÎT À SON BALISAGE ────────────");
let p = await monter();
const pose = await p.evaluate(() => {
  const bloc = document.querySelector(".wm-boutique");
  if (bloc === null) return null;
  return {
    //  DANS LE BLOC, ET PAS DANS LA PAGE. Depuis le 8 décembre le
    //  message porte DEUX rayons — le catalogue et le comptoir de
    //  rachat — qui ont les mêmes classes de carte. Compter sur tout
    //  le document donnait soixante-huit lignes et deux cent
    //  soixante-douze boutons.
    lignes: bloc.querySelectorAll("li[data-wm-objet]").length,
    paires: bloc.querySelectorAll(".wm-boutique__pas").length,
    comptes: bloc.querySelectorAll(".wm-boutique__compte").length,
    barre: bloc.querySelector(".wm-boutique__barre") !== null,
    //  La barre est la DERNIÈRE chose du bloc : après le catalogue, pas
    //  au milieu.
    barreALaFin: bloc.lastElementChild?.className === "wm-boutique__barre",
    note: bloc.querySelector(".wm-boutique__note")?.textContent.trim() ?? "",
  };
});
dire("le bloc est équipé", pose !== null);
dire(
  //  TRENTE-QUATRE DEPUIS LE 7 DÉCEMBRE. Il y en avait cent
  //  trente-quatre : les trente-quatre objets, plus les cent CT. Les
  //  CT sont parties dans t72, et ce qui reste est le catalogue seul.
  //  Le chiffre est en toutes lettres pour qu'on le relise quand il
  //  change — c'est le seul endroit qui dit combien de lignes le
  //  message doit porter.
  "UNE LIGNE PAR ARTICLE EN VENTE, DEUX BOUTONS CHACUNE",
  pose?.lignes === EN_VENTE && pose?.paires === EN_VENTE * 2,
  JSON.stringify({ lignes: pose?.lignes, boutons: pose?.paires }),
);
dire("un compteur par ligne", pose?.comptes === EN_VENTE, `${pose?.comptes}`);
dire("la barre de validation est à la fin du bloc", pose?.barreALaFin === true);
dire(
  "et la note dit que rien ne part sans le joueur",
  pose?.note.includes("Rien ne part sans toi"),
  pose?.note,
);

// ── 1 bis · LES SPRITES ET LES FICHES, 4 DÉCEMBRE ──────────────────
//
//  « boutique : ajoute les sprites » et « mettre la description des
//  CT ». Deux pièges se tiennent là, et aucun des deux ne se voit
//  dans le HTML :
//
//  1 · les CT n'ont PAS de balise `<img>` — leur pastille est un fond
//      posé par dix-huit règles de `09-boutique.css` sur
//      `[data-wm-type]`. Une faute de frappe sur un type français, et
//      cette CT n'a pas d'image, en silence.
//  2 · `.wm-boutique__note` appartient au MODULE. La fiche d'une CT
//      s'appelle `__fiche` pour cette raison, et c'est ce harnais qui
//      l'a dit.
console.log("\n── CHAQUE LIGNE A SON IMAGE ET CHAQUE CT SA FICHE ─────");
//  ON ATTEND QUE LES IMAGES SOIENT VRAIMENT LÀ. `loading="lazy"` ne
//  charge que ce qui est à l'écran : sans ce passage en `eager`, trois
//  vignettes sur cent trente-quatre seraient mesurées, et le harnais
//  dirait « tout passe » — c'est le piège déjà payé le 7 décembre sur
//  les photos d'arènes.
await p.evaluate(async () => {
  const toutes = [...document.querySelectorAll("img.wm-boutique__sprite")];
  for (const i of toutes) i.loading = "eager";
  await Promise.all(toutes.map((i) => i.decode().catch(() => {})));
});
//  UNE IMAGE RATÉE SE REDEMANDE, TROIS FOIS AU PLUS. Elles viennent du
//  vrai réseau (voir la route) et l'une ou l'autre se perd au hasard ;
//  celle qui n'existe pas répond 404 les trois fois, et reste accusée.
for (let essai = 0; essai < 3; essai++) {
  const ratees = await p.evaluate(async () => {
    const r = [...document.querySelectorAll("img.wm-boutique__sprite")]
      .filter((i) => i.complete && i.naturalWidth === 0);
    await Promise.all(r.map((i) =>
      new Promise((fini) => {
        i.addEventListener("load", fini, { once: true });
        i.addEventListener("error", fini, { once: true });
        const u = i.src;
        i.src = "";
        i.src = u;
        setTimeout(fini, 4000);
      })
    ));
    return r.length;
  });
  if (ratees === 0) break;
}
const images = await p.evaluate(() => {
  //  LES DEUX RAYONS. La mesure ne visait que `.wm-boutique` depuis
  //  que le comptoir de rachat partage ses classes — et les sprites
  //  du comptoir ne regardaient donc plus personne.
  const lignes = [...document.querySelectorAll(".wm-boutique__liste li")];
  const sansImage = [];
  for (const li of lignes) {
    const s = li.querySelector(".wm-boutique__sprite");
    if (s === null) {
      sansImage.push(li.querySelector(".wm-boutique__nom")?.textContent ?? "?");
      continue;
    }
    //  LE FOND EST-IL VRAIMENT POSÉ ? `background-image: none` est ce
    //  que rend un `[data-wm-type="…"]` que la feuille ne connaît pas.
    const fond = getComputedStyle(s).backgroundImage;
    const estCt = s.classList.contains("wm-boutique__sprite--ct");
    //  `naturalWidth` ET PAS `src`. Une adresse en 404 laisse `src`
    //  rempli : c'est ce qui a laissé passer la Fleur Sucrée, dont le
    //  sprite n'existait pas au commit épinglé. Seul `naturalWidth`
    //  dit que l'image EST ARRIVÉE.
    const arrivee = s instanceof HTMLImageElement && s.complete &&
      s.naturalWidth > 0;
    if (estCt ? fond === "none" : !arrivee) {
      sansImage.push(li.querySelector(".wm-boutique__nom")?.textContent ?? "?");
    }
  }
  const fiches = [...document.querySelectorAll(".wm-boutique__fiche")];
  const premiere = fiches[0]?.textContent.trim() ?? "";
  return {
    sansImage,
    objets: lignes.filter((l) => l.querySelector("img.wm-boutique__sprite")).length,
    ct: fiches.length,
    premiere,
  };
});
dire(
  "aucune ligne sans image",
  images.sansImage.length === 0,
  images.sansImage.slice(0, 5).join(", "),
);
//  TRENTE-QUATRE : le catalogue. Le comptoir de rachat n'est plus
//  dans le message depuis le 8 décembre — ses cartes viennent du sac,
//  et elles sont mesurées plus bas, avec un sac.
dire("les objets du catalogue ont leur sprite", images.objets === EN_VENTE, `${images.objets}`);
//  LES CT NE SONT PLUS ICI depuis le 7 décembre : « la boutique est
//  trop longue, on va mettre les CT dans la boutique spéciale ». Elles
//  sont mesurées plus bas, dans LEUR message — et ce qui compte ici
//  est qu'il n'en reste aucune, sinon le catalogue regrossirait sans
//  qu'on le voie.
dire("et plus aucune CT dans la boutique générale", images.ct === 0, `${images.ct}`);

//  LES DEUX MESSAGES TIENNENT DANS UN MESSAGE. Forumactif coupe à
//  65 535 caractères, sans prévenir et sans rien dire. Ensemble, les
//  deux rayons en faisaient 63 761 — 1 774 de marge, c'est-à-dire plus
//  de place pour un seul objet. Séparés, chacun respire ; ce harnais
//  est le seul endroit qui le mesure, et le jour où l'un des deux
//  grossit, c'est lui qui criera.
for (const [nom, texte] of [["la boutique générale", CATALOGUE], ["les CT", CT]]) {
  dire(
    `${nom} tient sous les 65 535 caractères de Forumactif`,
    texte.length < 65535,
    `${texte.length} caractères, ${65535 - texte.length} de marge`,
  );
}

// ── LE COMPTOIR DE RACHAT ─────────────────────────────────────────
//
//  « pour vendre un objet du sac, tu ne vends que ce que tu as, et ça
//  doit s'afficher comme dans le sac + affiche le nombre qu'on a »
//  — 8 décembre.
//
//  LE SAC DE TEST contient trois Poké Ball, deux Potions et un
//  fossile. Le fossile est là EXPRÈS : il n'a pas de prix d'achat,
//  donc il ne doit pas apparaître — c'est la règle qui couvre d'un
//  coup les fossiles, les bons et les objets d'événement.
const SAC = [
  { objetId: 990001, quantite: 3 },
  { objetId: 990020, quantite: 2 },
  { objetId: 991001, quantite: 1 },
];

console.log("\n── DEUX ONGLETS, ACHETER ET VENDRE ────────────────────");
{
  //  « fais plutôt un onglet Acheter et un onglet Vendre »
  //  — 8 décembre. Le dossier est celui du dépôt : radio et CSS, sans
  //  une ligne de JavaScript. Ce qui se mesure, c'est qu'il MONTRE et
  //  CACHE vraiment — un dossier dont les deux panneaux s'affichent
  //  ensemble n'est pas un dossier, c'est une page avec des titres.
  const p = await monter({ sac: SAC });
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => {
    const visible = (s) => {
      const e = document.querySelector(s);
      return e !== null && e.getBoundingClientRect().height > 0;
    };
    const onglets = [...document.querySelectorAll(".wm-dossier__onglets label")]
      .map((l) => l.textContent.trim());
    const etiquettes = [...document.querySelectorAll(".wm-dossier__onglets label")];
    const largeurs = etiquettes.map((l) => Math.round(l.getBoundingClientRect().width));
    const rangee = Math.round(
      document.querySelector(".wm-dossier__onglets").getBoundingClientRect().width,
    );
    const avant = { achat: visible(".wm-boutique"), vente: visible(".wm-revente") };
    //  ON CLIQUE SUR L'ÉTIQUETTE, comme le ferait un joueur : c'est
    //  elle qui coche le bouton caché.
    [...document.querySelectorAll(".wm-dossier__onglets label")]
      .find((l) => /Vendre/.test(l.textContent)).click();
    const apres = { achat: visible(".wm-boutique"), vente: visible(".wm-revente") };
    return {
      onglets,
      avant,
      apres,
      largeurs,
      rangee,
      memeLargeur: new Set(largeurs).size === 1,
      //  TOUTE LA LARGEUR, aux gouttières près : deux étiquettes et
      //  un écart de 8 px.
      toutePlace: largeurs.reduce((a, b) => a + b, 0) >= rangee - 12,
      //  CHACUN SON DESSIN. Une classe que la feuille ne connaît pas
      //  rend `mask-image: none` : l'onglet garderait son mot et
      //  perdrait l'icône, en silence.
      sansIcone: etiquettes.filter((l) => {
        const m = getComputedStyle(l, "::before");
        return (m.maskImage ?? m.webkitMaskImage) === "none";
      }).map((l) => l.textContent.trim()),
    };
  });
  dire(
    "deux onglets, dans cet ordre",
    vu.onglets.join(" · ") === "Acheter · Vendre",
    vu.onglets.join(" · "),
  );
  //  « fais les onglets plus gros, prend toute la largeur » et
  //  « ajoute une icône pour acheter et vendre » — 8 décembre.
  dire("ils font la même largeur", vu.memeLargeur === true, JSON.stringify(vu.largeurs));
  dire(
    "et ils prennent toute la largeur",
    vu.toutePlace === true,
    `${vu.largeurs.reduce((a, b) => a + b, 0)} sur ${vu.rangee}`,
  );
  dire("chacun porte son icône", vu.sansIcone.length === 0, vu.sansIcone.join(" · "));
  //  ACHETER EST OUVERT EN ARRIVANT : c'est ce qu'on vient faire neuf
  //  fois sur dix, et un sujet qui s'ouvre sur un comptoir vide pour
  //  qui n'a pas de carnet serait un mauvais accueil.
  dire(
    "« Acheter » est ouvert en arrivant",
    vu.avant.achat === true && vu.avant.vente === false,
    JSON.stringify(vu.avant),
  );
  dire(
    "et cliquer « Vendre » échange les deux",
    vu.apres.achat === false && vu.apres.vente === true,
    JSON.stringify(vu.apres),
  );
  await p.close();
}

console.log("\n── VENDRE UN OBJET DU SAC ─────────────────────────────");
{
  //  ── D'ABORD SANS CARNET ─────────────────────────────────────────
  const muet = await monter({});
  await muet.waitForTimeout(250);
  const sansCarnet = await muet.evaluate(() => {
    const hote = document.querySelector(".wm-revente [data-wm-revente-liste]");
    return {
      cartes: hote?.querySelectorAll("li[data-wm-objet]").length ?? -1,
      dit: hote?.textContent.trim() ?? "",
      bouton: document.querySelector(".wm-revente .wm-boutique__valider") !== null,
    };
  });
  //  PAS DE LISTE VIDE, ET PAS DE COMPTEURS. « tu n'as rien à vendre »
  //  à quelqu'un dont on n'a pas lu le sac ferait renoncer quelqu'un
  //  qui avait de quoi.
  dire("sans carnet, aucune carte", sansCarnet.cartes === 0, `${sansCarnet.cartes}`);
  dire(
    "mais une phrase qui dit quoi faire",
    /carnet/i.test(sansCarnet.dit),
    sansCarnet.dit.slice(0, 60),
  );
  dire("et pas de bouton", sansCarnet.bouton === false);
  await muet.close();

  //  ── PUIS AVEC LE SAC ────────────────────────────────────────────
  const p = await monter({ sac: SAC });
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => {
    const comptoir = document.querySelector(".wm-revente");
    const boutique = document.querySelector(".wm-boutique");
    const cartes = [...comptoir.querySelectorAll("li[data-wm-objet]")];
    const prix = (bloc, id) =>
      Number(
        (bloc.querySelector(`li[data-wm-objet="${id}"] .wm-boutique__prix`)
          ?.textContent ?? "").replace(/[^\d]/g, ""),
      );
    return {
      dehors: !boutique.contains(comptoir),
      combien: cartes.length,
      ids: cartes.map((c) => Number(c.dataset.wmObjet)),
      //  « AFFICHE LE NOMBRE QU'ON A ».
      avoirs: cartes.map((c) => c.querySelector(".wm-boutique__avoir")?.textContent ?? ""),
      //  LA MOITIÉ, ARRONDIE VERS LE BAS, vérifiée contre le prix
      //  d'achat affiché dans le catalogue juste au-dessus.
      moities: [990001, 990020].map((id) => [prix(boutique, id), prix(comptoir, id)]),
      //  LES POCHES DU CARNET, et dans leur ordre.
      poches: [...comptoir.querySelectorAll(".wm-boutique__famille")]
        .map((h) => h.textContent.trim()),
      bouton: comptoir.querySelector(".wm-boutique__valider")?.textContent ?? "",
      fondAvoir: (() => {
        const a = comptoir.querySelector(".wm-boutique__avoir");
        return a === null ? "" : getComputedStyle(a).backgroundColor;
      })(),
      avoirAccent: (() => {
        const a = comptoir.querySelector(".wm-boutique__avoir");
        const n = comptoir.querySelector(".wm-boutique__article");
        if (a === null || n === null) return false;
        return getComputedStyle(a).backgroundColor !==
          getComputedStyle(n).backgroundColor;
      })(),
    };
  });
  dire("le comptoir est HORS du bloc de la boutique", vu.dehors === true);
  //  LE FOSSILE N'EST PAS LÀ : il n'a pas de prix d'achat.
  dire("il ne montre que ce qui se revend", vu.combien === 2, vu.ids.join(", "));
  dire("et jamais un fossile", !vu.ids.includes(991001), vu.ids.join(", "));
  dire(
    "chaque carte dit combien on en a",
    vu.avoirs.join(" ") === "×3 ×2",
    vu.avoirs.join(" "),
  );
  //  ET ELLE SE DÉTACHE : la règle des pastilles de chiffres vaut
  //  plus cher en spécificité, et repeignait « ×3 » en sable au
  //  milieu des autres. C'est la borne du compteur, pas une
  //  caractéristique de l'objet.
  dire("et elle se détache des pastilles ordinaires", vu.avoirAccent === true, vu.fondAvoir);
  dire(
    "à la moitié du prix d'achat, arrondie vers le bas",
    vu.moities.every(([achat, vente]) => achat > 0 && vente === Math.floor(achat / 2)),
    JSON.stringify(vu.moities),
  );
  //  « ça doit s'afficher comme dans le sac » : `sacRange`, la
  //  fonction du carnet, et ses poches dans son ordre à elle.
  dire(
    "rangé en poches, comme le carnet",
    vu.poches.join(" · ") === "Pour attraper · Pour soigner",
    vu.poches.join(" · "),
  );
  dire(
    "son bouton dit « Rien à vendre » tant qu'on n'a rien posé",
    vu.bouton === "Rien à vendre",
    vu.bouton,
  );

  //  ── ON NE VEND PAS CE QU'ON N'A PAS ─────────────────────────────
  //
  //  Trois Poké Ball au sac : le « + » s'arrête à trois. Le serveur
  //  refuserait de toute façon, mais laisser monter le compteur
  //  jusqu'à 99 sur un sac qui en contient trois, c'est promettre un
  //  refus.
  const borne = await p.evaluate(() => {
    const plus = [...document.querySelectorAll(
      '.wm-revente li[data-wm-objet="990001"] .wm-boutique__pas',
    )].find((b) => b.textContent.trim() === "+");
    for (let i = 0; i < 9; i++) plus.click();
    return document.querySelector(
      '.wm-revente li[data-wm-objet="990001"] .wm-boutique__compte',
    ).textContent;
  });
  dire("le « + » s'arrête à ce qu'on possède", borne === "3", `« ${borne} »`);

  //  ── LES DEUX PANIERS NE SE MÉLANGENT PAS ────────────────────────
  //
  //  C'est LA règle de ce rayon. Les deux blocs vivent dans le même
  //  message : si l'un écrasait l'autre, vendre annulerait l'achat
  //  qu'on venait de poser.
  await p.evaluate(() => {
    const plus = [...document.querySelectorAll(
      '.wm-boutique li[data-wm-objet="990002"] .wm-boutique__pas',
    )].find((b) => b.textContent.trim() === "+");
    plus.click();
    document.querySelector(".wm-boutique .wm-boutique__valider").click();
    document.querySelector(".wm-revente .wm-boutique__valider").click();
  });
  const texte = await lire(p);
  dire("le panier d'achat est écrit", /\[\[WM-PANIER:990002x1\]\]/.test(texte), texte);
  dire(
    "la vente aussi, dans son propre bloc",
    /\[\[WM-REVENTE:990001x3\]\]/.test(texte),
    texte,
  );
  dire(
    "et aucun des deux n'a effacé l'autre",
    /WM-PANIER/.test(texte) && /WM-REVENTE/.test(texte),
  );
  await p.close();
}

// ── LES DEUX RAYONS SE RESSEMBLENT ────────────────────────────────
//
//  « tu as mis le prix à droite pour les balls et à gauche pour les
//  CT. Reste sur le même format. » — 8 décembre.
//
//  Les deux rayons partagent la même feuille, donc rien ne devrait
//  différer — et c'est exactement pour ça qu'il faut le MESURER :
//  une carte de CT porte deux enfants de plus (les faits, la mention
//  « inerte »), et c'est le genre d'écart qui se voit sur la page
//  bien avant de se voir dans le code.
console.log("\n── LE MÊME PIED DANS LES DEUX RAYONS ──────────────────");
{
  const ou = async (rayon) => {
    const p = await monter({ largeur: 1100, rayon });
    const vu = await p.evaluate(() => {
      const carte = document.querySelector(".wm-boutique__article");
      const c = carte.getBoundingClientRect();
      const prix = carte.querySelector(".wm-boutique__prix").getBoundingClientRect();
      const pas = carte.querySelector(".wm-boutique__pas").getBoundingClientRect();
      return {
        //  À QUELLE DISTANCE DU BORD DROIT DE SA CARTE, en pixels.
        prixDuBordDroit: Math.round(c.right - prix.right),
        pasDuBordGauche: Math.round(pas.left - c.left),
        prixApresLesPas: prix.left > pas.right,
      };
    });
    await p.close();
    return vu;
  };
  const objets = await ou(CATALOGUE);
  const ct = await ou(CT);
  dire(
    "le prix est à la même distance du bord dans les deux",
    objets.prixDuBordDroit === ct.prixDuBordDroit,
    `objets ${objets.prixDuBordDroit}, CT ${ct.prixDuBordDroit}`,
  );
  dire(
    "et les boutons aussi",
    objets.pasDuBordGauche === ct.pasDuBordGauche,
    `objets ${objets.pasDuBordGauche}, CT ${ct.pasDuBordGauche}`,
  );
  dire(
    "le prix vient après les boutons, des deux côtés",
    objets.prixApresLesPas === true && ct.prixApresLesPas === true,
    JSON.stringify({ objets: objets.prixApresLesPas, ct: ct.prixApresLesPas }),
  );
}

// ── LE PANIER SE LIT, SANS REMONTER LE CATALOGUE ──────────────────
//
//  « Avec un suivi de son panier dans le message. » — 8 décembre.
//
//  Le panier existait depuis octobre : un compteur sur chaque carte,
//  un total sur le bouton. Mais pour savoir CE QU'IL Y AVAIT DEDANS il
//  fallait remonter le catalogue et relire trente-quatre compteurs.
console.log("\n── LE RÉCAPITULATIF DU PANIER ─────────────────────────");
{
  const p = await monter({});
  const avant = await p.evaluate(() => {
    const r = document.querySelector(".wm-boutique__recap");
    return { existe: r !== null, cache: r?.hidden ?? null };
  });
  dire("il existe", avant.existe === true);
  //  CACHÉ TANT QUE LE PANIER EST VIDE : un encadré « votre panier est
  //  vide » sur une page où l'on n'a encore rien fait est du bruit.
  dire("et il reste caché tant qu'on n'a rien pris", avant.cache === true);

  await pas(p, 990001, "+", 3);
  await pas(p, 990020, "+", 1);
  const plein = await p.evaluate(() => {
    const r = document.querySelector(".wm-boutique__recap");
    const lignes = [...r.querySelectorAll(".wm-boutique__ligne")];
    return {
      cache: r.hidden,
      combien: lignes.length,
      premiere: lignes[0]?.textContent.trim() ?? "",
      //  LE SOUS-TOTAL EST CELUI DE LA LIGNE, pas le prix unitaire :
      //  trois Poké Ball à 200 font 600, et c'est ce chiffre-là qu'on
      //  vérifie avant de commander.
      sousTotal: lignes[0]?.querySelector(".wm-boutique__sous-total")
        ?.textContent.trim() ?? "",
    };
  });
  dire("il se montre dès qu'on prend quelque chose", plein.cache === false);
  dire("une ligne par article", plein.combien === 2, `${plein.combien}`);
  dire(
    "qui dit combien et quoi",
    /3\s*×/.test(plein.premiere) &&
      /Poké Ball/.test(plein.premiere),
    plein.premiere,
  );
  dire("et le sous-total de la ligne", /600/.test(plein.sousTotal), plein.sousTotal);

  //  LE « × » RETIRE LA LIGNE ENTIÈRE. Sans lui, défaire un panier de
  //  trois Poké Ball demande de remonter au catalogue et de cliquer
  //  trois fois sur « − » : le geste que cette liste doit éviter.
  await p.evaluate(() => {
    document.querySelector(".wm-boutique__ligne .wm-boutique__oter").click();
  });
  const apres = await p.evaluate(() => {
    const r = document.querySelector(".wm-boutique__recap");
    return {
      combien: r.querySelectorAll(".wm-boutique__ligne").length,
      //  ET LE COMPTEUR DE LA CARTE SUIT : les deux montrent le même
      //  panier, ils ne peuvent pas se contredire.
      compteur: document.querySelector('li[data-wm-objet="990001"] .wm-boutique__compte')
        ?.textContent ?? "?",
    };
  });
  dire("le « × » retire la ligne entière", apres.combien === 1, `${apres.combien}`);
  dire(
    "et le compteur de la carte retombe à zéro",
    apres.compteur === "0",
    `« ${apres.compteur} »`,
  );
  await p.close();
}

// ── CE QUE VEULENT DIRE LES PASTILLES ──────────────────────────────
//
//  « Ajoute des infobulles pour dire à quoi correspond "physique", "40",
//  "100", "10" » — 23 décembre. On survole pour de vrai, et on touche.
console.log("\n── LES INFOBULLES DES CT ──────────────────────────────");
for (const largeur of [1100, 390, 320]) {
  const p = await monter({ largeur, rayon: CT });
  const carte = p.locator('li[data-wm-objet="992000"]');
  await carte.scrollIntoViewIfNeeded();
  const lues = [];
  for (const c of [".wm-cat--physique", ".wm-pu", ".wm-pr", ".wm-pp"]) {
    if (largeur === 1100) await carte.locator(c).hover();
    else await carte.locator(c).click();
    await p.waitForTimeout(200);
    lues.push(
      await carte.locator(c).evaluate((e) => {
        const b = e.querySelector(".wm-infobulle");
        if (b === null) return null;
        const r = b.getBoundingClientRect();
        const s = getComputedStyle(b);
        return {
          dit: b.innerText.replace(/\s+/g, " ").trim(),
          vue: s.visibility === "visible" && Number(s.opacity) > 0.9,
          dedans: r.left >= 0 && r.right <= document.documentElement.clientWidth,
          seule: [...document.querySelectorAll(".wm-infobulle--fait")]
            .filter((x) => getComputedStyle(x).visibility === "visible").length === 1,
        };
      }),
    );
    if (Deno.args.includes("--photo-ct") && c === ".wm-pp") {
      await p.screenshot({ path: `/tmp/ct-${largeur}.png` });
    }
  }
  dire(
    `à ${largeur} px, les quatre pastilles s'expliquent, une à la fois, dans l'écran`,
    lues.every((l) => l !== null && l.vue && l.dedans && l.seule),
    JSON.stringify(lues.map((l) => [l?.vue, l?.dedans, l?.seule])),
  );
  if (largeur === 1100) {
    dire(
      "   et chacune dit son nom",
      ["Attaque physique", "Puissance : 80", "Précision : 85", "PP : 20"]
        .every((m, i) => lues[i]?.dit.startsWith(m)),
      JSON.stringify(lues.map((l) => l?.dit)),
    );
  }
  await p.close();
}

// ── LE SUJET DES CT : CENT FICHES, UN PANIER À LUI ─────────────────
console.log("\n── LA BOUTIQUE SPÉCIALE ───────────────────────────────");
{
  const q = await monter({ largeur: 1100, rayon: CT });
  const ct = await q.evaluate(() => {
    const lignes = [...document.querySelectorAll(".wm-boutique__liste li")];
    const sansImage = lignes.filter((li) => {
      //  LA PASTILLE PORTE LE DISQUE, et c'est la CARTE qui porte le
      //  type depuis le 8 décembre — écrit deux fois, il coûtait mille
      //  huit cents caractères sur les cent CT.
      const s = li.querySelector(".wm-boutique__ct");
      //  `getComputedStyle(null)` lève : on sort AVANT de le demander.
      if (s === null) return true;
      return getComputedStyle(s).backgroundImage === "none";
    });
    const carte = document.querySelector(".wm-boutique__article");
    const f = carte?.querySelector(".wm-boutique__dit") ?? null;
    const faits = carte?.querySelector(".wm-boutique__faits") ?? null;
    const prix = carte?.querySelector(".wm-boutique__prix") ?? null;
    return {
      combien: lignes.length,
      //  LE PRIX EST EN BAS DE LA CARTE, sous la description : c'est
      //  ce qui aligne les prix d'une carte à l'autre, et c'est la
      //  seule disposition où on les compare sans les chercher.
      prixSousLEffet: f === null || prix === null
        ? false
        : prix.getBoundingClientRect().top >= f.getBoundingClientRect().bottom - 1,
      fiches: document.querySelectorAll(".wm-boutique__dit").length,
      sansImage: sansImage.length,
      premiere: ((faits?.textContent ?? "") + " " + (f?.textContent ?? "")).trim()
        .slice(0, 90),
      //  LES MOTS « puissance », « précision » et « PP » ONT QUITTÉ LE
      //  MESSAGE le 8 décembre : ce sont des pictogrammes, et le mot
      //  est rendu en texte généré pour les lecteurs d'écran. On
      //  vérifie donc les pastilles, pas les mots — et qu'un
      //  pictogramme est bien peint sur chacune.
      pastilles: {
        categorie: faits?.querySelector('[class^="wm-cat--"]')?.textContent ?? "",
        puissance: faits?.querySelector(".wm-pu")?.textContent ?? "",
        precision: faits?.querySelector(".wm-pr")?.textContent ?? "",
        pp: faits?.querySelector(".wm-pp")?.textContent ?? "",
      },
      sansPicto: [...(faits?.children ?? [])].filter((e) => {
        const m = getComputedStyle(e, "::before");
        return (m.maskImage ?? m.webkitMaskImage) === "none";
      }).map((e) => e.className),
      //  UN SEUL BLOC, DONC UN SEUL PANIER : c'est toute la raison du
      //  déménagement. Deux rayons dans un message n'en auraient eu
      //  qu'un pour les deux.
      blocs: document.querySelectorAll(".wm-boutique").length,
      versLaGenerale: [...document.querySelectorAll("a")]
        .some((a) => /t977/.test(a.getAttribute("href") ?? "")),
    };
  });
  dire("les cent CT sont là", ct.combien === 100, `${ct.combien}`);
  dire("chacune dit ce qu'elle fait", ct.fiches === 100, `${ct.fiches}`);
  dire("et sa pastille de type", ct.sansImage === 0, `${ct.sansImage} sans image`);
  dire(
    "la carte porte le type, les chiffres et l'effet",
    //  « Normal » AVEC SA MAJUSCULE, depuis le 8 décembre : la
    //  pastille portait « electrik », « tenebres », « fee » — les
    //  clés CSS, minuscules et sans accent. Elle porte maintenant le
    //  nom que le forum écrit.
    /Normal/.test(ct.premiere) && ct.pastilles.categorie === "physique" &&
      ct.pastilles.puissance === "80" && ct.pastilles.precision === "85" &&
      ct.pastilles.pp === "20",
    JSON.stringify(ct.pastilles),
  );
  //  CHAQUE PASTILLE A SON DESSIN. Une classe que la feuille ne
  //  connaît pas rend `mask-image: none` : la pastille garderait son
  //  chiffre et perdrait ce qui dit de quoi il s'agit, en silence.
  dire(
    "et chacune porte son pictogramme",
    ct.sansPicto.length === 1 && /wm-type/.test(ct.sansPicto[0]),
    ct.sansPicto.join(" · "),
  );
  dire("et le prix vient après, en pied de carte", ct.prixSousLEffet);
  dire("un seul bloc, donc un seul panier", ct.blocs === 1, `${ct.blocs}`);
  dire("et un renvoi vers la boutique générale", ct.versLaGenerale);
  //  LA FICHE ET LA MENTION « inerte » SE LISENT, et c'est ici qu'on le
  //  mesure depuis que les CT ont déménagé : la mention est la seule du
  //  dépôt écrite en gris sur gris, et trente et une CT la portent.
  for (const [quoi, r] of await contrastes(q, [".wm-boutique__dit", ".wm-boutique__inerte"])) {
    dire(`${quoi} : ${r} contre son fond`, r !== null && r >= 4.5, `${r}`);
  }
  await q.evaluate(() => document.body.classList.add("wm-sombre"));
  await q.waitForTimeout(120);
  for (
    const [quoi, r] of await contrastes(
      q,
      [".wm-boutique__dit", ".wm-boutique__inerte"],
      "rgb(0, 0, 0)",
    )
  ) {
    dire(`sombre · ${quoi} : ${r} contre son fond`, r !== null && r >= 4.5, `${r}`);
  }
  await q.close();
}

// ── 2 · LA DEMANDE DU 15 OCTOBRE ───────────────────────────────────
console.log("\n── UN « + » NE TOUCHE PAS AU MESSAGE ──────────────────");
await p.evaluate(() => {
  const c = document.querySelector("#text_editor_textarea");
  c.value = "Bonjour, je voudrais ceci.";
  c.dispatchEvent(new Event("input", { bubbles: true }));
});
await pas(p, BALL, "+", 3);
await pas(p, POTION, "+", 2);
const apresClics = await lire(p);
dire(
  "CINQ CLICS, ET LE TEXTE EST INTACT — c'est ce qu'elle a demandé",
  apresClics === "Bonjour, je voudrais ceci.",
  JSON.stringify(apresClics),
);
const vu = await p.evaluate(() => {
  const compte = (id) =>
    document.querySelector(`li[data-wm-objet="${id}"] .wm-boutique__compte`).textContent.trim();
  const pris = (id) =>
    document.querySelector(`li[data-wm-objet="${id}"]`).classList.contains(
      "wm-boutique__article--pris",
    );
  return {
    ball: compte(990001),
    potion: compte(990020),
    ballPrise: pris(990001),
    hyperPrise: pris(990003),
    titre: document.querySelector('li[data-wm-objet="990001"] .wm-boutique__compte').title,
  };
});
dire(
  "mais le panier se voit DANS LA PAGE : compteurs et lignes prises",
  vu.ball === "3" && vu.potion === "2" && vu.ballPrise && !vu.hyperPrise,
  JSON.stringify(vu),
);
dire(
  "le sous-total est en infobulle à partir de deux",
  vu.titre === "600 ₽",
  JSON.stringify(vu.titre),
);
const b1 = await bouton(p);
dire(
  "et le bouton annonce le total",
  b1.libelle === "Commander — 5 articles, 1 200 ₽" && !b1.eteint,
  JSON.stringify(b1),
);

// ── 3 · « Commander » écrit, une fois ──────────────────────────────
console.log("\n── « COMMANDER » ÉCRIT LE BLOC, UNE SEULE FOIS ────────");
await commander(p);
const apresCommande = await lire(p);
dire(
  "le bloc arrive après le texte du joueur",
  apresCommande.startsWith("Bonjour, je voudrais ceci.") && apresCommande.includes("WM-PANIER"),
  JSON.stringify(apresCommande),
);
await commander(p);
await commander(p);
const troisFois = await lire(p);
dire(
  "trois clics ne font pas trois blocs",
  (troisFois.match(/WM-PANIER/g) ?? []).length === 1,
  JSON.stringify(troisFois),
);

// ── 4 · le panier vidé ─────────────────────────────────────────────
console.log("\n── VIDER LE PANIER ────────────────────────────────────");
p = await monter();
await pas(p, BALL, "+", 2);
await pas(p, BALL, "−", 2);
const vide = await bouton(p);
dire(
  "à zéro, le bouton s'éteint et le dit",
  vide.eteint === true && vide.libelle === "Panier vide",
  JSON.stringify(vide),
);
dire(
  "et il reste VISIBLE, pas caché",
  await p.evaluate(() => {
    const b = document.querySelector(".wm-boutique__valider");
    return b.getClientRects().length > 0 && getComputedStyle(b).display !== "none";
  }),
);
await commander(p);
dire(
  "cliquer un bouton éteint n'écrit rien",
  (await lire(p)) === "",
  JSON.stringify(await lire(p)),
);

// ── 5 · LE CAS QUI COÛTERAIT UNE COMMANDE ──────────────────────────
console.log("\n── ENVOYER SANS AVOIR CLIQUÉ « COMMANDER » ────────────");
p = await monter();
await p.evaluate(() => {
  const c = document.querySelector("#text_editor_textarea");
  c.value = "Je prends ça.";
  c.dispatchEvent(new Event("input", { bubbles: true }));
});
await pas(p, POTION, "+", 1);
dire("avant l'envoi, le texte est celui du joueur", !(await lire(p)).includes("WM-PANIER"));
await envoyer(p);
const parti = await lire(p);
dire(
  "À L'ENVOI, LE PANIER PART QUAND MÊME — sinon la commande est perdue",
  parti.startsWith("Je prends ça.") && parti.includes("WM-PANIER"),
  JSON.stringify(parti),
);
dire(
  "et une seule fois",
  (parti.match(/WM-PANIER/g) ?? []).length === 1,
  JSON.stringify(parti),
);

p = await monter();
await p.evaluate(() => {
  const c = document.querySelector("#text_editor_textarea");
  c.value = "Juste un mot, je n'achète rien.";
  c.dispatchEvent(new Event("input", { bubbles: true }));
});
await envoyer(p);
dire(
  "PANIER VIDE : on n'écrit RIEN à l'envoi",
  (await lire(p)) === "Juste un mot, je n'achète rien.",
  JSON.stringify(await lire(p)),
);

// ── 6 · sans formulaire, le catalogue reste lisible ────────────────
// ── LA BOURSE ───────────────────────────────────────────────────────
//
//  « est-ce qu'on peut afficher aussi combien j'ai de pokédollars pour
//  savoir si je vais en avoir assez pour acheter ce que je souhaite ? »
//  — 8 décembre 2026.
//
//  LE HARNAIS SERT 4 200 ₽ (voir la route `/rest/v1/rpc/`). Tous les
//  chiffres ci-dessous en découlent, et c'est voulu : une attente
//  écrite en dur se désaccorderait de la feinte au premier changement.
// ── LES MESSAGES DESSINÉS ───────────────────────────────────────────
//
//  « Quand je dois acheter ou vendre, est-ce qu'on peut générer une
//  jolie réponse : Je souhaite acheter/vendre ces objets : (afficher
//  les objets en card avec le nom, le sprite et le nombre, ainsi que le
//  prix total) et le prix total d'achat. Afficher combien je perds
//  d'argent et donc combien il me reste. (…) On doit bien distinguer le
//  message d'achat du message de vente. De même, si tu peux faire une
//  jolie réponse par le Maître du Jeu, ce serait super. »
//  — 8 décembre 2026.
console.log("\n── LES MESSAGES DESSINÉS ──────────────────────────────");
{
  const p = await monter({ sac: SAC, messages: MESSAGES });
  await p.waitForTimeout(600);
  const vu = await p.evaluate(() => {
    const prop = (c) => {
      const e = document.querySelector(c);
      if (e === null) return null;
      const txt = (s) =>
        (e.querySelector(s)?.textContent ?? "").trim()
          .replace(/[\u202f\u00a0]/g, " ");
      return {
        surtitre: txt(".wm-commande__surtitre"),
        titre: txt(".wm-commande__titre"),
        articles: [...e.querySelectorAll(".wm-commande__article")].map((li) => ({
          nom: (li.querySelector(".wm-commande__nom")?.textContent ?? "").trim(),
          combien: (li.querySelector(".wm-commande__combien")?.textContent ?? "").trim(),
          sousTotal: (li.querySelector(".wm-commande__sous-total")?.textContent ?? "")
            .trim().replace(/[\u202f\u00a0]/g, " "),
          sprite: li.querySelector(".wm-commande__sprite")?.getAttribute("src") ?? null,
          spriteLarge: li.querySelector(".wm-commande__sprite")?.naturalWidth ?? 0,
        })),
        quoi: txt(".wm-commande__quoi"),
        total: txt(".wm-commande__total"),
        teinte: getComputedStyle(e.querySelector(".wm-commande__total")).color,
      };
    };
    return {
      achat: prop(".wm-commande--achat:not(.wm-commande--recu)"),
      vente: prop(".wm-commande--vente:not(.wm-commande--recu)"),
      recu: prop(".wm-commande--recu"),
      //  LE BLOC NE DOIT PLUS ÊTRE LISIBLE : c'est tout le but.
      //
      //  `innerText` ET PLUS `textContent`, DEPUIS LE 11 DÉCEMBRE. Les
      //  deux blocs de la boutique sont désormais masqués par
      //  `marqueurs.ts` — le filet pour le joueur dont le catalogue
      //  n'arrive jamais —, et ce dessinateur pose sa carte À CÔTÉ du
      //  span masqué plutôt que de l'effacer : le marqueur reste dans
      //  la page pour le compte à rebours de la relève, qui a besoin de
      //  savoir que ce message attend une réponse.
      //
      //  `textContent` voit à travers `hidden`, donc il comptait ce
      //  span et criait pour une page parfaitement correcte. Ce qu'on
      //  veut mesurer, c'est ce que le JOUEUR lit — et c'est
      //  `innerText`.
      //  LES MARQUEURS MASQUÉS : combien, et combien se voient quand
      //  même. `offsetParent` à `null` suffit ici — un `hidden` sort du
      //  flux, et on ne cherche pas à attraper un masquage exotique.
      marqueursCaches: [...document.querySelectorAll(".wm-marqueur")]
        .filter((m) => /\[\[WM-(PANIER|REVENTE):/.test(m.textContent ?? "")).length,
      marqueursVisibles: [...document.querySelectorAll(".wm-marqueur")]
        .filter((m) =>
          /\[\[WM-(PANIER|REVENTE):/.test(m.textContent ?? "") && m.offsetParent !== null
        ).length,
      blocsEnClair: (document.body.innerText.match(/\[\[WM-(PANIER|REVENTE):/g) ?? [])
        .length,
      //  LE TEXTE DU JOUEUR RESTE : il a pu écrire un mot avant
      //  d'envoyer, et ce mot est à lui.
      sonMot: document.body.textContent.includes("Bonjour, je prends ça."),
      //  LA MENTION RESTE EN TÊTE DU REÇU : c'est elle qui prévient le
      //  joueur, et la jeter avec le texte le priverait de sa
      //  notification.
      mention: document.querySelector(".wm-commande--recu")
        ?.closest(".content")?.querySelector("a.mentiontag")?.textContent ?? null,
      solde: (document.querySelector(".wm-commande--recu .wm-commande__solde")?.textContent ?? "")
        .trim().replace(/[\u202f\u00a0]/g, " "),
      code: (document.querySelector(".wm-commande--recu .wm-commande__code")?.textContent ?? "").trim(),
      //  LE CATALOGUE N'EST PAS UNE COMMANDE. Le premier message porte
      //  trente-quatre cartes d'articles : si le module l'avait pris
      //  pour une commande, on verrait une quatrième carte.
      combienDeCartes: document.querySelectorAll(".wm-commande").length,
    };
  });

  dire(
    "SEPT CARTES, ET PAS UNE DE PLUS",
    vu.combienDeCartes === 7,
    `${vu.combienDeCartes}`,
  );
  dire("plus aucun bloc en clair", vu.blocsEnClair === 0, `${vu.blocsEnClair}`);
  //  ET IL EST RESTÉ, MASQUÉ. Sans lui, le compte à rebours de la
  //  relève ne saurait pas que ce message attend une réponse : il lit
  //  les marqueurs masqués, et une commande dont le marqueur a été
  //  effacé serait la seule demande du forum sans compteur.
  dire(
    "le marqueur reste dans la page, masqué, pour le compteur",
    vu.marqueursCaches >= 2 && vu.marqueursVisibles === 0,
    `${vu.marqueursCaches} masqué(s), ${vu.marqueursVisibles} visible(s)`,
  );
  dire("le mot du joueur est gardé", vu.sonMot === true);

  //  « La commande pas servie n'est pas codée » — le message 15864, 23
  //  décembre : il restait en texte entre deux cartes.
  const non = await p.evaluate(() =>
    ["16006", "16007"].map((n) => {
      const corps = document.querySelector(`.post--${n} .content`);
      const c = corps.querySelector(".wm-commande--refus");
      return {
        dit: (c?.innerText ?? "").replace(/[\u202f\u00a0]/g, " ").replace(/\s+/g, " ").trim(),
        mention: corps.querySelector("a.mentiontag") !== null,
        police: c === null ? "" : getComputedStyle(c).fontFamily,
        rouge: c === null
          ? ""
          : getComputedStyle(c.querySelector(".wm-commande__surtitre")).color,
      };
    })
  );
  dire(
    "LE REFUS EST UNE CARTE, et dit combien il manque",
    /il te manque 2 970 ₽/i.test(non[0].dit) && /le panier coûte 3 000 ₽/i.test(non[0].dit) &&
      /tu as 30 ₽/i.test(non[0].dit) && non[0].dit.includes("WM-R7DU-QVH") && non[0].mention,
    JSON.stringify(non[0]),
  );
  dire(
    "   et une autre raison s'y lit mot pour mot",
    non[1].dit.includes("Master Ball n'est pas en vente.") && !/manque/i.test(non[1].dit),
    JSON.stringify(non[1].dit),
  );
  dire(
    "   dans la police du forum, avec sa teinte à lui",
    /Nunito/.test(non[0].police) && non[0].rouge !== vu.achat.teinte &&
      non[0].rouge !== vu.vente.teinte,
    JSON.stringify([non[0].police.slice(0, 20), non[0].rouge]),
  );

  //  « Y'a beaucoup de décalage des blocs sur cette réponse » — le
  //  message 15863, 23 décembre : six retours à la ligne avant la
  //  commande, deux avant la vente.
  const serre = await p.evaluate(() => {
    const corps = document.querySelector(".post--16005 .content");
    const cartes = [...corps.querySelectorAll(".wm-commande")]
      .map((c) => c.getBoundingClientRect());
    return {
      dessus: Math.round(cartes[0].top - corps.getBoundingClientRect().top),
      entre: Math.round(cartes[1].top - cartes[0].bottom),
      //  LE BLANC DU JOUEUR, entre ses deux phrases, est à lui.
      siens: corps.querySelectorAll("br").length,
      nombres: [...corps.querySelectorAll(".wm-commande--vente .wm-commande__combien")]
        .map((e) => Math.round(e.getBoundingClientRect().right)),
    };
  });
  dire(
    "AUCUN BLANC AVANT LA COMMANDE NI ENTRE LES DEUX CARTES",
    serre.dessus <= 16 && serre.entre <= 24,
    JSON.stringify(serre),
  );
  dire("   et les retours à la ligne du joueur restent", serre.siens === 2, `${serre.siens}`);
  dire(
    "   et les nombres tombent l'un sous l'autre",
    new Set(serre.nombres).size === 1,
    JSON.stringify(serre.nombres),
  );

  dire(
    "L'ACHAT dit ce qu'il achète, avec ses nombres",
    vu.achat !== null && vu.achat.surtitre === "Commande" &&
      vu.achat.titre === "Je souhaite acheter :" &&
      vu.achat.articles.length === 2 &&
      vu.achat.articles[0].nom === "Poké Ball" &&
      vu.achat.articles[0].combien === "×3" &&
      vu.achat.articles[0].sousTotal === "600 ₽",
    JSON.stringify(vu.achat?.articles),
  );
  dire("et son total", vu.achat?.total === "900 ₽", vu.achat?.total);
  //  LES SPRITES PARTENT POUR DE VRAI (voir la route
  //  `raw.githubusercontent.com`) : `src !== ""` ne prouve rien, c'est
  //  l'erreur qui a laissé 134 vignettes cassées jusqu'au 8 décembre.
  dire(
    "les vignettes s'affichent vraiment",
    vu.achat !== null && vu.achat.articles.every((a) => a.spriteLarge > 0),
    JSON.stringify(vu.achat?.articles.map((a) => [a.nom, a.spriteLarge])),
  );

  dire(
    "LA VENTE compte la moitié et le dit autrement",
    vu.vente !== null && vu.vente.surtitre === "Vente" &&
      vu.vente.titre === "Je souhaite vendre :" &&
      vu.vente.articles[0].sousTotal === "200 ₽" &&
      vu.vente.total === "200 ₽",
    JSON.stringify(vu.vente),
  );
  //  « On doit bien distinguer le message d'achat du message de
  //  vente. » Deux teintes, mesurées : une seule couleur pour les deux
  //  passerait tous les tests de contenu ci-dessus.
  dire(
    "et les deux n'ont pas la même teinte",
    vu.achat.teinte !== vu.vente.teinte,
    `${vu.achat.teinte} vs ${vu.vente.teinte}`,
  );

  dire(
    "LE REÇU du Maître du Jeu devient une carte",
    vu.recu !== null && vu.recu.titre === "JAKE DALZIEL" &&
      vu.recu.articles.length === 2 && vu.recu.total === "−900 ₽",
    JSON.stringify(vu.recu),
  );
  dire("il dit ce qu'il reste", vu.solde === "3 300 ₽", vu.solde);
  //  LES VIGNETTES DU REÇU SE RETROUVENT PAR LE NOM : son texte ne
  //  porte pas d'identifiants, mais les noms sont ceux du catalogue.
  dire(
    "et ses vignettes aussi",
    vu.recu !== null && vu.recu.articles.every((a) => a.spriteLarge > 0),
    JSON.stringify(vu.recu?.articles.map((a) => [a.nom, a.spriteLarge])),
  );
  dire("et il garde son code", vu.code === "WM-RJCE-VCX", vu.code);
  dire("la mention reste en tête", vu.mention === "@Jake Dalziel", `${vu.mention}`);

  //  LA PHOTO CADRE LES TROIS CARTES, et pas la page : elles sont tout
  //  en bas, derrière trente-quatre articles de catalogue.
  //  LA PAGE ENTIÈRE, puis un cadre pris dessus : `clip` se compte
  //  dans la page complète, et la hauteur du viewport n'y suffit pas —
  //  les cartes sont à trois mille pixels du haut.
  const cadre = await p.evaluate(() => {
    const t = [...document.querySelectorAll(".wm-commande")];
    const a = t[0].getBoundingClientRect(), z = t[t.length - 1].getBoundingClientRect();
    return {
      x: Math.max(0, Math.round(a.left + scrollX) - 24),
      y: Math.max(0, Math.round(a.top + scrollY) - 24),
      width: Math.round(a.width) + 48,
      height: Math.round(z.bottom - a.top) + 48,
    };
  });
  await p.screenshot({
    path: `${R}apercu-messages-boutique.png`,
    clip: cadre,
    fullPage: true,
  });
  console.log("photo : apercu-messages-boutique.png");
  await p.close();
}

//  LA BOUTIQUE SPÉCIALE N'A PAS DE COMPTOIR DE RACHAT, et c'est ce qui la
//  laissait muette : ni solde, ni carte. « Quand je poste une demande,
//  pourquoi je vois rien ? » — message 15866, 23 décembre.
console.log("\n── LA BOUTIQUE SPÉCIALE, SANS COMPTOIR DE RACHAT ──────");
{
  const sansRachat = CT.replace(/wm-revente/g, "wm-rien");
  const p = await monter({
    sac: SAC,
    rayon: sansRachat,
    messages: `<div class="post post--16008"><div class="postbody"><div class="content">
<br><br>[[WM-PANIER:992097x1]]</div></div></div>`,
  });
  await p.waitForTimeout(700);
  //  L'IMAGE EST DIFFÉRÉE (`lazy`) : on va la voir avant de la mesurer.
  await p.locator(".post--16008 .wm-commande__sprite").scrollIntoViewIfNeeded();
  await p.waitForTimeout(700);
  const vu = await p.evaluate(() => ({
    revente: document.querySelector(".wm-revente") !== null,
    solde: (document.querySelector(".wm-boutique__bourse")?.textContent ?? "")
      .replace(/[\u202f\u00a0]/g, " "),
    nom: document.querySelector(".post--16008 .wm-commande__nom")?.textContent ?? null,
    prix: (document.querySelector(".post--16008 .wm-commande__total")?.textContent ?? "")
      .replace(/[\u202f\u00a0]/g, " "),
    image: document.querySelector(".post--16008 .wm-commande__sprite")?.naturalWidth ?? 0,
  }));
  dire("le solde s'y affiche", !vu.revente && vu.solde === "Tu as 4 200 ₽.", vu.solde);
  dire(
    "UNE COMMANDE DE CT S'Y VOIT, avec son nom, son prix et son disque",
    /^CT97 — /.test(vu.nom ?? "") && /^[\d ]+ ₽$/.test(vu.prix) && vu.prix !== "0 ₽" &&
      vu.image > 0,
    JSON.stringify(vu),
  );
  await pas(p, 992000, "+", 1);
  const b = await bouton(p);
  dire("et une CT trop chère éteint le bouton", b.eteint, JSON.stringify(b));
  await p.close();
}

console.log("\n── LA BOURSE ──────────────────────────────────────────");
{
  const p = await monter({ sac: SAC });
  await p.waitForTimeout(500);
  const lire = () =>
    p.evaluate(() => {
      const b = document.querySelector(".wm-boutique .wm-boutique__bourse");
      if (b === null) return null;
      const s = getComputedStyle(b);
      const lum = (c) => {
        const [x, y, z] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * x + 0.7152 * y + 0.0722 * z;
      };
      const a = lum(s.color), f = lum(s.backgroundColor);
      const [hi, lo] = [a, f].sort((u, v) => v - u);
      return {
        cache: b.hidden,
        //  LES ESPACES DES MILLIERS SONT INSÉCABLES ÉTROITES (U+202F) :
        //  `toLocaleString("fr-FR")` les pose, et une attente écrite au
        //  clavier avec une espace normale ne correspondra jamais. On
        //  normalise ici plutôt que de coller un caractère invisible
        //  dans chaque ligne de ce fichier.
        texte: (b.textContent ?? "").trim().replace(/[\u202f\u00a0]/g, " "),
        court: b.classList.contains("wm-boutique__bourse--court"),
        contraste: Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100,
        //  ELLE EST ENTRE LE PANIER ET LE BOUTON : on lit ce qu'on a
        //  pris, puis ce que ça laisse, puis on commande.
        avantLeBouton: b.compareDocumentPosition(
          document.querySelector(".wm-boutique .wm-boutique__valider"),
        ) === Node.DOCUMENT_POSITION_FOLLOWING,
      };
    });

  let vu = await lire();
  dire(
    "PANIER VIDE : elle dit seulement ce qu'on a",
    vu !== null && !vu.cache && vu.texte === "Tu as 4 200 ₽." && !vu.court,
    JSON.stringify(vu),
  );
  dire("et elle est posée avant le bouton", vu?.avantLeBouton === true);

  //  UNE POKÉ BALL À 200 ₽ : il doit rester 4 000.
  await pas(p, BALL, "+", 1);
  vu = await lire();
  dire(
    "UN ARTICLE : elle dit ce qu'il restera",
    vu.texte === "Tu as 4 200 ₽ — il te restera 4 000 ₽." && !vu.court,
    vu.texte,
  );

  //  VINGT POTIONS À 300 ₽ = 6 000, plus la ball : 6 200. Il manque
  //  2 000 ₽. C'est le cas qui justifie la pastille.
  await pas(p, POTION, "+", 20);
  vu = await lire();
  dire(
    "TROP CHER : elle dit combien il manque",
    vu.texte === "Tu as 4 200 ₽ — il te manque 2 000 ₽." && vu.court,
    vu.texte,
  );
  //  LE ROUGE RESTE LISIBLE. Il est pris sur les jetons de rareté, qui
  //  passent de justesse : un futur changement de teinte doit tomber
  //  ici, pas chez un joueur.
  dire("et elle reste lisible en rouge", vu.contraste >= 4.5, `${vu.contraste}`);

  //  « Il faut vérifier que j'ai assez d'argent avant de demander » —
  //  23 décembre. Il était cliquable jusque-là, et la demande partait
  //  se faire refuser.
  const eteint = await bouton(p);
  dire(
    "le bouton s'éteint, et dit combien il manque",
    eteint.eteint && eteint.libelle.replace(/[\u202f\u00a0]/g, " ") === "Il te manque 2 000 ₽",
    JSON.stringify(eteint),
  );
  await envoyer(p);
  dire(
    "ET « ENVOYER » NE FAIT PAS PARTIR CE PANIER NON PLUS",
    !(await p.evaluate(() => document.querySelector("#text_editor_textarea").value))
      .includes("WM-PANIER"),
  );

  //  ── LE RAYON DE VENTE COMPTE DANS L'AUTRE SENS ────────────────
  const vente = await p.evaluate(() => {
    const li = document.querySelector(".wm-revente li[data-wm-objet]");
    if (li === null) return null;
    const plus = [...li.querySelectorAll(".wm-boutique__pas")]
      .find((x) => x.textContent.trim() === "+");
    plus.click();
    const b = document.querySelector(".wm-revente .wm-boutique__bourse");
    return {
      texte: (b?.textContent ?? "").trim().replace(/[\u202f\u00a0]/g, " "),
      court: b?.classList.contains("wm-boutique__bourse--court"),
    };
  });
  dire(
    "VENDRE AJOUTE au lieu de retirer",
    vente !== null && /tu auras/.test(vente.texte) && vente.court === false,
    JSON.stringify(vente),
  );
  //  LES DEUX RAYONS PARTAGENT LA MÊME BOURSE : chacun compte son
  //  propre panier, mais tous deux partent du même « Tu as ».
  dire("et les deux partent du même solde", /^Tu as 4 200 ₽/.test(vente.texte), vente.texte);
  await p.close();
}

console.log("\n── LA BOURSE SANS SOLDE ───────────────────────────────");
{
  //  SANS CARNET, PAS DE PASTILLE — et surtout pas « 0 ₽ », qui ferait
  //  croire à une bourse vide à une visiteuse simplement déconnectée.
  const p = await monter();
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() => {
    const b = document.querySelector(".wm-boutique__bourse");
    return { existe: b !== null, cache: b?.hidden, texte: (b?.textContent ?? "").trim() };
  });
  dire(
    "pas de solde connu, pas de pastille",
    vu.existe === true && vu.cache === true && vu.texte === "",
    JSON.stringify(vu),
  );
  await p.close();
}

console.log("\n── VISITEUR DÉCONNECTÉ ────────────────────────────────");
const seul = await monter({ avecFormulaire: false });
const sans = await seul.evaluate(() => ({
  boutons: document.querySelectorAll(".wm-boutique__pas").length,
  barre: document.querySelector(".wm-boutique__barre") !== null,
  lignes: document.querySelectorAll(".wm-boutique li[data-wm-objet]").length,
  prix: document.querySelector(".wm-boutique__prix")?.textContent.trim(),
}));
dire(
  "PAS DE FORMULAIRE, PAS DE BOUTONS — et le catalogue est entier",
  sans.boutons === 0 && sans.barre === false && sans.lignes === EN_VENTE && sans.prix === "200 ₽",
  JSON.stringify(sans),
);
await seul.close();

// ── 7 · ce que ça donne à l'œil ────────────────────────────────────
console.log("\n── CE QUE ÇA DONNE À L'ŒIL ────────────────────────────");
p = await monter();
await pas(p, BALL, "+", 1);
const oeil = await p.evaluate(() => {
  const r = (s) => {
    const e = document.querySelector(s);
    if (e === null) return null;
    const b = e.getBoundingClientRect();
    return {
      x: Math.round(b.left),
      d: Math.round(b.right),
      h: Math.round(b.height),
      l: Math.round(b.width),
    };
  };
  const li = document.querySelector('li[data-wm-objet="990001"]');
  const pasBouton = li.querySelector(".wm-boutique__pas");
  return {
    pas: r(".wm-boutique__pas"),
    valider: r(".wm-boutique__valider"),
    bloc: r(".wm-boutique"),
    //  LES COMMANDES SONT DANS LE PIED, EN FACE DU PRIX. Elles
    //  venaient avant le nom jusqu'au 8 décembre : on lisait la
    //  commande avant la chose commandée. Le pied les met en bas à
    //  droite, au même endroit sur les trente-quatre cartes.
    commandesDansLePied: pasBouton.closest(".wm-boutique__pied") !== null,
    //  ET À GAUCHE DU PRIX, à cause du coin d'outils : en
    //  `position: fixed` en bas à droite, il mord les cent huit
    //  derniers pixels de la colonne et passait par-dessus les
    //  boutons de la dernière carte de chaque rangée.
    commandesAvantLePrix: pasBouton.getBoundingClientRect().left <
      li.querySelector(".wm-boutique__prix").getBoundingClientRect().left,
    //  ET LOIN DU COIN : mesuré sur le bouton le PLUS À DROITE de
    //  la page, pas sur celui de la première carte. C'est la dernière
    //  colonne qui passait dessous ; mesurer la première ne dit rien
    //  d'elle.
    boutonLoinDuBordDroit: (() => {
      const droite = Math.max(
        ...[...document.querySelectorAll(".wm-boutique__pas")]
          .map((b) => b.getBoundingClientRect().right),
      );
      return document.documentElement.clientWidth - droite > 108;
    })(),
  };
});
//  32 ET PAS 44, et c'est un arbitrage assumé : il y a soixante-huit de
//  ces boutons sur la page, et la cible tactile de 44 px tenue partout
//  ailleurs ferait du catalogue une colonne de boutons. Le commentaire
//  de `css/09-boutique.css` annonçait 44 alors que la feuille donne 32 —
//  il a été corrigé le 16 octobre, pas la cote.
dire(
  "LES PAS FONT 32 PX, l'arbitrage assumé de la feuille",
  oeil.pas.h === 32 && oeil.pas.l === 32,
  JSON.stringify(oeil.pas),
);
dire(
  "le bouton « Commander » garde ses 44",
  oeil.valider.h >= 44,
  JSON.stringify(oeil.valider),
);
dire("les commandes sont dans le pied de la carte", oeil.commandesDansLePied === true);
dire("et à gauche du prix", oeil.commandesAvantLePrix === true);
dire("hors d'atteinte du coin d'outils", oeil.boutonLoinDuBordDroit === true);
dire(
  "tout tient dans le bloc",
  oeil.valider.d <= oeil.bloc.d && oeil.pas.x >= oeil.bloc.x,
  JSON.stringify({
    valider: oeil.valider.d,
    pas: oeil.pas.x,
    bloc: [oeil.bloc.x, oeil.bloc.d],
  }),
);
//  LES SIX ENDROITS OÙ IL Y A DU TEXTE. `__fiche` et `__inerte` ne
//  sont plus ici depuis le 7 décembre : ils vivent dans le message des
//  CT, et c'est là qu'on les mesure, plus bas.
const CLAIR = [
  ".wm-boutique__pas",
  ".wm-boutique__nom",
  ".wm-boutique__prix",
  ".wm-boutique__compte",
  ".wm-boutique__note",
];
for (const [quoi, r] of await contrastes(p, CLAIR)) {
  dire(`${quoi} : ${r} contre son fond`, r !== null && r >= 4.5, `${r}`);
}

//  EN THÈME SOMBRE : `body.wm-sombre`, et pas `data-wm-theme` — cet
//  attribut n'est un sélecteur nulle part, et le harnais du messenger a
//  mesuré le thème clair pendant deux semaines en croyant l'inverse.
await p.evaluate(() => document.body.classList.add("wm-sombre"));
await p.waitForTimeout(120);
const sombre = await contrastes(p, [
  ...CLAIR,
  ".wm-boutique__valider",
], "rgb(0, 0, 0)");
for (const [quoi, r] of sombre) {
  dire(`sombre · ${quoi} : ${r} contre son fond`, r !== null && r >= 4.5, `${r}`);
}
await p.close();

//  ── À 360 DE LARGE ────────────────────────────────────────────────
const etroit = await monter({ largeur: 360 });
const serre = await etroit.evaluate(() => {
  const li = document.querySelector('li[data-wm-objet="990001"]');
  const r = (e) => {
    const b = e.getBoundingClientRect();
    return { x: Math.round(b.left), d: Math.round(b.right), h: Math.round(b.height) };
  };
  return {
    pas: r(li.querySelector(".wm-boutique__pas")),
    nom: r(li.querySelector(".wm-boutique__nom")),
    valider: r(document.querySelector(".wm-boutique__valider")),
    ligne: r(li),
    bloc: r(document.querySelector(".wm-boutique")),
  };
});
//  ON MESURE LE BLOC, PAS LA PAGE. Première version : « la page ne
//  déborde pas à 360 ». Elle gueulait à 620 — et le coupable n'est ni
//  notre feuille ni la boutique : en servant la même page SANS
//  `data/fam-base.css`, la largeur retombe à 360 pile. C'est le greffon
//  FAM qui impose un minimum, et « on touche à rien pour la version
//  mobile » (Callista, le 15 octobre). Une assertion sur la largeur de
//  la page mesurait donc le tiroir de quelqu'un d'autre.
dire(
  "À 360, LES PAS SE TOUCHENT DU DOIGT (40) et la ligne tient dans le bloc",
  serre.pas.h === 40 && serre.ligne.d <= serre.bloc.d && serre.valider.d <= serre.bloc.d,
  JSON.stringify(serre),
);
await etroit.close();

// ── LE CATALOGUE TIENT EN COLONNES ────────────────────────────────
//
//  « Améliore aussi ce sujet. » — 4 décembre. Mesuré avant d'y
//  toucher : 8 616 pixels de haut pour cent-trente lignes empilées
//  une à une. Ce qu'on garde ici, c'est que les cases se rangent
//  côte à côte quand il y a la place, et que le nom ne se coupe pas
//  au milieu d'un mot — un premier essai à 260 px par colonne
//  donnait quatre colonnes, « Ultima / oing », et une page PLUS
//  HAUTE qu'avant.
{
  const large = await monter({ largeur: 1100 });
  const grille = await large.evaluate(() => {
    const liste = document.querySelector(".wm-boutique__liste");
    const cases = [...liste.querySelectorAll("li")];
    const parRangee = new Set(cases.map((c) => Math.round(c.getBoundingClientRect().top)));
    const nom = cases[0].querySelector(".wm-boutique__nom");
    const prix = cases[0].querySelector(".wm-boutique__prix");
    const hauteurs = cases.map((c) => Math.round(c.getBoundingClientRect().height));
    //  LES PRIX S ALIGNENT D UNE CARTE A L AUTRE, rangee par rangee :
    //  c est ce que `margin-top: auto` sur le pied achete, et c est la
    //  raison d etre de la carte — comparer deux prix sans les
    //  chercher.
    const parRangeeDePrix = new Map();
    for (const c of cases) {
      const haut = Math.round(c.getBoundingClientRect().top);
      const bas = Math.round(
        c.querySelector(".wm-boutique__prix").getBoundingClientRect().top,
      );
      if (!parRangeeDePrix.has(haut)) parRangeeDePrix.set(haut, new Set());
      parRangeeDePrix.get(haut).add(bas);
    }
    return {
      colonnes: getComputedStyle(liste).gridTemplateColumns.split(" ").length,
      rangees: parRangee.size,
      cases: cases.length,
      //  Le prix descend en PIED de carte, sous la description.
      prixEnPied: prix.getBoundingClientRect().top >
        nom.getBoundingClientRect().bottom,
      //  « en faisant en sorte que chaque objet fasse la meme taille ».
      //  `grid-auto-rows: 1fr` egalise TOUTES les rangees, pas
      //  seulement les cartes d une meme rangee.
      memeHauteur: new Set(hauteurs).size === 1,
      hauteurs: [...new Set(hauteurs)].slice(0, 4),
      prixAlignes: [...parRangeeDePrix.values()].every((s) => s.size === 1),
      hauteur: document.querySelector(".wm-boutique").getBoundingClientRect().height,
    };
  });
  dire(
    "LE CATALOGUE SE RANGE EN COLONNES quand la place le permet",
    grille.colonnes >= 2 && grille.rangees < grille.cases,
    JSON.stringify(grille),
  );
  dire("le prix descend en pied de carte", grille.prixEnPied === true);
  dire(
    "TOUTES LES CARTES FONT LA MÊME HAUTEUR",
    grille.memeHauteur === true,
    `hauteurs vues : ${grille.hauteurs.join(", ")}`,
  );
  dire("et les prix s'alignent d'une carte à l'autre", grille.prixAlignes === true);
  await large.close();
}

if (Deno.args.includes("--photo")) {
  const vue = await monter({ largeur: 1100, sac: SAC });
  //  LE COMPTOIR MET UN ALLER-RETOUR À SE REMPLIR : il lit le carnet.
  //  Sans cette attente, la photo montre la phrase de repli.
  await vue.waitForTimeout(400);
  //  LE PANIER EST REMPLI AVANT LA PHOTO : vide, le récapitulatif est
  //  caché et la photo ne montre pas la moitié de ce qu'on vient de
  //  faire. Trois Poké Ball et une Potion suffisent à voir les deux
  //  lignes, les sous-totaux et le total du bouton.
  await pas(vue, 990001, "+", 3);
  await pas(vue, 990020, "+", 1);
  //  LES IMAGES AVANT LA PHOTO. `loading="lazy"` ne charge que ce qui
  //  est à l'écran, et une capture pleine page ne fait pas défiler :
  //  le comptoir de rachat, tout en bas, sortait avec des vignettes
  //  vides. Vu sur la photographie du 8 décembre.
  await vue.evaluate(async () => {
    const toutes = [...document.querySelectorAll("img.wm-boutique__sprite")];
    for (const i of toutes) i.loading = "eager";
    await Promise.all(toutes.map((i) => i.decode().catch(() => {})));
  });
  for (const theme of ["clair", "sombre"]) {
    await vue.evaluate(
      (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
      theme,
    );
    await vue.waitForTimeout(80);
    await vue.screenshot({ path: `${R}apercu-boutique-${theme}.png`, fullPage: true });
    console.log(`photo : apercu-boutique-${theme}.png`);
    //  ET L'AUTRE ONGLET. Un dossier ne se photographie pas d'un seul
    //  côté : la moitié du message ne serait jamais regardée.
    if (theme === "clair") {
      await vue.evaluate(() => {
        [...document.querySelectorAll(".wm-dossier__onglets label")]
          .find((l) => /Vendre/.test(l.textContent))?.click();
      });
      await vue.waitForTimeout(120);
      await vue.screenshot({ path: `${R}apercu-boutique-vendre.png`, fullPage: true });
      console.log("photo : apercu-boutique-vendre.png");
      await vue.evaluate(() => {
        [...document.querySelectorAll(".wm-dossier__onglets label")]
          .find((l) => /Acheter/.test(l.textContent))?.click();
      });
    }
  }
  await vue.close();

  //  ET LE RAYON DES CT, qui n'avait jamais eu de photo : c'est
  //  pourtant le message où la lisibilité se joue — cent cartes.
  const ct = await monter({ largeur: 1100, rayon: CT });
  await ct.screenshot({ path: `${R}apercu-boutique-speciale.png`, fullPage: true });
  console.log("photo : apercu-boutique-speciale.png");
  await ct.close();
}

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
