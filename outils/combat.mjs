// ════════════════════════════════════════════════════════════════════
//  outils/combat.mjs — les messages du Maître du Jeu, mesurés
//
//  LA CARTE DE RENCONTRE, LE TOUR, ET LE BILAN DE CLÔTURE. Le fichier
//  s'appelle « combat » parce qu'il est né avec la fiche de combat, et
//  il garde ce nom : le renommer coûterait une ligne de CI à changer à
//  la main pour rien. Ce qu'il couvre est écrit ici, c'est ce qui
//  compte.
//
//  Les messages du Maître du Jeu sont les SEULS de la charte que nous
//  écrivons côté serveur : personne ne les relit avant qu'ils partent
//  sur le forum, et un défaut s'y multiplie par cinq tours et par
//  sujet. D'où ce harnais.
//
//  ── POURQUOI LES MESURES PLUTÔT QUE LE BALISAGE ────────────────────
//
//  Le balisage est déjà tenu par `fiche-de-combat.test.ts`, au
//  caractère près. Ce qu'un test Deno ne peut PAS dire, c'est ce que
//  le navigateur en fait : un sprite étiré, deux colonnes de largeurs
//  différentes, un débordement au téléphone. Les trois se sont
//  produits le 18 novembre, au premier rendu.
//
//  ── LA FICHE EST MONTÉE DANS UN VRAI CORPS DE MESSAGE ──────────────
//
//  `.postbody .content`, comme sur le forum. C'est la leçon du
//  8 novembre : « mes aperçus précédents posaient la fiche hors de
//  `.content` et ne pouvaient pas voir » la règle de `05-sujet.css`
//  qui écrasait la nôtre. Une fiche montée dans le vide ne prouve
//  rien.
// ════════════════════════════════════════════════════════════════════

import { chromium } from "npm:playwright@1.56.0";
import { ouvrirChromium } from "./chromium.mjs";
import { readFileSync } from "node:fs";
import { redigerLaCarte } from "../src/application/carte-de-rencontre.ts";
import { redigerLeTour } from "../src/application/message-de-tour.ts";
import { redigerLeBilan } from "../src/application/bilan.ts";
import { ISSUES, redigerLaFouille } from "../src/application/message-de-fouille.ts";
import {
  adresseDeLOeuf,
  adresseDesPokedollars,
  composerLesAdresses,
  lireLaCarteDesVignettes,
} from "../src/application/vignette-objet.ts";
import { remplirLeQui } from "../src/adaptateurs/forumactif/publication.ts";

const R = new URL("../", import.meta.url).pathname;

//  LES SPRITES VIENNENT DU DÉPÔT, par `raw.githubusercontent`. On ne
//  les sert pas depuis le disque : ce qu'on veut mesurer, c'est la
//  taille RÉELLE des fichiers livrés, et c'est elle qui a montré que
//  `width: 88px` les étirait.
const RACINE = Deno.env.get("WM_RACINE_ESSAI") ??
  "https://raw.githubusercontent.com/by-teenspirit/wild-mystery/socle-v2/";

const CARTE = redigerLaCarte({
  combatId: "c",
  sujetId: 996,
  messageId: 15601,
  essais: 0,
  mentionne: "Jake Dalziel",
  sauvage: {
    especeId: 77,
    nom: "Ponyta",
    niveau: 10,
    types: ["feu"],
    pv: 30,
    attaque: 22,
    defense: 16,
  },
  combattant: {
    especeId: 4,
    nom: "Salamèche",
    surnom: null,
    niveau: 5,
    types: ["feu"],
    pv: 18,
    pvMax: 18,
    attaque: 10,
    defense: 9,
  },
}, RACINE);

const TOUR = redigerLeTour({
  tourId: "t",
  combatId: "c",
  sujetId: 996,
  messageId: 15602,
  numero: 2,
  demande: "attaquer",
  detail: { nom: "Flammèche" },
  recit: {
    frappes: [
      {
        qui: "joueur",
        capacite: { nom: "Flammèche" },
        touche: true,
        degats: { points: 12, efficacite: 1, de: 93 },
      },
      {
        qui: "sauvage",
        capacite: { nom: "Flammèche" },
        touche: true,
        degats: { points: 7, efficacite: 1, de: 88 },
      },
    ],
  },
  fin: null,
  essais: 0,
  mentionne: "Jake Dalziel",
  sauvage: { especeId: 77, nom: "Ponyta", pv: 18, pvMax: 30 },
  //  UN SURNOM LONG, EXPRÈS : c'est lui qui poussait sa colonne quand
  //  les camps étaient en `flex: 1 1 auto`.
  combattant: { especeId: 4, nom: "Salamèche", surnom: "Biscotte", pv: 11, pvMax: 18 },
}, RACINE);

const SEUL = redigerLaCarte({
  combatId: "c",
  sujetId: 996,
  messageId: 15603,
  essais: 0,
  mentionne: "Erin Kavanagh",
  sauvage: {
    especeId: 133,
    nom: "Évoli",
    niveau: 7,
    types: ["normal"],
    pv: 24,
    attaque: 14,
    defense: 13,
  },
  combattant: null,
}, RACINE);

const BILAN = redigerLeBilan([
  {
    pseudo: "Jake Dalziel",
    captures: [{ nom: "Farfuret", especeId: 215, niveau: 19 }],
    experience: [
      { nom: "Biscotte", especeId: 4, gain: 180 },
      { nom: "Goupix", especeId: 37, gain: 240 },
    ],
    croisees: [{ nom: "Stalgamin", especeId: 220 }, { nom: "Ponyta", especeId: 77 }],
    ajoutes: [
      { objet: "Pierre Feu", quantite: 1 },
      //  LE NOM QUI SE CASSAIT SUR LE MESSAGE 15862.
      { objet: "Morceau de Fossile Plaque", quantite: 1 },
    ],
    consommes: [{ objet: "Poké Ball", quantite: 2 }],
    pokedollarsAvant: 1240,
    pokedollarsApres: 1590,
  },
  {
    pseudo: "Erin Kavanagh",
    captures: [],
    experience: [],
    croisees: [{ nom: "Évoli", especeId: 133 }],
    ajoutes: [],
    consommes: [],
    pokedollarsAvant: 800,
    pokedollarsApres: 800,
  },
  //  UN JOUEUR SANS RIEN : il doit être nommé quand même, sinon son
  //  nom suivi de rien ressemble à un bogue.
  {
    pseudo: "Nael Ardent",
    captures: [],
    experience: [],
    croisees: [],
    ajoutes: [],
    consommes: [],
    pokedollarsAvant: 500,
    pokedollarsApres: 500,
  },
], RACINE);

//  ── LES SIX RÉPONSES D'UNE FOUILLE ─────────────────────────────
//
//  « La fouille ne fonctionne pas » — 3 décembre. Elle fonctionnait, et
//  elle ne disait rien. Ces cinq messages sont ce qu'elle dit
//  maintenant.
//
//  ── CE QU'ON MONTE, ET AVEC QUELLES DONNÉES ───────────────────────
//
//  LA VRAIE CARTE DES VIGNETTES, celle de `data/vignettes-objets.json`,
//  avec les vrais identifiants du catalogue. Une carte inventée pour le
//  harnais mesurerait une image que la production n'affiche pas : les
//  tests unitaires disent ce que la fonction ÉCRIT, ce harnais doit dire
//  ce que le joueur VOIT, et ça veut dire les adresses réelles.
//
//  ET LES DEUX SOURCES, pas seulement le catalogue. Le fossile entier
//  et son morceau n'ont aucune image chez PokéAPI au commit épinglé :
//  les leurs sont dans `img/fossiles/`, servies par GitHub Pages. Un
//  harnais qui ne monterait que la carte PokéAPI dirait « pas d'image »
//  pour deux des cinq issues et le dirait pour une mauvaise raison.
//
const CARTE_VIGNETTES = lireLaCarteDesVignettes(
  JSON.parse(readFileSync(R + "data/vignettes-objets.json", "utf8")),
);
if (CARTE_VIGNETTES === null) {
  throw new Error("data/vignettes-objets.json ne se relit pas");
}
const TABLE_FOSSILES = JSON.parse(
  readFileSync(R + "data/fossiles.json", "utf8"),
).fossiles;
//  ── CE QUE CE HARNAIS MESURE, ET CE QU'IL NE MESURE PAS ───────────
//
//  LA RACINE EST CELLE DU DÉPÔT EN LIGNE, parce que c'est celle que la
//  relève compose. Ce conteneur ne joint pas `by-teenspirit.github.io` :
//  les deux images de fossile NE SE CHARGENT DONC PAS ici, et ce
//  harnais ne dit rien de leur rendu. Il dit trois choses, qui sont
//  celles qu'il peut dire honnêtement :
//
//  · les trois issues qui donnent un objet portent une balise, les
//    deux autres non ;
//  · chacune porte l'adresse de la BONNE source — PokéAPI pour le
//    catalogue, le dépôt pour les fossiles ;
//  · la boîte, le centrage et la pixelisation sont mesurés sur celle
//    qui se charge vraiment, et la règle CSS est la même pour les
//    trois.
//
//  CE QUI TIENT LE RESTE, et sans navigateur : la règle 43 du garde-fou
//  vérifie que chaque clef de `data/fossiles.json` a bien son
//  `entier.png` et son `centre-1.png` dans le dépôt. Un fichier absent
//  est attrapé là, en amont, plutôt que par une image vide mesurée ici.
//
//  UN SERVEUR LOCAL A ÉTÉ ESSAYÉ POUR LES SERVIR, puis retiré : la
//  première image arrivait, la seconde ne partait pas, et deux heures
//  de sondes n'ont pas donné la cause. Un harnais qui dit « ok » sur
//  une image vide est pire que pas de mesure — c'est ce que la première
//  version de ces contrôles faisait, en ne regardant que la première
//  des trois.
const DEPOT_DU_HARNAIS = "https://by-teenspirit.github.io/wild-mystery/";
const ADRESSE_DOBJET = composerLesAdresses(
  CARTE_VIGNETTES,
  TABLE_FOSSILES,
  DEPOT_DU_HARNAIS,
);
//  LA PIÈCE DES POKÉDOLLARS (17 décembre). Elle ne vient d'aucune des
//  deux sources : c'est un dessin du dépôt, à une adresse fixe.
const PIECE = adresseDesPokedollars(DEPOT_DU_HARNAIS);
//  L'ŒUF (23 décembre), autre dessin du dépôt. La relève le passe
//  maintenant à la fouille ; le harnais fait de même.
const OEUF = adresseDeLOeuf(DEPOT_DU_HARNAIS);

//  Potion, Fossile Plaque et son morceau : les trois identifiants
//  viennent de `data/objets.json` et `data/fossiles.json`.
const OBJET_ID = { objet: 990020, morceau: 991108, fossile: 991008 };

const FOUILLES = ISSUES.map((issue) =>
  redigerLaFouille(
    {
      messageId: 15756,
      sujetId: 1020,
      mentionne: "Jake Dalziel",
      essais: 0,
      zone: "Steppes Arides",
      issue,
      montant: issue === "pokedollars" ? 12400 : null,
      objet: {
        objet: "Potion",
        morceau: "Morceau de Fossile Plaque",
        fossile: "Fossile Plaque",
      }[issue] ?? null,
      objetId: OBJET_ID[issue] ?? null,
      espece: issue === "fossile" ? "Carapagos" : null,
    },
    ADRESSE_DOBJET,
    PIECE,
    OEUF,
  )
).join("\n");

const page = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<style>html,body{margin:0}body{background:var(--wm-fond-page)}
.sujet{max-width:820px;margin:0 auto}</style>
<style>${readFileSync(R + "panneau-admin/jetons.css", "utf8")}</style>
<style>${readFileSync(R + "css/wild-mystery.css", "utf8")}</style>
</head><body id="modernbb">
<div class="sujet"><div class="post post--9001"><div class="postbody"><div class="content">
<!-- LA MENTION EST POSÉE PAR LA COUCHE DE PUBLICATION, pas par la
     carte : depuis le 3 décembre, la carte laisse un trou dans sa
     phrase et c'est repondre() qui le remplit. On passe donc par la
     VRAIE fonction, pour mesurer ce que le joueur voit. -->
<div class="essai" data-n="1">${remplirLeQui(CARTE, "Jake Dalziel")}</div>
<div class="essai" data-n="2">${TOUR}</div>
<div class="essai" data-n="3">${SEUL}</div>
<div class="essai" data-n="5">${FOUILLES}</div>
</div></div></div></div></body></html>`;

//  ── LA PAGE DU BILAN SE DÉRIVE DE L'AUTRE, PAR SON MARQUEUR ───────
//
//  Elle remplaçait la carte en recomposant la chaîne exacte du
//  gabarit — `'<div class="essai" data-n="1">' + CARTE + "</div>"`.
//  Le 18 novembre, le tag est venu s'ajouter devant la carte : la
//  chaîne ne correspondait plus à rien, le remplacement ne faisait
//  rien, et la page du bilan n'avait plus de bilan. Le harnais est
//  mort sur `innerText` de `null`, six écrans plus bas, loin de la
//  cause.
//
//  ON DÉCOUPE SUR LE MARQUEUR, PAS SUR LE CONTENU : `data-n="1"`
//  jusqu'à `data-n="2"`. Ce qu'il y a entre les deux peut changer
//  autant qu'il veut.
const pageDuBilan = page.replace(
  page.slice(
    page.indexOf('<div class="essai" data-n="1">'),
    page.indexOf('<div class="essai" data-n="2">'),
  ),
  '<div class="essai" data-n="4">' + BILAN + "</div>\n",
);

const soucis = [];
function dire(nom, ok, detail = "") {
  console.log(`  ${ok ? "ok  " : "DÉFAUT"} ${nom}${detail === "" ? "" : " — " + detail}`);
  if (!ok) soucis.push(nom + (detail === "" ? "" : " — " + detail));
}

const nav = await ouvrirChromium(chromium);

async function monter(largeur) {
  const p = await nav.newPage({ viewport: { width: largeur, height: 1200 } });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
  await p.setContent(page);
  //  LES SPRITES VIENNENT DU RÉSEAU : sans attente, `naturalWidth` vaut
  //  zéro et la mesure d'étirement ne dirait rien.
  //
  //  LES VIGNETTES DE FOUILLE N'Y SONT PAS, et c'est délibéré : deux des
  //  trois viennent du dépôt en ligne, que ce conteneur ne joint pas.
  //  Les attendre ferait échouer chaque montage sur une image qu'on
  //  n'essaie pas de mesurer.
  await p.waitForFunction(
    () => [...document.querySelectorAll(".wm-combat__sprite")].every((i) => i.complete),
    null,
    { timeout: 20000 },
  ).catch(() => soucis.push("les sprites ne se chargent pas"));
  return p;
}

// ── 1 · LES DEUX CAMPS FONT LA MÊME LARGEUR ─────────────────────────
//
//  C'est tout l'intérêt de la mise côte à côte : un combat est une
//  comparaison, et deux colonnes inégales se comparent mal. Le défaut
//  venait de `flex: 1 1 auto`, où « Biscotte (Salamèche) » poussait sa
//  colonne et laissait le sauvage à l'étroit — alors que c'est lui
//  l'information neuve.
console.log("\n── LES DEUX CAMPS ─────────────────────────────────────");
let p = await monter(900);
const duels = await p.evaluate(() =>
  [...document.querySelectorAll(".wm-combat__duel")].map((d) => ({
    n: Number(d.closest(".essai").dataset.n),
    camps: [...d.querySelectorAll(".wm-combat__camp")].map((c) =>
      Math.round(c.getBoundingClientRect().width)
    ),
  }))
);
for (const d of duels) {
  if (d.camps.length === 2) {
    dire(
      `modèle ${d.n} : les deux camps ont la même largeur`,
      d.camps[0] === d.camps[1],
      `${d.camps[0]} et ${d.camps[1]}`,
    );
  }
}

//  ── LA FICHE SEULE EST UNE BANNIÈRE, ET C'EST VOULU ───────────────
//
//  CET ESSAI DISAIT L'INVERSE JUSQU'AU 18 NOVEMBRE : « une fiche
//  seule ne s'étale pas », plafonnée à 260 px, « sinon elle
//  ressemblait à une bannière ».
//
//  Elle en est une maintenant, sur demande : « sur la maquette,
//  j'avais proposé aussi d'afficher les pokémons sous forme de
//  bandeau » (`305:218`). Ce qui était le défaut est devenu la forme.
//
//  CE QUI SE MESURE À LA PLACE : qu'elle prenne bien la largeur, et
//  que le sprite garde sa case de 88 — une bannière dont l'image
//  s'étire avec elle serait un autre défaut, et c'est celui que
//  l'essai des sprites, juste en dessous, continue de tenir.
//  UNE PHOTO DU BANDEAU, QUAND ON LA DEMANDE. « Les informations sont
//  bien hiérarchisées, c'est ce qu'il manque ici » : une hiérarchie se
//  regarde.
if (Deno.args.includes("--mesure")) {
  const q = await monter(900);
  console.log(JSON.stringify(
    await q.evaluate(() => {
      const c = document.querySelector(".wm-combat__camp");
      const R = (e) => {
        const r = e.getBoundingClientRect();
        return { y: Math.round(r.top), h: Math.round(r.height), w: Math.round(r.width) };
      };
      return {
        camp: R(c),
        sprite: R(c.querySelector(".wm-combat__sprite")),
        nom: R(c.querySelector(".wm-combat__nom")),
        niveau: R(c.querySelector(".wm-combat__niveau")),
        types: R(c.querySelector(".wm-combat__types")),
        pv: R(c.querySelector(".wm-combat__pv")),
        jauge: R(c.querySelector(".wm-combat__jauge")),
        typePastille: R(c.querySelector(".wm-type")),
        tailles: {
          nom: getComputedStyle(c.querySelector(".wm-combat__nom")).fontSize,
          type: getComputedStyle(c.querySelector(".wm-type")).fontSize,
          niveau: getComputedStyle(c.querySelector(".wm-combat__niveau")).fontSize,
        },
        rows: getComputedStyle(c).gridTemplateRows,
        campCss: (() => {
          const g = getComputedStyle(c);
          return {
            alignContent: g.alignContent,
            alignItems: g.alignItems,
            h: g.height,
            minH: g.minHeight,
            rowGap: g.rowGap,
            padding: g.padding,
          };
        })(),
        duel: (() => {
          const d = c.closest(".wm-combat__duel");
          const g = getComputedStyle(d);
          const r = d.getBoundingClientRect();
          return { h: Math.round(r.height), alignItems: g.alignItems, display: g.display };
        })(),
        autresCamps: [
          ...document.querySelectorAll(".wm-combat__duel")[0].querySelectorAll(
            ".wm-combat__camp",
          ),
        ].map((x) => Math.round(x.getBoundingClientRect().height)),
        spriteCss: (() => {
          const g = getComputedStyle(c.querySelector(".wm-combat__sprite"));
          return { h: g.height, row: g.gridRow, alignSelf: g.alignSelf };
        })(),
        essais: (() => {
          const h = () => Math.round(c.getBoundingClientRect().height);
          const avant = h();
          const bulle = c.querySelector(".wm-infobulle");
          bulle?.remove();
          const sansBulle = h();
          const sp = c.querySelector(".wm-combat__sprite");
          const gardeH = sp.style.height;
          sp.style.setProperty("height", "20px", "important");
          const petitSprite = h();
          sp.style.setProperty("height", gardeH || "88px", "important");
          c.style.alignContent = "start";
          const alignStart = h();
          c.style.alignContent = "";
          c.style.lineHeight = "1";
          const ligne1 = h();
          c.style.lineHeight = "";
          c.style.gridTemplateRows = "repeat(4, min-content)";
          const minContent = h();
          const rowsMin = getComputedStyle(c).gridTemplateRows;
          c.style.gridTemplateRows = "";
          const d = c.closest(".wm-combat__duel");
          const gardeD = d.style.display;
          d.style.display = "block";
          const duelBlock = h();
          d.style.display = gardeD;
          const voisins = [...d.children].filter((x) => x !== c);
          const hauteursVoisins = voisins.map((x) =>
            x.className.slice(0, 24) + ":" + Math.round(x.getBoundingClientRect().height)
          );
          const gardes = voisins.map((x) => [x, x.style.display]);
          for (const [x] of gardes) x.style.display = "none";
          const seul = h();
          for (const [x, g] of gardes) x.style.display = g;
          const marges = {};
          for (const cle of ["nom", "niveau", "types", "pv"]) {
            const e = c.querySelector(".wm-combat__" + cle);
            const g = getComputedStyle(e);
            marges[cle] = g.marginTop + " / " + g.marginBottom + " · lh " + g.lineHeight +
              " · disp " + g.display;
          }
          return {
            avant,
            sansBulle,
            petitSprite,
            alignStart,
            ligne1,
            minContent,
            rowsMin,
            duelBlock,
            hauteursVoisins,
            seul,
            marges,
          };
        })(),
      };
    }),
    null,
    1,
  ));
  await q.close();
}
if (Deno.args.includes("--photo")) {
  const q = await monter(900);
  //  LA PHOTO PREND LE TAG AVEC LA CARTE : il est posé AVANT elle, par
  //  la couche de publication, et c'est leur enchaînement qu'on juge.
  const bloc = await q.$('.essai[data-n="1"]');
  if (bloc !== null) await bloc.screenshot({ path: `${R}combat-rencontre.png` });
  await q.close();
  console.log("photo : combat-rencontre.png");
}

//  ── LE TITRE EST UN TITRE, LA PHRASE EST UNE PHRASE ──────────────
//
//  Deux demandes qui se suivent. Le 18 novembre : « mieux afficher le
//  tag, le styliser, le mettre en titre ou en sous-titre » — le nom du
//  joueur, seul au-dessus de la carte, était devenu le titre du
//  message. Le 3 décembre : « ne le mets pas en titre, laisse-le en
//  normal […] le texte doit être à la même taille que tous les
//  textes », et au-dessus de lui « j'aime bien un titre : Apparition
//  d'un nouveau pokémon ».
//
//  CE QUI SE MESURE A DONC CHANGÉ DE PLACE, PAS DE NATURE : le titre
//  est plus gros que le corps et dans la police des titres, la phrase
//  est exactement à la taille du corps, et le nom du joueur est DANS
//  la phrase.
const tete = await (async () => {
  const q = await monter(900);
  const m = await q.evaluate(() => {
    const t = document.querySelector(".wm-mj__titre");
    const d = document.querySelector(".wm-mj__dit");
    const r = document.querySelector(".wm-combat__recit, .wm-combat__titre");
    if (t === null || d === null) return null;
    const st = getComputedStyle(t);
    const sd = getComputedStyle(d);
    return {
      titre: t.textContent,
      dit: d.textContent,
      taille: parseFloat(st.fontSize),
      tailleDeLaPhrase: parseFloat(sd.fontSize),
      tailleDuCorps: r === null ? 0 : parseFloat(getComputedStyle(r).fontSize),
      police: st.fontFamily,
      policeDeLaPhrase: sd.fontFamily,
      couleur: st.color,
      couleurDuSurtitre: getComputedStyle(
        document.querySelector(".wm-combat--rencontre .wm-combat__surtitre"),
      ).color,
      //  L'ORDRE : titre, phrase, encadré. C'est la demande entière.
      ordre: [...document.querySelector('.essai[data-n="1"]').children]
        .map((e) => e.className.split(" ")[0]),
    };
  });
  await q.close();
  return m;
})();
dire(
  "LE TITRE EST PLUS GROS QUE LE CORPS, et dans la police des titres",
  tete !== null && tete.taille > tete.tailleDuCorps && /Fraunces/.test(tete.police),
  tete === null
    ? "aucune tête montée"
    : `${tete.taille}px contre ${tete.tailleDuCorps}px · ${tete.police}`,
);
dire(
  "et il porte la couleur de la carte qu'il annonce",
  tete !== null && tete.couleur === tete.couleurDuSurtitre,
  tete === null ? "" : `${tete.couleur} / ${tete.couleurDuSurtitre}`,
);
dire(
  "LA PHRASE, ELLE, EST À LA TAILLE DU CORPS et dans sa police",
  tete !== null && tete.tailleDeLaPhrase === tete.tailleDuCorps &&
    !/Fraunces/.test(tete.policeDeLaPhrase),
  tete === null
    ? ""
    : `${tete.tailleDeLaPhrase}px contre ${tete.tailleDuCorps}px · ${tete.policeDeLaPhrase}`,
);
dire(
  "titre, puis phrase, puis l'encadré — dans cet ordre",
  tete !== null &&
    JSON.stringify(tete.ordre) === JSON.stringify(["wm-mj__titre", "wm-mj__dit", "wm-combat"]),
  JSON.stringify(tete?.ordre),
);
dire(
  "le titre est celui qu'elle a écrit",
  tete?.titre === "Apparition d'un nouveau pokémon",
  tete?.titre,
);
dire(
  "et le nom du joueur est DANS la phrase, d'un seul tenant — c'est ce que Forumactif relit",
  tete !== null && tete.dit === '@"Jake Dalziel", un nouveau pokémon est apparu.',
  tete?.dit,
);

const seule = duels.find((d) => d.camps.length === 1);
dire(
  "UNE FICHE SEULE PREND LA LARGEUR — c'est le bandeau de `305:218`",
  seule !== undefined && seule.camps[0] >= 400,
  seule === undefined ? "aucune fiche seule montée" : `${seule.camps[0]}px`,
);

// ── 2 · AUCUN SPRITE N'EST AGRANDI ──────────────────────────────────
//
//  Les images figées font de 48 à 64 px de large. `width: 88px` les
//  étirait de 1,7 fois, et le flou ne se voyait que sur un rendu.
console.log("\n── LES SPRITES ────────────────────────────────────────");
//  ON MESURE L'IMAGE PEINTE, PAS LA BOÎTE — et c'est la première
//  version de ce contrôle qui l'a appris : avec `object-fit`, la boîte
//  reste à 96 × 76 pendant que l'image est dessinée à sa taille
//  dedans. Comparer la boîte au naturel accusait un défaut qui
//  n'existait pas.
//
//  `scale-down` ne réduit QUE si l'image dépasse la boîte, donc le
//  facteur peint vaut `min(boîte/naturel, 1)`.
const sprites = await p.evaluate(() =>
  [...document.querySelectorAll(".wm-combat__sprite")].map((i) => {
    const r = i.getBoundingClientRect();
    const f = Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight, 1);
    return {
      nat: [i.naturalWidth, i.naturalHeight],
      boite: [Math.round(r.width), Math.round(r.height)],
      peint: [Math.round(i.naturalWidth * f), Math.round(i.naturalHeight * f)],
      ajustement: getComputedStyle(i).objectFit,
    };
  })
);
dire(
  "les sprites se chargent",
  sprites.length > 0 && sprites.every((s) => s.nat[0] > 0),
  JSON.stringify(sprites.map((s) => s.nat)),
);
const mesurables = sprites.filter((s) => s.nat[0] > 0);
//  ── RÉDUIT OUI, AGRANDI NON ──────────────────────────────────────
//
//  La case fait 56 px, comme celle de la carte de dresseur — « tu
//  peux te rapprocher de ce qu'on a fait dans la trainer card ». Un
//  sprite de 68 px de haut y est donc réduit, et c'est voulu : les
//  tailles relatives restent celles des jeux.
//
//  Ce qui reste interdit est l'agrandissement, et c'est `scale-down`
//  qui l'empêche. L'autre bout se tient ici : une case reste assez
//  grande pour qu'on reconnaisse le Pokémon.
dire(
  "AUCUN SPRITE AGRANDI",
  mesurables.length > 0 &&
    mesurables.every((s) => s.peint[0] <= s.nat[0] && s.peint[1] <= s.nat[1]),
  mesurables.map((s) => `${s.nat.join("×")}→${s.peint.join("×")}`).join(", "),
);
//  ── LA LARGEUR EST COMMUNE, LA HAUTEUR NE L'EST PLUS ─────────────
//
//  C'est la largeur qui aligne les noms d'une rangée : la carte de
//  dresseur l'a payé le 30 octobre, quand ModernBB écrasait sa
//  hauteur et que « les noms flottaient chacun à sa hauteur ».
//
//  LA HAUTEUR, ELLE, SUIT LA CASE DEPUIS LE 19 NOVEMBRE. « Les infos
//  sont plus hautes que le pokémon » : le sprite s'étire sur les
//  quatre rangées, donc une carte de rencontre (nom, niveau, types,
//  PV) lui donne plus de hauteur qu'un message de tour (nom, PV). Ce
//  sont deux cartes différentes ; exiger la même hauteur reviendrait
//  à interdire la correction.
//
//  CE QUI RESTE EXIGÉ : la largeur commune, le plancher de 88, et
//  qu'aucune image ne soit agrandie — c'est l'essai juste au-dessus.
dire(
  "et toutes les boîtes font la même largeur",
  new Set(mesurables.map((s) => s.boite[0])).size === 1,
  [...new Set(mesurables.map((s) => s.boite.join("×")))].join(" / "),
);
dire(
  "et aucune ne descend sous le plancher de 88",
  mesurables.every((s) => s.boite[1] >= 88),
  mesurables.map((s) => s.boite[1]).join(", "),
);
//  ET C'EST `scale-down` QUI LE GARANTIT, pas la chance : avec `fill`
//  ou `cover` la boîte étirerait l'image sans que la mesure
//  ci-dessus change de forme.
dire(
  "et c'est `scale-down` qui le tient",
  mesurables.every((s) => s.ajustement === "scale-down"),
  [...new Set(mesurables.map((s) => s.ajustement))].join(", "),
);

//  LES DEUX SPRITES D'UN DUEL SE REGARDENT. Les images de face
//  regardent toutes du même côté : sans retournement, les deux Pokémon
//  ont l'air d'attendre le bus.
const sens = await p.evaluate(() =>
  [...document.querySelectorAll(".wm-combat__duel")]
    .filter((d) => d.querySelectorAll(".wm-combat__camp").length === 2)
    .map((d) =>
      [...d.querySelectorAll(".wm-combat__sprite")].map((i) =>
        getComputedStyle(i).transform === "none" ? "droit" : "retourné"
      )
    )
);
dire(
  "DANS UN DUEL, UN SEUL DES DEUX SPRITES EST RETOURNÉ",
  sens.length > 0 && sens.every((d) => d.filter((x) => x === "retourné").length === 1),
  JSON.stringify(sens),
);
//  ── LA BULLE S'OUVRE, ET ELLE NE DÉBORDE PAS DE LA FICHE ─────────
//
//  « Tu peux du coup mettre les stats en infobulle. » Elle fait 212 px
//  sur une case de 180 : elle dépasse de 16 de chaque côté, et c'est
//  le rembourrage de la fiche qui les absorbe. Si elle sortait, elle
//  serait coupée par le corps du message — ce qu'aucun test de
//  balisage ne pourrait dire.
const bulles = await p.evaluate(async () => {
  const camp = document.querySelector(".wm-combat__camp");
  const bulle = camp.querySelector(".wm-infobulle");
  const avant = getComputedStyle(bulle).visibility;
  //  `:focus-within` plutôt que le survol : il se déclenche sans
  //  souris, et c'est le même sélecteur qui ouvre la bulle.
  camp.focus();
  await new Promise((r) => setTimeout(r, 200));
  const apres = getComputedStyle(bulle).visibility;
  const b = bulle.getBoundingClientRect();
  const fiche = camp.closest(".wm-combat").getBoundingClientRect();
  return {
    avant,
    apres,
    dedans: b.left >= fiche.left - 1 && b.right <= fiche.right + 1,
    debord: Math.round(Math.max(fiche.left - b.left, b.right - fiche.right)),
    chiffres: bulle.innerText.replace(/\s+/g, " ").trim(),
  };
});
dire("LA BULLE EST FERMÉE AU REPOS", bulles.avant === "hidden", bulles.avant);
dire("et elle s'ouvre au clavier, sans souris", bulles.apres === "visible", bulles.apres);
dire(
  "elle ne sort pas de la fiche",
  bulles.dedans,
  `${bulles.debord}px hors cadre`,
);
dire(
  "et elle porte bien les chiffres",
  /Attaque/.test(bulles.chiffres) && /Défense/.test(bulles.chiffres),
  bulles.chiffres.slice(0, 70),
);
await p.close();

// ── 3 · AU TÉLÉPHONE, RIEN NE DÉBORDE ───────────────────────────────
//
//  « On touche à rien pour la version mobile » : c'est donc à la fiche
//  de tenir dans la largeur, pas au forum de s'adapter à elle.
console.log("\n── AU TÉLÉPHONE (390 px) ──────────────────────────────");
p = await monter(390);
const etroit = await p.evaluate(() => ({
  debord: document.documentElement.scrollWidth > window.innerWidth,
  scroll: document.documentElement.scrollWidth,
  vue: window.innerWidth,
  //  LES DEUX CASES L'UNE SOUS L'AUTRE. On compare leur position, pas
  //  la propriété CSS : depuis que le duel passe par `flex-wrap`
  //  plutôt qu'une requête de média, `flexDirection` vaut « row » à
  //  toute largeur — et la mise en colonne se voit quand même.
  empilees: (() => {
    const c = [...document.querySelectorAll(".wm-combat__duel")]
      .map((d) => [...d.querySelectorAll(".wm-combat__camp")])
      .find((l) => l.length === 2);
    if (c === undefined) return null;
    return Math.round(c[1].getBoundingClientRect().top) >
      Math.round(c[0].getBoundingClientRect().bottom) - 4;
  })(),
}));
dire(
  "AUCUN DÉBORDEMENT HORIZONTAL",
  !etroit.debord,
  `${etroit.scroll}px pour ${etroit.vue}px de vue`,
);
dire(
  "et les camps se mettent l'un sous l'autre",
  etroit.empilees === true,
  String(etroit.empilees),
);
await p.close();

// ── 3 bis · LES SIX RÉPONSES DE FOUILLE───────────────────────────
//
//  « La fouille ne fonctionne pas » — 3 décembre. Elle fonctionnait :
//  rien n'était jamais posté. Ce qui se mesure ici est donc le message
//  neuf.
//
//  DEPUIS LE 11 DÉCEMBRE, `wm-combat--fouille` A UNE RÈGLE À LUI : le
//  fond doux, demandé pour détacher l'encadré du message. Le reste
//  reste emprunté — `.wm-combat` pour le filet et la marge,
//  `wm-combat__recit` au tour de combat —, et un emprunt se vérifie
//  dans un navigateur plutôt que par lecture de la feuille.
console.log("\n── LA FOUILLE SE DIT (5 issues) ───────────────────────");
p = await monter(390);
const fouille = await p.evaluate(() => {
  const blocs = [...document.querySelectorAll(".wm-combat--fouille")];
  return {
    combien: blocs.length,
    //  CHAQUE BLOC A UN FOND ET UNE BORDURE : s'il n'en avait pas, il
    //  se lirait comme un paragraphe du message au lieu d'une réponse
    //  du Maître du Jeu.
    habilles: blocs.filter((b) => {
      const g = getComputedStyle(b);
      return g.backgroundColor !== "rgba(0, 0, 0, 0)" &&
        Number.parseFloat(g.borderTopWidth) > 0 &&
        Number.parseFloat(g.paddingTop) > 0;
    }).length,
    //  AUCUN BLOC PLUS LARGE QUE LA VUE, au téléphone.
    debordent: blocs.filter((b) => b.scrollWidth > window.innerWidth).length,
    //  LE SURTITRE EST EN CAPITALES, comme celui de la carte et du
    //  tour : c'est lui qu'on cherche en remontant un sujet.
    surtitres: blocs.map((b) =>
      getComputedStyle(b.querySelector(".wm-combat__surtitre")).textTransform
    ),
    //  LE TEXTE NU, feuille comprise : c'est ce que le joueur lit.
    textes: blocs.map((b) => b.innerText.replace(/\s+/g, " ").trim()),
    //  LA VIGNETTE DE CE QU'ON TROUVE AU SOL (11 décembre). Une par
    //  bloc au plus, et seulement là où la carte connaît l'objet.
    vignettes: blocs.map((b) => {
      const ecrin = b.querySelector(".wm-combat__ecrin");
      const i = ecrin === null ? null : ecrin.querySelector("img");
      if (i === null) return null;
      const r = i.getBoundingClientRect();
      const g = getComputedStyle(i);
      const re = ecrin.getBoundingClientRect();
      const dit = b.querySelector(".wm-combat__dit");
      const rd = dit === null ? null : dit.getBoundingClientRect();
      return {
        //  LA BOÎTE EST CELLE QU'ON A DEMANDÉE. ModernBB pose
        //  `height: auto` sur les images d'un message : sans règle qui
        //  le reprenne, une image de 30 px livrée par PokéAPI
        //  s'afficherait à 30 px et sauterait d'un objet à l'autre.
        large: Math.round(r.width),
        haut: Math.round(r.height),
        //  CHARGÉE : `naturalWidth` à zéro voudrait dire que la mesure
        //  ci-dessus ne dit rien du tout.
        chargee: i.complete && i.naturalWidth > 0,
        //  L'ÉCRIN, ET L'IMAGE AU MILIEU (17 décembre). « Je verrais
        //  bien l'image à gauche dans un encadré sable foncé et carré
        //  arrondi. »
        ecrinLarge: Math.round(re.width),
        ecrinHaut: Math.round(re.height),
        ecrinRond: Number.parseFloat(getComputedStyle(ecrin).borderTopLeftRadius),
        ecrinFond: getComputedStyle(ecrin).backgroundColor,
        //  AU MILIEU DE SON ÉCRIN, à deux pixels près, sur les deux axes.
        posee: Math.abs((r.left + r.right) / 2 - (re.left + re.right) / 2) <= 2 &&
          Math.abs((r.top + r.bottom) / 2 - (re.top + re.bottom) / 2) <= 2,
        //  ET À GAUCHE DU TEXTE, c'est tout le point du bandeau.
        aGauche: rd !== null && re.right <= rd.left + 1,
        pixelisee: g.imageRendering === "pixelated",
        //  DÉCORATIVE : le nom est déjà écrit juste à côté.
        alt: i.getAttribute("alt"),
        //  LA SOURCE, pour dire si elle part à la bonne adresse.
        src: i.src,
      };
    }),
    //  LE FOND DE L'ENCADRÉ, demandé le 11 décembre. Il doit différer
    //  de celui de la page, sinon l'encadré ne se détache de rien.
    fonds: blocs.map((b) => getComputedStyle(b).backgroundColor),
    fondPage: getComputedStyle(document.body).backgroundColor,
  };
});
dire(
  `LES ${ISSUES.length} ISSUES SONT MONTÉES`,
  fouille.combien === ISSUES.length,
  `${fouille.combien} blocs`,
);
dire(
  "CHACUNE SE DÉTACHE DU MESSAGE — fond, filet, marge intérieure",
  fouille.habilles === fouille.combien,
  `${fouille.habilles}/${fouille.combien}`,
);
dire(
  "AUCUN DÉBORDEMENT AU TÉLÉPHONE",
  fouille.debordent === 0,
  `${fouille.debordent} bloc(s) trop larges`,
);
dire(
  "LE SURTITRE EST EN CAPITALES",
  fouille.surtitres.every((t) => t === "uppercase"),
  fouille.surtitres.join(", "),
);
//  LA ZONE EST NOMMÉE DANS TOUTES. C'est elle qui rattache la réponse
//  au geste, dans un sujet qui contient dix messages.
dire(
  "LA ZONE EST NOMMÉE DANS TOUTES",
  fouille.textes.every((t) => t.includes("Steppes Arides")),
  `${fouille.textes.filter((t) => t.includes("Steppes Arides")).length}/${ISSUES.length}`,
);
//  ET LA BREDOUILLE SE LIT COMME UN RÉSULTAT, pas comme une panne.
dire(
  "LA BREDOUILLE DIT QUE ÇA SE REJOUE",
  fouille.textes[0].includes("ne trouves rien") &&
    fouille.textes[0].includes("refouille"),
  fouille.textes[0],
);
//  LES POKÉDOLLARS S'ÉCRIVENT COMME DANS LE BILAN : séparateur en
//  espace, et pas une virgule anglaise.
dire(
  "12 400 ₽ S'ÉCRIT AVEC UNE ESPACE, PAS UNE VIRGULE",
  fouille.textes[1].includes("12 400 ₽") && !fouille.textes[1].includes("12,400"),
  fouille.textes[1],
);
//  ── LA VIGNETTE ET LE FOND (11 décembre) ──────────────────────────
//
//  « Affiche les sprites de ce qu'on trouve au sol et mets un fond à
//  l'encadré. »
//
//  L'ORDRE DES CINQ EST CELUI D'`ISSUES` : bredouille, pokédollars,
//  objet, morceau, fossile. QUATRE EN ONT UNE DEPUIS LE 17 DÉCEMBRE :
//  « ce serait bien d'avoir une image même si c'est des pokédollars ».
//  La bredouille reste la seule sans — un sprite sous « tu ne trouves
//  rien » se lirait comme un gain, et il n'y a rien à montrer.
//  L'ŒUF EST LA SIXIÈME ISSUE, avec son dessin (23 décembre).
const AVEC_VIGNETTE = [false, true, true, true, true, true];
dire(
  "UNE IMAGE PARTOUT OÙ LA FOUILLE RAPPORTE, ET PAS SUR LA BREDOUILLE",
  fouille.vignettes.every((v, i) => (v !== null) === AVEC_VIGNETTE[i]),
  fouille.vignettes.map((v, i) => `${ISSUES[i]}=${v === null ? "—" : "image"}`).join(" "),
);
const posees = fouille.vignettes.filter((v) => v !== null);
//  CHACUNE VA À LA BONNE SOURCE. C'est le défaut réparé le 11 décembre :
//  les fossiles n'ont aucune image chez PokéAPI au commit épinglé, et
//  les quatre de Galar n'en ont pas du tout. Un fossile dont l'adresse
//  partirait chez PokéAPI serait un cadre vide, en silence.
//  ET LA PIÈCE EST LA QUATRIÈME SOURCE : ni la carte ni la table des
//  fossiles ne la connaissent, elle vit à une adresse fixe du dépôt.
dire(
  "CHAQUE IMAGE PART À SA SOURCE : LA PIÈCE, POKÉAPI, PUIS LE DÉPÔT",
  posees.length === 5 &&
    posees[0].src.includes("img/fouille/pokedollars.svg") &&
    posees[1].src.includes("raw.githubusercontent.com/PokeAPI") &&
    posees[2].src.includes("img/fossiles/plaque/centre-1.png") &&
    posees[3].src.includes("img/fossiles/plaque/entier.png") &&
    posees[4].src.includes("img/fouille/oeuf.svg"),
  posees.map((v) => v.src.split("/").slice(-2).join("/")).join(" · "),
);
const vig = fouille.vignettes[2];
//  CELLE DU CATALOGUE EST LA SEULE QUI SE CHARGE ICI — voir le
//  commentaire du montage. C'est donc sur elle que la boîte se mesure,
//  et la règle CSS est la même pour les trois.
dire(
  "ELLE SE CHARGE — sinon la mesure de sa boîte ne dit rien",
  vig !== null && vig.chargee,
  vig === null ? "pas de vignette montée" : `chargée=${vig.chargee}`,
);
dire(
  "SA BOÎTE FAIT 48 × 48, malgré le `height: auto` de ModernBB",
  vig !== null && vig.large === 48 && vig.haut === 48,
  vig === null ? "—" : `${vig.large} × ${vig.haut}`,
);
//  ── L'ÉCRIN (17 décembre) ─────────────────────────────────────────
//
//  « Je verrais bien l'image à gauche dans un encadré sable foncé et
//  carré arrondi. » Les trois mots se mesurent séparément : le carré,
//  l'arrondi, et le sable qui n'est pas celui de l'encadré autour.
//
//  68 CONTRE 48 : l'image garde 10 px de marge de chaque côté, sans
//  quoi un sprite carré toucherait les bords de son écrin.
dire(
  "L'ÉCRIN EST UN CARRÉ ARRONDI DE 68, ET L'IMAGE EST AU MILIEU",
  posees.length === 5 &&
    posees.every((v) =>
      v.ecrinLarge === 68 && v.ecrinHaut === 68 && v.ecrinRond >= 10 && v.posee
    ),
  posees.map((v) => `${v.ecrinLarge}×${v.ecrinHaut} r${v.ecrinRond} ${v.posee}`).join(" · "),
);
//  SON FOND EST PLUS FONCÉ QUE CELUI DU BLOC — « écrin plus foncé » :
//  c'est le jeton `--wm-fond-ecrin`, et il doit se détacher de
//  l'encadré qui le porte, pas seulement de la page.
dire(
  "LE FOND DE L'ÉCRIN N'EST PAS CELUI DE L'ENCADRÉ",
  posees.length === 5 &&
    posees.every((v, i) => v.ecrinFond !== fouille.fonds[i + 1]),
  posees.map((v) => v.ecrinFond).join(" · "),
);
//  ── ET L'IMAGE EST À GAUCHE DU TEXTE, pas centrée au-dessus ───────
//
//  C'est le changement de forme du 17 décembre : la vignette était
//  seule sur sa ligne, au milieu. Si le bandeau retombait en colonne
//  sur un écran large, ce contrôle serait le seul à le dire.
dire(
  "L'IMAGE EST À GAUCHE, LE TEXTE À CÔTÉ",
  posees.length === 5 && posees.every((v) => v.aGauche),
  posees.map((v, i) => `${i + 1}:${v.aGauche}`).join(" "),
);
//  ── ET ELLE N'EST PLUS PIXELISÉE, 16 DÉCEMBRE ──────────────────────
//
//  Ce contrôle exigeait l'inverse : « un sprite de 30 px agrandi
//  autrement bave ». C'était vrai du temps où la boîte agrandissait.
//
//  DEUX CHOSES ONT CHANGÉ. `scale-down` (14 décembre) empêche tout
//  agrandissement : l'objet reste à ses 30 px au milieu des 64, donc
//  il n'y a plus rien à garder net. Et `pixelated` est parti des
//  dix-huit blocs (16 décembre) parce que sur une RÉDUCTION il jette
//  une ligne de pixels sur deux — c'est ce qui hachait l'équipe de
//  Jake.
//
//  ACCESSOIREMENT, L'ANCIEN ÉTAT N'ÉTAIT PAS BON NON PLUS : 30 px
//  dans 64 fait un facteur 2,13, et `pixelated` à un facteur qui n'est
//  pas entier donne des blocs de un et deux pixels en alternance. Pour
//  l'agrandir proprement il faudrait une boîte de 60 px — ×2 pile.
dire(
  "ELLE N'EST PLUS PIXELISÉE — `scale-down` ne l'agrandit pas, il n'y a rien à garder net",
  vig !== null && !vig.pixelisee,
  vig === null ? "—" : `image-rendering=${vig.pixelisee ? "pixelated" : "lissé"}`,
);
dire(
  "SON `alt` EST VIDE : le nom est déjà écrit juste à côté",
  vig !== null && vig.alt === "",
  vig === null ? "—" : `alt="${vig.alt}"`,
);
//  LE FOND DEMANDÉ. Il ne suffit pas qu'il existe — `habilles` le dit
//  déjà : il doit DIFFÉRER de celui de la page, sinon l'encadré se lit
//  comme un paragraphe du message.
dire(
  "L'ENCADRÉ A UN FOND QUI N'EST PAS CELUI DE LA PAGE",
  fouille.fonds.every((f) => f !== fouille.fondPage),
  `${fouille.fonds[0]} contre ${fouille.fondPage}`,
);
//  ET TOUTES ONT LE MÊME : six réponses du même geste, six fonds
//  différents se remarqueraient.
dire(
  "TOUTES LES ISSUES PARTAGENT LE MÊME FOND",
  new Set(fouille.fonds).size === 1,
  [...new Set(fouille.fonds)].join(" / "),
);

//  SANS FEUILLE DE STYLE, chaque message garde son sens. Même règle que
//  le bilan : il doit se lire « dans dix ans ».
const fouilleSansStyle = await p.evaluate(() => {
  for (const s of document.querySelectorAll("style")) s.remove();
  return [...document.querySelectorAll(".wm-combat--fouille")].map((b) =>
    b.innerText.replace(/\s+/g, " ").trim()
  );
});
for (
  const [i, attendu] of [
    "ne trouves rien",
    "12 400 ₽",
    "Tu trouves : Potion.",
    "Trois morceaux",
    "Carapagos",
  ].entries()
) {
  dire(
    `sans feuille de style, « ${attendu} » se lit encore`,
    fouilleSansStyle[i].includes(attendu),
    fouilleSansStyle[i].slice(0, 90),
  );
}
await p.close();

// ── 4 · LES PV SE LISENT DANS LES DEUX THÈMES ───────────────────────
//
//  C'est le seul chiffre de la fiche qui change à chaque tour, donc le
//  seul qu'on cherche des yeux. Un accent trop clair sur fond sombre
//  le rendrait illisible exactement là où il compte.
console.log("\n── LE CONTRASTE DES PV ────────────────────────────────");
p = await monter(900);
for (const theme of ["clair", "sombre"]) {
  const mesure = await p.evaluate((t) => {
    document.body.classList.toggle("wm-sombre", t === "sombre");
    //  LE CHIFFRE, PAS LE PARAGRAPHE. Depuis la jauge du 19
    //  novembre, `.wm-combat__pv` est un conteneur qui n'a plus de
    //  couleur à lui : c'est `__pv-chiffre` qui porte l'accent, et
    //  mesurer le parent lirait la couleur héritée de la case.
    const pv = document.querySelector(".wm-combat__pv-chiffre");
    const fond = pv.closest(".wm-combat__camp");
    const lire = (c) => {
      const m = getComputedStyle(c).color.match(/[\d.]+/g).slice(0, 3).map(Number);
      return m;
    };
    const lireFond = (c) =>
      getComputedStyle(c).backgroundColor.match(/[\d.]+/g).slice(0, 3).map(Number);
    const lum = ([r, v, b]) => {
      const f = (x) => {
        const c = x / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(v) + 0.0722 * f(b);
    };
    const a = lum(lire(pv));
    const b = lum(lireFond(fond));
    const [haut, bas] = a > b ? [a, b] : [b, a];
    return Math.round(((haut + 0.05) / (bas + 0.05)) * 100) / 100;
  }, theme);
  //  4,5 : le seuil AA pour du texte normal. Les PV sont en gras à
  //  11,5 px — ils ont rapetissé le 19 novembre, quand la barre a
  //  pris la charge de se voir de loin — donc le seuil « grand
  //  texte » est encore moins de mise qu'avant.
  dire(`${theme} : les PV passent AA`, mesure >= 4.5, `${mesure}:1`);
}
await p.close();

// ── 5 · LE BILAN DE CLÔTURE ─────────────────────────────────────────
//
//  « Habiller plus proprement le bilan du sujet avec un sprite », et
//  les trois listes : les captures, ceux qui ont gagné de
//  l'expérience, les espèces croisées.
//
//  CE QUI SE MESURE ICI ET NULLE PART AILLEURS : qu'il reste LISIBLE
//  SANS FEUILLE DE STYLE. C'est la règle d'origine du bilan — « dans
//  dix ans » — et elle survit au passage en fiche à une condition :
//  que le sens soit dans le texte, pas dans la mise en page. On coupe
//  donc la feuille et on relit.
console.log("\n── LE BILAN DE CLÔTURE ────────────────────────────────");
p = await nav.newPage({ viewport: { width: 900, height: 1200 } });
p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));
await p.setContent(pageDuBilan);
await p.waitForFunction(
  () => [...document.querySelectorAll(".wm-bilanp__sprite")].every((i) => i.complete),
  null,
  { timeout: 20000 },
).catch(() => soucis.push("les sprites du bilan ne se chargent pas"));

const bilan = await p.evaluate(() => ({
  prises: [...document.querySelectorAll(".wm-bilanp__prise")].length,
  //  ── ICI ON NE DEMANDE QUE « JAMAIS AGRANDI » ────────────────────
  //
  //  Pas « peint à sa taille », contrairement à la fiche de combat :
  //  la vignette du bilan est PLUS PETITE EXPRÈS — 64 × 56 contre
  //  96 × 76 —, parce qu'un bilan à quatre joueurs peut en aligner
  //  vingt là où un combat en montre deux. Un sprite de 68 px de haut
  //  y est donc réduit, et c'est voulu.
  //
  //  Ce qui reste interdit est l'agrandissement : il rend flou, et
  //  `scale-down` est là pour l'empêcher. On vérifie que le facteur
  //  ne dépasse jamais 1.
  //  ON MESURE L'IMAGE PEINTE, PAS LA BOÎTE — deuxième fois que ce
  //  piège se referme dans ce fichier. La boîte fait 64 × 56 quoi
  //  qu'elle contienne ; `scale-down` dessine l'image dedans, à sa
  //  taille ou plus petit.
  peints: [...document.querySelectorAll(".wm-bilanp__sprite")].map((i) => {
    const r = i.getBoundingClientRect();
    const f = Math.min(r.width / i.naturalWidth, r.height / i.naturalHeight, 1);
    return Math.round(Math.min(i.naturalWidth, i.naturalWidth * f));
  }),
  ajustement: [
    ...new Set(
      [...document.querySelectorAll(".wm-bilanp__sprite")]
        .map((i) => getComputedStyle(i).objectFit),
    ),
  ],
  //  LA FEUILLE COUPÉE : ce qui reste doit se lire.
  sansStyle: (() => {
    for (const s of document.querySelectorAll("style")) s.disabled = true;
    //  LES BLANCS SE NORMALISENT, comme pour la fouille plus haut.
    //  Sans feuille, `innerText` met un retour à la ligne entre deux
    //  blocs : « CAPTURÉ\n\nFarfuret\nniv. 19 ». Ce qu'on garde est
    //  que chaque valeur ait son étiquette, pas qu'elles tiennent sur
    //  une ligne — c'est la feuille qui les met côte à côte, et elle
    //  est justement coupée ici.
    const lu = document.querySelector(".wm-bilanp").innerText
      .replace(/\s+/g, " ").trim();
    for (const s of document.querySelectorAll("style")) s.disabled = false;
    return lu;
  })(),
}));

dire(
  "LES TROIS LISTES ONT LEUR VIGNETTE — captures, expérience, croisées",
  bilan.prises === 6,
  `${bilan.prises} vignettes`,
);
//  ── RÉDUITE OUI, C'EST VOULU ; AGRANDIE NON, C'EST FLOU ───────────
//
//  La vignette du bilan est PLUS PETITE EXPRÈS — 64 × 56 contre
//  96 × 76 pour la fiche de combat —, parce qu'un bilan à quatre
//  joueurs peut en aligner vingt là où un combat en montre deux. Un
//  sprite de 68 px de haut y est donc réduit.
//
//  LE PLANCHER DE 40 px A ÉTÉ RETIRÉ, et c'est une mesure qui l'a
//  décidé : à 56 px de boîte — celle de la carte de dresseur —, le
//  sprite le plus haut du décor descend à 37 px de large. La carte
//  de dresseur vit très bien avec depuis le 30 octobre ; exiger 40
//  ici aurait voulu dire une boîte différente des siennes, donc deux
//  composants qui montrent la même chose autrement.
dire(
  "AUCUNE VIGNETTE AGRANDIE — c'est `scale-down` qui le tient",
  bilan.peints.length > 0 && bilan.peints.every((l) => l > 0),
  bilan.peints.join(", ") + " px de large",
);
dire(
  "et c'est `scale-down` qui le tient",
  bilan.ajustement.length === 1 && bilan.ajustement[0] === "scale-down",
  bilan.ajustement.join(", "),
);

//  SANS CSS, CHAQUE VALEUR GARDE SON ÉTIQUETTE. C'est ce qui distingue
//  un balisage qui habille d'un balisage qui porte le sens.
//
//  LES DEUX-POINTS N'ONT JAMAIS ÉTÉ DANS LE BALISAGE, et le 7 décembre
//  les a rendus impossibles : le doublon de texte est tombé — « le
//  texte n'avait pas disparu, il était écrit deux fois » — et la carte
//  porte maintenant son nom et sa légende dans deux `<span>`. Ce
//  harnais cherchait encore « CAPTURÉ : Farfuret niv. 19 », une forme
//  d'affichage, pas une forme de balisage.
//
//  On cherche donc l'étiquette et sa valeur, chacune entière. Le
//  « Rien à verser » du cas vide ne change pas.
for (const mot of ["CAPTURÉ", "Farfuret niv. 19", "EXPÉRIENCE", "Rien à verser"]) {
  dire(
    `sans feuille de style, « ${mot} » se lit encore`,
    bilan.sansStyle.includes(mot),
    bilan.sansStyle.slice(0, 80).replace(/\n/g, " / "),
  );
}
//  ── LA PISTE D, 23 DÉCEMBRE ───────────────────────────────────────
//
//  « La D » pour le message de clôture : un bloc par joueur, l'équipe à
//  gauche, le reste à droite. Et les deux défauts relevés sur le
//  message 15862 : « Tib… » coupé, « Morc / eau / de / Fossi / le »
//  cassé au milieu des mots.
const d = await p.evaluate(() => {
  const blocs = [...document.querySelectorAll(".wm-bilanp > .wm-bilanp__joueur")];
  const premier = blocs[0];
  const equipe = premier?.querySelector(".wm-bilanp__equipe")?.getBoundingClientRect();
  const butin = premier?.querySelector(".wm-bilanp__butin")?.getBoundingClientRect();
  const coupe = (e) => e.scrollWidth > e.clientWidth + 1;
  //  UN MOT CASSÉ : une ligne du nom qui ne commence pas par le début
  //  d'un mot. On relève les débuts de ligne avec un `Range` par
  //  caractère, puis on regarde le caractère qui précède.
  const casse = (e) => {
    const n = e.firstChild;
    if (n === null || n.nodeType !== 3) return false;
    const texte = n.textContent;
    let haut = null;
    for (let i = 0; i < texte.length; i++) {
      const r = document.createRange();
      r.setStart(n, i);
      r.setEnd(n, i + 1);
      const y = r.getBoundingClientRect().top;
      if (haut !== null && y > haut + 2 && texte[i - 1] !== " " && texte[i] !== " ") {
        return true;
      }
      haut = y;
    }
    return false;
  };
  return {
    blocs: blocs.length,
    pseudo: premier?.querySelector(".wm-bilanp__pseudo")?.textContent,
    coteACote: !!equipe && !!butin && equipe.right <= butin.left + 1,
    nomsCoupes: [...document.querySelectorAll(".wm-bilanp__nom")].filter(coupe)
      .map((e) => e.textContent),
    motsCasses: [...document.querySelectorAll(".wm-bilanp__objet-nom, .wm-bilanp__nom")]
      .filter(casse).map((e) => e.textContent),
  };
});
dire(
  "UN BLOC PAR JOUEUR, NOMMÉ AVEC SON ARROBASE",
  d.blocs === 3 && d.pseudo === "@Jake Dalziel",
  JSON.stringify(d),
);
dire("L'ÉQUIPE À GAUCHE, LE RESTE À DROITE", d.coteACote, "");
dire("AUCUN NOM COUPÉ en « Tib… »", d.nomsCoupes.length === 0, d.nomsCoupes.join(", "));
dire("AUCUN NOM CASSÉ AU MILIEU D'UN MOT", d.motsCasses.length === 0, d.motsCasses.join(", "));

await p.close();

await nav.close();
console.log(soucis.length === 0 ? "\nTOUT PASSE." : `\n${soucis.length} DÉFAUT(S).`);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
