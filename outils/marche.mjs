// ════════════════════════════════════════════════════════════════════
//  outils/marche.mjs — le marché des dresseurs, dans un vrai navigateur
//
//  COUVRE : src/adaptateurs/navigateur/module-marche.ts
//
//  LE PREMIER MESSAGE EST LE VRAI GABARIT, et les réponses ont la forme
//  que `marche_du_sujet` et `mon_marche` (0140) rendent. Ce que les
//  boutons écrivent est relu par `lireLeGeste`, le lecteur de la relève :
//  un bouton qui écrirait autre chose que ce qu'elle lit tombe ici.
//
//  Lancé par `deno task marche`. `--photo` garde les images.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { existsSync, readFileSync } from "node:fs";
import { ouvrirChromium } from "./chromium.mjs";
import { ecrireLeGeste, lireLeGeste, lireLesGestes } from "../src/domaine/marche.ts";
import { redigerLaReponseDuMarche } from "../src/application/message-du-marche.ts";

const R = new URL("..", import.meta.url).pathname;
const GABARIT = readFileSync(R + "templates/transactions-entre-dresseurs.a-coller.min.html", "utf8");
//  `force` SUR UN POKÉMON GRISÉ : Playwright attend qu'`aria-disabled`
//  s'en aille, alors qu'un joueur, lui, peut cliquer.
const PHOTO = Deno.args.includes("--photo");

const uuid = (n) => `b1400000-0000-0000-0000-0000000000${String(n).padStart(2, "0")}`;
const JAKE = 4, ERIN = 12;
const carte = (especeId, espece, niveau, types, plus = {}) => ({
  especeId, espece, niveau, types, surnom: null, sexe: "m", chromatique: false, ...plus,
});
const annonce = (n, sorte, pseudo, forumUserId, c, plus = {}) => ({
  id: uuid(n), messageId: 9000 + n, sorte, pseudo, forumUserId, carte: c,
  voeuEspeceId: null, voeuEspece: null, voeuNiveau: null, voeuType: null,
  prix: null, mot: "", jusquAu: "2027-01-22T10:00:00Z", propositions: 0, ...plus,
});
const ANNONCES = [
  annonce(1, "echange", "Erin Kavanagh", ERIN, carte(37, "Goupix", 14, ["feu"], { sexe: "f", surnom: "Braise" }),
    { voeuEspeceId: 140, voeuEspece: "Kabuto", voeuNiveau: 5, mot: "Elle a peur du noir." }),
  annonce(2, "echange", "Winnifred Sainclair", 13, carte(179, "Wattouat", 11, ["electrik"]), { voeuType: "roche" }),
  annonce(3, "vente", "Xaden Dalziel", 14, carte(77, "Ponyta", 18, ["feu"], { sexe: "f" }), { prix: 1200 }),
  annonce(4, "vente", "Erin Kavanagh", ERIN, carte(133, "Évoli", 5, ["normal"]), { prix: 300 }),
  annonce(5, "don", "Ozias Abernathy", 15, carte(129, "Magicarpe", 8, ["eau"])),
  annonce(6, "echange", "Jake Dalziel", JAKE, carte(191, "Tournegrin", 1, ["plante"]), { propositions: 2 }),
];
const MIEN = {
  forumUserId: JAKE, pokedollars: 305,
  pokemon: [
    { ...carte(359, "Absol", 20, ["tenebres"]), id: uuid(21), ou: "equipe", boite: 0, empeche: null },
    { ...carte(140, "Kabuto", 5, ["roche", "eau"]), id: uuid(22), ou: "equipe", boite: 0, empeche: null },
    { ...carte(191, "Tournegrin", 1, ["plante"]), id: uuid(23), ou: "equipe", boite: 0, empeche: "AU_MARCHE" },
    { ...carte(142, "Ptéra", 5, ["roche", "vol"]), id: uuid(24), ou: "boite", boite: 3, empeche: null },
  ],
};
const SEUL = { ...MIEN, pokemon: [{ ...MIEN.pokemon[0], empeche: "DERNIER" }] };
const ESPECES = [[37, "Goupix"], [77, "Ponyta"], [129, "Magicarpe"], [133, "Évoli"], [140, "Kabuto"], [142, "Ptéra"], [179, "Wattouat"], [191, "Tournegrin"], [359, "Absol"]];

const M = (especeId, niveau, surnom = null) => ({ especeId, niveau, sexe: "f", surnom });
const PROPOSE = ecrireLeGeste({ quoi: "propose", annonceId: uuid(1), pokemonId: uuid(22), carte: M(140, 5), contre: M(37, 14, "Braise"), pseudo: "Erin Kavanagh" });
const PROPOSE_PTERA = ecrireLeGeste({ quoi: "propose", annonceId: uuid(1), pokemonId: uuid(24), carte: M(142, 5), contre: M(37, 14, "Braise"), pseudo: "Erin Kavanagh" });
const recu = redigerLaReponseDuMarche([{
  etat: "echange", de: "Erin Kavanagh", a: "Jake Dalziel",
  carte: { especeId: 37, espece: "Goupix", surnom: "Braise", niveau: 14 }, ou: { equipe: false, boite: 3 },
  carteRecue: { especeId: 140, espece: "Kabuto", surnom: null, niveau: 5 }, ouRecue: { equipe: true, boite: 1 },
}], "/racine/").replace("<wm-qui></wm-qui>", "<a>@Jake Dalziel</a>");
const REFUS = { etat: "refus", motif: "DERNIER", carte: { especeId: 359, espece: "Absol", surnom: null, niveau: 20 }, prix: null, solde: null };
const refus = redigerLaReponseDuMarche([
  { etat: "vendu", carte: { especeId: 133, espece: "Évoli", surnom: null, niveau: 5 }, prix: 300, boite: 1, de: "Jake Dalziel", a: "Erin Kavanagh" },
  REFUS,
], "/racine/")
  .replace("<wm-qui></wm-qui>", "<a>@Jake Dalziel</a>");

const post = (id, u, nom, corps) => `
  <div id="p${id}" class="post post--${id}"><div class="postprofile"><div class="postprofile-name"><a href="/u${u}">${nom}</a></div></div>
  <div class="postbody"><div class="content">${corps}</div></div></div>`;
const MESSAGES = [
  post(9001, ERIN, "Erin Kavanagh", `J'échange Braise contre Kabuto.<br>${ecrireLeGeste({ quoi: "annonce", sorte: "echange", pokemonId: uuid(1), carte: M(37, 14, "Braise"), voeu: { quoi: "espece", especeId: 140, niveau: 5 }, prix: 0, mot: "Elle a peur du noir." })}`),
  post(9012, JAKE, "Jake Dalziel", `@Erin Kavanagh Je te propose Kabuto contre Braise.<br>${PROPOSE}`),
  post(9013, 13, "Winnifred Sainclair", `<blockquote><cite>Jake</cite>${PROPOSE}</blockquote>Oh, un Kabuto !`),
  post(9014, 2, "Maître du Jeu", recu),
  post(9015, 2, "Maître du Jeu", refus),
  post(9016, JAKE, "Jake Dalziel", `Coucou les amis !<br><br>Je vends Absol pour 1 200 ₽.<br>${ecrireLeGeste({ quoi: "annonce", sorte: "vente", pokemonId: uuid(21), carte: M(359, 20), voeu: { quoi: "tout" }, prix: 1200, mot: "" })}<br>Je te propose Ptéra contre Braise.<br>${PROPOSE_PTERA}`),
].join("");
const ETATS = [
  { messageId: 9001, etat: "ouverte", reponseDe: null },
  { messageId: 9012, rang: 1, etat: "attend", reponseDe: ERIN },
  { messageId: 9016, rang: 2, etat: "attend", reponseDe: ERIN },
];

const page = (formulaire) => `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0;min-height:100%}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
<style>${readFileSync(R + "data/fam-base.css", "utf8")}</style></head>
<body id="modernbb"><div class="conteneur_minwidth_IE modern-resp"><div id="page-body">
${post(5000, 2, "Maître du Jeu", GABARIT)}${MESSAGES}
${formulaire ? `<form id="quick_reply" name="post"><textarea id="text_editor_textarea" name="message" rows="6" cols="60"></textarea></form>` : ""}
</div></div></body></html>`;

const nav = await ouvrirChromium(chromium);
const soucis = [];
function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${ok || detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom);
}
async function monter({ moi = JAKE, mien = MIEN, formulaire = true, largeur = 1000, annonces = ANNONCES } = {}) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 900 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const m = /(\d+)\.png$/.exec(r.request().url());
    const f = m && `${R}assets/sprites-figes/forum/${m[1]}.png`;
    if (f && existsSync(f)) return r.fulfill({ body: readFileSync(f), contentType: "image/png" });
    if (r.request().resourceType() === "document") return r.fulfill({ body: page(formulaire), contentType: "text/html" });
    return r.abort();
  });
  await p.goto("http://forum.test/t92-transactions");
  await p.addScriptTag({ content: readFileSync(R + "js/harnais-sommaire.js", "utf8") });
  p.cartes = await p.evaluate(([b, m, moi, e]) => globalThis.wmPoserLeMarche(b, m, moi, e), [{ annonces, messages: ETATS }, mien, moi, ESPECES]);
  await p.waitForTimeout(150);
  return p;
}
const ligne = (p, n) => p.locator(`[data-wm-annonce="${uuid(n)}"]`);
const ecrit = (p) => p.locator("#text_editor_textarea").inputValue();
const gestes = async (p) => lireLesGestes(await ecrit(p));

console.log("\nLe tableau");
{
  //  1130 PX : la largeur où le message fait 800 px, comme en ligne.
  const p = await monter({ largeur: 1130 });
  dire("six annonces, dans l'ordre", await p.locator(".wm-marche__ligne").count() === 6);
  dire("la phrase de repli est partie", !(await p.locator("[data-wm-marche]").innerText()).includes("se charge"));
  await p.getByRole("button", { name: /^Ventes/ }).click();
  dire("« Ventes 2 » n'en montre que deux", await p.locator(".wm-marche__ligne:visible").count() === 2);
  await p.getByRole("button", { name: /^Tout/ }).click();
  dire("TROP CHER : le bouton est éteint et dit combien il manque",
    await ligne(p, 3).getByRole("button", { name: /Il te manque 895/ }).isDisabled());
  const marge = await p.locator(".wm-marche__faits").first().evaluate((e) => getComputedStyle(e).marginBottom);
  dire("LES MARGES DU MESSAGE NE PASSENT PAS", marge === "0px", marge);
  const fonds = await p.evaluate(() => [".wm-marche", ".wm-marche__ligne", ".postbody"].map((c) => getComputedStyle(document.querySelector(c)).backgroundColor));
  dire("LE TABLEAU A SON FOND, et les lignes ressortent dessus", fonds[0] !== "rgba(0, 0, 0, 0)" && fonds[0] !== fonds[1], fonds.join(" "));
  const hauteurs = await p.locator(".wm-marche__ligne").evaluateAll((l) => l.map((e) => e.offsetHeight));
  dire("une ligne reste basse", Math.max(...hauteurs) < 170, hauteurs.join(" "));
  if (PHOTO) await p.locator("#p5000").screenshot({ path: "/tmp/marche-tableau.png" });

  await ligne(p, 4).getByRole("button", { name: "Acheter" }).click();
  let g = lireLeGeste(await ecrit(p));
  dire("ACHETER ÉCRIT UNE DEMANDE QUE LA RELÈVE SAIT LIRE", g?.quoi === "prend" && g.annonceId === uuid(4) && g.prix === 300, JSON.stringify(g));
  dire("et prévient le vendeur", (await ecrit(p)).startsWith('@"Erin Kavanagh"'));
  dire("et le dit sur la ligne", /Ajouté à ta réponse/.test(await ligne(p, 4).innerText()));
  await ligne(p, 5).getByRole("button", { name: "Le demander" }).click();
  g = await gestes(p);
  dire("UN AUTRE CLIC S'AJOUTE, il ne remplace plus", g.length === 2 && g[1].annonceId === uuid(5), JSON.stringify(g));
  await ligne(p, 5).getByRole("button", { name: "Le demander" }).click();
  dire("deux fois le même ne le compte qu'une", (await gestes(p)).length === 2);
  await ligne(p, 6).getByRole("button", { name: "Retirer" }).click();
  dire("MA PROPRE ANNONCE se retire", (await gestes(p))[2]?.quoi === "retire");
  const recap = p.locator(".wm-marche__recap");
  dire("LE RÉCAPITULATIF DIT LES TROIS", await recap.locator("li").count() === 3);
  if (PHOTO) await p.locator("#p5000").screenshot({ path: "/tmp/marche-recap.png" });
  await recap.getByRole("button", { name: /Enlever : Je t'achète Évoli/ }).click();
  g = await gestes(p);
  dire("LE × N'ENLÈVE QUE LE SIEN", g.length === 2 && g[0].annonceId === uuid(5) && !(await ecrit(p)).includes("Évoli"), await ecrit(p));
  dire("et sa ligne cesse de dire « Ajouté »", !/Ajouté/.test(await ligne(p, 4).innerText()) && /Ajouté/.test(await ligne(p, 5).innerText()));
  await p.locator("#text_editor_textarea").fill("Tout effacé");
  dire("effacer à la main vide aussi le récapitulatif", !await recap.isVisible());
  await p.close();
}

console.log("\nProposer un échange");
{
  const p = await monter();
  const l = ligne(p, 1);
  await l.getByRole("button", { name: "Proposer un échange" }).click();
  dire("rien n'est choisi : le bouton est éteint", await l.getByRole("button", { name: "Ajouter à ma réponse" }).isDisabled());
  await l.getByRole("button", { name: /Absol/ }).click();
  dire("CE N'EST PAS CE QU'ELLE CHERCHE, et ça n'empêche rien",
    /pas ce que Erin Kavanagh cherche/.test(await l.innerText()) && await l.getByRole("button", { name: "Ajouter à ma réponse" }).isEnabled());
  await l.getByRole("button", { name: /Tournegrin/ }).click({ force: true });
  dire("un Pokémon déjà au marché dit pourquoi", /déjà au marché : retire/.test(await l.innerText()));
  await l.getByRole("button", { name: "Boîte 3" }).click();
  dire("LES BOÎTES SONT LÀ", await l.getByRole("button", { name: /Ptéra/ }).isVisible() && !await l.getByRole("button", { name: /Absol/ }).isVisible());
  await l.getByRole("button", { name: "Équipe" }).click();
  await l.getByRole("button", { name: /Kabuto/ }).click();
  dire("le bon est reconnu", /Kabuto est ce que Erin/.test(await l.innerText()));
  if (PHOTO) await l.screenshot({ path: "/tmp/marche-tiroir.png" });
  await l.getByRole("button", { name: "Ajouter à ma réponse" }).click();
  const g = lireLeGeste(await ecrit(p));
  dire("LA PROPOSITION PORTE LES DEUX POKÉMON", g?.quoi === "propose" && g.pokemonId === uuid(22) && g.contre.surnom === "Braise", JSON.stringify(g));
  await p.close();
}

console.log("\nProposer un des miens");
{
  const p = await monter();
  await p.getByRole("button", { name: "Proposer un de mes Pokémon" }).click();
  const f = p.locator(".wm-marche__formulaire");
  const partir = f.getByRole("button", { name: "Ajouter à ma réponse" });
  await partir.click();
  dire("SANS POKÉMON, on dit ce qui manque", /Choisis d'abord/.test(await f.innerText()) && await ecrit(p) === "");
  await f.getByRole("button", { name: /Absol/ }).click();
  await f.getByLabel("Quel Pokémon").fill("Pikachou");
  await partir.click();
  dire("une espèce inconnue est refusée", /n'est pas un Pokémon que je connais/.test(await f.innerText()));
  await f.getByLabel("Quel Pokémon").fill("evoli");
  await f.getByLabel("Niveau minimum").fill("5");
  await f.getByLabel("Un mot, si tu veux").fill("Il est doux ;) [b]vraiment[/b]");
  if (PHOTO) await f.screenshot({ path: "/tmp/marche-formulaire.png" });
  await partir.click();
  let g = lireLeGeste(await ecrit(p));
  dire("L'ANNONCE ARRIVE ENTIÈRE", g?.quoi === "annonce" && g.voeu.especeId === 133 && g.voeu.niveau === 5 && g.mot === "Il est doux ;) [b]vraiment[/b]", JSON.stringify(g));
  dire("LE FORMULAIRE RESTE OUVERT pour le suivant", /Absol est dans ta réponse/.test(await f.innerText()) &&
    await f.locator('.wm-marche__carte[aria-pressed="true"]').count() === 0);
  if (PHOTO) await p.locator("#p5000").screenshot({ path: "/tmp/marche-suivant.png" });
  await f.getByRole("button", { name: /Kabuto/ }).click();
  await f.getByRole("button", { name: "Le vendre" }).click();
  dire("une vente ne demande pas d'espèce", !await f.getByLabel("Quel Pokémon").isVisible());
  await partir.click();
  dire("UNE VENTE SANS PRIX ne s'écrit pas", /Écris un prix/.test(await f.innerText()));
  await f.getByLabel("À quel prix, en ₽").fill("1200");
  await partir.click();
  g = await gestes(p);
  dire("UN ÉCHANGE ET UNE VENTE DANS LA MÊME RÉPONSE", g.length === 2 && g[0].sorte === "echange" && g[1].sorte === "vente" && g[1].prix === 1200 && g[1].pokemonId === uuid(22), JSON.stringify(g));
  await p.close();
}
{
  const p = await monter({ mien: SEUL });
  await p.getByRole("button", { name: "Proposer un de mes Pokémon" }).click();
  const f = p.locator(".wm-marche__formulaire");
  await f.getByRole("button", { name: /Absol/ }).click({ force: true });
  dire("SON DERNIER POKÉMON : UN MESSAGE D'ERREUR, et rien ne se choisit",
    /Absol est ton dernier Pokémon : tu ne peux pas t'en séparer/.test(await f.innerText()) &&
      await p.locator('.wm-marche__carte[aria-pressed="true"]').count() === 0);
  if (PHOTO) await f.screenshot({ path: "/tmp/marche-dernier.png" });
  await p.close();
}

console.log("\nLes messages");
{
  const p = await monter();
  dire("QUATRE CARTES, deux dans le même message, et la citation n'en fait pas une", p.cartes === 4 && await p.locator("#p9016 .wm-troc").count() === 2, String(p.cartes));
  dire("LA PHRASE DU BOUTON NE DOUBLE PLUS LA CARTE", !/Je te propose|Je vends Absol/.test(await p.locator("#p9016 .content").innerText()));
  dire("CE QUE LE JOUEUR A ÉCRIT RESTE", /Coucou les amis/.test(await p.locator("#p9016").innerText()));
  const [un, deux] = await p.locator("#p9016 .wm-troc").evaluateAll((l) => l.map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top]; }));
  dire("DEUX CARTES QUI SE SUIVENT SONT CÔTE À CÔTE", deux[0] > un[0] && deux[1] === un[1], JSON.stringify([un, deux]));
  dire("aucun marqueur en clair", !(await p.locator("#page-body").innerText()).includes("WM-MARCHE"));
  dire("CELUI QUI PROPOSE NE PEUT PAS S'ACCEPTER", await p.locator("#p9012").getByRole("button").count() === 0);
  dire("il lit qu'il attend", /En attente de la réponse de Erin/.test(await p.locator("#p9012").innerText()));
  dire("pas encore relevé : le Maître du Jeu s'en occupe", /prochain passage/.test(await p.locator("#p9016").innerText()));
  await p.close();
  const q = await monter({ moi: ERIN, mien: null });
  let g2;
  await q.locator("#p9012").getByRole("button", { name: "Accepter" }).click();
  const g = lireLeGeste(await ecrit(q));
  dire("LA PROPRIÉTAIRE ACCEPTE, même sans carnet connecté", g?.quoi === "repond" && g.reponse === "accepte" && g.propositionId === 9012 && g.pseudo === "Jake Dalziel", JSON.stringify(g));
  await q.locator("#p9012").getByRole("button", { name: "Refuser" }).click();
  g2 = await gestes(q);
  dire("ou change d'avis avant d'envoyer", g2.length === 1 && g2[0].reponse === "refuse");
  await q.locator("#p9016").getByRole("button", { name: "Accepter" }).click();
  g2 = await gestes(q);
  dire("RÉPONDRE À DEUX PROPOSITIONS D'UN COUP, chacune avec son rang", g2.length === 2 && g2[1].propositionId === 9016 && g2[1].propositionRang === 2, JSON.stringify(g2));
  if (PHOTO) await q.locator("#page-body").screenshot({ path: "/tmp/marche-messages.png" });
  await q.close();
}

console.log("\nLes autres regards");
{
  const p = await monter({ moi: null, mien: null, formulaire: false });
  dire("UN INVITÉ LIT TOUT ET N'A AUCUN BOUTON D'ACTION",
    await p.locator(".wm-marche__ligne").count() === 6 && await p.locator(".wm-marche__bouton").count() === 0);
  await p.close();
  const v = await monter({ annonces: [] });
  dire("un tableau vide le dit", /Personne ne propose/.test(await v.locator("[data-wm-marche]").innerText()));
  await v.close();
  const c = await monter({ mien: null });
  await c.getByRole("button", { name: "Proposer un de mes Pokémon" }).click();
  dire("sans carnet connecté, on dit quoi faire", /Connecte ton carnet/.test(await c.locator("[data-wm-marche]").innerText()));
  await c.close();
  for (const largeur of [360, 600, 800, 1000, 1130]) {
    const t = await monter({ largeur });
    await ligne(t, 1).getByRole("button", { name: "Proposer un échange" }).click();
    const trop = await t.evaluate(() => {
      const w = document.documentElement.clientWidth;
      return [...document.querySelectorAll(".wm-marche *, .wm-troc *")]
        .filter((e) => e.getBoundingClientRect().right > w + 1 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline" && !["SELECT", "INPUT"].includes(e.tagName)))
        .map((e) => e.className).slice(0, 4);
    });
    const nom = await t.locator(".wm-marche__nom").first().evaluate((e) => e.offsetHeight);
    dire(`à ${largeur} px un nom tient sur une ligne`, nom < 30, `${nom} px`);
    dire(`à ${largeur} px rien ne déborde`, trop.length === 0, trop.join(" | "));
    if (PHOTO) await t.locator("#page-body").screenshot({ path: `/tmp/marche-${largeur}.png` });
    if (largeur === 1130) {
      await t.evaluate(() => { document.documentElement.classList.add("wm-sombre"); document.body.classList.add("wm-sombre"); });
      const clair = await t.locator('.wm-marche__onglet[aria-pressed="true"]').first().evaluate((e) => Math.min(...getComputedStyle(e).color.match(/\d+/g).slice(0, 3).map(Number)));
      dire("DE NUIT, l'onglet choisi se lit", clair > 150, String(clair));
      if (PHOTO) await t.locator("#page-body").screenshot({ path: "/tmp/marche-sombre.png" });
    }
    await t.close();
  }
}

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE : le marché dit ce qu'il fait, et la relève sait le lire." : `\n${soucis.length} défaut(s) : ${soucis.join(" · ")}`);
if (soucis.length > 0) Deno.exit(1);
