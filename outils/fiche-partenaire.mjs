// ════════════════════════════════════════════════════════════════════
//  outils/fiche-partenaire.mjs — la fiche, telle qu'un partenaire la voit
//
//  Trois étages, comme en vrai : un forum partenaire porte LA ligne
//  d'iframe donnée dans « Devenir partenaires », elle ouvre la page 18
//  du nôtre, qui ouvre la fiche du dépôt. Si un maillon se casse, c'est
//  ici que ça se voit.
//
//  deno task fiche-partenaire            mesure
//  … --apercu <dossier>                  et garde des images
// ════════════════════════════════════════════════════════════════════

import { extname } from "node:path";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const SUJET = `${R}templates/devenir-partenaires.a-coller.html`;
const FICHE = "https://by-teenspirit.github.io/wild-mystery/partenaire/";
const PAGE_18 = "https://mysteryinrhode.forumactif.com/h18-fiche-partenaire";
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
};
const APERCU = Deno.args.includes("--apercu")
  ? Deno.args[Deno.args.indexOf("--apercu") + 1]
  : null;

const soucis = [];
const dire = (nom, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "DÉFAUT"} ${nom}${detail ? " — " + detail : ""}`);
  if (!ok) soucis.push(nom);
};

const silence = { port: 0, onListen() {} };
const depot = Deno.serve(silence, async (requete) => {
  let chemin = decodeURIComponent(new URL(requete.url).pathname);
  if (chemin.endsWith("/")) chemin += "index.html";
  try {
    const corps = await Deno.readFile(R + chemin.slice(1));
    return new Response(corps, {
      headers: { "content-type": TYPES[extname(chemin)] ?? "application/octet-stream" },
    });
  } catch {
    return new Response("absent", { status: 404 });
  }
});

//  La ligne donnée aux partenaires, lue dans le sujet et pas recopiée.
const sujet = Deno.readTextFileSync(SUJET);
const ligne = sujet.match(/&lt;iframe [\s\S]*?&lt;\/iframe&gt;/)?.[0]
  .replaceAll("&lt;", "<").replaceAll("&gt;", ">");
dire("le sujet donne une ligne d'iframe", ligne !== undefined);
dire("elle mène à la page 18", ligne?.includes(`src="${PAGE_18}"`) === true);
const collee = Deno.readTextFileSync(`${R}partenaire/page-du-forum.html`);
dire("la page 18 mène à la fiche", collee.includes(`src="${FICHE}"`));
const html = { headers: { "content-type": "text/html; charset=utf-8" } };
const forum = Deno.serve(silence, () =>
  new Response(collee.replace(FICHE, `http://localhost:${depot.addr.port}/partenaire/`), html));
const ici = (ligne ?? "").replace(PAGE_18, `http://localhost:${forum.addr.port}/`);
const voisin = Deno.serve(silence, () =>
  new Response(
    `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:0;background:#345">${ici}`,
    html,
  ));

/** Le contraste d'un texte sur le premier fond opaque sous lui. */
const contrastes = () => {
  const toile = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rvb = (couleur) => {
    toile.clearRect(0, 0, 1, 1);
    toile.fillStyle = couleur;
    toile.fillRect(0, 0, 1, 1);
    return [...toile.getImageData(0, 0, 1, 1).data];
  };
  const clarte = ([r, v, b]) => {
    const l = [r, v, b].map((c) => (c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
  };
  const faibles = [];
  for (const el of document.querySelectorAll(".fp__corps *")) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
    let sous = el;
    while (sous && rvb(getComputedStyle(sous).backgroundColor)[3] < 255) sous = sous.parentElement;
    const [a, b] = [rvb(getComputedStyle(el).color), rvb(getComputedStyle(sous).backgroundColor)]
      .map(clarte).sort((x, y) => y - x);
    const rapport = (a + 0.05) / (b + 0.05);
    if (rapport < 4.5) faibles.push(`${el.className || el.tagName} ${rapport.toFixed(2)}`);
  }
  return [...new Set(faibles)];
};

const nav = await ouvrirChromium(chromium);
try {
  for (const largeur of [1000, 390, 320]) {
    const page = await nav.newPage({ viewport: { width: largeur, height: 1040 } });
    const ratees = [];
    page.on("response", (r) => r.status() >= 400 && !r.url().endsWith("favicon.ico") && ratees.push(r.url()));
    page.on("pageerror", (e) => ratees.push(String(e)));
    await page.goto(`http://localhost:${voisin.addr.port}/`, { waitUntil: "networkidle" });
    const cadre = page.frames().find((f) => f.url().endsWith("/partenaire/"));
    dire(`${largeur} : rien ne manque`, ratees.length === 0, ratees.join(", "));

    const m = await cadre.evaluate(() => {
      const d = document.querySelector(".fp__defile");
      const hors = [...document.querySelectorAll(".fp__corps *")]
        .filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length;
      return {
        largeur: innerWidth,
        deborde: d.scrollWidth - d.clientWidth,
        hors,
        defile: d.scrollHeight > d.clientHeight,
        rond: getComputedStyle(document.querySelector(".fp")).borderTopLeftRadius,
        images: [...document.images].filter((i) => !i.naturalWidth).length,
        polices: [...document.fonts].filter((f) => f.status === "loaded").length,
        tableaux: document.querySelectorAll("table").length,
      };
    });
    dire(`${largeur} : le cadre tient dans la page`, m.largeur <= largeur, `${m.largeur} px`);
    dire(`${largeur} : rien ne déborde`, m.deborde <= 0 && m.hors === 0, `${m.deborde}, ${m.hors}`);
    dire(`${largeur} : la fiche défile dans son cadre`, m.defile);
    dire(`${largeur} : les coins sont ronds`, m.rond === "20px", m.rond);
    dire(`${largeur} : images et polices chargées`, m.images === 0 && m.polices >= 2);
    dire(`${largeur} : aucun tableau`, m.tableaux === 0);

    const sombre = () => cadre.evaluate(() => document.body.classList.contains("wm-sombre"));
    dire(`${largeur} : elle s'ouvre de jour`, !(await sombre()));
    let faibles = await cadre.evaluate(contrastes);
    dire(`${largeur} : lisible de jour`, faibles.length === 0, faibles.join(", "));
    if (APERCU) await page.screenshot({ path: `${APERCU}/jour-${largeur}.png` });

    await cadre.getByRole("button", { name: "La nuit" }).click();
    await cadre.waitForFunction(() => document.querySelector("[data-fp-tirette]").value === "100");
    dire(`${largeur} : « La nuit » passe au sombre`, await sombre());
    faibles = await cadre.evaluate(contrastes);
    dire(`${largeur} : lisible de nuit`, faibles.length === 0, faibles.join(", "));

    await cadre.locator("[data-fp-tirette]").focus();
    await page.keyboard.press("Home");
    dire(`${largeur} : la couture se tire au clavier`, !(await sombre()));
    if (APERCU) {
      await cadre.evaluate(() => document.querySelector(".fp__defile").scrollTo(0, 960));
      await page.screenshot({ path: `${APERCU}/bas-${largeur}.png` });
    }
    await page.close();
  }

  const sansJs = await nav.newPage();
  await sansJs.route("**/js/partenaire.js", (r) => r.abort());
  await sansJs.goto(`http://localhost:${depot.addr.port}/partenaire/`);
  dire("sans notre script, la fiche se lit", await sansJs.locator(".fp-groupe").count() === 6);
  dire("sans notre script, aucun bouton mort", !(await sansJs.locator(".fp-moment").first().isVisible()));
} finally {
  await nav.close();
  await Promise.all([depot.shutdown(), forum.shutdown(), voisin.shutdown()]);
}

if (soucis.length > 0) {
  console.error(`\n${soucis.length} défaut(s).`);
  Deno.exit(1);
}
console.log("\nLa fiche des partenaires tient.");
