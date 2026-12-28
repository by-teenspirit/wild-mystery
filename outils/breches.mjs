// ════════════════════════════════════════════════════════════════════
//  outils/breches.mjs — les brèches, ÉTEINTES PUIS ALLUMÉES (0180, V2)
//
//  « Tu peux les coder mais sans les rendre visibles / accessibles » —
//  27 décembre. Deux moitiés, donc :
//
//    · TEL QUE LIVRÉ, `data/breches.json` les éteint : pas un élément à
//      l'écran, pas un appel à la base, sur les quatre pages ;
//    · le même paquet avec `actives: true` : la zone, le message, la vie
//      de Rhode, la carte et le panneau du staff.
//
//  La base est simulée : ses réponses ont la forme de la 0180.
//  Lancé par `deno task breches`. `--captures <dossier>` écrit les images.
// ════════════════════════════════════════════════════════════════════
import { chromium } from "npm:playwright@1.56.0";
import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import process from "node:process";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (f) => readFileSync(R + f, "utf8");
const i = process.argv.indexOf("--captures");
const CAPTURES = i < 0 ? null : process.argv[i + 1];
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAD0lEQVR4nGP4z8DAxIAEAB0GAwMBHe4bAAAAAElFTkSuQmCC",
  "base64",
);
const BASE = "https://base-d-essai.test";
const DANS = (jours) => new Date(Date.now() + jours * 86400e3).toISOString();

let fautes = 0;
const ok = (quoi, vrai, detail = "") => {
  if (vrai) return console.log("  ok   " + quoi);
  fautes += 1;
  console.log("   ✗ " + quoi + (detail === "" ? "" : " — " + JSON.stringify(detail)));
};

const chemin = `<div class="sub-header"><div class="sub-header-path">
  <a class="nav" href="/forum"><span>Wild Mystery</span></a>
  <a class="nav" href="/f36-steppes-arides"><span>Steppes Arides</span></a></div></div>`;
const CORPS = {
  "/f36-steppes-arides": `${chemin}<div data-wm-forum="36"></div>
    <div class="forumbg"><ul class="topiclist topics"><li class="row">Un sujet</li></ul></div>`,
  "/f34-montagnes-embrumees": `<div data-wm-forum="34"></div>
    <div class="forumbg"><ul class="topiclist topics"><li class="row">Un sujet</li></ul></div>`,
  "/post": `<form action="/post" method="post" name="post"><div id="message-box">
    <div id="textarea_content"><textarea id="text_editor_textarea" name="message" rows="8">
    </textarea></div></div><input type="submit" name="post" value="Envoyer" /></form>`,
  "/": `<div class="forabg"><ul class="topiclist forums"><li class="row"><dl class="icon"><dt>
    <a class="forumtitle" href="/f12-pyrite">Pyrite</a></dt></dl></li></ul></div>
    <div class="forabg"><ul class="topiclist forums"><li class="row"><dl class="icon"><dt>
    <a class="forumtitle" href="/f9-foret-marecageuse">Forêt Marécageuse</a></dt></dl></li></ul></div>`,
  "/f106-gestion": `<div class="wm-staff" data-wm-staff></div>`,
};
const page = (corps, theme) =>
  `<!doctype html><html lang="fr" data-wm-theme="${theme}"><head><meta charset="utf-8">
<title>Wild Mystery</title><script>var _userdata = { session_logged_in: 1, user_id: 4,
  username: "Jake Dalziel" };</script>
<style>*,::before,::after{box-sizing:border-box}</style>
<style>${lire("panneau-admin/jetons.css")}</style><style>${lire("css/wild-mystery.css")}</style>
<style>html,body{margin:0}body{background:var(--wm-fond-page)}
#wrap{max-width:1200px;margin:0 auto;padding:16px}</style></head>
<body id="modernbb"><div class="headerbar"></div><div id="wrap"><div id="page-body">${corps}</div></div>
</body></html>`;

const OUVERTE = {
  region: "alola",
  zoneId: 36,
  ouverteLe: DANS(-3),
  fermeLe: DANS(4.1),
  prises: 1,
  attrapees: [10091, 10103],
};
const STAFF = (ouverte) => ({
  ouverte: ouverte
    ? { region: "alola", zoneId: 36, fermeLe: DANS(4), entrees: 5, joueurs: 3, captures: 2 }
    : null,
  prochaine: { region: "galar", le: "2027-01-10" },
});
const BREF = {
  releve_etat: { taches: [] },
  sujets_clos_a_ranger: [],
  membres_pour_le_staff: { membres: [], staff: [] },
  evenements_du_membre: [],
  vie_de_rhode: {
    lignes: [{
      quoi: "eclosion",
      quand: new Date(Date.now() - 60e3).toISOString(),
      pseudo: "Jake Dalziel",
      avatar: null,
      especeId: 191,
      espece: "Tournegrin",
      sujetId: 1028,
    }],
  },
};

const nav = await ouvrirChromium(chromium);
async function monter(adresse, o = {}) {
  const { actives = null, breche = OUVERTE, largeur = 1280, theme = "clair" } = o;
  const ctx = await nav.newContext({ viewport: { width: largeur, height: 1000 } });
  const p = await ctx.newPage();
  const appels = [], fichiers = [], erreurs = [];
  let ouverte = o.staffOuverte ?? false;
  p.on("pageerror", (e) => erreurs.push(e.message));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    const json = (x, status = 200) =>
      r.fulfill({ status, contentType: "application/json", body: JSON.stringify(x) });
    const rpc = /\/rpc\/(\w+)$/.exec(u.pathname)?.[1];
    if (rpc !== undefined) {
      const q = JSON.parse(r.request().postData() ?? "{}").p ?? null;
      appels.push({ rpc, q });
      if (rpc === "breche_ouverte") return json(breche);
      if (rpc === "breches_du_staff") return json(STAFF(ouverte));
      if (rpc === "ouvrir_une_breche" || rpc === "fermer_la_breche") {
        if (o.refus) return json({ code: "P0001", message: o.refus }, 400);
        ouverte = rpc === "ouvrir_une_breche";
        return json(STAFF(ouverte));
      }
      return json(BREF[rpc] ?? null);
    }
    if (u.pathname === "/js/wild-mystery.js") {
      return r.fulfill({ contentType: "text/javascript", body: lire("js/wild-mystery.js") });
    }
    if (u.pathname.endsWith(".js")) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u.pathname === "/data/supabase.json") {
      return json({ url: BASE, clePubliable: "cle-publiable-d-essai" });
    }
    if (u.pathname.startsWith("/data/")) {
      fichiers.push(u.pathname.slice(6));
      try {
        const x = JSON.parse(lire(u.pathname.slice(1)));
        if (u.pathname === "/data/breches.json" && actives !== null) x.actives = actives;
        return json(x);
      } catch {
        return r.fulfill({ status: 404, body: "" });
      }
    }
    if (/\.(png|jpg|webp|gif)$/.test(u.pathname)) {
      try {
        return r.fulfill({
          contentType: u.pathname.endsWith("jpg") ? "image/jpeg" : "image/png",
          body: readFileSync(R + u.pathname.slice(1)),
        });
      } catch {
        return r.fulfill({ contentType: "image/png", body: PIXEL });
      }
    }
    return r.fulfill({
      contentType: "text/html; charset=utf-8",
      body: page(CORPS[u.pathname] ?? "", theme),
    });
  });
  await p.goto("http://wild-mystery.test/");
  await p.evaluate((theme) => {
    localStorage.setItem(
      "wm.carnet.laissez",
      JSON.stringify({ jeton: "le-jeton", rafraichir: "r", expireLe: 4e12 }),
    );
    localStorage.setItem("wm.theme", theme);
  }, theme);
  appels.length = fichiers.length = 0;
  if (adresse !== "/") await p.goto("http://wild-mystery.test" + adresse);
  await p.evaluate((t) => document.documentElement.setAttribute("data-wm-theme", t), theme);
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForTimeout(900);
  return { p, ctx, appels, fichiers, erreurs };
}
const PAGES = [
  "/f36-steppes-arides",
  "/post?f=36&mode=newtopic#breche",
  "/",
  "/f106-gestion",
];
const TRACES = '[class*="breche"], [data-wm-choix="breche"], [data-wm-choix="sonder"]';
const photo = async (p, nom, sel) => {
  if (CAPTURES !== null) {
    await p.locator(sel).first().screenshot({ path: `${CAPTURES}/${nom}.png` });
  }
};
const deborde = (p) =>
  p.evaluate(() =>
    //  LES NÔTRES SEULEMENT : la mascotte de « Qui est en ligne »
    //  dépasse dans ce décor, brèche ou pas.
    [...document.querySelectorAll('[class*="wm-breche"]')].some((e) =>
      e.getBoundingClientRect().right > innerWidth + 0.5
    )
  );

console.log("\n── TEL QUE LIVRÉ : éteintes ──");
ok("`data/breches.json` les éteint", JSON.parse(lire("data/breches.json")).actives === false);
for (const a of PAGES) {
  const m = await monter(a);
  const mot = await m.p.evaluate(() => /br[èe]che/i.test(document.body.innerText));
  const traces = await m.p.locator(TRACES).count();
  ok(`${a} : rien à l'écran`, !mot && traces === 0, { mot, traces });
  ok(
    `${a} : rien demandé à la base`,
    m.appels.every((x) => !/breche/.test(x.rpc)) && !m.fichiers.includes("hors-nature.json"),
    [m.appels, m.fichiers],
  );
  ok(`${a} : aucune erreur`, m.erreurs.length === 0, m.erreurs);
  //  LE DÉCOR D'ABORD : « rien à l'écran » ne vaut que si l'hôte y est.
  const hotes = { "/": ".wm-carte, .wm-carte__dessin", "/f106-gestion": ".wm-staff__releve" }[a];
  if (hotes !== undefined) {
    ok(`${a} : et la page est bien montée`, await m.p.locator(hotes).count() >= (a === "/" ? 2 : 1));
  }
  if (a.startsWith("/post")) {
    ok(`${a} : et la barre est là`, await m.p.locator(".wm-barre").count() === 1);
  }
  await m.ctx.close();
}

console.log("\n── ALLUMÉES : la zone ──");
{
  const m = await monter("/f36-steppes-arides", { actives: true });
  const v = await m.p.evaluate(() => {
    const b = document.querySelector(".wm-breche");
    if (b === null) return null;
    return {
      titre: b.querySelector("h2").textContent,
      reste: b.querySelector(".wm-breche__surtitre").textContent,
      lien: b.querySelector("a").getAttribute("href"),
      dit: b.querySelector(".wm-breche__entrer p").textContent,
      formes: b.querySelectorAll(".wm-breche__forme").length,
      eues: [...b.querySelectorAll(".wm-breche__forme")].filter((f) =>
        f.textContent.endsWith("attrapé")
      ).length,
      compte: b.querySelector(".wm-breche__sortent p").textContent,
      avant: b.compareDocumentPosition(document.querySelector("ul.topics")) === 4,
      sprite: Math.max(
        ...[...b.querySelectorAll(".wm-breche__image img")].map((x) => x.offsetHeight),
      ),
    };
  });
  ok("le bloc est au-dessus des sujets", v?.avant === true, v);
  ok("il nomme la région", v?.titre === "Une brèche vers Alola", v);
  ok("il dit le temps qui reste", /4 jours/.test(v?.reste ?? ""), v?.reste);
  ok("le bouton ouvre un nouveau sujet ici", v?.lien === "/post?f=36&mode=newtopic#breche", v);
  ok("il dit les entrées restantes", v?.dit === "Il te reste 2 entrées sur 3", v?.dit);
  ok(
    "dix-huit formes, deux attrapées",
    v?.formes === 18 && v.eues === 2 && v.compte === "2 attrapés sur 18",
    v,
  );
  ok("les sprites tiennent dans 76 px", v?.sprite > 10 && v.sprite <= 76, v?.sprite);
  ok(
    "son compte est demandé",
    m.appels.find((x) => x.rpc === "breche_ouverte")?.q?.forumUserId === 4,
    m.appels,
  );
  ok("aucune erreur", m.erreurs.length === 0, m.erreurs);
  await photo(m.p, "zone-clair", ".wm-breche");
  await m.ctx.close();

  const fini = await monter("/f36-steppes-arides", {
    actives: true,
    breche: { ...OUVERTE, prises: 3 },
  });
  ok(
    "toutes ses entrées prises : plus de bouton",
    await fini.p.locator(".wm-breche a").count() === 0 &&
      /toutes tes entrées/.test(await fini.p.locator(".wm-breche__entrer").innerText()),
  );
  await fini.ctx.close();
  for (
    const [quoi, adresse, breche] of [
      ["une autre zone", "/f34-montagnes-embrumees", OUVERTE],
      ["aucune brèche ouverte", "/f36-steppes-arides", null],
    ]
  ) {
    const n = await monter(adresse, { actives: true, breche });
    ok(`${quoi} : rien`, await n.p.locator(TRACES).count() === 0 && n.erreurs.length === 0);
    await n.ctx.close();
  }
  for (const [largeur, theme] of [[390, "clair"], [390, "sombre"], [1280, "sombre"]]) {
    const t = await monter("/f36-steppes-arides", { actives: true, largeur, theme });
    ok(`${largeur} px, ${theme} : rien ne déborde`, !(await deborde(t.p)));
    await photo(t.p, `zone-${theme}-${largeur}`, ".wm-breche");
    await t.ctx.close();
  }
}

console.log("\n── ALLUMÉES : le message ──");
{
  const m = await monter("/post?f=36&mode=newtopic#breche", { actives: true });
  const lu = () =>
    m.p.evaluate(() => ({
      coche: document.querySelector(".wm-barre input:checked, .wm-barre [aria-checked='true']")
        ?.closest("label, button")?.textContent?.trim() ?? null,
      barre: document.querySelector(".wm-barre")?.innerText ?? null,
    }));
  const v = await lu();
  ok("le choix existe", v.barre?.includes("Entrer dans la brèche"), v);
  ok("venu du bouton, il est déjà pris", v.barre?.includes("région Alola sortira"), v);
  await photo(m.p, "message", ".wm-barre");
  await m.p.fill("textarea", "La lumière tombe entre deux pierres.");
  const envoye = await m.p.evaluate(() => {
    const f = document.querySelector("form");
    f.addEventListener("submit", (e) => e.preventDefault());
    f.querySelector('[name="post"]').click();
    return document.querySelector("textarea").value;
  });
  ok("le message part avec l'action", envoye.includes("[[WM-ACTION:breche]]"), envoye);
  ok("aucune erreur", m.erreurs.length === 0, m.erreurs);
  await m.ctx.close();
  const sans = await monter("/post?f=36&mode=newtopic", { actives: true });
  const t = await sans.p.locator(".wm-barre").innerText();
  ok(
    "sans venir du bouton, il est proposé sans être pris",
    t.includes("Entrer dans la brèche") && !t.includes("région Alola sortira"),
    t,
  );
  await sans.p.getByText("Fouiller la brèche").click();
  await sans.p.fill("textarea", "Je glisse la main dans la faille.");
  const fouille = await sans.p.evaluate(() => {
    const f = document.querySelector("form");
    f.addEventListener("submit", (e) => e.preventDefault());
    f.querySelector('[name="post"]').click();
    return document.querySelector("textarea").value;
  });
  ok("on peut fouiller la brèche", fouille.includes("[[WM-ACTION:sonder]]"), fouille);
  await photo(sans.p, "fouiller", ".wm-barre");
  await sans.ctx.close();
}

console.log("\n── ALLUMÉES : l'accueil ──");
for (const [largeur, theme] of [[1280, "clair"], [390, "sombre"]]) {
  const m = await monter("/", { actives: true, largeur, theme });
  await m.p.waitForTimeout(400);
  const v = await m.p.evaluate(() => {
    const c = document.querySelector(".wm-carte__breche");
    const r = c?.getBoundingClientRect(), s = c?.closest("svg").getBoundingClientRect();
    return {
      annonce: document.querySelector(".wm-breche-annonce")?.innerText ?? null,
      lien: document.querySelector(".wm-breche-annonce a")?.getAttribute("href"),
      carte: c?.getAttribute("href") ?? null,
      dedans: r !== undefined && r.top >= s.top && r.bottom <= s.bottom && r.left >= s.left,
      deux: document.querySelectorAll(".wm-carte__breche, .wm-breche-annonce").length,
      avantLaCarte: document.querySelector(".wm-breche-annonce")?.nextElementSibling?.classList.contains("wm-carte") === true,
    };
  });
  //  AU-DESSUS DE LA CARTE depuis le 28 décembre : « La vie de Rhode » a
  //  quitté l'accueil pour le fil du salon.
  ok(`${largeur} : l'accueil l'annonce au-dessus de la carte`, v.annonce?.includes("Steppes Arides") && v.avantLaCarte, v);
  ok(`${largeur} : la faille est sur la carte, une fois`, v.dedans && v.deux === 2, v);
  ok(`${largeur} : les deux mènent à la zone`, v.lien === "/f36-" && v.carte === "/f36-", v);
  ok(`${largeur} : rien ne déborde, aucune erreur`, !(await deborde(m.p)) && !m.erreurs.length, m.erreurs);
  await photo(m.p, `accueil-${largeur}`, ".wm-breche-annonce");
  await photo(m.p, `carte-${largeur}`, ".wm-carte");
  await m.ctx.close();
}

console.log("\n── ALLUMÉES : le staff ──");
{
  const m = await monter("/f106-gestion", { actives: true });
  const bloc = m.p.locator(".wm-staff__breches");
  ok("la prochaine est annoncée", /dimanche 10 janvier, vers Galar/.test(await bloc.innerText()), await bloc.innerText());
  await photo(m.p, "staff", ".wm-staff__breches");
  await m.p.selectOption("#wm-staff-breche-region", "hisui");
  await m.p.selectOption("#wm-staff-breche-zone", "34");
  await m.p.click(".wm-staff__breche-ouvrir");
  await m.p.waitForTimeout(200);
  const q = m.appels.find((x) => x.rpc === "ouvrir_une_breche")?.q;
  ok("il ouvre ce qui est choisi", q?.region === "hisui" && q.zoneId === 34 && q.jours === 7, q);
  ok("puis dit ce qui s'y passe", /Entrées : 5, personnages : 3, captures : 2/.test(await bloc.innerText()), await bloc.innerText());
  ok("et cache le formulaire", !(await m.p.locator(".wm-staff__breche-forme").isVisible()));
  await m.p.click(".wm-staff__breche-fermer");
  await m.p.waitForTimeout(200);
  ok("il ferme", m.appels.some((x) => x.rpc === "fermer_la_breche"));
  ok("aucune erreur", m.erreurs.length === 0, m.erreurs);
  await m.ctx.close();
  const r = await monter("/f106-gestion", { actives: true, refus: "BRECHE_DEJA_OUVERTE" });
  await r.p.click(".wm-staff__breche-ouvrir");
  await r.p.waitForTimeout(200);
  ok("un refus se lit", /déjà ouverte/.test(await r.p.locator(".wm-staff__breches").innerText()));
  await r.ctx.close();
}

await nav.close();
console.log(fautes === 0 ? "\nTout tient.\n" : `\n${fautes} défaut(s).\n`);
process.exit(fautes === 0 ? 0 : 1);
