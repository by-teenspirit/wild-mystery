// ════════════════════════════════════════════════════════════════════
//  outils/panneau-staff.mjs — le panneau du staff, monté pour de vrai
//
//  Il couvre `src/adaptateurs/navigateur/module-panneau-staff.ts`, qui
//  n'a pas de test unitaire parce qu'il ne fait que du DOM : la
//  décision est dans `src/navigateur/panneau-staff.ts`, testée à part.
//  Ce qui reste à garder ici, c'est ce que le module FAIT.
//
//  ── POURQUOI UN HARNAIS, ET PAS UN TEST DE PLUS ────────────────────
//
//  Parce que ce panneau VERSE DE L'ARGENT. Quatre choses ne se
//  mesurent que dans un navigateur, avec le paquet livré :
//
//    · ce qui PART sur le réseau quand on clique — le numéro, le slug
//      et la date, au mot près ;
//    · ce qui NE PART PAS : une date dans l'avenir, une saisie qui
//      n'est pas un numéro ;
//    · qu'un refus de la base arrive en français sous les yeux, et
//      pas en silence ;
//    · qu'après un décernement, le panneau RELIT au lieu de masquer
//      la ligne — sinon le compte affiché ment jusqu'au prochain
//      rechargement.
//
//  LA BASE EST SIMULÉE, pas contournée : les réponses sont celles que
//  `0077_le_panneau_du_staff.sql` construit, et les refus portent les
//  codes que `0074` et `0076` lèvent. Le jour où un code change, c'est
//  la migration qu'on relit — le contrôle n° 10 va les y chercher.
//
//  Lancé par `deno task panneau-staff`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");

const BASE = "https://base-d-essai.test";

//  LA RÉPONSE DE `medailles_a_decerner`, dans la forme exacte que la
//  migration 0077 construit : pseudo, compte, total, les médailles à
//  décerner à la main, et celles déjà tombées.
const vuDeBase = () => ({
  forumUserId: 7,
  pseudo: "Winifred Sainclair",
  obtenues: 2,
  total: 64,
  aDecerner: [
    {
      slug: "premiere-capture",
      nom: "Première capture",
      categorie: "capture",
      exigence: "Capturer son premier Pokémon.",
      recompense: "500 ₽",
    },
    {
      slug: "plume-d-or",
      nom: "Plume d'or",
      categorie: "rp",
      exigence: "Être nommée par le staff pour un RP marquant.",
      recompense: "1 500 ₽ et un bon pour un objet rare",
    },
  ],
  obtenuesListe: [
    {
      slug: "bienvenue",
      nom: "Bienvenue à Rhode",
      obtenueLe: "2026-11-02T00:00:00+00:00",
      par: "Maître du Jeu",
    },
  ],
});

const page = (avecHote) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>Gestion</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}
.essai{max-width:586px;margin:0 auto}</style>
</head><body id="modernbb"><div id="page-body"><div class="post"><div class="postbody">
<div class="content"><div class="essai">
${avecHote ? `<div class="wm-staff" data-wm-staff><p class="wm-staff__mot">Le panneau se charge…</p></div>` : `<p>Rien à voir ici.</p>`}
</div></div></div></div></div></body></html>`;

/** Monte le panneau dans un navigateur, avec une base simulée.
 *
 *  `reponses` dit quoi répondre à chaque fonction SQL appelée. Chaque
 *  entrée est soit un objet (réponse 200), soit `{ refus: "CODE" }`
 *  (réponse 400 dans la forme de PostgREST), soit une FONCTION qui
 *  reçoit le numéro d'appel — c'est ainsi qu'on fait répondre
 *  autrement à la relecture qu'au premier coup. */
async function monter(nav, { laissez = true, hote = true, reponses = {} } = {}) {
  const p = await nav.newPage({ viewport: { width: 1000, height: 1000 } });
  const erreurs = [];
  const envois = [];
  p.on("pageerror", (e) => erreurs.push(e.message));

  await p.route("**/*", async (r) => {
    const u = new URL(r.request().url());

    if (u.href.startsWith(BASE + "/rest/v1/rpc/")) {
      const fonction = u.pathname.split("/").pop();
      const corps = JSON.parse(r.request().postData() ?? "{}");
      envois.push({
        fonction,
        p: corps.p ?? null,
        auth: r.request().headers()["authorization"] ?? null,
      });
      const combien = envois.filter((e) => e.fonction === fonction).length;
      let quoi = reponses[fonction];
      if (typeof quoi === "function") quoi = quoi(combien);
      if (quoi === undefined) return r.fulfill({ status: 404, body: "{}" });
      if (quoi.refus !== undefined) {
        return r.fulfill({
          status: 400,
          contentType: "application/json",
          //  LA FORME DE POSTGREST, pas une forme inventée : c'est
          //  dans `message` que le code se trouve, et c'est là que le
          //  module va le chercher.
          body: JSON.stringify({
            code: "P0001",
            details: null,
            hint: null,
            message: quoi.refus,
          }),
        });
      }
      return r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(quoi),
      });
    }

    if (u.pathname === "/js/wild-mystery.js") {
      return r.fulfill({
        contentType: "text/javascript",
        body: lire("js/wild-mystery.js"),
      });
    }
    //  TOUT AUTRE SCRIPT EST SERVI VIDE. Le paquet va chercher le
    //  switcheroo sur jsDelivr ; sans cette ligne, la route de repli
    //  lui rend du HTML, le navigateur lève « Unexpected token '<' »,
    //  et le contrôle « aucune erreur n'est levée » devient rouge pour
    //  une raison qui n'a rien à voir avec le panneau.
    if (u.pathname.endsWith(".js")) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u.pathname === "/data/supabase.json") {
      return r.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ url: BASE, clePubliable: "cle-publiable-d-essai" }),
      });
    }
    if (u.pathname.startsWith("/data/")) {
      try {
        return r.fulfill({
          contentType: "application/json",
          body: lire(u.pathname.slice(1)),
        });
      } catch {
        return r.fulfill({ status: 404, body: "{}" });
      }
    }
    return r.fulfill({
      contentType: "text/html; charset=utf-8",
      body: page(hote),
    });
  });

  await p.goto("http://wild-mystery.test/f106-gestion");
  if (laissez) {
    await p.evaluate(() =>
      localStorage.setItem(
        "wm.carnet.laissez",
        JSON.stringify({
          jeton: "jeton-du-staff",
          rafraichir: "rafraichir-d-essai",
          expireLe: Date.now() + 3600_000,
        }),
      )
    );
  }
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(250);
  return { p, erreurs, envois };
}

const chercher = async (p, saisi) => {
  await p.fill(".wm-staff__champ", saisi);
  await p.click(".wm-staff__chercher");
  await p.waitForTimeout(200);
};

let fautes = 0;
const ok = (quoi, vrai, detail = "") => {
  if (vrai) console.log("  ok   " + quoi + (detail === "" ? "" : " — " + detail));
  else {
    fautes += 1;
    console.log("   ✗ " + quoi + (detail === "" ? "" : " — " + JSON.stringify(detail)));
  }
};

const nav = await ouvrirChromium(chromium);

// ════════════════════════════════════════════════════════════════════
console.log("\n── le panneau se pose, et seulement où il doit ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, erreurs } = await monter(nav, { hote: false });
  const combien = await p.evaluate(() => document.querySelectorAll(".wm-staff__barre").length);
  ok("sans [data-wm-staff], rien n'est posé", combien === 0, combien);
  ok("et aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p, erreurs } = await monter(nav, { reponses: { medailles_a_decerner: vuDeBase() } });
  const vu = await p.evaluate(() => ({
    barre: document.querySelectorAll(".wm-staff__barre").length,
    motDAttente: document.body.textContent.includes("Le panneau se charge"),
    etiquette: document.querySelector(".wm-staff__champ")?.getAttribute("aria-label"),
  }));
  ok("le panneau remplace le mot d'attente", vu.barre === 1 && !vu.motDAttente, vu);
  ok("le champ porte une étiquette pour le lecteur d'écran", vu.etiquette !== null, vu);
  ok("et aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── sans laissez-passer, il le dit ──");
// ════════════════════════════════════════════════════════════════════
{
  //  LE CAS QUI SERAIT PASSÉ INAPERÇU. `avecLeLaissez` avale les
  //  erreurs et rend `undefined` : avec lui, un membre du staff dont
  //  le carnet n'est pas ouvert verrait un panneau qui ne répond pas.
  const { p, envois, erreurs } = await monter(nav, {
    laissez: false,
    reponses: { medailles_a_decerner: vuDeBase() },
  });
  await chercher(p, "7");
  const dit = await p.evaluate(() =>
    document.querySelector(".wm-staff__mot--refus:not([hidden])")?.textContent ?? ""
  );
  ok("il demande d'ouvrir le carnet", /carnet/i.test(dit), dit);
  ok("et rien n'est parti sur le réseau", envois.length === 0, envois);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── une recherche montre ce que la base a répondu ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, envois, erreurs } = await monter(nav, {
    reponses: { medailles_a_decerner: vuDeBase() },
  });
  await chercher(p, "/u7");
  const vu = await p.evaluate(() => ({
    pseudo: document.querySelector(".wm-staff__pseudo")?.textContent,
    compte: document.querySelector(".wm-staff__compte")?.textContent,
    score: document.querySelector(".wm-staff__score")?.textContent,
    rayons: [...document.querySelectorAll(".wm-staff__rayon-titre")].map((e) => e.textContent),
    lignes: [...document.querySelectorAll(".wm-staff__ligne .wm-staff__nom")].map((e) =>
      e.textContent
    ),
    deja: [...document.querySelectorAll(".wm-staff__deja .wm-staff__nom")].map((e) =>
      e.textContent
    ),
    dates: [...document.querySelectorAll(".wm-staff__date-champ")].map((e) => ({
      valeur: e.value,
      max: e.max,
    })),
  }));
  ok("le pseudo est celui de la base", vu.pseudo === "Winifred Sainclair", vu);
  //  `/u7` TAPÉ, `/u7` AFFICHÉ : c'est la seule confirmation que le
  //  staff a devant les yeux avant de cliquer sur un bouton qui verse.
  ok("le compte affiché est celui cherché", vu.compte === "/u7", vu);
  ok("le compte des médailles vient de la base", vu.score === "2 / 64 médailles", vu);
  //  LES CATÉGORIES SONT TRADUITES : « rp » dans la base, « Écriture »
  //  pour la personne, comme dans l'annexe 08.
  ok("les catégories sont écrites en clair", vu.rayons[0] === "Capture", vu.rayons);
  ok("« rp » devient « Écriture »", vu.rayons.includes("Écriture"), vu.rayons);
  ok("les deux médailles à décerner sont là", vu.lignes.length === 2, vu.lignes);
  ok("et celles déjà obtenues aussi", vu.deja.length === 1, vu.deja);
  ok(
    "chaque ligne a une date, bornée à aujourd'hui",
    vu.dates.length === 2 && vu.dates.every((d) => d.valeur !== "" && d.valeur === d.max),
    vu.dates,
  );
  ok("un seul appel est parti", envois.length === 1, envois.map((e) => e.fonction));
  ok(
    "et il porte le jeton de la session, pas la clé publiable",
    envois[0]?.auth === "Bearer jeton-du-staff",
    envois[0],
  );
  ok("avec le numéro cherché", envois[0]?.p?.forumUserId === 7, envois[0]);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── ce qui ne part pas sur le réseau ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, envois } = await monter(nav, { reponses: { medailles_a_decerner: vuDeBase() } });
  await chercher(p, "Jake");
  const dit = await p.evaluate(() =>
    document.querySelector(".wm-staff__mot--refus:not([hidden])")?.textContent ?? ""
  );
  ok("un nom au lieu d'un numéro est refusé sur place", /numéro/i.test(dit), dit);
  ok("et rien n'est parti", envois.length === 0, envois);

  //  `/t53` EST UN SUJET. Les deux se ressemblent dans une barre
  //  d'adresse, et décerner au mauvais numéro ne se défait pas.
  await chercher(p, "/t53");
  ok("un numéro de SUJET est refusé aussi", envois.length === 0, envois);
  await p.close();
}

{
  const demain = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const { p, envois } = await monter(nav, { reponses: { medailles_a_decerner: vuDeBase() } });
  await chercher(p, "7");
  //  LE CHAMP PORTE `max`, mais `max` ne tient pas quand la valeur est
  //  posée à la main — c'est exactement ce que fait cette ligne, et
  //  c'est le seul moyen de vérifier que la page revérifie.
  await p.evaluate((d) => {
    document.querySelector(".wm-staff__date-champ").value = d;
  }, demain);
  await p.click(".wm-staff__donner");
  await p.waitForTimeout(200);
  const dit = await p.evaluate(() =>
    document.querySelector(".wm-staff__mot--refus:not([hidden])")?.textContent ?? ""
  );
  ok("une date dans l'avenir est refusée sur place", /date passée/i.test(dit), dit);
  ok(
    "et rien n'a été décerné",
    envois.filter((e) => e.fonction === "decerner_depuis_le_staff").length === 0,
    envois,
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── décerner, et relire ──");
// ════════════════════════════════════════════════════════════════════
{
  const apres = {
    ...vuDeBase(),
    obtenues: 3,
    aDecerner: vuDeBase().aDecerner.slice(1),
    obtenuesListe: [
      ...vuDeBase().obtenuesListe,
      {
        slug: "premiere-capture",
        nom: "Première capture",
        obtenueLe: "2026-11-28T00:00:00+00:00",
        par: "Jake Dalziel",
      },
    ],
  };
  const { p, envois, erreurs } = await monter(nav, {
    reponses: {
      //  PREMIER APPEL : l'état d'avant. SECOND : celui d'après. Si le
      //  module se contentait de masquer la ligne, le compte resterait
      //  à 2 et ce contrôle le dirait.
      medailles_a_decerner: (n) => (n === 1 ? vuDeBase() : apres),
      decerner_depuis_le_staff: { decernee: true, pokedollars: 500 },
    },
  });
  await chercher(p, "7");
  await p.click(".wm-staff__ligne:first-child .wm-staff__donner");
  await p.waitForTimeout(300);

  const envoi = envois.find((e) => e.fonction === "decerner_depuis_le_staff");
  const aujourdhui = new Date().toISOString().slice(0, 10);
  ok("le décernement est parti", envoi !== undefined, envois.map((e) => e.fonction));
  ok("avec le numéro du joueur", envoi?.p?.forumUserId === 7, envoi);
  ok("le slug de la médaille", envoi?.p?.medaille === "premiere-capture", envoi);
  ok("et la date du champ", envoi?.p?.le === aujourdhui, envoi);
  //  LE SLUG EST CELUI DE LA LIGNE CLIQUÉE, pas celui de la première
  //  de la liste par hasard : les deux coïncident ici, donc le contrôle
  //  suivant clique la SECONDE.
  ok(
    "le panneau relit au lieu de masquer la ligne",
    envois.filter((e) => e.fonction === "medailles_a_decerner").length === 2,
    envois.map((e) => e.fonction),
  );
  const vu = await p.evaluate(() => ({
    score: document.querySelector(".wm-staff__score")?.textContent,
    restantes: document.querySelectorAll(".wm-staff__ligne").length,
    deja: document.querySelectorAll(".wm-staff__deja").length,
  }));
  ok("le compte affiché a bougé", vu.score === "3 / 64 médailles", vu);
  ok("la ligne décernée a quitté la liste", vu.restantes === 1, vu);
  ok("et elle est passée dans les obtenues", vu.deja === 2, vu);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  LA SECONDE LIGNE, pour que le contrôle du slug veuille dire
  //  quelque chose.
  const { p, envois } = await monter(nav, {
    reponses: {
      medailles_a_decerner: vuDeBase(),
      decerner_depuis_le_staff: { decernee: true },
    },
  });
  await chercher(p, "7");
  await p.click(".wm-staff__rayon:nth-of-type(2) .wm-staff__donner");
  await p.waitForTimeout(300);
  const envoi = envois.find((e) => e.fonction === "decerner_depuis_le_staff");
  ok("cliquer la seconde ligne envoie SON slug", envoi?.p?.medaille === "plume-d-or", envoi);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── un refus de la base arrive en français ──");
// ════════════════════════════════════════════════════════════════════
const REFUS = [
  ["PAS_STAFF", /groupe Administrateurs/i],
  ["JOUEUR_INCONNU", /aucun personnage validé/i],
  ["MEDAILLE_AUTOMATIQUE", /la relève/i],
  ["OBJET_INCONNU", /rien n'a été versé/i],
];
for (const [code, attendu] of REFUS) {
  const { p, erreurs } = await monter(nav, {
    reponses: { medailles_a_decerner: { refus: code } },
  });
  await chercher(p, "7");
  const dit = await p.evaluate(() =>
    document.querySelector(".wm-staff__mot--refus:not([hidden])")?.textContent ?? ""
  );
  ok(`${code} se lit en français`, attendu.test(dit), dit);
  ok(`${code} n'affiche pas le code brut`, !dit.includes(code), dit);
  ok(`${code} ne lève aucune erreur`, erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  UN CODE QU'ON NE CONNAÎT PAS SE DIT QUAND MÊME, et se reconnaît.
  //  Inventer une phrase rassurante ferait disparaître la seule
  //  information utile.
  const { p } = await monter(nav, {
    reponses: { medailles_a_decerner: { refus: "CECI_EST_NOUVEAU" } },
  });
  await chercher(p, "7");
  const dit = await p.evaluate(() =>
    document.querySelector(".wm-staff__mot--refus:not([hidden])")?.textContent ?? ""
  );
  ok("un code inconnu est montré tel quel", dit.includes("CECI_EST_NOUVEAU"), dit);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── les codes de refus sont ceux des migrations ──");
// ════════════════════════════════════════════════════════════════════
{
  //  UN CONTRÔLE QUI RECOPIERAIT LA LISTE NE GARDERAIT RIEN : il
  //  passerait au vert le jour où la page et la base mentent ensemble.
  //  On va donc chercher les codes LÀ OÙ ILS SONT LEVÉS.
  const sql = ["0074_le_staff_existe.sql", "0077_le_panneau_du_staff.sql"]
    .map((f) => lire("supabase/migrations/" + f))
    .join("\n");
  const leves = [
    ...new Set(
      [...sql.matchAll(/raise\s+exception\s+'([A-Z_]{4,})/gi)].map((m) => m[1]),
    ),
  ];
  const traduits = lire("src/navigateur/panneau-staff.ts");
  const sansPhrase = leves.filter((c) => !traduits.includes(`case "${c}":`));
  ok(
    "chaque code levé par les migrations a sa phrase",
    sansPhrase.length === 0,
    sansPhrase.length === 0 ? `${leves.length} codes` : sansPhrase,
  );
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── la mise en page tient ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p } = await monter(nav, { reponses: { medailles_a_decerner: vuDeBase() } });
  await chercher(p, "7");

  const classes = await p.evaluate(() =>
    [
      ...new Set(
        [...document.querySelectorAll(".wm-staff *, .wm-staff")]
          .flatMap((e) => [...e.classList]),
      ),
    ].filter((c) => c.startsWith("wm-"))
  );
  const feuille = lire("css/wild-mystery.css");
  const inconnues = classes.filter((c) => !feuille.includes("." + c));
  ok(
    "toutes les classes posées existent dans la feuille",
    inconnues.length === 0,
    inconnues.length === 0 ? `${classes.length} classes` : inconnues,
  );

  //  LA CIBLE DOIT SE CLIQUER AU DOIGT. 44 px est la règle du dépôt, et
  //  un bouton qui verse de l'argent n'est pas l'endroit où se tromper
  //  de ligne.
  const petits = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__donner, .wm-staff__chercher")]
      .map((e) => Math.round(e.getBoundingClientRect().height))
      .filter((h) => h < 44)
  );
  ok("les boutons font au moins 44 px de haut", petits.length === 0, petits);

  for (const largeur of [1000, 740, 390]) {
    await p.setViewportSize({ width: largeur, height: 1200 });
    await p.waitForTimeout(80);
    const trop = await p.evaluate(() =>
      [...document.querySelectorAll(".wm-staff, .wm-staff *")]
        .filter((e) =>
          e.getBoundingClientRect().right > document.documentElement.clientWidth + 1
        )
        .map((e) => e.className)
        .slice(0, 3)
    );
    ok(`rien ne déborde à ${largeur}`, trop.length === 0, trop);
  }
  await p.close();
}

await nav.close();

console.log(
  "\n" + (fautes === 0 ? "panneau-staff : tout va bien." : `panneau-staff : ${fautes} faute(s).`),
);
if (fautes > 0) Deno.exit(1);
