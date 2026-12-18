// ════════════════════════════════════════════════════════════════════
//  outils/prd-personnages.mjs — le message PRD, rendu pour de vrai.
//
//  COUVRE : outils/prd-personnages.py
//
//      deno run -A outils/prd-personnages.mjs [--photo]
//
//  Le message vit chez un hôte dont on ne connaît ni la largeur ni le
//  thème. On le pose donc dans une colonne de 550 px sur un fond SOMBRE,
//  le pire cas, et on mesure ce que l'œil verrait.
// ════════════════════════════════════════════════════════════════════
import { readFileSync } from "node:fs";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");
const message = lire("templates/prd-personnages.html");
const theme = lire("templates/prd-annexe-obscurs.html");
const preLiens = JSON.parse(lire("data/pre-liens.json"));
const personnages = JSON.parse(lire("data/personnages.json")).celebrites.fiches;
const champions = JSON.parse(lire("data/champions.json")).champions;
const ombre = JSON.parse(lire("data/groupe-ombre.json"));
const ouvertes = ombre.places.filter((pl) => pl.statut !== "pris");

let fautes = 0;
const dire = (quoi, ok, detail = "") => {
  if (!ok) fautes++;
  console.log(`  ${ok ? "ok " : "✗ "}  ${quoi}${detail ? " — " + detail : ""}`);
};

console.log("── le message, avant tout rendu ──");
dire("il tient sous les 65 535 caractères", message.length < 65535, `${message.length}`);
dire("aucun script", !/<script/i.test(message));
dire("aucune classe : rien ne dépend d'une feuille", !/\sclass=/.test(message));
dire("aucun <style>", !/<style/i.test(message));
dire("aucune image d'IA (imgbox)", !/imgbox/.test(message));

//  ONZE PHOTOS D'ARÈNE, une par champion, et chacune existe dans le dépôt :
//  un nom qui diverge donne un 404 qu'on ne voit qu'une fois collé.
const photos = [...message.matchAll(/img\/arenes\/([a-z]+)\.jpg/g)].map((m) => m[1]);
dire(
  "une photo d'arène par champion, toutes présentes dans img/arenes/",
  photos.length === Object.keys(champions).length && new Set(photos).size === photos.length &&
    photos.every((s) => {
      try {
        return readFileSync(R + `img/arenes/${s}.jpg`).length > 0;
      } catch {
        return false;
      }
    }),
  JSON.stringify(photos),
);

//  LE THÈME EST CELUI DES OBSCURS : chaque `style` du message existe tel
//  quel dans l'annexe, sauf la couleur des cartes et les six ajouts
//  nommés ici — le texte long d'une carte, la lettre et la ligne du
//  la photo d'arène, les tags et les styles des pliages.
const TAG_FORT =
  "padding:0 7px;border-radius:9px;background:#fffbf7;color:X;font-size:10px;font-weight:700;text-transform:uppercase";
const AJOUTS = new Set([
  "padding:0 6px;border-radius:9px;background:#f3c969;color:#2e2018;font-size:10px;font-weight:700;text-transform:uppercase",
  "padding:0 7px;border-radius:9px;background:#fff3;font-size:10px",
  "padding:0 6px;border-radius:9px;border:1px solid #fff9;font-size:10px;font-weight:700;text-transform:uppercase",
  "display:flex;flex-wrap:wrap;gap:4px;margin:0",
  "display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px",
  "margin:9px 0 2px;font-size:10px;font-weight:700;text-transform:uppercase;opacity:.7",
  "margin:0",
  "margin:9px 0 0;font-size:10px",
  "margin:0 0 16px;padding:0;border:0;background:none",
  "box-sizing:border-box;display:list-item;list-style-position:inside;cursor:pointer;background:#fffbf7;border:0;border-radius:12px;padding:16px 22px;margin:0;color:#1f5470",
  "box-sizing:border-box;display:list-item;list-style-position:inside;cursor:pointer;background:#fcf4ec;border:0;border-radius:12px;padding:12px 22px;margin:0;color:#8b4725",
  "margin:0;padding:0;border:0;background:none;color:#1f5470;font-family:Georgia, 'Times New Roman', Times, serif;font-size:17px;font-weight:600;line-height:1.2;display:inline;text-transform:none;letter-spacing:normal",
  "margin:0;padding:0;border:0;background:none;color:#8b4725;font-family:Georgia, 'Times New Roman', Times, serif;font-size:13px;font-weight:600;line-height:1.3;text-transform:none;letter-spacing:normal;display:inline",
  "display:block;margin:4px 0 0;color:#6e5749;font-family:'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;font-size:10px;font-weight:400;letter-spacing:0.08em;text-transform:uppercase;line-height:1.5",
  "margin:14px 0 0",
  "display:block;width:calc(100% + 36px);max-width:none;height:110px;object-fit:cover;object-position:top center;margin:-16px -18px 12px;border:0;border-radius:12px 12px 0 0",
]);
const stylesTheme = new Set([...theme.matchAll(/style="([^"]*)"/g)].map((m) => m[1]));
const neufs = [...new Set([...message.matchAll(/style="([^"]*)"/g)].map((m) => m[1]))]
  .filter((s) => !stylesTheme.has(s))
  .filter((s) => !/^box-sizing:border-box;flex:1 1 170px;min-width:0;background:#/.test(s))
  //  LE TAG FORT prend l'encre de sa carte : seule sa couleur varie.
  .filter((s) => s.replace(/color:#[0-9a-f]{6}/, "color:X") !== TAG_FORT)
  .filter((s) => !AJOUTS.has(s));
dire(
  "les styles viennent du thème des Obscurs, et des ajouts nommés",
  neufs.length === 0,
  JSON.stringify(neufs),
);

const nav = await ouvrirChromium(chromium);
const p = await nav.newPage({ viewport: { width: 700, height: 900 } });
await p.route(/^https?:\/\//, (r) => r.fulfill({ status: 404, body: "" }));
await p.setContent(
  `<body style="margin:0;background:#1a1210;padding:20px"><div style="width:550px">${message}</div></body>`,
);

//  AU CHARGEMENT : tout est fermé.
const plis = await p.evaluate(() =>
  [...document.querySelectorAll("details")].map((d) => ({
    titre: d.querySelector("summary h2, summary h3").textContent,
    ouvert: d.open,
    //  FERMÉ, LE CONTENU NE SE VOIT PAS : une règle d'hôte qui forcerait
    //  l'affichage montrerait tout, et le pliage ne servirait à rien.
    cache: d.open || !d.querySelector(":scope > div").checkVisibility(),
  }))
);
console.log("\n── les pliages ──");
dire("six pliages : quatre sections et deux intrigues", plis.length === 6, `${plis.length}`);
dire(
  "tout est fermé au chargement",
  plis.every((x) => !x.ouvert),
  JSON.stringify(plis.filter((x) => x.ouvert).map((x) => x.titre)),
);
dire("fermé, un pliage cache bien son contenu", plis.every((x) => x.cache));

//  UN VRAI CLIC SUR UN SOMMAIRE OUVRE SA SECTION.
await p.locator("summary").first().click();
dire(
  "un clic sur un titre ouvre sa section",
  await p.evaluate(() => document.querySelector("details").open),
);

//  ET TOUT OUVERT, pour mesurer ce que verra quelqu'un qui lit tout.
await p.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));

const m = await p.evaluate(() => {
  const racine = document.body.firstElementChild.firstElementChild;
  const bord = racine.getBoundingClientRect();
  //  LE FILIGRANE DÉBORDE EXPRÈS, et le cadre le coupe : c'est le
  //  Pokémon en transparence du thème.
  const deborde = [...racine.querySelectorAll("*:not(img[style*='opacity'])")].filter((n) => {
    const r = n.getBoundingClientRect();
    return r.width > 0 && (r.right > bord.right + 0.5 || r.left < bord.left - 0.5);
  }).length;
  const textes = racine.innerText;
  const h2 = [...racine.querySelectorAll("h2, h3")].map((h) => h.textContent);
  //  CRÈME SUR CARTE : le contraste se calcule sur les deux couleurs
  //  déclarées, sans image dessous.
  const lum = (rgb) => {
    const [r, g, b] = rgb.match(/\d+/g).slice(0, 3).map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const cartes = [...racine.querySelectorAll('div[style*="flex:1 1 170px"]')];
  const contrastes = cartes.map((c) => {
    const a = lum(getComputedStyle(c).backgroundColor), b = lum(getComputedStyle(c).color);
    return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
  });
  return {
    //  LES TAGS D'ÉTAT (cerclés), lus dans le DOM : le texte de la page
    //  contient aussi ces mots ailleurs (« Eudes a toujours été réservé »).
    etats: [...racine.querySelectorAll(
      'span[style*="border:1px solid #fff9"], span[style*="background:#f3c969"]',
    )].map((t) => t.textContent.trim()),
    //  UN TAG RÉSERVÉ EST DORÉ, et seul un tag réservé l'est.
    dores: [...racine.querySelectorAll('span[style*="background:#f3c969"]')].map((t) =>
      t.textContent.trim()
    ),
    tags: [...racine.querySelectorAll('span[style*="background:#fff3"]')].map((t) =>
      t.textContent.trim()
    ),
    largeur: Math.round(bord.width),
    deborde,
    textes,
    h2,
    contrastes,
    cartes: cartes.length,
  };
});

console.log("\n── le message, rendu ──");
dire("550 px de large", m.largeur === 550, `${m.largeur}`);
dire("rien ne dépasse du cadre", m.deborde === 0, `${m.deborde}`);
dire(
  "les sections et les intrigues, dans l'ordre",
  JSON.stringify(m.h2) === JSON.stringify([
    "Les Personnages du jeu",
    "Les Champions d'Arène",
    "Le Groupe Ombre",
    "Les pré-liens",
    ...preLiens.intrigues.map((i) => i.titre),
  ]),
  JSON.stringify(m.h2),
);
const jouables = personnages.filter((f) => f.statut === "jouable");
const roles = preLiens.intrigues.flatMap((i) => i.roles);
dire(
  "une carte par jouable, par champion, par place ouverte et par pré-lien",
  m.cartes === jouables.length + Object.keys(champions).length + ouvertes.length + roles.length,
  `${m.cartes}`,
);
const plat = (t) => t.replace(/\s+/g, " ");
const manquants = [
  ...jouables.map((f) => f.texte),
  ...preLiens.intrigues.flatMap((i) => i.histoire),
  ...ombre.paragraphes,
  ...roles.map((r) => r[2]),
].filter((t) => !plat(m.textes).includes(plat(t)));
dire("LES TEXTES SONT RENDUS MOT POUR MOT", manquants.length === 0, JSON.stringify(manquants));

//  LE CARACTÈRE EST EN TAGS, UN PAR MOT : chaque trait des données a le
//  sien, ni plus ni moins, et aucun n'est perdu dans la découpe.
const traitsAttendus = [
  ...Object.values(champions).flatMap((c) => c.traits.replace(/\.$/, "").split(",")),
  ...jouables.flatMap((f) => f.traits),
].map((t) => t.trim().toLowerCase());
const traitsRendus = m.tags.map((t) => t.toLowerCase());
dire(
  "chaque trait de caractère est un tag",
  JSON.stringify([...traitsRendus].sort()) === JSON.stringify([...traitsAttendus].sort()),
  `${traitsRendus.length} tags pour ${traitsAttendus.length} traits`,
);
dire(
  "le crème tient les 4,5 sur chaque carte",
  m.contrastes.every((c) => c >= 4.5),
  `pire ${Math.min(...m.contrastes)}`,
);
//  LES RÉSERVATIONS SE VOIENT, ET LES PLACES PRISES NE SE VOIENT PAS.
const reservesChampions = Object.values(champions).filter((c) => c.statut === "reserve").length;
dire(
  "un tag « Poste réservé » par champion réservé",
  m.etats.filter((t) => t === "Poste réservé").length === reservesChampions &&
    reservesChampions === 2,
  `${reservesChampions}`,
);
dire(
  "le Groupe Ombre montre ses places libres et sa place réservée, pas les prises",
  m.etats.filter((t) => t === "Place libre").length ===
      ouvertes.filter((pl) => pl.statut === "libre").length &&
    m.etats.filter((t) => t === "Réservé").length ===
      ouvertes.filter((pl) => pl.statut === "reserve").length &&
    !/Ozias|Boss du Groupe/.test(m.textes),
  JSON.stringify(m.etats.filter((t) => /libre|réserv/i.test(t))),
);
dire(
  "« réservé » a sa couleur : tous les tags dorés le sont, et eux seuls",
  m.dores.length ===
      reservesChampions + ouvertes.filter((pl) => pl.statut === "reserve").length &&
    m.dores.every((t) => /^(Poste réservé|Réservé)$/.test(t)) &&
    m.etats.filter((t) => /réservé/i.test(t)).length === m.dores.length,
  JSON.stringify(m.dores),
);
dire(
  "plus de bloc de réservation",
  !/faceclaims|bottin/i.test(m.h2.join()) && !m.textes.includes("pseudo PRD"),
);

if (Deno.args.includes("--photo")) {
  await p.locator("body > div").screenshot({ path: R + "apercu-prd-personnages.png" });
  console.log("\n   photo : apercu-prd-personnages.png");
}

console.log("\n" + (fautes === 0 ? "TOUT PASSE." : `${fautes} défaut(s).`));
await nav.close();
Deno.exit(fautes === 0 ? 0 : 1);
