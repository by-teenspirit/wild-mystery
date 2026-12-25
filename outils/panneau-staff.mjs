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

//  UN SUJET DU FORUM, DANS LA FORME QUE LE PANNEAU LIT VRAIMENT.
//
//  `auteurs` est la liste des numéros de membre, un par message. Le
//  bloc de profil porte AUSSI `/u1rpgsheet`, la fiche RPG, parce que
//  c'est le cas qui fait attribuer tous les messages au compte 1 si
//  la lecture est trop permissive — relevé sur le vrai forum.
const sujetDuForum = (auteurs, { pages = 0, numeroDeDepart = 15500 } = {}) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Sujet</title></head>
<body id="modernbb">
${
    auteurs.map((u, i) =>
      `<div class="post post--9001" id="p${numeroDeDepart + i}">
  <div class="postprofile">
    <div class="postprofile-avatar"><a href="/u${u}"><img alt=""></a></div>
    <div class="postprofile-name"><a href="/u${u}-membre-${u}">Membre ${u}</a></div>
    <dd class="postprofile-dossier"><a href="/u1rpgsheet">fiche</a></dd>
  </div>
  <div class="postbody"><div class="content">
    Un message. <a href="/u999-quelqu-un-de-cite">quelqu'un de cité</a>
  </div></div>
</div>`
    ).join("")
  }
${
    pages > 0
      ? `<div class="pagination">${
        Array.from({ length: pages }, (_, k) => `<a href="?start=${(k + 1) * 15}">${k + 2}</a>`)
          .join("")
      }</div>`
      : ""
  }
</body></html>`;

const page = (avecHote) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>Gestion</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page);padding:24px}
.essai{max-width:586px;margin:0 auto}</style>
</head><body id="modernbb"><div id="page-body"><div class="post post--9001"><div class="postbody">
<div class="content"><div class="essai">
${
    avecHote
      ? `<div class="wm-staff" data-wm-staff><p class="wm-staff__mot">Le panneau se charge…</p></div>`
      : `<p>Rien à voir ici.</p>`
  }
</div></div></div></div></div></body></html>`;

/** Monte le panneau dans un navigateur, avec une base simulée.
 *
 *  `reponses` dit quoi répondre à chaque fonction SQL appelée. Chaque
 *  entrée est soit un objet (réponse 200), soit `{ refus: "CODE" }`
 *  (réponse 400 dans la forme de PostgREST), soit une FONCTION qui
 *  reçoit le numéro d'appel — c'est ainsi qu'on fait répondre
 *  autrement à la relecture qu'au premier coup. */
async function monter(
  nav,
  { laissez = true, hote = true, reponses: donnees = {}, sujets = {} } = {},
) {
  //  LA LISTE DES SUJETS CLOS SE CHARGE AU MONTAGE (0143). Par défaut
  //  elle est vide, et ses appels vont dans `listes`, pas dans
  //  `envois` : les contrôles des médailles comptent leurs appels, et
  //  n'ont pas à savoir qu'une autre section du panneau lit la base.
  //  LA RELÈVE AUSSI (0157), et ses appels vont dans `releves` : ni
  //  les contrôles des médailles ni ceux des sujets clos n'ont à
  //  compter une lecture qui n'est pas la leur.
  const reponses = { sujets_clos_a_ranger: [], releve_etat: { taches: [] }, ...donnees };
  const listes = [];
  const releves = [];
  const p = await nav.newPage({ viewport: { width: 1000, height: 1000 } });
  const erreurs = [];
  const envois = [];
  p.on("pageerror", (e) => erreurs.push(e.message));

  await p.route("**/*", async (r) => {
    const u = new URL(r.request().url());

    if (u.href.startsWith(BASE + "/rest/v1/rpc/")) {
      const fonction = u.pathname.split("/").pop();
      const corps = JSON.parse(r.request().postData() ?? "{}");
      (fonction === "sujets_clos_a_ranger" ? listes : fonction === "releve_etat" ? releves : envois).push({
        fonction,
        p: corps.p ?? null,
        auth: r.request().headers()["authorization"] ?? null,
      });
      const combien = [...envois, ...listes, ...releves].filter((e) => e.fonction === fonction).length;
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
    //  LES TROIS SUJETS SUIVIS. Une entrée absente répond 404 : le
    //  panneau doit dire « lecture impossible », pas « non ».
    const sujet = sujets[u.pathname];
    if (u.pathname.startsWith("/t")) {
      if (sujet === undefined) return r.fulfill({ status: 404, body: "" });
      if (sujet.statut !== undefined) {
        return r.fulfill({ status: sujet.statut, body: "" });
      }
      const debut = Number(u.searchParams.get("start") ?? 0);
      const tranche = (sujet.auteurs ?? []).slice(debut, debut + 15);
      return r.fulfill({
        contentType: "text/html; charset=utf-8",
        body: sujetDuForum(tranche, {
          pages: debut === 0 ? Math.ceil((sujet.auteurs ?? []).length / 15) - 1 : 0,
          numeroDeDepart: 15500 + debut,
        }),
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
  return { p, erreurs, envois, listes, releves };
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
  //  pour la personne, comme dans l'annexe 08. Le premier rayon est
  //  « Sur le forum » depuis le 30 novembre, il ne compte pas ici.
  ok("les catégories sont écrites en clair", vu.rayons.includes("Capture"), vu.rayons);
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
  //  LA LIGNE D'ÉCRITURE, nommée plutôt que comptée : l'ordre des
  //  rayons a déjà bougé une fois, et un `nth-of-type` s'est tu.
  await p.locator(".wm-staff__ligne", { hasText: "Plume d'or" })
    .locator(".wm-staff__donner").click();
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
console.log("\n── ce que la personne a déjà fait sur le forum ──");
// ════════════════════════════════════════════════════════════════════
const DEMANDES = "/t995-demandes";
const FAQ = "/t997-faq-suggestions";
const PRESENTATIONS = "/t50-informations-sur-les-presentations";

{
  const { p, erreurs } = await monter(nav, {
    reponses: { medailles_a_decerner: vuDeBase() },
    sujets: {
      //  Le 7 a écrit dans les Demandes (second message) et a signalé
      //  sa présentation. Pas un mot dans la FAQ.
      [DEMANDES]: { auteurs: [1, 7, 1] },
      [FAQ]: { auteurs: [1, 1] },
      [PRESENTATIONS]: { auteurs: [1, 7] },
    },
  });
  await chercher(p, "7");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__passage")].map((li) => ({
      nom: li.querySelector(".wm-staff__nom")?.textContent,
      dit: li.dataset.wmVu,
      lien: li.querySelector(".wm-staff__vers")?.getAttribute("href") ?? null,
    }))
  );
  ok("les trois sujets sont listés", vu.length === 3, vu);
  ok("Demandes : oui", vu[0]?.dit === "oui", vu[0]);
  ok("FAQ : non", vu[1]?.dit === "non", vu[1]);
  ok("Présentation : oui", vu[2]?.dit === "oui", vu[2]);
  //  LE LIEN MÈNE AU MESSAGE DE LA PERSONNE, pas en haut du sujet :
  //  Forumactif pose id="pNNNN" et répond à "#NNNN".
  ok("le lien mène au bon message", vu[0]?.lien === DEMANDES + "#15501", vu[0]);
  ok("un « non » n'a pas de lien", vu[1]?.lien === null, vu[1]);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  LE PIÈGE DU VRAI FORUM : `/u1rpgsheet` est dans le bloc de
  //  profil, et le corps du message cite `/u999`. Une lecture trop
  //  permissive dirait que le 1 et le 999 ont écrit partout.
  const { p } = await monter(nav, {
    reponses: {
      medailles_a_decerner: { ...vuDeBase(), forumUserId: 999, pseudo: "Quelqu'un" },
    },
    sujets: {
      [DEMANDES]: { auteurs: [7] },
      [FAQ]: { auteurs: [7] },
      [PRESENTATIONS]: { auteurs: [7] },
    },
  });
  await chercher(p, "999");
  await p.waitForTimeout(400);
  const dits = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__passage")].map((li) => li.dataset.wmVu)
  );
  ok("une personne seulement citée n'a pas écrit", dits.every((d) => d === "non"), dits);
  await p.close();
}

{
  const { p } = await monter(nav, {
    reponses: { medailles_a_decerner: { ...vuDeBase(), forumUserId: 1, pseudo: "Arceus" } },
    sujets: {
      [DEMANDES]: { auteurs: [7] },
      [FAQ]: { auteurs: [7] },
      [PRESENTATIONS]: { auteurs: [7] },
    },
  });
  await chercher(p, "1");
  await p.waitForTimeout(400);
  const dits = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__passage")].map((li) => li.dataset.wmVu)
  );
  ok("la fiche RPG /u1rpgsheet ne compte pas pour le 1", dits.every((d) => d === "non"), dits);
  await p.close();
}

{
  //  LA PERSONNE EST SUR LA SECONDE PAGE. Sans pagination suivie, le
  //  panneau dirait « non » à quelqu'un qui a bien écrit — et c'est
  //  celui-là qu'on ferait attendre.
  const { p } = await monter(nav, {
    reponses: { medailles_a_decerner: vuDeBase() },
    sujets: {
      [DEMANDES]: { auteurs: [...Array.from({ length: 15 }, () => 1), 7] },
      [FAQ]: { auteurs: [1] },
      [PRESENTATIONS]: { auteurs: [1] },
    },
  });
  await chercher(p, "7");
  await p.waitForTimeout(600);
  const vu = await p.evaluate(() => {
    const li = document.querySelector(".wm-staff__passage");
    return {
      dit: li?.dataset.wmVu,
      lien: li?.querySelector(".wm-staff__vers")?.getAttribute("href"),
    };
  });
  ok("la seconde page du sujet est lue aussi", vu.dit === "oui", vu);
  await p.close();
}

{
  //  « LECTURE IMPOSSIBLE » N'EST PAS « NON ». Confondre les deux
  //  ferait attendre quelqu'un qui a bien signalé sa présentation.
  const { p, erreurs } = await monter(nav, {
    reponses: { medailles_a_decerner: vuDeBase() },
    sujets: {
      [DEMANDES]: { statut: 503 },
      [FAQ]: { auteurs: [1] },
      [PRESENTATIONS]: { auteurs: [1] },
    },
  });
  await chercher(p, "7");
  await p.waitForTimeout(400);
  const vu = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__passage")].map((li) => ({
      dit: li.dataset.wmVu,
      texte: li.querySelector(".wm-staff__dit")?.textContent,
    }))
  );
  ok("un sujet illisible le dit", vu[0]?.dit === "inconnu", vu[0]);
  ok("et ne se confond pas avec « non »", vu[0]?.texte !== "non", vu[0]);
  ok("les deux autres répondent quand même", vu[1]?.dit === "non", vu);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  LA SECTION EXISTE AVANT LES RÉPONSES : attendre trois lectures
  //  avant d'afficher ferait un panneau figé juste après une
  //  recherche réussie.
  const { p } = await monter(nav, {
    reponses: { medailles_a_decerner: vuDeBase() },
    sujets: {
      [DEMANDES]: { auteurs: [1] },
      [FAQ]: { auteurs: [1] },
      [PRESENTATIONS]: { auteurs: [1] },
    },
  });
  await chercher(p, "7");
  const tot = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__passage")].map((li) =>
      li.dataset.wmVu ?? "attente"
    )
  );
  ok("les trois lignes sont là tout de suite", tot.length === 3, tot);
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

  //  LE CONTRASTE DES BOUTONS, AU REPOS ET AU SURVOL.
  //
  //  Deux fois en trois jours, une règle de `02-socle.css` plus
  //  spécifique a repeint un bouton du dépôt : `.wm-btn` sorti bleu
  //  sur bleu dans un message le 28, « Chercher » sorti blanc sur
  //  sable au survol le 30. Le second ne se voit sur AUCUNE capture —
  //  il faut poser la souris. D'où la mesure.
  const contraste = await p.evaluate(async () => {
    const lum = (c) => {
      const [r, v, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((x) => {
        x /= 255;
        return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * v + 0.0722 * b;
    };
    const ct = (a, b) => {
      const [x, y] = [lum(a), lum(b)];
      return Math.round(100 * ((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05))) / 100;
    };
    const vus = [];
    for (const sel of [".wm-staff__chercher", ".wm-staff__donner"]) {
      const el = document.querySelector(sel);
      const cs = getComputedStyle(el);
      vus.push({ sel, etat: "repos", c: ct(cs.color, cs.backgroundColor) });
    }
    return vus;
  });
  for (const c of contraste) {
    ok(`${c.sel} au repos : contraste ${c.c}`, c.c >= 4.5, c);
  }
  for (const sel of [".wm-staff__chercher", ".wm-staff__donner"]) {
    await p.hover(sel);
    await p.waitForTimeout(80);
    const c = await p.evaluate((s) => {
      const lum = (x) => {
        const [r, v, b] = x.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((y) => {
          y /= 255;
          return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * r + 0.7152 * v + 0.0722 * b;
      };
      const cs = getComputedStyle(document.querySelector(s));
      const [a, b] = [lum(cs.color), lum(cs.backgroundColor)];
      return Math.round(100 * ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05))) / 100;
    }, sel);
    ok(`${sel} au survol : contraste ${c}`, c >= 4.5, c);
  }
  await p.mouse.move(2, 2);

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

// ════════════════════════════════════════════════════════════════════
console.log("\n── les sujets clôturés à ranger (0143) ──");
// ════════════════════════════════════════════════════════════════════
{
  const clos = (n) => [
    {
      sujetId: 1033,
      titre: "test fouille new",
      closLe: "2026-12-23T10:05:00+00:00",
      mentionne: "Jake Dalziel",
      bilanPoste: true,
      verrouilleLe: "2026-12-23T10:10:00+00:00",
      erreur: null,
      essais: 0,
    },
    {
      sujetId: 1034,
      titre: "Un titre de RP qui est vraiment très long, bien plus long que la ligne",
      closLe: "2026-12-23T11:00:00+00:00",
      mentionne: "",
      bilanPoste: true,
      verrouilleLe: null,
      erreur: "ModerationImpossible : pas de bouton « Verrouiller »",
      essais: 10,
    },
  ].slice(n === 1 ? 0 : 1);
  const { p, envois, listes, erreurs } = await monter(nav, {
    reponses: {
      sujets_clos_a_ranger: clos,
      ranger_un_sujet: true,
      medailles_a_decerner: vuDeBase(),
    },
  });
  const vu = await p.evaluate(() => {
    const lignes = [...document.querySelectorAll(".wm-staff__clos-ligne")];
    return {
      avantLaBarre: document.querySelector(".wm-staff__clos")?.nextElementSibling
        ?.classList.contains("wm-staff__barre"),
      lignes: lignes.map((l) => [
        l.dataset.wmEtat,
        l.querySelector("a")?.getAttribute("href"),
        l.querySelector(".wm-staff__clos-etat")?.textContent,
      ]),
      date: lignes[0]?.querySelector(".wm-staff__date")?.textContent,
    };
  });
  ok("la liste se charge seule, en tête du panneau", vu.avantLaBarre === true, vu);
  ok(
    "chaque sujet clos a son lien et son état",
    JSON.stringify(vu.lignes) ===
      JSON.stringify([
        ["verrouille", "/t1033-", "verrouillé"],
        ["abandonne", "/t1034-", "à verrouiller à la main — ModerationImpossible : pas de bouton « Verrouiller »"],
      ]),
    vu.lignes,
  );
  ok("la date est lisible", vu.date === "23/12/2026", vu.date);
  const appel = listes[0];
  ok("la liste part avec le jeton de la session", appel?.auth === "Bearer jeton-du-staff", appel);

  for (const largeur of [740, 390]) {
    await p.setViewportSize({ width: largeur, height: 1200 });
    await p.waitForTimeout(80);
    const trop = await p.evaluate(() =>
      [...document.querySelectorAll(".wm-staff__clos, .wm-staff__clos *")]
        .filter((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
        .map((e) => e.className)
    );
    ok(`la liste ne déborde pas à ${largeur}`, trop.length === 0, trop);
  }

  await p.click('.wm-staff__clos-ligne[data-wm-sujet="1033"] .wm-staff__ranger');
  await p.waitForTimeout(250);
  const range = envois.find((e) => e.fonction === "ranger_un_sujet");
  ok(
    "« Rangé » n'envoie que le sujet : qui a rangé se lit dans la session",
    JSON.stringify(range?.p) === JSON.stringify({ sujetId: 1033 }),
    range,
  );
  const restent = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__clos-ligne")].map((l) => l.dataset.wmSujet)
  );
  ok("et la liste se relit : le sujet rangé s'en va", JSON.stringify(restent) === '["1034"]', restent);
  ok("une seule relecture", listes.length === 2, listes.length);
  ok("et aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p } = await monter(nav);
  const mot = await p.evaluate(() => document.querySelector(".wm-staff__clos .wm-staff__mot")?.textContent);
  ok("rien à ranger le dit", mot === "Rien à ranger.", mot);
  await p.close();
}

{
  const { p } = await monter(nav, { reponses: { sujets_clos_a_ranger: { refus: "PAS_STAFF" } } });
  const vu = await p.evaluate(() => ({
    mot: document.querySelector(".wm-staff__clos .wm-staff__mot--refus")?.textContent ?? "",
    barre: document.querySelectorAll(".wm-staff__barre").length,
  }));
  ok("un refus de la base se dit dans la section", vu.mot.includes("pas reconnu comme staff"), vu);
  ok("sans emporter le reste du panneau", vu.barre === 1, vu);
  await p.close();
}

{
  const { p, envois, listes, releves } = await monter(nav, { laissez: false });
  const mot = await p.evaluate(() => document.querySelector(".wm-staff__clos .wm-staff__mot")?.textContent);
  ok("sans session, la section demande d'ouvrir le carnet", (mot ?? "").includes("carnet"), mot);
  ok("et n'appelle pas la base", envois.length + listes.length + releves.length === 0, { envois, listes, releves });
  const motReleve = await p.evaluate(() =>
    document.querySelector(".wm-staff__releve .wm-staff__mot")?.textContent
  );
  ok("sans session, la relève demande aussi d'ouvrir le carnet", (motReleve ?? "").includes("carnet"), motReleve);
  await p.close();
}

// ── OÙ EN EST LA RELÈVE (0157) ──────────────────────────────────────
//
//  « si le MJ est bien passé » — 24 décembre. Les vraies lignes du 23 à
//  18 h 50, rapprochées d'aujourd'hui : le cycle s'arrête devant
//  `marche`, et aucune ligne ne porte d'erreur.
const ilYA = (secondes) => new Date(Date.now() - secondes * 1000).toISOString();

{
  const { p, releves, erreurs } = await monter(nav, {
    reponses: {
      releve_etat: {
        taches: [
          { tache: "refus", passeLe: ilYA(120), traites: 0, erreurs: [] },
          { tache: "pensions", passeLe: ilYA(121), traites: 2, erreurs: [] },
          { tache: "visages", passeLe: ilYA(415), traites: 0, erreurs: [] },
          { tache: "staff", passeLe: ilYA(416), traites: 0, erreurs: [] },
          { tache: "marche", passeLe: ilYA(418), traites: 0, erreurs: [] },
        ],
      },
    },
  });
  const vu = await p.evaluate(() => {
    const s = document.querySelector(".wm-staff__releve");
    const premier = s?.parentElement?.querySelector(".wm-staff__rayon");
    return {
      enPremier: premier === s,
      titre: s?.querySelector(".wm-staff__rayon-titre")?.textContent ?? "",
      mot: s?.querySelector(".wm-staff__mot--refus")?.textContent ?? "",
      lignes: [...(s?.querySelectorAll(".wm-staff__tache") ?? [])].map((l) => l.className),
      gauche: [...(s?.querySelectorAll(".wm-staff__tache") ?? [])].map((l) => {
        const c = getComputedStyle(l);
        return [c.borderLeftWidth, c.borderRightWidth, c.borderTopWidth];
      }),
      compte: s?.querySelector(".wm-staff__tache-compte")?.textContent ?? "",
    };
  });
  ok("la section de la relève est la première du panneau", vu.enPremier, vu);
  ok("elle part une fois, avec la session du staff", releves.length === 1 && releves[0].auth === "Bearer jeton-du-staff", releves);
  ok("son titre dit depuis quand", /La relève/.test(vu.titre) && /il y a|instant/.test(vu.titre), vu.titre);
  ok("ELLE NOMME LA TÂCHE DEVANT LAQUELLE LE PASSAGE S'ARRÊTE", vu.mot.includes("« marche »"), vu.mot);
  ok(
    "une ligne par tâche, les trois manquées en retard",
    vu.lignes.length === 5 && vu.lignes.filter((c) => c.includes("--en-retard")).length === 3,
    vu.lignes,
  );
  ok(
    "PAS DE BORDURE À GAUCHE SEULE : le cadre fait tout le tour",
    vu.gauche.every(([g, d, h]) => g === d && d === h),
    vu.gauche,
  );
  ok("le nombre traité se montre", vu.compte === "2", vu.compte);
  ok("et aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p } = await monter(nav, {
    reponses: {
      releve_etat: {
        taches: [
          { tache: "pensions", passeLe: ilYA(60), traites: 0, erreurs: ["verrous : la 0143 manque"] },
          { tache: "refus", passeLe: ilYA(61), traites: 0, erreurs: [] },
        ],
      },
    },
  });
  const vu = await p.evaluate(() => ({
    mot: document.querySelector(".wm-staff__releve .wm-staff__mot--refus")?.textContent ?? "",
    erreur: document.querySelector(".wm-staff__releve .wm-staff__tache-erreur")?.textContent ?? "",
  }));
  ok("UNE ERREUR SE NOMME AVANT LE TABLEAU", vu.mot.startsWith("pensions"), vu);
  ok("et se lit en entier sur sa ligne", vu.erreur === "verrous : la 0143 manque", vu);
  await p.close();
}

{
  const { p } = await monter(nav);
  const mot = await p.evaluate(() => document.querySelector(".wm-staff__releve .wm-staff__mot")?.textContent);
  ok("sans passage depuis deux jours, la relève le dit", mot === "Aucun passage depuis deux jours.", mot);
  await p.close();
}

{
  const { p } = await monter(nav, { reponses: { releve_etat: { refus: "PAS_STAFF" } } });
  const vu = await p.evaluate(() => ({
    mot: document.querySelector(".wm-staff__releve .wm-staff__mot--refus")?.textContent ?? "",
    clos: document.querySelectorAll(".wm-staff__clos").length,
  }));
  ok("un refus de la base se dit dans la section de la relève", vu.mot.includes("pas reconnu comme staff"), vu);
  ok("sans emporter le reste du panneau", vu.clos === 1, vu);
  await p.close();
}

await nav.close();

console.log(
  "\n" +
    (fautes === 0 ? "panneau-staff : tout va bien." : `panneau-staff : ${fautes} faute(s).`),
);
if (fautes > 0) Deno.exit(1);
