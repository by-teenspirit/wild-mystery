// ════════════════════════════════════════════════════════════════════
//  outils/demandes-de-rp.mjs — t311, le tableau des demandes de RP
//
//  « Ils choisissent : rp capture/combat/normal. Ils répondent s'ils ont
//  une idée de contexte ou non. On voit depuis combien de temps est la
//  demande. Si la personne a trouvé ou souhaite retirer son message,
//  elle a juste à cliquer. » — 23 décembre 2026.
//
//  Monte le gabarit LIVRÉ (`.min.html`) dans un vrai premier message, la
//  vraie feuille, le module par `js/harnais-sommaire.js`, et la réponse
//  rapide. Mesure ce qu'on voit, ce que les boutons demandent à la base,
//  et ce que le formulaire écrit — relu par la grammaire de la relève.
//
//  Lancé par `deno task demandes-de-rp`. `--photo` garde des aperçus.
// ════════════════════════════════════════════════════════════════════
import { chromium } from "npm:playwright@1.56.0";
import { readFileSync } from "node:fs";
import { ouvrirChromium } from "./chromium.mjs";
import { lireLaDemande } from "../src/domaine/demandes-de-rp.ts";
import { sujetsDeDemandesDepuis } from "../src/adaptateurs/faune/demandes-de-rp.ts";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");
const GABARIT = lire("templates/demander-un-rp.a-coller.min.html");
const PHOTO = Deno.args.includes("--photo");
const MAINTENANT = Date.parse("2026-12-23T12:00:00Z");
const JAKE = 4;

const demande = (messageId, plus) => ({
  messageId,
  quoi: "partenaire",
  type: "capture",
  contexte: false,
  idee: "",
  pseudo: "Erin Kavanagh",
  forumUserId: 12,
  avatar: null,
  deposeLe: "2026-12-23T07:00:00Z",
  trouve: false,
  rpSujetId: null,
  rpTitre: "",
  rpLieu: "",
  ...plus,
});

const LONGUE = "Jake traque un Lokhlass blessé le long du Fleuve Paisible depuis trois nuits. " +
  "Il lui faudrait quelqu'un qui connaisse le courant, ou qui veuille le même Pokémon. ".repeat(4);

const TABLEAU = [
  demande(4601, {
    pseudo: "Jake Dalziel",
    forumUserId: JAKE,
    contexte: true,
    idee: LONGUE,
    avatar: "/avatar-jake.png",
    deposeLe: "2026-12-21T09:00:00Z",
  }),
  demande(4602, { type: "combat" }),
  demande(4603, { pseudo: "Winnifred Sinclair", forumUserId: 13, type: "normal", trouve: true, deposeLe: "2026-12-17T10:00:00Z" }),
  demande(4604, {
    quoi: "libre",
    type: "normal",
    pseudo: "Xaden Dalziel",
    forumUserId: 14,
    rpSujetId: 1050,
    rpTitre: "La foire aux néons",
    rpLieu: "Samaragd",
    deposeLe: "2026-12-22T11:00:00Z",
  }),
  demande(4605, {
    quoi: "libre",
    pseudo: "Jake Dalziel",
    forumUserId: JAKE,
    rpSujetId: 1051,
    rpTitre: "Brume sur les Montagnes",
    rpLieu: "Montagnes Embrumées",
  }),
];

const post = (id, u, nom, corps) => `
  <div id="p${id}" class="post"><div class="postprofile"><div class="postprofile-name"><a href="/u${u}">${nom}</a></div></div>
  <div class="postbody"><div class="content">${corps}</div></div></div>`;

const page = (reponseRapide) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0}</style>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>body{background:var(--wm-fond-page)}</style></head>
<body id="modernbb"><div id="page-body">
${post(4589, 1, "Callista", GABARIT)}
${post(4602, 12, "Erin Kavanagh", "Je cherche un partenaire pour un RP combat.<br><br>[[WM-PARTENAIRE:partenaire,combat,0,,]]")}
${reponseRapide ? `<form id="quick_reply" name="post"><textarea id="text_editor_textarea" name="message" rows="6" cols="60"></textarea></form>` : ""}
</div></body></html>`;

const SUJET_LIBRE = `<!doctype html><html><head><title>La foire aux néons</title></head><body>
<nav class="wm-sujet__ariane"><a href="/c7-les-villes">Les Villes</a><a href="/f14-samaragd">Samaragd</a></nav>
<h1 class="wm-sujet__titre">La foire aux néons</h1></body></html>`;

let passes = 0;
const soucis = [];
function ok(quoi, vrai, detail) {
  if (vrai) {
    passes += 1;
    console.log(`  ok   ${quoi}`);
  } else {
    soucis.push(quoi);
    console.log(`   x   ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  }
}

const nav = await ouvrirChromium(chromium);

async function monter(
  { moi = JAKE, tableau = TABLEAU, reponseRapide = true, large = 1000, sombre = false, gesteOk = true } = {},
) {
  const p = await nav.newPage({ viewport: { width: large, height: 900 } });
  const erreurs = [];
  p.on("pageerror", (e) => erreurs.push(e.message));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.pathname.startsWith("/t1050")) {
      return r.fulfill({ contentType: "text/html; charset=utf-8", body: SUJET_LIBRE });
    }
    if (/\.(png|jpe?g|gif)$/.test(u.pathname)) {
      return r.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#8b4725"/></svg>',
      });
    }
    if (r.request().resourceType() === "document") {
      return r.fulfill({ contentType: "text/html; charset=utf-8", body: page(reponseRapide) });
    }
    return r.abort();
  });
  await p.goto("http://forum.test/t311-demander-un-rp");
  if (sombre) await p.evaluate(() => document.body.classList.add("wm-sombre"));
  await p.addScriptTag({ content: lire("js/harnais-sommaire.js") });
  await p.evaluate((ok) => {
    globalThis.gestes = [];
    globalThis.wmGeste = (messageId, geste) => {
      globalThis.gestes.push({ messageId, geste });
      return Promise.resolve(ok);
    };
    globalThis.wmLireLeSujet = async (id) => {
      const r = await fetch(`/t${id}-`);
      const doc = new DOMParser().parseFromString(await r.text(), "text/html");
      const ariane = [...doc.querySelectorAll('.wm-sujet__ariane a[href^="/f"]')];
      return {
        titre: doc.querySelector(".wm-sujet__titre").textContent.trim(),
        lieu: ariane[ariane.length - 1].textContent.trim(),
        adresse: `/t${id}-la-foire-aux-neons`,
      };
    };
  }, gesteOk);
  const pose = await p.evaluate(
    ([b, moi, t]) => globalThis.wmPoserLesDemandes(b, moi, t, "https://i.servimg.com/u/f12/jake.jpg"),
    [tableau, moi, MAINTENANT],
  );
  await p.waitForTimeout(150);
  return { p, erreurs, pose };
}

const vuDuTableau = (p) =>
  p.evaluate(() => {
    const cartes = (sel) =>
      [...document.querySelectorAll(`${sel} .wm-demandes-rp__carte`)].map((c) => ({
        id: Number(c.dataset.wmDemande),
        nom: c.querySelector(".wm-demandes-rp__nom")?.textContent,
        depuis: c.querySelector(".wm-demandes-rp__depuis")?.textContent,
        type: c.querySelector(".wm-demandes-rp__type")?.textContent,
        boutons: [...c.querySelectorAll(".wm-demandes-rp__bouton")].map((b) => b.textContent),
        lien: c.querySelector(".wm-demandes-rp__lien")?.getAttribute("href") ?? null,
        trouvee: c.classList.contains("wm-demandes-rp__carte--trouvee"),
        img: c.querySelector("img.wm-demandes-rp__avatar") !== null,
        initiales: c.querySelector(".wm-demandes-rp__avatar--initiales")?.textContent ?? null,
      }));
    const parties = [...document.querySelectorAll(".wm-demandes-rp__partie")];
    return {
      filtres: [...document.querySelectorAll(".wm-demandes-rp__filtre")].map((b) => b.textContent),
      titres: parties.map((s) => s.querySelector(".wm-demandes-rp__titre").textContent),
      partenaires: parties[0] ? cartes(".wm-demandes-rp__partie:nth-of-type(1)") : [],
      libres: parties[1] ? cartes(".wm-demandes-rp__partie:nth-of-type(2)") : [],
      deposer: document.querySelector(".wm-demandes-rp__deposer")?.getAttribute("href") ?? null,
      charge: !(document.querySelector("[data-wm-demandes-rp]")?.textContent ?? "").includes("se charge"),
    };
  });

console.log("\n── le tableau ──");
{
  const { p, erreurs, pose } = await monter();
  const v = await vuDuTableau(p);
  ok("LE TABLEAU SE POSE À LA PLACE DE LA PHRASE D'ATTENTE", pose && v.charge, v);
  ok(
    "les filtres comptent par type",
    JSON.stringify(v.filtres) === JSON.stringify(["Tout5", "Capture2", "Combat1", "Normal2"]),
    v.filtres,
  );
  ok(
    "DEUX PARTIES, avec leur nombre",
    v.titres[0] === "Cherchent un partenaire3 demandes" && v.titres[1] === "RP libres à rejoindre2 sujets",
    v.titres,
  );
  const jake = v.partenaires.find((c) => c.id === 4601);
  ok("ON VOIT DEPUIS COMBIEN DE TEMPS", jake?.depuis === "il y a 2 jours" && v.partenaires[1].depuis === "il y a 5 heures", v.partenaires);
  ok(
    "SA PROPRE DEMANDE A « J'AI TROUVÉ » ET « RETIRER »",
    JSON.stringify(jake?.boutons) === JSON.stringify(["J'ai trouvé", "Retirer"]),
    jake,
  );
  const erin = v.partenaires.find((c) => c.id === 4602);
  ok(
    "CELLE D'UN AUTRE SE RÉPOND, en citant sa demande",
    erin?.boutons.length === 0 && erin?.lien === "/post?p=4602&mode=quote",
    erin,
  );
  ok("une demande trouvée est pâlie et le dit", v.partenaires.find((c) => c.id === 4603)?.trouvee === true);
  ok("l'avatar s'affiche, et sans avatar ce sont les initiales", jake?.img && erin?.initiales === "EK", { jake, erin });
  const xaden = v.libres.find((c) => c.id === 4604);
  ok("UN RP LIBRE SE REJOINT PAR SON SUJET", xaden?.lien === "/t1050-", xaden);
  ok(
    "LE SIEN NE SE RETIRE QUE",
    JSON.stringify(v.libres.find((c) => c.id === 4605)?.boutons) === JSON.stringify(["Retirer"]),
    v.libres,
  );
  ok("le bouton de dépôt mène au formulaire", v.deposer === "#wm-demandes-rp-formulaire", v.deposer);

  const forme = await p.evaluate(() => {
    const [a, b] = [...document.querySelectorAll(".wm-demandes-rp__partie:nth-of-type(1) .wm-demandes-rp__carte")]
      .map((c) => c.getBoundingClientRect());
    const av = document.querySelector(".wm-demandes-rp__avatar");
    const r = av.getBoundingClientRect();
    const fond = (s) => getComputedStyle(document.querySelector(s)).backgroundColor;
    return {
      coteACote: Math.abs(a.top - b.top) < 1 && b.left > a.right,
      rond: Math.round(r.width) === 40 && Math.round(r.height) === 40 &&
        getComputedStyle(av).borderRadius === "50%",
      fonds: [".wm-demandes-rp__type--capture", ".wm-demandes-rp__type--combat", ".wm-demandes-rp__type--normal"]
        .map(fond),
    };
  });
  ok("LES CARTES SE RANGENT CÔTE À CÔTE au bureau", forme.coteACote, forme);
  ok("l'avatar est un rond de 40", forme.rond, forme);
  ok(
    "CHAQUE TYPE A SA COULEUR",
    new Set(forme.fonds).size === 3 && !forme.fonds.includes("rgba(0, 0, 0, 0)"),
    forme.fonds,
  );
  const idee = await p.evaluate(() => {
    const e = document.querySelector('[data-wm-demande="4601"] .wm-demandes-rp__idee');
    const h = e.getBoundingClientRect().height;
    document.querySelector('[data-wm-demande="4601"] .wm-demandes-rp__plus').click();
    return { avant: h, apres: e.getBoundingClientRect().height };
  });
  ok("UNE IDÉE LONGUE SE REPLIE, ET SE DÉPLIE D'UN CLIC", idee.apres > idee.avant + 20, idee);

  await p.click('.wm-demandes-rp__filtre[data-wm-filtre="combat"]');
  const filtre = await vuDuTableau(p);
  ok(
    "« COMBAT » NE MONTRE QUE LES COMBATS",
    filtre.partenaires.map((c) => c.id).join() === "4602" && filtre.libres.length === 0,
    filtre,
  );
  await p.click('.wm-demandes-rp__filtre[data-wm-filtre="tout"]');

  await p.click('[data-wm-demande="4601"] [data-wm-geste="trouve"]');
  await p.waitForTimeout(100);
  const apresTrouve = await vuDuTableau(p);
  ok(
    "« J'AI TROUVÉ » DEMANDE LE GESTE, ET LA CARTE RESTE PÂLIE",
    apresTrouve.partenaires.find((c) => c.id === 4601)?.trouvee === true &&
      apresTrouve.partenaires.find((c) => c.id === 4601)?.boutons.length === 0,
    apresTrouve.partenaires,
  );
  await p.click('[data-wm-demande="4605"] [data-wm-geste="retire"]');
  await p.waitForTimeout(100);
  const apresRetrait = await vuDuTableau(p);
  const gestes = await p.evaluate(() => globalThis.gestes);
  ok(
    "« RETIRER » ENLÈVE LA CARTE, ET LES COMPTES SUIVENT",
    !apresRetrait.libres.some((c) => c.id === 4605) && apresRetrait.titres[1] === "RP libres à rejoindre1 sujet" &&
      apresRetrait.filtres[0] === "Tout4",
    apresRetrait,
  );
  ok(
    "la base a reçu exactement les deux gestes",
    JSON.stringify(gestes) ===
      JSON.stringify([{ messageId: 4601, geste: "trouve" }, { messageId: 4605, geste: "retire" }]),
    gestes,
  );
  const marqueur = await p.evaluate(() => document.querySelector("#p4602 .content").innerText);
  ok("LE MARQUEUR D'UNE RÉPONSE NE S'AFFICHE PAS EN CLAIR", !marqueur.includes("WM-PARTENAIRE"), marqueur);
  ok("aucune erreur", erreurs.length === 0, erreurs);
  if (PHOTO) {
    const m = await monter();
    await m.p.screenshot({ path: `${R}apercu-demandes-de-rp.png`, fullPage: true });
    await m.p.close();
    console.log("photo : apercu-demandes-de-rp.png");
  }
  await p.close();
}

{
  const { p } = await monter({ gesteOk: false });
  await p.click('[data-wm-demande="4601"] [data-wm-geste="retire"]');
  await p.waitForTimeout(100);
  const v = await p.evaluate(() => ({
    reste: document.querySelector('[data-wm-demande="4601"]') !== null,
    dit: document.querySelector('[data-wm-demande="4601"] .wm-demandes-rp__dit')?.textContent,
    actifs: [...document.querySelectorAll('[data-wm-demande="4601"] button')].every((b) => !b.disabled),
  }));
  ok("UN GESTE REFUSÉ LAISSE LA CARTE, LE DIT, ET RÉACTIVE LES BOUTONS", v.reste && /carnet/.test(v.dit) && v.actifs, v);
  await p.close();
}

{
  const { p } = await monter({ moi: null, reponseRapide: false });
  const v = await vuDuTableau(p);
  const form = await p.evaluate(() => document.getElementById("wm-demandes-rp-formulaire") !== null);
  ok(
    "UN VISITEUR VOIT LE TABLEAU, SANS BOUTON NI FORMULAIRE",
    v.partenaires.length === 3 && v.partenaires.every((c) => c.boutons.length === 0) && !form && v.deposer === null,
    v,
  );
  await p.close();
}

{
  const { p } = await monter({ tableau: null });
  const dit = await p.evaluate(() => document.querySelector("[data-wm-demandes-rp]").textContent);
  ok("SI LA BASE NE RÉPOND PAS, LE TABLEAU LE DIT", /ne se charge pas/.test(dit), dit);
  await p.close();
}

console.log("\n── le formulaire ──");
{
  const { p, erreurs } = await monter();
  const place = await p.evaluate(() => {
    const f = document.getElementById("wm-demandes-rp-formulaire");
    return f !== null && f.nextElementSibling?.id === "quick_reply";
  });
  ok("LE FORMULAIRE SE POSE JUSTE AU-DESSUS DE LA RÉPONSE RAPIDE", place);
  const cache = await p.evaluate(() => document.querySelector(".wm-demandes-rp__zone").closest(".wm-demandes-rp__champ").hidden);
  ok("le champ d'idée est caché tant qu'on n'a pas dit « oui »", cache);

  await p.check('input[name="wm-rp-type"][value="combat"]');
  await p.check('input[name="wm-rp-contexte"][value="oui"]');
  await p.click(".wm-demandes-rp__ecrire");
  const refus = await p.evaluate(() => ({
    ecrit: document.getElementById("text_editor_textarea").value,
    dit: document.querySelector(".wm-demandes-rp__ligne-pied .wm-demandes-rp__aide").textContent,
  }));
  ok("« OUI » SANS IDÉE N'ÉCRIT RIEN, et la page le dit", refus.ecrit === "" && /Écris ton idée/.test(refus.dit), refus);

  await p.fill(".wm-demandes-rp__zone", "Un duel au sommet du Mont Bataille, à l'aube (vraiment).");
  await p.click(".wm-demandes-rp__ecrire");
  const ecrit = await p.inputValue("#text_editor_textarea");
  const lue = lireLaDemande(ecrit);
  ok(
    "LE MESSAGE SE LIT EN CLAIR, ET LA RELÈVE LE RELIT À L'IDENTIQUE",
    ecrit.startsWith("Je cherche un partenaire pour un RP combat.") &&
      lue?.quoi === "partenaire" && lue.type === "combat" && lue.contexte === true &&
      lue.idee === "Un duel au sommet du Mont Bataille, à l'aube (vraiment)." &&
      lue.avatar === "https://i.servimg.com/u/f12/jake.jpg",
    { ecrit, lue },
  );

  await p.fill("#text_editor_textarea", "");
  await p.click('.wm-demandes-rp__onglet:has-text("RP libre")');
  await p.fill(".wm-demandes-rp__ligne", "https://mysteryinrhode.forumactif.com/t1050-la-foire-aux-neons");
  await p.click(".wm-demandes-rp__ecrire");
  await p.waitForTimeout(300);
  const libre = await p.inputValue("#text_editor_textarea");
  const lueL = lireLaDemande(libre);
  ok(
    "UN RP LIBRE S'ÉCRIT AVEC SON TITRE ET SON LIEU, LUS SUR SA PAGE",
    libre.includes("[url=/t1050-la-foire-aux-neons]La foire aux néons[/url] — Samaragd.") &&
      lueL?.quoi === "libre" && lueL.sujetId === 1050 && lueL.titre === "La foire aux néons" &&
      lueL.lieu === "Samaragd" && lueL.type === "normal",
    { libre, lueL },
  );
  await p.fill(".wm-demandes-rp__ligne", "https://mysteryinrhode.forumactif.com/f14-samaragd");
  await p.fill("#text_editor_textarea", "");
  await p.click(".wm-demandes-rp__ecrire");
  const pasUnSujet = await p.inputValue("#text_editor_textarea");
  ok("une adresse qui n'est pas un sujet n'écrit rien", pasUnSujet === "", pasUnSujet);
  ok("aucune erreur", erreurs.length === 0, erreurs);
  await p.close();
}

console.log("\n── sur un téléphone, et dans les deux thèmes ──");
{
  const { p } = await monter({ large: 390 });
  const v = await p.evaluate(() => ({
    deborde: document.documentElement.scrollWidth > innerWidth,
    large: innerWidth,
  }));
  ok("RIEN NE DÉBORDE À 390", !v.deborde, v);
  await p.close();
}

const contraste = (a, b) => {
  const lum = (c) => {
    const [r, g, bl] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

for (const sombre of [false, true]) {
  const { p } = await monter({ sombre });
  const couleurs = await p.evaluate(() =>
    [".wm-demandes-rp__type--capture", ".wm-demandes-rp__type--combat", ".wm-demandes-rp__type--normal", ".wm-demandes-rp__depuis", ".wm-demandes-rp__nom"]
      .map((s) => {
        const e = document.querySelector(s);
        let fond = "rgba(0, 0, 0, 0)";
        for (let x = e; x !== null && /rgba\(0, 0, 0, 0\)|transparent/.test(fond); x = x.parentElement) {
          fond = getComputedStyle(x).backgroundColor;
        }
        return [s, getComputedStyle(e).color, fond];
      })
  );
  const faibles = couleurs.filter(([, c, f]) => contraste(c, f) < 4.5).map(([s, c, f]) => [s, contraste(c, f).toFixed(2)]);
  ok(`TOUT SE LIT EN THÈME ${sombre ? "SOMBRE" : "CLAIR"}`, faibles.length === 0, faibles);
  if (PHOTO && sombre) {
    await p.screenshot({ path: `${R}apercu-demandes-de-rp-sombre.png`, fullPage: true });
    console.log("photo : apercu-demandes-de-rp-sombre.png");
  }
  await p.close();
}

ok(
  "data/demandes-de-rp.json nomme t311, et se lit",
  JSON.stringify(sujetsDeDemandesDepuis(lire("data/demandes-de-rp.json"))) === "[311]",
);

await nav.close();
console.log(soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`);
if (soucis.length > 0) Deno.exit(1);
