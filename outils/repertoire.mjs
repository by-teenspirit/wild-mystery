// ════════════════════════════════════════════════════════════════════
//  outils/repertoire.mjs — le répertoire des personnages, dans un vrai
//  navigateur.
//
//  COUVRE : src/adaptateurs/navigateur/module-repertoire.ts
//           outils/repertoire.py
//           css/27-repertoire.css
//
//      deno run -A outils/repertoire.mjs
//      deno run -A outils/repertoire.mjs --photo   rend repertoire-<thème>.png
//
//  ── CE QU'IL REGARDE, ET QU'AUCUN TEST SANS NAVIGATEUR NE VERRAIT ──
//
//    · SANS LE SCRIPT, tous les personnages sont là et visibles. C'est
//      la règle du projet et elle compte double ici : le contenu de la
//      page EST la liste. Une page qui dessinerait ses cartes en
//      script serait blanche ;
//    · avec le script, la barre se pose, et SES MENUS SONT CEUX DES
//      CARTES — relus dans la page, pas recopiés. Un menu qui propose
//      une valeur qu'aucune carte ne porte ne retient personne, et ça
//      ne se voit qu'au clic ;
//    · un filtre ne cache QUE ce qu'il doit, et ce qui est mesuré est
//      ce qui est VISIBLE À L'ÉCRAN, pas un attribut : `hidden` ne
//      cache pas un élément en `display: flex`, et c'est la faute
//      classique ;
//    · « Tout afficher » rend la page entière, champ compris ;
//    · LES CARTES D'UNE RANGÉE FONT LA MÊME LARGEUR ET LA MÊME
//      HAUTEUR, et les trois faits tombent à la même ligne quelle que
//      soit la longueur du caractère au-dessus. C'est la demande du
//      10 novembre sur les cases de pokémon, et elle vaut ici ;
//    · LA PASTILLE DE GROUPE EST DANS L'IMAGE. Posée en `absolute`,
//      une pastille sœur du cadre s'accrocherait au premier parent
//      positionné et partirait en haut de la page ;
//    · trois ou quatre cartes par rangée selon la largeur, et rien ne
//      déborde à 390 ;
//    · LE TEXTE CHERCHABLE ÉCRIT PAR PYTHON TROUVE CE QUE LE MODULE
//      CHERCHE. `sans_accent()` en Python et `sansAccent()` en
//      TypeScript sont deux fonctions ; cette mesure est la seule qui
//      les tienne d'accord.
//
//  LE DÉCOR SERT LA VRAIE PAGE : celle qu'écrit `outils/repertoire.py`
//  et `js/annexes.js` tel qu'il sera servi. Le fichier livré est VIDE
//  tant que les personnages ne sont pas écrits, donc la page d'essai
//  est générée par le MÊME outil sur des données d'essai — pas
//  réécrite ici, ce qui reviendrait à mesurer autre chose que ce qu'on
//  colle.
// ════════════════════════════════════════════════════════════════════

import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { chromium } from "npm:playwright@1.56.0";
//  LA LISTE DE CHEMINS QUI ÉTAIT ÉCRITE ICI EST PARTIE DANS
//  `chromium.mjs`. C'est la trente-et-unième copie de la même liste,
//  et elle a fait exactement ce que ce fichier-là annonçait le 23
//  novembre : figée sur une version de Playwright, elle n'a pas
//  trouvé le navigateur de la machine, et le harnais du répertoire ne
//  démarrait plus du tout.
import { ouvrirChromium } from "./chromium.mjs";

const R = new URL("..", import.meta.url).pathname;
const lire = (c) => readFileSync(R + c, "utf8");

//  ── DEUX VRAIES PROPORTIONS ─────────────────────────────────────
//
//  Un pixel carré ne prouve rien sur « l'avatar n'est ni coupé ni
//  déformé » : tout ratio vaut 1. Il faut une image haute et une image
//  large, et vérifier que le rapport affiché est celui du fichier.
//  Deux PNG unis, écrits ici plutôt que posés dans le dépôt : ils ne
//  servent qu'à cette mesure.
/** Un PNG uni de `l` × `h`, en mémoire.
 *  @returns {Buffer} */
function png(l, h) {
  const crc = (b) => {
    let c = ~0;
    for (const o of b) {
      c ^= o;
      for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  const bloc = (t, d) => {
    const e = new TextEncoder().encode(t);
    const corps = new Uint8Array([...e, ...d]);
    const taille = new Uint8Array(4);
    new DataView(taille.buffer).setUint32(0, d.length);
    const somme = new Uint8Array(4);
    new DataView(somme.buffer).setUint32(0, crc(corps));
    return [...taille, ...corps, ...somme];
  };
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, l);
  v.setUint32(4, h);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const lignes = [];
  for (let y = 0; y < h; y++) lignes.push(0, ...new Array(l * 3).fill(140));
  return Buffer.from([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...bloc("IHDR", ihdr),
    ...bloc("IDAT", new Uint8Array(deflateSync(Buffer.from(lignes)))),
    ...bloc("IEND", new Uint8Array()),
  ]);
}
const HAUTE = png(60, 100);
const LARGE = png(140, 50);

// ── les données d'essai ─────────────────────────────────────────────
//
//  HUIT PERSONNAGES, choisis pour les écarts : deux clans partagés,
//  deux lieux partagés, une origine unique (Unys) qui doit quand même
//  figurer au menu, un caractère long et un court pour éprouver
//  l'alignement des faits, un portrait MORT, une carte sans fiche de
//  liens, une sans présentation, et un clan inconnu que le générateur
//  doit signaler sans poser de pastille.
const MORTE = "https://exemple.test/morte.png";
//  Le statut marital est en dernier, ajouté le 12 novembre : trois
//  valeurs pour que le menu existe, et il ne faut pas qu'elles soient
//  réparties comme les clans, sinon deux filtres cumulés ne prouvent
//  rien — on ne saurait pas lequel a retenu.
const GENS = [
  [
    "Ana Vasquez",
    "hardi",
    "Fleuriste",
    "Franche, têtue, incapable de laisser passer une injustice même quand elle n'est pas la sienne.",
    "Lumirandé",
    "24 ans",
    "Rhode",
    "Jessica Henwick",
    "/t1-a",
    "/t2-a",
    "https://exemple.test/0.png",
    "Célibataire",
    "/u10",
  ],
  [
    "Bo Ferrand",
    "serieux",
    "Pêcheur",
    "Bourru.",
    "Port-Varène",
    "41 ans",
    "Kanto",
    "Pedro Pascal",
    "",
    "/t3-b",
    "https://exemple.test/1.png",
    "Marié",
    "/u11",
  ],
  [
    "Cy Nakamura",
    "doux",
    "Infirmier",
    "Patient jusqu'à l'épuisement. Dort peu, écoute beaucoup.",
    "Lumirandé",
    "29 ans",
    "Johto",
    "Steven Yeun",
    "/t4-c",
    "",
    "https://exemple.test/2.png",
    "En couple",
    "/u12",
  ],
  [
    "Dalia Okonkwo",
    "brave",
    "Rangère",
    "Ne recule pas. Pose les questions après.",
    "Steppes arides",
    "33 ans",
    "Unys",
    "Lupita Nyong'o",
    "/t5-d",
    "/t6-d",
    MORTE,
    "Célibataire",
    "/u13",
  ],
  [
    "Elio Marchetti",
    "jovial",
    "Géologue",
    "Curieux comme un enfant, ouvre tout ce qui est fermé.",
    "Samaragd",
    "26 ans",
    "Rhode",
    "Timothée Chalamet",
    "/t7-e",
    "/t8-e",
    "https://exemple.test/4.png",
    "En couple",
    "/u14",
  ],
  [
    "Faye Lindqvist",
    "malin",
    "Marchande",
    "Sait ce que vaut chaque chose, et ce que vaut chaque personne.",
    "Port-Varène",
    "37 ans",
    "Sinnoh",
    "Alicia Vikander",
    "/t9-f",
    "/t10-f",
    "https://exemple.test/5.png",
    "Marié",
    "/u15",
  ],
  [
    "Gil Abadie",
    "hardi",
    "Mineur",
    "Monte d'abord, réfléchit plus haut.",
    "Monts Enneigés",
    "31 ans",
    "Rhode",
    "",
    "",
    "/t11-g",
    "https://exemple.test/6.png",
    "Célibataire",
    "/u16",
  ],
  [
    "Hana Toriyama",
    "fantaisiste",
    "Étudiante",
    "Timide à l'oral, redoutable par écrit.",
    "Samaragd",
    "19 ans",
    "Johto",
    "Sakura Ando",
    "/t12-h",
    "/t13-h",
    "",
    "Célibataire",
    "",
  ],
];

//  ── ET TRENTE-DEUX DE PLUS, POUR TENIR L'ÉCHELLE ──────────────────
//
//  « Faut que tu réfléchisses comme si les bottins allaient contenir
//  peut-être 30 à 50 noms. » Avec huit, trois contrôles restaient verts
//  alors qu'on avait cassé la règle qu'ils surveillaient : le plafond
//  de hauteur de la colonne ne servait pas (huit lignes tiennent dans
//  n'importe quelle fenêtre), le tri sans accent n'avait aucun accent à
//  trier, et les noms de famille n'avaient aucun mononyme à écarter.
//
//  Les trois cas qui manquaient sont donc posés exprès : Élise, dont
//  le prénom accentué doit se ranger à sa place alphabétique et pas
//  après Zéphyr ; Zéphyr justement, qui n'a qu'un nom et ne doit pas
//  apparaître au bottin des noms de famille ; et assez de monde pour
//  que la colonne dépasse la fenêtre si on retire son plafond.
const PRENOMS = [
  "Élise",
  "Zéphyr",
  "Noor",
  "Ivar",
  "Soline",
  "Kemal",
  "Ada",
  "Björn",
  "Chiara",
  "Dmitri",
  "Esme",
  "Félix",
  "Gaia",
  "Hugo",
  "Ines",
  "Jonas",
  "Keiko",
  "Luc",
  "Maya",
  "Nils",
  "Oona",
  "Piotr",
  "Quentin",
  "Rina",
  "Sacha",
  "Tomas",
  "Ulla",
  "Viggo",
  "Wanda",
  "Yara",
  "Zoltan",
  "Amara",
];
const NOMSDEFAMILLE = [
  "",
  "",
  "Haddad",
  "Lindgren",
  "Berger",
  "Demir",
  "Okafor",
  "Eriksen",
  "Russo",
  "Volkov",
  "Clarke",
  "Moreau",
  "Panagos",
  "Weber",
  "Costa",
  "Dahl",
  "Watanabe",
  "Fabre",
  "Singh",
  "Holm",
  "Kelly",
  "Nowak",
  "Girard",
  "Sato",
  "Petrov",
  "Alves",
  "Virtanen",
  "Ekman",
  "Nowicka",
  "Khoury",
  "Nagy",
  "Diallo",
];
const LIEUX = ["Lumirandé", "Port-Varène", "Samaragd", "Canyon Lekro", "Oasis Perdue"];
const CLANS = ["hardi", "serieux", "malin", "doux", "brave", "jovial"];
const STATUTS = ["Célibataire", "En couple", "Marié"];
const FOULE = PRENOMS.map((prenom, i) => {
  const nom = `${prenom}${NOMSDEFAMILLE[i] === "" ? "" : " " + NOMSDEFAMILLE[i]}`;
  return [
    nom,
    CLANS[i % CLANS.length],
    `Métier ${i + 1}`,
    "Une phrase de caractère, assez courte pour tenir sur deux lignes.",
    LIEUX[i % LIEUX.length],
    `${20 + (i % 25)} ans`,
    ["Rhode", "Kanto", "Johto", "Sinnoh", "Unys"][i % 5],
    //  Un sur quatre n'a pas de faceclaim : le bottin des avatars ne
    //  doit pas inventer de ligne vide pour eux.
    i % 4 === 0 ? "" : `Modèle ${i + 1}`,
    "/t900-x",
    "/t901-x",
    `https://exemple.test/f${i}.png`,
    STATUTS[i % STATUTS.length],
    `/u${100 + i}`,
  ];
});
const TOUS = [...GENS, ...FOULE];

/*  ── LES LIEUX DE MÉTIER ET LES JOUEUSES, DÉRIVÉS DU VRAI FICHIER ──
 *
 *  `data/lieux.json` porte les quarante-huit lieux des six sujets du
 *  forum. Le harnais y PUISE au lieu d'inventer des noms : un lieu
 *  d'essai qui n'existe pas tomberait dans « Hors des sujets de
 *  ville » et le contrôle passerait au vert en mesurant le mauvais
 *  bloc.
 *
 *  UN SUR TROIS N'EN A PAS, exprès : les places libres sont la moitié
 *  de ce que ce bottin doit montrer.
 *
 *  ET LES JOUEUSES VONT PAR PAIRES, un personnage sur cinq restant
 *  sans pseudo déclaré — « on n'est nulle part, et c'est le silence
 *  qu'on a demandé ». */
const TOUS_LES_LIEUX = JSON.parse(readFileSync(`${R}data/lieux.json`, "utf8"))
  .villes.flatMap((v) => v.lieux.map((l) => [v.nom, l.nom]));

const ESSAI = {
  titre: "Répertoire des personnages",
  surtitre: "Les habitants de Rhode",
  intro: "Tous les personnages validés du forum.",
  personnages: TOUS.map(
    (
      [
        nom,
        groupe,
        metier,
        caractere,
        lieu,
        age,
        origine,
        faceclaim,
        liens,
        presentation,
        avatar,
        statut,
        profil,
      ],
    ) => ({
      nom,
      groupe,
      metier,
      caractere,
      lieu,
      age,
      origine,
      faceclaim,
      liens,
      presentation,
      avatar,
      statut,
      profil,
    }),
  ).map((p, i) => ({
    ...p,
    lieuDuMetier: i % 3 === 0 ? "" : TOUS_LES_LIEUX[i % TOUS_LES_LIEUX.length][1],
    villeDuMetier: i % 3 === 0 ? "" : TOUS_LES_LIEUX[i % TOUS_LES_LIEUX.length][0],
    pseudoDeLaJoueuse: i % 5 === 4 ? "" : `Joueuse ${Math.floor(i / 2) + 1}`,
  })),
};

//  LA PAGE EST ÉCRITE PAR L'OUTIL, pas par ce fichier.
const DOSSIER = `${R}.essai-repertoire`;
await Deno.mkdir(DOSSIER, { recursive: true });
writeFileSync(`${DOSSIER}/donnees.json`, JSON.stringify(ESSAI), "utf8");
const gen = new Deno.Command("python3", {
  args: [
    `${R}outils/repertoire.py`,
    "--donnees",
    `${DOSSIER}/donnees.json`,
    "--sortie",
    `${DOSSIER}/page.html`,
  ],
  stdout: "piped",
  stderr: "piped",
});
const sortieGen = await gen.output();
const DIT = new TextDecoder().decode(sortieGen.stdout);
if (!sortieGen.success) {
  console.error(new TextDecoder().decode(sortieGen.stderr));
  Deno.exit(1);
}
const PAGE = readFileSync(`${DOSSIER}/page.html`, "utf8");
//  CE QUI EST COLLÉ N'EST PLUS GARDÉ ICI. On en avait besoin pour
//  comparer les bottins d'aujourd'hui à ceux du lendemain ; depuis le
//  3 décembre la coquille servie ne contient aucun nom, donc il n'y a
//  plus deux versions à distinguer — le même fichier, relu plus bas,
//  dit la même chose.

/*  ── CE QUE `repertoire()` REND, DEPUIS LES MÊMES DONNÉES ──────────

    Les cartes ne sont plus dans la page collée : depuis la 0083 elles
    viennent de la base, et `module-repertoire` les construit.

    LA RÉPONSE EST DÉRIVÉE DE `ESSAI`, et c'est tout l'intérêt : les
    contrôles qui suivent mesuraient les cartes du GÉNÉRATEUR, ils
    mesurent maintenant celles du MODULE — sur les mêmes quarante
    personnages. Si les deux cartes divergent, ce fichier le dit.

    `age` DEVIENT `naissance` et `lieu` devient `lieuDeVie` : ce sont
    les noms des colonnes de `joueur`, pas ceux de l'ancien fichier. */
const REPONSE_REPERTOIRE = ESSAI.personnages.map((p) => ({
  forumUserId: Number(/^\/u(\d+)/.exec(p.profil ?? "")?.[1] ?? 0),
  nom: p.nom,
  groupe: p.groupe ?? "",
  avatar: p.avatar ?? "",
  faceclaim: p.faceclaim ?? "",
  metier: p.metier ?? "",
  statut: p.statut ?? "",
  lieuDeVie: p.lieu ?? "",
  origine: p.origine ?? "",
  naissance: p.age ?? "",
  //  ── LES DEUX COLONNES DE LA 0101 ────────────────────────────────
  //
  //  `lieuDuMetier` N'EST PAS `lieuDeVie` : on les distingue ici
  //  exprès, sinon le bottin des métiers passerait en rangeant les
  //  gens là où ils dorment — ce qu'il faisait avant le 3 décembre.
  //  Un sur trois n'en a pas : les places libres doivent rester
  //  visibles.
  lieuDuMetier: p.lieuDuMetier ?? "",
  villeDuMetier: p.villeDuMetier ?? "",
  pseudoDeLaJoueuse: p.pseudoDeLaJoueuse ?? "",
}));

/*  LA SECTION DES PRÉSENTATIONS VALIDÉES, telle que Forumactif la
    rend. DEUX LIENS `/uN` PAR LIGNE, et c'est le piège mesuré sur
    `/f49` le 1er décembre : celui qui a OUVERT le sujet est dans
    `.topic-author`, celui du dernier message dans `.lastpost`. Ici le
    dernier message est d'un AUTRE compte, exprès — prendre « le
    premier lien de la ligne » ferait mener la carte à la fiche de
    celui qui a répondu. */
const sectionDuForum = (clef) =>
  `<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body>
<ul class="topiclist topics">
${
    ESSAI.personnages.filter((p) => (p[clef] ?? "") !== "").map((p) => `
  <li class="row row2"><dl class="icon"><dd class="dterm">
    <div class="topic-title-container"><h2 class="topic-title">
      <a class="topictitle" href="${p[clef]}?x=1#15000">${p.nom}</a>
    </h2></div>
    <span class="topic-author"><a href="${p.profil}">${p.nom}</a></span>
  </dd><dd class="lastpost"><span class="lastpost-infos">
    <strong><a class="gensmall" href="/u999">Quelqu'un d'autre</a></strong>
  </span></dd></dl></li>`).join("")
  }
</ul></body></html>`;

/*  LES DEUX SECTIONS : les présentations validées, et les pré-liens.
    AUCUN DES DEUX BOUTONS N'EST EN BASE — ni la présentation, ni la
    fiche de liens —, et le script les apparie par le compte qui a
    OUVERT le sujet, dans `.topic-author`. */
const SECTION_F49 = sectionDuForum("presentation");
const SECTION_F6 = sectionDuForum("liens");

let passes = 0;
const soucis = [];
function ok(quoi, vrai, detail) {
  if (vrai) {
    passes += 1;
    console.log(`  ok   ${quoi}`);
  } else {
    soucis.push(quoi);
    console.log(`  NON  ${quoi}${detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`);
  }
}

async function ouvrir(
  nav,
  {
    avecScript = true,
    largeur = 1440,
    theme = undefined,
    servi = undefined,
    //  `base` : ce que `repertoire()` rend. `undefined` = la liste
    //  dérivée d'ESSAI, `null` = un refus, `[]` = personne.
    base = undefined,
    //  `f49` : la section des présentations répond, ou non.
    f49 = true,
  } = {},
) {
  const p = await nav.newPage({
    viewport: { width: largeur, height: 1000 },
    ...(theme === undefined ? {} : { colorScheme: theme }),
  });
  p.on("pageerror", (e) => soucis.push("erreur JS : " + e.message));

  //  UN TÉMOIN QUI COMPTE LES REMPLACEMENTS. L'empreinte sert à ne pas
  //  refaire une colonne qui n'a pas changé ; son effet est invisible
  //  dans la page finale — même nombre de barres, même contenu — donc
  //  on l'observe à la source, au moment où le nœud est retiré.
  await p.addInitScript(() => {
    globalThis.__remplaces = [];
    new MutationObserver((lots) => {
      for (const lot of lots) {
        for (const n of lot.removedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.matches?.(".wm-bottins")) globalThis.__remplaces.push("bottins");
          if (n.matches?.("[data-wm-repertoire]")) globalThis.__remplaces.push("grille");
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });

  await p.route("**/*", (r) => {
    const u = r.request().url();
    const rendre = (type, corps) => r.fulfill({ contentType: type, body: corps });
    //  ── LA PAGE, ET PAS L'APPEL À LA BASE ──────────────────────
    //
    //  Ce motif était `/\/repertoire$/`, et il attrapait AUSSI
    //  `…/rest/v1/rpc/repertoire` — qui finit par les mêmes lettres.
    //  L'appel recevait donc la page HTML, `reponse.json()` échouait,
    //  et le module concluait « aucun personnage validé ». Une heure
    //  pour un motif trop large.
    if (u === "https://exemple.test/repertoire") {
      return rendre("text/html; charset=utf-8", PAGE);
    }
    //  ── LA BASE, ET LA SECTION DES PRÉSENTATIONS ───────────────
    //
    //  `base` est ce que `repertoire()` rend : la liste, une liste
    //  vide, ou un refus quand on veut éprouver la page sans réseau.
    if (/\/rpc\/repertoire$/.test(u)) {
      if (base === null) return r.fulfill({ status: 503, body: "" });
      return rendre("application/json", JSON.stringify(base ?? REPONSE_REPERTOIRE));
    }
    if (/\/data\/supabase\.json$/.test(u)) {
      return rendre("application/json", lire("data/supabase.json"));
    }
    if (/\/data\/groupes\.json$/.test(u)) {
      return rendre("application/json", lire("data/groupes.json"));
    }
    //  LES VILLES ET LEURS LIEUX, pour le bottin des métiers. C'est le
    //  VRAI fichier du dépôt : si un relevé du forum y entre de
    //  travers, ce harnais le dit avant la page.
    if (/\/data\/lieux\.json$/.test(u)) {
      return rendre("application/json", lire("data/lieux.json"));
    }
    if (/presentations-validees$/.test(u)) {
      return f49
        ? rendre("text/html; charset=utf-8", SECTION_F49)
        : r.fulfill({ status: 503, body: "" });
    }
    if (/pre-liens$/.test(u)) {
      return f49
        ? rendre("text/html; charset=utf-8", SECTION_F6)
        : r.fulfill({ status: 503, body: "" });
    }
    if (/jetons\.css$/.test(u)) return rendre("text/css", lire("panneau-admin/jetons.css"));
    if (/wild-mystery\.css$/.test(u)) return rendre("text/css", lire("css/wild-mystery.css"));
    if (/\/js\/annexes\.js$/.test(u)) {
      return rendre("text/javascript", avecScript ? lire("js/annexes.js") : "");
    }
    //  ── CE QUE PAGES SERT ──────────────────────────────────────
    //
    //  `servi` est ce que le fichier `repertoire-contenu.json` rend :
    //  le contenu frais, un contenu abîmé, ou rien du tout quand on
    //  veut éprouver la page hors réseau.
    if (/repertoire-contenu\.json$/.test(u)) {
      if (servi === undefined) {
        return rendre(
          "application/json",
          readFileSync(`${DOSSIER}/repertoire-contenu.json`, "utf8"),
        );
      }
      if (servi === null) return r.fulfill({ status: 503, body: "" });
      return rendre("application/json", JSON.stringify(servi));
    }
    //  Le fichier du sommaire : la page n'a pas de `[data-wm-sommaire]`,
    //  donc le paquet ne devrait même pas le demander. S'il le
    //  demande, c'est une requête de trop sur chaque visite.
    if (/\/data\/annexes\.json$/.test(u)) {
      soucis.push("le paquet demande annexes.json sur une page sans sommaire");
      return r.fulfill({ status: 404, body: "" });
    }
    if (u === MORTE) return r.fulfill({ status: 404, body: "" });
    //  Une carte sur deux reçoit l'image haute, l'autre la large :
    //  les deux proportions doivent survivre au même CSS.
    if (/\.(png|jpe?g|gif)/.test(u)) {
      return r.fulfill({
        contentType: "image/png",
        body: u.length % 2 === 0 ? HAUTE : LARGE,
      });
    }
    if (/fonts\.(googleapis|gstatic)/.test(u)) return rendre("text/css", "");
    return r.fulfill({ status: 404, body: "" });
  });

  await p.goto("https://exemple.test/repertoire", { waitUntil: "domcontentloaded" });
  //  ── ON ATTEND LES CARTES, ET PLUS SEULEMENT LA PAGE ─────────────
  //
  //  Elles arrivent par le réseau depuis la 0083. Sans cette attente,
  //  tous les contrôles ci-dessous mesureraient la grille d'attente —
  //  et passeraient au vert en comptant zéro carte si on les écrivait
  //  à l'envers.
  if (avecScript) {
    await p.waitForFunction(
      () =>
        document.querySelector("[data-wm-repertoire] .wm-repertoire__carte") !== null ||
        document.querySelector("[data-wm-repertoire-etat]")?.getAttribute(
            "data-wm-repertoire-etat",
          ) !== "charge",
      { timeout: 6000 },
    ).catch(() => {});
  }
  return p;
}

/** Les bottins de la colonne de gauche, tels qu'ils sont à l'écran. */
const regarderLesBottins = () => {
  const vus = (s) =>
    Array.from(document.querySelectorAll(s)).filter((e) =>
      e.getBoundingClientRect().height > 0
    );
  return {
    onglets: Array.from(document.querySelectorAll(".wm-bottins .wm-onglet")).map((b) => ({
      mot: b.textContent.trim(),
      choisi: b.getAttribute("aria-selected") === "true",
    })),
    sections: Array.from(document.querySelectorAll(".wm-bottins [data-wm-sous-onglet]")).map(
      (x) => ({ cle: x.dataset.wmSousOnglet, vu: x.getBoundingClientRect().height > 0 }),
    ),
    //  Ce que chaque liste contient, section par section, qu'elle soit
    //  ouverte ou non : le contenu est dans la page même replié.
    listes: Object.fromEntries(
      Array.from(document.querySelectorAll(".wm-bottins [data-wm-sous-onglet]")).map((x) => [
        x.dataset.wmSousOnglet,
        //  LA SECONDE COLONNE MANQUE DANS LE BOTTIN DES
        //  MULTI-COMPTES : une ligne y porte un nom et rien d'autre.
        Array.from(x.querySelectorAll(".wm-bottin__ligne")).map((l) => [
          l.querySelector(".wm-bottin__quoi").textContent.trim(),
          (l.querySelector(".wm-bottin__qui")?.textContent ?? "").trim(),
        ]),
      ]),
    ),
    //  `ou` COIFFE DEUX NIVEAUX depuis le 3 décembre : une VILLE dans
    //  le bottin des métiers, une JOUEUSE dans celui des
    //  multi-comptes. On les relève séparément, section par section.
    villes: Array.from(
      document.querySelectorAll('[data-wm-sous-onglet="metiers"] .wm-bottin__ville'),
    ).map((v) => ({
      nom: (v.querySelector(".wm-bottin__ou")?.textContent ?? "").trim(),
      lieux: Array.from(v.querySelectorAll(".wm-bottin__lieu")).map((l) => ({
        nom: (l.querySelector(".wm-bottin__lieu-nom")?.childNodes[0]?.textContent ?? "").trim(),
        genre: (l.querySelector(".wm-bottin__genre")?.textContent ?? "").trim(),
        libre: l.querySelector(".wm-bottin__libre") !== null,
        gens: Array.from(l.querySelectorAll(".wm-bottin__ligne")).map((x) => [
          x.querySelector(".wm-bottin__quoi").textContent.trim(),
          (x.querySelector(".wm-bottin__qui")?.textContent ?? "").trim(),
        ]),
      })),
    })),
    joueuses: Array.from(
      document.querySelectorAll('[data-wm-sous-onglet="multicomptes"] .wm-bottin__lieu'),
    ).map((g) => ({
      nom: (g.querySelector(".wm-bottin__ou")?.textContent ?? "").trim(),
      siens: Array.from(g.querySelectorAll(".wm-bottin__quoi")).map((x) =>
        x.textContent.trim()
      ),
    })),
    lignesVues: vus(".wm-bottins .wm-bottin__ligne").length,
    //  LA COLONNE NE DOIT PAS DÉPASSER LA FENÊTRE : trente noms dans
    //  une colonne collante sans plafond, et la fin reste sous le bord
    //  sans moyen d'y arriver.
    colonne: (() => {
      const c = document.querySelector(".wm-bottins");
      if (c === null) return null;
      return {
        hauteur: Math.round(c.getBoundingClientRect().height),
        fenetre: window.innerHeight,
        //  LE PLAFOND NE SERT QUE S'IL Y A TROP À MONTRER : si le
        //  contenu tient, la colonne est courte et la règle ne prouve
        //  rien. On vérifie donc qu'elle DÉBORDE et qu'elle défile.
        deborde: c.scrollHeight > c.clientHeight + 1,
      };
    })(),
  };
};

/** Ce qui est VISIBLE à l'écran. Une carte en `hidden` dont la feuille
 *  dirait `display: flex` resterait à l'écran : on mesure la boîte. */
const regarder = () => {
  const r = (e) => e.getBoundingClientRect();
  return {
    cartes: Array.from(document.querySelectorAll(".wm-repertoire__carte")).map((c) => ({
      nom: c.querySelector(".wm-repertoire__nom")?.textContent?.trim() ?? "",
      vue: r(c).height > 0,
      largeur: Math.round(r(c).width),
      hauteur: Math.round(r(c).height),
      haut: Math.round(r(c).top),
      groupe: c.dataset.wmGroupe,
      //  Le haut du bloc des faits, pour vérifier qu'il tombe à la
      //  même ligne sur toute une rangée.
      faits: c.querySelector(".wm-repertoire__faits") === null
        ? null
        : Math.round(r(c.querySelector(".wm-repertoire__faits")).top),
      pastille: (() => {
        const el = c.querySelector(".wm-repertoire__groupe");
        if (el === null) return null;
        const cadre = r(c.querySelector(".wm-repertoire__cadre"));
        const b = r(el);
        return {
          mot: el.textContent.trim(),
          //  Dans l'image, en haut à droite : les deux écarts se
          //  mesurent, un mot ne suffit pas.
          dedans: b.top >= cadre.top && b.bottom <= cadre.bottom &&
            b.right <= cadre.right + 0.5,
          haut: Math.round(b.top - cadre.top),
          droite: Math.round(cadre.right - b.right),
        };
      })(),
      //  LE FILET DU PIED : il doit être là même quand le faceclaim
      //  manque, sinon les boutons se collent aux trois faits.
      filet: (() => {
        const el = c.querySelector(".wm-repertoire__pied");
        return el === null ? null : {
          sur: el.className.includes("__fc") ? "fc" : "liens",
          epais: getComputedStyle(el).borderTopWidth,
        };
      })(),
      surtitre: c.querySelector(".wm-repertoire__fc")?.textContent?.trim() ?? null,
      //  LE NOM MÈNE AU COMPTE — ou reste un titre quand l'adresse
      //  manque. Un `h2` changé en lien vide promettrait un clic qui
      //  ne mène nulle part, sur le mot qu'on vise en premier.
      versCompte: c.querySelector(".wm-repertoire__vers-compte")
        ?.getAttribute("href") ?? null,
      //  Et il ne doit pas AVOIR L'AIR d'un lien au repos : sur une
      //  carte où tout est du texte, un titre coloré se lirait comme
      //  une catégorie.
      nomSouligne: (() => {
        const e = c.querySelector(".wm-repertoire__vers-compte");
        return e === null ? null : getComputedStyle(e).textDecorationLine;
      })(),
      faits2: Array.from(c.querySelectorAll(".wm-repertoire__fait")).map((f) => [
        f.querySelector(".wm-repertoire__cle").textContent.trim(),
        f.lastElementChild.textContent.trim(),
      ]),
      cadre: (() => {
        const d = c.querySelector(".wm-repertoire__cadre");
        const i = c.querySelector("img.wm-repertoire__portrait");
        const b = d.getBoundingClientRect();
        //  LE CADRE VIDE A UNE HAUTEUR LUI AUSSI, et elle doit valoir
        //  celle des images : c'est elle qui tenait la rangée de
        //  travers quand il était en 3 / 4.
        const v = c.querySelector(".wm-repertoire__portrait--vide");
        if (i === null) {
          return {
            large: Math.round(b.width),
            image: null,
            hauteurVide: v === null ? null : Math.round(v.getBoundingClientRect().height),
          };
        }
        const r = i.getBoundingClientRect();
        return {
          large: Math.round(b.width),
          image: {
            //  PLEINE LARGEUR : l'image occupe tout le cadre, plus de
            //  bandes de fond sur les côtés.
            largeur: Math.round(r.width),
            //  ET CARRÉE, depuis le 4 décembre. Le rapport du FICHIER
            //  n'est plus celui de l'affichage : `cover` rogne, c'est
            //  la demande. Ce qui se mesure est donc la boîte, pas le
            //  fichier.
            hauteur: Math.round(r.height),
            ratioAffiche: r.height === 0 ? 0 : +(r.width / r.height).toFixed(2),
            ratioNaturel: i.naturalHeight === 0
              ? 0
              : +(i.naturalWidth / i.naturalHeight).toFixed(2),
          },
        };
      })(),
      caractere: c.querySelector(".wm-repertoire__caractere") !== null,
      portrait: c.querySelector("img.wm-repertoire__portrait") !== null,
      vide: c.querySelector(".wm-repertoire__portrait--vide") !== null,
      liens: Array.from(c.querySelectorAll(".wm-repertoire__lien")).map((a) =>
        a.textContent.trim()
      ),
    })),
    menus: Array.from(document.querySelectorAll(".wm-repertoire__menu")).map((s) => ({
      colonne: s.dataset.wmColonne,
      choix: Array.from(s.options).map((o) => o.value),
    })),
    champ: document.querySelector(".wm-repertoire__saisie") !== null,
    vider: document.querySelector(".wm-repertoire__vider") !== null,
    annonce: document.querySelector(".wm-repertoire__compte")?.textContent?.trim() ?? "",
  };
};

const nav = await ouvrirChromium(chromium);

// ════════════════════════════════════════════════════════════════════
//  0 · CE QUE LE GÉNÉRATEUR DIT
// ════════════════════════════════════════════════════════════════════
console.log("\n── le générateur ──");
//  LE CONTRÔLE DU CLAN INCONNU EST PARTI AVEC LA LISTE QU'IL LISAIT.
//  Le générateur vérifiait que chaque `groupe` de data/ était l'une des
//  six natures. Plus personne ne lit cette liste depuis le 3 décembre,
//  et le `groupe` vient de `joueur`, où une contrainte SQL l'enferme
//  dans les six (0022) — une garantie plus forte que ce test-ci.
ok(
  "il dit que la page part vide, cartes ET bottins venant de la base",
  /grille vide/.test(DIT) && /cartes ET bottins viennent de la base/.test(DIT) &&
    new RegExp(`\\(${TOUS.length}\\) n'est plus lue`).test(DIT),
  DIT.trim(),
);

// ════════════════════════════════════════════════════════════════════
//  1 · SANS LE SCRIPT
// ════════════════════════════════════════════════════════════════════
//  ── CE CONTRÔLE A CHANGÉ DE VÉRITÉ LE 1er DÉCEMBRE ──────────────
//
//  Il s'appelait « sans JavaScript : tout le monde est là », et c'était
//  vrai : les quarante cartes étaient écrites dans la page.
//
//  Décision du 1er décembre : LA PAGE PART VIDE. Les cartes viennent de
//  la base (0083), parce que l'alternative était un commit et un
//  collage par validation. Sans JavaScript, il n'y a donc plus de
//  personnages — et ce coût a été pesé et accepté.
//
//  CE QUI RESTE GARDÉ ICI, ET QUI COMPTE PLUS QU'AVANT : la page n'est
//  JAMAIS BLANCHE. Une grille vide sans un mot se lit comme « il n'y a
//  personne sur ce forum », ce qui est faux et décourageant pour qui
//  arrive. Et les bottins, eux, sont toujours dans la page : la colonne
//  de gauche ne vient pas de `joueur`.
console.log("\n── sans JavaScript : la page dit où elle en est ──");
{
  const p = await ouvrir(nav, { avecScript: false });
  const vu = await p.evaluate(regarder);
  const etat = await p.evaluate(() => {
    const e = document.querySelector("[data-wm-repertoire-etat]");
    return e === null ? null : {
      etat: e.getAttribute("data-wm-repertoire-etat"),
      mot: (e.textContent ?? "").trim(),
      vu: e.getBoundingClientRect().height > 0,
      poli: e.getAttribute("aria-live"),
    };
  });
  ok("la grille est vide de cartes", vu.cartes.length === 0, vu.cartes.length);
  ok(
    "mais elle DIT qu'elle charge, et ça se voit",
    etat !== null && etat.etat === "charge" && etat.vu === true &&
      /se chargent/i.test(etat.mot) && etat.poli === "polite",
    etat,
  );
  //  LA BARRE EST POSÉE PAR LE SCRIPT, JAMAIS ÉCRITE DANS LA PAGE.
  //  Écrite, un filtre cacherait des personnages que rien ne pourrait
  //  plus rouvrir.
  ok("et il n'y a ni champ ni menu", !vu.champ && vu.menus.length === 0, vu.menus);

  //  ── ET LES BOTTINS SUIVENT LA GRILLE, DEPUIS LE 3 DÉCEMBRE ─────
  //
  //  Ils étaient écrits en dur et s'affichaient à la suite sans
  //  script. C'était leur seul avantage, et il coûtait une SECONDE
  //  SOURCE : la colonne annonçait trois prénoms pendant que la grille
  //  en comptait deux. « Pas autre chose », a tranché Callista.
  //
  //  Sans script, la colonne dit donc ce que dit la grille : qu'elle
  //  charge. Une colonne vide et muette se lirait comme une panne.
  const b = await p.evaluate(regarderLesBottins);
  const motDesBottins = await p.evaluate(() => {
    const e = document.querySelector(".wm-bottins .wm-bottin__etat");
    return e === null ? null : {
      mot: (e.textContent ?? "").trim(),
      vu: e.getBoundingClientRect().height > 0,
      poli: e.getAttribute("aria-live"),
    };
  });
  ok(
    "la colonne est vide de noms, et elle DIT qu'elle charge",
    b.sections.length === 0 && b.lignesVues === 0 &&
      motDesBottins !== null && /se chargent/i.test(motDesBottins.mot) &&
      motDesBottins.vu === true && motDesBottins.poli === "polite",
    { sections: b.sections.length, etat: motDesBottins },
  );
  await p.close();
}

// ════════════════════════════════════════════════════════════════════
//  2 · LA BARRE, ET SES MENUS
// ════════════════════════════════════════════════════════════════════
console.log("\n── avec le script ──");
const p = await ouvrir(nav);
await p.waitForTimeout(300);

//  ── PAS DE CARTES : ON LE DIT, ON NE PLANTE PAS ───────────────────
//
//  Tout ce qui suit mesure des cartes. Sans elles, le premier contrôle
//  tombe et le deuxième lève un `TypeError` sur `menus[0].choix` — la
//  tâche échoue, mais sur un message qui ne dit pas ce qui manque.
//
//  Depuis le 1er décembre les cartes viennent du RÉSEAU (0083), donc
//  « zéro carte » n'est plus un cas absurde : un module débranché, une
//  route oubliée, une réponse mal formée. Autant le nommer.
{
  const combien = await p.evaluate(() =>
    document.querySelectorAll(".wm-repertoire__carte").length
  );
  if (combien === 0) {
    const etat = await p.evaluate(() =>
      document.querySelector("[data-wm-repertoire-etat]")?.getAttribute(
        "data-wm-repertoire-etat",
      ) ?? "aucun"
    );
    console.log(
      `\n   ✗ AUCUNE CARTE DANS LA GRILLE (état « ${etat} »).\n` +
        "     Les cartes viennent de `repertoire()` depuis la 0083 :\n" +
        "     vérifie que `poserLesPersonnages` est bien appelée dans\n" +
        "     `js/annexes.ts`, et que le paquet a été reconstruit.\n" +
        "     Rien de ce qui suit ne peut être mesuré.",
    );
    await nav.close();
    Deno.exit(1);
  }
}

{
  const vu = await p.evaluate(regarder);
  ok("la barre se pose : un champ, des menus, un bouton", vu.champ && vu.vider, vu);

  //  LES MENUS VIENNENT DES CARTES. Les attendus sont recalculés ici
  //  depuis les données d'essai : une constante écrite à la main ne
  //  comparerait que deux fautes possibles.
  const attendu = (i) =>
    [...new Set(TOUS.map((g) => g[i]).filter((v) => v !== ""))].sort((a, b) =>
      a.localeCompare(b, "fr")
    );
  //  Le clan « fantaisiste » n'existe pas : sa carte n'a pas de
  //  groupe, donc il n'est pas au menu — et elle reste affichée.
  const clans = {
    hardi: "Hardi",
    serieux: "Sérieux",
    malin: "Malin",
    doux: "Doux",
    brave: "Brave",
    jovial: "Jovial",
  };
  const groupesAttendus = [...new Set(TOUS.map((g) => clans[g[1]]).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "fr"));

  //  SIX MENUS DEPUIS LE 3 DÉCEMBRE : « On doit pouvoir filtrer les
  //  statuts, âge, lieu de vie, lieu d'origine, métier. » Le métier et
  //  l'âge entrent ; l'âge en TRANCHES, parce que la base porte un
  //  texte et qu'un menu de quarante dates ne filtre rien.
  ok(
    "six menus, dans l'ordre : groupe, lieu, origine, statut, métier, âge",
    vu.menus.map((m) => m.colonne).join(",") ===
      "groupe,lieu,origine,statut,metier,age",
    vu.menus.map((m) => m.colonne),
  );
  //  LES TRANCHES SONT DES TRANCHES, pas des dates : un menu qui
  //  proposerait « 24 ans » puis « 25 ans » n'aurait pas de fin.
  ok(
    "et le menu des âges propose des tranches, pas des dates",
    vu.menus.find((m) => m.colonne === "age")?.choix
      .filter((c) => c !== "")
      .every((c) => / ans$/.test(c)) === true,
    vu.menus.find((m) => m.colonne === "age")?.choix,
  );
  ok(
    "et leurs choix sont ceux des cartes, « Tous » en tête",
    JSON.stringify(vu.menus[0].choix) === JSON.stringify(["", ...groupesAttendus]) &&
      JSON.stringify(vu.menus[1].choix) === JSON.stringify(["", ...attendu(4)]) &&
      JSON.stringify(vu.menus[2].choix) === JSON.stringify(["", ...attendu(6)]),
    vu.menus,
  );
  ok(
    "le clan inconnu n'est pas au menu, mais sa carte reste affichée",
    !vu.menus[0].choix.includes("fantaisiste") &&
      vu.cartes.find((c) => c.nom === "Hana Toriyama")?.vue === true,
    vu.menus[0].choix,
  );
  ok(
    `l'annonce dit les ${TOUS.length} personnages`,
    vu.annonce === `${TOUS.length} personnages`,
    vu.annonce,
  );
}

// ════════════════════════════════════════════════════════════════════
//  3 · FILTRER
// ════════════════════════════════════════════════════════════════════
console.log("\n── filtrer ──");
const vuesApres = async (quoi) => {
  await p.waitForTimeout(80);
  const vu = await p.evaluate(regarder);
  return { noms: vu.cartes.filter((c) => c.vue).map((c) => c.nom), annonce: vu.annonce, quoi };
};

//  LES ATTENDUS SE RECALCULENT DEPUIS LES DONNÉES D'ESSAI, comme les
//  menus : écrits à la main, ils auraient été à refaire au premier
//  personnage ajouté — et c'est exactement ce qui vient d'arriver.
const CLAN = {
  hardi: "Hardi",
  serieux: "Sérieux",
  malin: "Malin",
  doux: "Doux",
  brave: "Brave",
  jovial: "Jovial",
};
const quiHabite = (lieu) => TOUS.filter((g) => g[4] === lieu).map((g) => g[0]);

await p.selectOption(".wm-repertoire__menu[data-wm-colonne='lieu']", "Lumirandé");
{
  const vu = await vuesApres("lieu");
  const attendu = quiHabite("Lumirandé");
  ok(
    "un menu ne garde que sa valeur — et le compte le dit",
    JSON.stringify(vu.noms) === JSON.stringify(attendu) &&
      vu.annonce === `${attendu.length} personnages sur ${TOUS.length}`,
    { vu, attendu },
  );
}

await p.selectOption(".wm-repertoire__menu[data-wm-colonne='groupe']", "Doux");
{
  const vu = await vuesApres("deux menus");
  const attendu = TOUS.filter((g) => g[4] === "Lumirandé" && CLAN[g[1]] === "Doux")
    .map((g) => g[0]);
  ok(
    "deux menus se cumulent",
    JSON.stringify(vu.noms) === JSON.stringify(attendu) && attendu.length > 0 &&
      attendu.length < quiHabite("Lumirandé").length,
    { vu, attendu },
  );
}

await p.click(".wm-repertoire__vider");
{
  const vu = await vuesApres("vider");
  ok(
    "« Tout afficher » rend la page entière",
    vu.noms.length === TOUS.length && vu.annonce === `${TOUS.length} personnages`,
    vu,
  );
}

//  LE PONT ENTRE PYTHON ET TYPESCRIPT. « lumirande » sans accent doit
//  trouver « Lumirandé » : `sans_accent()` écrit le texte cherchable,
//  `sansAccent()` le compare, et ce sont deux fonctions.
await p.fill(".wm-repertoire__saisie", "lumirande");
{
  const vu = await vuesApres("recherche sans accent");
  ok(
    "la recherche ignore les accents — Python et TypeScript s'accordent",
    JSON.stringify(vu.noms) === JSON.stringify(quiHabite("Lumirandé")),
    { vu, attendu: quiHabite("Lumirandé") },
  );
}

//  ── LA RECHERCHE PAR CARACTÈRE EST PARTIE, 1er décembre ───────────
//
//  Elle trouvait « bourru » et rendait Bo Ferrand : le texte cherchable
//  du générateur portait le CARACTÈRE du personnage, même s'il n'était
//  plus affiché depuis le 13 novembre — « chercher têtue doit continuer
//  de trouver qui l'est ».
//
//  Les cartes viennent de la base, et la base ne porte pas le
//  caractère. Trois sorties ont été posées : une colonne de plus à
//  remplir à chaque validation, lire la prose de la fiche (où chercher
//  « têtue » trouverait tout et n'importe quoi), ou s'en passer.
//
//  « ON S'EN PASSE. » C'est le choix, et ce contrôle le garde : il
//  vérifie maintenant que la recherche ne trouve RIEN sur un mot de
//  caractère, pour que personne ne croie plus tard que ça marche.
await p.fill(".wm-repertoire__saisie", "bourru");
{
  const vu = await vuesApres("recherche par caractère");
  ok(
    "la recherche par caractère ne trouve plus rien — la base ne le porte pas",
    vu.noms.length === 0 && vu.annonce === "Aucun personnage ne correspond",
    vu,
  );
}

await p.fill(".wm-repertoire__saisie", "pascal");
{
  const vu = await vuesApres("faceclaim");
  ok(
    "elle trouve par faceclaim, ce que le bottin ne dit pas",
    JSON.stringify(vu.noms) === JSON.stringify(["Bo Ferrand"]),
    vu,
  );
}

await p.fill(".wm-repertoire__saisie", "zzzz");
{
  const vu = await vuesApres("rien");
  ok(
    "et quand rien ne correspond, elle le dit",
    vu.noms.length === 0 && vu.annonce === "Aucun personnage ne correspond",
    vu,
  );
}

await p.click(".wm-repertoire__vider");
await p.waitForTimeout(80);
{
  const vu = await p.evaluate(() => ({
    saisie: document.querySelector(".wm-repertoire__saisie").value,
    menus: Array.from(document.querySelectorAll(".wm-repertoire__menu")).map((s) => s.value),
    vues: Array.from(document.querySelectorAll(".wm-repertoire__carte"))
      .filter((c) => c.getBoundingClientRect().height > 0).length,
  }));
  //  LE BOUTON VIDE AUSSI LES CHAMPS. Une barre qui montre « Doux »
  //  dans son menu alors que tout le monde est affiché ment sur l'état
  //  de la page.
  ok(
    "et il remet le champ et les menus à zéro, pas seulement les cartes",
    vu.saisie === "" && vu.menus.every((m) => m === "") && vu.vues === TOUS.length,
    vu,
  );
}

// ════════════════════════════════════════════════════════════════════
//  3 bis · LES BOTTINS
// ════════════════════════════════════════════════════════════════════
//
//  Ils ne répondent pas à la même question que la grille : la grille
//  montre un personnage, les bottins montrent ce qui est PRIS. Ce qu'on
//  éprouve ici, c'est qu'ils disent la VÉRITÉ — une liste de ce qui est
//  pris qui oublie une entrée est pire que pas de liste, parce qu'on ne
//  s'en aperçoit qu'après avoir validé le doublon.
console.log("\n── les bottins ──");
{
  const b = await p.evaluate(regarderLesBottins);

  ok(
    "cinq onglets, un seul ouvert : prénoms, noms, avatars, métiers, multi-comptes",
    b.onglets.map((o) => o.mot).join(",") ===
        "Prénoms,Noms,Avatars,Métiers,Multi-comptes" &&
      b.onglets.filter((o) => o.choisi).length === 1 &&
      b.sections.filter((x) => x.vu).length === 1,
    { onglets: b.onglets, sections: b.sections },
  );

  //  LES LISTES SE DÉDUISENT DES PERSONNAGES, et les attendus se
  //  recalculent ici depuis les données d'essai : une liste écrite à
  //  la main ne comparerait que deux fautes possibles.
  const sa = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const range = (l) => [...l].sort((x, y) => sa(x[0]) < sa(y[0]) ? -1 : 1);
  const attenduPrenoms = range(TOUS.map((g) => [g[0].split(" ")[0], g[0]]));
  const attenduNoms = range(
    TOUS.filter((g) => g[0].split(" ").length > 1)
      .map((g) => [g[0].split(" ").slice(1).join(" "), g[0]]),
  );
  const attenduFcs = range(TOUS.filter((g) => g[7] !== "").map((g) => [g[7], g[0]]));

  ok(
    "le bottin des prénoms a tout le monde, par ordre alphabétique",
    JSON.stringify(b.listes.prenoms) === JSON.stringify(attenduPrenoms),
    { vu: b.listes.prenoms, attendu: attenduPrenoms },
  );
  ok(
    "celui des noms de famille saute ceux qui n'en ont pas",
    JSON.stringify(b.listes.noms) === JSON.stringify(attenduNoms),
    { vu: b.listes.noms, attendu: attenduNoms },
  );
  //  Gil n'a pas de faceclaim : il ne doit pas apparaître avec une
  //  ligne vide, qu'on lirait comme un avatar pris par personne.
  ok(
    "celui des avatars ne liste que les faceclaims renseignés",
    JSON.stringify(b.listes.faceclaims) === JSON.stringify(attenduFcs) &&
      b.listes.faceclaims.every(([q]) => q !== ""),
    { vu: b.listes.faceclaims, attendu: attenduFcs },
  );

  //  ── LES MÉTIERS : VILLE, PUIS LIEU, PUIS QUI ────────────────────
  //
  //  « Tu mets tous les lieux par ville, et toutes les villes
  //  dedans », et un lieu où personne ne travaille RESTE AFFICHÉ.
  //  Les attendus viennent du VRAI `data/lieux.json`, pas d'une liste
  //  écrite ici : c'est ce fichier que la page sert.
  const LIEUX_JSON = JSON.parse(readFileSync(`${R}data/lieux.json`, "utf8")).villes;
  ok(
    "les six villes du forum sont là, dans l'ordre du fichier",
    JSON.stringify(b.villes.map((v) => v.nom)) ===
      JSON.stringify(LIEUX_JSON.map((v) => v.nom)),
    { vu: b.villes.map((v) => v.nom), attendu: LIEUX_JSON.map((v) => v.nom) },
  );
  ok(
    "et chacune montre TOUS ses lieux, y compris ceux où personne ne travaille",
    b.villes.length === LIEUX_JSON.length &&
      b.villes.every((v, i) =>
        JSON.stringify(v.lieux.map((l) => l.nom)) ===
          JSON.stringify(LIEUX_JSON[i].lieux.map((l) => l.nom))
      ),
    b.villes.map((v) => [v.nom, v.lieux.length]),
  );
  //  LA PLACE LIBRE SE DIT, et c'est la moitié de l'intérêt du
  //  bottin : « où est-ce que je peux faire travailler mon
  //  personnage ? » ne se répond pas en lisant les lieux occupés.
  const tousLesLieux = b.villes.flatMap((v) => v.lieux);
  ok(
    "un lieu sans personne porte « Personne », et aucune ligne",
    tousLesLieux.some((l) => l.libre) &&
      tousLesLieux.every((l) => l.libre === (l.gens.length === 0)),
    {
      libres: tousLesLieux.filter((l) => l.libre).length,
      tenus: tousLesLieux.filter((l) => !l.libre).length,
    },
  );
  //  ET CHAQUE MÉTIER EST SOUS LE LIEU OÙ IL S'EXERCE, qui n'est PAS
  //  le lieu de vie : c'est toute la raison de la colonne de la 0101.
  //  LA CLÉ EST LE COUPLE VILLE + LIEU : trois enseignes sont des
  //  chaînes, et « Le Ronflex Resort » sans sa ville mettait le même
  //  barman sous Pyrite, Phenacit ET Samaragd. Relevé ici le
  //  3 décembre, avant la page.
  const parPersonne = new Map(
    ESSAI.personnages.map((x) => [x.nom, [x.metier, x.villeDuMetier, x.lieuDuMetier]]),
  );
  ok(
    "et chacun est sous le lieu où il TRAVAILLE, pas où il habite",
    b.villes.every((ville) =>
      ville.lieux.every((l) =>
        l.gens.every(([metier, qui]) => {
          const v = parPersonne.get(qui);
          return v !== undefined && v[0] === metier && v[1] === ville.nom && v[2] === l.nom;
        })
      )
    ) &&
      tousLesLieux.reduce((n, l) => n + l.gens.length, 0) ===
        ESSAI.personnages.filter((x) => x.lieuDuMetier !== "").length,
    tousLesLieux.filter((l) => !l.libre).map((l) => [l.nom, l.gens.length]),
  );
  //  LE GENRE DU LIEU SUIT SON NOM : « Le Phare » seul ne dit pas ce
  //  qu'on y ferait.
  ok(
    "chaque lieu porte son genre, relevé dans le sujet de sa ville",
    b.villes.every((v, i) => v.lieux.every((l, j) => l.genre === LIEUX_JSON[i].lieux[j].genre)),
    b.villes[0].lieux.map((l) => [l.nom, l.genre]),
  );

  //  ── ET QUI EST AUSSI QUI ────────────────────────────────────────
  //
  //  « Il manque un bottin des multi-comptes. » Il ne publie que ce
  //  qui est DÉCLARÉ : une joueuse à un seul personnage n'y est pas,
  //  et un personnage sans pseudo déclaré n'y est nulle part.
  const siens = new Map();
  for (const x of ESSAI.personnages) {
    if (x.pseudoDeLaJoueuse === "") continue;
    siens.set(x.pseudoDeLaJoueuse, [...(siens.get(x.pseudoDeLaJoueuse) ?? []), x.nom]);
  }
  const attenduJoueuses = [...siens.entries()].filter(([, l]) => l.length > 1);
  ok(
    "le bottin des multi-comptes ne garde que les joueuses à plusieurs personnages",
    b.joueuses.length === attenduJoueuses.length &&
      b.joueuses.every((g) => (siens.get(g.nom) ?? []).length > 1),
    { vu: b.joueuses.length, attendu: attenduJoueuses.length },
  );
  ok(
    "et personne sans pseudo déclaré n'y figure",
    (() => {
      const muets = new Set(
        ESSAI.personnages.filter((x) => x.pseudoDeLaJoueuse === "").map((x) => x.nom),
      );
      return b.joueuses.flatMap((g) => g.siens).every((n) => !muets.has(n));
    })(),
    b.joueuses.flatMap((g) => g.siens).length,
  );

  //  LE PLAFOND DE HAUTEUR. « Comme si les bottins allaient contenir
  //  30 à 50 noms » : la colonne est collante, et sans plafond sa fin
  //  reste sous le bord de la fenêtre sans moyen d'y arriver.
  ok(
    "quarante noms dans la colonne : elle défile, elle ne dépasse pas la fenêtre",
    b.colonne !== null && b.colonne.deborde &&
      b.colonne.hauteur <= b.colonne.fenetre,
    b.colonne,
  );

  //  ET LES ONGLETS CHANGENT VRAIMENT DE LISTE.
  await p.click(".wm-bottins .wm-onglet:nth-child(4)");
  await p.waitForTimeout(120);
  const apres = await p.evaluate(regarderLesBottins);
  ok(
    "au clic sur « Métiers », c'est la liste des métiers qui s'ouvre",
    apres.sections.filter((x) => x.vu).map((x) => x.cle).join() === "metiers" &&
      apres.villes.length === LIEUX_JSON.length,
    apres.sections,
  );
  await p.click(".wm-bottins .wm-onglet:nth-child(5)");
  await p.waitForTimeout(120);
  const encore = await p.evaluate(regarderLesBottins);
  ok(
    "et au clic sur « Multi-comptes », c'est celle-là",
    encore.sections.filter((x) => x.vu).map((x) => x.cle).join() === "multicomptes" &&
      encore.joueuses.length === attenduJoueuses.length,
    encore.sections,
  );
  await p.click(".wm-bottins .wm-onglet:nth-child(1)");
  await p.waitForTimeout(120);
}

// ════════════════════════════════════════════════════════════════════
//  3 ter · LA PAGE SE MET À JOUR SANS ÊTRE RECOLLÉE
// ════════════════════════════════════════════════════════════════════
//
//  « On pourrait avoir plusieurs personnes à valider par semaine. »
//
//  ── CE BLOC A CHANGÉ DE SOURCE LE 1er DÉCEMBRE ───────────────────
//
//  Il éprouvait la mise à jour depuis `repertoire-contenu.json`, servi
//  par Pages. Elle marchait — mais ce fichier ne change qu'avec un
//  `python3 outils/repertoire.py` et un push, donc la boucle était
//  « un commit par validation ». C'est exactement la question du jour :
//  « pourquoi quand j'ajoute un personnage dans la DB, le répertoire ne
//  s'actualise pas ? »
//
//  Les cartes viennent maintenant de `repertoire()` (0083). Ce qui
//  s'éprouve ici est donc la MÊME promesse depuis la base : un
//  personnage validé apparaît sans que personne recolle rien. Et les
//  trois cas qui comptent restent les trois mêmes — la réponse arrive,
//  le réseau se tait, la réponse est abîmée —, parce que les deux
//  derniers sont ceux qui transforment une commodité en page blanche.
//
//  LES BOTTINS, EUX, VIENNENT TOUJOURS DU FICHIER : ils listent aussi
//  les faceclaims des personnages du jeu et les réservations, qui ne
//  sont pas dans `joueur`. Leur mise à jour est éprouvée plus bas.
console.log("\n── la mise à jour sans recollage ──");
{
  //  UN PERSONNAGE DE PLUS, comme la base le rendrait le lendemain
  //  d'une validation.
  const demain = [...REPONSE_REPERTOIRE, {
    forumUserId: 999,
    nom: "Nouvelle Venue",
    groupe: "doux",
    avatar: "",
    faceclaim: "Zendaya",
    metier: "Apicultrice",
    statut: "Célibataire",
    lieuDeVie: "Lumirandé",
    origine: "Hoenn",
    naissance: "22 ans",
  }];

  const q = await ouvrir(nav, { base: demain });
  const vu = await q.evaluate(regarder);
  ok(
    "un personnage validé depuis apparaît sans qu'on recolle la page",
    vu.cartes.some((c) => c.nom === "Nouvelle Venue") &&
      vu.cartes.length === TOUS.length + 1,
    { cartes: vu.cartes.length, attendu: TOUS.length + 1 },
  );
  //  LA BARRE EST POSÉE APRÈS LES CARTES, pas avant : posée avant,
  //  « Hoenn » ne serait pas au menu et le compteur annoncerait un
  //  personnage de moins.
  ok(
    "ses valeurs entrent dans les menus et dans le compte",
    vu.menus[2].choix.includes("Hoenn") &&
      vu.annonce === `${TOUS.length + 1} personnages`,
    { origines: vu.menus[2].choix, annonce: vu.annonce },
  );
  await q.close();
}
{
  //  LE RÉSEAU SE TAIT. Il n'y a plus de cartes collées derrière :
  //  la page le DIT, et c'est tout ce qu'elle peut faire d'honnête.
  //  Une grille vide muette se lirait « il n'y a personne ici ».
  const q = await ouvrir(nav, { base: null });
  const vu = await q.evaluate(regarder);
  const etat = await q.evaluate(() => {
    const e = document.querySelector("[data-wm-repertoire-etat]");
    return e === null ? null : {
      etat: e.getAttribute("data-wm-repertoire-etat"),
      mot: (e.textContent ?? "").trim(),
      vu: e.getBoundingClientRect().height > 0,
    };
  });
  ok(
    "si la base ne répond pas, la page le dit au lieu de rester blanche",
    vu.cartes.length === 0 && etat !== null && etat.etat === "panne" &&
      etat.vu === true && /pas pu être chargée/i.test(etat.mot),
    { cartes: vu.cartes.length, etat },
  );
  //  ET PAS DE BARRE AU-DESSUS DE RIEN : « un bouton n'a le droit de
  //  cacher que ce qu'il peut remontrer », et il n'y a rien à cacher.
  ok("et elle ne pose pas de barre sur une grille vide", !vu.champ, vu);
  await q.close();
}
{
  //  UNE RÉPONSE ABÎMÉE N'EST PAS UNE PANNE, et les deux ne se disent
  //  pas pareil. Ce qui n'est pas une liste de personnages lisibles
  //  revient à « personne », pas à « réessaie ».
  const q = await ouvrir(nav, { base: [{ nom: "" }, 42, null] });
  const vu = await q.evaluate(regarder);
  const etat = await q.evaluate(() =>
    document.querySelector("[data-wm-repertoire-etat]")?.getAttribute(
      "data-wm-repertoire-etat",
    ) ?? null
  );
  ok(
    "une réponse abîmée ne met pas de carte vide dans la grille",
    vu.cartes.length === 0 && etat === "vide",
    { cartes: vu.cartes.length, etat },
  );
  await q.close();
}
{
  //  ── LE FICHIER SERVI NE PORTE PLUS QUE DES COQUILLES ───────────
  //
  //  Il portait les bottins ÉCRITS, et c'est par lui qu'un faceclaim
  //  de plus arrivait dans la colonne sans recoller la page. Depuis le
  //  3 décembre, les bottins se déduisent des mêmes personnages que
  //  les cartes : ce fichier ne porte plus que le CADRE de la colonne.
  //
  //  CE QUI SE VÉRIFIE A DONC CHANGÉ DE NATURE. Avant : « le nom du
  //  lendemain arrive ». Maintenant : « ce fichier ne peut plus
  //  vieillir, parce qu'il ne contient aucun nom » — et la colonne se
  //  remplit quand même, par la base, avec une seule barre d'onglets.
  const g = await new Deno.Command("python3", {
    args: [
      `${R}outils/repertoire.py`,
      "--donnees",
      `${DOSSIER}/donnees.json`,
      "--sortie",
      `${DOSSIER}/demain.html`,
    ],
    stdout: "piped",
    stderr: "piped",
  }).output();
  ok("l'outil écrit le contenu à servir à côté de la page", g.success);
  const frais = JSON.parse(readFileSync(`${DOSSIER}/repertoire-contenu.json`, "utf8"));
  ok(
    "et il ne porte que la coquille des bottins, plus aucune grille",
    frais.grille === undefined && typeof frais.bottins === "string" &&
      //  AUCUN NOM DEDANS : c'est la garantie, et elle se mesure.
      !/wm-bottin__ligne/.test(frais.bottins) &&
      /data-wm-sous-onglets/.test(frais.bottins),
    {
      clefs: Object.keys(frais),
      lignes: (frais.bottins.match(/wm-bottin__ligne/g) ?? []).length,
    },
  );

  const q = await ouvrir(nav, { servi: frais });
  const b2 = await q.evaluate(regarderLesBottins);
  //  ET LE MOT D'ATTENTE S'EN VA quand les listes arrivent : laissé
  //  sous quatre onglets remplis, il dirait que la page charge encore.
  ok(
    "le mot « les bottins se chargent » disparaît une fois remplis",
    await q.evaluate(() => document.querySelectorAll(".wm-bottins .wm-bottin__etat").length) ===
      0,
  );
  ok(
    "la coquille remplacée se remplit quand même, et n'a qu'une barre",
    b2.listes.prenoms.length === TOUS.length &&
      b2.onglets.length === 5 &&
      await q.evaluate(() =>
          document.querySelectorAll(".wm-bottins .wm-sous-onglets__barre").length
        ) === 1,
    { prenoms: b2.listes.prenoms.length, onglets: b2.onglets.map((o) => o.mot) },
  );
  //  ── ET RIEN N'A ÉTÉ REMPLACÉ DU TOUT ───────────────────────────
  //
  //  C'est le résultat, et c'est le bon : la coquille servie est
  //  identique à celle qui est collée, donc l'empreinte concorde et
  //  le module ne touche à rien. Avant le 3 décembre, ce même contrôle
  //  attendait `["bottins"]` — parce que le fichier portait des noms
  //  qui changeaient chaque semaine.
  ok(
    "rien n'est remplacé : ni la grille, ni une coquille identique",
    JSON.stringify(await q.evaluate(() => globalThis.__remplaces)) === JSON.stringify([]),
    await q.evaluate(() => globalThis.__remplaces),
  );
  await q.close();

  //  ── MAIS LE JOUR OÙ LE CADRE CHANGE, IL ARRIVE ─────────────────
  //
  //  C'est la seule raison qui reste à ce fichier : une page collée il
  //  y a trois semaines reçoit le nouveau cadre sans être recollée. Si
  //  ce chemin se cassait, on ne s'en apercevrait qu'au prochain
  //  changement de maquette — c'est-à-dire trop tard.
  //  L'EMPREINTE CHANGE AVEC LE CADRE, comme le générateur la
  //  recalcule : sans elle, le module voit la même et ne touche à
  //  rien — ce qui est précisément ce qu'on vient de vérifier.
  const cadreNeuf = frais.bottins
    .replace("Les bottins", "Les bottins de Rhode")
    .replace(/data-wm-empreinte="[a-f0-9]+"/, 'data-wm-empreinte="0123456789ab"');
  const r = await ouvrir(nav, { servi: { bottins: cadreNeuf } });
  const b3 = await r.evaluate(regarderLesBottins);
  ok(
    "un cadre changé remplace la colonne, et elle se remplit quand même",
    JSON.stringify(await r.evaluate(() => globalThis.__remplaces)) ===
        JSON.stringify(["bottins"]) &&
      b3.listes.prenoms.length === TOUS.length && b3.onglets.length === 5,
    {
      remplaces: await r.evaluate(() => globalThis.__remplaces),
      prenoms: b3.listes.prenoms.length,
    },
  );
  await r.close();
}
{
  //  UN FICHIER ABÎMÉ NE DOIT RIEN EFFACER. Des bottins remplacés par
  //  « undefined » seraient pires que pas de mise à jour du tout.
  const q = await ouvrir(nav, { servi: { bottins: null } });
  const b = await q.evaluate(regarderLesBottins);
  ok(
    "et des bottins abîmés laissent la colonne tranquille",
    b.sections.length === 5,
    { sections: b.sections.length },
  );
  await q.close();
}

// ════════════════════════════════════════════════════════════════════
//  4 · LA CARTE
// ════════════════════════════════════════════════════════════════════
console.log("\n── la carte ──");
{
  const vu = await p.evaluate(regarder);
  const rangee = (haut) => vu.cartes.filter((c) => Math.abs(c.haut - haut) < 2);
  const premiere = rangee(vu.cartes[0].haut);

  ok(
    `${premiere.length} cartes sur la première rangée à 1440 px`,
    premiere.length === 4,
    premiere.map((c) => c.nom),
  );
  //  MÊME LARGEUR ET MÊME HAUTEUR. Des cartes qui ne se ressemblent
  //  pas se lisent une par une au lieu de se comparer.
  ok(
    "elles font toutes la même largeur et la même hauteur",
    new Set(premiere.map((c) => c.largeur)).size === 1 &&
      new Set(premiere.map((c) => c.hauteur)).size === 1,
    premiere.map((c) => [c.nom, c.largeur, c.hauteur]),
  );
  //  LES FAITS SONT COLLÉS EN BAS, l'espace est au-dessus. Le
  //  caractère d'Ana fait trois lignes et celui de Bo un seul mot :
  //  sans `margin-top: auto`, leurs trois faits ne tomberaient pas à
  //  la même ligne.
  ok(
    "et leurs trois faits tombent à la même ligne malgré des textes inégaux",
    new Set(premiere.map((c) => c.faits)).size === 1,
    premiere.map((c) => [c.nom, c.faits]),
  );

  //  LE PIED, C'EST LES BOUTONS, depuis que le faceclaim est monté en
  //  surtitre : le filet les sépare des faits.
  //
  //  SAUF SUR UNE CARTE SANS BOUTON, et il y en a une : Hana Toriyama
  //  n'a pas de compte de forum dans le décor d'essai (`profil` vide).
  //  Les deux boutons sont APPARIÉS par le compte qui a ouvert le sujet
  //  — décision du 1er décembre —, donc sans compte, rien à apparier.
  //
  //  CE CAS N'EXISTE PAS EN BASE : `joueur.forum_user_id` est `not
  //  null`, et `repertoire()` le rend toujours. Mais le décor le porte
  //  depuis le 12 novembre pour éprouver le groupe inconnu, et c'est
  //  bien qu'il montre aussi ce que l'appariement ne peut pas faire.
  const avecCompte = vu.cartes.filter((c) => c.nom !== "Hana Toriyama");
  ok(
    "le filet ouvre le pied de chaque carte qui a des boutons",
    avecCompte.every((c) =>
      c.filet !== null && c.filet.epais === "1px" && c.filet.sur === "liens"
    ),
    avecCompte.filter((c) => c.filet === null || c.filet.sur !== "liens")
      .map((c) => [c.nom, c.filet]),
  );
  ok(
    "et une carte sans compte n'a ni bouton ni filet — rien à apparier",
    vu.cartes.find((c) => c.nom === "Hana Toriyama")?.filet === null,
    vu.cartes.find((c) => c.nom === "Hana Toriyama"),
  );

  //  ── CE QUE LA CARTE MET EN AVANT ─────────────────────────────
  //
  //  « Mets l'avatar à la place du métier et mets le métier comme les
  //  autres champs. » Le surtitre est le faceclaim, et le métier est
  //  le premier des cinq faits. Les deux se vérifient ensemble :
  //  intervertis, chacun pris seul passerait.
  const ana = vu.cartes.find((c) => c.nom === "Ana Vasquez");
  ok(
    "le surtitre est le faceclaim, et le métier est un fait parmi les autres",
    ana.surtitre === "Jessica Henwick" &&
      JSON.stringify(ana.faits2[0]) === JSON.stringify(["Métier", "Fleuriste"]) &&
      ana.faits2.map(([k]) => k).join(",") === "Métier,Âge,Statut,Vit à,De",
    { surtitre: ana.surtitre, faits: ana.faits2 },
  );
  //  Maître du Jeu n'a pas de faceclaim dans la vraie page, et Gil
  //  n'en a pas ici : pas de surtitre inventé.
  ok(
    "une carte sans faceclaim n'a pas de surtitre vide",
    vu.cartes.find((c) => c.nom === "Gil Abadie").surtitre === null,
    vu.cartes.map((c) => [c.nom, c.surtitre]),
  );

  //  ── LE NOM MÈNE AU COMPTE ────────────────────────────────────
  ok(
    "le nom mène au compte, et reste un titre quand l'adresse manque",
    vu.cartes.every((c) => {
      const g = TOUS.find((x) => x[0] === c.nom);
      return c.versCompte === (g[12] === "" ? null : g[12]);
    }),
    vu.cartes.filter((c) => {
      const g = TOUS.find((x) => x[0] === c.nom);
      return c.versCompte !== (g[12] === "" ? null : g[12]);
    }).map((c) => [c.nom, c.versCompte]),
  );
  ok(
    "et il n'en prend pas l'air au repos",
    vu.cartes.every((c) => c.nomSouligne === null || c.nomSouligne === "none"),
    [...new Set(vu.cartes.map((c) => c.nomSouligne))],
  );

  //  LA DESCRIPTION A QUITTÉ LA CARTE — « la description que tu
  //  rajoutes en dessous, elle est inutile », 13 novembre — MAIS PAS
  //  LA RECHERCHE : chercher un trait de caractère doit continuer de
  //  trouver qui le porte, et c'est le genre de chose qu'on casse en
  //  retirant un affichage.
  ok(
    "la description ne s'affiche plus sur les cartes",
    vu.cartes.every((c) => c.caractere === false),
    vu.cartes.filter((c) => c.caractere).map((c) => c.nom),
  );

  //  ── L'AVATAR EST UN CARRÉ, ET TOUS LE MÊME ───────────────────
  //
  //  « réduit la hauteur des avatars pour un format carré, image
  //  centrée » — 4 décembre. Ça REMPLACE la règle du 12 novembre
  //  (« qu'il garde ses proportions et ne soit pas coupé »), que cet
  //  essai tenait jusqu'ici : une hauteur libre donnait des rangées
  //  dont les noms ne tombaient jamais en face, et on descendait une
  //  page pour voir trois personnages.
  //
  //  CE QUI EST MESURÉ, ET QUI NE PEUT PAS L'ÊTRE DANS LA FEUILLE :
  //  que le cadre soit VRAIMENT carré une fois rendu, et que TOUTES
  //  les cartes aient la même hauteur d'image — y compris celle qui
  //  n'en a pas, dont le cadre vide cassait la rangée en 3 / 4.
  ok(
    "l'avatar est un carré, rempli et centré",
    vu.cartes.every((c) =>
      c.cadre.image === null ||
      (c.cadre.image.largeur === c.cadre.large &&
        Math.abs(c.cadre.image.largeur - c.cadre.image.hauteur) <= 1)
    ),
    vu.cartes.filter((c) =>
      c.cadre.image !== null &&
      (c.cadre.image.largeur !== c.cadre.large ||
        Math.abs(c.cadre.image.largeur - c.cadre.image.hauteur) > 1)
    ).map((c) => [c.nom, c.cadre]),
  );

  //  LA MÊME HAUTEUR PARTOUT : c'est tout l'intérêt du carré, et
  //  c'est ce qui se perd en silence si quelqu'un remet une hauteur
  //  libre sur un seul des deux sélecteurs (l'image et le cadre
  //  vide).
  {
    const hauteurs = [
      ...new Set(
        vu.cartes.map((c) => Math.round(c.cadre.image?.hauteur ?? c.cadre.hauteurVide ?? -1))
          .filter((h) => h > 0),
      ),
    ];
    ok(
      "toutes les cartes ont la même hauteur d'image",
      hauteurs.length === 1,
      hauteurs.join(", ") + " px",
    );
  }

  ok(
    "la pastille de clan est DANS l'image, en haut à droite",
    ana.pastille.dedans && ana.pastille.haut === 8 && ana.pastille.droite === 8,
    ana.pastille,
  );
  ok(
    "le portrait mort laisse un cadre vide, pas une image cassée",
    vu.cartes.find((c) => c.nom === "Dalia Okonkwo").vide === true,
    vu.cartes.map((c) => [c.nom, c.portrait, c.vide]),
  );
  ok(
    "une carte sans avatar n'a pas de balise image du tout",
    vu.cartes.find((c) => c.nom === "Hana Toriyama").portrait === false,
    vu.cartes.map((c) => [c.nom, c.portrait]),
  );
  //  ON NE CLIQUE PAS DANS LE VIDE : un sujet manquant n'a pas de
  //  bouton, il n'a pas un bouton mort.
  ok(
    "un lien manquant n'affiche pas de bouton",
    JSON.stringify(vu.cartes.find((c) => c.nom === "Bo Ferrand").liens) ===
        JSON.stringify(["Présentation"]) &&
      JSON.stringify(vu.cartes.find((c) => c.nom === "Cy Nakamura").liens) ===
        JSON.stringify(["Liens"]),
    vu.cartes.map((c) => [c.nom, c.liens]),
  );
}

// ════════════════════════════════════════════════════════════════════
//  5 · LES LARGEURS
// ════════════════════════════════════════════════════════════════════
console.log("\n── les largeurs ──");
//  QUATRE COLONNES SONT ÉCRITES, PAS DÉDUITES — « mets aussi 4
//  personnages par colonne », puis « peut-être qu'avec 5 personnages
//  par colonne, c'est mieux ? », puis, le 3 décembre : « fais les
//  cards plus larges, mets les par 4 colonnes plutôt que 5
//  finalement ». Mesuré sur /h16 avant la reprise : 880 px de
//  colonne, cinq pistes de 163 — plus étroites que le portrait
//  qu'elles portent.
//
//  Les paliers en dessous sont des largeurs de PAGE : sous 900 px la
//  colonne des bottins repasse au-dessus du corps et rend ses 252 px,
//  ce qui explique que trois colonnes tiennent encore à 900 alors
//  qu'elles seraient à l'étroit à 1 000.
for (
  const [largeur, attendu] of [[1440, 4], [1280, 4], [1100, 3], [900, 3], [800, 2], [390, 1]]
) {
  await p.setViewportSize({ width: largeur, height: 1000 });
  await p.waitForTimeout(120);
  const vu = await p.evaluate(() => {
    const cartes = Array.from(document.querySelectorAll(".wm-repertoire__carte"));
    const haut = Math.round(cartes[0].getBoundingClientRect().top);
    return {
      rangee: cartes.filter((c) => Math.abs(c.getBoundingClientRect().top - haut) < 2).length,
      //  RIEN NE DÉBORDE : un débordement horizontal fait glisser la
      //  page entière sous le doigt.
      trop: Array.from(document.querySelectorAll("#modernbb *"))
        .filter((e) =>
          e.getBoundingClientRect().right > document.documentElement.clientWidth + 1
        )
        .map((e) => e.className).slice(0, 3),
    };
  });
  ok(`à ${largeur} px, ${vu.rangee} carte(s) par rangée`, vu.rangee === attendu, vu);
  ok(`à ${largeur} px, rien ne déborde`, vu.trop.length === 0, vu.trop);
}
await p.setViewportSize({ width: 1440, height: 1000 });

// ════════════════════════════════════════════════════════════════════
//  6 · LA PAGE VIDE
// ════════════════════════════════════════════════════════════════════
//  C'est l'état du fichier livré, et il ne doit pas ressembler à une
//  panne : la page dit qu'elle attend des fiches, et la barre ne se
//  pose pas au-dessus de rien.
console.log("\n── la page sans personne ──");
{
  //  ON LA GÉNÈRE, on ne lit pas la page livrée : celle-ci porte depuis
  //  le 12 novembre cinq comptes d'essai, et un contrôle qui dépendrait
  //  de son contenu rougirait le jour où on la remplit pour de bon.
  writeFileSync(`${DOSSIER}/vide.json`, JSON.stringify({ ...ESSAI, personnages: [] }), "utf8");
  const g = await new Deno.Command("python3", {
    args: [
      `${R}outils/repertoire.py`,
      "--donnees",
      `${DOSSIER}/vide.json`,
      "--sortie",
      `${DOSSIER}/vide.html`,
    ],
    stdout: "piped",
    stderr: "piped",
  }).output();
  ok("l'outil accepte une liste vide", g.success);
  const vide = readFileSync(`${DOSSIER}/vide.html`, "utf8");
  //  ── CE CONTRÔLE A CHANGÉ DE SENS LE 1er DÉCEMBRE ──────────────
  //
  //  La page collée n'a PLUS de cartes du tout : elles viennent de la
  //  base (0083). Une liste de données vide ne change donc plus rien à
  //  la page — et le `wm-repertoire__rien` qu'elle portait est parti
  //  avec `carte()`. Il disait « les personnages validés s'écrivent
  //  dans data/repertoire.json », ce qui n'est plus vrai, et il
  //  parlait au développeur sur une page que lisent les joueurs.
  //
  //  CE QUI SE GARDE, ET C'EST PLUS FORT : la page porte TOUJOURS sa
  //  grille et son mot d'attente, même avec zéro personnage dans
  //  `data/`. C'est ce qui fait qu'elle n'est jamais blanche, et c'est
  //  le seul garde-fou qui reste contre une page muette.
  ok(
    "la page porte sa grille même sans personne dans data/",
    /data-wm-repertoire\b/.test(vide),
  );
  ok(
    "et elle dit qu'elle charge, plutôt que de rester vide",
    /data-wm-repertoire-etat="charge"/.test(vide) && /se chargent/.test(vide),
  );
  //  ET PLUS AUCUNE CARTE ÉCRITE EN DUR : c'est ce qui dirait que le
  //  générateur s'est remis à en poser.
  ok(
    "et plus aucune carte n'est écrite dans la page",
    !/wm-repertoire__carte/.test(vide),
  );
}

// ── le bottin des métiers se lit sur une colonne étroite ───────────
//
//  « Pour le bottin, la lisibilité des infos qui passent à la ligne
//  suivante. » — 4 décembre. Deux défauts, et le premier ne venait
//  pas du bottin : `08-annexes.css` justifie tout `<p>` d'une annexe,
//  et dans 252 px un nom de deux lignes devient « Le⎵⎵⎵Garage⎵⎵⎵des /
//  Dunes ». Le second est à lui : le genre du lieu était tronqué à la
//  place disponible — « GARAGE MÉCA… ».
{
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll(".wm-bottins .wm-onglet"))
      .find((x) => /m[ée]tier/i.test(x.textContent ?? ""));
    b?.click();
  });
  await p.waitForTimeout(150);
  const lisible = await p.evaluate(() => {
    const noms = Array.from(document.querySelectorAll(".wm-bottin__lieu-nom"));
    const genres = Array.from(document.querySelectorAll(".wm-bottin__genre"));
    return {
      noms: noms.length,
      justifies: noms.filter((n) => getComputedStyle(n).textAlign === "justify")
        .map((n) => n.firstChild?.textContent?.trim()),
      //  UN GENRE COUPÉ se reconnaît à sa boîte plus étroite que son
      //  contenu — c'est ce que fait `text-overflow: ellipsis`, et
      //  aucune propriété ne dit « j'ai tronqué ».
      coupes: genres.filter((g) => g.scrollWidth > g.clientWidth + 1)
        .map((g) => g.textContent?.trim()),
    };
  });
  ok(
    "aucun nom de lieu n'est justifié dans la colonne étroite",
    lisible.noms > 20 && lisible.justifies.length === 0,
    lisible,
  );
  ok(
    "et aucun genre de lieu n'est tronqué",
    lisible.coupes.length === 0,
    lisible.coupes,
  );
}

// ── LES ONGLETS DES BOTTINS NE DEVIENNENT PAS CRÈME SUR CRÈME ─────
//
//  « Je trouve que les bottins ne sont pas assez visible, c'est pas
//  clair. » — 4 décembre. En photographiant la colonne ce jour-là,
//  l'onglet survolé est sorti EN CRÈME AVEC DU TEXTE CRÈME : mesuré
//  `rgb(255, 251, 247)` sur `rgb(243, 225, 210)`, contraste **1,24**.
//
//  LE PIÈGE EST ENCORE CELUI DE LA SPÉCIFICITÉ, pour la sixième fois.
//  `13-composants.css` écrit
//  `#modernbb button.wm-onglet:not(.wm-onglet--actif):hover` — un id,
//  trois classes et UN TYPE — et la règle des bottins n'avait qu'un
//  id et trois classes.
//
//  CE QU'ON MESURE, ET CE QU'ON NE PEUT PAS MESURER. La colonne est
//  sombre par un DÉGRADÉ posé sur `.wm-annexe` : aucun ancêtre n'a de
//  `background-color` sombre, donc remonter les fonds ne donne rien de
//  juste. On ne mesure donc QUE les onglets qui peignent leur propre
//  fond opaque — ce sont les seuls qui peuvent se retourner contre
//  leur texte, et c'est exactement le cas qui s'est produit. Le reste
//  est déjà tenu par la passe de contraste.
{
  const lire = async () =>
    await p.evaluate(() => {
      const lum = (c) => {
        const [r, v, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
        const f = (x) => {
          const s = x / 255;
          return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(r) + 0.7152 * f(v) + 0.0722 * f(b);
      };
      return Array.from(document.querySelectorAll(".wm-bottins .wm-onglet"))
        .map((o) => {
          const s = getComputedStyle(o);
          const fond = s.backgroundColor;
          //  TRANSPARENT OU PRESQUE : l'onglet laisse voir la colonne,
          //  et ce n'est pas lui qui décide du contraste.
          const alpha = /rgba?\([^)]*,\s*([\d.]+)\)/.exec(fond);
          const opaque = alpha === null || Number(alpha[1]) > 0.9;
          if (!opaque) return null;
          const [x, y] = [lum(s.color), lum(fond)].sort((m, n) => n - m);
          return {
            mot: o.textContent.trim(),
            fond,
            texte: s.color,
            c: +((x + 0.05) / (y + 0.05)).toFixed(2),
          };
        })
        .filter((x) => x !== null);
    });

  const repos = await lire();
  ok(
    "au repos, aucun onglet opaque n'est crème sur crème",
    repos.every((o) => o.c >= 4.5),
    repos.filter((o) => o.c < 4.5)
      .map((o) => `${o.mot} ${o.c} (${o.texte} sur ${o.fond})`).join(" · "),
  );

  //  AU SURVOL, et c'est l'état où le défaut s'est produit. On survole
  //  chaque onglet par sa POSITION dans la barre : « Noms » est
  //  contenu dans « Prénoms », donc chercher par le texte en attrape
  //  deux.
  const combien = await p.locator(".wm-bottins .wm-onglet").count();
  const survol = [];
  for (let i = 0; i < combien; i++) {
    await p.locator(".wm-bottins .wm-onglet").nth(i).hover();
    await p.waitForTimeout(50);
    survol.push(...(await lire()).filter((o) => o.c < 4.5));
  }
  ok(
    "et au survol non plus",
    survol.length === 0,
    survol.map((o) => `${o.mot} ${o.c} (${o.texte} sur ${o.fond})`).join(" · "),
  );
}

// ── photo ───────────────────────────────────────────────────────────
if (Deno.args.includes("--photo")) {
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate(
      (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
      theme,
    );
    await p.evaluate(() => document.activeElement?.blur());
    await p.waitForTimeout(100);
    await p.screenshot({ path: `${R}repertoire-${theme}.png`, fullPage: false });
  }
  console.log("photos : repertoire-<thème>.png");
  //  ── LE BOTTIN DES MÉTIERS, DE PRÈS ──────────────────────────────
  //
  //  « Pour le bottin, la lisibilité des infos qui passent à la ligne
  //  suivante » — 4 décembre. On ouvre l'onglet et on photographie la
  //  colonne seule : sur la capture entière, les bottins font 252 px
  //  de large sur 1 400, et on ne voit rien de ce qui s'y coupe.
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll(".wm-bottins .wm-onglet"))
      .find((x) => /m[ée]tier/i.test(x.textContent ?? ""));
    b?.click();
  });
  await p.waitForTimeout(150);
  for (const theme of ["clair", "sombre"]) {
    await p.evaluate((t) => document.body.classList.toggle("wm-sombre", t === "sombre"), theme);
    await p.waitForTimeout(100);
    const col = await p.$(".wm-bottins");
    if (col !== null) {
      await col.screenshot({ path: `${R}apercu-bottin-metiers-${theme}.png` });
      console.log(`photo : apercu-bottin-metiers-${theme}.png`);
    }
  }
}

await p.close();
await nav.close();
await Deno.remove(DOSSIER, { recursive: true });

console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
