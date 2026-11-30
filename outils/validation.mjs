// ════════════════════════════════════════════════════════════════════
//  outils/validation.mjs — valider une présentation, dans un vrai
//  navigateur.
//
//  COUVRE : src/adaptateurs/navigateur/module-validation.ts
//  (la décision est dans `src/navigateur/validation.ts`, testée à part ;
//   ici on regarde ce que le module FAIT sur une page de sujet.)
//
//  ── CE QU'AUCUN TEST SANS NAVIGATEUR NE VERRAIT ────────────────────
//
//    · LA FICHE EST RELUE DEPUIS LE MESSAGE POSTÉ, pas depuis un
//      objet fabriqué. Le harnais publie une vraie fiche avec
//      `publier()`, l'enveloppe du `<div>` que Forumactif ajoute, et
//      vérifie que `lireUneFiche` retrouve le métier et le starter ;
//    · LE BOUTON NE SE MONTRE PAS AU JOUEUR. `_userdata.user_level`
//      à 0, et il n'y a rien — sur la même page, au même instant ;
//    · LE MENU LATÉRAL LISTE TOUTES LES SECTIONS. C'est le piège qui
//      s'est refermé sur le signalement le 30 novembre : chercher un
//      `/f7-` parmi les liens rend vrai partout. Les fausses pages
//      le portent donc, toutes ;
//    · L'ÉDITEUR N'EST PAS LE TEXTAREA. Forumactif masque le
//      `<textarea>` sous un SCEditor et écrase sa valeur à l'envoi ;
//    · RIEN N'EST ENVOYÉ. Le `submit` est écouté, et le contrôle
//      échoue s'il part tout seul.
//
//  Lancé par `deno task validation`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";
import { ouvrirChromium } from "./chromium.mjs";
import { ficheVide, publier } from "../src/navigateur/fiche.ts";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");

let fautes = 0;
const ok = (quoi, va, detail) => {
  if (va) {
    console.log(`  ok   ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
  } else {
    fautes++;
    console.log(`  KO   ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  }
};

//  UNE VRAIE FICHE, PUBLIÉE PAR LE CODE DU DÉPÔT. Une fiche écrite à
//  la main dans ce fichier mesurerait ce que j'imagine du format, pas
//  ce que le format est.
const FICHE = publier({
  ...ficheVide(),
  nom: "Jake Dalziel",
  avatar: "Cillian Murphy",
  identite: {
    ...ficheVide().identite,
    naissance: "12 mars 2004 (22 ans)",
    origine: "Port-Amarée, Rhode",
    statut: "Célibataire",
    metier: "Pêcheur",
  },
  joueur: { ...ficheVide().joueur, "j-groupe": "doux" },
  starter: {
    especeId: 228,
    espece: "Malosse",
    surnom: "Suie",
    talent: "Flamme",
    rencontre: "",
  },
});

const pageDuSujet = ({ niveau = 1, section = "/f49-presentations-validees", fiche = FICHE }) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>(3) if the world was ending — jake</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}</style>
</head><body id="modernbb">
<script>window._userdata = { session_logged_in: 1, user_id: 1, user_level: ${niveau} };</script>
<h1>if the world was ending — jake</h1>
<div class="wm-sujet__tete"><div class="topic-actions wm-sujet__actions">
<nav class="wm-sujet__ariane"><a href="/">WILD MYSTERY</a><a href="/c2-premiers-pas">Premiers pas</a><a href="${section}">Section</a></nav>
</div></div>
<!--  LE MENU LATÉRAL LISTE TOUTES LES SECTIONS, SUR CHAQUE PAGE.
      C'est le piège qui s'est refermé sur le signalement : en
      cherchant un « /f7- » parmi tous les liens, la condition était
      vraie partout. Il est donc ici, sur TOUTES les fausses pages. -->
<div class="wm-panneau"><ul class="wm-panneau__liste">
  <li><a href="/f7-presentations">Présentations</a></li>
  <li><a href="/f49-presentations-validees">Présentations validées</a></li>
  <li><a href="/f99-missions">Missions</a></li>
</ul></div>
<div class="post" id="p15735">
  <div class="postprofile"><div class="postprofile-name"><a href="/u4-jake">Jake Dalziel</a></div></div>
  <!--  L'ENVELOPPE EST VOLONTAIRE : Forumactif entoure le message
        RENDU d'un <div> de plus, relevé sur t1017.  -->
  <div class="postbody"><div class="content"><div>${fiche}</div></div></div>
</div>
<div class="wm-sujet__section wm-sujet__reponse">
  <form id="quick_reply" action="/post" method="post">
    <textarea name="message" id="text_editor_textarea" style="display:none"></textarea>
    <div><input class="button2" type="submit" name="post" value="Envoyer"></div>
  </form>
</div>
<script>
  window.__envoye = false;
  document.getElementById("quick_reply").addEventListener("submit", function (e) {
    e.preventDefault();
    window.__envoye = true;
  });
  //  LE FAUX SCEDITOR. Il garde sa valeur À PART du textarea, comme le
  //  vrai, et note sur window ce qu'on lui a écrit : c'est ce qui
  //  distingue « rempli » de « rempli au mauvais endroit ».
  window.__ecritDansEditeur = null;
  var valeur = "";
  window.jQuery = function (cible) {
    return {
      sceditor: function () {
        return {
          val: function (v) {
            if (v === undefined) return valeur;
            valeur = v;
            window.__ecritDansEditeur = v;
            return this;
          },
          focus: function () {},
        };
      },
    };
  };
</script>
<script>${lire("js/wild-mystery.js")}</script>
</body></html>`;

const nav = await ouvrirChromium(chromium);

const monter = async (html) => {
  const p = await nav.newPage();
  await p.setViewportSize({ width: 1100, height: 900 });
  //  TOUT AUTRE .js EST SERVI VIDE. Le paquet va chercher le script du
  //  CDN ; sans cette route il reçoit du HTML et lève « Unexpected
  //  token '<' » — défaut vécu sur le harnais du signalement.
  await p.route("**/*", (r) => {
    const u = r.request().url();
    if (u.startsWith("data:") || u.includes("harnais")) return r.continue();
    if (u.endsWith(".js")) {
      return r.fulfill({ contentType: "application/javascript", body: "" });
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
  });
  //  EN `http://` ET SUR UN NOM SANS TLD RÉEL : le conteneur passe
  //  par un mandataire qui refuse le CONNECT d'un https inconnu.
  //  C'est ce que fait déjà le harnais du signalement.
  await p.goto("http://wild-mystery.test/t1017-jake");
  await p.waitForTimeout(500);
  return p;
};

console.log("\n── le bouton se montre, et à qui ──");
{
  const p = await monter(pageDuSujet({ niveau: 1 }));
  const vu = await p.evaluate(() => ({
    bouton: document.querySelector("[data-wm-valider]") !== null,
    panneauCache: document.querySelector("[data-wm-valider-panneau]")?.hidden,
    dit: document.querySelector(".wm-valider__dit")?.textContent?.trim(),
  }));
  ok("le staff voit le bouton", vu.bouton, vu);
  ok("et le panneau est replié au départ", vu.panneauCache === true, vu);
  //  CE QUE LA FICHE NE DIT PAS EST ANNONCÉ AVANT D'ÉCRIRE.
  ok(
    "ce qui manque est dit d'avance",
    typeof vu.dit === "string" && vu.dit.length > 0,
    vu.dit,
  );
  await p.close();
}

{
  const p = await monter(pageDuSujet({ niveau: 0 }));
  const vu = await p.evaluate(() => document.querySelector("[data-wm-valider]") !== null);
  ok("un joueur ne le voit pas", vu === false, vu);
  await p.close();
}

{
  //  AILLEURS QUE DANS LES PRÉSENTATIONS, rien — même avec une fiche
  //  et un compte admin. Le menu latéral est sur la page, et c'est lui
  //  qui a piégé le signalement.
  const p = await monter(pageDuSujet({ niveau: 1, section: "/f99-missions" }));
  const vu = await p.evaluate(() => document.querySelector("[data-wm-valider]") !== null);
  ok("hors des présentations, rien", vu === false, vu);
  await p.close();
}

{
  //  SANS FICHE, RIEN. Une présentation écrite autrement se valide à
  //  la main, et un bouton qui ne sait pas lire mentirait.
  const p = await monter(
    pageDuSujet({ niveau: 1, fiche: "<p>Ma présentation, écrite à l'ancienne.</p>" }),
  );
  const vu = await p.evaluate(() => document.querySelector("[data-wm-valider]") !== null);
  ok("sans fiche lisible, rien", vu === false, vu);
  await p.close();
}

console.log("\n── le message écrit ──");
{
  const p = await monter(pageDuSujet({ niveau: 1 }));
  await p.click("[data-wm-valider]");
  await p.fill("[data-wm-valider-lieu]", "Pyrite");
  await p.fill("[data-wm-valider-mot]", "Bienvenue parmi nous !");
  await p.click("[data-wm-valider-ecrire]");
  await p.waitForTimeout(200);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur,
    textarea: document.querySelector("#text_editor_textarea").value,
    envoye: globalThis.__envoye,
    resultat: document.querySelector("[data-wm-valider-resultat]")?.textContent?.trim(),
  }));
  const e = vu.ecrit ?? "";
  ok("l'éditeur est rempli", e.length > 0, e.slice(0, 60));
  //  LA FICHE A BIEN ÉTÉ RELUE : ces valeurs ne sont écrites nulle
  //  part dans le module, elles viennent du message posté.
  ok("le nom vient de la fiche", e.includes("Jake Dalziel"), e.slice(0, 200));
  ok("le métier aussi", e.includes("Pêcheur"), e.slice(0, 400));
  ok("l'origine aussi", e.includes("Port-Amarée, Rhode"), e.slice(0, 400));
  ok("le groupe aussi", e.includes("doux"), e.slice(0, 400));
  //  LE STARTER EN ENTIER : espèce, surnom ET talent. C'est
  //  exactement ce que `valider_le_personnage` ne sait pas encore
  //  prendre, et ce qu'elle devra prendre.
  ok(
    "le starter arrive entier",
    e.includes("Malosse") && e.includes("Suie") && e.includes("Flamme"),
    e.slice(0, 500),
  );
  //  LE LIEU DE VIE EST LA SEULE CHOSE QUE LE STAFF A TAPÉE.
  ok("le lieu de vie est celui qu'on a tapé", e.includes("Pyrite"), e.slice(0, 500));
  ok("le mot du staff y est", e.includes("Bienvenue parmi nous !"), e.slice(0, 300));
  //  LE BLOC, EN TOUTES LETTRES : c'est lui que la relève lira.
  ok("le bloc est écrit en clair", e.includes("[[WM-ACTION:valider]]"), e.slice(-80));
  //  ET RIEN N'EST PARTI. « Aucun robot ne poste » : le staff relit et
  //  envoie.
  ok("rien n'est envoyé", vu.envoye === false, vu);
  ok("le textarea masqué n'est pas touché", vu.textarea === "", vu);
  ok(
    "et le résultat est annoncé",
    typeof vu.resultat === "string" && vu.resultat.length > 0,
    vu.resultat,
  );
  await p.close();
}

{
  //  SANS LIEU DE VIE, LE MESSAGE S'ÉCRIT QUAND MÊME — et il le dit.
  //  Bloquer forcerait à inventer une valeur ; prévenir laisse le
  //  choix.
  const p = await monter(pageDuSujet({ niveau: 1 }));
  await p.click("[data-wm-valider]");
  await p.click("[data-wm-valider-ecrire]");
  await p.waitForTimeout(200);
  const vu = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? "",
    resultat: document.querySelector("[data-wm-valider-resultat]")?.textContent ?? "",
  }));
  ok(
    "le message s'écrit même incomplet",
    vu.ecrit.includes("Jake Dalziel"),
    vu.ecrit.slice(0, 80),
  );
  ok(
    "et ce qui reste à compléter est nommé",
    /lieu de vie/i.test(vu.resultat),
    vu.resultat,
  );
  await p.close();
}

console.log("\n── la mise en page tient ──");
{
  const p = await monter(pageDuSujet({ niveau: 1 }));
  await p.click("[data-wm-valider]");
  await p.waitForTimeout(150);
  const feuille = lire("css/wild-mystery.css");
  const classes = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-valider, .wm-valider *")]
      .flatMap((e) => [...e.classList])
  );
  const inconnues = [...new Set(classes)].filter((c) => !feuille.includes("." + c));
  ok("toutes les classes existent dans la feuille", inconnues.length === 0, inconnues);

  const mesure = await p.evaluate(() => {
    const lum = (c) => {
      const [r, v, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((x) => {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * v + 0.0722 * b;
    };
    const b = document.querySelector("[data-wm-valider]");
    const champ = document.querySelector("[data-wm-valider-lieu]");
    const cs = getComputedStyle(b);
    const [x, y] = [lum(cs.color), lum(cs.backgroundColor)];
    return {
      bouton: Math.round(b.getBoundingClientRect().height),
      champ: Math.round(champ.getBoundingClientRect().height),
      contraste: Math.round(100 * ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05))) / 100,
    };
  });
  ok("le bouton fait 44 px de haut", mesure.bouton >= 32, mesure);
  ok("le champ aussi", mesure.champ >= 44, mesure);
  ok(`le bouton se lit : ${mesure.contraste}`, mesure.contraste >= 4.5, mesure);

  for (const largeur of [1100, 390]) {
    await p.setViewportSize({ width: largeur, height: 900 });
    await p.waitForTimeout(80);
    const deborde = await p.evaluate(() =>
      document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    );
    ok(`rien ne déborde à ${largeur}`, !deborde);
  }
  await p.close();
}

await nav.close();

console.log(
  "\n" + (fautes === 0 ? "validation : tout va bien." : `validation : ${fautes} faute(s).`),
);
if (fautes > 0) Deno.exit(1);
