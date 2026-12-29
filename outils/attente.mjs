// ════════════════════════════════════════════════════════════════════
//  outils/attente.mjs
//
//  POURQUOI CE HARNAIS EXISTE.
//
//  « Ce serait bien d'indiquer un compteur de quand va passer la
//  prochaine relève pour les joueurs. Mais seulement quand on vient de
//  poster un message qui attend une réaction dans la zone (boutique,
//  fossile, zone sauvage) » — 11 décembre.
//
//  LES PHRASES VIENNENT DE `PHRASES`, ON NE LES RECOPIE PAS. Elles sont
//  de Callista, et elle les réécrira ; un harnais qui les retape
//  obligerait à modifier deux fichiers pour changer un mot, et le
//  second serait oublié. Ce qui se mesure ici est le MÉCANISME — que
//  le compteur descende, qu'il bascule à zéro, qu'il reparte — pas
//  l'orthographe de sa prose.
//
//  Le calcul de l'horaire et le choix du message qui attend sont testés
//  sans navigateur. Ce qui ne l'est pas, et qui est tout le reste :
//
//    · LE MODULE LIT DES MARQUEURS QU'UN AUTRE MODULE A MASQUÉS.
//      `masquerLesMarqueurs` tourne avant lui et enferme les `[[WM-…]]`
//      dans des `<span hidden>`. Un module qui chercherait dans le
//      `textContent` ne trouverait plus rien — et ne lèverait pas : il
//      ne poserait simplement jamais la ligne. C'est le défaut du
//      23 novembre, où un module qui décore le DOM avait cassé en
//      silence celui qui le lit.
//    · LA LIGNE BAT. Une seconde, dans la vraie page, avec le vrai
//      paquet. Rien de ce qui bat ne se vérifie dans un test de
//      domaine.
//    · ELLE SE POSE DANS LE BON MESSAGE. Un sujet en porte plusieurs,
//      et c'est sous CELUI qui attend qu'elle a un sens.
//    · ELLE NE DÉPLACE PAS LE TEXTE QUAND LES CHIFFRES CHANGENT. C'est
//      la raison de `tabular-nums`, et une raison ne vaut rien sans
//      mesure.
//
//  ── L'HORLOGE EST CELLE DU HARNAIS ──────────────────────────────────
//
//  `p.clock.install` remplace `Date`, `setInterval` et le reste AVANT
//  que le paquet ne démarre, et `fastForward` fait avancer le temps
//  sans attendre. Un harnais qui attendrait trois vraies minutes pour
//  voir le zéro serait un harnais qu'on n'oserait plus lancer.
//
//  Lancé par `deno task attente`. Il monte le vrai paquet servi —
//  `js/wild-mystery.js` — et pas une copie.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { PHRASES } from "../src/adaptateurs/navigateur/module-attente.ts";
import { readFileSync } from "node:fs";

const R = new URL("..", import.meta.url).pathname;

//  09:02:00 UTC : le prochain passage est à 09:05:00, soit trois
//  minutes. Un nombre rond, pour que les durées attendues se lisent
//  sans calcul.
const DEPART = Date.UTC(2026, 11, 11, 9, 2, 0);
const MOI = 4;

/** Un message de sujet, avec la structure relevée sur `t1036`.
 *
 *  LE BOUTON « @ » EST LÀ : c'est `module-mention.ts` qui le pose, et
 *  il est la raison pour laquelle le module lit un numéro de membre et
 *  non un pseudo. L'omettre rendrait ce harnais plus facile que la
 *  page. */
function message(id, auteurId, pseudo, texte, marqueurs = []) {
  return `<div class="post post--${id}" id="p${id}">
  <div class="postprofile">
    <div class="postprofile-name"><a href="/u${auteurId}">${pseudo}</a></div>
  </div>
  <div class="postbody"><div class="content">
    <p>${texte}</p>
    ${marqueurs.map((m) => `<p>${m}</p>`).join("\n")}
  </div></div>
</div>`;
}

function pageDuSujet(...messages) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<script>window._userdata = { user_id: ${MOI}, username: "Jake Dalziel" };</script>
</head><body id="modernbb">
<div id="page-body">${messages.join("\n")}</div>
<script>${readFileSync(R + "js/wild-mystery.js", "utf8")}</script>
</body></html>`;
}

const nav = await ouvrirChromium(chromium);
const soucis = [];
let defauts = 0;

function dire(quoi, vrai, detail = "") {
  const d = detail === "" ? "" : ` — ${detail}`;
  if (vrai) {
    console.log(`  ok   ${quoi}${d}`);
  } else {
    console.log(`  DÉFAUT ${quoi}${d}`);
    soucis.push(`${quoi}${d}`);
    defauts++;
  }
}

/** Monte une page de sujet, horloge figée au départ, paquet chargé. */
async function monter(html) {
  const p = await nav.newPage({ viewport: { width: 1000, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  //  AVANT `setContent` : l'horloge doit être en place quand le paquet
  //  appelle `Date.now()` pour la première fois.
  await p.clock.install({ time: new Date(DEPART) });
  await p.setContent(html);
  return p;
}

/** Ce que la ligne dit, et où elle est. */
function releve(p) {
  return p.evaluate(() => {
    const lignes = [...document.querySelectorAll(".wm-attente")];
    if (lignes.length === 0) return { combien: 0 };
    const l = lignes[0];
    const post = l.closest(".post");
    const corps = l.closest(".postbody");
    const contenu = corps?.querySelector(".content");
    const g = getComputedStyle(l);
    return {
      combien: lignes.length,
      texte: (l.textContent ?? "").trim(),
      dansLeMessage: post?.id ?? null,
      //  SOUS LE TEXTE DU MESSAGE, et pas avant : une information de
      //  service posée au-dessus du RP se lirait comme un titre.
      apresLeContenu: contenu !== null && contenu !== undefined &&
        l.compareDocumentPosition(contenu) === Node.DOCUMENT_POSITION_PRECEDING,
      passe: l.classList.contains("wm-attente--passe"),
      //  L'ANNONCE AUX LECTEURS D'ÉCRAN. Un compteur qui n'est pas
      //  annoncé n'existe pas pour qui ne voit pas la page ; annoncé
      //  sans `polite`, il couperait la lecture à chaque seconde.
      role: l.getAttribute("role"),
      live: l.getAttribute("aria-live"),
      chiffresFixes: g.fontVariantNumeric.includes("tabular-nums"),
      //  LA GÉOMÉTRIE : la ligne reste dans la largeur du message.
      large: Math.round(l.getBoundingClientRect().width),
      largeCorps: Math.round(contenu?.getBoundingClientRect().width ?? 0),
      gauche: Math.round(l.getBoundingClientRect().left),
      gaucheCorps: Math.round(contenu?.getBoundingClientRect().left ?? 0),
    };
  });
}

const ACTION = "[[WM-ACTION:chercher:plage-grain-de-sel]]";

// ── 1 · UNE FOUILLE QUI ATTEND ───────────────────────────────────────
console.log("\nUNE FOUILLE QUI ATTEND SA RÉPONSE");
{
  const p = await monter(pageDuSujet(
    message(15801, 7, "Erin Kavanagh", "Elle ouvre la marche sur le sable."),
    message(15802, MOI, "Jake Dalziel", "Il s'accroupit près des galets.", [ACTION]),
  ));
  const l = await releve(p);
  dire("UNE SEULE LIGNE EST POSÉE", l.combien === 1, `${l.combien} ligne(s)`);
  dire(
    "SOUS LE MESSAGE QUI ATTEND, pas sous celui d'avant",
    l.dansLeMessage === "p15802",
    l.dansLeMessage ?? "nulle part",
  );
  dire("APRÈS LE TEXTE DU MESSAGE", l.apresLeContenu === true);
  dire(
    "ELLE DIT LES TROIS MINUTES QUI RESTENT",
    l.texte === PHRASES.avant("3 min"),
    l.texte,
  );
  dire(
    "ANNONCÉE AUX LECTEURS D'ÉCRAN, SANS COUPER",
    l.role === "status" && l.live === "polite",
    `role=${l.role} aria-live=${l.live}`,
  );
  dire("LES CHIFFRES ONT UNE LARGEUR FIXE", l.chiffresFixes === true);
  dire(
    "ELLE TIENT DANS LA LARGEUR DU MESSAGE",
    Math.abs(l.large - l.largeCorps) <= 1 && Math.abs(l.gauche - l.gaucheCorps) <= 1,
    `${l.large} px contre ${l.largeCorps} px`,
  );

  //  ── LE BATTEMENT ────────────────────────────────────────────────
  await p.clock.fastForward(48_000);
  let apres = await releve(p);
  dire(
    "QUARANTE-HUIT SECONDES PLUS TARD, ELLE A DESCENDU",
    //  Deux secondes de marge : l'horloge continue pendant la mesure, et
    //  une machine chargée les prend.
    [12, 11, 10].some((s) => apres.texte === PHRASES.avant(`2 min ${s} s`)),
    apres.texte,
  );
  //  LA MESURE QUI JUSTIFIE `tabular-nums` : la phrase ne doit pas
  //  bouger quand le chiffre des secondes change.
  const avant = apres;
  await p.clock.fastForward(1_000);
  apres = await releve(p);
  dire(
    "ET LA PHRASE N'A PAS BOUGÉ D'UN PIXEL",
    apres.gauche === avant.gauche && apres.large === avant.large,
    `${avant.gauche}/${avant.large} puis ${apres.gauche}/${apres.large}`,
  );

  //  ── LE ZÉRO, ET CE QUI SE PASSE APRÈS ───────────────────────────
  await p.clock.fastForward(131_000);
  apres = await releve(p);
  dire(
    "À ZÉRO, ELLE DIT QUE LE MAÎTRE DU JEU EST PASSÉ",
    apres.texte === PHRASES.apres,
    apres.texte,
  );
  dire("ET PREND LA COULEUR DU PASSAGE", apres.passe === true);

  //  ── ET ELLE S'ARRÊTE LÀ (14 décembre) ───────────────────────────
  //
  //  Elle repartait sur le tour suivant, et la phrase d'alors le
  //  permettait — « la réponse arrive dans un instant » disait
  //  d'attendre. Celle de Callista est un constat et un conseil :
  //  « s'il n'est pas intervenu, n'hésite pas à prévenir le staff ».
  //  Repartir sur « passera dans 4 min 50 s » juste après reviendrait à
  //  dire d'attendre encore, après lui avoir dit d'aller voir le staff.
  //
  //  DIX MINUTES D'UN COUP, soit deux tours entiers : la phrase ne doit
  //  pas bouger d'un mot.
  await p.clock.fastForward(600_000);
  apres = await releve(p);
  dire(
    "DIX MINUTES PLUS TARD, ELLE DIT ENCORE LA MÊME CHOSE",
    apres.texte === PHRASES.apres,
    apres.texte,
  );
  dire("ET GARDE LA COULEUR DU PASSAGE", apres.passe === true);
  await p.close();
}

// ── 2 · LES QUATRE MARQUEURS QUI ATTENDENT ───────────────────────────
//
//  « Boutique, fossile, zone sauvage » — et la boutique a DEUX rayons
//  depuis le 8 décembre : on achète et on vend dans la même réponse.
//  `commandesDuSujet` les lit tous les deux pour `ServirUneCommande` ;
//  n'en compter qu'un aurait laissé sans compteur la moitié des
//  commandes, celle qu'on remarque le moins.
console.log("\nLES QUATRE MARQUEURS QUI ATTENDENT");
for (
  const [quoi, marqueur] of [
    ["la zone sauvage", ACTION],
    ["le laboratoire de fossiles", "[[WM-FOSSILE:plaque:entier]]"],
    ["le rayon d'achat", "[[WM-PANIER:990020x3]]"],
    ["le comptoir de rachat", "[[WM-REVENTE:990001x2]]"],
  ]
) {
  const p = await monter(pageDuSujet(
    message(15802, MOI, "Jake Dalziel", "Il pousse la porte.", [marqueur]),
  ));
  const l = await releve(p);
  dire(`${quoi} pose la ligne`, l.combien === 1, `${l.combien} ligne(s)`);
  //  ET LE MARQUEUR RESTE INVISIBLE : c'est `masquerLesMarqueurs` qui
  //  s'en charge, et le compteur ne doit pas l'avoir ressorti. Un
  //  joueur qui voit `[[WM-PANIER:990020x3]]` sous son message voit la
  //  plomberie — le défaut qui a motivé l'ajout de ce marqueur au
  //  motif de `marqueurs.ts`, le 11 décembre.
  const visible = await p.evaluate(() => (document.body.innerText ?? "").includes("[[WM"));
  dire(`${quoi} garde son marqueur masqué`, visible === false);
  await p.close();
}

// ── 3 · LES CAS OÙ ELLE NE DOIT PAS ÊTRE LÀ ──────────────────────────
console.log("\nLÀ OÙ ELLE NE DOIT RIEN POSER");
for (
  const [quoi, messages] of [
    ["un message de RP ordinaire", [
      message(15802, MOI, "Jake Dalziel", "Il regarde la mer, longtemps."),
    ]],
    ["la demande de quelqu'un d'autre", [
      message(15802, 7, "Erin Kavanagh", "Elle fouille le sable.", [ACTION]),
    ]],
    ["la relève a déjà répondu", [
      message(15802, MOI, "Jake Dalziel", "Il s'accroupit.", [ACTION]),
      message(15803, 3, "Maître du Jeu", "Tu trouves : Réveil.", ["[[WM:fouille:A4K9-2]]"]),
    ]],
    ["j'ai reposté après ma demande", [
      message(15802, MOI, "Jake Dalziel", "Il s'accroupit.", [ACTION]),
      message(15803, MOI, "Jake Dalziel", "Il se relève, les mains vides."),
    ]],
    ["mon propre bilan de clôture", [
      message(15804, MOI, "Jake Dalziel", "Elle referme le sujet.", [
        "[[WM:cloture:B7X2-9]]",
      ]),
    ]],
  ]
) {
  const p = await monter(pageDuSujet(...messages));
  const l = await releve(p);
  dire(`${quoi} : aucune ligne`, l.combien === 0, `${l.combien} ligne(s)`);
  await p.close();
}

// ── 4 · L'INVITÉ ─────────────────────────────────────────────────────
console.log("\nUN INVITÉ QUI LIT LE SUJET");
{
  //  `user_id` vaut -1 pour un invité. Il n'a rien posté, donc rien à
  //  attendre — et un compte à rebours sous le message d'un autre
  //  donnerait l'impression qu'on le surveille.
  const html = pageDuSujet(
    message(15802, MOI, "Jake Dalziel", "Il s'accroupit.", [ACTION]),
  ).replace(`user_id: ${MOI}`, "user_id: -1");
  const p = await monter(html);
  const l = await releve(p);
  dire("aucune ligne pour l'invité", l.combien === 0, `${l.combien} ligne(s)`);
  await p.close();
}

// ── 5 · LE THÈME SOMBRE ET LE TÉLÉPHONE ──────────────────────────────
console.log("\nLE THÈME SOMBRE, ET 320 PIXELS DE LARGE");
{
  const p = await nav.newPage({ viewport: { width: 320, height: 800 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.clock.install({ time: new Date(DEPART) });
  await p.setContent(pageDuSujet(
    message(15802, MOI, "Jake Dalziel", "Il s'accroupit près des galets.", [ACTION]),
  ));
  //  `wm-sombre` SUR LE CORPS, comme la vraie bascule et comme
  //  `outils/contraste.mjs`. Un attribut sur `html` a été essayé
  //  d'abord : la couleur ne changeait pas, et le harnais criait pour
  //  une raison qui n'était pas celle du module.
  await p.evaluate(() => document.body.classList.add("wm-sombre"));
  const l = await releve(p);
  dire("la ligne est là à 320 px", l.combien === 1);
  dire(
    "et elle ne dépasse pas",
    l.large <= 320 && Math.abs(l.large - l.largeCorps) <= 1,
    `${l.large} px contre ${l.largeCorps} px de message`,
  );
  //  LE CONTRASTE DU THÈME SOMBRE est mesuré par `outils/contraste.mjs`
  //  sur les pages entières ; ici on vérifie seulement que la couleur
  //  CHANGE — un jeton oublié rendrait un texte sombre sur fond sombre,
  //  et le contrôle de contraste ne voit que les pages qu'il connaît.
  const couleurs = await p.evaluate(() => {
    const l = document.querySelector(".wm-attente");
    const sombre = getComputedStyle(l).color;
    document.body.classList.remove("wm-sombre");
    return { sombre, clair: getComputedStyle(l).color };
  });
  dire(
    "sa couleur suit le thème",
    couleurs.sombre !== couleurs.clair,
    `${couleurs.sombre} contre ${couleurs.clair}`,
  );
  await p.close();
}

console.log("");
if (defauts > 0) {
  console.log(`${defauts} DÉFAUT(S).`);
  for (const s of soucis) console.log(`  · ${s}`);
} else if (soucis.length > 0) {
  console.log("Les contrôles passent, mais la page a parlé :");
  for (const s of soucis) console.log(`  · ${s}`);
} else {
  console.log("TOUT PASSE.");
}

await nav.close();
if (defauts > 0 || soucis.length > 0) Deno.exit(1);
