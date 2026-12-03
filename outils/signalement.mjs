// ════════════════════════════════════════════════════════════════════
//  outils/signalement.mjs — signaler sa présentation, dans un vrai
//  navigateur.
//
//  COUVRE : src/adaptateurs/navigateur/module-signalement.ts
//  (la décision est dans `src/navigateur/signalement.ts`, testée à
//   part ; ici on regarde ce que le module FAIT sur deux pages.)
//
//  ── CE QU'AUCUN TEST SANS NAVIGATEUR NE VERRAIT ────────────────────
//
//    · LE BOUTON N'APPARAÎT QUE SUR SA PROPRE FICHE. Sur celle de
//      quelqu'un d'autre, le staff irait valider une personne qui
//      n'a rien demandé ;
//    · L'ÉDITEUR N'EST PAS LE TEXTAREA. Forumactif masque le
//      `<textarea name="message">` sous un SCEditor et écrase sa
//      valeur à l'envoi : écrire dedans donne un message VIDE, sans
//      la moindre erreur. Le harnais monte un faux SCEditor et
//      vérifie que c'est LUI qu'on remplit ;
//    · RIEN N'EST ENVOYÉ. Le `submit` du formulaire est écouté, et
//      le contrôle échoue s'il part tout seul ;
//    · LE FRAGMENT VIENT DE LA BARRE D'ADRESSE. Un lien étranger
//      glissé dedans finirait dans un message signé par la personne.
//
//  Lancé par `deno task signalement`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";
import { ouvrirChromium } from "./chromium.mjs";
import { ficheVide, publier } from "../src/navigateur/fiche.ts";
import { champsDuSignalement, messageDeSignalement } from "../src/navigateur/signalement.ts";
import { messageEnForme } from "../src/navigateur/signalement-bouton.ts";

//  LA FAUSSE FICHE VIENT DU VRAI GÉNÉRATEUR. Écrire à la main un
//  balisage qui « ressemble » à une fiche ferait passer le harnais
//  le jour où le format change et où le bouton, lui, ne saurait plus
//  la lire.
const FICHE_HTML = publier({ ...ficheVide(), nom: "Erin Kavanagh" });
const POUR = {
  fiche: { ...ficheVide(), nom: "Erin Kavanagh" },
  compte: "",
  presentation: "/t1016-if-the-world-was-ending-i-d-wanna-be-next-to-you-erin",
};
//  CE QUI DOIT ARRIVER DANS L'ÉDITEUR : le message habillé du code
//  des fiches. Le texte brut reste le repli, donné à copier quand
//  l'éditeur ne répond pas.
const MESSAGE_ATTENDU = messageEnForme(champsDuSignalement(POUR));
const BRUT_ATTENDU = messageDeSignalement(POUR);

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");

const FICHE = "/t1016-if-the-world-was-ending-i-d-wanna-be-next-to-you-erin";
const TITRE = "if the world was ending, i'd wanna be next to you - erin";

/** Une page de sujet, dans la forme que le module lit. */
const pageDuSujet = ({ auteur = 5, section = "/f7-presentations", barre = true }) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>(87) ${TITRE}</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}</style>
</head><body id="modernbb">
<h1>${TITRE}</h1>
<div class="wm-sujet__tete"><div class="topic-actions wm-sujet__actions">
<nav class="wm-sujet__ariane"><a href="/">WILD MYSTERY</a><a href="/c2-premiers-pas">Premiers pas</a><a href="${section}">Section</a></nav>
${
    barre
      ? '<div class="wm-sujet__boutons"><a class="button1 wm-sujet__repondre" href="/post">Répondre</a></div>'
      : ""
  }
</div></div>
<!--  LE MENU LATÉRAL LISTE TOUTES LES SECTIONS, SUR CHAQUE PAGE.
      C'est le piège que la première version n'a pas vu : en cherchant
      un « /f7- » parmi tous les liens, la condition était vraie
      partout. Il est donc ici, sur TOUTES les fausses pages.  -->
<div class="wm-panneau" id="wm-panneau"><ul class="wm-panneau__liste">
  <li class="wm-panneau__entree"><a href="/f7-presentations">Présentations</a></li>
  <li class="wm-panneau__entree"><a href="/f99-missions">Missions</a></li>
</ul></div>
<div class="post post--9001" id="p15735">
  <div class="postprofile"><div class="postprofile-name"><a href="/u${auteur}-membre">Membre</a></div></div>
  <!--  L'ENVELOPPE EST VOLONTAIRE. Forumactif entoure le message
        RENDU d'un <div> de plus — relevé sur t1017 le 30 novembre.
        Sans elle ici, le harnais validait un code qui ne trouvait
        aucune fiche sur le vrai forum.  -->
  <div class="postbody"><div class="content"><div>${FICHE_HTML}</div></div></div>
</div>
<!--  LA RÉPONSE RAPIDE, en bas du sujet : c'est le seul « Envoyer »
      d'une page de sujet, et c'est là que va le second bouton.  -->
<div class="wm-sujet__section wm-sujet__reponse">
  <form id="quick_reply" action="/post" method="post">
    <div><input class="button2" type="submit" name="post" value="Envoyer"></div>
  </form>
</div>
<script>
  window.__reponseEnvoyee = false;
  document.getElementById("quick_reply").addEventListener("submit", function (e) {
    e.preventDefault();
    window.__reponseEnvoyee = true;
  });
</script>
</body></html>`;

/** Le formulaire de réponse, avec son SCEditor masqué.
 *
 *  LE FAUX ÉDITEUR EST LA PIÈCE UTILE. Il expose `val()` et `focus()`
 *  comme le vrai, garde sa valeur à part du textarea, et note sur
 *  `window` ce qu'on lui a écrit — c'est ce qui distingue « rempli »
 *  de « rempli au mauvais endroit ». */
const pageDuFormulaire = ({ avecEditeur = true, brouillon = "", retard = 0 }) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Poster une réponse</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}</style>
</head><body id="modernbb">
<form id="postingbox" action="/post" method="post">
  <textarea name="message" id="text_editor_textarea" style="display:none">${brouillon}</textarea>
  <div class="sceditor-container"><iframe title="éditeur"></iframe></div>
  <input type="submit" name="post" value="Envoyer">
</form>
<script>
  window.__envoye = false;
  document.getElementById("postingbox").addEventListener("submit", function (e) {
    e.preventDefault();
    window.__envoye = true;
  });
  ${
    avecEditeur
      ? `window.__poserLEditeur = function () { window.__editeur = {
    valeur: ${JSON.stringify(brouillon)},
    focus: function () { window.__focus = true; },
    val: function (v) {
      if (v === undefined) return this.valeur;
      this.valeur = v;
      window.__ecritDansEditeur = v;
      return this;
    }
  }; };
  //  L'ÉDITEUR PEUT ARRIVER EN RETARD, et c'est le cas qui a fait
  //  livrer un formulaire vide le 30 novembre : Forumactif construit
  //  son SCEditor APRÈS nos scripts. Tant qu'il n'est pas là,
  //  « instance » rend undefined.
  ${retard > 0 ? `setTimeout(window.__poserLEditeur, ${retard});` : "window.__poserLEditeur();"}
  window.jQuery = function () { return { sceditor: function () { return window.__editeur; } }; };`
      : `window.jQuery = function () { return { sceditor: function () { return undefined; } }; };`
  }
</script>
</body></html>`;

let fautes = 0;
const ok = (quoi, bon, detail = "") => {
  if (bon) console.log("  ok   " + quoi + (detail === "" ? "" : " — " + detail));
  else {
    fautes += 1;
    console.log("   ✗ " + quoi + (detail === "" ? "" : " — " + JSON.stringify(detail)));
  }
};

const nav = await ouvrirChromium(chromium);

/** Monte une page, avec `_userdata` posé avant le script du dépôt. */
async function monter(nav, { url, html, moi = 5 }) {
  const p = await nav.newPage({ viewport: { width: 1100, height: 900 } });
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname === "/js/wild-mystery.js") {
      return r.fulfill({ contentType: "text/javascript", body: lire("js/wild-mystery.js") });
    }
    if (u.pathname.endsWith(".js")) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u.pathname.startsWith("/data/")) {
      try {
        return r.fulfill({ contentType: "application/json", body: lire(u.pathname.slice(1)) });
      } catch {
        return r.fulfill({ status: 404, body: "{}" });
      }
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: html });
  });
  //  `_userdata` EST POSÉ AVANT LE PAQUET, comme sur le forum : c'est
  //  Forumactif qui l'écrit dans le `<head>`, bien avant nos scripts.
  await p.addInitScript((id) => {
    globalThis._userdata = { user_id: id, tpl_used: "modernbb" };
  }, moi);
  await p.goto("http://wild-mystery.test" + url);
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(200);
  return { p, erreurs };
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── le bouton, et seulement où il doit être ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, erreurs } = await monter(nav, {
    url: FICHE,
    html: pageDuSujet({ auteur: 5 }),
    moi: 5,
  });
  const vu = await p.evaluate(() => {
    const b = document.querySelector("[data-wm-signaler]");
    return {
      present: b !== null,
      texte: b?.textContent ?? null,
      href: b?.getAttribute("href") ?? null,
      aCoteDeRepondre: b?.parentElement?.className ?? null,
    };
  });
  ok("sur MA fiche, le bouton est là", vu.present, vu);
  ok("il dit ce qu'il fait", /terminée/i.test(vu.texte ?? ""), vu.texte);
  ok("il mène au formulaire de t50", /^\/post\?t=50&mode=reply#/.test(vu.href ?? ""), vu.href);
  ok("et il se range avec « Répondre »", vu.aCoteDeRepondre === "wm-sujet__boutons", vu);
  //  LE SECOND, À CÔTÉ D'« ENVOYER ». « Mets-le aussi à côté ou en
  //  dessous d'Envoyer » : c'est là qu'on arrive après avoir relu sa
  //  fiche.
  const bas = await p.evaluate(() => {
    const b = document.querySelector('[data-wm-signaler="bas"]');
    return {
      present: b !== null,
      dansLaReponseRapide: b?.closest("#quick_reply") !== null,
      memeHref: b?.getAttribute("href") ===
        document.querySelector('[data-wm-signaler="haut"]')?.getAttribute("href"),
      envoyee: globalThis.__reponseEnvoyee,
    };
  });
  ok("le second bouton est à côté d'« Envoyer »", bas.present && bas.dansLaReponseRapide, bas);
  ok("et il mène au même endroit", bas.memeHref, bas);
  //  C'EST UN `<a>`, PAS UN `<button>` : posé dans le formulaire de
  //  réponse rapide, un bouton sans `type` l'aurait soumis, et la
  //  personne aurait posté une réponse vide en croyant signaler.
  ok("il ne soumet pas la réponse rapide", bas.envoyee === false, bas);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  DEUX BOUTONS, PAS TROIS. Chaque place a sa marque
  //  (`data-wm-signaler="haut"` / `"bas"`) et le module refuse d'en
  //  reposer une déjà occupée : un second passage ne doit pas les
  //  doubler, parce que deux boutons côte à côte feraient douter de
  //  celui qu'il faut cliquer.
  const { p } = await monter(nav, { url: FICHE, html: pageDuSujet({ auteur: 5 }), moi: 5 });
  //  Le paquet est rejoué : c'est le plus proche d'un second passage
  //  qu'on puisse provoquer de l'extérieur.
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(200);
  const places = await p.evaluate(() =>
    [...document.querySelectorAll("[data-wm-signaler]")].map((b) => b.dataset.wmSignaler)
  );
  ok("deux boutons, un par place, même après un second passage", places.length === 2, places);
  ok("et ce sont bien le haut et le bas", places.join(",") === "haut,bas", places);
  await p.close();
}

{
  const { p } = await monter(nav, {
    url: FICHE,
    html: pageDuSujet({ auteur: 5 }),
    moi: 4,
  });
  //  LA FICHE DE QUELQU'UN D'AUTRE. Le staff irait valider une
  //  personne qui n'a rien demandé.
  const present = await p.evaluate(() => document.querySelector("[data-wm-signaler]") !== null);
  ok("sur la fiche d'un autre, pas de bouton", !present);
  await p.close();
}

{
  //  LE CONTRÔLE QUI COMPTE LE PLUS. La fausse page porte le menu
  //  latéral, donc un lien « /f7-presentations », comme toutes les
  //  pages du forum. Si le module lit « les liens de la page » plutôt
  //  que le fil d'Ariane du sujet, ce RP devient signalable — et le
  //  staff reçoit des fiches qui n'en sont pas.
  const { p } = await monter(nav, {
    url: "/t99-un-rp-ordinaire",
    html: pageDuSujet({ auteur: 5, section: "/f99-missions" }),
    moi: 5,
  });
  ok(
    "un RP ordinaire n'est pas signalable, malgré le menu latéral",
    !(await p.evaluate(() => document.querySelector("[data-wm-signaler]") !== null)),
  );
  await p.close();
}

{
  //  LES PRÉSENTATIONS VALIDÉES : la fiche y est déplacée APRÈS
  //  validation, la signaler une seconde fois n'a pas de sens.
  const { p } = await monter(nav, {
    url: FICHE,
    html: pageDuSujet({ auteur: 5, section: "/f49-presentations-validees" }),
    moi: 5,
  });
  ok(
    "une fiche déjà validée n'est plus signalable",
    !(await p.evaluate(() => document.querySelector("[data-wm-signaler]") !== null)),
  );
  await p.close();
}

{
  //  `_userdata.user_id` VAUT -1 POUR UN INVITÉ, pas `null` : c'est
  //  cette valeur-là qu'il faut reconnaître.
  const { p } = await monter(nav, { url: FICHE, html: pageDuSujet({ auteur: 5 }), moi: -1 });
  ok(
    "un invité ne voit pas le bouton",
    !(await p.evaluate(() => document.querySelector("[data-wm-signaler]") !== null)),
  );
  await p.close();
}

{
  //  SANS LA BARRE D'ACTIONS, le bouton doit rester visible : un
  //  bouton qui disparaît le jour où le gabarit change, c'est une
  //  consigne d'annexe qui ne mène plus nulle part.
  const { p } = await monter(nav, {
    url: FICHE,
    html: pageDuSujet({ auteur: 5, barre: false }),
    moi: 5,
  });
  const vu = await p.evaluate(() => {
    const b = document.querySelector("[data-wm-signaler]");
    return { present: b !== null, parent: b?.parentElement?.className ?? null };
  });
  ok("sans barre d'actions, le bouton est quand même posé", vu.present, vu);
  ok("dans son bloc de repli", vu.parent === "wm-signaler__repli", vu);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── le voyage jusqu'au formulaire ──");
// ════════════════════════════════════════════════════════════════════

/** Le fragment que le bouton fabrique, lu une seule fois. */
const fragment = await (async () => {
  const { p } = await monter(nav, { url: FICHE, html: pageDuSujet({ auteur: 5 }), moi: 5 });
  const h = await p.evaluate(() =>
    document.querySelector("[data-wm-signaler]").getAttribute("href")
  );
  await p.close();
  return h.slice(h.indexOf("#"));
})();

{
  const { p, erreurs } = await monter(nav, {
    url: "/post?t=50&mode=reply" + fragment,
    html: pageDuFormulaire({}),
    moi: 5,
  });
  const vu = await p.evaluate(() => ({
    //  CE QUI COMPTE : ce qui est allé dans l'ÉDITEUR, pas dans le
    //  textarea masqué — que SCEditor écrase à l'envoi.
    ecrit: globalThis.__ecritDansEditeur ?? null,
    textarea: document.querySelector("#text_editor_textarea").value,
    envoye: globalThis.__envoye,
    mot: document.querySelector("[data-wm-signaler-mot]")?.dataset.wmSignalerMot ?? null,
    hash: location.hash,
  }));
  ok("l'éditeur est rempli", typeof vu.ecrit === "string" && vu.ecrit.length > 0, vu);
  //  LE MESSAGE EST CELUI DE `signalement.ts`, au caractère près :
  //  son contenu a été décidé le 25 novembre, et ce harnais n'est pas
  //  l'endroit où le réécrire.
  ok("c'est le message du dépôt, mot pour mot", vu.ecrit === MESSAGE_ATTENDU, {
    attendu: MESSAGE_ATTENDU.slice(0, 80),
    recu: (vu.ecrit ?? "").slice(0, 80),
  });
  ok("il porte le lien de la présentation", (vu.ecrit ?? "").includes(FICHE), vu.ecrit);
  //  LE CODE DES FICHES, ET PAS UN HABILLAGE DE PLUS : `.wmf`,
  //  `.wmf__tete`, `.wmf__champ` et `<y>` sont déjà dans la feuille.
  ok(
    "il est habillé comme une fiche",
    (vu.ecrit ?? "").startsWith('<div class="wmf wmf--signalement">') &&
      (vu.ecrit ?? "").includes('<div class="wmf__champ"><y>'),
    (vu.ecrit ?? "").slice(0, 70),
  );
  //  LE TITRE ET LE SOUS-TITRE, DICTÉS LE 30 NOVEMBRE.
  ok(
    "il porte son titre et son sous-titre",
    (vu.ecrit ?? "").includes('<div class="wmf__titre">Ma présentation est terminée</div>') &&
      (vu.ecrit ?? "").includes('class="wmf__soustitre">Informations importantes'),
    (vu.ecrit ?? "").slice(0, 220),
  );
  //  LE LIEN EST UN BOUTON, et son texte est l'étiquette de la liste.
  ok(
    "le lien est un bouton",
    (vu.ecrit ?? "").includes(
      `<div class="wm-signaler__lien"><a class="wm-btn" href="${FICHE}">LIEN DE LA PRÉSENTATION</a></div>`,
    ),
    (vu.ecrit ?? "").slice(0, 320),
  );
  //  LE PRÉNOM ET LE NOM SONT PRÉ-REMPLIS, le reste reste à répondre :
  //  « au clic, ça remplit juste les champs nom et prénom ».
  ok(
    "le prénom est pré-rempli",
    (vu.ecrit ?? "").includes("<y>PRÉNOM :</y><wmf-v-prenom>Erin</wmf-v-prenom>"),
    (vu.ecrit ?? "").slice(0, 120),
  );
  ok(
    "le nom de famille aussi",
    (vu.ecrit ?? "").includes("<y>NOM DE FAMILLE :</y><wmf-v-famille>Kavanagh</wmf-v-famille>"),
    (vu.ecrit ?? "").slice(0, 120),
  );
  //  RIEN N'EST ENVOYÉ. « Aucun robot ne poste la fiche de son
  //  personnage » : le joueur clique, notre JavaScript écrit, le
  //  joueur envoie.
  ok("rien n'est envoyé", vu.envoye === false, vu);
  ok("un mot explique ce qui vient d'être écrit", vu.mot === "pose", vu);
  //  LE FRAGMENT PART UNE FOIS LU : rechargée, la page le rejouerait
  //  et doublerait le message.
  ok("le fragment est retiré de l'adresse", vu.hash === "", vu.hash);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  L'ÉDITEUR ARRIVE EN RETARD — le bug du 30 novembre. Le message
  //  était juste dans le lien, au caractère près, et le formulaire
  //  s'ouvrait vide : au moment où nous passions, SCEditor n'existait
  //  pas encore.
  const { p, erreurs } = await monter(nav, {
    url: "/post?t=50&mode=reply" + fragment,
    html: pageDuFormulaire({ retard: 900 }),
    moi: 5,
  });
  //  Juste après le chargement, rien n'est encore écrit : c'est
  //  normal, et c'est l'état qui a été livré.
  const tot = await p.evaluate(() => globalThis.__ecritDansEditeur ?? null);
  await p.waitForTimeout(1600);
  const tard = await p.evaluate(() => ({
    ecrit: globalThis.__ecritDansEditeur ?? null,
    mot: document.querySelector("[data-wm-signaler-mot]")?.dataset.wmSignalerMot ?? null,
  }));
  ok("au départ l'éditeur n'est pas là", tot === null, tot);
  ok("on l'attend, et on écrit quand il arrive", tard.ecrit === MESSAGE_ATTENDU, {
    recu: (tard.ecrit ?? "").slice(0, 60),
  });
  ok("et le mot dit que c'est posé", tard.mot === "pose", tard);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  UN BROUILLON NE SE PERD PAS. Forumactif rouvre parfois le
  //  formulaire avec un message commencé.
  const { p } = await monter(nav, {
    url: "/post?t=50&mode=reply" + fragment,
    html: pageDuFormulaire({ brouillon: "j'avais déjà commencé" }),
    moi: 5,
  });
  const ecrit = await p.evaluate(() => globalThis.__ecritDansEditeur ?? "");
  ok("le brouillon est gardé", ecrit.startsWith("j'avais déjà commencé"), ecrit.slice(0, 60));
  ok("et le signalement vient après", ecrit.includes(FICHE), ecrit.slice(-60));
  await p.close();
}

{
  //  SANS ÉDITEUR, ON NE FAIT PAS SEMBLANT : écrire dans le textarea
  //  masqué donnerait un message vide à l'envoi, sans une erreur.
  const { p } = await monter(nav, {
    url: "/post?t=50&mode=reply" + fragment,
    html: pageDuFormulaire({ avecEditeur: false }),
    moi: 5,
  });
  //  HUIT SECONDES D'ATTENTE AVANT DE RENONCER : on les laisse
  //  passer, sinon ce contrôle mesure l'attente et pas l'échec.
  await p.waitForTimeout(8600);
  const vu = await p.evaluate(() => ({
    mot: document.querySelector("[data-wm-signaler-mot]")?.dataset.wmSignalerMot ?? null,
    copie: document.querySelector(".wm-signaler__copie")?.value ?? "",
    textarea: document.querySelector("#text_editor_textarea").value,
  }));
  ok("l'échec est dit", vu.mot === "echec", vu);
  //  C'EST LE TEXTE BRUT, PAS LE MESSAGE HABILLÉ : la personne va le
  //  coller à la main dans un éditeur qui n'a pas répondu, et des
  //  balises y arriveraient en toutes lettres.
  ok(
    "le message brut est donné dans une zone à copier",
    vu.copie === BRUT_ATTENDU,
    { attendu: BRUT_ATTENDU.slice(0, 60), recu: vu.copie.slice(0, 60) },
  );
  ok("le textarea masqué n'est pas touché", vu.textarea === "", vu);
  await p.close();
}

{
  //  LE BON FORMULAIRE SEULEMENT. Un fragment collé sur une autre
  //  page de réponse écrirait dans un message qui n'a rien à voir.
  const { p } = await monter(nav, {
    url: "/post?t=777&mode=reply" + fragment,
    html: pageDuFormulaire({}),
    moi: 5,
  });
  ok(
    "sur un autre sujet, rien n'est écrit",
    await p.evaluate(() => globalThis.__ecritDansEditeur === undefined),
  );
  await p.close();
}

{
  //  LE FRAGMENT VIENT DE LA BARRE D'ADRESSE : n'importe qui peut en
  //  fabriquer un, l'envoyer à quelqu'un, et son contenu finirait
  //  dans un message signé par cette personne.
  const SCEAU = "LIEN DE LA PRÉSENTATION :";
  for (
    const [quoi, faux] of [
      ["sans le sceau", "Venez tous sur mon-site.example"],
      ["avec du balisage", `${SCEAU} /t1-x\n<img src=x onerror=alert(1)>`],
      ["trop long", `${SCEAU} ` + "a".repeat(1300)],
    ]
  ) {
    const { p } = await monter(nav, {
      url: "/post?t=50&mode=reply#wm-signalement=" + encodeURIComponent(faux),
      html: pageDuFormulaire({}),
      moi: 5,
    });
    ok(
      `un message ${quoi} est refusé`,
      await p.evaluate(() => globalThis.__ecritDansEditeur === undefined),
    );
    await p.close();
  }
}

{
  //  UNE FICHE CITÉE N'EST PAS LA SIENNE. Le premier message d'un
  //  sujet peut citer la présentation de quelqu'un d'autre : le
  //  bouton lirait alors sa fiche et signalerait son personnage.
  const { p } = await monter(nav, {
    url: FICHE,
    html: pageDuSujet({ auteur: 5 }).replace(
      FICHE_HTML,
      `<div class="quote">${FICHE_HTML}</div>`,
    ),
    moi: 5,
  });
  ok(
    "une fiche citée ne donne pas de bouton",
    !(await p.evaluate(() => document.querySelector("[data-wm-signaler]") !== null)),
  );
  await p.close();
}

{
  //  UN SUJET DES PRÉSENTATIONS SANS FICHE LISIBLE — une vieille
  //  fiche de la V1, un message écrit à la main — ne donnerait qu'un
  //  signalement à trous.
  const { p } = await monter(nav, {
    url: FICHE,
    html: pageDuSujet({ auteur: 5 }).replace(FICHE_HTML, "<p>Ma présentation.</p>"),
    moi: 5,
  });
  ok(
    "sans fiche lisible, pas de bouton",
    !(await p.evaluate(() => document.querySelector("[data-wm-signaler]") !== null)),
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── la mise en page tient ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p } = await monter(nav, { url: FICHE, html: pageDuSujet({ auteur: 5 }), moi: 5 });

  const feuille = lire("css/wild-mystery.css");
  const classes = await p.evaluate(
    () => [...document.querySelector("[data-wm-signaler]").classList],
  );
  const inconnues = classes.filter((c) => !feuille.includes("." + c));
  ok("la classe du bouton existe dans la feuille", inconnues.length === 0, inconnues);

  const mesure = await p.evaluate(() => {
    const lum = (c) => {
      const [r, v, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((x) => {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * v + 0.0722 * b;
    };
    const el = document.querySelector("[data-wm-signaler]");
    const cs = getComputedStyle(el);
    const [a, b] = [lum(cs.color), lum(cs.backgroundColor)];
    return {
      hauteur: Math.round(el.getBoundingClientRect().height),
      contraste: Math.round(100 * ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05))) / 100,
    };
  });
  ok("le bouton fait 44 px de haut", mesure.hauteur >= 44, mesure);
  //  UN BOUTON DU DÉPÔT EST SORTI DE LA MAUVAISE COULEUR DEUX FOIS EN
  //  TROIS JOURS, par une règle plus spécifique du socle. On mesure.
  ok(`contraste au repos : ${mesure.contraste}`, mesure.contraste >= 4.5, mesure);
  await p.hover("[data-wm-signaler]");
  await p.waitForTimeout(80);
  const surv = await p.evaluate(() => {
    const lum = (c) => {
      const [r, v, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((x) => {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * v + 0.0722 * b;
    };
    const cs = getComputedStyle(document.querySelector("[data-wm-signaler]"));
    const [a, b] = [lum(cs.color), lum(cs.backgroundColor)];
    return Math.round(100 * ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05))) / 100;
  });
  ok(`contraste au survol : ${surv}`, surv >= 4.5, surv);

  for (const largeur of [1100, 390]) {
    await p.setViewportSize({ width: largeur, height: 900 });
    await p.waitForTimeout(80);
    const deborde = await p.evaluate(() => {
      const large = document.documentElement.clientWidth;
      return {
        oui: document.documentElement.scrollWidth > large + 1,
        qui: [...document.querySelectorAll("#modernbb *")]
          .filter((e) => e.getBoundingClientRect().right > large + 1)
          .map((e) => {
            const r = e.getBoundingClientRect();
            const p = e.parentElement;
            const pr = p === null ? null : p.getBoundingClientRect();
            const cs = getComputedStyle(e);
            return [
              e.tagName + "." + (typeof e.className === "string" ? e.className : ""),
              Math.round(r.left) + "→" + Math.round(r.right),
              "parent " + (p === null ? "?" : p.className) + " " +
              (pr === null ? "" : Math.round(pr.left) + "→" + Math.round(pr.right)),
              "flex " + cs.flex + " minw " + cs.minWidth + " wrap " + cs.flexWrap,
            ].join(" | ");
          }).slice(0, 4),
      };
    });
    ok(`rien ne déborde à ${largeur}`, !deborde.oui, deborde.qui);
  }
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── le message posté, tel qu'on le voit ──");
// ════════════════════════════════════════════════════════════════════
//  ON NE REGARDE PAS LA FEUILLE, ON MESURE LA PAGE. Le message est le
//  seul endroit où la carte des fiches est posée dans un `.postbody`,
//  et c'est là que le socle a battu nos règles deux fois cette
//  semaine. L'enveloppe `<div>` de Forumactif est là aussi, puisque
//  c'est ainsi que le message arrive rendu.
{
  const p = await nav.newPage();
  await p.setViewportSize({ width: 1100, height: 900 });
  await p.setContent(`<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>message posté</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}</style>
</head><body id="modernbb">
<div class="post post--9001" id="p15740">
  <div class="postbody"><div class="content"><div>${MESSAGE_ATTENDU}</div></div></div>
</div>
</body></html>`);

  const lu = await p.evaluate(() => {
    const lum = (c) => {
      const [r, v, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((x) => {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * v + 0.0722 * b;
    };
    const contraste = (a, b) =>
      Math.round(100 * ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05))) / 100;
    const carte = document.querySelector(".wmf--signalement");
    const cc = getComputedStyle(carte);
    const bouton = carte.querySelector("a.wm-btn");
    const cb = getComputedStyle(bouton);
    const titre = getComputedStyle(carte.querySelector(".wmf__titre"));
    const soustitre = getComputedStyle(carte.querySelector(".wmf__soustitre"));
    return {
      cadre: cc.borderTopWidth,
      cadreCouleur: cc.borderTopColor,
      fond: cc.backgroundColor,
      fondDuMessage: getComputedStyle(carte.parentElement).backgroundColor,
      bouton: {
        largeur: Math.round(bouton.getBoundingClientRect().width),
        hauteur: Math.round(bouton.getBoundingClientRect().height),
        contraste: contraste(lum(cb.color), lum(cb.backgroundColor)),
        texte: bouton.textContent,
      },
      titre: {
        taille: Math.round(parseFloat(titre.fontSize) * 10) / 10,
        contraste: contraste(lum(titre.color), lum(cc.backgroundColor)),
      },
      soustitre: {
        taille: Math.round(parseFloat(soustitre.fontSize) * 10) / 10,
        contraste: contraste(lum(soustitre.color), lum(cc.backgroundColor)),
      },
      largeurDeLaCarte: Math.round(carte.getBoundingClientRect().width),
    };
  });

  //  LE CONTOUR ET LE FOND : « ajoute un titre, sous-titre et un
  //  contour/fond ». Un cadre de 0px ou un fond transparent veut dire
  //  qu'une règle du socle est passée devant.
  ok("la carte a un contour", parseFloat(lu.cadre) >= 1, lu.cadre);
  ok(
    "la carte a un fond, différent de celui du message",
    lu.fond !== "rgba(0, 0, 0, 0)" && lu.fond !== lu.fondDuMessage,
    { fond: lu.fond, message: lu.fondDuMessage },
  );
  //  LE BOUTON EST UN BOUTON, pas une barre de 1000px : c'est à ça que
  //  sert `wm-signaler__lien`.
  ok("le bouton fait 44 px de haut", lu.bouton.hauteur >= 44, lu.bouton);
  ok(
    "le bouton ne prend pas toute la largeur",
    lu.bouton.largeur < lu.largeurDeLaCarte - 40,
    lu.bouton,
  );
  ok(`le bouton se lit : ${lu.bouton.contraste}`, lu.bouton.contraste >= 4.5, lu.bouton);
  ok(
    "le bouton porte l'étiquette du lien",
    lu.bouton.texte === "LIEN DE LA PRÉSENTATION",
    lu.bouton.texte,
  );
  //  LA TÊTE : le titre est plus gros que le sous-titre, et les deux se
  //  lisent sur le fond terre de la carte.
  ok("le titre est plus gros que le sous-titre", lu.titre.taille > lu.soustitre.taille, lu);
  ok(`le titre se lit : ${lu.titre.contraste}`, lu.titre.contraste >= 4.5, lu.titre);
  ok(
    `le sous-titre se lit : ${lu.soustitre.contraste}`,
    lu.soustitre.contraste >= 4.5,
    lu.soustitre,
  );

  for (const largeur of [1100, 390]) {
    await p.setViewportSize({ width: largeur, height: 900 });
    await p.waitForTimeout(80);
    const deborde = await p.evaluate(() =>
      document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
    );
    ok(`le message ne déborde pas à ${largeur}`, !deborde);
  }
  await p.close();
}

await nav.close();

console.log(
  "\n" + (fautes === 0 ? "signalement : tout va bien." : `signalement : ${fautes} faute(s).`),
);
if (fautes > 0) Deno.exit(1);
