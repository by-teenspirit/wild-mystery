// ════════════════════════════════════════════════════════════════════
//  outils/pnj.mjs — les PNJ dans les messages, dans un vrai navigateur
//
//      deno task pnj
//      deno run -A outils/pnj.mjs --photo     (écrit /tmp/pnj-banc.png)
//
//  COUVRE : src/adaptateurs/navigateur/module-pnj.ts
//           css/70-les-pnj.css
//
//  ── CE QUE SEUL UN NAVIGATEUR PEUT DIRE ─────────────────────────────
//
//    · que la colonne de profil CACHE vraiment ce qu'elle avait — le
//      pseudo du Maître du Jeu ne doit plus se lire ;
//    · qu'un JOUEUR qui écrit le même code n'obtient rien, et que son
//      texte reste lisible ;
//    · que la photo du bandeau est une zone du dépôt, et qu'une
//      adresse tapée dans le message n'y entre pas ;
//    · que rien ne déborde, à 1 280 comme à 390.
//
//  LE MESSAGE REPRODUIT `.post` TEL QUE LE SERT viewtopic_body.nouveau :
//  `.postprofile-avatar[data-id]` porte le numéro du compte.
// ════════════════════════════════════════════════════════════════════

import { readFileSync } from "node:fs";
import { Buffer } from "node:buffer";
import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");
const PHOTO = Deno.args.includes("--photo");

const PNJ = JSON.parse(lire("data/pnj.json"));
const michael = PNJ.pnj.find((p) => p.cle === "michael");
const syrus = PNJ.pnj.find((p) => p.cle === "syrus");

const message = (id, compte, pseudo, corps) => `
<div class="post row1 post--${id}" id="p${id}">
  <div class="postprofile" id="profile${id}"><dl><dt>
    <div class="postprofile-avatar" data-id="${compte}"><img src="/avatar.png" width="120" height="150" alt=""></div>
    <div class="postprofile-name"><a href="/u${compte}">${pseudo}</a></div>
    <div class="postprofile-rank">Rang</div>
  </dt><dd class="postprofile-info">Messages : 12</dd></dl></div>
  <div class="wm-post-corps">
    <div class="post-head">Message ${id}</div>
    <div class="postbody"><div class="content">${corps}</div></div>
  </div>
</div>`;

const SUJET = [
  message(
    1,
    3,
    "Maître du Jeu",
    `<div data-wm-pnj="syrus">
    <p>Bonjour à tous, j'ai une tâche pour vous.</p>
    <div data-wm-mission="014" data-wm-pour="Linus Armstrong" data-wm-ou="Port-Amarée"
      data-wm-avant="31 janvier" data-wm-gain="500 ₽">Rapporte-moi trois échantillons.</div>
  </div>`,
  ),
  message(
    2,
    3,
    "Maître du Jeu",
    `<div data-wm-pnj="boss">
    <div data-wm-obscur="359" data-wm-niveau="32" data-wm-etoiles="4" data-wm-lieu="Île Ténèbra">Il attaque tout ce qui bouge.</div>
  </div>`,
  ),
  message(
    3,
    12,
    "Une joueuse",
    `<div data-wm-pnj="michael">
    <div data-wm-annonce data-wm-titre="Fausse annonce" data-wm-image="phenacit">Je suis Michael, croyez-moi.</div>
  </div>`,
  ),
  message(
    4,
    3,
    "Maître du Jeu",
    `<div data-wm-pnj="michael">
    <div data-wm-annonce data-wm-titre="Le Festival du Soleil ouvre ses portes" data-wm-image="phenacit"><p>Habitants de Rhode, venez nombreux.</p><div data-wm-parole><p>Je vous attends sous le soleil.</p></div></div>
    <div data-wm-annonce data-wm-titre="Sans photo" data-wm-image="https://exemple.test/x.jpg">Une adresse ne passe pas.</div>
  </div>`,
  ),
  message(
    5,
    3,
    "Maître du Jeu",
    `<div data-wm-pnj="gardien-feu"><p>Le champion n'est pas là. Montre-moi ton équipe.</p></div>`,
  ),
  message(6, 1, "Arceus", `<div data-wm-pnj="personne"><p>Une clé inconnue.</p></div>`),
].join("\n");

const PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Sujet</title>
<style>${lire("panneau-admin/jetons.css")}</style>
<style>${lire("css/wild-mystery.css")}</style>
<style>/* ce que ModernBB pose de lui-même, et que la feuille du dépôt suppose */
#modernbb .post { display: flex; flex-wrap: wrap; }</style>
</head><body id="modernbb"><div id="container"><div id="main-content"><div class="topic">${SUJET}</div></div></div></body></html>`;

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

let passes = 0;
const soucis = [];
const dire = (quoi, ok, detail) => {
  if (ok) passes += 1;
  else soucis.push(quoi);
  console.log(`  ${ok ? "ok" : " x"}   ${quoi}${detail === undefined ? "" : ` — ${detail}`}`);
};

const nav = await ouvrirChromium(chromium);
async function monter(large) {
  const p = await nav.newPage({ viewport: { width: large, height: 1000 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.route("**/*", (r) => {
    const u = r.request().url();
    if (/(monomer|switcheroo)\.js/.test(u)) {
      return r.fulfill({ contentType: "text/javascript", body: "" });
    }
    if (u.endsWith("/js/wild-mystery.js")) {
      return r.fulfill({ contentType: "text/javascript", body: lire("js/wild-mystery.js") });
    }
    const donnee = u.match(/\/data\/([a-z0-9-]+\.json)$/);
    if (donnee !== null) {
      try {
        return r.fulfill({ contentType: "application/json", body: lire("data/" + donnee[1]) });
      } catch {
        return r.fulfill({ status: 404, body: "" });
      }
    }
    if (/\/assets\/.+\.(png|jpg)$/.test(u)) {
      try {
        return r.fulfill({
          contentType: u.endsWith(".png") ? "image/png" : "image/jpeg",
          body: readFileSync(R + new URL(u).pathname.replace(/^\//, "")),
        });
      } catch {
        return r.fulfill({ status: 404, body: "" });
      }
    }
    //  EN PHOTO, les vraies illustrations si on les a mises de côté dans
    //  /tmp/art (le harnais n'a pas le réseau) ; sinon un pixel.
    const art = u.match(/official-artwork\/(\d+)\.png$/);
    if (PHOTO && art !== null) {
      try {
        return r.fulfill({
          contentType: "image/png",
          body: readFileSync(`/tmp/art/${art[1]}.png`),
        });
      } catch { /* un pixel */ }
    }
    if (/\.(png|jpg|gif)$/.test(u)) return r.fulfill({ contentType: "image/png", body: PIXEL });
    if (u.includes("supabase")) return r.fulfill({ status: 404, body: "" });
    return r.fulfill({ contentType: "text/html; charset=utf-8", body: PAGE });
  });
  await p.goto("http://wild-mystery.test/t1-un-sujet");
  await p.addScriptTag({ url: "http://wild-mystery.test/js/wild-mystery.js" });
  await p.waitForSelector(".wm-pnj-carte", { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(300);
  return p;
}

const lu = async (p) =>
  await p.evaluate(() => {
    const message = (id) => {
      const post = document.getElementById(`p${id}`);
      const profil = post.querySelector(".postprofile");
      const visible = (n) =>
        n !== null && getComputedStyle(n).display !== "none" &&
        n.getBoundingClientRect().height > 0;
      return {
        classes: post.className,
        carte: post.querySelector(".wm-pnj-carte")?.querySelector(".wm-pnj-carte__nom")
          ?.textContent ?? null,
        pastille: post.querySelector(".wm-pnj-carte__pastille")?.textContent ?? null,
        pseudoVisible: visible(profil.querySelector(".postprofile-name")),
        annonces: [...post.querySelectorAll(".wm-pnj-annonce")].map((a) => ({
          titre: a.querySelector(".wm-pnj-annonce__grand")?.textContent ?? null,
          photo: a.querySelector(".wm-pnj-annonce__bandeau")?.style.getPropertyValue(
            "--pnj-photo",
          ) ?? "",
          signature: a.querySelector(".wm-pnj-annonce__signature")?.textContent ?? null,
          texte: a.querySelector(".wm-pnj-annonce__texte")?.textContent?.trim() ?? "",
          paroles: [...a.querySelectorAll(".wm-pnj-replique .wm-pnj-bulle__texte")].map((t) =>
            t.textContent?.trim() ?? ""
          ),
          introHorsBulle: [...a.querySelectorAll(".wm-pnj-annonce__texte > p")]
            .some((x) =>
              x.textContent?.startsWith("Habitants") && x.closest(".wm-pnj-bulle") === null
            ),
          sceau: a.querySelector(".wm-pnj-annonce__sceau") !== null,
        })),
        obscur: (() => {
          const o = post.querySelector(".wm-pnj-obscur");
          return o === null ? null : {
            titre: o.querySelector(".wm-pnj-obscur__titre")?.textContent ?? null,
            pleines: o.querySelectorAll(".wm-pnj-obscur__etoile").length,
            vides: o.querySelectorAll(".wm-pnj-obscur__etoile--vide").length,
            faits: [...o.querySelectorAll(".wm-pnj-obscur__faits span")].map((s) =>
              s.textContent
            ),
          };
        })(),
        mission: (() => {
          const m = post.querySelector(".wm-pnj-mission");
          return m === null ? null : {
            titre: m.querySelector(".wm-pnj-mission__titre")?.textContent ?? null,
            numero: m.querySelector(".wm-pnj-mission__numero")?.textContent ?? null,
            mots: [...m.querySelectorAll(".wm-pnj-mission__mot")].map((s) => s.textContent),
          };
        })(),
        scene: post.querySelector(".wm-pnj-scene__qui")?.textContent ?? null,
        fondDuCorps: getComputedStyle(post.querySelector(".wm-post-corps")).backgroundImage,
        fondDuVisage: (() => {
          const v = post.querySelector(".wm-pnj-replique__visage");
          return v === null ? "" : getComputedStyle(v).backgroundColor;
        })(),
        fondDeLaSurface:
          getComputedStyle(document.documentElement).getPropertyValue("--wm-fond-surface")
              .trim() === ""
            ? ""
            : (() => {
              const t = document.createElement("span");
              t.style.background = "var(--wm-fond-surface)";
              document.body.append(t);
              const c = getComputedStyle(t).backgroundColor;
              t.remove();
              return c;
            })(),
        policeDeLaBulle: (() => {
          const t = post.querySelector(".wm-pnj-bulle__texte");
          return t === null ? "" : getComputedStyle(t).fontFamily;
        })(),
        policeDuMessage: getComputedStyle(post.querySelector(".postbody .content")).fontFamily,
        bulles: [...post.querySelectorAll(".wm-pnj-bulle")].map((b) => ({
          visage:
            b.closest(".wm-pnj-replique")?.querySelector(".wm-pnj-replique__visage img") !=
              null,
          decor: b.style.getPropertyValue("--pnj-decor"),
          dansUneAnnonce: b.closest(".wm-pnj-annonce") !== null,
          nom: b.querySelector(".wm-pnj-bulle__nom")?.textContent ?? null,
          texte:
            b.querySelector(".wm-pnj-bulle__texte")?.textContent?.replace(/\s+/g, " ").trim() ??
              "",
          suite: b.querySelector(".wm-pnj-bulle__suite") !== null,
          contientUnBloc:
            b.querySelector(".wm-pnj-mission, .wm-pnj-obscur, .wm-pnj-annonce") !== null,
        })),
        equipe: [...post.querySelectorAll(".wm-pnj-carte__membre")].map((c) =>
          c.querySelector("img") === null ? c.textContent : "img"
        ),
        texteBrut: post.querySelector(".postbody .content")?.textContent?.replace(/\s+/g, " ")
          .trim(),
        portraitLarge: Math.round(
          post.querySelector(".wm-pnj-carte__portrait-image")?.getBoundingClientRect().width ??
            0,
        ),
      };
    };
    return {
      m: [1, 2, 3, 4, 5, 6].map(message),
      deborde: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });

console.log("\n── le profil devient le PNJ ──");
const p = await monter(1280);
const v = await lu(p);
const [m1, m2, m3, m4, m5, m6] = v.m;
dire("Syrus parle : sa carte remplace le profil", m1.carte === syrus.nom, m1.carte);
dire("le pseudo du Maître du Jeu ne se lit plus", m1.pseudoVisible === false);
dire(
  "le message prend la couleur du laboratoire",
  m1.classes.includes("wm-pnj--labo"),
  m1.classes,
);
dire("la pastille dit PNJ et le titre", m1.pastille === `PNJ · ${syrus.titre}`, m1.pastille);
dire("le Boss a la teinte de la Team Ombre", m2.classes.includes("wm-pnj--ombre"));
dire("Michael parle depuis le compte du staff", m4.carte === michael.nom, m4.carte);
dire(
  "une clé inconnue ne change pas le profil",
  m6.carte === null && m6.pseudoVisible === true,
);

console.log("\n── on voit tout de suite qu'un PNJ parle ──");
dire(
  "chaque bulle porte le visage du PNJ",
  m1.bulles.length > 0 && m1.bulles.every((b) => b.visage),
);
dire("pas de bandeau de scène : la bulle porte la différence", m1.scene === null);
dire(
  "le lieu du PNJ passe derrière ses mots : Samaragd pour Syrus",
  /assets\/zones\/samaragd\.jpg/.test(m1.bulles[0]?.decor ?? ""),
  m1.bulles[0]?.decor,
);
dire(
  "et la ville de l'arène pour son gardien",
  /assets\/zones\/station-service\.jpg/.test(m5.bulles[0]?.decor ?? ""),
  m5.bulles[0]?.decor,
);
dire(
  "le fond coloré est seulement dans la bulle, pas sur le message",
  m1.fondDuCorps === "none" && m1.fondDuVisage === m1.fondDeLaSurface,
  `${m1.fondDuCorps} · visage ${m1.fondDuVisage}`,
);
dire(
  "la voix du PNJ a sa police, pas celle du corps du message",
  m1.policeDeLaBulle !== "" && m1.policeDeLaBulle !== m1.policeDuMessage,
  `${m1.policeDeLaBulle} / ${m1.policeDuMessage}`,
);

console.log("\n── la bulle de dialogue ──");
dire(
  "ce que dit Syrus est dans une bulle à son nom",
  m1.bulles.length === 1 && m1.bulles[0].nom === syrus.nom &&
    m1.bulles[0].texte === "Bonjour à tous, j'ai une tâche pour vous.",
  JSON.stringify(m1.bulles),
);
dire(
  "la mission reste hors de la bulle",
  m1.bulles.every((b) => !b.contientUnBloc) && m1.mission !== null,
);
dire("la petite flèche attend en bas", m1.bulles[0]?.suite === true);
dire(
  "un message qui ne fait que montrer n'a pas de bulle hors de ses blocs",
  m2.bulles.length === 0 && m4.bulles.every((b) => b.dansUneAnnonce),
);
dire(
  "le gardien parle aussi en bulle",
  m5.bulles.length === 1 && m5.bulles[0].nom === "Le gardien de l’Arène Feu",
);

console.log("\n── un joueur n'obtient rien ──");
dire("le profil de la joueuse reste le sien", m3.carte === null && m3.pseudoVisible === true);
dire("aucune annonce n'est habillée chez elle", m3.annonces.length === 0);
dire("ni aucune bulle", m3.bulles.length === 0);
dire("son texte reste lisible", m3.texteBrut === "Je suis Michael, croyez-moi.", m3.texteBrut);

console.log("\n── l'annonce officielle ──");
dire("deux annonces dans le message de Michael", m4.annonces.length === 2);
dire(
  "le titre vient de l'attribut",
  m4.annonces[0]?.titre === "Le Festival du Soleil ouvre ses portes",
);
dire(
  "la photo est la zone du dépôt",
  /assets\/zones\/phenacit\.jpg/.test(m4.annonces[0]?.photo ?? ""),
  m4.annonces[0]?.photo,
);
dire(
  "une adresse tapée n'entre pas dans le bandeau",
  m4.annonces[1]?.photo === "",
  m4.annonces[1]?.photo,
);
dire("la signature est celle de Michael", m4.annonces[0]?.signature === michael.signature);
dire(
  "le texte du staff est gardé",
  (m4.annonces[0]?.texte ?? "").startsWith("Habitants de Rhode"),
);
dire(
  "les paroles de Michael sont une réplique, dans l'annonce",
  JSON.stringify(m4.annonces[0]?.paroles) ===
    JSON.stringify(["Je vous attends sous le soleil."]),
  JSON.stringify(m4.annonces[0]?.paroles),
);
dire("le texte d'intro reste hors de la bulle", m4.annonces[0]?.introHorsBulle === true);
dire(
  "avec des paroles, pas de sceau ; sans paroles, le sceau",
  m4.annonces[0]?.sceau === false && m4.annonces[1]?.sceau === true,
);

console.log("\n── un Pokémon Obscur apparaît ──");
dire(
  "le titre nomme l'espèce",
  m2.obscur?.titre === "Un Absol obscur apparaît",
  m2.obscur?.titre,
);
dire("quatre étoiles pleines, une vide", m2.obscur?.pleines === 4 && m2.obscur?.vides === 1);
dire(
  "le niveau et la conscience sont écrits",
  JSON.stringify(m2.obscur?.faits) === JSON.stringify(["Niveau 32", "Conscience 4 sur 5"]),
  JSON.stringify(m2.obscur?.faits),
);

console.log("\n── la mission ──");
dire(
  "Syrus donne une mission du laboratoire",
  m1.mission?.titre === syrus.mission,
  m1.mission?.titre,
);
dire("son numéro est écrit", m1.mission?.numero === "N° 014");
dire(
  "les quatre lignes, dans l'ordre",
  JSON.stringify(m1.mission?.mots) ===
    JSON.stringify(["Pour", "Où", "Avant le", "Ce que ça rapporte"]),
  JSON.stringify(m1.mission?.mots),
);

console.log("\n── le gardien d'arène ──");
const equipes = JSON.parse(lire("data/equipes-de-champions.json"));
const nFeu = equipes.equipes.feu.membres.length;
dire("le gardien de l'Arène Feu parle", m5.carte === "Le gardien de l’Arène Feu", m5.carte);
dire(
  `son équipe : le premier se montre, les ${nFeu - 1} autres se taisent`,
  m5.equipe.length === nFeu && m5.equipe[0] === "img" &&
    m5.equipe.slice(1).every((x) => x === "?"),
  JSON.stringify(m5.equipe),
);
dire(
  "le portrait est réduit, jamais agrandi au-delà de 112 px",
  m1.portraitLarge > 0 && m1.portraitLarge <= 112,
  m1.portraitLarge,
);
dire("rien ne déborde à 1 280", v.deborde === false);
if (PHOTO) {
  await p.screenshot({ path: "/tmp/pnj-banc.png", fullPage: true });
  console.log("  photo : /tmp/pnj-banc.png");
}
await p.close();

console.log("\n── sur un téléphone ──");
const t = await monter(390);
const vt = await lu(t);
dire("rien ne déborde à 390", vt.deborde === false);
dire("la carte du PNJ est là aussi", vt.m[0].carte === syrus.nom);
//  LE 28 DÉCEMBRE, SUR LA MAQUETTE : à 390, `58-page-par-page.css`
//  remettait la fiche en grille, et « Maître du Jeu » reparaissait à
//  côté de la carte du PNJ.
dire(
  "le pseudo du Maître du Jeu reste caché sur un téléphone",
  vt.m[0].pseudoVisible === false,
);
await t.close();

await nav.close();
console.log(`\n${passes} contrôles passés.`);
if (soucis.length > 0) {
  console.log(`\n${soucis.length} DÉFAUT(S).`);
  for (const s of soucis) console.log("  · " + s);
  Deno.exit(1);
}
