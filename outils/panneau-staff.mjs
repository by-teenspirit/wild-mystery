// ════════════════════════════════════════════════════════════════════
//  outils/panneau-staff.mjs — le panneau du staff, monté pour de vrai
//
//  Il couvre `src/adaptateurs/navigateur/module-panneau-staff.ts`, qui
//  n'a pas de test unitaire parce qu'il ne fait que du DOM : les
//  décisions sont dans `src/navigateur/panneau-staff.ts` et
//  `src/navigateur/panneau-staff-onglets.ts`, testés à part. Ce qui
//  reste à garder ici, c'est ce que le module FAIT.
//
//  ── POURQUOI UN HARNAIS, ET PAS UN TEST DE PLUS ────────────────────
//
//  Parce que ce panneau VERSE DE L'ARGENT. Ce qui ne se mesure que dans
//  un navigateur, avec le paquet livré :
//
//    · ce qui PART sur le réseau quand on clique — le numéro, le slug,
//      la date, le montant, l'objet et le motif, au mot près ;
//    · ce qui NE PART PAS : une date dans l'avenir, un cadeau sans
//      motif, un nom que personne ne porte ;
//    · qu'un refus de la base arrive en français sous les yeux ;
//    · qu'après un décernement, le panneau RELIT au lieu de masquer ;
//    · que les quatre onglets s'ouvrent, se comptent et se souviennent.
//
//  LA BASE EST SIMULÉE, pas contournée : les réponses sont celles que
//  les migrations 0077, 0143, 0157 et 0164 construisent, et les refus
//  portent les codes qu'elles lèvent.
//
//  Lancé par `deno task panneau-staff`.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";
import { Buffer } from "node:buffer";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");

const BASE = "https://base-d-essai.test";

//  LA RÉPONSE DE `medailles_a_decerner` (0077). Les médailles sont de
//  VRAIES médailles à la main de data/medailles.json : un exemple
//  inventé finit par passer pour une donnée.
const vuDeBase = () => ({
  forumUserId: 7,
  pseudo: "Winifred Sainclair",
  obtenues: 2,
  total: 64,
  aDecerner: [
    {
      slug: "ascension-fulgurante",
      nom: "Ascension fulgurante",
      categorie: "progression",
      exigence: "Avoir fait gagner plus de 10 niveaux à un seul et même Pokémon",
      recompense: "500 Pokédollars + 1 Super Bonbon",
    },
    {
      slug: "plus-rapide-que-l-eclair",
      nom: "Plus rapide que l'éclair",
      categorie: "rp",
      exigence: "Répondre à un RP en moins de 30 minutes",
      recompense: "200 Pokédollars + 1 Poké Ball",
    },
    {
      slug: "la-legende-de-rhode",
      nom: "La Légende de Rhode",
      categorie: "speciale",
      exigence: "Avoir vu un Pokémon légendaire au cours d'un événement",
      recompense: "300 Pokédollars",
    },
  ],
  obtenuesListe: [
    {
      slug: "petit-collectionneur",
      nom: "Petit collectionneur",
      obtenueLe: "2026-11-02T00:00:00+00:00",
      par: "releve",
    },
    {
      slug: "engage-dans-la-vie-active",
      nom: "Engagé dans la vie active",
      obtenueLe: "2026-12-24T00:00:00+00:00",
      par: "staff:teenspirit",
    },
  ],
});

//  LA RÉPONSE DE `membres_pour_le_staff` (0164).
const MEMBRES = {
  membres: [
    { forumUserId: 4, pseudo: "Jake Dalziel" },
    { forumUserId: 5, pseudo: "Erin Kavanagh" },
    { forumUserId: 7, pseudo: "Winifred Sainclair" },
    { forumUserId: 12, pseudo: "Maître du Jeu" },
  ],
  staff: [4, 5, 12],
};

//  LA RÉPONSE DE `carnet_usage_lire` (0166).
const compte = (onglet, quoi, cle, n, somme = 0, appareil = "telephone") => ({
  onglet,
  quoi,
  cle,
  appareil,
  n,
  somme,
});
const USAGE = {
  jours: 30,
  premier: "2026-12-26",
  parJour: [{ jour: "2026-12-26", visites: 72 }],
  lignes: [
    compte("porte", "visite", "ouvert", 40, 72_000),
    compte("porte", "visite", "ouvert", 28, 50_400, "ordinateur"),
    compte("porte", "visite", "connexion", 4),
    compte("mon-jeu", "ouvert", "onglet", 64),
    compte("mes-rp", "ouvert", "onglet", 51),
    compte("ecrire", "ouvert", "onglet", 38),
    compte("mes-boites", "ouvert", "onglet", 33),
    compte("mon-pokedex", "ouvert", "onglet", 19),
    compte("mon-pokedex", "bref", "onglet", 12),
    compte("mes-boites", "geste", "wm-boites__plan-apprendre", 14),
    compte("mes-boites", "sans-effet", "wm-boites__plan-apprendre", 11),
    compte("mon-sac", "grise", "wm-carnet__case-objet", 9),
    compte("mes-boites", "refus", "ranger:EN_PENSION", 7, 0, "ordinateur"),
    compte("mes-liens", "lent", "fiche_apercu", 6, 25_200),
    compte("mon-sac", "erreur", "TypeError@carnet.js:1204", 1),
    compte("mes-rp", "lent", "rp.patch", 1, 3400, "ordinateur"),
  ],
};

//  LA RÉPONSE DE `fiche_du_membre` (0191).
const FICHE = {
  forumUserId: 7,
  groupe: "serieux",
  palier: 1,
  pokedollars: 1600,
  carte: null,
  joueuse: "Mina",
  autres: [{ forumUserId: 4, pseudo: "Jake Dalziel" }],
  badges: 2,
  medailles: 12,
  medaillesEnTout: 110,
  attrapes: 14,
  enBoite: 5,
  rpEnCours: 3,
  equipe: [
    { especeId: 25, nom: "Pikachu", surnom: "Étincelle", niveau: 12, chromatique: false },
    { especeId: 133, nom: "Évoli", surnom: null, niveau: 9, chromatique: true },
  ],
  sac: [
    { slug: "poke-ball", nom: "Poké Ball", quantite: 8 },
    { slug: "super-bonbon", nom: "Super Bonbon", quantite: 3 },
  ],
  historique: [
    {
      le: "2026-12-27T10:00:00+00:00",
      par: "staff:teenspirit",
      quoi: "retrait",
      motif: "versé deux fois",
      detail: { pokedollars: 200 },
    },
    {
      le: "2026-12-24T10:00:00+00:00",
      par: "staff:Ekko",
      quoi: "pokemon",
      motif: "son ancienne équipe",
      detail: { nom: "Évoli", niveau: 9, chromatique: true },
    },
  ],
};

const OBJETS = [
  { slug: "poke-ball", nom: "Poké Ball" },
  { slug: "super-bonbon", nom: "Super Bonbon" },
];

//  UN SUJET DU FORUM, DANS LA FORME QUE LE PANNEAU LIT VRAIMENT. Le
//  bloc de profil porte AUSSI `/u1rpgsheet`, et le corps cite
//  quelqu'un : les deux cas qui feraient attribuer le message à tort.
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
.essai{max-width:604px;margin:0 auto}</style>
</head><body id="modernbb"><div id="page-body"><div class="post post--9001"><div class="postbody">
<div class="content"><div class="essai">
${
    avecHote
      ? `<div class="wm-staff" data-wm-staff><p class="wm-staff__mot">Le panneau se charge…</p></div>`
      : `<p>Rien à voir ici.</p>`
  }
</div></div></div></div></div></body></html>`;

/** Les lectures que le panneau fait seul au montage. Leurs appels vont
 *  dans `lectures`, pas dans `envois` : les contrôles d'un geste
 *  comptent leurs appels, pas ceux d'un autre onglet. */
const LECTURES = new Set([
  "sujets_clos_a_ranger",
  "releve_etat",
  "membres_pour_le_staff",
  "carnet_usage_lire",
  "evenements_du_membre",
  "fiche_du_membre",
]);

/** Monte le panneau dans un navigateur, avec une base simulée.
 *
 *  `reponses` dit quoi répondre à chaque fonction SQL. Une entrée est
 *  un objet (200), `{ refus: "CODE" }` (400 dans la forme de
 *  PostgREST), ou une FONCTION qui reçoit le numéro d'appel. */
async function monter(
  nav,
  {
    forum = null,
    laissez = true,
    hote = true,
    reponses: donnees = {},
    sujets = {},
    onglet = null,
    largeur = 1000,
    html = null,
  } = {},
) {
  const reponses = {
    sujets_clos_a_ranger: [],
    releve_etat: { taches: [] },
    carnet_usage_lire: USAGE,
    evenements_du_membre: [],
    fiche_du_membre: FICHE,
    membres_pour_le_staff: MEMBRES,
    ...donnees,
  };
  const lectures = [];
  const envois = [];
  const objetsLus = [];
  const p = await nav.newPage({ viewport: { width: largeur, height: 1000 } });
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));

  await p.route("**/*", async (r) => {
    const u = new URL(r.request().url());

    if (u.href.startsWith(BASE + "/rest/v1/rpc/")) {
      const fonction = u.pathname.split("/").pop();
      const corps = JSON.parse(r.request().postData() ?? "{}");
      (LECTURES.has(fonction) ? lectures : envois).push({
        fonction,
        p: corps.p ?? null,
        auth: r.request().headers()["authorization"] ?? null,
      });
      const combien = [...envois, ...lectures].filter((e) => e.fonction === fonction).length;
      let quoi = reponses[fonction];
      if (typeof quoi === "function") quoi = quoi(combien);
      if (quoi === undefined) return r.fulfill({ status: 404, body: "{}" });
      if (quoi.refus !== undefined) {
        return r.fulfill({
          status: 400,
          contentType: "application/json",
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
    if (u.href.startsWith(BASE + "/rest/v1/objet")) {
      objetsLus.push(u.search);
      return r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(OBJETS),
      });
    }
    if (u.pathname === "/js/wild-mystery.js") {
      return r.fulfill({ contentType: "text/javascript", body: lire("js/wild-mystery.js") });
    }
    //  LES TROIS SUJETS SUIVIS. Une entrée absente répond 404 : le
    //  panneau doit dire « lecture impossible », pas « rien à faire ».
    //  LA LISTE DES MEMBRES DU FORUM, dans le gabarit `wm-membres` du
    //  dépôt. Absente : 404, et la recherche se contente de la base.
    if (u.pathname === "/memberlist") {
      if (forum === null) return r.fulfill({ status: 404, body: "" });
      return r.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<!doctype html><html><body id="modernbb"><ul>${
          forum.map((m) =>
            `<li class="wm-membres__ligne row1"><span class="wm-membres__col wm-membres__col--qui">` +
            `<span class="wm-membres__avatar">${
              m.avatar ? `<img src="${m.avatar}" alt="${m.pseudo}">` : ""
            }</span>` +
            `<span class="wm-membres__qui"><a class="wm-membres__nom" href="/u${m.forumUserId}"><span><strong>${m.pseudo}</strong></span></a></span></span></li>`
          ).join("")
        }</ul></body></html>`,
      });
    }
    if (u.pathname.startsWith("/avatars/")) {
      //  Un carré de 8 × 8 : assez pour que l'image charge pour de vrai.
      return r.fulfill({
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC",
          "base64",
        ),
      });
    }
    if (u.pathname.startsWith("/t")) {
      const sujet = sujets[u.pathname];
      if (sujet === undefined) return r.fulfill({ status: 404, body: "" });
      //  UNE PAGE ÉCRITE À LA MAIN, dans la forme que `lecture.ts` lit
      //  (le coin du staff : t50 et les présentations).
      if (typeof sujet.html === "string") {
        return r.fulfill({ contentType: "text/html; charset=utf-8", body: sujet.html });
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
    //  TOUT AUTRE SCRIPT EST SERVI VIDE : sans ça, la route de repli
    //  rend du HTML et lève « Unexpected token '<' ».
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
        return r.fulfill({ contentType: "application/json", body: lire(u.pathname.slice(1)) });
      } catch {
        return r.fulfill({ status: 404, body: "{}" });
      }
    }
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: html ?? page(hote) });
  });

  await p.goto("http://wild-mystery.test/f106-gestion");
  await p.evaluate(({ laissez, onglet }) => {
    if (laissez) {
      localStorage.setItem(
        "wm.carnet.laissez",
        JSON.stringify({
          jeton: "jeton-du-staff",
          rafraichir: "rafraichir-d-essai",
          expireLe: Date.now() + 3600_000,
        }),
      );
    }
    if (onglet !== null) localStorage.setItem("wm.staff.onglet", onglet);
  }, { laissez, onglet });
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(300);
  return { p, erreurs, envois, lectures, objetsLus };
}

const onglet = async (p, cle) => {
  await p.click(`[data-wm-onglet="${cle}"]`);
  await p.waitForTimeout(80);
};

/** Ouvre l'onglet Membres, tape, et choisit le premier proposé. */
const chercher = async (p, saisi, { entree = false } = {}) => {
  await onglet(p, "membres");
  await p.focus(".wm-staff__champ");
  await p.waitForTimeout(120);
  await p.fill(".wm-staff__champ", saisi);
  await p.waitForTimeout(80);
  if (entree) await p.press(".wm-staff__champ", "Enter");
  else await p.click(".wm-staff__suggestion");
  await p.waitForTimeout(220);
};

/** Ouvre un volet de la fiche du membre. */
const volet = async (p, cle) => {
  await p.click(`[data-wm-volet="${cle}"]`);
  await p.waitForTimeout(60);
};

const refusVisible = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__mot--refus")]
      .filter((e) => !e.hidden && e.offsetParent !== null)
      .map((e) => e.textContent)
      .join(" | ")
  );

let fautes = 0;
const ok = (quoi, vrai, detail = "") => {
  if (vrai) console.log("  ok   " + quoi);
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
  const combien = await p.evaluate(() =>
    document.querySelectorAll(".wm-staff__onglets").length
  );
  ok("sans [data-wm-staff], rien n'est posé", combien === 0, combien);
  ok("et aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p, erreurs } = await monter(nav);
  const vu = await p.evaluate(() => ({
    onglets: [...document.querySelectorAll('[role="tab"]')].map((b) => b.textContent.trim()),
    choisi: document.querySelector('[role="tab"][aria-selected="true"]')?.dataset.wmOnglet,
    visibles:
      [...document.querySelectorAll('[role="tabpanel"]')].filter((e) => !e.hidden).length,
    attente: document.body.textContent.includes("Le panneau se charge"),
    relie: [...document.querySelectorAll('[role="tabpanel"]')].every((pn) =>
      document.getElementById(pn.getAttribute("aria-labelledby"))?.getAttribute(
        "aria-controls",
      ) === pn.id
    ),
  }));
  ok(
    "DIX ONGLETS, dans l'ordre de la maquette du coin (28 décembre), et les rôles (29)",
    JSON.stringify(vu.onglets) ===
      '["La relève","À ranger","À répondre","Valider et lier","Membres","Missions",' +
        '"Le calendrier","Le salon","Les rôles","Le carnet"]',
    vu.onglets,
  );
  ok("la relève est ouverte d'abord", vu.choisi === "releve", vu);
  ok("un seul panneau est visible", vu.visibles === 1, vu);
  ok("le mot d'attente est remplacé", !vu.attente, vu);
  ok("chaque panneau est relié à son onglet pour le lecteur d'écran", vu.relie, vu);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);

  await onglet(p, "ranger");
  const apres = await p.evaluate(() => ({
    choisi: document.querySelector('[role="tab"][aria-selected="true"]')?.dataset.wmOnglet,
    visible: [...document.querySelectorAll('[role="tabpanel"]')].find((e) => !e.hidden)?.id,
    garde: localStorage.getItem("wm.staff.onglet"),
  }));
  ok(
    "un clic ouvre l'onglet et son panneau",
    apres.choisi === "ranger" && apres.visible === "wm-staff-panneau-ranger",
    apres,
  );
  ok("et s'en souvient", apres.garde === "ranger", apres);

  await p.focus('[data-wm-onglet="ranger"]');
  await p.keyboard.press("ArrowRight");
  await p.waitForTimeout(60);
  const fleche = await p.evaluate(() => ({
    choisi: document.querySelector('[role="tab"][aria-selected="true"]')?.dataset.wmOnglet,
    focus: document.activeElement?.dataset.wmOnglet,
  }));
  ok(
    "LA FLÈCHE passe à l'onglet suivant",
    fleche.choisi === "repondre" && fleche.focus === "repondre",
    fleche,
  );
  await p.keyboard.press("End");
  await p.keyboard.press("ArrowRight");
  await p.waitForTimeout(60);
  const tour = await p.evaluate(() =>
    document.querySelector('[role="tab"][aria-selected="true"]')?.dataset.wmOnglet
  );
  ok("et fait le tour au bout", tour === "releve", tour);
  await p.close();
}

{
  const { p } = await monter(nav, { onglet: "membres" });
  const choisi = await p.evaluate(() =>
    document.querySelector('[role="tab"][aria-selected="true"]')?.dataset.wmOnglet
  );
  ok("le panneau rouvre sur le dernier onglet choisi", choisi === "membres", choisi);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── sans laissez-passer, il le dit ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, envois, lectures, erreurs } = await monter(nav, { laissez: false });
  const mots = await p.evaluate(() =>
    [...document.querySelectorAll('[role="tabpanel"] .wm-staff__mot')].map((e) => e.textContent)
  );
  ok(
    "la relève, les sujets clos et À répondre demandent d'ouvrir le carnet",
    mots.filter((m) => /carnet/.test(m)).length === 3,
    mots,
  );
  await chercher(p, "7", { entree: true });
  ok("une recherche aussi", /carnet/i.test(await refusVisible(p)));
  ok("et rien n'est parti sur le réseau", envois.length + lectures.length === 0, {
    envois,
    lectures,
  });
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── le carnet (0166) : ce qui coince d'abord ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, lectures, erreurs } = await monter(nav);
  const demandes = () => lectures.filter((l) => l.fonction === "carnet_usage_lire");
  ok("RIEN NE PART tant que l'onglet est fermé", demandes().length === 0, demandes());
  await onglet(p, "carnet");
  await p.waitForSelector(".wm-staff__souci");
  ok(
    "à l'ouverture : trente jours, les joueurs, la session du staff",
    demandes().length === 1 &&
      JSON.stringify(demandes()[0].p) === '{"jours":30,"equipe":false}' &&
      demandes()[0].auth === "Bearer jeton-du-staff",
    demandes(),
  );
  const soucis = () =>
    p.evaluate(() =>
      [...document.querySelectorAll(".wm-staff__souci")].map((e) =>
        [...e.querySelectorAll(".wm-staff__genre, strong, .wm-staff__souci-detail")]
          .map((x) => x.textContent).join(" | ")
      )
    );
  const vus = await soucis();
  ok(
    "CE QUI BLOQUE EN TÊTE, en phrases",
    vus[0] === "Sans effet | Cliquer sur « Apprendre » (une attaque) ne fait rien | " +
          "11 fois sur 14 clics, toujours sur téléphone" &&
      vus[1] === "Refusé | La base refuse de ranger un Pokémon | " +
          "7 fois, le Pokémon est en pension, toujours sur ordinateur",
    vus,
  );
  ok("six lignes, le reste replié", vus.length === 6, vus.length);
  if (Deno.args.includes("--photo")) {
    await p.locator(".wm-staff").screenshot({ path: "/tmp/usage-1000.png" });
    await p.setViewportSize({ width: 390, height: 1000 });
    await p.locator(".wm-staff").screenshot({ path: "/tmp/usage-390.png" });
    await p.setViewportSize({ width: 1000, height: 1000 });
  }
  await p.click(".wm-staff__plus");
  ok("et déplié d'un clic", (await soucis()).length === 7, await soucis());
  const bas = await p.evaluate(() => ({
    resume: document.querySelector(".wm-staff__barres").previousElementSibling.textContent,
    noms: [...document.querySelectorAll(".wm-staff__barre-nom")].map((e) => e.textContent),
    premiere: document.querySelector(".wm-staff__trait").getBoundingClientRect().width,
    seconde: document.querySelectorAll(".wm-staff__trait")[1].getBoundingClientRect().width,
  }));
  ok(
    "le résumé en phrases",
    /^72 visites, dont 44 sur téléphone\. .*4 visites se sont arrêtées à la connexion/
      .test(bas.resume),
    bas.resume,
  );
  ok(
    "LES HUIT ONGLETS, du plus ouvert au moins ouvert, à l'échelle",
    bas.noms.length === 8 && bas.noms[0] === "Dashboard" &&
      Math.abs(bas.seconde / bas.premiere - 51 / 64) < 0.02,
    bas,
  );

  const choisir = (i, v) => p.locator(".wm-staff__filtre select").nth(i).selectOption(v);
  await choisir(1, "ordinateur");
  ok(
    "L'APPAREIL FILTRE SUR PLACE, sans redemander",
    (await soucis()).length === 2 && demandes().length === 1,
    await soucis(),
  );
  await choisir(0, "7");
  await choisir(2, "staff");
  await p.waitForTimeout(150);
  ok(
    "la période et le staff redemandent à la base",
    JSON.stringify(demandes().at(-1).p) === '{"jours":7,"equipe":true}',
    demandes().map((d) => d.p),
  );
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p } = await monter(nav, {
    onglet: "carnet",
    reponses: { carnet_usage_lire: { jours: 30, premier: null, parJour: [], lignes: [] } },
  });
  await p.waitForTimeout(150);
  const dit = await p.textContent(".wm-staff__usage");
  ok("SANS VISITE, il le dit", dit === "Aucune visite comptée ici pour l'instant.", dit);
  await p.close();
}

{
  const { p } = await monter(nav, {
    onglet: "carnet",
    reponses: { carnet_usage_lire: { refus: "PAS_STAFF" } },
  });
  await p.waitForTimeout(150);
  const dit = await p.textContent(".wm-staff__usage .wm-staff__mot--refus");
  ok("un refus de la base se lit", /pas reconnu comme staff/.test(dit), dit);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── la relève (0157) : le verdict d'abord ──");
// ════════════════════════════════════════════════════════════════════
const ilYA = (secondes) => new Date(Date.now() - secondes * 1000).toISOString();
const verdict = (p) =>
  p.evaluate(() => ({
    point: document.querySelector(".wm-staff__point")?.className ?? "",
    boite: document.querySelector(".wm-staff__verdict")?.className ?? "",
    titre: document.querySelector(".wm-staff__verdict-titre")?.textContent ?? "",
    sous: document.querySelector(".wm-staff__verdict-sous")?.textContent ?? "",
    taches: document.querySelectorAll(".wm-staff__tache").length,
    erreur: document.querySelector(".wm-staff__tache-erreur")?.textContent ?? "",
    compte: document.querySelector(".wm-staff__tache-compte")?.textContent ?? "",
    mot: document.querySelector(".wm-staff__releve .wm-staff__mot--refus")?.textContent ?? "",
  }));

{
  const taches = ["refus", "pensions", "marche"].map((tache, i) => ({
    tache,
    passeLe: ilYA(100 + i),
    traites: i === 1 ? 2 : 0,
    erreurs: [],
  }));
  const { p, lectures, erreurs } = await monter(nav, { reponses: { releve_etat: { taches } } });
  const vu = await verdict(p);
  ok("TOUT VA BIEN : le point est vert", vu.point.includes("--bon"), vu);
  ok(
    "le verdict dit quand il est passé",
    /^Le Maître du Jeu est passé il y a 2 min$/.test(vu.titre),
    vu,
  );
  ok(
    "et combien de tâches ont tourné",
    vu.sous === "Les 3 tâches ont tourné, aucune erreur.",
    vu,
  );
  ok("le détail des tâches suit", vu.taches === 3, vu);
  ok("le nombre traité se dit en clair", vu.compte === "2 traités", vu);
  const appel = lectures.find((l) => l.fonction === "releve_etat");
  ok(
    "elle part une fois, avec la session du staff",
    appel?.auth === "Bearer jeton-du-staff",
    appel,
  );
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  Les vraies lignes du 23 décembre à 18 h 50 : le cycle s'arrête
  //  devant `marche`.
  const { p } = await monter(nav, {
    reponses: {
      releve_etat: {
        taches: [
          { tache: "refus", passeLe: ilYA(120), traites: 0, erreurs: [] },
          { tache: "pensions", passeLe: ilYA(121), traites: 2, erreurs: [] },
          { tache: "visages", passeLe: ilYA(415), traites: 0, erreurs: [] },
          { tache: "marche", passeLe: ilYA(418), traites: 0, erreurs: [] },
        ],
      },
    },
  });
  const vu = await verdict(p);
  ok(
    "UN ARRÊT rougit le point",
    vu.point.includes("--souci") && vu.boite.includes("--souci"),
    vu,
  );
  ok(
    "ET NOMME LA TÂCHE devant laquelle le passage s'arrête",
    vu.titre.includes("« marche »"),
    vu.titre,
  );
  await p.close();
}

{
  const { p } = await monter(nav, {
    reponses: {
      releve_etat: {
        taches: [
          {
            tache: "pensions",
            passeLe: ilYA(60),
            traites: 0,
            erreurs: ["verrous : la 0143 manque"],
          },
          { tache: "refus", passeLe: ilYA(61), traites: 0, erreurs: [] },
        ],
      },
    },
  });
  const vu = await verdict(p);
  ok("UNE ERREUR SE NOMME dans le verdict", vu.titre === "Un souci : pensions en erreur", vu);
  ok("et se lit en entier sur sa tâche", vu.erreur === "verrous : la 0143 manque", vu);
  await p.close();
}

{
  //  Les vraies lignes du 26 décembre : « le passage s'arrête devant
  //  menage », alors que le ménage ne tourne qu'une fois par semaine.
  const { p } = await monter(nav, {
    reponses: {
      releve_etat: {
        taches: [
          { tache: "refus", passeLe: ilYA(10), traites: 0, erreurs: [] },
          { tache: "rp", passeLe: ilYA(55 * 60 + 10), traites: 7, erreurs: [] },
          { tache: "menage", passeLe: ilYA(2 * 86400), traites: 0, erreurs: [] },
        ],
      },
    },
  });
  const vu = await verdict(p);
  const quand = await p.evaluate(() =>
    Object.fromEntries([...document.querySelectorAll(".wm-staff__tache")].map((l) => [
      l.querySelector(".wm-staff__tache-nom")?.textContent,
      l.querySelector(".wm-staff__tache-quand")?.textContent,
    ]))
  );
  ok(
    "LE MÉNAGE HEBDOMADAIRE NE ROUGIT PLUS LA RELÈVE",
    vu.point.includes("--bon") && vu.titre.startsWith("Le Maître du Jeu est passé"),
    vu,
  );
  ok(
    "chaque tâche dit son rythme, pas « il y a … que les autres »",
    quand.rp === "toutes les heures · il y a 55 min" &&
      quand.menage === "une fois par semaine · il y a 2 j" && quand.refus === "à jour",
    quand,
  );
  await p.close();
}

{
  const { p } = await monter(nav, {
    reponses: {
      releve_etat: {
        taches: [{ tache: "refus", passeLe: ilYA(3600), traites: 0, erreurs: [] }],
      },
    },
  });
  const vu = await verdict(p);
  ok(
    "PLUS DE 15 MINUTES sans passage se voit",
    vu.point.includes("--souci") && /pas passé depuis 1 h/.test(vu.titre),
    vu,
  );
  await p.close();
}

{
  const { p } = await monter(nav);
  const vu = await verdict(p);
  ok(
    "sans passage depuis deux jours, la relève le dit",
    vu.mot === "Aucun passage depuis deux jours.",
    vu,
  );
  await p.close();
}

{
  const { p } = await monter(nav, {
    reponses: { releve_etat: { refus: "PAS_STAFF" }, sujets_clos_a_ranger: [] },
  });
  const vu = await p.evaluate(() => ({
    mot: document.querySelector(".wm-staff__releve .wm-staff__mot--refus")?.textContent ?? "",
    clos: document.querySelector(".wm-staff__clos .wm-staff__mot")?.textContent ?? "",
  }));
  ok(
    "un refus de la base se dit dans l'onglet de la relève",
    vu.mot.includes("pas reconnu comme staff"),
    vu,
  );
  ok("sans emporter les autres onglets", vu.clos === "Rien à ranger.", vu);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── à ranger (0143) ──");
// ════════════════════════════════════════════════════════════════════
{
  const clos = (n) =>
    [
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
  const { p, envois, lectures, erreurs } = await monter(nav, {
    reponses: { sujets_clos_a_ranger: clos, ranger_un_sujet: true },
  });
  const compte = await p.evaluate(() => {
    const b = document.querySelector('[data-wm-onglet="ranger"]');
    return {
      n: b.querySelector(".wm-staff__nombre")?.textContent,
      label: b.getAttribute("aria-label"),
    };
  });
  ok("L'ONGLET SE COMPTE avant d'être ouvert", compte.n === "2", compte);
  ok("et le dit au lecteur d'écran", compte.label === "À ranger, 2 en attente", compte);
  await onglet(p, "ranger");
  const vu = await p.evaluate(() => {
    const lignes = [...document.querySelectorAll(".wm-staff__clos-ligne")];
    return {
      lignes: lignes.map((l) => [l.dataset.wmEtat, l.querySelector("a")?.getAttribute("href")]),
      date: lignes[0]?.querySelector(".wm-staff__date")?.textContent,
      bouton: lignes[0]?.querySelector(".wm-staff__ranger")?.textContent,
    };
  });
  ok(
    "les deux sujets sont là, avec leur état",
    vu.lignes.length === 2 && vu.lignes[0][1] === "/t1033-",
    vu,
  );
  ok("la date est lisible", vu.date === "Clôturé le 23/12/2026", vu.date);
  ok("le bouton dit ce qu'on a fait", vu.bouton === "Je l'ai déplacé", vu);
  const appel = lectures.find((l) => l.fonction === "sujets_clos_a_ranger");
  ok(
    "la liste part avec le jeton de la session",
    appel?.auth === "Bearer jeton-du-staff",
    appel,
  );

  await p.click('.wm-staff__clos-ligne[data-wm-sujet="1033"] .wm-staff__ranger');
  await p.waitForTimeout(250);
  const parti = envois.find((e) => e.fonction === "ranger_un_sujet");
  ok("« Je l'ai déplacé » envoie le bon sujet", parti?.p?.sujetId === 1033, parti);
  const restent = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__clos-ligne")].map((l) => l.dataset.wmSujet)
  );
  ok(
    "et la liste se relit : le sujet rangé s'en va",
    JSON.stringify(restent) === '["1034"]',
    restent,
  );
  const n = await p.evaluate(() =>
    document.querySelector('[data-wm-onglet="ranger"] .wm-staff__nombre')?.textContent
  );
  ok("le nombre de l'onglet suit", n === "1", n);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p } = await monter(nav, { onglet: "ranger" });
  const vu = await p.evaluate(() => ({
    mot: document.querySelector(".wm-staff__clos .wm-staff__mot")?.textContent,
    bulle: document.querySelector('[data-wm-onglet="ranger"] .wm-staff__nombre')?.hidden,
  }));
  ok(
    "rien à ranger le dit, et l'onglet n'a pas de nombre",
    vu.mot === "Rien à ranger." && vu.bulle === true,
    vu,
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── à répondre (0164) ──");
// ════════════════════════════════════════════════════════════════════
const DEMANDES = "/t995-demandes";
const FAQ = "/t997-faq-suggestions";
const PRESENTATION = "/t50-informations-sur-les-presentations";
{
  //  Demandes : 17 messages, le dernier (page 2) est de Winifred, une
  //  membre. FAQ : le dernier est du Maître du Jeu, un compte de
  //  service. Présentations : le forum ne répond pas.
  const auteurs = Array.from({ length: 16 }, (_, i) => (i % 2 === 0 ? 4 : 5)).concat([7]);
  const { p, erreurs } = await monter(nav, {
    onglet: "repondre",
    sujets: { [DEMANDES]: { auteurs }, [FAQ]: { auteurs: [7, 12] } },
  });
  const vu = await p.evaluate(() => ({
    nombre: document.querySelector('[data-wm-onglet="repondre"] .wm-staff__nombre')
      ?.textContent,
    attentes: [...document.querySelectorAll(".wm-staff__attente")].map((l) => ({
      sujet: l.dataset.wmSujet,
      qui: l.querySelector(".wm-staff__qui")?.textContent,
      lien: l.querySelector(".wm-staff__repondre")?.getAttribute("href"),
    })),
    calmes: [...document.querySelectorAll(".wm-staff__calme")].map((
      l,
    ) => [l.dataset.wmVu, l.textContent]),
  }));
  ok(
    "UN SEUL SUJET ATTEND : celui où une membre a écrit en dernier",
    vu.attentes.length === 1 && vu.attentes[0].sujet === "demandes",
    vu,
  );
  ok(
    "LA DERNIÈRE PAGE est lue, pas seulement la première",
    vu.attentes[0]?.qui === "Membre 7",
    vu.attentes,
  );
  ok(
    "le lien mène au dernier message",
    vu.attentes[0]?.lien === DEMANDES + "?start=15#15516",
    vu.attentes,
  );
  ok(
    "UN COMPTE DE SERVICE COMPTE COMME LE STAFF",
    vu.calmes.some(([v, t]) => v === "calme" && t.includes("FAQ")),
    vu.calmes,
  );
  ok(
    "un sujet illisible le dit, sans se confondre avec « rien à faire »",
    vu.calmes.some(([v, t]) => v === "inconnu" && t.includes("lecture impossible")),
    vu.calmes,
  );
  ok("l'onglet compte ce qui attend", vu.nombre === "1", vu);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p } = await monter(nav, {
    onglet: "repondre",
    sujets: {
      [DEMANDES]: { auteurs: [7, 4] },
      [FAQ]: { auteurs: [12] },
      [PRESENTATION]: { auteurs: [5] },
    },
  });
  const vu = await p.evaluate(() => ({
    mot: document.querySelector(".wm-staff__panneau--repondre .wm-staff__mot")?.textContent,
    bulle: document.querySelector('[data-wm-onglet="repondre"] .wm-staff__nombre')?.hidden,
  }));
  ok(
    "PERSONNE N'ATTEND se dit, et l'onglet n'a pas de nombre",
    vu.mot === "Personne n'attend de réponse." && vu.bulle,
    vu,
  );
  await p.close();
}

{
  //  La 0164 pas encore poussée : PostgREST répond 404.
  const { p, erreurs } = await monter(nav, {
    onglet: "repondre",
    reponses: { membres_pour_le_staff: undefined },
  });
  const mot = await p.evaluate(() =>
    document.querySelector(".wm-staff__panneau--repondre .wm-staff__mot--refus")?.textContent
  );
  ok(
    "sans la liste du staff, l'onglet le dit au lieu de deviner",
    (mot ?? "").includes("HTTP_404"),
    mot,
  );
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── membres : chercher par le début du nom ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, envois, lectures, erreurs } = await monter(nav, {
    reponses: { medailles_a_decerner: vuDeBase() },
  });
  await onglet(p, "membres");
  await p.focus(".wm-staff__champ");
  await p.waitForTimeout(120);
  await p.fill(".wm-staff__champ", "sain");
  await p.waitForTimeout(80);
  const vu = await p.evaluate(() => ({
    propositions: [...document.querySelectorAll(".wm-staff__suggestion")].map((b) =>
      b.textContent
    ),
    gras: document.querySelector(".wm-staff__suggestion strong")?.textContent,
    ouvert: document.querySelector(".wm-staff__champ")?.getAttribute("aria-expanded"),
    etiquette: document.querySelector('label[for="wm-staff-cherche"]')?.textContent,
  }));
  ok(
    "LE DÉBUT DU NOM DE FAMILLE trouve Winifred Sainclair",
    JSON.stringify(vu.propositions) === '["WWinifred Sainclairn° 7"]',
    vu,
  );
  ok("ce qui a été tapé est en gras", vu.gras === "Sain", vu);
  ok("le champ dit que la liste est ouverte", vu.ouvert === "true", vu);
  ok("le champ a une étiquette visible", vu.etiquette === "Chercher un membre", vu);
  const liste = lectures.filter((l) => l.fonction === "membres_pour_le_staff");
  ok("la liste des membres est lue une seule fois", liste.length === 1, liste.length);

  await p.click(".wm-staff__suggestion");
  await p.waitForTimeout(220);
  ok("choisir lance la recherche avec SON numéro", envois.at(-1)?.p?.forumUserId === 7, envois);
  const tete = await p.evaluate(() => ({
    pseudo: document.querySelector(".wm-staff__pseudo")?.textContent,
    compte: document.querySelector(".wm-staff__compte")?.textContent,
    profil: document.querySelector(".wm-staff__compte a")?.getAttribute("href"),
    ordre: [...document.querySelectorAll(".wm-staff__vue .wm-staff__surtitre")].map((h) =>
      h.textContent
    ),
    ecrit: document.body.textContent.includes("A-t-elle écrit"),
  }));
  ok(
    "le membre s'affiche",
    tete.pseudo === "Winifred Sainclair" && tete.compte === "membre n° 7 · voir le profil",
    tete,
  );
  ok("avec un lien vers son profil", tete.profil === "/u7", tete);
  ok(
    "OFFRIR VIENT EN PREMIER, puis le palier, le groupe, les badges, les médailles et les événements",
    JSON.stringify(tete.ordre) ===
      '["Offrir quelque chose","Son palier et ses missions","Changer de groupe","Ses badges et son palier","Médailles à décerner toi-même","Les événements du forum"]',
    tete.ordre,
  );
  ok("« A-t-elle écrit… » n'est plus là", !tete.ecrit, tete);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p, envois } = await monter(nav, { reponses: { medailles_a_decerner: vuDeBase() } });
  await chercher(p, "/u7", { entree: true });
  ok("UN NUMÉRO + ENTRÉE marche encore", envois.at(-1)?.p?.forumUserId === 7, envois);
  await p.close();
}

{
  //  Sans la liste (0164 pas encore poussée), le numéro marche quand même.
  const { p, envois } = await monter(nav, {
    reponses: {
      medailles_a_decerner: vuDeBase(),
      membres_pour_le_staff: { refus: "PAS_STAFF" },
    },
  });
  await chercher(p, "7", { entree: true });
  ok(
    "sans la liste des membres, un numéro trouve encore",
    envois.at(-1)?.p?.forumUserId === 7,
    envois,
  );
  await p.close();
}

{
  const { p, envois } = await monter(nav, { reponses: { medailles_a_decerner: vuDeBase() } });
  await chercher(p, "Zorglub", { entree: true });
  ok(
    "un nom que personne ne porte est refusé sur place",
    /Personne ne correspond/.test(await refusVisible(p)),
  );
  await chercher(p, "j", { entree: true });
  ok(
    "plusieurs résultats demandent de choisir",
    /choisis dans la liste/.test(await refusVisible(p)),
  );
  ok("et rien n'est parti", envois.length === 0, envois);
  await p.close();
}

{
  //  « quand je cherche Jake : la bulle doit afficher son avatar » et
  //  « tu dois aussi afficher les membres qui ne sont pas encore
  //  validés » — 26 décembre.
  const FORUM = [
    {
      forumUserId: 4,
      pseudo: "Jake Dalziel",
      avatar: "http://wild-mystery.test/avatars/jake.png",
    },
    {
      forumUserId: 7,
      pseudo: "Winifred Sainclair",
      avatar: "http://wild-mystery.test/avatars/w.png",
    },
    {
      forumUserId: 8,
      pseudo: "Ozias Abernathy",
      avatar: "http://wild-mystery.test/avatars/o.png",
    },
  ];
  const { p, envois, erreurs } = await monter(nav, {
    forum: FORUM,
    reponses: {
      medailles_a_decerner: { ...vuDeBase(), forumUserId: 4, pseudo: "Jake Dalziel" },
    },
  });
  await onglet(p, "membres");
  await p.focus(".wm-staff__champ");
  await p.waitForTimeout(200);
  await p.fill(".wm-staff__champ", "oz");
  await p.waitForTimeout(80);
  const ozias = await p.evaluate(() => ({
    nom: document.querySelector(".wm-staff__suggestion-nom")?.textContent,
    marque: document.querySelector(".wm-staff__suggestion .wm-staff__pas-valide")?.textContent,
    avatar: document.querySelector(".wm-staff__suggestion .wm-staff__avatar")?.getAttribute(
      "src",
    ),
  }));
  ok("UN MEMBRE PAS ENCORE VALIDÉ est proposé", ozias.nom === "Ozias Abernathy", ozias);
  ok("et marqué comme tel", ozias.marque === "pas encore validé", ozias);
  ok(
    "avec son avatar dans la liste",
    ozias.avatar === "http://wild-mystery.test/avatars/o.png",
    ozias,
  );
  await p.click(".wm-staff__suggestion");
  await p.waitForTimeout(200);
  const fiche = await p.evaluate(() => ({
    pseudo: document.querySelector(".wm-staff__pseudo")?.textContent,
    mot: document.querySelector(".wm-staff__pas-valide-mot")?.textContent ?? "",
    offrir: document.querySelector(".wm-staff__offrir") !== null,
  }));
  ok(
    "le choisir le montre, sans appel à la base",
    fiche.pseudo === "Ozias Abernathy" &&
      !envois.some((e) => e.fonction === "medailles_a_decerner"),
    { fiche, envois },
  );
  ok(
    "et dit pourquoi on ne peut rien lui offrir encore",
    /Pas encore validé/.test(fiche.mot) && !fiche.offrir,
    fiche,
  );

  await p.fill(".wm-staff__champ", "jake");
  await p.waitForTimeout(80);
  await p.click(".wm-staff__suggestion");
  await p.waitForTimeout(300);
  const jake = await p.evaluate(() => {
    const img = document.querySelector(".wm-staff__tete .wm-staff__avatar");
    return {
      src: img?.getAttribute("src"),
      charge: img?.complete && img.naturalWidth > 0,
      largeur: img?.getBoundingClientRect().width,
    };
  });
  ok(
    "QUAND ON CHERCHE JAKE, SA BULLE MONTRE SON AVATAR",
    jake.src === "http://wild-mystery.test/avatars/jake.png" && jake.charge,
    jake,
  );
  ok("et l'avatar remplit la bulle", Math.round(jake.largeur) === 72, jake);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  //  La base connaît le compte mais répond « aucun personnage validé ».
  const { p } = await monter(nav, {
    forum: [{ forumUserId: 9, pseudo: "Nouvelle Venue", avatar: null }],
    reponses: {
      membres_pour_le_staff: {
        membres: [{ forumUserId: 9, pseudo: "Nouvelle Venue" }],
        staff: [],
      },
      medailles_a_decerner: { refus: "JOUEUR_INCONNU" },
    },
  });
  await chercher(p, "nouv");
  const mot = await p.evaluate(() =>
    document.querySelector(".wm-staff__pas-valide-mot")?.textContent ?? ""
  );
  ok(
    "« JOUEUR_INCONNU » pour un compte connu se lit « pas encore validé »",
    /Pas encore validé/.test(mot),
    mot,
  );
  const initiale = await p.evaluate(() =>
    document.querySelector(".wm-staff__tete .wm-staff__initiale")?.textContent
  );
  ok("sans avatar, la bulle garde l'initiale", initiale === "N", initiale);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── offrir (0164) ──");
// ════════════════════════════════════════════════════════════════════
{
  const { p, envois, erreurs } = await monter(nav, {
    reponses: {
      medailles_a_decerner: vuDeBase(),
      offrir: { offert: true, pseudo: "Winifred Sainclair", pokedollars: 500, solde: 1600 },
    },
  });
  await chercher(p, "win");
  const avant = await p.textContent(".wm-staff__offrir-bouton");
  ok("le bouton dit « Offrir » tant que rien n'est choisi", avant === "Offrir", avant);
  await p.fill(".wm-staff__montant", "500");
  const bouton = await p.textContent(".wm-staff__offrir-bouton");
  ok(
    "LE BOUTON DIT EXACTEMENT CE QUI PART",
    bouton === "Offrir 500 Pokédollars à Winifred",
    bouton,
  );
  await p.click(".wm-staff__offrir-bouton");
  await p.waitForTimeout(150);
  ok(
    "SANS MOTIF, rien ne part",
    envois.filter((e) => e.fonction === "offrir").length === 0,
    envois,
  );
  ok("et le panneau dit pourquoi", /motif est obligatoire/.test(await refusVisible(p)));

  await p.fill(".wm-staff__motif", "  Gagnante de Noël ");
  await p.click(".wm-staff__offrir-bouton");
  await p.waitForTimeout(250);
  const parti = envois.find((e) => e.fonction === "offrir");
  ok(
    "le cadeau part avec le numéro, le montant et le motif",
    JSON.stringify(parti?.p) ===
      JSON.stringify({ forumUserId: 7, pokedollars: 500, motif: "Gagnante de Noël" }),
    parti,
  );
  ok("avec la session du staff", parti?.auth === "Bearer jeton-du-staff", parti);
  const apres = await p.evaluate(() => ({
    dit: document.querySelector(".wm-staff__offrir-mot")?.textContent,
    reussi: document.querySelector(".wm-staff__offrir-mot")?.classList.contains(
      "wm-staff__reussi",
    ),
    motif: document.querySelector(".wm-staff__motif")?.value,
  }));
  ok(
    "l'arrivée se dit, avec le solde",
    apres.dit === "C'est dans son porte-monnaie : 500 Pokédollars (solde : 1\u202f600)." &&
      apres.reussi,
    apres,
  );
  ok(
    "LE MOTIF SE VIDE : un second clic ne renvoie pas le même cadeau",
    apres.motif === "",
    apres,
  );
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p, envois, objetsLus } = await monter(nav, {
    reponses: {
      medailles_a_decerner: vuDeBase(),
      offrir: {
        offert: true,
        pseudo: "Winifred Sainclair",
        objet: "super-bonbon",
        nom: "Super Bonbon",
        quantite: 2,
        dansLeSac: 3,
      },
    },
  });
  await chercher(p, "win");
  await p.click(".wm-staff__puce:has-text('Un objet')");
  await p.waitForTimeout(150);
  ok("le catalogue des objets est lu à la demande", objetsLus.length === 1, objetsLus);
  const options = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__offrir datalist option")].map((o) => o.value)
  );
  ok(
    "et proposé dans le champ",
    JSON.stringify(options) === '["Poké Ball","Super Bonbon"]',
    options,
  );
  await p.fill(".wm-staff__objet", "super bonbon");
  await p.fill(".wm-staff__quantite", "2");
  await p.fill(".wm-staff__motif", "Lot de l'événement");
  const bouton = await p.textContent(".wm-staff__offrir-bouton");
  ok(
    "le bouton nomme l'objet et la quantité",
    bouton === "Offrir 2 × Super Bonbon à Winifred",
    bouton,
  );
  await p.click(".wm-staff__offrir-bouton");
  await p.waitForTimeout(250);
  const parti = envois.find((e) => e.fonction === "offrir");
  ok(
    "l'objet part par son slug, avec la quantité",
    JSON.stringify(parti?.p) ===
      JSON.stringify({
        forumUserId: 7,
        objet: "super-bonbon",
        quantite: 2,
        motif: "Lot de l'événement",
      }),
    parti,
  );
  ok(
    "l'arrivée se dit",
    (await p.textContent(".wm-staff__offrir-mot")) ===
      "C'est dans son sac : 2 × Super Bonbon (3 en tout).",
  );
  await p.close();
}

{
  const { p } = await monter(nav, {
    reponses: {
      medailles_a_decerner: vuDeBase(),
      offrir: { refus: "MONTANT_HORS_BORNES: -5" },
    },
  });
  await chercher(p, "win");
  await p.fill(".wm-staff__montant", "5");
  await p.fill(".wm-staff__motif", "essai");
  await p.click(".wm-staff__offrir-bouton");
  await p.waitForTimeout(250);
  const dit = await refusVisible(p);
  ok(
    "UN REFUS DE LA BASE se dit en français",
    /Rien n'a été versé/.test(dit) && !dit.includes("MONTANT_HORS_BORNES"),
    dit,
  );
  const actif = await p.evaluate(() =>
    !document.querySelector(".wm-staff__offrir-bouton").disabled
  );
  ok("et le bouton redevient cliquable", actif);
  await p.close();
}

{
  const { p, envois } = await monter(nav, {
    reponses: {
      medailles_a_decerner: vuDeBase(),
      retirer_des_pokedollars: {
        retire: true,
        pseudo: "Winifred Sainclair",
        pokedollars: 200,
        solde: 800,
      },
    },
  });
  await chercher(p, "win");
  await p.click(".wm-staff__puce--retrait");
  await p.fill(".wm-staff__montant", "200");
  await p.fill(".wm-staff__motif", "erreur de frappe");
  const vu = await p.evaluate(() => ({
    bouton: document.querySelector(".wm-staff__offrir-bouton")?.textContent,
    etiquette: document.querySelector(`label[for^="wm-staff-montant"]`)?.textContent,
  }));
  ok("RETIRER : le bouton le dit", vu.bouton === "Retirer 200 Pokédollars à Winifred", vu);
  ok("et l'étiquette aussi", vu.etiquette === "Combien de Pokédollars retirer ?", vu);
  await p.click(".wm-staff__offrir-bouton");
  await p.waitForTimeout(250);
  const parti = envois.find((e) => e.fonction === "retirer_des_pokedollars");
  ok(
    "le retrait part vers SA fonction, montant positif et motif",
    JSON.stringify(parti?.p) ===
      JSON.stringify({ forumUserId: 7, pokedollars: 200, motif: "erreur de frappe" }),
    envois,
  );
  ok("et rien ne part vers « offrir »", !envois.some((e) => e.fonction === "offrir"), envois);
  ok(
    "le retrait se dit, avec le solde",
    (await p.textContent(".wm-staff__offrir-mot")) ===
      "Retiré de son porte-monnaie : 200 Pokédollars (solde : 800).",
  );
  await p.close();
}

{
  const { p } = await monter(nav, {
    reponses: {
      medailles_a_decerner: vuDeBase(),
      retirer_des_pokedollars: { refus: "SOLDE_INSUFFISANT: 100" },
    },
  });
  await chercher(p, "win");
  await p.click(".wm-staff__puce--retrait");
  await p.fill(".wm-staff__montant", "5000");
  await p.fill(".wm-staff__motif", "x");
  await p.click(".wm-staff__offrir-bouton");
  await p.waitForTimeout(250);
  ok("UN RETRAIT TROP GROS est refusé en clair", /sous zéro/.test(await refusVisible(p)));
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── retirer une médaille décernée à la main (0165) ──");
// ════════════════════════════════════════════════════════════════════
{
  let vu = vuDeBase();
  const { p, envois, erreurs } = await monter(nav, {
    reponses: {
      medailles_a_decerner: () => vu,
      retirer_une_medaille: () => {
        vu = {
          ...vu,
          obtenues: 1,
          obtenuesListe: vu.obtenuesListe.filter((o) => o.par === "releve"),
        };
        return {
          retiree: true,
          medaille: "engage-dans-la-vie-active",
          nom: "Engagé dans la vie active",
          pokedollarsRepris: 100,
          pokedollarsNonRepris: 200,
          objetsNonRepris: [],
        };
      },
    },
  });
  await chercher(p, "win");
  await volet(p, "medailles");
  await p.click(".wm-staff__medailles .wm-staff__deja-bloc summary");
  const lignes = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__deja")].map((l) => ({
      slug: l.dataset.wmMedaille,
      par: l.querySelector(".wm-staff__date")?.textContent,
      bouton: l.querySelector(".wm-staff__retirer")?.textContent ?? null,
    }))
  );
  ok(
    "UNE MÉDAILLE DE LA RELÈVE n'a pas de bouton « Retirer »",
    lignes.find((l) => l.par.includes("par la relève"))?.bouton === null,
    lignes,
  );
  ok(
    "celle du staff en a un",
    lignes.find((l) => l.slug === "engage-dans-la-vie-active")?.bouton === "Retirer",
    lignes,
  );
  ok(
    "qui a décerné se lit en clair",
    lignes.some((l) => l.par === "le 24/12/2026 · par teenspirit"),
    lignes,
  );

  await p.click(".wm-staff__retirer");
  await p.waitForTimeout(80);
  const arme = await p.evaluate(() =>
    document.querySelector(".wm-staff__retirer")?.textContent
  );
  ok(
    "LE PREMIER CLIC ARME, il ne retire pas",
    arme === "Confirmer le retrait" &&
      !envois.some((e) => e.fonction === "retirer_une_medaille"),
    arme,
  );
  await p.click(".wm-staff__retirer");
  await p.waitForTimeout(300);
  const parti = envois.find((e) => e.fonction === "retirer_une_medaille");
  ok(
    "le second retire, avec le numéro et le slug",
    JSON.stringify(parti?.p) ===
      JSON.stringify({ forumUserId: 7, medaille: "engage-dans-la-vie-active" }),
    envois,
  );
  const apres = await p.evaluate(() => ({
    mot: document.querySelector(".wm-staff__retrait-mot")?.textContent,
    alerte: document.querySelector(".wm-staff__retrait-mot")?.classList.contains(
      "wm-staff__mot--refus",
    ),
    ouvert: document.querySelector(".wm-staff__medailles .wm-staff__deja-bloc")?.open,
    restent: document.querySelectorAll(".wm-staff__deja").length,
    score: document.querySelector(".wm-staff__score")?.textContent,
  }));
  ok(
    "LE PANNEAU RELIT : la médaille a quitté la liste",
    apres.restent === 1 && apres.score === "Déjà obtenues : 1 sur 64",
    apres,
  );
  ok(
    "CE QUI N'A PAS PU ÊTRE REPRIS SE DIT, en alerte",
    apres.alerte &&
      apres.mot ===
        "« Engagé dans la vie active » est retirée, et 100 Pokédollars sont repris. " +
          "Pas pu être repris, déjà dépensé ou utilisé : 200 Pokédollars.",
    apres,
  );
  ok("la liste reste ouverte pour voir ce qui reste", apres.ouvert === true, apres);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── les médailles à décerner à la main ──");
// ════════════════════════════════════════════════════════════════════
{
  let vu = vuDeBase();
  const { p, envois, erreurs } = await monter(nav, {
    reponses: {
      medailles_a_decerner: () => vu,
      decerner_depuis_le_staff: () => {
        const [donnee, ...reste] = vu.aDecerner;
        vu = {
          ...vu,
          obtenues: 3,
          aDecerner: reste,
          obtenuesListe: [...vu.obtenuesListe, {
            slug: donnee.slug,
            nom: donnee.nom,
            obtenueLe: "2026-12-25T00:00:00+00:00",
            par: "staff:teenspirit",
          }],
        };
        return { decernee: true };
      },
    },
  });
  await chercher(p, "win");
  await volet(p, "medailles");
  const lu = await p.evaluate(() => ({
    lignes: [...document.querySelectorAll(".wm-staff__medailles .wm-staff__ligne")].map((l) =>
      l.querySelector(".wm-staff__nom")?.textContent
    ),
    puces: [...document.querySelectorAll(".wm-staff__medailles .wm-staff__puce")].map((b) =>
      b.textContent
    ),
    dates: document.querySelectorAll(".wm-staff__medailles .wm-staff__date-champ").length,
    score: document.querySelector(".wm-staff__score")?.textContent,
  }));
  ok("les trois médailles à la main sont là", lu.lignes.length === 3, lu);
  ok(
    "les familles sont écrites en clair, avec leur nombre",
    JSON.stringify(lu.puces) ===
      '["Toutes · 3","Progression · 1","Écriture · 1","Spéciales · 1"]',
    lu.puces,
  );
  ok("UNE SEULE DATE sert à toutes", lu.dates === 1, lu);
  ok("le compte des médailles vient de la base", lu.score === "Déjà obtenues : 2 sur 64", lu);

  await p.click(".wm-staff__medailles .wm-staff__puce:has-text('Écriture')");
  const visibles = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__medailles .wm-staff__ligne")].filter((l) =>
      !l.hidden
    ).map((l) => l.querySelector(".wm-staff__nom")?.textContent)
  );
  ok(
    "une famille filtre la liste",
    JSON.stringify(visibles) === '["Plus rapide que l\'éclair"]',
    visibles,
  );
  await p.click(".wm-staff__medailles .wm-staff__puce:has-text('Toutes')");

  //  LA DATE DES MÉDAILLES, pas celle des badges (0188) : le bloc des
  //  badges a la sienne, plus haut.
  await p.fill(".wm-staff__medailles .wm-staff__date-champ", "2099-01-01");
  await p.click(".wm-staff__medailles .wm-staff__ligne:first-child .wm-staff__donner-medaille");
  await p.waitForTimeout(150);
  ok("UNE DATE DANS L'AVENIR est refusée sur place", /date passée/.test(await refusVisible(p)));
  ok(
    "et rien n'est parti",
    !envois.some((e) => e.fonction === "decerner_depuis_le_staff"),
    envois,
  );

  const aujourdhui = await p.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${
      String(d.getDate()).padStart(2, "0")
    }`;
  });
  await p.fill(".wm-staff__medailles .wm-staff__date-champ", aujourdhui);
  await p.click(".wm-staff__medailles .wm-staff__ligne:first-child .wm-staff__donner-medaille");
  await p.waitForTimeout(300);
  const parti = envois.find((e) => e.fonction === "decerner_depuis_le_staff");
  ok(
    "le décernement part avec le numéro, le slug et la date",
    JSON.stringify(parti?.p) ===
      JSON.stringify({ forumUserId: 7, medaille: "ascension-fulgurante", le: aujourdhui }),
    parti,
  );
  const apres = await p.evaluate(() => ({
    lignes: document.querySelectorAll(".wm-staff__medailles .wm-staff__ligne").length,
    score: document.querySelector(".wm-staff__score")?.textContent,
  }));
  ok("LE PANNEAU RELIT : la ligne décernée s'en va", apres.lignes === 2, apres);
  ok("et le compte a bougé", apres.score === "Déjà obtenues : 3 sur 64", apres);
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── un refus de la base arrive en français ──");
// ════════════════════════════════════════════════════════════════════
for (
  const [code, attendu] of [
    ["PAS_STAFF", /groupe Administrateurs/i],
    ["JOUEUR_INCONNU", /aucun personnage validé/i],
  ]
) {
  const { p, erreurs } = await monter(nav, {
    reponses: { medailles_a_decerner: { refus: code } },
  });
  //  42 : un numéro que ni le forum ni la base ne connaissent. Pour un
  //  compte connu, « JOUEUR_INCONNU » se lit « pas encore validé ».
  await chercher(p, "42", { entree: true });
  const dit = await refusVisible(p);
  ok(`${code} se lit en français`, attendu.test(dit) && !dit.includes(code), dit);
  ok(`${code} ne lève aucune erreur`, erreurs.length === 0, erreurs);
  await p.close();
}

{
  const { p } = await monter(nav, {
    reponses: { medailles_a_decerner: { refus: "CECI_EST_NOUVEAU" } },
  });
  await chercher(p, "7", { entree: true });
  ok(
    "un code inconnu est montré tel quel",
    (await refusVisible(p)).includes("CECI_EST_NOUVEAU"),
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
console.log("\n── lisible, cliquable, et rien ne déborde ──");
// ════════════════════════════════════════════════════════════════════
const contraste = (p, sel) =>
  p.evaluate((s) => {
    const lum = (x) => {
      const [r, v, b] = x.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((y) => {
        y /= 255;
        return y <= 0.03928 ? y / 12.92 : Math.pow((y + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * v + 0.0722 * b;
    };
    const el = document.querySelector(s);
    const cs = getComputedStyle(el);
    let fond = cs.backgroundColor;
    for (let e = el; e && /rgba\(0, 0, 0, 0\)|transparent/.test(fond); e = e.parentElement) {
      fond = getComputedStyle(e).backgroundColor;
    }
    const [a, b] = [lum(cs.color), lum(fond)];
    return Math.round(100 * ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05))) / 100;
  }, sel);

{
  const { p } = await monter(nav, {
    reponses: {
      medailles_a_decerner: vuDeBase(),
      sujets_clos_a_ranger: [{
        sujetId: 1034,
        titre:
          "Un titre de RP qui est vraiment très long, bien plus long que la ligne, vraiment",
        closLe: "2026-12-23T11:00:00+00:00",
        mentionne: "",
        bilanPoste: true,
        verrouilleLe: null,
        erreur: "ModerationImpossible",
        essais: 10,
      }],
      releve_etat: {
        taches: [{
          tache: "pensions",
          passeLe: new Date().toISOString(),
          traites: 0,
          erreurs: ["une erreur très longue ".repeat(8)],
        }],
      },
    },
    sujets: { [DEMANDES]: { auteurs: [7] } },
  });
  await chercher(p, "win");
  await volet(p, "medailles");
  await p.click(".wm-staff__medailles .wm-staff__deja-bloc summary");
  for (
    const [ou, sel] of [
      ["donner", ".wm-staff__offrir-bouton"],
      ["donner", ".wm-staff__puce--retrait"],
      ["donner", ".wm-staff__solde"],
      ["donner", '[data-wm-onglet="membres"]'],
      ["donner", ".wm-staff__compte a"],
      ["donner", ".wm-staff__autre"],
      ["donner", ".wm-staff__chiffre-nom"],
      ["donner", ".wm-staff__groupe--serieux"],
      ["donner", '[data-wm-volet="donner"]'],
      ["donner", '[data-wm-volet="historique"]'],
      ["medailles", ".wm-staff__donner-medaille"],
      ["medailles", ".wm-staff__medailles .wm-staff__retirer"],
      ["historique", ".wm-staff__geste--retrait .wm-staff__nom"],
      ["historique", ".wm-staff__historique .wm-staff__date"],
    ]
  ) {
    await volet(p, ou);
    const c = await contraste(p, sel);
    ok(`${sel} au repos : contraste ${c}`, c >= 4.5, c);
  }
  for (
    const [ou, sel] of [
      ["donner", ".wm-staff__offrir-bouton"],
      ["medailles", ".wm-staff__donner-medaille"],
    ]
  ) {
    await volet(p, ou);
    await p.hover(sel);
    await p.waitForTimeout(80);
    const c = await contraste(p, sel);
    ok(`${sel} au survol : contraste ${c}`, c >= 4.5, c);
  }
  await p.mouse.move(2, 2);

  const petits = [];
  const VOLETS = ["donner", "progres", "medailles", "evenements", "historique"];
  const ECRANS = [
    ...["releve", "ranger", "repondre", "carnet"].map((o) => [o, null]),
    ...VOLETS.map((v) => ["membres", v]),
  ];
  for (const [cle, v] of ECRANS) {
    await onglet(p, cle);
    if (v !== null) await volet(p, v);
    petits.push(
      ...(await p.evaluate(() =>
        [...document.querySelectorAll(
          ".wm-staff button, .wm-staff a.wm-staff__plein, .wm-staff__champ",
        )]
          //  `__autre` est un lien au milieu d'une phrase, comme « voir le
          //  profil » : il a la hauteur de sa ligne.
          .filter((e) =>
            e.offsetParent !== null && !e.matches(".wm-staff__autre, input[type=checkbox]")
          )
          .map((e) => [e.className, Math.round(e.getBoundingClientRect().height)])
          .filter(([, h]) => h < 44)
      )),
    );
  }
  ok("BOUTONS ET CHAMPS font au moins 44 px de haut", petits.length === 0, petits);

  const gauche = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff, .wm-staff *")]
      .map((e) => getComputedStyle(e))
      .filter((c) =>
        parseFloat(c.borderLeftWidth) > 0 && parseFloat(c.borderRightWidth) === 0 &&
        c.borderLeftStyle !== "none"
      )
      .length
  );
  ok("AUCUNE BORDURE À GAUCHE SEULE", gauche === 0, gauche);

  for (const largeur of [1000, 740, 390]) {
    await p.setViewportSize({ width: largeur, height: 1200 });
    for (const [cle, v] of ECRANS) {
      await onglet(p, cle);
      if (v !== null) await volet(p, v);
      const trop = await p.evaluate(() =>
        [...document.querySelectorAll(".wm-staff, .wm-staff *")]
          .filter((e) =>
            e.getBoundingClientRect().right > document.documentElement.clientWidth + 1
          )
          .map((e) => e.className)
          .slice(0, 3)
      );
      ok(`rien ne déborde à ${largeur} dans « ${v ?? cle} »`, trop.length === 0, trop);
    }
  }
  await p.close();
}

// ── LES ÉVÉNEMENTS DU FORUM (0179) ──────────────────────────────────
{
  //  ── LE PALIER ET SES MISSIONS (0185) ────────────────────────────
  const vu = (faite) => ({
    palier: 1,
    vers: 2,
    auPlusTot: "2027-02-14T10:00:00+00:00",
    coupDePouce: "2027-08-14T10:00:00+00:00",
    objectifs: [
      ...Array.from({ length: 8 }, (_, i) => ({
        clef: `x${i}`,
        titre: "x",
        genre: "commun",
        vaut: 1,
        seuil: 1,
        fait: i < 5,
      })),
      {
        clef: "mission-2-1",
        titre: "M",
        genre: "mission",
        vaut: null,
        seuil: null,
        fait: faite,
      },
      {
        clef: "mission-2-2",
        titre: "M",
        genre: "mission",
        vaut: null,
        seuil: null,
        fait: false,
      },
    ],
  });
  const { p, envois, erreurs } = await monter(nav, {
    largeur: 390,
    reponses: {
      medailles_a_decerner: vuDeBase(),
      evenements_du_membre: () => [],
      missions_du_membre: () => vu(false),
      noter_une_mission: () => vu(true),
    },
  });
  await chercher(p, "win");
  await volet(p, "progres");
  await p.waitForSelector(".wm-staff__mission");
  const suivis = await p.$$eval(
    ".wm-staff__objectif",
    (l) => l.map((x) => x.querySelector(".wm-staff__objectif-compte").textContent),
  );
  ok(
    "SES HUIT OBJECTIFS se lisent un par un, faits ou pas",
    suivis.length === 8 && suivis.filter((x) => x === "fait").length === 5,
    suivis,
  );
  const mot = () => p.textContent(".wm-staff__palier .wm-staff__mot");
  const compte = () => p.textContent(".wm-staff__missions-compte");
  const avant = await mot();
  ok(
    "AU TÉLÉPHONE, « Missions du palier » garde sa largeur à côté des boutons",
    await p.$eval(
      ".wm-staff__palier .wm-staff__ligne-texte",
      (e) => e.getBoundingClientRect().width,
    ) >= 140,
  );
  const boutonsAvant = await p.$$eval(
    ".wm-staff__palier button",
    (bs) => bs.map((b) => b.textContent),
  );
  await p.click(".wm-staff__mission");
  await p.waitForTimeout(150);
  const note = envois.filter((e) => e.fonction === "noter_une_mission").map((e) => e.p);
  //  « juste un bouton pour dire que 1 mission a été faite » — 28
  //  décembre. Un seul bouton au départ ; après un clic, il reste pour
  //  la seconde, et « Annuler la dernière » apparaît.
  ok(
    "UN SEUL BOUTON NOTE UNE MISSION, et le compte monte",
    JSON.stringify(boutonsAvant) === '["Une mission faite"]' &&
      avant.includes("5 objectifs sur 10") && (await mot()).includes("6 objectifs sur 10") &&
      note[0].clef === "mission-2-1" && note[0].faite === true &&
      (await compte()) === "1 faite sur 2" &&
      (await p.textContent(".wm-staff__mission-annuler")) === "Annuler la dernière" &&
      erreurs.length === 0,
    { boutonsAvant, avant, apres: await mot(), note, erreurs },
  );
  await p.click(".wm-staff__mission-annuler");
  await p.waitForTimeout(150);
  const annule = envois.filter((e) => e.fonction === "noter_une_mission").map((e) => e.p)[1];
  ok(
    "« ANNULER LA DERNIÈRE » décoche celle qu'on vient de cocher",
    annule?.clef === "mission-2-1" && annule?.faite === false,
    annule,
  );
}

// ── CHANGER DE GROUPE (0202) ──────────────────────────────────────
//
//  « Ajoute le bouton changer de groupe » — 29 décembre. Deux clics, le
//  groupe actuel déjà choisi, et la phrase de retour rappelle Forumactif.
{
  let groupe = "serieux";
  const { p, envois, erreurs } = await monter(nav, {
    largeur: 390,
    reponses: {
      medailles_a_decerner: vuDeBase(),
      evenements_du_membre: () => [],
      fiche_du_membre: () => ({ ...FICHE, groupe }),
      staff_changer_de_groupe: () => {
        const avant = groupe;
        groupe = "brave";
        return { pseudo: "Win", avant, apres: "brave", change: true };
      },
    },
  });
  await chercher(p, "win");
  await volet(p, "progres");
  await p.waitForSelector(".wm-staff__changer-groupe:not([hidden])");
  const choisi = await p.$eval(".wm-staff__changer-groupe-choix", (e) => e.value);
  const bouton = ".wm-staff__changer-groupe-bouton";
  ok(
    "SON GROUPE EST DÉJÀ CHOISI, et le bouton attend qu'on en prenne un autre",
    choisi === "serieux" && await p.$eval(bouton, (b) => b.disabled),
    choisi,
  );
  await p.selectOption(".wm-staff__changer-groupe-choix", "brave");
  await p.click(bouton);
  const arme = await p.textContent(bouton);
  ok(
    "LE PREMIER CLIC DEMANDE CONFIRMATION, sans rien envoyer",
    arme === "Oui, passer en Brave" &&
      envois.every((e) => e.fonction !== "staff_changer_de_groupe"),
    arme,
  );
  await p.click(bouton);
  await p.waitForFunction(() =>
    document.querySelector(".wm-staff__changer-groupe .wm-staff__mot")?.textContent !== ""
  );
  await p.waitForTimeout(200);
  const envoi = envois.filter((e) => e.fonction === "staff_changer_de_groupe").map((e) => e.p);
  const dit = await p.textContent(".wm-staff__changer-groupe .wm-staff__mot");
  ok(
    "LE SECOND CLIC CHANGE LE GROUPE, et la phrase rappelle Forumactif",
    envoi.length === 1 && envoi[0].groupe === "brave" && envoi[0].forumUserId > 0 &&
      dit.startsWith("Win passe de Sérieux à Brave") && dit.includes("Forumactif") &&
      erreurs.length === 0,
    { envoi, dit, erreurs },
  );
  ok(
    "LA FICHE SE RELIT : son étiquette dit le nouveau groupe",
    await p.$(".wm-staff__groupe--brave") !== null &&
      await p.$eval(bouton, (b) => b.disabled),
  );
}

// ── LES BADGES, LE PALIER À LA MAIN, LES MÉDAILLES FORCÉES (0188) ───
{
  const ARENES = [
    "Arène Eau",
    "Arène Feu",
    "Colosseum de Targare",
    "Arène Plante",
    "Arène Roche",
    "Arène Acier",
    "Colosseum de Phenacit",
    "Colosseum de Rhode",
    "Arène Vol",
    "Arène Ténèbres",
    "Colosseum de Titanite",
  ];
  let gagnes = new Set(["Arène Eau"]);
  let palier = 1;
  const etat = () => ({
    palier,
    badges: ARENES.map((a) => ({
      arene: a,
      obtenuLe: gagnes.has(a) ? "2026-12-20T12:00:00Z" : null,
    })),
  });
  const base = vuDeBase();
  const { p, envois, erreurs } = await monter(nav, {
    largeur: 390,
    reponses: {
      medailles_a_decerner: () => ({
        ...(typeof base === "function" ? base() : base),
        automatiques: [{
          slug: "premiers-mots",
          nom: "Premiers mots",
          categorie: "rp",
          exigence: "Avoir posté 10 RP",
          recompense: "200 ₽",
        }],
      }),
      evenements_du_membre: () => [],
      badges_du_membre: () => etat(),
      //  LE DÉCOR NE LIT PAS CE QU'ON LUI ENVOIE (il compte les appels) :
      //  il joue la réponse attendue, et l'essai vérifie l'envoi à part.
      accorder_un_badge: () => {
        gagnes = new Set([...gagnes, "Arène Feu"]);
        return etat();
      },
      accorder_un_palier: () => {
        palier = 2;
        return etat();
      },
      decerner_depuis_le_staff: () => ({ decernee: true }),
    },
  });
  await chercher(p, "win");
  await volet(p, "progres");
  await p.waitForSelector(".wm-staff__badge");
  const lignes = await p.$$eval(".wm-staff__badge", (bs) => bs.map((b) => b.textContent));
  ok(
    "LES ONZE BADGES, et le gagné propose « Retirer »",
    lignes.length === 11 && lignes[0] === "Retirer" && lignes[1] === "Accorder",
    lignes,
  );
  //  SANS MOTIF, RIEN NE PART.
  await p.click(".wm-staff__badges .wm-staff__badge >> nth=1");
  await p.waitForTimeout(100);
  ok(
    "SANS MOTIF, le badge ne part pas",
    !envois.some((e) => e.fonction === "accorder_un_badge") &&
      (await p.textContent(".wm-staff__badges .wm-staff__mot")).includes("motif"),
    envois.map((e) => e.fonction),
  );
  await p.fill(".wm-staff__badge-motif", "combat joué avec le staff");
  await p.click(".wm-staff__badges .wm-staff__badge >> nth=1");
  await p.waitForTimeout(150);
  const parti = envois.find((e) => e.fonction === "accorder_un_badge")?.p;
  ok(
    "UN BADGE S'ACCORDE avec son arène, sa date et son motif, et le compte monte",
    parti?.arene === "Arène Feu" && parti?.motif === "combat joué avec le staff" &&
      typeof parti?.le === "string" &&
      (await p.textContent(".wm-staff__badges .wm-staff__mot")).includes("2 badges sur 11"),
    parti,
  );
  await p.fill(".wm-staff__badge-motif", "cas particulier");
  await p.selectOption(".wm-staff__palier-choix", "2");
  await p.click(".wm-staff__palier-bouton");
  await p.waitForTimeout(150);
  ok(
    "LE PALIER SE POSE À LA MAIN",
    envois.some((e) => e.fonction === "accorder_un_palier" && e.p.palier === 2) &&
      (await p.textContent(".wm-staff__badges .wm-staff__mot")).startsWith("Palier 2"),
    envois.filter((e) => e.fonction === "accorder_un_palier"),
  );
  await volet(p, "medailles");
  await p.click(".wm-staff__forcer summary");
  await p.fill(".wm-staff__forcer-motif", "la relève l'a ratée");
  await p.click(".wm-staff__forcer-bouton");
  await p.waitForTimeout(150);
  const force = envois.find((e) => e.fonction === "decerner_depuis_le_staff")?.p;
  ok(
    "UNE MÉDAILLE COMPTÉE SE FORCE, avec son motif",
    force?.medaille === "premiers-mots" && force?.forcer === true &&
      force?.motif === "la relève l'a ratée" && erreurs.length === 0,
    { force, erreurs },
  );
  await p.close();
}

{
  let vus = [{ id: 1, nom: "Halloween", jour: "2026-10-31", present: false }];
  const { p, envois, erreurs } = await monter(nav, {
    largeur: 390,
    reponses: {
      medailles_a_decerner: vuDeBase(),
      evenements_du_membre: () => vus,
      noter_une_participation: (n) => {
        vus = n === 1
          ? [{ ...vus[0], present: true }]
          : [{ id: 2, nom: "Noël", jour: "2026-12-24", present: true }, ...vus];
        return vus;
      },
    },
  });
  await chercher(p, "win");
  await volet(p, "evenements");
  await p.waitForSelector(".wm-staff__evenement");
  await p.click(".wm-staff__evenement");
  await p.waitForTimeout(150);
  const mot = () => p.textContent(".wm-staff__evenements .wm-staff__mot");
  const premier = await mot();
  await p.fill(".wm-staff__evenement-nom", "  Noël ");
  await p.fill(".wm-staff__evenements input[type=date]", "2026-12-24");
  await p.click(".wm-staff__evenement-ajouter");
  await p.waitForTimeout(150);
  const notes = envois.filter((e) => e.fonction === "noter_une_participation").map((e) => e.p);
  ok(
    "NOTER UNE PRÉSENCE, d'un clic ou en créant l'événement",
    premier === "Présent à 1 sur 1." && await mot() === "Présent à 2 sur 2." &&
      notes[0].nom === "Halloween" && notes[0].present === true &&
      notes[1].nom === "Noël" && notes[1].jour === "2026-12-24" && erreurs.length === 0,
    { premier, notes, erreurs },
  );
  const deborde = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__evenements *")]
      .some((e) => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1)
  );
  ok("et le bloc tient au téléphone", !deborde);
  await p.close();
}

// ── LA FICHE D'UN MEMBRE (0191) ─────────────────────────────────────
console.log("\n── la fiche d'un membre (0191) ──");
{
  let solde = 1600;
  const { p, envois, erreurs } = await monter(nav, {
    reponses: {
      medailles_a_decerner: () => vuDeBase(),
      fiche_du_membre: () => ({ ...FICHE, pokedollars: solde }),
      badges_du_membre: () => ({
        palier: 1,
        badges: [{ arene: "Arène Eau", obtenuLe: "2026-12-01T10:00:00+00:00" }, {
          arene: "Arène Feu",
          obtenuLe: null,
        }],
      }),
      retirer_un_badge: () => ({ palier: 1, badges: [{ arene: "Arène Eau", obtenuLe: null }] }),
      donner_un_pokemon: () => ({
        donne: true,
        pseudo: "Winifred Sainclair",
        espece: "Pikachu",
        niveau: 5,
        attaques: 2,
        ou: { equipe: true, position: 3, boite: null },
      }),
      offrir: () => {
        solde = 2100;
        return { offert: true, pseudo: "Winifred Sainclair", pokedollars: 500, solde };
      },
    },
  });
  await chercher(p, "win");
  await p.waitForSelector(".wm-staff__chiffre");
  const vu = () =>
    p.evaluate(() => ({
      chiffres: Object.fromEntries(
        [...document.querySelectorAll(".wm-staff__chiffre")].map((c) => [
          c.querySelector("dt").textContent,
          c.querySelector("dd").textContent.replace(/\s/g, " "),
        ]),
      ),
      groupe: document.querySelector(".wm-staff__groupe--serieux")?.textContent,
      equipe: [...document.querySelectorAll(".wm-staff__pokemon")].map((k) =>
        [...k.querySelectorAll("span")].map((x) => x.textContent).join(" ")
      ),
      sprites: document.querySelectorAll(".wm-staff__pokemon img").length,
      volets: [...document.querySelectorAll('.wm-staff__vue [role="tabpanel"]')].filter((v) =>
        v.offsetParent !== null
      ).length,
      sac: document.querySelector(".wm-staff__sac-titre")?.textContent,
      solde: document.querySelector(".wm-staff__solde")?.textContent.replace(/\s/g, " "),
    }));
  const avant = await vu();
  ok(
    "CE QU'IL A SE LIT D'ABORD : solde, badges, médailles, équipe, sac",
    avant.chiffres["Pokédollars"] === "1 600" && avant.chiffres["Badges"] === "2 / 11" &&
      avant.groupe === "Sérieux" && avant.equipe[0] === "Étincelle niv. 12" &&
      avant.equipe[1] === "Évoli niv. 9 chromatique" && avant.sprites === 2 &&
      avant.sac === "Voir son sac · 11 objets" && /1 600/.test(avant.solde),
    avant,
  );
  ok("UN SEUL VOLET À LA FOIS", avant.volets === 1, avant.volets);

  await p.click(".wm-staff__puce:has-text('Un objet')");
  await p.waitForTimeout(150);
  await p.fill(".wm-staff__objet", "Poké Ball");
  ok(
    "on voit ce qu'il a déjà avant d'offrir",
    (await p.textContent(".wm-staff__deja-au-sac")) === "Déjà 8 dans son sac.",
    await p.textContent(".wm-staff__deja-au-sac"),
  );

  //  LE DÉFILEMENT NE SAUTE PAS, et le solde se met à jour après un don.
  await p.click(".wm-staff__puce:has-text('Des Pokédollars')");
  await p.fill(".wm-staff__montant", "500");
  await p.fill(".wm-staff__motif", "lot de Noël");
  await p.click(".wm-staff__offrir-bouton");
  await p.waitForTimeout(250);
  const apres = await vu();
  ok(
    "APRÈS UN DON, le résumé se met à jour, et le mot de réussite reste",
    apres.chiffres["Pokédollars"] === "2 100" && /2 100/.test(apres.solde) &&
      /porte-monnaie/.test(await p.textContent(".wm-staff__offrir-mot")),
    apres,
  );
  ok(
    "le motif se repropose au suivant",
    (await p.$$eval("#wm-staff-motifs option", (l) => l.map((o) => o.value))).includes(
      "lot de Noël",
    ),
  );

  await p.click(".wm-staff__puce--pokemon");
  await p.waitForTimeout(300);
  const formulaire = await p.evaluate(() => ({
    pokemon: document.querySelector(".wm-staff__don-espece")?.offsetParent !== null,
    argent: document.querySelector(".wm-staff__montant")?.offsetParent !== null,
    boutons:
      [...document.querySelectorAll(".wm-staff__vue .wm-staff__donner")].filter((b) =>
        b.offsetParent !== null
      ).length,
  }));
  ok(
    "« UN POKÉMON » MONTRE SON FORMULAIRE, et lui seul",
    formulaire.pokemon && !formulaire.argent && formulaire.boutons === 1,
    formulaire,
  );
  await p.fill(".wm-staff__don-espece", "Pikachu");
  await p.fill(".wm-staff__don-niveau", "5");
  await p.fill(".wm-staff__don-motif", "son ancienne équipe");
  await p.click(".wm-staff__don-bouton");
  await p.waitForTimeout(200);
  const don = envois.find((e) => e.fonction === "donner_un_pokemon")?.p;
  ok("et le Pokémon part", don?.especeId === 25 && don?.niveau === 5, don);

  await volet(p, "progres");
  await p.fill(".wm-staff__badge-motif", "accordé par erreur");
  await p.click(".wm-staff__badges .wm-staff__retirer");
  const rien = !envois.some((e) => e.fonction === "retirer_un_badge");
  await p.click(".wm-staff__badges .wm-staff__retirer");
  await p.waitForTimeout(150);
  ok(
    "RETIRER UN BADGE SE FAIT EN DEUX CLICS",
    rien && envois.some((e) => e.fonction === "retirer_un_badge"),
  );

  await volet(p, "historique");
  const gestes = await p.$$eval(
    ".wm-staff__geste",
    (l) =>
      l.map((g) =>
        [...g.querySelectorAll(".wm-staff__ligne-texte > *")].map((x) => x.textContent)
      ),
  );
  ok(
    "L'HISTORIQUE DIT QUOI, QUAND, QUI ET POURQUOI",
    JSON.stringify(gestes) === JSON.stringify([
      ["200 Pokédollars retirés", "27/12/2026 · par teenspirit · versé deux fois"],
      ["Évoli niveau 9, chromatique", "24/12/2026 · par Ekko · son ancienne équipe"],
    ]),
    gestes,
  );

  //  PASSER À UN AUTRE garde le volet ouvert, et les récents ramènent.
  await p.click(".wm-staff__autre");
  await p.waitForTimeout(250);
  const autre = envois.filter((l) => l.fonction === "medailles_a_decerner").at(-1)?.p;
  const etat = await p.evaluate(() => ({
    volet: document.querySelector('.wm-staff__volet-bouton[aria-selected="true"]')?.dataset
      .wmVolet,
    recents: document.querySelectorAll(".wm-staff__recent").length,
  }));
  ok(
    "SON AUTRE PERSONNAGE S'OUVRE d'un clic, sur le même volet",
    autre?.forumUserId === 4 && etat.volet === "historique" && etat.recents >= 1,
    { autre, etat },
  );
  ok("aucune erreur n'est levée", erreurs.length === 0, erreurs);
  await p.close();
}
{
  //  LA MIGRATION PAS ENCORE PASSÉE : le résumé manque, les gestes non.
  const { p, erreurs } = await monter(nav, {
    reponses: { medailles_a_decerner: vuDeBase(), fiche_du_membre: undefined },
  });
  await chercher(p, "win");
  await p.waitForTimeout(150);
  ok(
    "SANS LE RÉSUMÉ, on peut toujours donner",
    /n'a pas répondu/.test(await p.textContent(".wm-staff__resume")) &&
      await p.isVisible(".wm-staff__offrir-bouton") && erreurs.length === 0,
    erreurs,
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
//  LE COIN DU STAFF (0196) — la page, et ses quatre outils.
// ════════════════════════════════════════════════════════════════════

/** Un message dans la forme exacte que `lecture.ts` lit. */
const messageLu = (id, auteur, nom, corps) =>
  `<div id="p${id}" class="post post--${id}">
  <div class="postprofile"><div class="postprofile-avatar" data-id="${auteur}"></div>
  <div class="postprofile-name"><a href="/u${auteur}"><span>${nom}</span></a></div></div>
  <div class="postbody"><div class="content">${corps}</div></div>
</div>`;
const pageDeSujet = (...messages) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body id="modernbb">${
    messages.join("")
  }</body></html>`;

const SIGNALEMENTS = pageDeSujet(
  messageLu(501, 4, "Jake Dalziel", "Déjà validé. <wmf-v-prenom>Jake</wmf-v-prenom>"),
  messageLu(
    502,
    12,
    "Erin Kavanagh",
    `<wmf-v-presentation><a href="/t1017-erin-kavanagh">lien</a></wmf-v-presentation>
     <wmf-v-prenom>Erin</wmf-v-prenom><wmf-v-famille>Kavanagh</wmf-v-famille>
     <wmf-v-origine>Alola</wmf-v-origine><wmf-v-metier>Chercheuse</wmf-v-metier>
     <wmf-v-outravaille>Port-Amarée, le laboratoire</wmf-v-outravaille>
     <wmf-v-groupe>Doux</wmf-v-groupe><wmf-v-comptes>Ozias</wmf-v-comptes>`,
  ),
);
const PRESENTATION_D_ERIN = pageDeSujet(messageLu(
  1017,
  12,
  "Erin Kavanagh",
  `<wmf-nom>Erin Kavanagh</wmf-nom><wmf-naissance>38 ans</wmf-naissance>
   <wmf-h-ville>Port-Amarée</wmf-h-ville><wmf-h-type>Appartement</wmf-h-type>
   <wmf-h-numero>1007</wmf-h-numero><wmf-h-appart>7</wmf-h-appart>
   <wmf-j-avatar>Lily Collins</wmf-j-avatar>
   <wmf-s-espece>un goinfrex</wmf-s-espece><wmf-s-talent>Ramassage</wmf-s-talent>`,
));

//  LE HAUT ET LE BAS DU FORUM, relevés comme dans `navigation.mjs` : la
//  page HTML est posée « avec le header et le footer du forum ».
const SQUELETTE_AVANT =
  `<div id="page-header"><div class="headerbar"><div id="headerbar-top" class="responsive-headerbar w-toolbar"><div class="wrap"><a id="logo"></a><ul id="modernbb-nav-menu"><li><a href="/">Accueil</a></li></ul></div></div></div></div>
<div id="page-body">`;
const SQUELETTE_APRES = `</div>
<div id="page-footer"><div class="wrap"><ul class="footerbar-system"><li class="footer-home"><a href="/">Accueil</a></li></ul></div></div>`;

const pageDuCoin = (largeur = 1000) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<title>Le coin du staff</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}</style>
<script>window._userdata = { user_id: 4, username: "Jake Dalziel", session_logged_in: 1 };</script>
</head><body id="modernbb" data-largeur="${largeur}">${SQUELETTE_AVANT}${
    lire("pages/coin-du-staff.html")
  }${SQUELETTE_APRES}</body></html>`;

const REPONSES_DU_COIN = {
  repertoire: [{ forumUserId: 4, nom: "Jake Dalziel" }, { forumUserId: 7, nom: "Ozias" }],
  staff_avant_validation: {
    deja: null,
    comptes: [{ forumUserId: 7, pseudo: "Ozias", avatar: "", aUneAdresse: true }],
    adresses: 1,
    occupants: ["Ozias"],
  },
  valider_depuis_le_staff: {
    cle: "396aabcdc4fe",
    dote: true,
    dejaDote: false,
    peutSeLier: true,
    courrielRepris: true,
  },
  missions_du_staff: {
    missions: [{
      id: 14,
      pour: 12,
      pseudo: "Erin Kavanagh",
      pnj: "syrus",
      titre: "Le phare",
      zone: "Port-Amarée",
      sujet: "/t1234-mission-le-phare",
      etat: "postee",
    }],
    comptes: [{ forumUserId: 12, pseudo: "Erin Kavanagh", finies: 3, enCours: 1 }],
  },
  mission_finie: true,
  mission_enregistrer: { id: 15 },
  les_evenements: [{
    id: 1,
    titre: "Concours",
    du: new Date().toISOString().slice(0, 8) + "12",
    au: new Date().toISOString().slice(0, 8) + "14",
    sorte: "concours",
    sujet: "/t99-concours",
    visible: true,
  }],
  evenement_enregistrer: { id: 2 },
  salons_pour_le_staff: [
    { id: 1, nom: "Papoter", description: "De tout", staffSeul: false, archive: false },
    { id: 2, nom: "Entraide", description: "", staffSeul: false, archive: false },
  ],
  salon_enregistrer: { id: 1 },
  salon_annoncer: { id: 9 },
  les_roles: [
    {
      cle: "ombre:lieutenant-premier",
      famille: "ombre",
      groupe: "Lieutenants",
      titre: "Lieutenant Premier",
      sousTitre: "",
      pnj: false,
      plusieurs: false,
      tenus: [{ id: 4, etat: "reserve", qui: "Plumtys", compte: null }],
    },
    {
      cle: "ombre:boss",
      famille: "ombre",
      groupe: "Boss",
      titre: "Boss",
      sousTitre: "",
      pnj: true,
      plusieurs: false,
      tenus: [],
    },
  ],
  visages_reserves_du_staff: [
    {
      id: 8,
      faceclaim: "Paul Mescal",
      pour: "lune",
      motif: "Discord",
      jusquAu: "2027-01-05T10:00:00Z",
    },
  ],
  role_tenir: { id: 5 },
  role_lacher: true,
  visage_reserver: { id: 9 },
  noms_reserves_du_staff: [
    {
      id: 12,
      sorte: "prenom",
      nom: "Lune",
      pour: "ekko",
      motif: "Discord",
      jusquAu: "2027-01-05T10:00:00Z",
    },
    {
      id: 13,
      sorte: "famille",
      nom: "Kavanagh",
      pour: "ana",
      motif: "",
      jusquAu: "2027-01-05T10:00:00Z",
    },
  ],
  nom_reserver: { reserves: 2 },
  nom_lever: true,
};

console.log("\n── le coin du staff : la page, et le sommaire à gauche ──");
{
  const { p, erreurs, envois } = await monter(nav, {
    forum: [
      { forumUserId: 4, pseudo: "Jake Dalziel", avatar: null },
      { forumUserId: 6, pseudo: "Xaden Dalziel", avatar: "/avatars/6.png" },
      { forumUserId: 12, pseudo: "Spark Flickerman", avatar: null },
    ],
    html: pageDuCoin(),
    reponses: REPONSES_DU_COIN,
    onglet: "valider",
    sujets: {
      "/t50-": { html: SIGNALEMENTS },
      "/t1017-erin-kavanagh": { html: PRESENTATION_D_ERIN },
      "/t1234-mission-le-phare": { auteurs: [1, 12] },
    },
  });
  await p.waitForTimeout(400);
  const cote = await p.evaluate(() => ({
    onglets: document.querySelectorAll(".wm-staff__cote [data-wm-onglet]").length,
    guide: document.querySelector(".wm-staff__cote [data-wm-coin-guide]") !== null,
    aGauche: (() => {
      const a = document.querySelector(".wm-staff__cote")?.getBoundingClientRect();
      const b = document.querySelector(".wm-staff__droite")?.getBoundingClientRect();
      return a !== undefined && b !== undefined && a.right <= b.left;
    })(),
  }));
  ok(
    "les dix outils sont dans le sommaire, à gauche, et le guide dessous",
    cote.onglets === 10 &&
      cote.guide && cote.aGauche,
    cote,
  );

  // ── le guide ─────────────────────────────────────────────────────
  await p.click('.wm-staff__cote a[href="#guide-pnj"]');
  await p.waitForTimeout(600);
  const guide = await p.evaluate(() => ({
    ouverte: document.getElementById("guide-pnj")?.open === true,
    pnj: document.querySelectorAll("[data-wm-cds-pnj] .wm-cds__pnj").length,
    syrus: [...document.querySelectorAll("[data-wm-cds-pnj] .wm-cds__pnj")]
      .find((x) => x.textContent?.includes("Prof. Syrus"))?.textContent ?? "",
    codes: document.querySelectorAll("[data-wm-cds-pnj] .wm-cds__bloc-code").length,
  }));
  ok("UN LIEN DU SOMMAIRE OUVRE SA CARTE du guide", guide.ouverte, guide);
  ok(
    "le casting des PNJ, avec leur rôle et leur clé",
    guide.pnj >= 5 && guide.codes === 4 &&
      guide.syrus.includes("les missions") && guide.syrus.includes("syrus"),
    guide,
  );
  await p.evaluate(() => (document.getElementById("guide-valider").open = true));
  await p.fill("[data-wm-cds-numeros] input", "zorua de");
  await p.waitForTimeout(100);
  const trouve = await p.evaluate(() =>
    document.querySelector("[data-wm-cds-numeros] .wm-cds__trouves")?.textContent ?? ""
  );
  ok("le numéro d'une espèce se trouve par son nom", trouve.includes("espèce 10238"), trouve);
  await p.fill("[data-wm-cds-numeros] input", "engrais");
  await p.waitForTimeout(100);
  const talent = await p.evaluate(() =>
    document.querySelector("[data-wm-cds-numeros] .wm-cds__trouves")?.textContent ?? ""
  );
  ok("et celui d'un talent", talent.includes("talent 65"), talent);
  await p.evaluate(() => scrollTo(0, 0));

  // ── valider et lier ──────────────────────────────────────────────
  if (Deno.args.includes("--photo-coin")) {
    await p.screenshot({ path: "/tmp/coin-depart.png", fullPage: true });
  }
  const liste = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-cds__signale")].map((b) => b.textContent)
  );
  ok(
    "la liste montre qui n'est pas validé, pas les autres",
    liste.length === 1 &&
      liste[0].includes("Erin Kavanagh") && liste[0].includes("u12"),
    liste,
  );
  await p.click(".wm-cds__signale");
  await p.waitForTimeout(700);
  const rempli = await p.evaluate(() => {
    const champs = Object.fromEntries(
      [...document.querySelectorAll(".wm-cds-valider__fiche .wm-cds__champ")].map((l) => [
        l.querySelector(".wm-cds__etiquette")?.firstChild?.textContent?.trim(),
        l.querySelector("input,select")?.value ?? "",
      ]),
    );
    return {
      champs,
      courriel: document.querySelector('.wm-cds-valider__fiche input[type="email"]') !== null,
      alerte: document.querySelector(".wm-cds__alerte:not([data-wm-nom-garde])")?.textContent ??
        "",
      bloque: document.querySelector(".wm-cds__principal")?.disabled,
      bulles: [...document.querySelectorAll(".wm-cds__bulle")].map((b) => b.textContent),
    };
  });
  ok(
    "le formulaire se remplit depuis le signalement et la fiche",
    rempli.champs["Pseudo"] === "Erin Kavanagh" && rempli.champs["Groupe"] === "doux" &&
      rempli.champs["Région d'origine"] === "Alola" &&
      rempli.champs["Ville"] === "Port-Amarée" &&
      rempli.champs["N° de l'immeuble"] === "1007" && rempli.champs["Appartement n°"] === "7" &&
      rempli.champs["Ville du métier"] === "Port-Amarée",
    rempli.champs,
  );
  ok(
    "UN NOM GARDÉ POUR QUELQU'UN D'AUTRE SE DIT À LA VALIDATION",
    (await p.textContent("[data-wm-nom-garde]:not([hidden])")).startsWith(
      "Le nom Kavanagh est gardé pour ana.",
    ),
  );
  ok(
    "UN NUMÉRO PRIS BLOQUE LA VALIDATION, et dit par qui",
    rempli.alerte.includes("Ozias") &&
      rempli.bloque === true,
    rempli,
  );
  ok(
    "L'ADRESSE DES AUTRES COMPTES EST REPRISE : aucune case à taper",
    !rempli.courriel &&
      rempli.bulles.some((b) => b.includes("Ozias")),
    rempli,
  );
  //  « C'est la personne qui a rempli le champ pour Goinfrex » — 29 déc.
  const STARTER = ".wm-cds__starter input";
  const leStarter = () =>
    p.evaluate(() => {
      const c = document.querySelector(".wm-cds__starter");
      const t = c.nextElementSibling;
      return {
        nom: c.querySelector("input").value,
        dit: c.querySelector(".wm-cds__note").textContent,
        talent: t.offsetHeight > 0 ? t.querySelector("option:checked")?.textContent : null,
        pied: document.querySelector(".wm-cds__pied .wm-cds__note").textContent,
      };
    });
  const tape = await leStarter();
  ok(
    "UN POKÉMON TAPÉ À LA MAIN EST RECONNU, avec son talent",
    tape.nom === "Goinfrex" &&
      tape.dit.includes("446") && tape.talent === "Ramassage",
    tape,
  );
  if (Deno.args.includes("--photo-coin")) {
    await p.locator(".wm-cds-valider__fiche").screenshot({ path: "/tmp/coin-starter.png" });
  }
  await p.fill(STARTER, "Goinfre");
  const mal = await leStarter();
  ok(
    "un nom inconnu se dit et bloque",
    mal.dit.includes("pas reconnu") && mal.talent === null &&
      mal.pied.includes("Pokémon de départ reconnu"),
    mal,
  );
  await p.fill(STARTER, "Évoli");
  const autre = await leStarter();
  ok(
    "LE STAFF PEUT LE CHANGER : l'espèce et le talent suivent",
    autre.dit.includes("133") &&
      autre.talent !== "Ramassage",
    autre,
  );
  await p.fill(STARTER, "goinfrex");
  await p.check(".wm-cds__alerte input[type=checkbox]");
  await p.waitForTimeout(80);
  //  SON RÔLE (0201) : facultatif, une place de PNJ ne se propose pas.
  const options = await p.evaluate(() =>
    [...document.querySelectorAll("select")]
      .map((m) => [...m.options].map((o) => o.textContent))
      .find((l) => l[0] === "Aucun rôle") ?? []
  );
  ok(
    "VALIDER PROPOSE UN RÔLE, facultatif, sans les places de PNJ",
    options.join() === "Aucun rôle,Lieutenants · Lieutenant Premier",
    options,
  );
  await p.selectOption(
    ".wm-staff__panneau--valider select:has(option:text('Aucun rôle'))",
    "ombre:lieutenant-premier",
  );
  await p.click(".wm-cds__principal");
  await p.waitForTimeout(400);
  const parti = envois.find((e) => e.fonction === "valider_depuis_le_staff")?.p ?? null;
  const role = envois.find((e) => e.fonction === "role_tenir")?.p ?? null;
  ok(
    "LE RÔLE EST POSÉ APRÈS LA VALIDATION, joué, au nom du personnage et de son compte",
    role?.cle === "ombre:lieutenant-premier" && role?.etat === "joue" && role?.compte === 12 &&
      typeof role?.qui === "string" && role.qui !== "" &&
      envois.findIndex((e) => e.fonction === "role_tenir") >
        envois.findIndex((e) => e.fonction === "valider_depuis_le_staff"),
    role,
  );
  ok(
    "ce qui part : le compte, les autres comptes, « ils vivent ensemble », sans adresse",
    parti !== null && parti.forumUserId === 12 &&
      JSON.stringify(parti.autresComptes) === "[7]" &&
      parti.viventEnsemble === true && parti.appartement === "7" && !("courriel" in parti),
    parti,
  );
  ok(
    "le Pokémon part avec son numéro et son talent",
    parti?.starter === 446 && parti?.talentId > 0,
    parti,
  );
  const fini = await p.evaluate(() =>
    document.querySelector(".wm-cds__resultat")?.textContent ?? ""
  );
  ok(
    "la clé se montre à copier, avec le profil",
    fini.includes("396a") && fini.includes("Copier la clé") &&
      fini.includes("Ouvrir son profil"),
    fini,
  );

  ok("ce qui a été donné est dit", fini.includes("Donné : son Pokémon de départ"), fini);
  await p.fill("[data-wm-mot-du-staff]", "Bienvenue <b>toi</b> !");
  const carte = await p.evaluate(() => {
    const b = document.querySelector("[data-wm-apercu-du-message] .wm-bienvenue");
    return {
      classe: b?.className,
      mot: b?.querySelector(".wm-bienvenue__mot")?.textContent,
      large: b ? b.scrollWidth <= b.clientWidth + 1 : null,
    };
  });
  ok(
    "L'APERÇU DU MESSAGE : la couleur du groupe et le mot du staff, tel quel",
    carte.classe === "wm-bienvenue wm-bienvenue--doux" && carte.mot?.includes("<b>toi</b>") &&
      carte.large,
    carte,
  );
  if (Deno.args.includes("--photo-coin")) {
    await p.locator(".wm-cds__resultat").screenshot({ path: "/tmp/coin-message.png" });
  }

  // ── les missions ────────────────────────────────────────────────
  await onglet(p, "missions");
  await p.waitForTimeout(700);
  const suivi = await p.evaluate(() => ({
    pastille: document.querySelector(".wm-cds__ligne .wm-cds__pastille")?.textContent,
    aNous: [...document.querySelectorAll(".wm-cds__chiffre")].map((c) => c.textContent),
    combien: document.querySelector(".wm-cds__compte")?.textContent ?? "",
  }));
  ok(
    "LE DERNIER MESSAGE EST DU JOUEUR : c'est à nous",
    suivi.pastille === "À nous" &&
      suivi.aNous.some((t) => t.includes("À nous de répondre") && t.endsWith("1")),
    suivi,
  );
  ok("qui en a fait combien", suivi.combien.includes("3 finies"), suivi.combien);
  await p.click(".wm-cds__ligne button.button2");
  await p.waitForTimeout(300);
  ok(
    "« Confirmer finie » part avec le numéro",
    envois.some((e) => e.fonction === "mission_finie" && e.p?.id === 14 && e.p?.finie === true),
  );
  await p.selectOption(".wm-staff__panneau--missions select >> nth=0", "12");
  await p.fill('.wm-staff__panneau--missions input[placeholder^="Le titre"]', "La grotte");
  await p.click('.wm-staff__panneau--missions button:has-text("Copier le code à poster")');
  await p.waitForTimeout(300);
  const mission = envois.find((e) => e.fonction === "mission_enregistrer")?.p ?? null;
  ok(
    "une mission préparée part en brouillon, pour le bon joueur",
    mission?.pour === 12 &&
      mission?.titre === "La grotte",
    mission,
  );
  const titre = await p.evaluate(() =>
    document.querySelector(".wm-staff__panneau--missions .wm-cds__dit")?.textContent ?? ""
  );
  ok("on dit le titre à donner au sujet", titre.includes("[Mission] La grotte"), titre);

  // ── les rôles et les visages réservés (0201) ───────────────────
  await onglet(p, "roles");
  await p.waitForTimeout(400);
  const roles = await p.evaluate(() => {
    const pan = document.querySelector(".wm-staff__panneau--roles");
    return {
      options: [...(pan?.querySelector("select")?.options ?? [])].map((o) => o.textContent),
      lignes: [...(pan?.querySelectorAll(".wm-cds__ligne") ?? [])].map((l) => l.textContent),
    };
  });
  ok(
    "LES RÔLES : une place de PNJ ne se propose pas, et qui tient quoi se lit",
    roles.options.join() === "Lieutenants · Lieutenant Premier" &&
      roles.lignes.some((t) => t.includes("Lieutenant Premier") && t.includes("Plumtys")) &&
      roles.lignes.some((t) => t.includes("Paul Mescal") && t.includes("pour lune")),
    roles,
  );
  //  LA RECHERCHE INTUITIVE : « jak » sans majuscule propose Jake.
  const QUI = '.wm-staff__panneau--roles input[placeholder^="Tape"] >> nth=0';
  await p.fill(QUI, "jak");
  await p.waitForTimeout(80);
  const proposes = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__panneau--roles .wm-cds__proposition")]
      .map((b) => b.textContent)
  );
  ok(
    "« jak » propose Jake Dalziel, avec son compte",
    proposes.join() === "Jake Dalziel",
    proposes,
  );
  await p.press(QUI, "ArrowDown");
  await p.keyboard.press("Enter");
  await p.waitForTimeout(80);
  await p.click('.wm-staff__panneau--roles button:has-text("Enregistrer")');
  await p.waitForTimeout(300);
  const tenu = envois.findLast((e) => e.fonction === "role_tenir")?.p ?? null;
  ok(
    "UN NOM CHOISI AU CLAVIER part avec son compte",
    tenu?.cle === "ombre:lieutenant-premier" && tenu?.qui === "Jake Dalziel" &&
      tenu?.compte === 4 && tenu?.etat === "joue",
    tenu,
  );
  await p.fill('.wm-staff__panneau--roles input[placeholder="Florence Pugh"]', "Ana de Armas");
  await p.fill(
    '.wm-staff__panneau--roles input[placeholder^="Tape"] >> nth=1',
    "Erin Kavanagh",
  );
  await p.click('.wm-staff__panneau--roles button:has-text("Réserver")');
  await p.waitForTimeout(300);
  const garde = envois.find((e) => e.fonction === "visage_reserver")?.p ?? null;
  ok(
    "UN VISAGE SE RÉSERVE, sept jours par défaut, et un pseudo tapé part sans compte",
    garde?.faceclaim === "Ana de Armas" &&
      garde?.pour === "Erin Kavanagh" && garde?.jours === 7 && !("compte" in garde),
    garde,
  );
  const lever = '.wm-staff__panneau--roles .wm-cds__ligne:has-text("Paul Mescal") button';
  await p.click(lever);
  await p.waitForTimeout(80);
  const avant = envois.filter((e) => e.fonction === "visage_lever").length;
  await p.click(lever);
  await p.waitForTimeout(300);
  ok(
    "LEVER DEMANDE DEUX CLICS",
    avant === 0 &&
      envois.some((e) => e.fonction === "visage_lever" && e.p?.id === 8),
  );

  // ── réserver un prénom ou un nom (30 décembre) ──────────────────
  const NOMS = '.wm-staff__panneau--roles .wm-cds__bloc:has(h3:has-text("Réserver un prénom"))';
  await p.click(`${NOMS} button:has-text("Réserver")`);
  await p.waitForTimeout(80);
  ok(
    "SANS NOM NI PRÉNOM, on le dit et rien ne part",
    (await p.textContent(`${NOMS} .wm-cds__dit`)).includes("Écris un prénom") &&
      !envois.some((e) => e.fonction === "nom_reserver"),
  );
  await p.fill(`${NOMS} input[placeholder="Lune"]`, "Nora");
  await p.fill(`${NOMS} input[placeholder="Dalziel"]`, "Dalziel");
  const POUR = `${NOMS} input[placeholder^="Tape"]`;
  const listeDesNoms = () => p.locator(`${NOMS} .wm-cds__proposition`).allTextContents();
  await p.focus(POUR);
  await p.waitForTimeout(80);
  const ouverte = await listeDesNoms();
  await p.fill(POUR, "xa");
  await p.waitForTimeout(80);
  const deXa = await listeDesNoms();
  if (Deno.args.includes("--photo-coin")) {
    await p.locator(NOMS).screenshot({ path: "/tmp/coin-liste.png" });
  }
  await p.click(`${NOMS} .wm-cds__proposition`);
  await p.waitForTimeout(80);
  ok(
    "UN INSCRIT PAS ENCORE VALIDÉ SE TROUVE, et la liste s'ouvre dès le clic dans le champ",
    ouverte.length >= 3 && deXa.join() === "Xaden Dalziel" &&
      (await p.inputValue(POUR)) === "Xaden Dalziel" && (await listeDesNoms()).length === 0,
    { ouverte, deXa },
  );
  await p.fill(POUR, "ekko");
  await p.click(`${NOMS} button:has-text("Réserver")`);
  await p.waitForTimeout(300);
  const nomGarde = envois.find((e) => e.fonction === "nom_reserver")?.p ?? null;
  ok(
    "LE PRÉNOM ET LE NOM PARTENT ENSEMBLE, sept jours par défaut",
    nomGarde?.prenom === "Nora" && nomGarde?.famille === "Dalziel" &&
      nomGarde?.pour === "ekko" && nomGarde?.jours === 7,
    nomGarde,
  );
  const deLune = `${NOMS} .wm-cds__ligne:has-text("Lune")`;
  ok(
    "LA LISTE DIT LA SORTE, POUR QUI ET JUSQU'À QUAND",
    /Prénom : Lune\s*réservé pour ekko · jusqu'au 5 janvier · Discord/.test(
      await p.textContent(deLune),
    ),
    await p.textContent(deLune),
  );
  await p.click(`${deLune} button`);
  await p.click(`${deLune} button`);
  await p.waitForTimeout(300);
  ok(
    "un nom se lève en deux clics",
    envois.some((e) => e.fonction === "nom_lever" && e.p?.id === 12),
  );
  if (Deno.args.includes("--photo-coin")) {
    await p.locator(".wm-staff__panneau--roles").screenshot({ path: "/tmp/coin-noms.png" });
  }

  // ── en sombre, rien ne reste blanc (29 décembre) ────────────────
  //
  //  « Le coin du staff est en blanc pour certains endroits » : des
  //  teintes claires écrites en dur, qui ne se retournaient pas.
  const clairs = [];
  for (const cle of ["valider", "missions", "calendrier", "salon", "roles"]) {
    await onglet(p, cle);
    await p.waitForTimeout(250);
    clairs.push(
      ...(await p.evaluate((c) => {
        document.documentElement.classList.add("wm-sombre");
        document.body.classList.add("wm-sombre");
        const lum = (x) => {
          const m = x.match(/[\d.]+/g);
          if (m === null) return -1;
          const [r, g, b, a] = m.map(Number);
          if (a !== undefined && a < 0.3) return -1;
          return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        };
        const pan = document.querySelector(`.wm-staff__panneau--${c}`);
        return [...(pan?.querySelectorAll("*") ?? [])].filter((e) => {
          const r = e.getBoundingClientRect();
          //  LES CARRÉS DE LA LÉGENDE ont une couleur à dire : ils restent.
          return r.width > 16 && r.height > 16 &&
            lum(getComputedStyle(e).backgroundColor) > 0.7;
        }).map((e) =>
          `${c} : ${e.tagName.toLowerCase()}.${[...e.classList].join(".")} ${
            getComputedStyle(e).backgroundColor
          }`
        );
      }, cle)),
    );
    await p.evaluate(() => {
      document.documentElement.classList.remove("wm-sombre");
      document.body.classList.remove("wm-sombre");
    });
  }
  ok(
    "EN SOMBRE, AUCUN FOND CLAIR dans les outils du coin",
    clairs.length === 0,
    clairs.slice(0, 12),
  );

  // ── le calendrier ───────────────────────────────────────────────
  await onglet(p, "calendrier");
  await p.waitForTimeout(400);
  const puces = await p.evaluate(() =>
    [...document.querySelectorAll(".wm-staff__panneau--calendrier .wm-calendrier__puce")]
      .map((x) => x.textContent)
  );
  ok(
    "l'évent tient trois jours dans la grille",
    puces.length === 3 && puces[0] === "Concours",
    puces,
  );
  await p.click(".wm-staff__panneau--calendrier button.wm-calendrier__date >> nth=10");
  await p.waitForTimeout(80);
  await p.fill(".wm-staff__panneau--calendrier .wm-cds__champ input >> nth=0", "Évent du port");
  await p.click('.wm-staff__panneau--calendrier button:has-text("Enregistrer")');
  await p.waitForTimeout(300);
  const ev = envois.find((e) => e.fonction === "evenement_enregistrer")?.p ?? null;
  ok(
    "un jour cliqué devient la date de l'évent",
    ev?.titre === "Évent du port" &&
      /^\d{4}-\d{2}-\d{2}$/.test(ev?.du ?? "") && ev?.du === ev?.au,
    ev,
  );

  // ── le salon ────────────────────────────────────────────────────
  await onglet(p, "salon");
  await p.waitForTimeout(300);
  await p.click('.wm-staff__panneau--salon button:has-text("Modifier") >> nth=0');
  await p.fill(".wm-staff__panneau--salon .wm-cds__champ input >> nth=0", "Bavarder");
  await p.click('.wm-staff__panneau--salon button:has-text("Enregistrer")');
  await p.waitForTimeout(300);
  const salon = envois.find((e) => e.fonction === "salon_enregistrer")?.p ?? null;
  ok("un salon se renomme", salon?.id === 1 && salon?.nom === "Bavarder", salon);
  await p.fill(".wm-staff__panneau--salon textarea", "Le concours commence !");
  await p.click('.wm-staff__panneau--salon button:has-text("Publier")');
  await p.waitForTimeout(300);
  const annonce = envois.find((e) => e.fonction === "salon_annoncer")?.p ?? null;
  ok(
    "l'annonce part au nom du compte connecté",
    annonce?.forumUserId === 4 &&
      annonce?.texte === "Le concours commence !",
    annonce,
  );
  ok("aucune erreur dans la page", erreurs.length === 0, erreurs);
  if (Deno.args.includes("--photo-coin")) {
    await p.evaluate(() => {
      for (const d of document.querySelectorAll(".wm-cds__carte")) {
        d.open = d.id !== "guide-valider";
      }
    });
    await p.locator("#guide").screenshot({ path: "/tmp/coin-guide.png" });
    for (const cle of ["valider", "missions", "calendrier", "salon"]) {
      await onglet(p, cle);
      await p.waitForTimeout(300);
      await p.screenshot({ path: `/tmp/coin-${cle}.png`, fullPage: true });
    }
  }
  await p.close();
}

console.log("\n── le coin au téléphone ──");
{
  const { p, erreurs } = await monter(nav, {
    html: pageDuCoin(390),
    largeur: 390,
    reponses: REPONSES_DU_COIN,
    onglet: "calendrier",
    sujets: { "/t50-": { html: SIGNALEMENTS } },
  });
  await p.waitForTimeout(500);
  const deborde = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok("rien ne déborde à 390 px", deborde <= 0, deborde);
  ok("aucune erreur au téléphone", erreurs.length === 0, erreurs);
  await p.close();
}

console.log("\n── les évents de Rhode, pour les membres ──");
{
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>${lire("panneau-admin/jetons.css")}</style><style>${lire("css/wild-mystery.css")}</style>
</head><body id="modernbb">${SQUELETTE_AVANT}${
    lire("pages/evenements-de-rhode.html")
  }${SQUELETTE_APRES}</body></html>`;
  const { p, erreurs, envois } = await monter(nav, {
    html,
    laissez: false,
    reponses: REPONSES_DU_COIN,
  });
  await p.waitForTimeout(500);
  const vu = await p.evaluate(() => ({
    lien: document.querySelector(".wm-evenements__mois a.wm-calendrier__puce")?.getAttribute(
      "href",
    ),
    carte: document.querySelector(".wm-evenements__carte")?.textContent ?? "",
  }));
  ok("un évent du calendrier ouvre son sujet", vu.lien === "/t99-concours", vu);
  ok(
    "SANS COMPTE, LE CALENDRIER SE LIT : aucun jeton envoyé",
    envois.filter((e) => e.fonction === "les_evenements").every((e) =>
      !(e.auth ?? "").includes("jeton-du-staff")
    ) &&
      envois.some((e) => e.fonction === "les_evenements"),
    envois,
  );
  ok("aucune erreur sur la page des évents", erreurs.length === 0, erreurs);
  await p.close();
}

if (Deno.args.includes("--photo-fiche")) {
  const suivi = {
    palier: 1,
    vers: 2,
    auPlusTot: "2027-02-14T10:00:00+00:00",
    coupDePouce: "2027-08-14T10:00:00+00:00",
    objectifs: [
      ["Fouiller 4 fois", 4, 4],
      ["Attraper 6 espèces", 3, 6],
      ["Écrire 15 réponses", 12, 15],
      ["Croiser 5 espèces dans une même zone", 5, 5],
      ["Gagner 3 combats", 1, 3],
      ["Avoir 3 types différents en équipe", 2, 3],
      ["Finir 3 RP", 1, 3],
      ["Monter un Pokémon au niveau 20", 12, 20],
    ].map(([titre, vaut, seuil], i) => ({
      clef: `o${i}`,
      titre,
      genre: "commun",
      vaut,
      seuil,
      fait: vaut >= seuil,
    }))
      .concat(
        [1, 2].map((n) => ({
          clef: `m${n}`,
          titre: "M",
          genre: "mission",
          vaut: null,
          seuil: null,
          fait: n === 1,
        })),
      ),
  };
  for (const [largeur, sombre] of [[700, false], [700, true], [390, false]]) {
    const { p } = await monter(nav, {
      largeur,
      reponses: {
        medailles_a_decerner: vuDeBase(),
        missions_du_membre: suivi,
        badges_du_membre: {
          palier: 1,
          badges: [{ arene: "Arène Eau", obtenuLe: "2026-12-01T10:00:00+00:00" }, {
            arene: "Arène Feu",
            obtenuLe: null,
          }],
        },
      },
    });
    if (sombre) await p.evaluate(() => document.body.classList.add("wm-sombre"));
    await chercher(p, "win");
    for (const v of ["donner", "progres", "historique"]) {
      await volet(p, v);
      await p.locator(".wm-staff").screenshot({
        path: `/tmp/fiche-${v}-${largeur}${sombre ? "-sombre" : ""}.png`,
      });
    }
    await p.close();
  }
}

await nav.close();

console.log(
  "\n" +
    (fautes === 0 ? "panneau-staff : tout va bien." : `panneau-staff : ${fautes} faute(s).`),
);
if (fautes > 0) Deno.exit(1);
