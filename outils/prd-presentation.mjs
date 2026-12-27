// ════════════════════════════════════════════════════════════════════
//  outils/prd-presentation.mjs — le premier message PRD, rendu pour de vrai.
//
//  COUVRE : outils/prd-presentation.py
//
//      deno run -A outils/prd-presentation.mjs [--photo]
//
//  Posé dans une colonne de 760 px sur fond sombre, le pire cas : on ne
//  connaît ni la largeur ni le thème de l'hôte.
// ════════════════════════════════════════════════════════════════════
import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");
const message = lire("templates/prd-presentation.html");
const d = JSON.parse(lire("data/prd-presentation.json"));
const champions = JSON.parse(lire("data/champions.json")).champions;
const ombre = JSON.parse(lire("data/groupe-ombre.json")).places;
const natures = JSON.parse(lire("data/groupes.json")).groupes;

let fautes = 0;
const dire = (quoi, ok, detail = "") => {
  if (!ok) fautes++;
  console.log(`  ${ok ? "ok " : "✗ "}  ${quoi}${detail ? " — " + detail : ""}`);
};

console.log("── le message, avant tout rendu ──");
dire("il tient sous les 65 535 caractères", message.length < 65535, `${message.length}`);
dire("pas de tableau, que du flexbox", !/<table|<tr|<td/i.test(message));
dire("aucune bordure à gauche", !/border-left/i.test(message));
dire("aucun script, aucune classe, aucun <style>", !/<script|\sclass=|<style/i.test(message));
dire("plus de bannière à remplacer", !message.includes("URL_DE_TA_BANNIERE"));

//  LE BOTTIN, AVEC DES RÉSERVATIONS D'ESSAI : la vraie liste est vide au
//  départ, et un tri qu'on n'a jamais vu tourner n'est pas un tri.
const essai = [
  { faceclaim: "Zendaya", pseudo: "z", personnage: "p" },
  { faceclaim: "Émilie de Ravin", pseudo: "e", personnage: "p" },
  { faceclaim: "adam Driver", pseudo: "a", personnage: "p" },
  { faceclaim: "Eva Green", pseudo: "e2", personnage: "p" },
];
const cmd = new Deno.Command("python3", {
  args: [
    "-c",
    "import importlib.util,json,sys;" +
    "s=importlib.util.spec_from_file_location('g',sys.argv[1]);g=importlib.util.module_from_spec(s);" +
    "s.loader.exec_module(g);print(''.join(g.bottin(json.loads(sys.argv[2]))))",
    R + "outils/prd-presentation.py",
    JSON.stringify(essai),
  ],
});
const bottinEssai = new TextDecoder().decode((await cmd.output()).stdout);

const nav = await ouvrirChromium(chromium);
const p = await nav.newPage({ viewport: { width: 820, height: 900 } });
await p.route(/^https?:\/\//, (r) => r.fulfill({ status: 404, body: "" }));

await p.setContent(`<body style="margin:0;padding:20px">${bottinEssai}</body>`);
const ordre = await p.evaluate(() => document.body.innerText.split("\n").filter(Boolean));
console.log("\n── le bottin ──");
dire(
  "de A à Z, une lettre devant chaque groupe, accents et casse ignorés",
  JSON.stringify(ordre.filter((l) => l !== "p").map((l) => l.split(" —")[0])) ===
    JSON.stringify(["A", "adam Driver", "E", "Émilie de Ravin", "Eva Green", "Z", "Zendaya"]),
  JSON.stringify(ordre),
);

await p.setContent(
  //  LES LIENS DE PRD SONT MARRONS (27 décembre) : on rejoue une feuille
  //  de forum qui force la couleur et le fond des <a>.
  `<style>a, a:link, a:visited { color: #8a5a3c !important; background: transparent !important; }</style>` +
    `<body style="margin:0;background:#1a1210;padding:20px"><div style="width:760px">${message}</div></body>`,
);
const m = await p.evaluate(() => {
  const racine = document.body.firstElementChild.firstElementChild;
  const bord = racine.getBoundingClientRect();
  return {
    largeur: Math.round(bord.width),
    deborde: [...racine.querySelectorAll("*")].filter((n) => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && (r.right > bord.right + 0.5 || r.left < bord.left - 0.5);
    }).length,
    textes: racine.innerText,
    barres: [...racine.querySelectorAll('div[style^="width:"]')].map((b) =>
      Math.round(
        b.getBoundingClientRect().width / b.parentElement.getBoundingClientRect().width * 100,
      )
    ),
    liens: [...racine.querySelectorAll("a")].map((a) => a.getAttribute("href")),
    textesDesLiens: [...racine.querySelectorAll("a")].filter((a) => /page 2/.test(a.textContent))
      .map((a) => getComputedStyle(a.firstElementChild ?? a).color),
    pages2: [...racine.querySelectorAll("a")].filter((a) => /page 2/.test(a.textContent))
      .map((a) => getComputedStyle(a.firstElementChild ?? a).backgroundColor),
    bleuDesPrevenus: (() => {
      const p = [...racine.querySelectorAll("p")].find((x) => x.textContent === "Les prévenus");
      return p ? getComputedStyle(p.parentElement).backgroundColor : null;
    })(),
    reserves: [...racine.querySelectorAll("span")].filter((s) =>
      s.textContent === "Réservé"
    ).length,
  };
});

console.log("\n── le message, rendu ──");
dire("760 px de large", m.largeur === 760, `${m.largeur}`);
dire("rien ne dépasse du cadre", m.deborde === 0, `${m.deborde}`);
const plat = (t) => t.replace(/\s+/g, " ").trim();
const tous = [
  d.surtitre,
  d.titre,
  ...d.intro,
  ...d.contexte,
  d.apports.sous_titre,
  ...d.apports.points,
  d.clans.sous_titre,
  ...natures.flatMap((n) => [n.nom, n.embleme, n.avantage]),
  ...d.avancement.map((a) => a[0]),
  d.annexes.texte,
  ...d.annexes.liste.map((a) => a.titre),
  ...d.recherches,
  d.prevenus.texte,
  ...d.prevenus.liste,
  d.discord.titre,
  d.discord.appel,
  d.credits.design,
  ...d.credits.projet,
];
//  `text-transform: uppercase` change ce que rend innerText : on compare
//  sans la casse.
const rendu = plat(m.textes).toLowerCase();
const manquants = tous.filter((t) => !rendu.includes(plat(t).toLowerCase()));
dire(
  "TOUS SES TEXTES SONT RENDUS, MOT POUR MOT",
  manquants.length === 0,
  JSON.stringify(manquants),
);
dire(
  "chaque barre d'avancement fait la largeur de son pourcentage",
  JSON.stringify(m.barres) === JSON.stringify(d.avancement.map((a) => a[1])),
  JSON.stringify(m.barres),
);
dire(
  "chaque annexe publiée a son lien, puis le Discord, et rien d'autre",
  JSON.stringify(m.liens) ===
    JSON.stringify([...d.annexes.liste.filter((a) => a.lien).map((a) => a.lien), d.discord.lien]),
  JSON.stringify(m.liens),
);
dire(
  "même avec les liens marrons de PRD, les boutons gardent leur fond et leur texte crème",
  m.pages2.length === 3 && m.pages2.every((c) => c === "rgb(79, 122, 82)") &&
    m.textesDesLiens.every((c) => c === "rgb(255, 251, 247)"),
  JSON.stringify({ fonds: m.pages2, textes: m.textesDesLiens }),
);
//  « les liens vers la page 2, tu peux les faire d'une autre couleur ? »
//  — 27 décembre : plus le bleu des prévenus et des barres en cours.
dire(
  "les liens « page 2 » ne sont plus du bleu des prévenus",
  m.pages2.length === 3 && m.pages2.every((c) => c !== m.bleuDesPrevenus),
  JSON.stringify({ pages2: m.pages2, prevenus: m.bleuDesPrevenus }),
);
dire(
  "les points pas encore en ligne portent leur pastille",
  Object.values(d.apports.etats ?? {}).every((et) =>
    m.textes.toLowerCase().includes(et.toLowerCase())
  ),
);
dire("« ses attaques » n'apparaît plus", !m.textes.includes("ses attaques"));
dire("« Groupe Ombre » partout, plus de « Team Ombre »", !/Team Ombre/.test(m.textes));
dire("plus aucun des anciens clans", !/Ho-Oh|Reshiram|Deoxys|Xerneas|Zamazenta/.test(m.textes));
const attendus = Object.values(champions).filter((c) => c.statut === "reserve").length +
  ombre.filter((pl) => pl.statut === "reserve").length;
dire(
  "un poste par réservation des données, champions et Groupe Ombre",
  m.reserves === attendus && attendus > 0,
  `${m.reserves} pour ${attendus}`,
);

if (Deno.args.includes("--photo")) {
  await p.locator("body > div").screenshot({ path: R + "apercu-prd-presentation.png" });
  console.log("\n   photo : apercu-prd-presentation.png");
}

console.log("\n" + (fautes === 0 ? "TOUT PASSE." : `${fautes} défaut(s).`));
await nav.close();
Deno.exit(fautes === 0 ? 0 : 1);
