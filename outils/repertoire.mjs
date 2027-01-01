// ════════════════════════════════════════════════════════════════════
//  outils/repertoire.mjs — le répertoire des personnages, dans un vrai
//  navigateur.
//
//  COUVRE : src/adaptateurs/navigateur/module-repertoire.ts
//           src/adaptateurs/navigateur/module-bottins.ts
//           src/adaptateurs/navigateur/bottin-du-forum.ts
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
    //  UN SUR QUATRE N'A QUE SA VILLE, comme tous ceux d'avant la 0139 ;
    //  et les numéros se répètent, pour qu'il y ait des colocations.
    typeDeLogement: i % 4 === 3 ? "" : ["Maison", "Appartement", "Caravane"][i % 3],
    numeroDeLogement: i % 4 === 3 ? null : 1 + (i % 7),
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
  typeDeLogement: p.typeDeLogement ?? null,
  numeroDeLogement: p.numeroDeLogement ?? null,
}));

/*  LES VISAGES RETENUS, tels que `visages_retenus()` les rend. Finn Cole
    est aussi dans `data/reservations-avatars.json`, le vrai fichier que
    le harnais sert : une seule ligne doit sortir. */
const RETENUS = [
  {
    faceclaim: "Barry Keoghan",
    personnage: "Lou Ferreri",
    jusquAu: "2026-12-30T10:00:00+00:00",
  },
  { faceclaim: "Finn Cole", personnage: "Ilan Morel", jusquAu: null },
];
const GARDES = JSON.parse(readFileSync(`${R}data/reservations-avatars.json`, "utf8"))
  .reservations;

/*  LA POLICE, LES CASERNES ET LES RANGERS (0212) : deux villes, une place
    de responsable et un poste ouvert. */
const PROTECTION = [
  ["pyrite:police:sherif", "Pyrite · Le bureau du shérif", "Shérif", false],
  ["pyrite:police:adjoints", "Pyrite · Le bureau du shérif", "Adjoints", true],
  ["suerebe:police:chef", "Suerebe · Les Veilleurs", "Chef des Veilleurs", false],
].map(([cle, groupe, titre, plusieurs]) => ({
  cle: `protection:${cle}`,
  famille: "protection",
  groupe,
  titre,
  sousTitre: "",
  pnj: false,
  plusieurs,
  tenus: [],
}));

/*  LE BOTTIN DES RÔLES (0201), dans la forme de `les_roles()` relevée
    contre PostgreSQL : une place réservée, une jouée, une de PNJ, et un
    rôle à plusieurs. Et un visage réservé depuis le coin du staff. */
const ROLES = [
  {
    cle: "champion:eau",
    famille: "champion",
    groupe: "Palier 1",
    titre: "Arène Eau",
    sousTitre: "Port-Amarée",
    pnj: false,
    plusieurs: false,
    tenus: [{ id: 1, etat: "reserve", qui: "Plumtys", compte: null }],
  },
  {
    cle: "ombre:boss",
    famille: "ombre",
    groupe: "Boss",
    titre: "Boss",
    sousTitre: "Identité inconnue",
    pnj: true,
    plusieurs: false,
    tenus: [],
  },
  {
    cle: "ombre:admin-premier",
    famille: "ombre",
    groupe: "Admins",
    titre: "Admin Premier",
    sousTitre: "",
    pnj: false,
    plusieurs: false,
    tenus: [{ id: 2, etat: "joue", qui: "Nora Vasseur", compte: 12 }],
  },
  {
    cle: "ombre:sbires",
    famille: "ombre",
    groupe: "Sbires",
    titre: "Sbires",
    sousTitre: "",
    pnj: false,
    plusieurs: true,
    tenus: [{ id: 3, etat: "joue", qui: "Zed", compte: null }],
  },
];
const NOMS_RESERVES = [
  { sorte: "prenom", nom: "lune", pour: "ekko", jusquAu: "2027-01-05T10:00:00Z" },
  { sorte: "famille", nom: "Dalziel", pour: "ana", jusquAu: "2027-01-05T10:00:00Z" },
];
const RESERVES = [{ faceclaim: "Paul Mescal", pour: "lune", jusquAu: "2027-01-05T10:00:00Z" }];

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
    page = "personnages",
    retenus = RETENUS,
    roles = ROLES,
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
          //  RANGÉ N'EST PAS REMPLACÉ : `module-bottins` déplace la grille
          //  dans sa page, le nœud reste le même et reste dans le document.
          if (n.nodeType !== 1 || n.isConnected) continue;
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
    if (u.split("#")[0] === "https://exemple.test/repertoire") {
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
    if (/\/rpc\/les_roles$/.test(u)) {
      return roles === null
        ? r.fulfill({ status: 503, body: "" })
        : rendre("application/json", JSON.stringify(roles));
    }
    if (/\/rpc\/noms_reserves$/.test(u)) {
      return rendre("application/json", JSON.stringify(NOMS_RESERVES));
    }
    if (/\/rpc\/visages_reserves$/.test(u)) {
      return rendre("application/json", JSON.stringify(RESERVES));
    }
    if (/\/rpc\/visages_retenus$/.test(u)) {
      return retenus === null
        ? r.fulfill({ status: 503, body: "" })
        : rendre("application/json", JSON.stringify(retenus));
    }
    const servi_tel_quel = /\/data\/(logements|reservations-avatars)\.json$/.exec(u);
    if (servi_tel_quel !== null) {
      return rendre("application/json", lire(`data/${servi_tel_quel[1]}.json`));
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

  await p.goto(`https://exemple.test/repertoire${page === "" ? "" : `#${page}`}`, {
    waitUntil: "domcontentloaded",
  });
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

/** Le menu de gauche, et la page de bottin ouverte.
 *
 *  ON NE LIT QUE CE QUI SE VOIT : `hidden` ne cache pas un élément en
 *  `display: flex`, et c'est la faute classique. */
const regarderLesBottins = () => {
  const vu = (e) => e !== null && e.getBoundingClientRect().height > 0;
  const mot = (e) => (e?.textContent ?? "").trim();
  const dans = (e, s) => Array.from(e.querySelectorAll(s)).filter(vu);
  const pages = Array.from(document.querySelectorAll(".wm-bottin-page"));
  const page = pages.find(vu) ?? null;
  const rang = (l) => ({
    quoi: mot(l.querySelector(".wm-bottin-rang__quoi")),
    qui: mot(l.querySelector(".wm-bottin-rang__qui")),
    pastille: mot(l.querySelector(".wm-bottin-pastille")),
    lien: l.querySelector("a")?.getAttribute("href") ?? null,
  });
  return {
    menu: dans(document, ".wm-bottins__entree").map((a) => ({
      mot: mot(a.firstElementChild),
      n: mot(a.querySelector(".wm-bottins__combien")),
      ouvert: a.getAttribute("aria-current") === "page",
      vers: a.getAttribute("href"),
    })),
    pages: pages.length,
    ouvertes: pages.filter(vu).map((x) => x.dataset.wmBottin),
    dit: mot(page?.querySelector(".wm-bottin-dit") ?? null),
    rangs: page === null ? [] : dans(page, ".wm-bottin-rang").map(rang),
    reponses: page === null ? [] : dans(page, ".wm-bottin-reponse").map((l) => ({
      ou: mot(l.querySelector(".wm-bottin-reponse__ou")),
      ...rang(l),
    })),
    lettres: page === null ? [] : dans(page, ".wm-bottin-lettre__titre").map(mot),
    villes: page === null ? [] : dans(page, ".wm-bottin-ville").map((v) => ({
      nom: mot(v.querySelector(".wm-bottin-ville__nom")),
      //  UNE CARTE ROGNÉE PAR LE CADRE (31 décembre) : son bas passe
      //  sous le bord de la ville, qui est en `overflow: hidden`.
      rognes: dans(v, ".wm-bottin-lieu").filter((l) =>
        l.getBoundingClientRect().height > 0 &&
        l.getBoundingClientRect().bottom > v.getBoundingClientRect().bottom - 2
      ).length,
      vides: mot(v.querySelector(".wm-bottin-vides")),
      lieux: dans(v, ".wm-bottin-lieu").map((l) => ({
        nom: mot(l.querySelector(".wm-bottin-lieu__nom")),
        combien: mot(l.querySelector(".wm-bottin-lieu__combien")),
        gens: dans(l, ".wm-bottin-rang").map((x) => [
          mot(x.querySelector(".wm-bottin-rang__quoi")),
          mot(x.querySelector(".wm-bottin-rang__qui")),
        ]),
      })),
    })),
    quartiers: page === null ? [] : dans(page, ".wm-bottin-quartier").map((q) => ({
      nom: mot(q.querySelector(".wm-bottin-quartier__nom")),
      combien: mot(q.querySelector(".wm-bottin-quartier__combien")),
      rues: dans(q, ".wm-bottin-rue").map((x) => ({
        type: mot(x.querySelector(".wm-bottin-rue__type")),
        libre: mot(x.querySelector(".wm-bottin-rue__libre")),
        portes: dans(x, ".wm-bottin-porte").map((y) => [
          y.dataset.numero ?? mot(y.querySelector(".wm-bottin-plaque")),
          dans(y, ".wm-bottin-habitant .wm-bottin-rang__quoi").map(mot),
        ]),
      })),
    })),
    demande: page?.querySelector(".wm-bottin-demande a")?.getAttribute("href") ?? null,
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
    b.menu.length === 0 && b.pages === 0 &&
      motDesBottins !== null && /se chargent/i.test(motDesBottins.mot) &&
      motDesBottins.vu === true && motDesBottins.poli === "polite",
    { menu: b.menu.length, etat: motDesBottins },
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

//  LE GROUPE SE CHOISIT SUR SON EMBLÈME depuis le 26 décembre ; le menu
//  reste derrière, et c'est lui que « Tout afficher » vide.
await p.click(".wm-repertoire__choix.wm-groupe--doux");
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
  //  UNE PAGE À PART, sans adresse de bottin : c'est par là qu'on arrive
  //  depuis le menu du forum.
  const b = await ouvrir(nav, { page: "" });
  const lireB = () => b.evaluate(regarderLesBottins);
  const aller = async (cle) => {
    //  Au téléphone, les bottins sont dans le tiroir de la barre du bas.
    const tiroir = b.locator('[data-wm-bas="sommaire"]');
    if (await tiroir.isVisible()) {
      await tiroir.click();
      await b.waitForTimeout(260);
    }
    await b.click(`.wm-bottins__entree[href="#${cle}"]`);
    await b.waitForTimeout(80);
    return await lireB();
  };
  const taper = async (texte) => {
    await b.fill(".wm-bottin-page:not([hidden]) .wm-bottin-champ__saisie", texte);
    await b.waitForTimeout(40);
    return await lireB();
  };
  const presser = async (mot) => {
    await b.locator(".wm-bottin-page:not([hidden]) .wm-bottin-choix__bouton")
      .getByText(mot, { exact: true }).click();
    return await lireB();
  };

  let vu = await lireB();
  ok(
    "neuf onglets à gauche, « Tout chercher » ouvert en arrivant",
    vu.menu.map((m) => m.mot).join(",") ===
        "Tout chercher,Personnages,Faceclaims,Noms,Prénoms,Métiers,Habitations,Multicomptes," +
          "Les rôles" &&
      vu.menu.filter((m) => m.ouvert).map((m) => m.mot).join() === "Tout chercher" &&
      vu.ouvertes.join() === "tout-chercher",
    vu.menu,
  );
  ok(
    "et le menu compte les personnages",
    vu.menu[1].n === String(TOUS.length) && vu.menu[4].n === String(TOUS.length + 1),
    vu.menu,
  );

  vu = await taper("nakamura");
  ok(
    "la recherche complète trouve la même personne dans plusieurs bottins",
    ["Faceclaims", "Noms", "Prénoms", "Métiers", "Habitations"].every((m) =>
      vu.reponses.some((x) => x.ou === m)
    ) && vu.reponses.every((x) => /nakamura|\bCy\b/i.test(`${x.quoi} ${x.qui}`)),
    vu.reponses,
  );
  vu = await taper("<b>zzz</b>");
  ok(
    "et quand rien ne répond, elle dit que c'est libre, texte tapé compris",
    vu.reponses.length === 0 &&
      vu.dit === "« <b>zzz</b> » n'est dans aucune liste. C'est libre.",
    vu.dit,
  );

  // ── les faceclaims ───────────────────────────────────────────────
  vu = await aller("faceclaims");
  const cle = (x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const attendus = new Set([
    ...TOUS.map((g) => g[7]).filter((x) => x !== ""),
    ...RETENUS.map((x) => x.faceclaim),
    ...GARDES.map((x) => x.faceclaim),
    ...RESERVES.map((x) => x.faceclaim),
  ].map(cle));
  ok(
    "chaque visage a une ligne et une seule, qu'il soit joué, en cours ou réservé",
    vu.rangs.length === attendus.size && new Set(vu.rangs.map((x) => cle(x.quoi))).size ===
        attendus.size,
    { vus: vu.rangs.length, attendus: attendus.size },
  );
  const visage = (nom) => vu.rangs.find((x) => x.quoi === nom);
  ok(
    "UNE PRÉSENTATION POSTÉE EST « EN COURS », avec sa date de fin",
    visage("Barry Keoghan")?.pastille === "En cours" &&
      visage("Barry Keoghan")?.qui === "Lou Ferreri · jusqu'au 30 décembre",
    visage("Barry Keoghan"),
  );
  ok(
    "réservé sur PRD puis posté : « En cours », avec le personnage et sans le pseudo",
    visage("Finn Cole")?.pastille === "En cours" &&
      visage("Finn Cole")?.qui === "Ilan Morel",
    visage("Finn Cole"),
  );
  ok(
    "un visage joué l'emporte sur sa réservation, et mène au compte",
    visage("Timothée Chalamet")?.pastille === "Joué" &&
      visage("Timothée Chalamet")?.lien === "/u14",
    visage("Timothée Chalamet"),
  );
  ok(
    "les lettres sont dans l'ordre",
    vu.lettres.length > 5 && vu.lettres.join() === [...vu.lettres].sort().join(),
    vu.lettres,
  );
  vu = await presser("En cours");
  ok("le filtre ne garde que son état", vu.rangs.length === 2, vu.rangs);
  vu = await taper("chalamet");
  ok(
    "UN VISAGE CACHÉ PAR LE FILTRE N'EST PAS DIT LIBRE",
    vu.rangs.length === 0 && !/libre/i.test(vu.dit),
    vu.dit,
  );
  await presser("Tous");
  vu = await taper("dev patel");
  ok("un visage que personne n'a est libre", /C'est libre/.test(vu.dit), vu.dit);

  // ── les noms ─────────────────────────────────────────────────────
  vu = await aller("prenoms");
  ok(
    "le bottin des prénoms a tout le monde",
    vu.rangs.length === TOUS.length + 1 &&
      vu.rangs.filter((x) => x.pastille !== "Réservé").every((x) => x.qui.startsWith(x.quoi)),
    vu.rangs.length,
  );
  ok(
    "UN PRÉNOM GARDÉ PAR LE STAFF EST « RÉSERVÉ »",
    vu.rangs.some((x) =>
      x.quoi === "Lune" && x.pastille === "Réservé" &&
      x.qui === "gardé pour ekko · jusqu'au 5 janvier"
    ),
    vu.rangs.filter((x) => x.pastille),
  );
  vu = await aller("noms");
  ok(
    "celui des noms saute ceux qui n'en ont pas",
    vu.rangs.length ===
      new Set(TOUS.map((g) => g[0].split(" ").slice(1).join(" ")).filter((x) => x !== ""))
          .size +
        1,
    vu.rangs.length,
  );

  // ── les métiers ──────────────────────────────────────────────────
  vu = await aller("metiers");
  //  LES ARÈNES S'AJOUTENT À LEUR VILLE, et deux villes n'ont qu'elles.
  const BRUT = JSON.parse(readFileSync(`${R}data/lieux.json`, "utf8"));
  const LIEUX_JSON = BRUT.villes.map((v) => ({
    ...v,
    nom: v.nom === "Phenacit" ? "Phénacit" : v.nom,
  }));
  for (const a of BRUT.arenes) {
    const la = LIEUX_JSON.find((v) => v.nom === a.nom);
    if (la === undefined) LIEUX_JSON.push(a);
    else la.lieux = [...la.lieux, ...a.lieux];
  }
  ok(
    "les villes du forum sont là, dans l'ordre du fichier",
    JSON.stringify(vu.villes.map((v) => v.nom)) ===
      JSON.stringify([...LIEUX_JSON.map((v) => v.nom), "Ailleurs"]),
    vu.villes.map((v) => v.nom),
  );
  ok(
    "chaque lieu est quelque part : tenu, ou dans « personne n'y travaille encore »",
    LIEUX_JSON.every((v, i) =>
      v.lieux.every((l) =>
        vu.villes[i].lieux.some((x) => x.nom === l.nom) !== vu.villes[i].vides.includes(l.nom)
      )
    ),
    vu.villes.map((v) => [v.nom, v.lieux.length, v.vides]),
  );
  const travail = new Map(
    ESSAI.personnages.map((x) => [x.nom, [x.metier, x.villeDuMetier, x.lieuDuMetier]]),
  );
  ok(
    "chacun est sous le lieu où il TRAVAILLE, pas où il habite, et personne ne manque",
    vu.villes.slice(0, -1).every((v) =>
      v.lieux.every((l) =>
        l.gens.every(([qui, metier]) =>
          JSON.stringify(travail.get(qui)) ===
            JSON.stringify([metier, v.nom === "Phénacit" ? "Phenacit" : v.nom, l.nom])
        )
      )
    ) && vu.villes.flatMap((v) => v.lieux.flatMap((l) => l.gens)).length === TOUS.length,
    vu.villes.map((v) => [v.nom, v.lieux.map((l) => [l.nom, l.gens.length])]),
  );
  ok(
    "AUCUNE CARTE N'EST ROGNÉE PAR LE BAS DE SA VILLE, même sans lieux vides dessous",
    vu.villes.every((v) => v.rognes === 0),
    vu.villes.filter((v) => v.rognes > 0).map((v) => v.nom),
  );
  vu = await presser("Pyrite");
  ok(
    "choisir une ville n'en montre qu'une",
    vu.villes.map((v) => v.nom).join() === "Pyrite",
    vu,
  );

  // ── les habitations ──────────────────────────────────────────────
  vu = await aller("habitations");
  const chez = (q, type, n) =>
    ESSAI.personnages.filter((x) =>
      x.lieu === q && x.typeDeLogement === type && String(x.numeroDeLogement) === n
    ).map((x) => x.nom).sort().join();
  const PLURIEL = { Maisons: "Maison", Appartements: "Appartement", Caravanes: "Caravane" };
  const portes = vu.quartiers.flatMap((q) =>
    q.rues.flatMap((x) => x.portes.map(([n, gens]) => ({ q: q.nom, type: x.type, n, gens })))
  );
  ok(
    "ville, type, numéro : chaque plaque porte ses habitants, tous et eux seuls",
    portes.filter((x) => x.n !== "").every((x) =>
      [...x.gens].sort().join() === chez(x.q, PLURIEL[x.type], x.n)
    ) && portes.flatMap((x) => x.gens).length === TOUS.length,
    portes,
  );
  ok(
    "il y a des colocations, et elles tiennent sous une seule plaque",
    portes.some((x) => x.n !== "" && x.gens.length > 1),
    portes.map((x) => x.gens.length),
  );
  ok(
    "qui n'a que sa ville est dans « Adresse à préciser »",
    portes.filter((x) => x.type === "Adresse à préciser").flatMap((x) => x.gens).length ===
      ESSAI.personnages.filter((x) => x.typeDeLogement === "").length,
    portes.filter((x) => x.n === ""),
  );
  ok(
    "le premier numéro libre n'est pris par personne",
    vu.quartiers.every((q) =>
      q.rues.filter((x) => x.libre !== "").every((x) =>
        !x.portes.some(([n]) => n === /\d+/.exec(x.libre)[0])
      )
    ),
    vu.quartiers.map((q) => q.rues.map((x) => [x.type, x.libre])),
  );
  ok(
    "un type qui manque se demande dans le sujet des demandes",
    vu.demande === "/t995-demandes",
    vu.demande,
  );
  vu = await presser("Caravanes");
  ok(
    "le filtre des logements ne garde que son type",
    vu.quartiers.length > 0 &&
      vu.quartiers.every((q) => q.rues.every((x) => x.type === "Caravanes")),
    vu.quartiers,
  );

  // ── les multicomptes ─────────────────────────────────────────────
  vu = await aller("multicomptes");
  const siens = new Map();
  for (const x of ESSAI.personnages) {
    if (x.pseudoDeLaJoueuse === "") continue;
    siens.set(x.pseudoDeLaJoueuse, [...(siens.get(x.pseudoDeLaJoueuse) ?? []), x.nom]);
  }
  const plusieurs = [...siens.values()].filter((l) => l.length > 1).flat();
  ok(
    "les multicomptes ne gardent que les pseudos déclarés, à deux personnages ou plus",
    JSON.stringify(vu.rangs.map((x) => x.quoi).sort()) === JSON.stringify(plusieurs.sort()),
    { vus: vu.rangs.length, attendus: plusieurs.length },
  );

  // ── l'adresse ────────────────────────────────────────────────────
  await b.goBack();
  await b.waitForTimeout(80);
  vu = await lireB();
  ok(
    "« Précédent » revient au bottin d'avant, et une seule page est ouverte",
    vu.ouvertes.join() === "habitations" &&
      vu.menu.filter((m) => m.ouvert).map((m) => m.vers).join() === "#habitations",
    vu.ouvertes,
  );

  // ── ce qui se lit, à toutes les largeurs, dans les deux thèmes ───
  const lisible = () => {
    const lum = (c) => {
      const [r, v, bl] = c.match(/[\d.]+/g).slice(0, 3).map(Number);
      const f = (x) => {
        const n = x / 255;
        return n <= 0.03928 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * f(r) + 0.7152 * f(v) + 0.0722 * f(bl);
    };
    const fond = (e) => {
      for (let x = e; x !== null; x = x.parentElement) {
        //  LA BANDE DU MENU EST PEINTE PAR `.wm-annexe`, en image de
        //  fond : `backgroundColor` ne la voit pas.
        if (x.matches(".wm-bottins")) {
          return getComputedStyle(x).getPropertyValue("--wm-fond-nuit");
        }
        const c = getComputedStyle(x).backgroundColor;
        const a = /rgba\([^)]*,\s*([\d.]+)\)/.exec(c);
        if (a === null || Number(a[1]) === 1) return c;
      }
      return getComputedStyle(document.documentElement).getPropertyValue("--wm-fond-douce");
    };
    const faibles = [];
    for (const e of document.querySelectorAll(".wm-bottins *, .wm-bottin-page *")) {
      const texte = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim() !== "");
      if (!texte || e.getBoundingClientRect().height === 0) continue;
      if (e.closest(".wm-bottin-page--personnages") !== null) continue;
      let f = fond(e);
      if (f.trim().startsWith("#")) {
        const h = f.trim().slice(1);
        f = `rgb(${[0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(",")})`;
      }
      const s = getComputedStyle(e);
      const [x, y] = [lum(s.color), lum(f)].sort((m, n) => n - m);
      const c = (x + 0.05) / (y + 0.05);
      if (c < 4.5) faibles.push(`${e.className} ${c.toFixed(2)} ${s.color} sur ${f}`);
    }
    return {
      faibles: [...new Set(faibles)],
      debordent: [...document.querySelectorAll("#modernbb *")].filter((e) => {
        const b = e.getBoundingClientRect();
        //  Ce qui défile au doigt depuis le 26 décembre : la barre, le
        //  sommaire, les choix et les portraits.
        if (
          e.closest(".wm-retour, .wm-annexe__sommaire, .wm-bottin-choix, .wm-bottin-gens") !==
            null
        ) return false;
        return b.width > 0 && b.right > document.documentElement.clientWidth + 1;
      }).map((e) => e.className).slice(0, 4),
      //  `08-annexes.css` JUSTIFIE TOUT PARAGRAPHE D'ANNEXE, et une
      //  liste justifiée est trouée — relevé le 4 décembre.
      justifies: [...document.querySelectorAll(".wm-bottin-page :is(p, h2, h3)")]
        .filter((e) => e.closest(".wm-bottin-page--personnages") === null)
        .filter((e) => getComputedStyle(e).textAlign === "justify")
        .map((e) => e.className),
      coupes: [...document.querySelectorAll(".wm-bottin-page span, .wm-bottin-page h3")]
        .filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0)
        .map((e) => e.textContent.trim()).slice(0, 4),
    };
  };
  const CLES = [
    "tout-chercher",
    "faceclaims",
    "noms",
    "metiers",
    "habitations",
    "multicomptes",
  ];
  for (const largeur of [1440, 1000, 390, 320]) {
    await b.setViewportSize({ width: largeur, height: 1000 });
    const defauts = [];
    for (const theme of ["clair", "sombre"]) {
      await b.evaluate(
        (t) => document.body.classList.toggle("wm-sombre", t === "sombre"),
        theme,
      );
      for (const c of CLES) {
        await aller(c);
        const l = await b.evaluate(lisible);
        for (const [quoi, liste] of Object.entries(l)) {
          if (liste.length > 0) defauts.push({ theme, page: c, quoi, liste });
        }
        if (Deno.args.includes("--photo") && (largeur === 1440 || largeur === 390)) {
          await b.screenshot({
            path: `${R}bottin-${c}-${largeur}-${theme}.png`,
            fullPage: true,
          });
        }
      }
    }
    ok(
      `à ${largeur} px, tout se lit et rien ne déborde, clair et sombre`,
      defauts.length === 0,
      defauts,
    );
  }
  await b.close();
}
{
  //  ── LE BOTTIN DES RÔLES (0201) ─────────────────────────────────
  const q = await ouvrir(nav, { page: "roles" });
  const vu = await q.evaluate(() => {
    const page = document.querySelector('.wm-bottin-page[data-wm-bottin="roles"]');
    const carte = (cle) => page?.querySelector(`[data-wm-role="${cle}"]`) ?? null;
    const mot = (e) => (e?.innerText ?? "").trim().replace(/\s+/g, " ");
    const rangs = Array.from(
      page?.querySelectorAll(".wm-roles__organigramme .wm-roles__rang") ?? [],
    );
    return {
      visible: page !== null && page.getBoundingClientRect().height > 0,
      familles: Array.from(page?.querySelectorAll(".wm-roles__titre") ?? []).map(mot),
      eau: mot(carte("champion:eau")),
      boss: mot(carte("ombre:boss")?.querySelector(".wm-bottin-pastille")),
      admin: carte("ombre:admin-premier")?.querySelector("a")?.getAttribute("href") ?? null,
      sbires: mot(carte("ombre:sbires")),
      rangs: rangs.map((r) => r.getAttribute("aria-label")),
      traits: rangs.slice(1).map((r) => getComputedStyle(r, "::before").content),
    };
  });
  ok(
    "LE BOTTIN DES RÔLES montre les champions et le Groupe Ombre",
    vu.visible && vu.familles.join() === "Les champions,Le Groupe Ombre",
    vu.familles,
  );
  ok(
    "une place réservée dit pour qui",
    vu.eau === "Arène Eau Port-Amarée Réservé pour Plumtys",
    vu.eau,
  );
  ok("le Boss est un PNJ", vu.boss === "PNJ", vu.boss);
  ok("qui joue une place mène à son profil", vu.admin === "/u12", vu.admin);
  ok(
    "un rôle à plusieurs dit qui l'a pris, sans compter",
    vu.sbires === "Sbires Zed",
    vu.sbires,
  );
  ok(
    "L'ORGANIGRAMME range les rangs l'un sous l'autre, reliés par un trait",
    vu.rangs.join() === "Boss,Admins,Sbires" && vu.traits.every((c) => c === '""'),
    vu,
  );
  await q.close();
  const v = await ouvrir(nav, { page: "faceclaims" });
  const visages = await v.evaluate(regarderLesBottins);
  ok(
    "UN VISAGE RÉSERVÉ DEPUIS LE COIN DU STAFF est dans le bottin des visages",
    visages.rangs.some((x) => x.quoi === "Paul Mescal" && x.pastille === "Réservé"),
    visages.rangs.filter((x) => x.pastille === "Réservé"),
  );
  await v.close();
  if (Deno.args.includes("--photo")) {
    const ph = await ouvrir(nav, { page: "roles" });
    await ph.locator('.wm-bottin-page[data-wm-bottin="roles"]').screenshot({
      path: `${R}apercu-bottin-des-roles.png`,
    });
    await ph.close();
  }
  //  LA PROTECTION (0212) : une ville à la fois.
  const g = await ouvrir(nav, { page: "roles", roles: [...ROLES, ...PROTECTION] });
  const garde = g.locator(".wm-roles--protection");
  const postes = () =>
    garde.locator("[data-wm-role]").evaluateAll((l) =>
      l.map((e) => e.dataset.wmRole.split(":").pop())
    );
  const dabord = await postes();
  ok("LES MÉTIERS OUVRENT SUR LA PREMIÈRE VILLE", dabord.join() === "sherif,adjoints", dabord);
  await garde.getByRole("button", { name: "Suerebe" }).click();
  const suerebe = await postes();
  ok("CHOISIR UNE VILLE montre toutes ses places", suerebe.join() === "chef", suerebe);
  if (Deno.args.includes("--photo")) {
    await garde.screenshot({ path: `${R}apercu-bottin-protection.png` });
  }
  await g.close();
  const sans = await ouvrir(nav, { page: "roles", roles: null });
  const vide = await sans.evaluate(regarderLesBottins);
  ok(
    "sans `les_roles`, l'onglet tient et le dit",
    vide.dit === "Personne pour l'instant.",
    vide.dit,
  );
  await sans.close();
}
{
  //  LES VISAGES RETENUS SONT UN BONUS : la base d'avant la 0139 ne
  //  connaît pas la fonction, et la page doit tenir.
  const q = await ouvrir(nav, { retenus: null, page: "faceclaims" });
  const vu = await q.evaluate(regarderLesBottins);
  ok(
    "sans `visages_retenus`, le bottin montre les joués et les réservés",
    vu.rangs.length > 0 && !vu.rangs.some((x) => x.pastille === "En cours"),
    vu.rangs.length,
  );
  await q.close();
}
{
  //  PERSONNE N'EST VALIDÉ, mais une présentation est postée.
  const q = await ouvrir(nav, { base: [], page: "faceclaims" });
  const vu = await q.evaluate(regarderLesBottins);
  ok(
    "UN FORUM SANS PERSONNAGE VALIDÉ MONTRE DÉJÀ LES VISAGES RETENUS",
    vu.rangs.some((x) => x.quoi === "Barry Keoghan"),
    vu,
  );
  await q.close();
}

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
    "la coquille remplacée se remplit quand même, et n'a qu'un menu",
    b2.menu.length === 9 &&
      await q.evaluate(() =>
          document.querySelectorAll(".wm-bottins .wm-bottins__menu").length
        ) === 1,
    { menu: b2.menu.map((o) => o.mot) },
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
      b3.menu.length === 9,
    {
      remplaces: await r.evaluate(() => globalThis.__remplaces),
      menu: b3.menu.length,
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
    b.menu.length === 9,
    { menu: b.menu.length },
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
          e.closest(".wm-retour, .wm-annexe__sommaire") === null &&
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
}

await p.close();
await nav.close();
await Deno.remove(DOSSIER, { recursive: true });

console.log(
  soucis.length === 0 ? `\nTOUT PASSE (${passes}).` : `\n${soucis.length} DÉFAUT(S).`,
);
for (const s of soucis) console.log("  · " + s);
if (soucis.length > 0) Deno.exit(1);
